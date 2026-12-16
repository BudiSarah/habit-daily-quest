require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const cookieParser = require("cookie-parser");
const fs = require("fs");
const path = require("path");
const { sanitizeUser } = require("./auth/sanitize");

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_DIST_DIR = path.resolve(__dirname, "../client/dist");
const CLIENT_INDEX = path.join(CLIENT_DIST_DIR, "index.html");
const SERVE_CLIENT = process.env.NODE_ENV === "production" && !process.env.VERCEL;

app.use((req, res, next) => {
  res.set({
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://*.vercel-insights.com; frame-ancestors 'self'; base-uri 'self'; form-action 'self'",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  if (process.env.NODE_ENV === "production") {
    res.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload",
    );
  }
  next();
});

// ==========================================
// RATE LIMITING CONFIGURATION
// ==========================================
const gachaLimiter =
  process.env.DISABLE_RATE_LIMIT === "true"
    ? (req, res, next) => next()
    : rateLimit({
        windowMs: 1 * 60 * 1000,
        max: 50,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (req, res) => {
          res.status(429).json({ error: "Terlalu banyak pull, coba lagi nanti" });
        },
      });

// ==========================================
// MIDDLEWARE CONFIGURATION
// ==========================================
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:3000",
  "https://gambit.arpusauri.my.id",
  "https://habit-daily-quest.vercel.app",
  "https://habit-daily-api.bonto.run",
];

const corsOptions = {
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (
      allowedOrigins.indexOf(origin) !== -1 ||
      origin.endsWith(".arpusauri.my.id")
    ) {
      callback(null, true);
    } else {
      callback(new Error("CORS Policy: Origin ini tidak diizinkan."));
    }
  },
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "Accept",
  ],
  credentials: true,
  optionsSuccessStatus: 200,
};

const corsMiddleware = cors(corsOptions);
app.use((req, res, next) => {
  const origin = req.get("Origin");
  const requestHosts = [req.get("x-forwarded-host"), req.get("host")]
    .filter(Boolean)
    .flatMap((host) => host.split(",").map((value) => value.trim()));

  try {
    if (origin && requestHosts.includes(new URL(origin).host)) return next();
  } catch {
    return res.status(403).json({ error: "Origin tidak diizinkan." });
  }

  // Disallow disallowed origins explicitly (403) instead of forwarding an Error (500).
  if (origin) {
    // Reuse the CORS origin policy to decide allow/deny and respond 403 on deny.
    corsOptions.origin(origin, (err, allowed) => {
      if (err || allowed !== true) {
        return res.status(403).json({ error: "Origin tidak diizinkan." });
      }
      return corsMiddleware(req, res, next);
    });
    return;
  }

  corsMiddleware(req, res, next);
});
app.use(express.json());

// CSRF defense-in-depth for cookie-authenticated state-changing requests:
// require Origin (or Referer) to match APP_ORIGIN / allowed origins when present.
const ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:3000",
  process.env.APP_ORIGIN,
].filter(Boolean);
app.use((req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    return next();
  }
  const origin = req.get("Origin");
  if (!origin) return next(); // non-browser clients; cookies won't be sent cross-site anyway
  if (ALLOWED_ORIGINS.includes(origin)) return next();
  return res.status(403).json({ error: "Origin tidak diizinkan." });
});

// ==========================================
// DATABASE & AUTH CONFIGURATION
// ==========================================
const { createPool } = require("./db/pool");

const pool = createPool();

const REQUIRED_ENV = ["DATABASE_URL", "JWT_ACCESS_SECRET", "SESSION_SECRET"];
const missingEnv = REQUIRED_ENV.filter((name) => !process.env[name]);
if (missingEnv.length > 0) {
  console.error(
    `❌ ERROR: Environment variabel wajib tidak ditemukan: ${missingEnv.join(", ")}`,
  );
  process.exit(1);
}

pool.connect((err, client, release) => {
  if (err) return console.error("❌ Error acquiring client", err.stack);
  console.log("✅ Connected to PostgreSQL database successfully!");
  release();
});

// ==========================================
// AUTHENTICATION MIDDLEWARE (cookie + JWT)
// ==========================================
const { authenticateUser } = require("./auth/middleware");
const { parseId } = require("./auth/validation");
const authRoutes = require("./routes/auth");

app.use(cookieParser());

// ==========================================
// LIMITED BANNER ROUTES
// ==========================================

app.get("/api/banner/limited-status", async (req, res) => {
  try {
    const now = new Date();
    const result = await pool.query(
      `SELECT * FROM limited_banners 
       WHERE is_active = true AND start_date <= $1 AND end_date > $1
       ORDER BY start_date DESC LIMIT 1`,
      [now],
    );

    if (result.rows.length === 0) {
      return res.json({
        isActive: false,
        currentBanner: null,
        nextBanner: null,
        message: "Tidak ada limited banner yang aktif saat ini",
      });
    }

    const banner = result.rows[0];
    const timeRemaining = new Date(banner.end_date) - now;
    const daysRemaining = Math.ceil(timeRemaining / (1000 * 60 * 60 * 24));
    const hoursRemaining = Math.ceil(
      (timeRemaining % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
    );

    const nextResult = await pool.query(
      `SELECT * FROM limited_banners 
       WHERE is_active = true AND start_date > $1
       ORDER BY start_date ASC LIMIT 1`,
      [now],
    );

    res.json({
      isActive: true,
      currentBanner: {
        id: banner.id,
        name: banner.name,
        rateUpItem: banner.rate_up_item_id,
        startDate: banner.start_date,
        endDate: banner.end_date,
        daysRemaining,
        hoursRemaining,
        timeRemaining,
      },
      nextBanner: nextResult.rows[0]
        ? {
            id: nextResult.rows[0].id,
            name: nextResult.rows[0].name,
            startDate: nextResult.rows[0].start_date,
          }
        : null,
    });
  } catch (err) {
    console.error("Banner status error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// FIX [HIGH]: Enforce role admin
app.post("/api/admin/banner/create", authenticateUser, async (req, res) => {
  try {
    const adminCheck = await pool.query(
      "SELECT role FROM users WHERE id = $1",
      [req.userId],
    );
    if (adminCheck.rows[0]?.role !== "admin") {
      return res
        .status(403)
        .json({ error: "Akses ditolak: Hanya untuk Admin." });
    }

    const { name, rateUpItemId, startDate, durationDays } = req.body;
    const startDateObj = new Date(startDate);
    const days = Number(durationDays);
    if (
      !name ||
      typeof name !== "string" ||
      !name.trim() ||
      !rateUpItemId ||
      typeof rateUpItemId !== "string" ||
      !startDate ||
      Number.isNaN(startDateObj.getTime()) ||
      !Number.isInteger(days) ||
      days <= 0
    ) {
      return res.status(400).json({ error: "Data banner tidak valid." });
    }

    const endDateObj = new Date(startDateObj);
    endDateObj.setDate(endDateObj.getDate() + days);

    const result = await pool.query(
      `INSERT INTO limited_banners (name, rate_up_item_id, start_date, end_date, is_active)
       VALUES ($1, $2, $3, $4, true) RETURNING *`,
      [name.trim(), rateUpItemId, startDateObj, endDateObj],
    );

    res.json({
      message: "Banner created successfully",
      banner: result.rows[0],
    });
  } catch (err) {
    console.error("Create banner error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// FIX [HIGH]: Enforce role admin
app.get("/api/admin/banners", authenticateUser, async (req, res) => {
  try {
    const adminCheck = await pool.query(
      "SELECT role FROM users WHERE id = $1",
      [req.userId],
    );
    if (adminCheck.rows[0]?.role !== "admin") {
      return res
        .status(403)
        .json({ error: "Akses ditolak: Hanya untuk Admin." });
    }

    const result = await pool.query(
      `SELECT * FROM limited_banners ORDER BY start_date DESC`,
    );
    res.json(result.rows);
  } catch (err) {
    console.error("List banners error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// Gacha Pool Data
const COSMETIC_POOL = [
  { id: "r_blue", name: "🔵 Cyan Border", rarity: "R", chance: 0.7 },
  { id: "r_pink", name: "🌸 Pink Text Font", rarity: "R", chance: 0.7 },
  {
    id: "sr_dark",
    name: "🌙 Obsidian Dark Mode Theme",
    rarity: "SR",
    chance: 0.25,
  },
  { id: "sr_gold", name: "👑 Golden Name Tag", rarity: "SR", chance: 0.25 },
  {
    id: "ssr_matrix",
    name: "👾 Animated Cyberpunk Matrix BG",
    rarity: "SSR",
    limited: true,
  },
  { id: "ssr_starforge", name: "✨ Starforge Celestial Theme", rarity: "SSR" },
  { id: "ssr_notepad", name: "📝 Notepad Theme", rarity: "SSR" },
  {
    id: "shop_aurora",
    name: "🌌 Aurora Dream Theme",
    rarity: "SR",
    shopOnly: true,
  },
  {
    id: "shop_crown",
    name: "💎 Diamond Crown Tag",
    rarity: "SSR",
    shopOnly: true,
  },
];

app.get("/", (req, res) => {
  if (SERVE_CLIENT && fs.existsSync(CLIENT_INDEX)) {
    return res.sendFile(CLIENT_INDEX);
  }
  res.status(200).json({ message: "🚀 Backend is alive and running!" });
});

app.get("/api/health/db", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.set("Cache-Control", "no-store").json({ status: "connected" });
  } catch (err) {
    console.error("Database health check failed:", err.message);
    res
      .set("Cache-Control", "no-store")
      .status(503)
      .json({ status: "disconnected" });
  }
});

// ==========================================
// AUTH ROUTES
// ==========================================

// AUTH ROUTES (custom auth: cookie JWT + refresh rotation, see server/routes/auth.js)
app.use("/api/auth", authRoutes);

// ==========================================
// SECURE GAME ROUTES
// ==========================================

// Sanitize user object (strip password/session fields via shared helper)
app.get("/api/dashboard", authenticateUser, async (req, res) => {
  try {
    const userId = req.userId;
    await resetDailyQuestsIfNeeded(userId);
    const userResult = await pool.query("SELECT * FROM users WHERE id = $1", [
      userId,
    ]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    const user = userResult.rows[0];
    const todayStr = new Date().toISOString().split("T")[0];

    if (user.last_login?.toISOString().split("T")[0] !== todayStr) {
      await pool.query(
        "UPDATE users SET last_login = CURRENT_DATE WHERE id = $1",
        [userId],
      );
      user.last_login = new Date(todayStr);
    }

    const habitsResult = await pool.query(
      "SELECT * FROM habits WHERE user_id = $1 ORDER BY sort_order ASC, id ASC",
      [userId],
    );
    const inventoryResult = await pool.query(
      "SELECT item_id FROM inventory WHERE user_id = $1",
      [userId],
    );

    const leaderboardResult = await pool.query(
      `SELECT COUNT(*) as rank FROM users WHERE level > $1 OR (level = $1 AND exp > $2)`,
      [user.level, user.exp || 0],
    );
    const leaderboardRank = (parseInt(leaderboardResult.rows[0].rank) || 0) + 1;

    const totalPlayersResult = await pool.query(
      "SELECT COUNT(*) as total FROM users",
    );
    const totalPullsResult = await pool.query(
      `SELECT COUNT(*) as total FROM gacha_history WHERE user_id = $1`,
      [userId],
    );
    const activityResult = await pool.query(
      `SELECT COUNT(*) as total FROM daily_activity WHERE user_id = $1 AND completed_count > 0`,
      [userId],
    );
    const totalQuestsResult = await pool.query(
      `SELECT SUM(completed_count) as total FROM daily_activity WHERE user_id = $1`,
      [userId],
    );
    const cosmeticsCountResult = await pool.query(
      `SELECT COUNT(*) as total FROM inventory WHERE user_id = $1`,
      [userId],
    );

    res.json({
      user: {
        ...sanitizeUser(user),
        inventory: inventoryResult.rows.map((row) => row.item_id),
        leaderboardRank,
        totalPlayers: parseInt(totalPlayersResult.rows[0].total) || 0,
        totalPulls: parseInt(totalPullsResult.rows[0].total) || 0,
        totalQuestsCompleted: parseInt(totalQuestsResult.rows[0].total) || 0,
        activeDays: parseInt(activityResult.rows[0].total) || 0,
        cosmeticsCount: parseInt(cosmeticsCountResult.rows[0].total) || 0,
      },
      habits: habitsResult.rows,
    });
  } catch (err) {
    console.error("Dashboard error:", err.message);
    res.status(500).json({ error: "Server error loading dashboard" });
  }
});

// FIX [LOW]: DB Transaction for habit completion
app.post("/api/habits/:id/complete", authenticateUser, async (req, res) => {
  const habitId = Number(req.params.id);
  if (!Number.isInteger(habitId) || habitId <= 0) {
    return res.status(400).json({ error: "ID habit tidak valid." });
  }

  const userId = req.userId;
  await resetDailyQuestsIfNeeded(userId);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const habitCheck = await client.query(
      "SELECT * FROM habits WHERE id = $1 AND user_id = $2 FOR UPDATE",
      [habitId, userId],
    );
    if (habitCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Habit not found" });
    }
    if (habitCheck.rows[0].is_completed) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Habit already completed today!" });
    }

    const completedTodayResult = await client.query(
      "SELECT COUNT(*) FROM habits WHERE user_id = $1 AND is_completed = true",
      [userId],
    );
    const completedToday = parseInt(completedTodayResult.rows[0].count);

    let earnedExp = 50;
    let earnedGems = 30;
    if (completedToday >= 10) {
      earnedExp = 5;
      earnedGems = 3;
    } else if (completedToday >= 5) {
      earnedExp = 25;
      earnedGems = 15;
    }

    await client.query(
      `UPDATE habits SET is_completed = true, completed_at = CURRENT_TIMESTAMP 
       WHERE id = $1 AND user_id = $2`,
      [habitId, userId],
    );

    await client.query(
      `INSERT INTO daily_activity (user_id, activity_date, completed_count)
       VALUES ($1, CURRENT_DATE, 1)
       ON CONFLICT (user_id, activity_date)
       DO UPDATE SET completed_count = daily_activity.completed_count + 1`,
      [userId],
    );

    const userCheck = await client.query(
      "SELECT gems, level, exp FROM users WHERE id = $1 FOR UPDATE",
      [userId],
    );
    let { gems, level, exp } = userCheck.rows[0];

    gems += earnedGems;
    exp += earnedExp;

    const EXP_NEEDED = 100;
    while (exp >= EXP_NEEDED) {
      level += 1;
      exp -= EXP_NEEDED;
    }

    await client.query(
      "UPDATE users SET gems = $1, level = $2, exp = $3 WHERE id = $4",
      [gems, level, exp, userId],
    );

    const updatedUser = await client.query(
      "SELECT * FROM users WHERE id = $1",
      [userId],
    );
    const updatedHabits = await client.query(
      "SELECT * FROM habits WHERE user_id = $1 ORDER BY sort_order ASC, id ASC",
      [userId],
    );
    const inventoryResult = await client.query(
      "SELECT item_id FROM inventory WHERE user_id = $1",
      [userId],
    );

    await client.query("COMMIT");

    res.json({
      user: {
        ...sanitizeUser(updatedUser.rows[0]),
        inventory: inventoryResult.rows.map((row) => row.item_id),
      },
      habits: updatedHabits.rows,
      rewardInfo: {
        earnedExp,
        earnedGems,
        tier:
          completedToday >= 10 ? "10%" : completedToday >= 5 ? "50%" : "100%",
      },
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  } finally {
    client.release();
  }
});

app.get("/api/activity-history", authenticateUser, async (req, res) => {
  try {
    const userId = req.userId;
    const result = await pool.query(
      `SELECT TO_CHAR(activity_date, 'YYYY-MM-DD') AS date, completed_count
       FROM daily_activity WHERE user_id = $1 ORDER BY activity_date ASC`,
      [userId],
    );

    const formattedData = result.rows.map((row) => {
      const count = parseInt(row.completed_count) || 0;
      let level = 0;
      if (count >= 10) level = 4;
      else if (count >= 5) level = 3;
      else if (count >= 3) level = 2;
      else if (count >= 1) level = 1;

      return { date: row.date, count, level };
    });

    res.json(formattedData);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
});

const parsePaging = (req) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const search = req.query.search ? String(req.query.search).trim() : "";
  return { page, limit, search };
};

const buildLeaderboardRow = (row) => ({
  id: row.id,
  username: row.username,
  level: row.level,
  exp: row.exp,
  last_login: row.last_login,
  max_streak: row.max_streak != null ? parseInt(row.max_streak, 10) : 0,
  equipped_border: row.equipped_border,
  equipped_font: row.equipped_font,
});

app.get("/api/leaderboard/level", authenticateUser, async (req, res) => {
  try {
    const { page, limit, search } = parsePaging(req);
    const offset = (page - 1) * limit;
    const orderBy = "u.level DESC, u.exp DESC";
    const where = search ? "WHERE u.username ILIKE $1" : "";
    const whereParam = search ? [`%${search}%`] : [];

    const countResult = await pool.query(
      `SELECT COUNT(*) AS total FROM users u ${where}`,
      whereParam,
    );
    const dataResult = await pool.query(
      `SELECT u.id, u.username, u.level, u.exp, u.last_login, u.equipped_border, u.equipped_font
       FROM users u ${where}
       ORDER BY ${orderBy}
       LIMIT $${whereParam.length + 1} OFFSET $${whereParam.length + 2}`,
      [...whereParam, limit, offset],
    );

    const total = parseInt(countResult.rows[0].total, 10) || 0;
    let myRank = null;
    const me = await pool.query(
      "SELECT level, exp FROM users WHERE id = $1",
      [req.userId],
    );
    if (me.rows[0]) {
      const rankResult = await pool.query(
        "SELECT COUNT(*) AS rank FROM users WHERE level > $1 OR (level = $1 AND exp > $2)",
        [me.rows[0].level, me.rows[0].exp || 0],
      );
      myRank = (parseInt(rankResult.rows[0].rank, 10) || 0) + 1;
    }

    res.json({
      leaderboard: dataResult.rows.map(buildLeaderboardRow),
      page,
      limit,
      total,
      hasNextPage: offset + dataResult.rows.length < total,
      myRank,
    });
  } catch (err) {
    console.error("Leaderboard Level Error:", err.message);
    res.status(500).json({ error: "Gagal mengambil data Leaderboard Level" });
  }
});

app.get("/api/leaderboard/streak", authenticateUser, async (req, res) => {
  try {
    const { page, limit, search } = parsePaging(req);
    const offset = (page - 1) * limit;
    const base = `
      SELECT u.id, u.username, u.level, u.exp, u.last_login, u.equipped_border, u.equipped_font,
             COALESCE(MAX(h.streak), 0) AS max_streak
      FROM users u LEFT JOIN habits h ON u.id = h.user_id
    `;
    const where = search ? "WHERE u.username ILIKE $1" : "";
    const whereParam = search ? [`%${search}%`] : [];

    const countResult = await pool.query(
      `SELECT COUNT(*) AS total FROM users u ${where}`,
      whereParam,
    );
    const dataResult = await pool.query(
      `${base} ${where}
       GROUP BY u.id, u.username, u.level, u.exp, u.last_login, u.equipped_border, u.equipped_font
       ORDER BY max_streak DESC, u.level DESC
       LIMIT $${whereParam.length + 1} OFFSET $${whereParam.length + 2}`,
      [...whereParam, limit, offset],
    );

    const total = parseInt(countResult.rows[0].total, 10) || 0;
    const me = await pool.query(
      "SELECT level FROM users WHERE id = $1",
      [req.userId],
    );
    let myRank = null;
    let myMaxStreak = 0;
    if (me.rows[0]) {
      const my = await pool.query(
        "SELECT COALESCE(MAX(streak), 0) AS ms FROM habits WHERE user_id = $1",
        [req.userId],
      );
      myMaxStreak = parseInt(my.rows[0].ms, 10) || 0;
      const rankResult = await pool.query(
        `SELECT COUNT(*) AS rank FROM (
           SELECT u2.id, COALESCE(MAX(h2.streak), 0) AS ms
           FROM users u2 LEFT JOIN habits h2 ON h2.user_id = u2.id
           GROUP BY u2.id
         ) t
         JOIN users u3 ON u3.id = t.id
         WHERE t.ms > $1 OR (t.ms = $1 AND u3.level > $2)`,
        [myMaxStreak, me.rows[0].level],
      );
      myRank = (parseInt(rankResult.rows[0].rank, 10) || 0) + 1;
    }

    res.json({
      leaderboard: dataResult.rows.map((r) => ({
        ...buildLeaderboardRow(r),
        max_streak: parseInt(r.max_streak, 10) || 0,
      })),
      page,
      limit,
      total,
      hasNextPage: offset + dataResult.rows.length < total,
      myRank,
      myMaxStreak,
    });
  } catch (err) {
    console.error("Leaderboard Streak Error:", err.message);
    res.status(500).json({ error: "Gagal mengambil data Leaderboard Streak" });
  }
});

// GET /api/players/:id/profile — sanitized profile + aggregates (replaces client Supabase fan-out)
app.get("/api/players/:id/profile", authenticateUser, async (req, res) => {
  try {
    const targetId = parseId(req.params.id);
    if (!targetId) {
      return res.status(400).json({ error: "ID pemain tidak valid." });
    }

    const userResult = await pool.query(
      `SELECT id, username, level, exp, created_at, last_login,
              equipped_theme, equipped_border, equipped_font
       FROM users WHERE id = $1`,
      [targetId],
    );
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "Player not found" });
    }
    const user = userResult.rows[0];

    const [activity, inventory, pulls] = await Promise.all([
      pool.query(
        "SELECT COALESCE(SUM(completed_count), 0) AS total, COUNT(*) FILTER (WHERE completed_count > 0) AS days FROM daily_activity WHERE user_id = $1",
        [targetId],
      ),
      pool.query("SELECT item_id FROM inventory WHERE user_id = $1", [targetId]),
      pool.query("SELECT COUNT(*) AS total FROM gacha_history WHERE user_id = $1", [
        targetId,
      ]),
    ]);

    res.json({
      player: {
        id: user.id,
        username: user.username,
        level: user.level,
        exp: user.exp,
        created_at: user.created_at,
        last_login: user.last_login,
        equipped_theme: user.equipped_theme,
        equipped_border: user.equipped_border,
        equipped_font: user.equipped_font,
        totalQuestsCompleted: parseInt(activity.rows[0].total, 10) || 0,
        activeDays: parseInt(activity.rows[0].days, 10) || 0,
        cosmeticsCount: inventory.rows.length,
        totalPulls: parseInt(pulls.rows[0].total, 10) || 0,
      },
    });
  } catch (err) {
    console.error("Player profile error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// FIX [LOW]: Validasi nama habit max 255 karakter
app.post("/api/habits", authenticateUser, async (req, res) => {
  try {
    const { name } = req.body;
    const userId = req.userId;

    if (!name || name.trim() === "") {
      return res.status(400).json({ error: "Habit name cannot be empty!" });
    }

    if (name.trim().length > 255) {
      return res
        .status(400)
        .json({ error: "Nama habit maksimal 255 karakter!" });
    }

    const maxOrderResult = await pool.query(
      "SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order FROM habits WHERE user_id = $1",
      [userId],
    );
    const nextOrder = maxOrderResult.rows[0].next_order;

    await pool.query(
      "INSERT INTO habits (user_id, name, is_completed, streak, sort_order) VALUES ($1, $2, false, 0, $3)",
      [userId, name.trim(), nextOrder],
    );

    const updatedHabits = await pool.query(
      "SELECT * FROM habits WHERE user_id = $1 ORDER BY sort_order ASC, id ASC",
      [userId],
    );

    res.json({ habits: updatedHabits.rows });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error creating habit" });
  }
});

// FIX [LOW]: Validasi tipe itemId
app.post("/api/gacha/equip", authenticateUser, async (req, res) => {
  try {
    const { itemId } = req.body;
    const userId = req.userId;

    if (!itemId || typeof itemId !== "string") {
      return res.status(400).json({ error: "ID Item tidak valid." });
    }

    const checkOwn = await pool.query(
      "SELECT * FROM inventory WHERE user_id = $1 AND item_id = $2",
      [userId, itemId],
    );
    if (checkOwn.rows.length === 0) {
      return res.status(400).json({ error: "You don't own this item yet!" });
    }

    let columnToUpdate = "";
    if (itemId.startsWith("r_blue")) columnToUpdate = "equipped_border";
    else if (itemId.startsWith("r_pink")) columnToUpdate = "equipped_font";
    else if (itemId.startsWith("sr_dark")) columnToUpdate = "equipped_theme";
    else if (itemId.startsWith("sr_gold")) columnToUpdate = "equipped_font";
    else if (itemId.startsWith("ssr_matrix")) columnToUpdate = "equipped_theme";
    else if (itemId === "ssr_starforge") columnToUpdate = "equipped_theme";
    else if (itemId === "shop_aurora") columnToUpdate = "equipped_theme";
    else if (itemId === "shop_crown") columnToUpdate = "equipped_font";
    else if (itemId === "ssr_notepad") columnToUpdate = "equipped_theme";

    if (columnToUpdate) {
      await pool.query(
        `UPDATE users SET ${columnToUpdate} = $1 WHERE id = $2`,
        [itemId, userId],
      );
    }

    const updatedUser = await pool.query("SELECT * FROM users WHERE id = $1", [
      userId,
    ]);
    const inventoryResult = await pool.query(
      "SELECT item_id FROM inventory WHERE user_id = $1",
      [userId],
    );

    res.json({
      user: {
        id: updatedUser.rows[0].id,
        username: updatedUser.rows[0].username,
        gems: updatedUser.rows[0].gems,
        equipped_border: updatedUser.rows[0].equipped_border,
        equipped_font: updatedUser.rows[0].equipped_font,
        equipped_theme: updatedUser.rows[0].equipped_theme,
        inventory: inventoryResult.rows.map((row) => row.item_id),
      },
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error equipping item" });
  }
});

// FIX [LOW]: Validasi tipe itemId
app.post("/api/gacha/unequip", authenticateUser, async (req, res) => {
  try {
    const { itemId } = req.body;
    const userId = req.userId;

    if (!itemId || typeof itemId !== "string") {
      return res.status(400).json({ error: "ID Item tidak valid." });
    }

    let columnToUpdate = "";
    if (itemId.startsWith("r_blue")) columnToUpdate = "equipped_border";
    else if (itemId.startsWith("r_pink")) columnToUpdate = "equipped_font";
    else if (itemId.startsWith("sr_dark")) columnToUpdate = "equipped_theme";
    else if (itemId.startsWith("sr_gold")) columnToUpdate = "equipped_font";
    else if (itemId.startsWith("ssr_matrix")) columnToUpdate = "equipped_theme";
    else if (itemId === "ssr_starforge") columnToUpdate = "equipped_theme";
    else if (itemId === "shop_aurora") columnToUpdate = "equipped_theme";
    else if (itemId === "shop_crown") columnToUpdate = "equipped_font";
    else if (itemId === "ssr_notepad") columnToUpdate = "equipped_theme";

    if (columnToUpdate) {
      await pool.query(
        `UPDATE users SET ${columnToUpdate} = NULL WHERE id = $1`,
        [userId],
      );
    }

    const updatedUser = await pool.query("SELECT * FROM users WHERE id = $1", [
      userId,
    ]);
    const inventoryResult = await pool.query(
      "SELECT item_id FROM inventory WHERE user_id = $1",
      [userId],
    );

    res.json({
      user: {
        ...sanitizeUser(updatedUser.rows[0]),
        inventory: inventoryResult.rows.map((row) => row.item_id),
      },
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error unequipping item" });
  }
});

app.delete("/api/habits/:id", authenticateUser, async (req, res) => {
  try {
    const habitId = Number(req.params.id);
    if (!Number.isInteger(habitId) || habitId <= 0) {
      return res.status(400).json({ error: "ID habit tidak valid." });
    }
    const userId = req.userId;

    const deleteResult = await pool.query(
      "DELETE FROM habits WHERE id = $1 AND user_id = $2",
      [habitId, userId],
    );
    if (deleteResult.rowCount === 0) {
      return res.status(404).json({ error: "Habit not found" });
    }
    const updatedHabits = await pool.query(
      "SELECT * FROM habits WHERE user_id = $1 ORDER BY sort_order ASC, id ASC",
      [userId],
    );

    res.json({ habits: updatedHabits.rows });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error deleting habit" });
  }
});

// FIX [LOW]: Supporting DB client parameter for Atomic Transactions
const HARD_PITY = 20;

async function performGachaPull(client, userId, bannerType = "standard") {
  const pityCol = bannerType === "limited" ? "limited_pity" : "standard_pity";

  const userRow = await client.query(
    `SELECT ${pityCol}, limited_guaranteed FROM users WHERE id = $1 FOR UPDATE`,
    [userId],
  );
  let pity = userRow.rows[0][pityCol];
  let guaranteed = userRow.rows[0].limited_guaranteed;

  pity += 1;
  const isTopTier = pity >= HARD_PITY || Math.random() < 0.05;

  let pulledItem;
  let bannerResult = null;
  let isPityReward = false;

  if (isTopTier) {
    pity = 0;
    if (bannerType === "limited") {
      const wasGuaranteed = guaranteed;
      const winLimited = guaranteed || Math.random() < 0.5;

      if (winLimited) {
        pulledItem = COSMETIC_POOL.find((i) => i.id === "ssr_matrix");
        guaranteed = false;
        bannerResult = wasGuaranteed ? "limited_guaranteed" : "limited_win";
      } else {
        const ssrPool = COSMETIC_POOL.filter(
          (i) => i.rarity === "SSR" && !i.shopOnly && !i.limited,
        );
        pulledItem = ssrPool[Math.floor(Math.random() * ssrPool.length)];
        guaranteed = true;
        bannerResult = "limited_lose";
        isPityReward = true;
      }
    } else {
      const ssrPool = COSMETIC_POOL.filter(
        (i) => i.rarity === "SSR" && !i.shopOnly && !i.limited,
      );
      pulledItem = ssrPool[Math.floor(Math.random() * ssrPool.length)];
      isPityReward = true;
    }
  } else {
    const subRoll = Math.random();
    const rarity = subRoll < 0.7 / 0.95 ? "R" : "SR";
    const pool_ = COSMETIC_POOL.filter(
      (i) => i.rarity === rarity && !i.shopOnly && !i.limited,
    );
    pulledItem = pool_[Math.floor(Math.random() * pool_.length)];
  }

  await client.query(
    `UPDATE users SET ${pityCol} = $1, limited_guaranteed = $2 WHERE id = $3`,
    [pity, guaranteed, userId],
  );

  const invCheck = await client.query(
    "SELECT * FROM inventory WHERE user_id = $1 AND item_id = $2 FOR UPDATE",
    [userId, pulledItem.id],
  );

  let isDuplicate = false;
  let shardsEarned = 0;

  if (invCheck.rows.length === 0) {
    await client.query(
      "INSERT INTO inventory (user_id, item_id) VALUES ($1, $2)",
      [userId, pulledItem.id],
    );
  } else {
    isDuplicate = true;
    const SHARD_RATES = { R: 5, SR: 15, SSR: 50 };
    shardsEarned = SHARD_RATES[pulledItem.rarity];

    await client.query("UPDATE users SET shards = shards + $1 WHERE id = $2", [
      shardsEarned,
      userId,
    ]);
  }

  const updatedUser = await client.query("SELECT * FROM users WHERE id = $1", [
    userId,
  ]);
  const inventoryResult = await client.query(
    "SELECT item_id FROM inventory WHERE user_id = $1",
    [userId],
  );

  return {
    user: {
      ...sanitizeUser(updatedUser.rows[0]),
      inventory: inventoryResult.rows.map((row) => row.item_id),
    },
    pulledItem,
    isDuplicate,
    shardsEarned,
    isTopTierPull: isTopTier,
    isPityReward,
    bannerResult,
  };
}

// FIX [LOW]: DB Transaction untuk Gacha Pull
app.post(
  "/api/gacha/pull",
  authenticateUser,
  gachaLimiter,
  async (req, res) => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const userId = req.userId;
      const bannerType =
        req.body?.bannerType === "limited" ? "limited" : "standard";

      const userCheck = await client.query(
        "SELECT gems FROM users WHERE id = $1 FOR UPDATE",
        [userId],
      );
      if (userCheck.rows[0].gems < 50) {
        await client.query("ROLLBACK");
        return res
          .status(400)
          .json({ error: "Not enough gems! Go do your habits! 😤" });
      }

      await client.query("UPDATE users SET gems = gems - 50 WHERE id = $1", [
        userId,
      ]);

      const result = await performGachaPull(client, userId, bannerType);

      await client.query(
        `INSERT INTO gacha_history (user_id, item_id, item_name, rarity, banner_type)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          userId,
          result.pulledItem.id,
          result.pulledItem.name,
          result.pulledItem.rarity,
          bannerType,
        ],
      );

      await client.query("COMMIT");
      res.json(result);
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(err.message);
      res.status(500).json({ error: "Server error" });
    } finally {
      client.release();
    }
  },
);

const TICKET_PRICE = 60;
const SHIELD_PRICE = 120;

app.get("/api/shop/items", authenticateUser, async (req, res) => {
  try {
    const userId = req.userId;
    const invResult = await pool.query(
      "SELECT item_id FROM inventory WHERE user_id = $1",
      [userId],
    );
    const ownedIds = invResult.rows.map((row) => row.item_id);

    const SHARD_PRICE = { R: 100, SR: 300, SSR: 800 };
    const SHOP_EXCLUSIVE_PRICE = { R: 150, SR: 450, SSR: 1200 };

    const shopItems = COSMETIC_POOL.filter(
      (item) => !ownedIds.includes(item.id) && !item.limited,
    ).map((item) => ({
      ...item,
      price: item.shopOnly
        ? SHOP_EXCLUSIVE_PRICE[item.rarity]
        : SHARD_PRICE[item.rarity],
    }));

    const userResult = await pool.query(
      "SELECT shards FROM users WHERE id = $1",
      [userId],
    );

    res.json({
      shards: userResult.rows[0].shards,
      items: shopItems,
      ticketPrice: TICKET_PRICE,
      shieldPrice: SHIELD_PRICE,
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// FIX [LOW]: DB Transaction untuk Redeem Item
app.post("/api/shop/redeem", authenticateUser, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { itemId } = req.body;
    const userId = req.userId;

    if (!itemId || typeof itemId !== "string") {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "ID Item tidak valid." });
    }

    const item = COSMETIC_POOL.find((i) => i.id === itemId);
    if (!item || item.limited) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Item tidak tersedia di Shop." });
    }

    const checkOwn = await client.query(
      "SELECT * FROM inventory WHERE user_id = $1 AND item_id = $2 FOR UPDATE",
      [userId, itemId],
    );
    if (checkOwn.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Kamu sudah punya item ini!" });
    }

    const SHARD_PRICE = { R: 100, SR: 300, SSR: 800 };
    const SHOP_EXCLUSIVE_PRICE = { R: 150, SR: 450, SSR: 1200 };
    const price = item.shopOnly
      ? SHOP_EXCLUSIVE_PRICE[item.rarity]
      : SHARD_PRICE[item.rarity];

    const userCheck = await client.query(
      "SELECT shards FROM users WHERE id = $1 FOR UPDATE",
      [userId],
    );
    if (userCheck.rows[0].shards < price) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Shards tidak cukup!" });
    }

    await client.query("UPDATE users SET shards = shards - $1 WHERE id = $2", [
      price,
      userId,
    ]);
    await client.query(
      "INSERT INTO inventory (user_id, item_id) VALUES ($1, $2)",
      [userId, itemId],
    );

    const updatedUser = await client.query(
      "SELECT * FROM users WHERE id = $1",
      [userId],
    );
    const inventoryResult = await client.query(
      "SELECT item_id FROM inventory WHERE user_id = $1",
      [userId],
    );

    await client.query("COMMIT");

    res.json({
      user: {
        ...sanitizeUser(updatedUser.rows[0]),
        inventory: inventoryResult.rows.map((row) => row.item_id),
      },
      redeemedItem: item,
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  } finally {
    client.release();
  }
});

// FIX: Reset semua quest pada awal hari (UTC) agar "daily" benar-benar harian.
// Dipanggil di awal setiap request yang butuh data harian.
const resetDailyQuestsIfNeeded = async (userId) => {
  const todayStr = new Date().toISOString().split("T")[0];
  const { rows } = await pool.query(
    `SELECT last_reset_date FROM users WHERE id = $1`,
    [userId],
  );
  const lastReset = rows[0]?.last_reset_date
    ? new Date(rows[0].last_reset_date).toISOString().split("T")[0]
    : null;

  if (lastReset === todayStr) return;

  await pool.query("BEGIN");
  try {
    await pool.query(
      `UPDATE habits SET is_completed = false WHERE user_id = $1 AND is_completed = true`,
      [userId],
    );
    await pool.query(
      `DELETE FROM daily_activity WHERE user_id = $1 AND activity_date < $2`,
      [userId, todayStr],
    );
    await pool.query(
      `UPDATE users SET last_reset_date = CURRENT_DATE WHERE id = $1`,
      [userId],
    );
    await pool.query("COMMIT");
  } catch (err) {
    await pool.query("ROLLBACK");
    throw err;
  }
};
// FIX [LOW]: DB Transaction untuk Buy Ticket
app.post(
  "/api/shop/buy-ticket",
  authenticateUser,
  gachaLimiter,
  async (req, res) => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const userId = req.userId;

      const userCheck = await client.query(
        "SELECT shards FROM users WHERE id = $1 FOR UPDATE",
        [userId],
      );
      if (userCheck.rows[0].shards < TICKET_PRICE) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Not enough Shards!" });
      }

      await client.query(
        "UPDATE users SET shards = shards - $1 WHERE id = $2",
        [TICKET_PRICE, userId],
      );

      const result = await performGachaPull(client, userId, "standard");

      await client.query(
        `INSERT INTO gacha_history (user_id, item_id, item_name, rarity, banner_type)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          userId,
          result.pulledItem.id,
          result.pulledItem.name,
          result.pulledItem.rarity,
          "ticket",
        ],
      );

      await client.query("COMMIT");
      res.json(result);
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(err.message);
      res.status(500).json({ error: "Server error" });
    } finally {
      client.release();
    }
  },
);

app.post("/api/habits/reorder", authenticateUser, async (req, res) => {
  const { habitIds } = req.body;
  const userId = req.userId;

  if (!Array.isArray(habitIds)) {
    return res.status(400).json({ error: "habitIds harus berupa array." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (let index = 0; index < habitIds.length; index++) {
      await client.query(
        "UPDATE habits SET sort_order = $1 WHERE id = $2 AND user_id = $3",
        [index, habitIds[index], userId],
      );
    }

    const updatedHabits = await client.query(
      "SELECT * FROM habits WHERE user_id = $1 ORDER BY sort_order ASC, id ASC",
      [userId],
    );

    await client.query("COMMIT");
    res.json({ habits: updatedHabits.rows });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Reorder habits error:", err.message);
    res.status(500).json({ error: "Server error saat reorder habits." });
  } finally {
    client.release();
  }
});

// FIX [LOW]: DB Transaction untuk Buy Shield
app.post("/api/shop/buy-shield", authenticateUser, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const userId = req.userId;

    const userCheck = await client.query(
      "SELECT shards FROM users WHERE id = $1 FOR UPDATE",
      [userId],
    );
    if (userCheck.rows[0].shards < SHIELD_PRICE) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Shards tidak cukup!" });
    }

    await client.query(
      "UPDATE users SET shards = shards - $1, streak_shield = streak_shield + 1 WHERE id = $2",
      [SHIELD_PRICE, userId],
    );

    const updatedUser = await client.query(
      "SELECT * FROM users WHERE id = $1",
      [userId],
    );
    const inventoryResult = await client.query(
      "SELECT item_id FROM inventory WHERE user_id = $1",
      [userId],
    );

    await client.query("COMMIT");

    res.json({
      user: {
        ...sanitizeUser(updatedUser.rows[0]),
        inventory: inventoryResult.rows.map((row) => row.item_id),
      },
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err.message);
    res.status(500).json({ error: "Server error" });
  } finally {
    client.release();
  }
});

// ==========================================
// SERVER INITIALIZATION
// ==========================================
if (SERVE_CLIENT) {
  app.use(express.static(CLIENT_DIST_DIR));
  app.get(/^(?!\/api(?:\/|$)).*/, (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (!fs.existsSync(CLIENT_INDEX)) return next();
    res.sendFile(CLIENT_INDEX, (err) => {
      if (err) next(err);
    });
  });
}

if (process.env.NODE_ENV !== "production" || !process.env.VERCEL) {
  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

module.exports = app;
