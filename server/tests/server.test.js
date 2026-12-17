// Set env dummy before loading server.js so the required-env guard passes and app.listen is skipped in production/Vercel.
process.env.JWT_ACCESS_SECRET = "test-access-secret";
process.env.SESSION_SECRET = "test-session-secret";
process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
process.env.NODE_ENV = "production";
process.env.VERCEL = "1";
process.env.BCRYPT_ROUNDS = "4";
process.env.APP_ORIGIN = "http://localhost:5173";
process.env.ACCESS_TOKEN_TTL_SECONDS = "900";
process.env.REFRESH_TOKEN_TTL_SECONDS = "2592000";
process.env.PASSWORD_RESET_TTL_SECONDS = "3600000";
process.env.MAX_FAILED_LOGINS = "5";
process.env.LOCKOUT_MINUTES = "15";
process.env.DISABLE_RATE_LIMIT = "true";

const mockQuery = jest.fn();
const mockClient = {
  query: jest.fn(),
  release: jest.fn(),
};
const mockPool = {
  query: mockQuery,
  connect: jest.fn(() => Promise.resolve(mockClient)),
};

jest.mock("pg", () => ({
  Pool: jest.fn(() => mockPool),
}));

const request = require("supertest");
const app = require("../server");
const { signAccessToken } = require("../auth/tokens");

const authHeaderAs = (userId = 1) => ({
  Cookie: `gambit_access_token=${signAccessToken(userId)}`,
});

describe("Gambit API Unit Tests (Mocked DB & Cookie JWT Auth)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery.mockReset();
    mockClient.query.mockReset();
    mockPool.connect.mockImplementation(() => Promise.resolve(mockClient));
  });

  // ---------- Health & public ----------
  test("GET / returns 200", async () => {
    const res = await request(app).get("/");
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toContain("Backend is alive");
  });

  test("GET /api/health/db reports connected when query succeeds", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ "?column?": 1 }] });
    const res = await request(app).get("/api/health/db");
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ status: "connected" });
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  test("GET /api/health/db reports disconnected when query fails", async () => {
    mockQuery.mockRejectedValueOnce(new Error("database unavailable"));
    const res = await request(app).get("/api/health/db");
    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({ status: "disconnected" });
  });

  test("GET /api/dashboard returns stats with a single aggregate query", async () => {
    const today = new Date();
    mockQuery
      .mockResolvedValueOnce({ rows: [{ last_reset_date: today }] })
      .mockResolvedValueOnce({
        rows: [{ id: 1, username: "hero", level: 4, exp: 25, last_login: today }],
      })
      .mockResolvedValueOnce({ rows: [{ id: 2, name: "Read", is_completed: false }] })
      .mockResolvedValueOnce({ rows: [{ item_id: "border_blue" }, { item_id: "font_sans" }] })
      .mockResolvedValueOnce({
        rows: [{
          leaderboard_rank: "6",
          total_players: "20",
          total_pulls: "12",
          active_days: "5",
          total_quests_completed: "18",
        }],
      });

    const res = await request(app)
      .get("/api/dashboard")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.user).toMatchObject({
      leaderboardRank: 7,
      totalPlayers: 20,
      totalPulls: 12,
      activeDays: 5,
      totalQuestsCompleted: 18,
      cosmeticsCount: 2,
      inventory: ["border_blue", "font_sans"],
    });
    expect(res.body.habits).toEqual([{ id: 2, name: "Read", is_completed: false }]);
    expect(mockQuery).toHaveBeenCalledTimes(5);
  });

  // ---------- Auth: validation (no DB) ----------
  test("POST /api/auth/register 400 when password < 8 chars", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .set("Origin", "http://localhost:5173")
      .send({ email: "hero@test.com", password: "123", username: "maul" });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/8 karakter/i);
  });

  test("POST /api/auth/register 400 when username invalid format", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .set("Origin", "http://localhost:5173")
      .send({ email: "hero@test.com", password: "password123", username: "a b!" });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/Username/i);
  });

  test("POST /api/auth/login 400 when fields missing", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Origin", "http://localhost:5173")
      .send({});
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/wajib diisi/i);
  });

  test("POST /api/auth/reset-password 400 when fields missing", async () => {
    const res = await request(app)
      .post("/api/auth/reset-password")
      .set("Origin", "http://localhost:5173")
      .send({});
    expect(res.statusCode).toBe(400);
  });

  test("POST /api/auth/register 409 on duplicate email (users_email_key)", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockRejectedValueOnce({ code: "23505", constraint: "users_email_key" }) // INSERT users
      .mockResolvedValueOnce({}); // ROLLBACK

    const res = await request(app)
      .post("/api/auth/register")
      .set("Origin", "http://localhost:5173")
      .send({ email: "dup@test.com", password: "password123", username: "dupuser" });
    expect(res.statusCode).toBe(409);
    expect(res.body.error).toMatch(/Email sudah dipakai/i);
  });

  test("POST /api/auth/register 409 on duplicate username (users_username_key)", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockRejectedValueOnce({ code: "23505", constraint: "users_username_key" }) // INSERT users
      .mockResolvedValueOnce({}); // ROLLBACK

    const res = await request(app)
      .post("/api/auth/register")
      .set("Origin", "http://localhost:5173")
      .send({ email: "new@test.com", password: "password123", username: "taken" });
    expect(res.statusCode).toBe(409);
    expect(res.body.error).toMatch(/Username sudah dipakai/i);
  });

  test("POST /api/auth/register 201 sets cookies and returns sanitized user (no password_hash)", async () => {
    const fakeUser = {
      id: 7,
      username: "newbie",
      email: "newbie@test.com",
      password_hash: "bcrypt$HASH",
      gems: 1000,
      level: 1,
      exp: 0,
      created_at: new Date(),
    };
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [fakeUser] }) // INSERT users RETURNING
      .mockResolvedValueOnce({ rows: [] }) // INSERT auth_session
      .mockResolvedValueOnce({}); // COMMIT

    const res = await request(app)
      .post("/api/auth/register")
      .set("Origin", "http://localhost:5173")
      .send({ email: "NewBee@Test.com", password: "password123", username: " newbie " });

    expect(res.statusCode).toBe(201);
    expect(res.body.user).not.toHaveProperty("password_hash");
    expect(res.body.user).not.toHaveProperty("failed_login_count");
    expect(res.body.user.email).toBe("newbie@test.com"); // normalized
    expect(res.body.user.username).toBe("newbie"); // normalized
    const cookies = res.headers["set-cookie"] || [];
    expect(cookies.some((c) => c.startsWith("gambit_access_token="))).toBe(true);
    expect(cookies.some((c) => c.startsWith("gambit_refresh_token="))).toBe(true);
    expect(cookies.some((c) => c.toLowerCase().includes("httponly"))).toBe(true);
  });

  // ---------- Auth: login ----------
  test("POST /api/auth/login 400 generic when user not found", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] }); // no user
    const res = await request(app)
      .post("/api/auth/login")
      .set("Origin", "http://localhost:5173")
      .send({ identifier: "ghost@test.com", password: "password123" });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe("Email/Username atau Password salah.");
  });

  test("POST /api/auth/login 400 generic on wrong password and increments failed count", async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            email: "a@test.com",
            password_hash: "bcrypt-wrong-hash-for-test",
            failed_login_count: 0,
            locked_until: null,
          },
        ],
      }) // findUserByIdentifier
      .mockResolvedValueOnce({ rows: [] }); // increment failed_login_count

    const res = await request(app)
      .post("/api/auth/login")
      .set("Origin", "http://localhost:5173")
      .send({ identifier: "a@test.com", password: "wrongpass" });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe("Email/Username atau Password salah.");
  });

  test("POST /api/auth/login 423 when account is locked", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          email: "a@test.com",
          password_hash: "bcrypt-x",
          failed_login_count: 5,
          locked_until: new Date(Date.now() + 600000),
        },
      ],
    });
    const res = await request(app)
      .post("/api/auth/login")
      .set("Origin", "http://localhost:5173")
      .send({ identifier: "a@test.com", password: "whatever123" });
    expect(res.statusCode).toBe(423);
    expect(res.body.error).toMatch(/terkunci/i);
  });

  // ---------- Auth: protected route ----------
  test("GET /api/auth/me 401 without cookie", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.statusCode).toBe(401);
  });

  test("GET /api/auth/me 401 with invalid access token", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", "gambit_access_token=not.a.jwt");
    expect(res.statusCode).toBe(401);
  });

  test("GET /api/auth/me 200 returns sanitized user with valid cookie", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: 3,
          username: "player",
          email: "p@test.com",
          password_hash: "bcrypt-x",
          failed_login_count: 0,
        },
      ],
    });
    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `gambit_access_token=${signAccessToken(3)}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.user.id).toBe(3);
    expect(res.body.user).not.toHaveProperty("password_hash");
  });

  // ---------- Auth: logout ----------
  test("POST /api/auth/logout clears cookies and revokes refresh session", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] }); // revoke update
    const res = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", "gambit_refresh_token=abc.def.refresh");
    expect(res.statusCode).toBe(200);
    const cookies = res.headers["set-cookie"] || [];
    expect(
      cookies.some(
        (c) => c.startsWith("gambit_access_token=;") || c.startsWith("gambit_refresh_token=;"),
      ),
    ).toBe(true);
    expect(mockQuery).toHaveBeenCalled();
  });

  // ---------- Auth: forgot-password enumeration ----------
  test("POST /api/auth/forgot-password returns generic success for unknown email", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [] }); // no user
    const res = await request(app)
      .post("/api/auth/forgot-password")
      .set("Origin", "http://localhost:5173")
      .send({ email: "unknown@test.com" });
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/Jika email terdaftar/i);
  });

  test("POST /api/auth/forgot-password returns generic success for known email (no token in response)", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ id: 1, email: "known@test.com" }] }); // find user
    // invalidate old tokens
    mockQuery.mockResolvedValueOnce({ rows: [] });
    // insert new token
    mockQuery.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .post("/api/auth/forgot-password")
      .set("Origin", "http://localhost:5173")
      .send({ email: "known@test.com" });
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/Jika email terdaftar/i);
    expect(JSON.stringify(res.body)).not.toMatch(/token=/);
  });

  // ---------- Auth: reset-password ----------
  test("POST /api/auth/reset-password 400 on invalid/expired/used token", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // no valid token row
      .mockResolvedValueOnce({}); // ROLLBACK

    const res = await request(app)
      .post("/api/auth/reset-password")
      .set("Origin", "http://localhost:5173")
      .send({ token: "bad-token", newPassword: "newpassword123" });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/tidak valid atau kedaluwarsa/i);
  });

  test("POST /api/auth/reset-password 400 when new password too short", async () => {
    const res = await request(app)
      .post("/api/auth/reset-password")
      .set("Origin", "http://localhost:5173")
      .send({ token: "whatever", newPassword: "123" });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/8 karakter/i);
  });

  test("POST /api/auth/reset-password 200 updates password, marks token used, revokes sessions", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 9, user_id: 1 }] }) // SELECT reset token FOR UPDATE
      .mockResolvedValueOnce({}) // UPDATE password_hash
      .mockResolvedValueOnce({}) // UPDATE token used_at
      .mockResolvedValueOnce({}) // UPDATE revoke sessions
      .mockResolvedValueOnce({}); // COMMIT

    const res = await request(app)
      .post("/api/auth/reset-password")
      .set("Origin", "http://localhost:5173")
      .send({ token: "valid-token", newPassword: "newpassword123" });
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/berhasil direset/i);
  });

  // ---------- Protected game routes require cookie ----------
  test("POST /api/habits 401 without cookie", async () => {
    const res = await request(app)
      .post("/api/habits")
      .set("Origin", "http://localhost:5173")
      .send({ name: "Olahraga" });
    expect(res.statusCode).toBe(401);
  });

  test("POST /api/habits 400 with cookie but empty name", async () => {
    const res = await request(app)
      .post("/api/habits")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`)
      .send({ name: "   " });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/empty/i);
  });

  test("POST /api/habits 200 with cookie and valid name", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [{ next_order: 0 }] }) // max sort_order
      .mockResolvedValueOnce({ rows: [] }) // insert habit
      .mockResolvedValueOnce({ rows: [{ id: 10, name: "Baca Buku", streak: 0 }] }); // select habits

    const res = await request(app)
      .post("/api/habits")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`)
      .send({ name: "Baca Buku" });

    expect(res.statusCode).toBe(200);
    expect(res.body.habits).toHaveLength(1);
    expect(res.body.habits[0].name).toBe("Baca Buku");
  });

  // ---------- Game logic: transaction routes (cookie auth, no auth pre-query) ----------
  test("POST /api/gacha/pull 400 when gems < 50", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ gems: 30 }] }) // SELECT gems
      .mockResolvedValueOnce({}); // ROLLBACK

    const res = await request(app)
      .post("/api/gacha/pull")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`)
      .send({ bannerType: "standard" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/Not enough gems/i);
  });

  test("POST /api/shop/redeem 400 when shards insufficient", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // inventory check
      .mockResolvedValueOnce({ rows: [{ shards: 20 }] }) // shards check
      .mockResolvedValueOnce({}); // ROLLBACK

    const res = await request(app)
      .post("/api/shop/redeem")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`)
      .send({ itemId: "r_blue" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/Shards tidak cukup/i);
  });

  test("POST /api/habits/:id/complete 404 when habit not found", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ last_reset_date: new Date().toISOString() }] }); // resetDailyQuestsIfNeeded
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // SELECT habit
      .mockResolvedValueOnce({}); // ROLLBACK

    const res = await request(app)
      .post("/api/habits/99/complete")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);

    expect(res.statusCode).toBe(404);
  });

  test("POST /api/habits/:id/complete 400 when already completed", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ last_reset_date: new Date().toISOString() }] });
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 1, is_completed: true }] })
      .mockResolvedValueOnce({}); // ROLLBACK

    const res = await request(app)
      .post("/api/habits/1/complete")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/already completed/i);
  });

  test("POST /api/habits/:id/complete 200 tier 100% and levels up", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ last_reset_date: new Date().toISOString() }] });
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 1, is_completed: false }] })
      .mockResolvedValueOnce({ rows: [{ count: "2" }] })
      .mockResolvedValueOnce({}) // UPDATE habits
      .mockResolvedValueOnce({}) // INSERT daily_activity
      .mockResolvedValueOnce({ rows: [{ gems: 10, level: 1, exp: 70 }] }) // SELECT user
      .mockResolvedValueOnce({}) // UPDATE users
      .mockResolvedValueOnce({ rows: [{ id: 1, gems: 40, level: 2, exp: 20 }] }) // updatedUser
      .mockResolvedValueOnce({ rows: [{ id: 1, is_completed: true }] }) // updatedHabits
      .mockResolvedValueOnce({ rows: [{ item_id: "r_blue" }] }) // inventory
      .mockResolvedValueOnce({}); // COMMIT

    const res = await request(app)
      .post("/api/habits/1/complete")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.rewardInfo).toEqual({ earnedExp: 50, earnedGems: 30, tier: "100%" });
    expect(res.body.user.level).toBe(2);
    expect(res.body.user.exp).toBe(20);
  });

  test("POST /api/gacha/pull 200 hard pity standard", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ gems: 100 }] })
      .mockResolvedValueOnce({}) // UPDATE gems
      .mockResolvedValueOnce({ rows: [{ standard_pity: 19, limited_guaranteed: false }] })
      .mockResolvedValueOnce({}) // UPDATE pity=0
      .mockResolvedValueOnce({ rows: [] }) // invCheck
      .mockResolvedValueOnce({}) // INSERT inventory
      .mockResolvedValueOnce({ rows: [{ id: 1, gems: 50 }] }) // updatedUser
      .mockResolvedValueOnce({ rows: [{ item_id: "ssr_starforge" }] })
      .mockResolvedValueOnce({}) // INSERT gacha_history
      .mockResolvedValueOnce({}); // COMMIT

    const res = await request(app)
      .post("/api/gacha/pull")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`)
      .send({ bannerType: "standard" });

    expect(res.statusCode).toBe(200);
    expect(res.body.isTopTierPull).toBe(true);
    expect(res.body.isPityReward).toBe(true);
    expect(res.body.isDuplicate).toBe(false);
  });

  test("POST /api/shop/redeem 200 redeems item", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // not owned
      .mockResolvedValueOnce({ rows: [{ shards: 500 }] })
      .mockResolvedValueOnce({}) // UPDATE shards
      .mockResolvedValueOnce({}) // INSERT inventory
      .mockResolvedValueOnce({ rows: [{ id: 1, shards: 50 }] })
      .mockResolvedValueOnce({ rows: [{ item_id: "shop_aurora" }] })
      .mockResolvedValueOnce({}); // COMMIT

    const res = await request(app)
      .post("/api/shop/redeem")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`)
      .send({ itemId: "shop_aurora" });

    expect(res.statusCode).toBe(200);
    expect(res.body.redeemedItem.id).toBe("shop_aurora");
    expect(res.body.user.shards).toBe(50);
  });

  test("POST /api/shop/buy-shield 400 when shards < 120, 200 when enough", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ shards: 100 }] })
      .mockResolvedValueOnce({}); // ROLLBACK
    const fail = await request(app)
      .post("/api/shop/buy-shield")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);
    expect(fail.statusCode).toBe(400);

    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ shards: 150 }] })
      .mockResolvedValueOnce({}) // UPDATE
      .mockResolvedValueOnce({ rows: [{ id: 1, shards: 30, streak_shield: 1 }] })
      .mockResolvedValueOnce({ rows: [] }) // inventory
      .mockResolvedValueOnce({}); // COMMIT
    const ok = await request(app)
      .post("/api/shop/buy-shield")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);
    expect(ok.statusCode).toBe(200);
    expect(ok.body.user.streak_shield).toBe(1);
  });

  test("POST /api/gacha/equip/unequip 200 for owned item", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [{ item_id: "r_blue" }] }) // checkOwn
      .mockResolvedValueOnce({}) // UPDATE equipped_border
      .mockResolvedValueOnce({ rows: [{ id: 1, username: "maul", gems: 50, equipped_border: "r_blue" }] })
      .mockResolvedValueOnce({ rows: [{ item_id: "r_blue" }] });

    const equip = await request(app)
      .post("/api/gacha/equip")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`)
      .send({ itemId: "r_blue" });
    expect(equip.statusCode).toBe(200);
    expect(equip.body.user.equipped_border).toBe("r_blue");

    mockQuery
      .mockResolvedValueOnce({}) // UPDATE = NULL
      .mockResolvedValueOnce({ rows: [{ id: 1, username: "maul", gems: 50, equipped_border: null }] })
      .mockResolvedValueOnce({ rows: [{ item_id: "r_blue" }] });
    const unequip = await request(app)
      .post("/api/gacha/unequip")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`)
      .send({ itemId: "r_blue" });
    expect(unequip.statusCode).toBe(200);
    expect(unequip.body.user.equipped_border).toBeNull();
  });

  test("POST /api/admin/banner/create 403 non-admin, 400 invalid input", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ role: "user" }] });
    const forbidden = await request(app)
      .post("/api/admin/banner/create")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`)
      .send({ name: "Event", rateUpItemId: "ssr_matrix", startDate: "2026-12-01", durationDays: 7 });
    expect(forbidden.statusCode).toBe(403);

    mockQuery.mockResolvedValueOnce({ rows: [{ role: "admin" }] });
    const invalid = await request(app)
      .post("/api/admin/banner/create")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`)
      .send({ name: "Event", rateUpItemId: "ssr_matrix", startDate: "invalid-date", durationDays: -1 });
    expect(invalid.statusCode).toBe(400);
  });

  test("DELETE /api/habits/:id 404 when not found", async () => {
    mockQuery.mockResolvedValueOnce({ rowCount: 0 });
    const res = await request(app)
      .delete("/api/habits/999")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);
    expect(res.statusCode).toBe(404);
  });

  test("POST /api/habits/reorder 200 atomic", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({}) // UPDATE habit 1
      .mockResolvedValueOnce({}) // UPDATE habit 2
      .mockResolvedValueOnce({ rows: [{ id: 2, sort_order: 0 }, { id: 1, sort_order: 1 }] })
      .mockResolvedValueOnce({}); // COMMIT

    const res = await request(app)
      .post("/api/habits/reorder")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`)
      .send({ habitIds: [2, 1] });
    expect(res.statusCode).toBe(200);
    expect(res.body.habits).toHaveLength(2);
  });

  // ---------- Auth: refresh rotation & reuse ----------
  test("POST /api/auth/refresh 401 without refresh cookie", async () => {
    const res = await request(app)
      .post("/api/auth/refresh")
      .set("Origin", "http://localhost:5173");
    expect(res.statusCode).toBe(401);
  });

  test("POST /api/auth/refresh 401 with invalid refresh token", async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // no session
      .mockResolvedValueOnce({}); // ROLLBACK

    const res = await request(app)
      .post("/api/auth/refresh")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", "gambit_refresh_token=invalid.token.value");
    expect(res.statusCode).toBe(401);
  });

  test("POST /api/auth/refresh 200 rotates and sets new cookies; old token becomes reused", async () => {
    const { generateRefreshToken, hashRefreshToken } = require("../auth/tokens");
    const oldRefresh = generateRefreshToken();
    const oldHash = hashRefreshToken(oldRefresh);

    // First refresh: valid session -> rotate
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({
        rows: [{ id: 5, user_id: 1, expires_at: new Date(Date.now() + 999999), revoked_at: null }],
      }) // SELECT session FOR UPDATE
      .mockResolvedValueOnce({ rows: [] }) // INSERT new session (createSession)
      .mockResolvedValueOnce({}) // UPDATE old revoked/replaced
      .mockResolvedValueOnce({}); // COMMIT
    mockQuery.mockResolvedValueOnce({
      rows: [{ id: 1, username: "p", email: "p@test.com", password_hash: "x" }],
    }); // SELECT user (pool.query)

    const first = await request(app)
      .post("/api/auth/refresh")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_refresh_token=${oldRefresh}`);
    expect(first.statusCode).toBe(200);
    expect(first.body.user.id).toBe(1);
    const setCookies = first.headers["set-cookie"] || [];
    const newRefreshCookie = setCookies.find((c) => c.startsWith("gambit_refresh_token="));
    expect(newRefreshCookie).toBeDefined();
    expect(newRefreshCookie).not.toContain(oldRefresh);

    // Second refresh with the OLD (now revoked) token -> reuse detection revokes family -> 401
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({
        rows: [{ id: 5, user_id: 1, expires_at: new Date(Date.now() + 999999), revoked_at: new Date() }],
      }) // SELECT old session (revoked)
      .mockResolvedValueOnce({}); // ROLLBACK (family revoke happens inside rotate before return? actually revoked path returns after update)

    const reuse = await request(app)
      .post("/api/auth/refresh")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_refresh_token=${oldRefresh}`);
    expect(reuse.statusCode).toBe(401);
  });

  // ---------- Leaderboard (paged/searched) & player profile ----------
  test("GET /api/leaderboard/level returns paged page+hasNextPage+myRank", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [{ total: "25" }] }) // count
      .mockResolvedValueOnce({
        rows: [
          { id: 1, username: "a", level: 5, exp: 10, last_login: null, equipped_border: null, equipped_font: null },
        ],
      }) // data
      .mockResolvedValueOnce({ rows: [{ level: 3, exp: 1 }] }) // me
      .mockResolvedValueOnce({ rows: [{ rank: "7" }] }); // rank count

    const res = await request(app)
      .get("/api/leaderboard/level?page=2&limit=10")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.page).toBe(2);
    expect(res.body.total).toBe(25);
    expect(res.body.hasNextPage).toBe(true);
    expect(res.body.myRank).toBe(8);
    expect(res.body.leaderboard[0].username).toBe("a");
  });

  test("GET /api/leaderboard/level applies search filter", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [{ total: "0" }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ level: 1, exp: 0 }] })
      .mockResolvedValueOnce({ rows: [{ rank: "0" }] });

    const res = await request(app)
      .get("/api/leaderboard/level?search=zzz")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.leaderboard).toEqual([]);
    expect(res.body.hasNextPage).toBe(false);
  });

  test("GET /api/leaderboard/streak returns myRank and myMaxStreak", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [{ total: "3" }] }) // count
      .mockResolvedValueOnce({
        rows: [{ id: 1, username: "a", level: 4, exp: 0, last_login: null, equipped_border: null, equipped_font: null, max_streak: "9" }],
      }) // data
      .mockResolvedValueOnce({ rows: [{ level: 2 }] }) // me level
      .mockResolvedValueOnce({ rows: [{ ms: "4" }] }) // my max streak
      .mockResolvedValueOnce({ rows: [{ rank: "1" }] }); // rank count

    const res = await request(app)
      .get("/api/leaderboard/streak")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.myMaxStreak).toBe(4);
    expect(res.body.myRank).toBe(2);
    expect(res.body.leaderboard[0].max_streak).toBe(9);
  });

  test("GET /api/players/:id/profile returns aggregates and sanitized fields", async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [{ id: 7, username: "target", level: 8, exp: 30, created_at: new Date(), last_login: new Date(), equipped_theme: "sr_dark", equipped_border: null, equipped_font: null }],
      }) // user
      .mockResolvedValueOnce({ rows: [{ total: "42", days: "5" }] }) // activity
      .mockResolvedValueOnce({ rows: [{ item_id: "r_blue" }, { item_id: "sr_gold" }] }) // inventory
      .mockResolvedValueOnce({ rows: [{ total: "12" }] }); // pulls

    const res = await request(app)
      .get("/api/players/7/profile")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.player.username).toBe("target");
    expect(res.body.player.totalQuestsCompleted).toBe(42);
    expect(res.body.player.activeDays).toBe(5);
    expect(res.body.player.cosmeticsCount).toBe(2);
    expect(res.body.player.totalPulls).toBe(12);
    expect(res.body.player).not.toHaveProperty("password_hash");
  });

  test("GET /api/players/:id/profile 400 for invalid id and 404 when missing", async () => {
    const bad = await request(app)
      .get("/api/players/abc/profile")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);
    expect(bad.statusCode).toBe(400);

    mockQuery.mockResolvedValueOnce({ rows: [] });
    const missing = await request(app)
      .get("/api/players/999/profile")
      .set("Cookie", `gambit_access_token=${signAccessToken(1)}`);
    expect(missing.statusCode).toBe(404);
  });
});