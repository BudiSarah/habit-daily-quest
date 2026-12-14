# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: functional-e2e.spec.js >> Modul Autentikasi & Manajemen Sesi (UC-01 s.d. UC-04) >> TC-13 [UC-04] Permintaan forgot password untuk email terdaftar & tidak terdaftar
- Location: functional-e2e.spec.js:156:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/Password reset link has been sent/i)
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/Password reset link has been sent/i) with timeout 5000ms
  - waiting for getByText(/Password reset link has been sent/i)

```

```yaml
- heading "Gambit" [level=1]
- paragraph: Gamify Habit
- paragraph: Enter the email address you used to register your account.
- text: Email
- textbox "e.g., gambit@example.com" [required]: demo@gambit.local
- paragraph: Request failed
- button "Send Reset Link"
- paragraph:
  - button "Remember your password? Log In."
```

# Test source

```ts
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
  100 |     await expect(page.getByText("Email/Username atau Password salah.")).toBeVisible({ timeout: 5000 });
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
> 161 |     await expect(page.getByText(/Password reset link has been sent/i)).toBeVisible({ timeout: 5000 });
      |                                                                        ^ Error: expect(locator).toBeVisible() failed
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
  201 |   });
  202 | 
  203 |   test("TC-17 [UC-06] Menambah Daily Quest baru dengan nama valid", async ({ page }) => {
  204 |     await loginUI(page);
  205 |     const title = `Quest TC-17 ${Date.now()}`;
  206 |     await page.getByPlaceholder("Add a new daily quest...").fill(title);
  207 |     await page.getByRole("button", { name: "Add Quest" }).click();
  208 |     await expect(page.getByText(title)).toBeVisible({ timeout: 5000 });
  209 |   });
  210 | 
  211 |   test("TC-18 [UC-06] Gagal menambah quest dengan nama kosong atau > 255 karakter", async ({ page }) => {
  212 |     await loginUI(page);
  213 |     const resEmpty = await page.request.post(`${API_URL}/api/habits`, { data: { name: "   " } });
  214 |     expect(resEmpty.status()).toBe(400);
  215 | 
  216 |     const resLong = await page.request.post(`${API_URL}/api/habits`, { data: { name: "a".repeat(256) } });
  217 |     expect(resLong.status()).toBe(400);
  218 |   });
  219 | 
  220 |   test("TC-19 [UC-07] Menyelesaikan quest aktif di UI (Complete Habit)", async ({ page }) => {
  221 |     await loginUI(page);
  222 |     const title = `Quest TC-19 ${Date.now()}`;
  223 |     await page.getByPlaceholder("Add a new daily quest...").fill(title);
  224 |     await page.getByRole("button", { name: "Add Quest" }).click();
  225 |     await expect(page.getByText(title)).toBeVisible({ timeout: 5000 });
  226 | 
  227 |     const card = page.locator("div", { hasText: title }).filter({ has: page.locator("button") }).last();
  228 |     await card.locator("button").first().click();
  229 |     await expect(page.getByText("Quest Complete!")).toBeVisible({ timeout: 5000 });
  230 |   });
  231 | 
  232 |   test("TC-20 [UC-07] Verifikasi struktur rewardInfo pada API complete habit", async ({ page }) => {
  233 |     await loginUI(page);
  234 |     const createRes = await page.request.post(`${API_URL}/api/habits`, {
  235 |       data: { name: `Quest TC-20 ${Date.now()}` },
  236 |     });
  237 |     const created = await createRes.json();
  238 |     const habitId = created.habits[created.habits.length - 1].id;
  239 | 
  240 |     const compRes = await page.request.post(`${API_URL}/api/habits/${habitId}/complete`);
  241 |     expect(compRes.status()).toBe(200);
  242 |     const data = await compRes.json();
  243 |     expect(["100%", "50%", "10%"]).toContain(data.rewardInfo?.tier);
  244 |   });
  245 | 
  246 |   test("TC-21 [UC-07] Gagal menyelesaikan quest yang sudah selesai atau tidak ditemukan", async ({ page }) => {
  247 |     await loginUI(page);
  248 |     const notFound = await page.request.post(`${API_URL}/api/habits/999999/complete`);
  249 |     expect(notFound.status()).toBe(404);
  250 |   });
  251 | 
  252 |   test("TC-22 [UC-08] Mengubah urutan quest secara atomik", async ({ page }) => {
  253 |     await loginUI(page);
  254 |     const dash = await (await page.request.get(`${API_URL}/api/dashboard`)).json();
  255 |     const ids = (dash.habits || []).map((h) => h.id).reverse();
  256 |     const reorderRes = await page.request.post(`${API_URL}/api/habits/reorder`, {
  257 |       data: { habitIds: ids },
  258 |     });
  259 |     expect(reorderRes.status()).toBe(200);
  260 |   });
  261 | 
```