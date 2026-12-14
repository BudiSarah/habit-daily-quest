# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: functional-e2e.spec.js >> Gambit Functional E2E Suite >> TC-E2E-01 [Negatif] Login gagal dengan password salah
- Location: functional-e2e.spec.js:28:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Email/Username atau Password salah.')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Email/Username atau Password salah.') with timeout 5000ms
  - waiting for getByText('Email/Username atau Password salah.')

```

```yaml
- heading "Gambit" [level=1]
- paragraph: Gamify Habit
- text: Email/Username
- textbox "Username or email (case sensitive)" [required]: demo@gambit.local
- button "Forgot Password?"
- text: Password
- textbox "Password" [required]: WrongPassword999
- button "Loading..." [disabled]
- paragraph:
  - button "Don't have an account yet? Register."
```

# Test source

```ts
  1   | import { test, expect } from "@playwright/test";
  2   | 
  3   | /**
  4   |  * Gambit (Habit Daily Quest) — Functional E2E UI Automation (Playwright)
  5   |  *
  6   |  * Prasyarat:
  7   |  *   1. Backend berjalan di http://localhost:5000 dengan PostgreSQL aktif & COOKIE_SECURE=false
  8   |  *   2. Frontend Vite berjalan di http://localhost:5173
  9   |  *   3. Akun demo tersedia (npm run db:seed -> demo@gambit.local / Dem0Pass!23)
  10  |  *
  11  |  * Cara menjalankan:
  12  |  *   cd automation-tests && npx playwright test functional-e2e.spec.js
  13  |  */
  14  | 
  15  | const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:5173";
  16  | const DEMO_EMAIL = process.env.DEMO_EMAIL || "demo@gambit.local";
  17  | const DEMO_PASS = process.env.DEMO_PASS || "Dem0Pass!23";
  18  | 
  19  | async function loginAsDemo(page) {
  20  |   await page.goto(BASE_URL);
  21  |   await page.getByPlaceholder("Username or email (case sensitive)").fill(DEMO_EMAIL);
  22  |   await page.getByPlaceholder("Password").fill(DEMO_PASS);
  23  |   await page.getByRole("button", { name: "Log In" }).click();
  24  |   await expect(page.getByRole("button", { name: "Quests" })).toBeVisible({ timeout: 10000 });
  25  | }
  26  | 
  27  | test.describe("Gambit Functional E2E Suite", () => {
  28  |   test("TC-E2E-01 [Negatif] Login gagal dengan password salah", async ({ page }) => {
  29  |     await page.goto(BASE_URL);
  30  |     await page.getByPlaceholder("Username or email (case sensitive)").fill(DEMO_EMAIL);
  31  |     await page.getByPlaceholder("Password").fill("WrongPassword999");
  32  |     await page.getByRole("button", { name: "Log In" }).click();
  33  | 
> 34  |     await expect(page.getByText("Email/Username atau Password salah.")).toBeVisible();
      |                                                                         ^ Error: expect(locator).toBeVisible() failed
  35  |   });
  36  | 
  37  |   test("TC-E2E-02 [Negatif] Validasi form registrasi password < 8 karakter", async ({ page }) => {
  38  |     await page.goto(BASE_URL);
  39  |     await page.getByRole("button", { name: /Register\./i }).click();
  40  | 
  41  |     await page.getByPlaceholder("e.g., GambitHero").fill(`TestUser_${Date.now()}`);
  42  |     await page.getByPlaceholder("e.g., gambit@example.com").fill("test_short@example.com");
  43  |     await page.getByPlaceholder("e.g., ********").fill("1234567");
  44  | 
  45  |     await expect(page.getByText("Minimal 8 karakter")).toBeVisible();
  46  |     await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  47  |   });
  48  | 
  49  |   test("TC-E2E-03 [Positif] Login akun demo berhasil masuk ke Dashboard Quests", async ({ page }) => {
  50  |     await loginAsDemo(page);
  51  |     await expect(page.getByRole("heading", { name: "Gambit" })).toBeVisible();
  52  |   });
  53  | 
  54  |   test("TC-E2E-04 [Positif] Tambah Daily Quest baru & selesaikan Quest", async ({ page }) => {
  55  |     await loginAsDemo(page);
  56  | 
  57  |     const questTitle = `E2E Quest ${Date.now()}`;
  58  |     const input = page.locator("input[placeholder*='quest' i], input[placeholder*='habit' i]").first();
  59  |     await input.fill(questTitle);
  60  |     await input.press("Enter");
  61  | 
  62  |     await expect(page.getByText(questTitle)).toBeVisible({ timeout: 5000 });
  63  | 
  64  |     // Selesaikan quest pertama yang cocok
  65  |     const questRow = page.locator("div", { hasText: questTitle }).first();
  66  |     const completeBtn = questRow.locator("button").first();
  67  |     await completeBtn.click();
  68  | 
  69  |     await expect(page.getByText("Quest Complete!")).toBeVisible({ timeout: 5000 });
  70  |   });
  71  | 
  72  |   test("TC-E2E-05 [Positif] Buka Gacha Banner dan lakukan 1x Pull Standard", async ({ page }) => {
  73  |     await loginAsDemo(page);
  74  | 
  75  |     await page.getByTitle("Gacha Banner").click();
  76  |     await expect(page.getByText("GACHA BANNERS")).toBeVisible();
  77  | 
  78  |     const pullBtn = page.getByRole("button", { name: /Pull/i }).first();
  79  |     await pullBtn.click();
  80  | 
  81  |     // Skip animasi jika tombol SKIP muncul
  82  |     const skipBtn = page.getByRole("button", { name: /SKIP/i });
  83  |     if (await skipBtn.isVisible().catch(() => false)) {
  84  |       await skipBtn.click();
  85  |     }
  86  | 
  87  |     await expect(page.getByText(/RANK UNLOCKED/i)).toBeVisible({ timeout: 15000 });
  88  |   });
  89  | 
  90  |   test("TC-E2E-06 [Positif] Equip item di Inventory & cek tab Shops", async ({ page }) => {
  91  |     await loginAsDemo(page);
  92  | 
  93  |     await page.getByRole("button", { name: "Inventory" }).click();
  94  |     const equipBtn = page.getByRole("button", { name: /^Equip$/i }).first();
  95  |     if (await equipBtn.isVisible().catch(() => false)) {
  96  |       await equipBtn.click();
  97  |       await expect(page.getByRole("button", { name: /^Unequip$/i }).first()).toBeVisible();
  98  |     }
  99  | 
  100 |     await page.getByRole("button", { name: "Shops" }).click();
  101 |     await expect(page.getByText(/Boosters|Cosmetics/i).first()).toBeVisible();
  102 |   });
  103 | 
  104 |   test("TC-E2E-07 [Positif] Halaman Database Status (/db-status) tampil", async ({ page }) => {
  105 |     await page.goto(`${BASE_URL}/db-status`);
  106 |     await expect(page.getByText("Database connection")).toBeVisible();
  107 |     await expect(page.getByRole("status")).toContainText(/Connected|Disconnected/i);
  108 |   });
  109 | });
  110 | 
```