import { test, expect } from "@playwright/test";

/**
 * Gambit (Habit Daily Quest) — Functional E2E UI Automation (Playwright)
 *
 * Prasyarat:
 *   1. Backend berjalan di http://localhost:5000 dengan PostgreSQL aktif & COOKIE_SECURE=false
 *   2. Frontend Vite berjalan di http://localhost:5173
 *   3. Akun demo tersedia (npm run db:seed -> demo@gambit.local / Dem0Pass!23)
 *
 * Cara menjalankan:
 *   cd automation-tests && npx playwright test functional-e2e.spec.js
 */

const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:5173";
const DEMO_EMAIL = process.env.DEMO_EMAIL || "demo@gambit.local";
const DEMO_PASS = process.env.DEMO_PASS || "Dem0Pass!23";

async function loginAsDemo(page) {
  await page.goto(BASE_URL);
  await page.getByPlaceholder("Username or email (case sensitive)").fill(DEMO_EMAIL);
  await page.getByPlaceholder("Password").fill(DEMO_PASS);
  await page.getByRole("button", { name: "Log In" }).click();
  await expect(page.getByRole("button", { name: "Quests" })).toBeVisible({ timeout: 10000 });
}

test.describe("Gambit Functional E2E Suite", () => {
  test("TC-E2E-01 [Negatif] Login gagal dengan password salah", async ({ page }) => {
    await page.goto(BASE_URL);
    await page.getByPlaceholder("Username or email (case sensitive)").fill(DEMO_EMAIL);
    await page.getByPlaceholder("Password").fill("WrongPassword999");
    await page.getByRole("button", { name: "Log In" }).click();

    await expect(page.getByText("Email/Username atau Password salah.")).toBeVisible();
  });

  test("TC-E2E-02 [Negatif] Validasi form registrasi password < 8 karakter", async ({ page }) => {
    await page.goto(BASE_URL);
    await page.getByRole("button", { name: /Register\./i }).click();

    await page.getByPlaceholder("e.g., GambitHero").fill(`TestUser_${Date.now()}`);
    await page.getByPlaceholder("e.g., gambit@example.com").fill("test_short@example.com");
    await page.getByPlaceholder("e.g., ********").fill("1234567");

    await expect(page.getByText("Minimal 8 karakter")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  });

  test("TC-E2E-03 [Positif] Login akun demo berhasil masuk ke Dashboard Quests", async ({ page }) => {
    await loginAsDemo(page);
    await expect(page.getByRole("heading", { name: "Gambit" })).toBeVisible();
  });

  test("TC-E2E-04 [Positif] Tambah Daily Quest baru & selesaikan Quest", async ({ page }) => {
    await loginAsDemo(page);

    const questTitle = `E2E Quest ${Date.now()}`;
    const input = page.locator("input[placeholder*='quest' i], input[placeholder*='habit' i]").first();
    await input.fill(questTitle);
    await input.press("Enter");

    await expect(page.getByText(questTitle)).toBeVisible({ timeout: 5000 });

    // Selesaikan quest pertama yang cocok
    const questRow = page.locator("div", { hasText: questTitle }).first();
    const completeBtn = questRow.locator("button").first();
    await completeBtn.click();

    await expect(page.getByText("Quest Complete!")).toBeVisible({ timeout: 5000 });
  });

  test("TC-E2E-05 [Positif] Buka Gacha Banner dan lakukan 1x Pull Standard", async ({ page }) => {
    await loginAsDemo(page);

    await page.getByTitle("Gacha Banner").click();
    await expect(page.getByText("GACHA BANNERS")).toBeVisible();

    const pullBtn = page.getByRole("button", { name: /Pull/i }).first();
    await pullBtn.click();

    // Skip animasi jika tombol SKIP muncul
    const skipBtn = page.getByRole("button", { name: /SKIP/i });
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    }

    await expect(page.getByText(/RANK UNLOCKED/i)).toBeVisible({ timeout: 15000 });
  });

  test("TC-E2E-06 [Positif] Equip item di Inventory & cek tab Shops", async ({ page }) => {
    await loginAsDemo(page);

    await page.getByRole("button", { name: "Inventory" }).click();
    const equipBtn = page.getByRole("button", { name: /^Equip$/i }).first();
    if (await equipBtn.isVisible().catch(() => false)) {
      await equipBtn.click();
      await expect(page.getByRole("button", { name: /^Unequip$/i }).first()).toBeVisible();
    }

    await page.getByRole("button", { name: "Shops" }).click();
    await expect(page.getByText(/Boosters|Cosmetics/i).first()).toBeVisible();
  });

  test("TC-E2E-07 [Positif] Halaman Database Status (/db-status) tampil", async ({ page }) => {
    await page.goto(`${BASE_URL}/db-status`);
    await expect(page.getByText("Database connection")).toBeVisible();
    await expect(page.getByRole("status")).toContainText(/Connected|Disconnected/i);
  });
});
