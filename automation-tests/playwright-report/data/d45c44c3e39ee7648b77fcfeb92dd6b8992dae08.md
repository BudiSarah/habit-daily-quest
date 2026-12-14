# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: functional-e2e.spec.js >> Modul Autentikasi & Manajemen Sesi (UC-01 s.d. UC-04) >> TC-08 [UC-02] Login gagal dengan password salah
- Location: functional-e2e.spec.js:94:3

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
- textbox "Password" [required]: WrongPass123
- paragraph: Request failed
- button "Log In"
- paragraph:
  - button "Don't have an account yet? Register."
```

# Test source

```ts
  1   | import { test, expect } from "@playwright/test";
  2   | 
  3   | /**
  4   |  * Gambit (Habit Daily Quest) — Functional E2E & API Integration Suite (Playwright)
  5   |  * Disinkronkan 1-to-1 dengan 36 Test Case (TC-01 s.d. TC-36) di Laporan_UseCase_dan_TestCase.md.
  6   |  *
  7   |  * Prasyarat untuk eksekusi penuh terhadap server & DB live:
  8   |  *   1. PostgreSQL aktif & .env terkonfigurasi (COOKIE_SECURE=false, DISABLE_RATE_LIMIT=true untuk uji beruntun)
  9   |  *   2. Migrasi & seed sudah dijalankan (npm run db:migrate && npm run db:seed -> demo@gambit.local / Dem0Pass!23)
  10  |  *   3. Backend berjalan di http://localhost:5000 dan Frontend di http://localhost:5173
  11  |  */
  12  | 
  13  | const UI_URL = process.env.E2E_BASE_URL || "http://localhost:5173";
  14  | const API_URL = process.env.API_BASE_URL || "http://localhost:5000";
  15  | const DEMO_EMAIL = process.env.DEMO_EMAIL || "demo@gambit.local";
  16  | const DEMO_PASS = process.env.DEMO_PASS || "Dem0Pass!23";
  17  | 
  18  | async function loginUI(page, identifier = DEMO_EMAIL, password = DEMO_PASS) {
  19  |   await page.goto(UI_URL);
  20  |   await page.getByPlaceholder("Username or email (case sensitive)").fill(identifier);
  21  |   await page.getByPlaceholder("Password").fill(password);
  22  |   await page.getByRole("button", { name: "Log In" }).click();
  23  |   await expect(page.getByRole("button", { name: "Quests" })).toBeVisible({ timeout: 10000 });
  24  | }
  25  | 
  26  | // ============================================================================
  27  | // 1. MODUL AUTENTIKASI & MANAJEMEN SESI (TC-01 s.d. TC-15)
  28  | // ============================================================================
  29  | test.describe("Modul Autentikasi & Manajemen Sesi (UC-01 s.d. UC-04)", () => {
  30  |   test("TC-01 [UC-01] Registrasi berhasil dengan data valid", async ({ page }) => {
  31  |     const suffix = Date.now().toString().slice(-6);
  32  |     await page.goto(UI_URL);
  33  |     await page.getByRole("button", { name: /Register\./i }).click();
  34  | 
  35  |     await page.getByPlaceholder("e.g., GambitHero").fill(`Hero_${suffix}`);
  36  |     await page.getByPlaceholder("e.g., gambit@example.com").fill(`hero_${suffix}@test.com`);
  37  |     await page.getByPlaceholder("e.g., ********").fill("Passw0rd!");
  38  | 
  39  |     await expect(page.getByText("Username tersedia")).toBeVisible({ timeout: 5000 });
  40  |     await page.getByRole("button", { name: "Continue" }).click();
  41  |     await expect(page.getByRole("button", { name: "Quests" })).toBeVisible({ timeout: 10000 });
  42  |   });
  43  | 
  44  |   test("TC-02 [UC-01] Registrasi gagal karena password kurang dari 8 karakter", async ({ page, request }) => {
  45  |     await page.goto(UI_URL);
  46  |     await page.getByRole("button", { name: /Register\./i }).click();
  47  | 
  48  |     await page.getByPlaceholder("e.g., GambitHero").fill(`Hero_02_${Date.now().toString().slice(-4)}`);
  49  |     await page.getByPlaceholder("e.g., gambit@example.com").fill("hero02@test.com");
  50  |     await page.getByPlaceholder("e.g., ********").fill("1234567");
  51  | 
  52  |     await expect(page.getByText("Minimal 8 karakter")).toBeVisible();
  53  |     await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  54  | 
  55  |     const res = await request.post(`${API_URL}/api/auth/register`, {
  56  |       data: { username: "Hero_02", email: "hero02@test.com", password: "1234567" },
  57  |     });
  58  |     expect(res.status()).toBe(400);
  59  |   });
  60  | 
  61  |   test("TC-03 [UC-01] Registrasi gagal karena format username tidak valid", async ({ request }) => {
  62  |     const res = await request.post(`${API_URL}/api/auth/register`, {
  63  |       data: { username: "ab", email: "hero03@test.com", password: "Passw0rd!" },
  64  |     });
  65  |     expect(res.status()).toBe(400);
  66  |   });
  67  | 
  68  |   test("TC-04 [UC-01] Registrasi gagal karena email sudah terdaftar", async ({ request }) => {
  69  |     const res = await request.post(`${API_URL}/api/auth/register`, {
  70  |       data: { username: `Hero_New_${Date.now().toString().slice(-4)}`, email: DEMO_EMAIL, password: "Passw0rd!" },
  71  |     });
  72  |     expect(res.status()).toBe(409);
  73  |   });
  74  | 
  75  |   test("TC-05 [UC-01] Registrasi gagal karena username sudah dipakai", async ({ request }) => {
  76  |     const res = await request.post(`${API_URL}/api/auth/register`, {
  77  |       data: { username: "demo", email: `new_${Date.now()}@test.com`, password: "Passw0rd!" },
  78  |     });
  79  |     expect([409, 400]).toContain(res.status());
  80  |   });
  81  | 
  82  |   test("TC-06 [UC-02] Login berhasil menggunakan email atau username valid", async ({ page }) => {
  83  |     await loginUI(page, DEMO_EMAIL, DEMO_PASS);
  84  |     await expect(page.getByRole("heading", { name: "Gambit" })).toBeVisible();
  85  |   });
  86  | 
  87  |   test("TC-07 [UC-02] Login gagal dengan field kosong", async ({ request }) => {
  88  |     const res = await request.post(`${API_URL}/api/auth/login`, {
  89  |       data: { identifier: "", password: "" },
  90  |     });
  91  |     expect(res.status()).toBe(400);
  92  |   });
  93  | 
  94  |   test("TC-08 [UC-02] Login gagal dengan password salah", async ({ page }) => {
  95  |     await page.goto(UI_URL);
  96  |     await page.getByPlaceholder("Username or email (case sensitive)").fill(DEMO_EMAIL);
  97  |     await page.getByPlaceholder("Password").fill("WrongPass123");
  98  |     await page.getByRole("button", { name: "Log In" }).click();
  99  | 
> 100 |     await expect(page.getByText("Email/Username atau Password salah.")).toBeVisible({ timeout: 5000 });
      |                                                                         ^ Error: expect(locator).toBeVisible() failed
  101 |   });
  102 | 
  103 |   test("TC-09 [UC-02] Login ditolak saat akun dalam status terkunci (lockout)", async ({ request }) => {
  104 |     const uniq = Date.now().toString().slice(-6);
  105 |     const email = `lock_${uniq}@test.com`;
  106 |     await request.post(`${API_URL}/api/auth/register`, {
  107 |       data: { username: `Lock_${uniq}`, email, password: "Passw0rd!" },
  108 |     });
  109 |     let lastStatus = 400;
  110 |     for (let i = 0; i < 5; i++) {
  111 |       const r = await request.post(`${API_URL}/api/auth/login`, {
  112 |         data: { identifier: email, password: "WrongPassword!" },
  113 |       });
  114 |       lastStatus = r.status();
  115 |     }
  116 |     expect(lastStatus).toBe(423);
  117 |   });
  118 | 
  119 |   test("TC-10 [UC-03] Akses /api/auth/me tanpa cookie atau token tidak valid", async ({ request }) => {
  120 |     const resNoCookie = await request.get(`${API_URL}/api/auth/me`);
  121 |     expect(resNoCookie.status()).toBe(401);
  122 | 
  123 |     const resInvalid = await request.get(`${API_URL}/api/auth/me`, {
  124 |       headers: { Cookie: "gambit_access_token=invalid.jwt.token" },
  125 |     });
  126 |     expect(resInvalid.status()).toBe(401);
  127 |   });
  128 | 
  129 |   test("TC-11 [UC-03] Rotasi refresh token dan deteksi token reuse", async ({ request }) => {
  130 |     const loginRes = await request.post(`${API_URL}/api/auth/login`, {
  131 |       data: { identifier: DEMO_EMAIL, password: DEMO_PASS },
  132 |     });
  133 |     expect(loginRes.status()).toBe(200);
  134 |     const setCookies = loginRes.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie");
  135 |     const refreshCookie = setCookies.map((h) => h.value.split(";")[0]).find((c) => c.startsWith("gambit_refresh_token="));
  136 |     expect(refreshCookie).toBeTruthy();
  137 | 
  138 |     const firstRefresh = await request.post(`${API_URL}/api/auth/refresh`, {
  139 |       headers: { Cookie: refreshCookie },
  140 |     });
  141 |     expect(firstRefresh.status()).toBe(200);
  142 | 
  143 |     const reuseRefresh = await request.post(`${API_URL}/api/auth/refresh`, {
  144 |       headers: { Cookie: refreshCookie },
  145 |     });
  146 |     expect(reuseRefresh.status()).toBe(401);
  147 |   });
  148 | 
  149 |   test("TC-12 [UC-03] Logout mencabut sesi dan menghapus cookie", async ({ page }) => {
  150 |     await loginUI(page);
  151 |     await page.getByRole("button", { name: "Menu" }).click();
  152 |     await page.getByRole("button", { name: "Logout" }).click();
  153 |     await expect(page.getByRole("button", { name: "Log In" })).toBeVisible({ timeout: 5000 });
  154 |   });
  155 | 
  156 |   test("TC-13 [UC-04] Permintaan forgot password untuk email terdaftar & tidak terdaftar", async ({ page, request }) => {
  157 |     await page.goto(UI_URL);
  158 |     await page.getByRole("button", { name: "Forgot Password?" }).click();
  159 |     await page.getByPlaceholder("e.g., gambit@example.com").fill(DEMO_EMAIL);
  160 |     await page.getByRole("button", { name: "Send Reset Link" }).click();
  161 |     await expect(page.getByText(/Password reset link has been sent/i)).toBeVisible({ timeout: 5000 });
  162 | 
  163 |     const unknownRes = await request.post(`${API_URL}/api/auth/forgot-password`, {
  164 |       data: { email: "unknown@test.com" },
  165 |     });
  166 |     expect(unknownRes.status()).toBe(200);
  167 |   });
  168 | 
  169 |   test("TC-14 [UC-04] Reset password validasi UI saat token tersedia di URL", async ({ page }) => {
  170 |     await page.goto(`${UI_URL}/reset-password?token=sample_token_for_ui_check`);
  171 |     await expect(page.getByPlaceholder("Enter your new password")).toBeVisible();
  172 |     await page.getByPlaceholder("Enter your new password").fill("NewPass!23");
  173 |     await page.getByPlaceholder("Make sure it's the same as above").fill("NewPass!23");
  174 |     await expect(page.getByRole("button", { name: "Set New Password" })).toBeEnabled();
  175 |   });
  176 | 
  177 |   test("TC-15 [UC-04] Reset password gagal jika token invalid/kedaluwarsa atau password < 8 karakter", async ({ request }) => {
  178 |     const resShort = await request.post(`${API_URL}/api/auth/reset-password`, {
  179 |       data: { token: "any_token", newPassword: "123" },
  180 |     });
  181 |     expect(resShort.status()).toBe(400);
  182 | 
  183 |     const resInvalidToken = await request.post(`${API_URL}/api/auth/reset-password`, {
  184 |       data: { token: "expired_or_invalid_token", newPassword: "ValidPass123" },
  185 |     });
  186 |     expect(resInvalidToken.status()).toBe(400);
  187 |   });
  188 | });
  189 | 
  190 | // ============================================================================
  191 | // 2. MODUL DAILY QUEST / HABITS (TC-16 s.d. TC-24)
  192 | // ============================================================================
  193 | test.describe("Modul Daily Quest / Habits (UC-05 s.d. UC-09)", () => {
  194 |   test("TC-16 [UC-05] Memuat dashboard dan filter/pencarian quest", async ({ page }) => {
  195 |     await loginUI(page);
  196 |     await page.getByPlaceholder("Search quests...").fill("Quest");
  197 |     await page.getByRole("button", { name: /^active$/i }).click();
  198 |     await page.getByRole("button", { name: /^completed$/i }).click();
  199 |     await page.getByRole("button", { name: /^all$/i }).click();
  200 |     await expect(page.getByText("Daily Quests")).toBeVisible();
```