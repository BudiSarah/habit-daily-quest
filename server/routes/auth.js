const express = require("express");
const rateLimit = require("express-rate-limit");
const { performance } = require("node:perf_hooks");

const { createPool } = require("../db/pool");
const pool = createPool();
const { hashPassword, verifyPassword } = require("../auth/password");
const { signAccessToken, verifyAccessToken, hashRefreshToken } = require("../auth/tokens");
const { setAuthCookies, clearAuthCookies, ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } = require("../auth/cookies");
const { rotateSession, createSession } = require("../auth/refresh");
const { authenticateUser } = require("../auth/middleware");
const { sanitizeUser } = require("../auth/sanitize");
const {
  normalizeEmail,
  normalizeUsername,
  isValidEmail,
  isValidUsername,
  isValidPassword,
  parseId,
} = require("../auth/validation");
const { sendResetEmail } = require("../auth/mail");

const router = express.Router();

const DISABLE_RATE_LIMIT = process.env.DISABLE_RATE_LIMIT === "true";
const AUTH_TIMING_DIAGNOSTICS = process.env.AUTH_TIMING_DIAGNOSTICS === "true";

function recordLoginTiming(startedAt, phases, outcome) {
  if (!AUTH_TIMING_DIAGNOSTICS) return;
  console.info(
    JSON.stringify({
      event: "auth_login_timing",
      outcome,
      ...phases,
      totalMs: Number((performance.now() - startedAt).toFixed(2)),
    }),
  );
}

function makeLimiter(opts) {
  if (DISABLE_RATE_LIMIT) return (req, res, next) => next();
  return rateLimit(opts);
}

const ACCESS_TOKEN_TTL_SECONDS = (() => {
  const raw = Number(process.env.ACCESS_TOKEN_TTL_SECONDS);
  return Number.isSafeInteger(raw) && raw > 0 ? raw : 900;
})();

const REFRESH_TTL_SECONDS = (() => {
  const raw = Number(process.env.REFRESH_TOKEN_TTL_SECONDS);
  return Number.isSafeInteger(raw) && raw > 0 ? raw : 2592000;
})();

const RESET_TTL_SECONDS = (() => {
  const raw = Number(process.env.PASSWORD_RESET_TTL_SECONDS);
  return Number.isSafeInteger(raw) && raw > 0 ? raw : 3600000;
})();

const MAX_FAILED_LOGINS = (() => {
  const raw = Number(process.env.MAX_FAILED_LOGINS);
  return Number.isSafeInteger(raw) && raw > 0 ? raw : 5;
})();

const LOCKOUT_MINUTES = (() => {
  const raw = Number(process.env.LOCKOUT_MINUTES);
  return Number.isSafeInteger(raw) && raw > 0 ? raw : 15;
})();

const authLimiter = makeLimiter({
  windowMs: (() => {
    const raw = Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS);
    return Number.isSafeInteger(raw) && raw > 0 ? raw : 15 * 60 * 1000;
  })(),
  max: (() => {
    const raw = Number(process.env.LOGIN_RATE_LIMIT_MAX);
    return Number.isSafeInteger(raw) && raw > 0 ? raw : 30;
  })(),
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({ error: "Terlalu banyak percobaan, coba lagi nanti" }),
});

const registerLimiter = makeLimiter({
  windowMs: (() => {
    const raw = Number(process.env.REGISTER_RATE_LIMIT_WINDOW_MS);
    return Number.isSafeInteger(raw) && raw > 0 ? raw : 60 * 60 * 1000;
  })(),
  max: (() => {
    const raw = Number(process.env.REGISTER_RATE_LIMIT_MAX);
    return Number.isSafeInteger(raw) && raw > 0 ? raw : 3;
  })(),
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({ error: "Terlalu banyak percobaan register, coba lagi nanti" }),
});

const checkUsernameLimiter = makeLimiter({
  windowMs: 5 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({ error: "Terlalu banyak percobaan, coba lagi nanti." }),
});

const forgotLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({ error: "Terlalu banyak permintaan, coba lagi nanti" }),
});

const genericAuthError = "Email/Username atau Password salah.";

async function findUserByIdentifier(identifier) {
  const trimmed = String(identifier || "").trim();
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  const column = isEmail ? "email" : "username";
  const result = await pool.query(
    `SELECT id, email, password_hash, failed_login_count, locked_until
     FROM users WHERE ${column} = $1 LIMIT 1`,
    [isEmail ? normalizeEmail(trimmed) : normalizeUsername(trimmed)],
  );
  return result.rows[0] || null;
}

async function issueNewSession(res, userId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { refreshToken } = await createSession(client, userId);
    const accessToken = signAccessToken(userId);
    await client.query("COMMIT");
    setAuthCookies(res, { accessToken, refreshToken });
    return accessToken;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// GET /api/auth/check-username
router.get("/check-username", checkUsernameLimiter, async (req, res) => {
  try {
    const { username } = req.query;
    if (!username || !username.trim()) {
      return res.status(400).json({ error: "Username wajib diisi!" });
    }
    const result = await pool.query(
      "SELECT id FROM users WHERE username = $1 LIMIT 1",
      [normalizeUsername(username)],
    );
    res.json({ available: result.rows.length === 0 });
  } catch (err) {
    console.error("Check Username Error:", err.message);
    res.status(500).json({ error: "Gagal cek username." });
  }
});

// POST /api/auth/register
router.post("/register", registerLimiter, async (req, res) => {
  try {
    const { email, password, username } = req.body || {};

    if (!email || !password || !username) {
      return res
        .status(400)
        .json({ error: "Email, password, dan username wajib diisi!" });
    }

    const normalizedEmail = normalizeEmail(email);
    const normalizedUsername = normalizeUsername(username);

    if (!isValidEmail(normalizedEmail)) {
      return res.status(400).json({ error: "Format email tidak valid!" });
    }
    if (!isValidUsername(normalizedUsername)) {
      return res
        .status(400)
        .json({ error: "Username 3-50 karakter, huruf/angka/underscore saja!" });
    }
    if (!isValidPassword(password)) {
      return res.status(400).json({ error: "Password minimal harus 8 karakter!" });
    }

    const passwordHash = await hashPassword(password);

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const insert = await client.query(
        `INSERT INTO users (username, email, password_hash, email_verified_at)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         RETURNING *`,
        [normalizedUsername, normalizedEmail, passwordHash],
      );
      const user = insert.rows[0];

      const { refreshToken } = await createSession(client, user.id);
      const accessToken = signAccessToken(user.id);

      await client.query("COMMIT");

      setAuthCookies(res, { accessToken, refreshToken });
      return res.status(201).json({
        message: "Registrasi berhasil!",
        user: sanitizeUser(user),
      });
    } catch (err) {
      await client.query("ROLLBACK");
      if (err.code === "23505") {
        if (err.constraint === "users_email_key") {
          return res.status(409).json({ error: "Email sudah dipakai!" });
        }
        if (err.constraint === "users_username_key") {
          return res.status(409).json({ error: "Username sudah dipakai!" });
        }
      }
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("Register Error:", err.message);
    res.status(500).json({ error: "Server error saat mendaftarkan user." });
  }
});

// POST /api/auth/login
router.post("/login", authLimiter, async (req, res) => {
  const startedAt = AUTH_TIMING_DIAGNOSTICS ? performance.now() : 0;
  const phases = {};
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) {
      recordLoginTiming(startedAt, phases, "invalid_input");
      return res
        .status(400)
        .json({ error: "Email/Username dan password wajib diisi!" });
    }

    const lookupStartedAt = AUTH_TIMING_DIAGNOSTICS ? performance.now() : 0;
    const user = await findUserByIdentifier(identifier);
    if (AUTH_TIMING_DIAGNOSTICS) {
      phases.lookupMs = Number((performance.now() - lookupStartedAt).toFixed(2));
    }
    if (!user) {
      recordLoginTiming(startedAt, phases, "not_found");
      return res.status(400).json({ error: genericAuthError });
    }

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      recordLoginTiming(startedAt, phases, "locked");
      return res.status(423).json({ error: "Akun terkunci. Coba lagi nanti." });
    }

    const verifyStartedAt = AUTH_TIMING_DIAGNOSTICS ? performance.now() : 0;
    const valid = await verifyPassword(password, user.password_hash);
    if (AUTH_TIMING_DIAGNOSTICS) {
      phases.passwordVerifyMs = Number((performance.now() - verifyStartedAt).toFixed(2));
    }
    if (!valid) {
      const databaseStartedAt = AUTH_TIMING_DIAGNOSTICS ? performance.now() : 0;
      const newCount = user.failed_login_count + 1;
      if (newCount >= MAX_FAILED_LOGINS) {
        await pool.query(
          "UPDATE users SET failed_login_count = 0, locked_until = $1 WHERE id = $2",
          [
            new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000),
            user.id,
          ],
        );
        if (AUTH_TIMING_DIAGNOSTICS) {
          phases.databaseMs = Number((performance.now() - databaseStartedAt).toFixed(2));
        }
        recordLoginTiming(startedAt, phases, "locked_after_failed_attempt");
        return res.status(423).json({ error: "Akun terkunci. Coba lagi nanti." });
      }
      await pool.query("UPDATE users SET failed_login_count = $1 WHERE id = $2", [
        newCount,
        user.id,
      ]);
      if (AUTH_TIMING_DIAGNOSTICS) {
        phases.databaseMs = Number((performance.now() - databaseStartedAt).toFixed(2));
      }
      recordLoginTiming(startedAt, phases, "invalid_password");
      return res.status(400).json({ error: genericAuthError });
    }

    const databaseStartedAt = AUTH_TIMING_DIAGNOSTICS ? performance.now() : 0;
    // Success: reset counter, update last_login, issue session.
    await pool.query(
      "UPDATE users SET failed_login_count = 0, locked_until = NULL, last_login = CURRENT_DATE WHERE id = $1",
      [user.id],
    );

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const { refreshToken } = await createSession(client, user.id);
      const accessToken = signAccessToken(user.id);
      await client.query("COMMIT");
      setAuthCookies(res, { accessToken, refreshToken });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }

    const userResult = await pool.query("SELECT * FROM users WHERE id = $1", [
      user.id,
    ]);
    if (AUTH_TIMING_DIAGNOSTICS) {
      phases.databaseMs = Number((performance.now() - databaseStartedAt).toFixed(2));
    }
    recordLoginTiming(startedAt, phases, "success");
    res.json({
      message: "Login sukses!",
      user: sanitizeUser(userResult.rows[0]),
    });
  } catch (err) {
    recordLoginTiming(startedAt, phases, "error");
    console.error("Login Error:", err.message);
    res.status(500).json({ error: "Server error saat login." });
  }
});

// GET /api/auth/me
router.get("/me", authenticateUser, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM users WHERE id = $1", [
      req.userId,
    ]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json({ user: sanitizeUser(result.rows[0]) });
  } catch (err) {
    console.error("Me Error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/auth/refresh
router.post("/refresh", async (req, res) => {
  try {
    const refreshToken = req.cookies ? req.cookies[REFRESH_TOKEN_COOKIE] : null;
    if (!refreshToken) {
      return res.status(401).json({ error: "Refresh token tidak ditemukan." });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const rotated = await rotateSession(client, refreshToken);
      if (rotated.error) {
        await client.query("ROLLBACK");
        if (rotated.error === "refresh_reuse") {
          return res.status(401).json({ error: "Sesi tidak valid." });
        }
        return res.status(401).json({ error: "Sesi kedaluwarsa atau tidak valid." });
      }

      const accessToken = signAccessToken(rotated.userId);
      setAuthCookies(res, {
        accessToken,
        refreshToken: rotated.refreshToken,
      });
      await client.query("COMMIT");

      const userResult = await pool.query("SELECT * FROM users WHERE id = $1", [
        rotated.userId,
      ]);
      res.json({ user: sanitizeUser(userResult.rows[0]) });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("Refresh Error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/auth/logout
router.post("/logout", async (req, res) => {
  try {
    const refreshToken = req.cookies ? req.cookies[REFRESH_TOKEN_COOKIE] : null;
    if (refreshToken) {
      const tokenHash = hashRefreshToken(refreshToken);
      await pool.query(
        "UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE refresh_token_hash = $1 AND revoked_at IS NULL",
        [tokenHash],
      );
    }
    clearAuthCookies(res);
    res.json({ message: "Logout sukses!" });
  } catch (err) {
    console.error("Logout Error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/auth/forgot-password
router.post("/forgot-password", forgotLimiter, async (req, res) => {
  try {
    const { email } = req.body || {};
    const normalizedEmail = normalizeEmail(email);

    // Always respond generically to prevent account enumeration.
    if (isValidEmail(normalizedEmail)) {
      const result = await pool.query(
        "SELECT id, email FROM users WHERE email = $1 LIMIT 1",
        [normalizedEmail],
      );
      const user = result.rows[0];
      if (user) {
        const crypto = require("crypto");
        const rawToken = crypto.randomBytes(32).toString("base64url");
        const tokenHash = hashRefreshToken(rawToken);
        const expiresAt = new Date(Date.now() + RESET_TTL_SECONDS * 1000);

        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          // Invalidate any unused tokens for this user.
          await client.query(
            "UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND used_at IS NULL",
            [user.id],
          );
          await client.query(
            "INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)",
            [user.id, tokenHash, expiresAt],
          );
          await client.query("COMMIT");
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        } finally {
          client.release();
        }

        const origin = process.env.APP_ORIGIN || "";
        const resetLink = `${origin}/reset-password?token=${rawToken}`;
        await sendResetEmail(user.email, resetLink);
      }
    }

    res.json({ message: "Jika email terdaftar, tautan reset telah dikirim." });
  } catch (err) {
    console.error("Forgot Password Error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/auth/reset-password
router.post("/reset-password", async (req, res) => {
  try {
    const { token, newPassword } = req.body || {};
    if (!token || !newPassword) {
      return res
        .status(400)
        .json({ error: "Token dan password baru wajib diisi!" });
    }
    if (!isValidPassword(newPassword)) {
      return res.status(400).json({ error: "Password minimal harus 8 karakter!" });
    }

    const tokenHash = hashRefreshToken(String(token));
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const result = await client.query(
        `SELECT id, user_id FROM password_reset_tokens
         WHERE token_hash = $1 AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP
         FOR UPDATE`,
        [tokenHash],
      );
      const reset = result.rows[0];
      if (!reset) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Token reset tidak valid atau kedaluwarsa." });
      }

      const passwordHash = await hashPassword(newPassword);
      await client.query("UPDATE users SET password_hash = $1 WHERE id = $2", [
        passwordHash,
        reset.user_id,
      ]);
      await client.query(
        "UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = $1",
        [reset.id],
      );
      await client.query(
        "UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND revoked_at IS NULL",
        [reset.user_id],
      );

      await client.query("COMMIT");
      res.json({ message: "Password berhasil direset. Silakan login lagi." });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("Reset Password Error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;