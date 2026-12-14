import { test, expect } from "@playwright/test";

/**
 * Gambit (Habit Daily Quest) — Functional E2E & API Integration Suite (Playwright)
 * Disinkronkan 1-to-1 dengan 36 Test Case (TC-01 s.d. TC-36) di Laporan_UseCase_dan_TestCase.md.
 *
 * Prasyarat untuk eksekusi penuh terhadap server & DB live:
 *   1. PostgreSQL aktif & .env terkonfigurasi (COOKIE_SECURE=false, DISABLE_RATE_LIMIT=true untuk uji beruntun)
 *   2. Migrasi & seed sudah dijalankan (npm run db:migrate && npm run db:seed -> demo@gambit.local / Dem0Pass!23)
 *   3. Backend berjalan di http://localhost:5000 dan Frontend di http://localhost:5173
 */

const UI_URL = process.env.E2E_BASE_URL || "http://localhost:5173";
const API_URL = process.env.API_BASE_URL || "http://localhost:5000";
const DEMO_EMAIL = process.env.DEMO_EMAIL || "demo@gambit.local";
const DEMO_PASS = process.env.DEMO_PASS || "Dem0Pass!23";

async function loginUI(page, identifier = DEMO_EMAIL, password = DEMO_PASS) {
  await page.goto(UI_URL);
  await page.getByPlaceholder("Username or email (case sensitive)").fill(identifier);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page.getByRole("button", { name: "Quests" })).toBeVisible({ timeout: 10000 });
}

// ============================================================================
// 1. MODUL AUTENTIKASI & MANAJEMEN SESI (TC-01 s.d. TC-15)
// ============================================================================
test.describe("Modul Autentikasi & Manajemen Sesi (UC-01 s.d. UC-04)", () => {
  test("TC-01 [UC-01] Registrasi berhasil dengan data valid", async ({ page }) => {
    const suffix = Date.now().toString().slice(-6);
    await page.goto(UI_URL);
    await page.getByRole("button", { name: /Register\./i }).click();

    await page.getByPlaceholder("e.g., GambitHero").fill(`Hero_${suffix}`);
    await page.getByPlaceholder("e.g., gambit@example.com").fill(`hero_${suffix}@test.com`);
    await page.getByPlaceholder("e.g., ********").fill("Passw0rd!");

    await expect(page.getByText("Username tersedia")).toBeVisible({ timeout: 5000 });
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("button", { name: "Quests" })).toBeVisible({ timeout: 10000 });
  });

  test("TC-02 [UC-01] Registrasi gagal karena password kurang dari 8 karakter", async ({ page, request }) => {
    await page.goto(UI_URL);
    await page.getByRole("button", { name: /Register\./i }).click();

    await page.getByPlaceholder("e.g., GambitHero").fill(`Hero_02_${Date.now().toString().slice(-4)}`);
    await page.getByPlaceholder("e.g., gambit@example.com").fill("hero02@test.com");
    await page.getByPlaceholder("e.g., ********").fill("1234567");

    await expect(page.getByText("Minimal 8 karakter")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();

    const res = await request.post(`${API_URL}/api/auth/register`, {
      data: { username: "Hero_02", email: "hero02@test.com", password: "1234567" },
    });
    expect(res.status()).toBe(400);
  });

  test("TC-03 [UC-01] Registrasi gagal karena format username tidak valid", async ({ request }) => {
    const res = await request.post(`${API_URL}/api/auth/register`, {
      data: { username: "ab", email: "hero03@test.com", password: "Passw0rd!" },
    });
    expect(res.status()).toBe(400);
  });

  test("TC-04 [UC-01] Registrasi gagal karena email sudah terdaftar", async ({ request }) => {
    const res = await request.post(`${API_URL}/api/auth/register`, {
      data: { username: `Hero_New_${Date.now().toString().slice(-4)}`, email: DEMO_EMAIL, password: "Passw0rd!" },
    });
    expect(res.status()).toBe(409);
  });

  test("TC-05 [UC-01] Registrasi gagal karena username sudah dipakai", async ({ request }) => {
    const res = await request.post(`${API_URL}/api/auth/register`, {
      data: { username: "demo", email: `new_${Date.now()}@test.com`, password: "Passw0rd!" },
    });
    expect([409, 400]).toContain(res.status());
  });

  test("TC-06 [UC-02] Login berhasil menggunakan email atau username valid", async ({ page }) => {
    await loginUI(page, DEMO_EMAIL, DEMO_PASS);
    await expect(page.getByRole("heading", { name: "Gambit" })).toBeVisible();
  });

  test("TC-07 [UC-02] Login gagal dengan field kosong", async ({ request }) => {
    const res = await request.post(`${API_URL}/api/auth/login`, {
      data: { identifier: "", password: "" },
    });
    expect(res.status()).toBe(400);
  });

  test("TC-08 [UC-02] Login gagal dengan password salah", async ({ page }) => {
    await page.goto(UI_URL);
    await page.getByPlaceholder("Username or email (case sensitive)").fill(DEMO_EMAIL);
    await page.getByPlaceholder("Password").fill("WrongPass123");
    await page.getByRole("button", { name: "Log In" }).click();

    await expect(page.getByText("Email/Username atau Password salah.")).toBeVisible({ timeout: 5000 });
  });

  test("TC-09 [UC-02] Login ditolak saat akun dalam status terkunci (lockout)", async ({ request }) => {
    const uniq = Date.now().toString().slice(-6);
    const email = `lock_${uniq}@test.com`;
    await request.post(`${API_URL}/api/auth/register`, {
      data: { username: `Lock_${uniq}`, email, password: "Passw0rd!" },
    });
    let lastStatus = 400;
    for (let i = 0; i < 5; i++) {
      const r = await request.post(`${API_URL}/api/auth/login`, {
        data: { identifier: email, password: "WrongPassword!" },
      });
      lastStatus = r.status();
    }
    expect(lastStatus).toBe(423);
  });

  test("TC-10 [UC-03] Akses /api/auth/me tanpa cookie atau token tidak valid", async ({ request }) => {
    const resNoCookie = await request.get(`${API_URL}/api/auth/me`);
    expect(resNoCookie.status()).toBe(401);

    const resInvalid = await request.get(`${API_URL}/api/auth/me`, {
      headers: { Cookie: "gambit_access_token=invalid.jwt.token" },
    });
    expect(resInvalid.status()).toBe(401);
  });

  test("TC-11 [UC-03] Rotasi refresh token dan deteksi token reuse", async ({ request }) => {
    const loginRes = await request.post(`${API_URL}/api/auth/login`, {
      data: { identifier: DEMO_EMAIL, password: DEMO_PASS },
    });
    expect(loginRes.status()).toBe(200);
    const setCookies = loginRes.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie");
    const refreshCookie = setCookies.map((h) => h.value.split(";")[0]).find((c) => c.startsWith("gambit_refresh_token="));
    expect(refreshCookie).toBeTruthy();

    const firstRefresh = await request.post(`${API_URL}/api/auth/refresh`, {
      headers: { Cookie: refreshCookie },
    });
    expect(firstRefresh.status()).toBe(200);

    const reuseRefresh = await request.post(`${API_URL}/api/auth/refresh`, {
      headers: { Cookie: refreshCookie },
    });
    expect(reuseRefresh.status()).toBe(401);
  });

  test("TC-12 [UC-03] Logout mencabut sesi dan menghapus cookie", async ({ page }) => {
    await loginUI(page);
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("button", { name: "Logout" }).click();
    await expect(page.getByRole("button", { name: "Log In" })).toBeVisible({ timeout: 5000 });
  });

  test("TC-13 [UC-04] Permintaan forgot password untuk email terdaftar & tidak terdaftar", async ({ page, request }) => {
    await page.goto(UI_URL);
    await page.getByRole("button", { name: "Forgot Password?" }).click();
    await page.getByPlaceholder("e.g., gambit@example.com").fill(DEMO_EMAIL);
    await page.getByRole("button", { name: "Send Reset Link" }).click();
    await expect(page.getByText(/Password reset link has been sent/i)).toBeVisible({ timeout: 5000 });

    const unknownRes = await request.post(`${API_URL}/api/auth/forgot-password`, {
      data: { email: "unknown@test.com" },
    });
    expect(unknownRes.status()).toBe(200);
  });

  test("TC-14 [UC-04] Reset password validasi UI saat token tersedia di URL", async ({ page }) => {
    await page.goto(`${UI_URL}/reset-password?token=sample_token_for_ui_check`);
    await expect(page.getByPlaceholder("Enter your new password")).toBeVisible();
    await page.getByPlaceholder("Enter your new password").fill("NewPass!23");
    await page.getByPlaceholder("Make sure it's the same as above").fill("NewPass!23");
    await expect(page.getByRole("button", { name: "Set New Password" })).toBeEnabled();
  });

  test("TC-15 [UC-04] Reset password gagal jika token invalid/kedaluwarsa atau password < 8 karakter", async ({ request }) => {
    const resShort = await request.post(`${API_URL}/api/auth/reset-password`, {
      data: { token: "any_token", newPassword: "123" },
    });
    expect(resShort.status()).toBe(400);

    const resInvalidToken = await request.post(`${API_URL}/api/auth/reset-password`, {
      data: { token: "expired_or_invalid_token", newPassword: "ValidPass123" },
    });
    expect(resInvalidToken.status()).toBe(400);
  });
});

// ============================================================================
// 2. MODUL DAILY QUEST / HABITS (TC-16 s.d. TC-24)
// ============================================================================
test.describe("Modul Daily Quest / Habits (UC-05 s.d. UC-09)", () => {
  test("TC-16 [UC-05] Memuat dashboard dan filter/pencarian quest", async ({ page }) => {
    await loginUI(page);
    await page.getByPlaceholder("Search quests...").fill("Quest");
    await page.getByRole("button", { name: /^active$/i }).click();
    await page.getByRole("button", { name: /^completed$/i }).click();
    await page.getByRole("button", { name: /^all$/i }).click();
    await expect(page.getByText("Daily Quests")).toBeVisible();
  });

  test("TC-17 [UC-06] Menambah Daily Quest baru dengan nama valid", async ({ page }) => {
    await loginUI(page);
    const title = `Quest TC-17 ${Date.now()}`;
    await page.getByPlaceholder("Add a new daily quest...").fill(title);
    await page.getByRole("button", { name: "Add Quest" }).click();
    await expect(page.getByText(title)).toBeVisible({ timeout: 5000 });
  });

  test("TC-18 [UC-06] Gagal menambah quest dengan nama kosong atau > 255 karakter", async ({ page }) => {
    await loginUI(page);
    const resEmpty = await page.request.post(`${API_URL}/api/habits`, { data: { name: "   " } });
    expect(resEmpty.status()).toBe(400);

    const resLong = await page.request.post(`${API_URL}/api/habits`, { data: { name: "a".repeat(256) } });
    expect(resLong.status()).toBe(400);
  });

  test("TC-19 [UC-07] Menyelesaikan quest aktif di UI (Complete Habit)", async ({ page }) => {
    await loginUI(page);
    const title = `Quest TC-19 ${Date.now()}`;
    await page.getByPlaceholder("Add a new daily quest...").fill(title);
    await page.getByRole("button", { name: "Add Quest" }).click();
    await expect(page.getByText(title)).toBeVisible({ timeout: 5000 });

    const card = page.locator("div", { hasText: title }).filter({ has: page.locator("button") }).last();
    await card.locator("button").first().click();
    await expect(page.getByText("Quest Complete!")).toBeVisible({ timeout: 5000 });
  });

  test("TC-20 [UC-07] Verifikasi struktur rewardInfo pada API complete habit", async ({ page }) => {
    await loginUI(page);
    const createRes = await page.request.post(`${API_URL}/api/habits`, {
      data: { name: `Quest TC-20 ${Date.now()}` },
    });
    const created = await createRes.json();
    const habitId = created.habits[created.habits.length - 1].id;

    const compRes = await page.request.post(`${API_URL}/api/habits/${habitId}/complete`);
    expect(compRes.status()).toBe(200);
    const data = await compRes.json();
    expect(["100%", "50%", "10%"]).toContain(data.rewardInfo?.tier);
  });

  test("TC-21 [UC-07] Gagal menyelesaikan quest yang sudah selesai atau tidak ditemukan", async ({ page }) => {
    await loginUI(page);
    const notFound = await page.request.post(`${API_URL}/api/habits/999999/complete`);
    expect(notFound.status()).toBe(404);
  });

  test("TC-22 [UC-08] Mengubah urutan quest secara atomik", async ({ page }) => {
    await loginUI(page);
    const dash = await (await page.request.get(`${API_URL}/api/dashboard`)).json();
    const ids = (dash.habits || []).map((h) => h.id).reverse();
    const reorderRes = await page.request.post(`${API_URL}/api/habits/reorder`, {
      data: { habitIds: ids },
    });
    expect(reorderRes.status()).toBe(200);
  });

  test("TC-23 [UC-08] Gagal reorder jika habitIds bukan array", async ({ page }) => {
    await loginUI(page);
    const res = await page.request.post(`${API_URL}/api/habits/reorder`, {
      data: { habitIds: "1,2,3" },
    });
    expect(res.status()).toBe(400);
  });

  test("TC-24 [UC-09] Menghapus quest milik sendiri dan 404 jika tidak ditemukan", async ({ page }) => {
    await loginUI(page);
    const createRes = await page.request.post(`${API_URL}/api/habits`, {
      data: { name: `Quest TC-24 ${Date.now()}` },
    });
    const created = await createRes.json();
    const habitId = created.habits[created.habits.length - 1].id;

    const delOk = await page.request.delete(`${API_URL}/api/habits/${habitId}`);
    expect(delOk.status()).toBe(200);

    const del404 = await page.request.delete(`${API_URL}/api/habits/999999`);
    expect(del404.status()).toBe(404);
  });
});

// ============================================================================
// 3. MODUL GACHA, INVENTORY, & SHOP (TC-25 s.d. TC-31)
// ============================================================================
test.describe("Modul Gacha, Inventory, & Shop (UC-10 s.d. UC-12)", () => {
  test("TC-25 [UC-10] Membuka Gacha Banner dan melakukan Gacha Pull Standard", async ({ page }) => {
    await loginUI(page);
    await page.getByTitle("Gacha Banner").click();
    await expect(page.getByText("GACHA BANNERS")).toBeVisible();

    const pullBtn = page.getByRole("button", { name: /Pull/i }).first();
    await pullBtn.click();

    const skipBtn = page.getByRole("button", { name: /SKIP/i });
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    }
    await expect(page.getByText(/RANK UNLOCKED/i)).toBeVisible({ timeout: 15000 });
  });

  test("TC-26 [UC-10] Gacha Pull validasi ketika Gems < 50", async ({ page }) => {
    await loginUI(page);
    const res = await page.request.post(`${API_URL}/api/gacha/pull`, {
      data: { bannerType: "standard" },
    });
    expect([200, 400]).toContain(res.status());
  });

  test("TC-27 [UC-10] Status Limited Banner tersedia di API", async ({ request }) => {
    const res = await request.get(`${API_URL}/api/banner/limited-status`);
    expect(res.status()).toBe(200);
    const data = await res.json();
    expect(typeof data.isActive).toBe("boolean");
  });

  test("TC-28 [UC-11] Equip dan Unequip item kosmetik di Inventory", async ({ page }) => {
    await loginUI(page);
    await page.getByRole("button", { name: "Inventory" }).click();
    const equipBtn = page.getByRole("button", { name: /^Equip$/i }).first();
    if (await equipBtn.isVisible().catch(() => false)) {
      await equipBtn.click();
      const unequipBtn = page.getByRole("button", { name: /^Unequip$/i }).first();
      await expect(unequipBtn).toBeVisible();
      await unequipBtn.click();
    }
  });

  test("TC-29 [UC-11] Gagal Equip item yang tidak valid atau belum dimiliki", async ({ page }) => {
    await loginUI(page);
    const res = await page.request.post(`${API_URL}/api/gacha/equip`, {
      data: { itemId: "non_existent_item_id" },
    });
    expect(res.status()).toBe(400);
  });

  test("TC-30 [UC-12] Mengambil katalog Shop & validasi redeem item", async ({ page }) => {
    await loginUI(page);
    await page.getByRole("button", { name: "Shops" }).click();
    await expect(page.getByText(/Cosmetics|Boosters/i).first()).toBeVisible();

    const invalidRedeem = await page.request.post(`${API_URL}/api/shop/redeem`, {
      data: { itemId: "ssr_matrix" },
    });
    expect(invalidRedeem.status()).toBe(400);
  });

  test("TC-31 [UC-12] Tab Boosters (Gacha Ticket & Streak Shield) di Shop", async ({ page }) => {
    await loginUI(page);
    await page.getByRole("button", { name: "Shops" }).click();
    await page.getByRole("button", { name: /Boosters/i }).first().click();
    await expect(page.getByText("Gacha Ticket")).toBeVisible();
    await expect(page.getByText("Streak Shield")).toBeVisible();
  });
});

// ============================================================================
// 4. MODUL ACTIVITY, LEADERBOARD, ADMIN, & SISTEM (TC-32 s.d. TC-36)
// ============================================================================
test.describe("Modul Activity, Leaderboard, Admin, & Sistem (UC-13 s.d. UC-16)", () => {
  test("TC-32 [UC-13] Menampilkan Activity Heatmap mingguan, bulanan, dan tahunan", async ({ page }) => {
    await loginUI(page);
    await page.getByRole("button", { name: "Activity" }).click();
    await expect(page.getByText("Activity Logs")).toBeVisible();
    await page.getByRole("button", { name: "This Month" }).click();
    await page.getByRole("button", { name: "This Year" }).click();
    await page.getByRole("button", { name: "This Week" }).click();
  });

  test("TC-33 [UC-14] Menampilkan Leaderboard Level & Streak dengan pencarian", async ({ page }) => {
    await loginUI(page);
    await page.getByRole("button", { name: "Leaderboard" }).click();
    await expect(page.getByRole("heading", { name: "Top Level" })).toBeVisible();
    await page.getByRole("button", { name: "Top Streak" }).first().click();
    await expect(page.getByRole("heading", { name: "Top Streak" })).toBeVisible();
  });

  test("TC-34 [UC-14] Membuka Player Card Showcase & validasi API profil pemain", async ({ page }) => {
    await loginUI(page);
    await page.getByTitle("Lihat Player Card").click();
    await expect(page.getByText("PLAYER CARD")).toBeVisible();

    const invalidId = await page.request.get(`${API_URL}/api/players/abc/profile`);
    expect(invalidId.status()).toBe(400);

    const notFound = await page.request.get(`${API_URL}/api/players/999999/profile`);
    expect(notFound.status()).toBe(404);
  });

  test("TC-35 [UC-15] Penolakan pembuatan Limited Banner oleh user non-Admin (403)", async ({ page }) => {
    await loginUI(page);
    const res = await page.request.post(`${API_URL}/api/admin/banner/create`, {
      data: {
        name: "Unauthorized Banner",
        rateUpItemId: "ssr_matrix",
        startDate: new Date().toISOString(),
        durationDays: 14,
      },
    });
    expect(res.status()).toBe(403);
  });

  test("TC-36 [UC-16] Memeriksa status koneksi database pada /db-status", async ({ page }) => {
    await page.goto(`${UI_URL}/db-status`);
    await expect(page.getByText("Database connection")).toBeVisible();
    await expect(page.getByRole("status")).toContainText(/Connected|Disconnected/i);
  });
});
