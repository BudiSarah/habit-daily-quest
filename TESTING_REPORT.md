# Software Testing Report — Gambit (Habit + Gacha App)

**Project:** Gambit — Node.js/Express + PostgreSQL + React/Vite habit tracker with gacha mechanics  
**Scope:** Boundary Value Analysis (Task 3), Decision Table Analysis (Task 4), State-Based Testing (Task 6)  
**Date:** 2026-12-14  
**Test environment:** Jest 30 + Supertest, server/tests/server.test.js (45 existing tests passing)

---

## 1. Boundary Value Analysis (Task 3)

Boundary Value Analysis (BVA) targets defects that cluster at the edges of input domains. For each function below, I identify the input variable and its valid range, then test: **below min, at min, just above min, nominal, just below max, at max, above max**.

### Method 1 — `isValidPassword(password)`
**File:** `server/auth/validation.js` (line 20)  
**Rule:** `typeof password === "string" && password.length >= 8`  
**Boundary variable:** password length, valid range `[8, ∞)` (min = 8, no enforced max)

| # | Test case | Input | Expected | Reason |
|---|-----------|-------|----------|--------|
| 1 | Below minimum | `""` (empty) | `false` | length 0 < 8 |
| 2 | Below minimum | `"abc"` | `false` | length 3 < 8 |
| 3 | At minimum | `"12345678"` (exactly 8) | `true` | length 8 == 8 ✓ |
| 4 | Just above minimum | `"123456789"` (9 chars) | `true` | length 9 > 8 |
| 5 | Nominal | `"Password123"` | `true` | well within range |
| 6 | Non-string input | `12345678` (number) | `false` | typeof check fails |
| 7 | Non-string input | `null` | `false` | typeof check fails |
| 8 | Very long (no max) | `"A".repeat(1000)` | `true` | no max boundary; length ≥ 8 |

**Finding:** No upper bound is enforced, so extremely long passwords are accepted. Consider adding a max length (e.g. 128) to prevent abuse.

---

### Method 2 — `isValidUsername(username)`
**File:** `server/auth/validation.js` (line 16)  
**Rule:** `/^[A-Za-z0-9_]{3,50}$/.test(normalizeUsername(username))`  
**Boundary variable:** username length after trim, valid range `[3, 50]`; charset `[A-Za-z0-9_]`

| # | Test case | Input | Expected | Reason |
|---|-----------|-------|----------|--------|
| 1 | Below min length | `"ab"` (2 chars) | `false` | length 2 < 3 |
| 2 | At min length | `"abc"` (3 chars) | `true` | length 3 == 3 ✓ |
| 3 | Just above min | `"abcd"` (4 chars) | `true` | length 4 > 3 |
| 4 | Nominal | `"maul_2026"` | `true` | within range, valid charset |
| 5 | Just below max | `"a".repeat(49)` | `true` | length 49 < 50 |
| 6 | At max length | `"a".repeat(50)` | `true` | length 50 == 50 ✓ |
| 7 | Above max length | `"a".repeat(51)` | `false` | length 51 > 50 |
| 8 | Invalid charset | `"user name"` (space) | `false` | space not in `[A-Za-z0-9_]` |
| 9 | Invalid charset | `"user@name"` | `false` | `@` not allowed |
| 10 | Empty / whitespace only | `""` or `"   "` | `false` | length 0 after trim |

---

### Method 3 — `parseId(value)`
**File:** `server/auth/validation.js` (line 24)  
**Rule:** `Number.isInteger(id) && id > 0 ? id : null`  
**Boundary variable:** parsed integer, valid range `[1, ∞)` (must be > 0)

| # | Test case | Input | Expected | Reason |
|---|-----------|-------|----------|--------|
| 1 | Below valid range | `0` | `null` | 0 is not > 0 |
| 2 | Below valid range | `-1` | `null` | negative |
| 3 | Below valid range | `-100` | `null` | negative |
| 4 | At boundary (just valid) | `1` | `1` | 1 is the smallest valid |
| 5 | Just above boundary | `2` | `2` | valid |
| 6 | Nominal | `42` | `42` | typical valid id |
| 7 | Large valid | `999999` | `999999` | within Number.isSafeInteger |
| 8 | Non-numeric string | `"abc"` | `null` | NaN, not integer |
| 9 | Float | `3.5` | `null` | not integer |
| 10 | Null / undefined | `null` / `undefined` | `null` | Number(null)=0 → not > 0 |
| 11 | Numeric string | `"7"` | `7` | `Number("7")` = 7, valid |

---

### Method 4 — `performGachaPull()` (pity counter boundary)
**File:** `server/server.js` (line 918)  
**Constant:** `HARD_PITY = 20`  
**Rule:** `pity += 1; const isTopTier = pity >= HARD_PITY || Math.random() < 0.05;`  
**Boundary variable:** pity counter value, transition at `pity == 20`

| # | Test case | pity before pull | pity >= 20? | Expected top-tier via pity | Reason |
|---|-----------|------------------|-------------|----------------------------|--------|
| 1 | Below hard pity | 18 | false | only via random 5% | 18+1=19 < 20 |
| 2 | At hard pity - 1 | 19 | false | only via random 5% | 19+1=20 ≥ 20 ✓ actually becomes top-tier |
| 3 | At hard pity boundary | 20 | true | guaranteed top-tier | 20+1=21 ≥ 20 ✓ |
| 4 | Above hard pity | 21 | true | guaranteed top-tier | already ≥ 20 |
| 5 | Nominal mid-range | 10 | false | only via random 5% | 10+1=11 < 20 |
| 6 | Zero pity | 0 | false | only via random 5% | 0+1=1 < 20 |

**Finding:** A pull at pity=19 increments to 20 and triggers the hard pity (top-tier guaranteed). The boundary is effectively between pity=18 (not guaranteed) and pity=19 (guaranteed after increment).

---

### Method 5 — `verifyAccessToken(token)` (expiry boundary)
**File:** `server/auth/tokens.js` (line 22)  
**Rule:** `jwt.verify(token, secret, { algorithms: ["HS256"] })` then checks `userId` is positive integer  
**Boundary variable:** token age relative to `ACCESS_TOKEN_TTL_SECONDS` (default 900s = 15 min)

| # | Test case | Token state | Expected return | Reason |
|---|-----------|-------------|-----------------|--------|
| 1 | Valid, freshly issued | not expired | `{ userId }` | signature valid, not expired |
| 2 | Valid, near expiry (TTL-1s) | not expired | `{ userId }` | within TTL |
| 3 | At expiry boundary | expired (at TTL) | `null` | jwt.verify throws TokenExpiredError |
| 4 | Just past expiry | expired (TTL+1s) | `null` | TokenExpiredError caught → null |
| 5 | Malformed token | `"not.a.jwt"` | `null` | verify throws → null |
| 6 | Tampered signature | valid structure, wrong secret | `null` | invalid signature → null |
| 7 | No token | `undefined` / `""` | `null` | verify throws → null |
| 8 | Valid token, non-positive sub | `{ sub: "0" }` or `{ sub: "-5" }` | `null` | userId ≤ 0 → null |

---

## 2. Decision Table Analysis (Task 4)

Decision tables handle combinations of multiple conditions. Each table lists conditions (inputs), actions (outputs), and rules (combinations). "Y" = condition true / action taken, "N" = false / not taken, "-" = irrelevant.

### Table 1 — `isValidEmail(email)`
**File:** `server/auth/validation.js` (line 12), regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`

| Rule | Has `@` | Has domain part after `@` | Has `.` in domain | No spaces | Non-empty | Action: valid? |
|------|---------|---------------------------|-------------------|-----------|-----------|----------------|
| R1 | Y | Y | Y | Y | Y | **Y (valid)** |
| R2 | N | - | - | - | Y | N (no @) |
| R3 | Y | N | - | - | Y | N (nothing after @) |
| R4 | Y | Y | N | - | Y | N (no dot in domain) |
| R5 | Y | Y | Y | N | Y | N (contains space) |
| R6 | - | - | - | - | N | N (empty) |

**Notes:** R1 is the only accepting rule. The regex requires local-part, `@`, domain, and a dot in the domain. Spaces anywhere invalidate.

---

### Table 2 — `isValidUsername(username)`
**File:** `server/auth/validation.js` (line 16), regex `/^[A-Za-z0-9_]{3,50}$/` after trim

| Rule | Length 3–50 | Charset `[A-Za-z0-9_]` only | Non-empty after trim | Action: valid? |
|------|-------------|------------------------------|----------------------|----------------|
| R1 | Y | Y | Y | **Y** |
| R2 | N (too short) | Y | Y | N |
| R3 | N (too long) | Y | Y | N |
| R4 | Y | N (has space/symbol) | Y | N |
| R5 | - | - | N (empty/whitespace) | N |

---

### Table 3 — `rotateSession(client, refreshToken)`
**File:** `server/auth/refresh.js` (line 30)

| C1: refreshToken present | C2: session found in DB | C3: session not revoked | C4: session not expired | Action |
|--------------------------|-------------------------|-------------------------|-------------------------|--------|
| R1 | N | - | - | - | Return `{ error: "missing_refresh" }` |
| R2 | Y | N | - | - | Return `{ error: "invalid_refresh" }` |
| R3 | Y | Y | Y (revoked_at set) | - | Revoke family, return `{ error: "refresh_reuse" }` |
| R4 | Y | Y | N | Y (expired) | Revoke session, return `{ error: "expired_refresh" }` |
| R5 | Y | Y | N | N (valid) | Create new session, revoke old, return `{ refreshToken, userId }` |

**Note:** R3 (reuse of revoked token) triggers family-wide revocation — a security control against token theft.

---

### Table 4 — Login flow (`POST /api/auth/login`)
**File:** `server/routes/auth.js` (line 217), `MAX_FAILED_LOGINS = 5`

| C1: identifier & password present | C2: user exists | C3: account locked (locked_until > now) | C4: password correct | C5: failed_count + 1 >= MAX (5) | Action (status + body) |
|-----------------------------------|-----------------|------------------------------------------|----------------------|---------------------------------|------------------------|
| R1 | N | - | - | - | - | 400 "wajib diisi" |
| R2 | Y | N | - | - | - | 400 generic (no enumeration) |
| R3 | Y | Y | Y (locked) | - | - | 423 "Akun terkunci" |
| R4 | Y | Y | N | N (wrong) | Y (lockout reached) | 423, lock account, reset count |
| R5 | Y | Y | N | N (wrong) | N (not yet lockout) | 400 generic, increment count |
| R6 | Y | Y | N | Y (correct) | - | 200, reset count, issue session |

---

### Table 5 — Shop redeem (`POST /api/shop/redeem`)
**File:** `server/server.js` (line 1117), prices `SHARD_PRICE = {R:100, SR:300, SSR:800}`, `SHOP_EXCLUSIVE_PRICE = {R:150, SR:450, SSR:1200}`

| C1: itemId valid string | C2: item in COSMETIC_POOL & not limited | C3: not already owned | C4: user shards >= price | Action |
|-------------------------|-----------------------------------------|-----------------------|--------------------------|--------|
| R1 | N | - | - | - | 400 "ID Item tidak valid" |
| R2 | Y | N (not found or limited) | - | - | 400 "Item tidak tersedia di Shop" |
| R3 | Y | Y | N (already owned) | - | 400 "Kamu sudah punya item ini" |
| R4 | Y | Y | Y | N (insufficient) | 400 "Shards tidak cukup" |
| R5 | Y | Y | Y | Y | 200, deduct shards, insert inventory |

---

I'll continue with Part 2 (State-Based Testing) in the next piece.
<tool_call>
<function=edit>