// Set env dummy sebelum memuat server.js agar tidak terkena process.exit(1) dan app.listen()
process.env.SUPABASE_URL = "https://mock.supabase.co";
process.env.SUPABASE_ANON_KEY = "mock-anon-key";
process.env.SUPABASE_SERVICE_ROLE_KEY = "mock-service-key";
process.env.NODE_ENV = "production";
process.env.VERCEL = "1";

const mockQuery = jest.fn();
const mockClient = {
  query: jest.fn(),
  release: jest.fn(),
};
const mockPool = {
  query: mockQuery,
  connect: jest.fn((cb) => {
    if (typeof cb === "function") cb(null, mockClient, jest.fn());
    return Promise.resolve(mockClient);
  }),
};

jest.mock("pg", () => ({
  Pool: jest.fn(() => mockPool),
}));

const mockGetUser = jest.fn();
const mockSignUp = jest.fn();
const mockDeleteUser = jest.fn();
jest.mock("@supabase/supabase-js", () => ({
  createClient: jest.fn(() => ({
    auth: {
      getUser: mockGetUser,
      signInWithPassword: jest.fn(),
      signUp: mockSignUp,
      admin: { getUserById: jest.fn(), deleteUser: mockDeleteUser },
    },
  })),
}));

const request = require("supertest");
const app = require("../server");

describe("Gambit API Unit Tests (Mocked DB & Auth)", () => {
  const authAs = (userId = 1) => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "uid-1" } }, error: null });
    mockQuery.mockResolvedValueOnce({ rows: [{ id: userId }] });
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("GET / mengembalikan status 200 dan pesan server aktif", async () => {
    const res = await request(app).get("/");
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toContain("Backend is alive");
  });

  test("GET /api/health/db reports connected when the database query succeeds", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ "?column?": 1 }] });

    const res = await request(app).get("/api/health/db");

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ status: "connected" });
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  test("GET /api/health/db reports disconnected when the database query fails", async () => {
    mockQuery.mockRejectedValueOnce(new Error("database unavailable"));

    const res = await request(app).get("/api/health/db");

    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({ status: "disconnected" });
  });

  test("POST /api/auth/register gagal (400) jika password kurang dari 8 karakter", async () => {
    const res = await request(app).post("/api/auth/register").send({
      email: "hero@test.com",
      password: "123",
      username: "maul",
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/8 karakter/i);
  });

  test("POST /api/auth/register membedakan profil Supabase yang sudah ada", async () => {
    mockSignUp.mockResolvedValueOnce({
      data: { user: { id: "uid-existing" }, session: null },
      error: null,
    });
    mockQuery.mockRejectedValueOnce({
      code: "23505",
      constraint: "users_supabase_uid_key",
    });

    const res = await request(app).post("/api/auth/register").send({
      email: "hero@test.com",
      password: "password123",
      username: "new-player",
    });

    expect(res.statusCode).toBe(409);
    expect(res.body.error).toMatch(/sudah memiliki profil pemain/i);
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  test("GET /api/auth/lookup-email sudah dihapus (404) agar email user tidak bocor", async () => {
    const res = await request(app).get("/api/auth/lookup-email?username=maul");
    expect(res.statusCode).toBe(404);
  });

  test("POST /api/habits ditolak (401) jika tanpa Authorization header", async () => {
    const res = await request(app).post("/api/habits").send({ name: "Olahraga" });
    expect(res.statusCode).toBe(401);
  });

  test("POST /api/habits gagal (400) jika nama habit kosong", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "uid-1" } }, error: null });
    mockQuery.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // lookup user

    const res = await request(app)
      .post("/api/habits")
      .set("Authorization", "Bearer valid-token")
      .send({ name: "   " });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/empty/i);
  });

  test("POST /api/habits berhasil (200) jika token dan nama habit valid", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "uid-1" } }, error: null });
    mockQuery
      .mockResolvedValueOnce({ rows: [{ id: 1 }] }) // authenticateUser
      .mockResolvedValueOnce({ rows: [{ next_order: 0 }] }) // max sort_order
      .mockResolvedValueOnce({ rows: [] }) // insert habit
      .mockResolvedValueOnce({ rows: [{ id: 10, name: "Baca Buku", streak: 0 }] }); // select habits

    const res = await request(app)
      .post("/api/habits")
      .set("Authorization", "Bearer valid-token")
      .send({ name: "Baca Buku" });

    expect(res.statusCode).toBe(200);
    expect(res.body.habits).toHaveLength(1);
    expect(res.body.habits[0].name).toBe("Baca Buku");
  });

  test("POST /api/gacha/pull gagal (400) jika gems kurang dari 50", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "uid-1" } }, error: null });
    mockQuery.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // authenticateUser
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ gems: 30 }] }) // SELECT gems
      .mockResolvedValueOnce({}); // ROLLBACK

    const res = await request(app)
      .post("/api/gacha/pull")
      .set("Authorization", "Bearer valid-token")
      .send({ bannerType: "standard" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/Not enough gems/i);
  });

  test("POST /api/shop/redeem gagal (400) jika shards tidak cukup", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "uid-1" } }, error: null });
    mockQuery.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // authenticateUser
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // cek inventory (belum punya)
      .mockResolvedValueOnce({ rows: [{ shards: 20 }] }) // cek shards (kurang dari 100)
      .mockResolvedValueOnce({}); // ROLLBACK

    const res = await request(app)
      .post("/api/shop/redeem")
      .set("Authorization", "Bearer valid-token")
      .send({ itemId: "r_blue" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/Shards tidak cukup/i);
  });

  test("POST /api/habits/:id/complete dan DELETE /api/habits/:id gagal (400) jika id tidak valid", async () => {
    authAs();
    const resComplete = await request(app)
      .post("/api/habits/abc/complete")
      .set("Authorization", "Bearer valid-token");
    expect(resComplete.statusCode).toBe(400);

    authAs();
    const resDelete = await request(app)
      .delete("/api/habits/0")
      .set("Authorization", "Bearer valid-token");
    expect(resDelete.statusCode).toBe(400);
  });

  test("POST /api/habits/:id/complete gagal (404) jika habit tidak ditemukan", async () => {
    authAs();
    mockQuery.mockResolvedValueOnce({ rows: [{ last_reset_date: new Date().toISOString() }] }); // resetDailyQuestsIfNeeded
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // SELECT habit
      .mockResolvedValueOnce({}); // ROLLBACK

    const res = await request(app)
      .post("/api/habits/99/complete")
      .set("Authorization", "Bearer valid-token");

    expect(res.statusCode).toBe(404);
  });

  test("POST /api/habits/:id/complete gagal (400) jika habit sudah selesai hari ini", async () => {
    authAs();
    mockQuery.mockResolvedValueOnce({ rows: [{ last_reset_date: new Date().toISOString() }] }); // resetDailyQuestsIfNeeded
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 1, is_completed: true }] }) // SELECT habit
      .mockResolvedValueOnce({}); // ROLLBACK

    const res = await request(app)
      .post("/api/habits/1/complete")
      .set("Authorization", "Bearer valid-token");

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/already completed/i);
  });

  test("POST /api/habits/:id/complete berhasil (200) tier 100% dan naik level", async () => {
    authAs();
    mockQuery.mockResolvedValueOnce({ rows: [{ last_reset_date: new Date().toISOString() }] }); // resetDailyQuestsIfNeeded
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: 1, is_completed: false }] }) // SELECT habit
      .mockResolvedValueOnce({ rows: [{ count: "2" }] }) // completedToday < 5
      .mockResolvedValueOnce({}) // UPDATE habits
      .mockResolvedValueOnce({}) // INSERT daily_activity
      .mockResolvedValueOnce({ rows: [{ gems: 10, level: 1, exp: 70 }] }) // SELECT user (+50 exp -> 120 -> lvl 2, exp 20)
      .mockResolvedValueOnce({}) // UPDATE users
      .mockResolvedValueOnce({ rows: [{ id: 1, gems: 40, level: 2, exp: 20 }] }) // updatedUser
      .mockResolvedValueOnce({ rows: [{ id: 1, is_completed: true }] }) // updatedHabits
      .mockResolvedValueOnce({ rows: [{ item_id: "r_blue" }] }) // inventory
      .mockResolvedValueOnce({}); // COMMIT

    const res = await request(app)
      .post("/api/habits/1/complete")
      .set("Authorization", "Bearer valid-token");

    expect(res.statusCode).toBe(200);
    expect(res.body.rewardInfo).toEqual({ earnedExp: 50, earnedGems: 30, tier: "100%" });
    expect(res.body.user.level).toBe(2);
    expect(res.body.user.exp).toBe(20);
  });

  test("POST /api/habits/:id/complete berhasil (200) tier 50% dan 10%", async () => {
    authAs();
    mockQuery.mockResolvedValueOnce({ rows: [{ last_reset_date: new Date().toISOString() }] }); // resetDailyQuestsIfNeeded
    mockClient.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ id: 2, is_completed: false }] })
      .mockResolvedValueOnce({ rows: [{ count: "5" }] }) // tier 50%
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ gems: 0, level: 1, exp: 0 }] })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ id: 1, gems: 15, level: 1, exp: 25 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({});

    const res50 = await request(app)
      .post("/api/habits/2/complete")
      .set("Authorization", "Bearer valid-token");
    expect(res50.statusCode).toBe(200);
    expect(res50.body.rewardInfo).toEqual({ earnedExp: 25, earnedGems: 15, tier: "50%" });

    authAs();
    mockQuery.mockResolvedValueOnce({ rows: [{ last_reset_date: new Date().toISOString() }] }); // resetDailyQuestsIfNeeded
    mockClient.query
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ id: 3, is_completed: false }] })
      .mockResolvedValueOnce({ rows: [{ count: "10" }] }) // tier 10%
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ gems: 0, level: 1, exp: 0 }] })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ id: 1, gems: 3, level: 1, exp: 5 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({});

    const res10 = await request(app)
      .post("/api/habits/3/complete")
      .set("Authorization", "Bearer valid-token");
    expect(res10.statusCode).toBe(200);
    expect(res10.body.rewardInfo).toEqual({ earnedExp: 5, earnedGems: 3, tier: "10%" });
  });

  test("POST /api/gacha/pull berhasil (200) hard pity standard banner", async () => {
    authAs();
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ gems: 100 }] }) // SELECT gems
      .mockResolvedValueOnce({}) // UPDATE gems - 50
      .mockResolvedValueOnce({ rows: [{ standard_pity: 19, limited_guaranteed: false }] }) // pity 19 -> 20 (hard pity)
      .mockResolvedValueOnce({}) // UPDATE pity = 0
      .mockResolvedValueOnce({ rows: [] }) // invCheck (item baru)
      .mockResolvedValueOnce({}) // INSERT inventory
      .mockResolvedValueOnce({ rows: [{ id: 1, gems: 50 }] }) // updatedUser
      .mockResolvedValueOnce({ rows: [{ item_id: "ssr_starforge" }] }) // inventory
      .mockResolvedValueOnce({}) // INSERT gacha_history
      .mockResolvedValueOnce({}); // COMMIT

    const res = await request(app)
      .post("/api/gacha/pull")
      .set("Authorization", "Bearer valid-token")
      .send({ bannerType: "standard" });

    expect(res.statusCode).toBe(200);
    expect(res.body.isTopTierPull).toBe(true);
    expect(res.body.isPityReward).toBe(true);
    expect(res.body.isDuplicate).toBe(false);
    expect(res.body.pulledItem.rarity).toBe("SSR");
  });

  test("POST /api/gacha/pull berhasil (200) limited guaranteed duplikat jadi 50 shards", async () => {
    authAs();
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ gems: 100 }] }) // SELECT gems
      .mockResolvedValueOnce({}) // UPDATE gems
      .mockResolvedValueOnce({ rows: [{ limited_pity: 19, limited_guaranteed: true }] }) // hard pity + guaranteed
      .mockResolvedValueOnce({}) // UPDATE limited_pity = 0, limited_guaranteed = false
      .mockResolvedValueOnce({ rows: [{ item_id: "ssr_matrix" }] }) // invCheck (duplikat)
      .mockResolvedValueOnce({}) // UPDATE shards + 50
      .mockResolvedValueOnce({ rows: [{ id: 1, gems: 50, shards: 50 }] }) // updatedUser
      .mockResolvedValueOnce({ rows: [{ item_id: "ssr_matrix" }] }) // inventory
      .mockResolvedValueOnce({}) // INSERT gacha_history
      .mockResolvedValueOnce({}); // COMMIT

    const res = await request(app)
      .post("/api/gacha/pull")
      .set("Authorization", "Bearer valid-token")
      .send({ bannerType: "limited" });

    expect(res.statusCode).toBe(200);
    expect(res.body.bannerResult).toBe("limited_guaranteed");
    expect(res.body.isDuplicate).toBe(true);
    expect(res.body.shardsEarned).toBe(50);
  });

  test("POST /api/shop/redeem berhasil (200) menukar shards dengan item", async () => {
    authAs();
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // belum punya
      .mockResolvedValueOnce({ rows: [{ shards: 500 }] }) // cukup untuk shop_aurora (450)
      .mockResolvedValueOnce({}) // UPDATE shards
      .mockResolvedValueOnce({}) // INSERT inventory
      .mockResolvedValueOnce({ rows: [{ id: 1, shards: 50 }] }) // updatedUser
      .mockResolvedValueOnce({ rows: [{ item_id: "shop_aurora" }] }) // inventory
      .mockResolvedValueOnce({}); // COMMIT

    const res = await request(app)
      .post("/api/shop/redeem")
      .set("Authorization", "Bearer valid-token")
      .send({ itemId: "shop_aurora" });

    expect(res.statusCode).toBe(200);
    expect(res.body.redeemedItem.id).toBe("shop_aurora");
    expect(res.body.user.shards).toBe(50);
  });

  test("POST /api/shop/buy-shield gagal (400) jika shards < 120 dan berhasil (200) jika cukup", async () => {
    authAs();
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ shards: 100 }] }) // < 120
      .mockResolvedValueOnce({}); // ROLLBACK

    const resFail = await request(app)
      .post("/api/shop/buy-shield")
      .set("Authorization", "Bearer valid-token");
    expect(resFail.statusCode).toBe(400);

    authAs();
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ shards: 150 }] }) // >= 120
      .mockResolvedValueOnce({}) // UPDATE shards & streak_shield
      .mockResolvedValueOnce({ rows: [{ id: 1, shards: 30, streak_shield: 1 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({}); // COMMIT

    const resOk = await request(app)
      .post("/api/shop/buy-shield")
      .set("Authorization", "Bearer valid-token");
    expect(resOk.statusCode).toBe(200);
    expect(resOk.body.user.streak_shield).toBe(1);
  });

  test("POST /api/gacha/equip dan unequip berhasil (200) untuk item yang dimiliki", async () => {
    authAs();
    mockQuery
      .mockResolvedValueOnce({ rows: [{ item_id: "r_blue" }] }) // checkOwn
      .mockResolvedValueOnce({}) // UPDATE equipped_border
      .mockResolvedValueOnce({ rows: [{ id: 1, username: "maul", gems: 50, equipped_border: "r_blue" }] })
      .mockResolvedValueOnce({ rows: [{ item_id: "r_blue" }] });

    const resEquip = await request(app)
      .post("/api/gacha/equip")
      .set("Authorization", "Bearer valid-token")
      .send({ itemId: "r_blue" });
    expect(resEquip.statusCode).toBe(200);
    expect(resEquip.body.user.equipped_border).toBe("r_blue");

    authAs();
    mockQuery
      .mockResolvedValueOnce({}) // UPDATE equipped_border = NULL
      .mockResolvedValueOnce({ rows: [{ id: 1, username: "maul", gems: 50, equipped_border: null }] })
      .mockResolvedValueOnce({ rows: [{ item_id: "r_blue" }] });

    const resUnequip = await request(app)
      .post("/api/gacha/unequip")
      .set("Authorization", "Bearer valid-token")
      .send({ itemId: "r_blue" });
    expect(resUnequip.statusCode).toBe(200);
    expect(resUnequip.body.user.equipped_border).toBeNull();
  });

  test("POST /api/admin/banner/create menolak non-admin (403) dan input tidak valid (400)", async () => {
    authAs();
    mockQuery.mockResolvedValueOnce({ rows: [{ role: "user" }] });
    const resForbidden = await request(app)
      .post("/api/admin/banner/create")
      .set("Authorization", "Bearer valid-token")
      .send({ name: "Event", rateUpItemId: "ssr_matrix", startDate: "2026-12-01", durationDays: 7 });
    expect(resForbidden.statusCode).toBe(403);

    authAs();
    mockQuery.mockResolvedValueOnce({ rows: [{ role: "admin" }] });
    const resInvalid = await request(app)
      .post("/api/admin/banner/create")
      .set("Authorization", "Bearer valid-token")
      .send({ name: "Event", rateUpItemId: "ssr_matrix", startDate: "invalid-date", durationDays: -1 });
    expect(resInvalid.statusCode).toBe(400);
  });

  test("DELETE /api/habits/:id mengembalikan 404 jika habit tidak ditemukan", async () => {
    authAs();
    mockQuery.mockResolvedValueOnce({ rowCount: 0 });
    const res = await request(app)
      .delete("/api/habits/999")
      .set("Authorization", "Bearer valid-token");
    expect(res.statusCode).toBe(404);
  });

  test("POST /api/habits/reorder berhasil (200) secara atomic dalam transaksi", async () => {
    authAs();
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({}) // UPDATE habit 1
      .mockResolvedValueOnce({}) // UPDATE habit 2
      .mockResolvedValueOnce({ rows: [{ id: 2, sort_order: 0 }, { id: 1, sort_order: 1 }] }) // SELECT
      .mockResolvedValueOnce({}); // COMMIT

    const res = await request(app)
      .post("/api/habits/reorder")
      .set("Authorization", "Bearer valid-token")
      .send({ habitIds: [2, 1] });
    expect(res.statusCode).toBe(200);
    expect(res.body.habits).toHaveLength(2);
  });
});
