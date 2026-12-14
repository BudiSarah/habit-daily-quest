# Plan: Replace Supabase Auth with Custom Auth on Azure PostgreSQL

Status: implemented through Batch 10 (all batches committed on branch `feat/custom-auth-azure-postgres`). 45/45 server Jest tests pass; client `vite build` passes; zero Supabase references in runtime source (only this plan doc mentions it). Live migration/seed apply against a real PostgreSQL still needs a reachable DB (Docker daemon / DATABASE_URL) — see Verification.
Branch: `feat/custom-auth-azure-postgres` (created from `main`)

## Decisions (locked)

| Topic | Decision |
|---|---|
| Database | Azure Database for PostgreSQL Flexible Server (PostgreSQL 14+). Local Docker PostgreSQL 14+ is acceptable for development. |
| Driver | Continue `pg` + `pg.Pool`. |
| Deployment topology | **Same-origin `/api` proxy within the single Vercel project** (client + server in one project, `/api` rewritten to the server function). Cookies are first-party. |
| Cookies | `HttpOnly`, `Secure` in production, `SameSite=Lax`, `Path=/`. No `SameSite=None` needed with the proxy. |
| CSRF | `SameSite=Lax` plus a defensive Origin/Referer check on cookie-authenticated state-changing requests. |
| Access token | Short-lived JWT (default 900s) in an HTTP-only cookie, signed with `JWT_ACCESS_SECRET`. Subject = local integer `users.id`. |
| Refresh token | Cryptographically random (32 bytes), stored only as SHA-256 in `auth_sessions`, 30-day TTL, rotated on every refresh. Reuse of a revoked token revokes the whole token family. |
| Password hashing | `bcryptjs` (pure JS, no native build), cost 12 (cost 4 in tests via env). |
| Password reset | Token in **POST body** (`{ token, newPassword }`), stored as SHA-256, single-use, short TTL (default 3600000ms). Reset link emailed via SMTP (or console/file in dev). Raw token never returned in a public API response. |
| Email verification | No verification gate for MVP/test. `email_verified_at` kept nullable and set to `now()` at registration, documented as MVP. |
| Accounts | Email/username login, registration, logout, forgot-password, reset-password. |
| Existing accounts | None to migrate. Recreate DB and seed. |
| Seed | Idempotent. Add a **non-production demo user** (guarded by `NODE_ENV !== "production"`) for manual verification. Banner seed preserved. |
| Endpoints | Reuse existing `/api/leaderboard/level` and `/api/leaderboard/streak` (add pagination/search + caller rank). Add `GET /api/players/:id/profile`. Do NOT add four new leaderboard endpoints. |
| Code structure | **Extract auth** into `server/auth/` (helpers/middleware) and `server/routes/auth.js`; keep game routes in `server/server.js` (or refactor later). |
| Tests | Fast mocked-`pg` unit suite as primary (updated for cookie/JWT), plus a real-Postgres integration suite gated behind `RUN_INTEGRATION=1`. Both must not diverge in auth style. |

## Environment variables

Replace Supabase variables with:

```env
DATABASE_URL=postgresql://app_user:password@server.postgres.database.azure.com:5432/gambit?sslmode=require
JWT_ACCESS_SECRET=strong-random-secret
SESSION_SECRET=strong-random-secret
COOKIE_DOMAIN=
COOKIE_SECURE=true
ACCESS_TOKEN_TTL_SECONDS=900
REFRESH_TOKEN_TTL_SECONDS=2592000
PASSWORD_RESET_TTL_SECONDS=3600000
MAX_FAILED_LOGINS=5
LOCKOUT_MINUTES=15
APP_ORIGIN=https://habit-daily-quest.vercel.app
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASSWORD=
EMAIL_FROM=noreply@example.com
```

Do not expose database credentials, JWT secrets, session secrets, or SMTP credentials through `VITE_*` variables.

## Baseline and test isolation

1. Create branch `feat/custom-auth-azure-postgres` and freeze `main` (currently green: 24/24 Jest tests).
2. Provision Azure PostgreSQL or a local PostgreSQL 14+ container matching Azure behavior.
3. Run migrations and seed against a fresh database.
4. Snapshot the existing Jest/Supertest suite to identify Supabase and PostgreSQL-mock failures.

## Database migration

1. Keep `pg.Pool`, PostgreSQL migrations, placeholders, transactions, `RETURNING *`.
2. Rewrite `server/db/migrations/001_initial_schema.sql`:
   - Remove `supabase_uid UUID NOT NULL UNIQUE`.
   - Remove all RLS statements, policies, grants to Supabase roles, and `auth.uid()` calls.
   - Add `email`, `password_hash`, `email_verified_at` (nullable), `failed_login_count`, `locked_until`, `created_at`, `updated_at` to `users`.
   - Add unique `email` constraint; keep unique `username`.
   - Add `auth_sessions(id, user_id, refresh_token_hash, expires_at, revoked_at, created_at, replaced_by_hash)` with an index on active sessions per user.
   - Add `password_reset_tokens(id, user_id, token_hash, expires_at, used_at, created_at)` with an index per user.
   - Keep `SERIAL`, `UUID` only for non-auth data if used, `TIMESTAMPTZ`, partial indexes, `FOR UPDATE`, `ON CONFLICT` unless implementation changes are needed.
3. Add migration tracking compatible with Azure PostgreSQL and `npm run db:migrate`. Remove references to Supabase roles (`anon`, `authenticated`) in `migrate.js` that no longer exist for the app role.
4. Keep seed behavior idempotent and preserve the limited-banner seed. Add the non-production demo user in `seed.js` (Node, so bcrypt hashing happens in-process), not in raw SQL.
5. Retain advisory locks only if Azure PostgreSQL supports current lock semantics (the current seed uses `pg_advisory_xact_lock`; retain for the seed, it is standard PostgreSQL).

## Database connection

1. In `server/server.js`, keep `Pool` from `pg`; replace `DATABASE_URL` handling with Azure PostgreSQL configuration.
2. Use a production-safe SSL configuration, applied consistently in `server.js`, `migrate.js`, and `seed.js` (currently all three use `rejectUnauthorized: false`):

   ```js
   const pool = new Pool({
     connectionString: process.env.DATABASE_URL,
     ssl: process.env.NODE_ENV === "production"
       ? { rejectUnauthorized: true }
       : false,
     max: 5,
     idleTimeoutMillis: 30000,
     connectionTimeoutMillis: 10000,
   });
   ```

3. Add Azure-compatible TLS/CA configuration if certificate verification requires it (document `DATABASE_SSL_CA` / `PGSSL` escape hatch). Ensure the three DB-entry files share one helper so they cannot drift.
4. Configure Azure firewall/private networking separately from application code.
5. Set explicit UTC / consistently named timezone behavior for `TIMESTAMPTZ` and daily reset logic. Note: `max: 5` is per instance; serverless multiplies instances, so Azure connection limits still apply.
6. Replace the hard `process.exit(1)` on missing Supabase env with a guard on `DATABASE_URL`, `JWT_ACCESS_SECRET`, and `SESSION_SECRET` (must still allow tests with dummy secrets).

## Custom authentication

1. Remove `@supabase/supabase-js` from backend and frontend packages; remove `client/src/supabaseClient.js`.
2. Implement password hashing/verification with `bcryptjs`.
3. Implement cryptographically random refresh tokens; store only SHA-256 hashes in PostgreSQL.
4. Replace `authenticateUser` with middleware that validates the access JWT from an HTTP-only cookie.
5. Resolve `req.userId` from the signed access token subject; never trust a client-supplied user ID.
6. Add `POST /api/auth/register`:
   - Validate/normalize email and username; enforce password length server-side.
   - Hash password with bcryptjs.
   - Insert user and initial profile in one PostgreSQL transaction.
   - Create an initial refresh session and set HTTP-only cookies.
   - Handle `23505` on `users_email_key` → 409 email taken; `users_username_key` → 409 username taken (replaces the Supabase-specific branch and the Supabase admin cleanup call).
7. Add `POST /api/auth/login`:
   - Support email or username as `identifier`.
   - Verify password with bcrypt.
   - Enforce failed-login/account-lock (constants from env; reset counter on success).
   - Create or rotate a refresh session; set cookies.
   - Return a generic credential error (no account enumeration).
8. Add `GET /api/auth/me`, `POST /api/auth/refresh`, `POST /api/auth/logout`.
9. Rotate refresh tokens on every refresh; mark the old session revoked and set `replaced_by_hash`. On presenting a revoked/replaced token, revoke the entire family.
10. Revoke all active sessions on password reset or security reset.
11. Keep registration/login rate limiting and username availability checks.
12. Update `sanitizeUser` to remove `password_hash`, `failed_login_count`, `locked_until`, and all auth/session/reset fields — not just `supabase_uid`.

## Password reset

1. `POST /api/auth/forgot-password`:
   - Always return a generic success response (prevent account enumeration).
   - Generate a random one-time reset token; store only its hash, expiry, and user ID in PostgreSQL.
   - Send a reset link to the registered email via SMTP or a transactional provider (console/file transport in dev/test).
   - Never return the raw token in a public API response.
2. `POST /api/auth/reset-password` (body `{ token, newPassword }`):
   - Read the token from the body (not a password/hash field), validate hash, expiry, and unused status.
   - Update the password hash in a transaction; mark the token used; revoke all refresh sessions.
   - Return generic errors for invalid/expired/used tokens.
3. For local/test use, write reset links to a development mail transport or console; never in a public response.

## PostgreSQL backend conversion

1. Keep `$1`, `$2`, and PostgreSQL SQL conventions in `server/server.js`.
2. Keep `pg.result.rows`, `FOR UPDATE`, `ON CONFLICT`, `RETURNING *`, and PostgreSQL boolean values where already implemented.
3. Remove all Supabase UID lookups; replace with local numeric user IDs.
4. Update `sanitizeUser` (see above).
5. Audit duplicate-key handling: continue using PostgreSQL error code `23505`; map `users_email_key` and `users_username_key`.
6. Keep dedicated PostgreSQL connections for gacha, shop, habit reorder, shield, ticket, and daily-reset transactions.
7. Verify every transaction has commit, rollback, and connection-release paths.

## Frontend replacement

1. Delete `client/src/supabaseClient.js` after all imports are removed.
2. Remove all `VITE_SUPABASE_*` variables and Supabase dependencies from the client.
3. Replace Supabase session state in `client/src/App.jsx` with `GET /api/auth/me` plus a small auth context/hook (`client/src/auth` or `api.js`).
4. Remove access-token header handling; use `credentials: "include"` on all fetches.
5. Update:
   - `client/src/App.jsx` — auth context, logout, no Bearer header.
   - `client/src/AuthPage.jsx` — remove `supabase.auth.signInWithPassword` (or deprecate if unused; it currently imports supabaseClient).
   - `client/src/pages/LoginPage.jsx` — POST `/api/auth/login` with credentials; on success call context login.
   - `client/src/pages/RegisterPage.jsx` — POST `/api/auth/register` with credentials; keep username availability check.
   - `client/src/pages/ForgotPasswordPage.jsx` — POST `/api/auth/forgot-password`; show generic success.
   - `client/src/pages/ResetPasswordPage.jsx` — read `?token=`, POST `/api/auth/reset-password` with `{ token, newPassword }` in body; remove recovery hash / `onAuthStateChange`.
6. Replace direct Supabase table reads:
   - Player profiles: `GET /api/players/:id/profile` (used by `App.jsx` `handleViewPlayer`, replacing four Supabase queries).
   - Leaderboards: paginated `/api/leaderboard/level` and `/api/leaderboard/streak` with search and caller rank (reuse existing endpoints; extend them).
   - Habit activity: keep `/api/activity-history` behind custom auth; update `HabitHeatmap.jsx` to drop the Supabase session token and use `credentials: "include"` with no Authorization header.
7. Remove direct `.from(...)`, `.select(...)`, `.eq(...)`, and `.ilike(...)` calls from React components.
8. Update `client/package.json` (remove Supabase, update lock) and any env usage in `vite.config.js`/`client/.env`.

## Security and deployment

1. Store PostgreSQL credentials and auth secrets only in server-side deployment variables.
2. Use short access-JWT lifetimes and rotating refresh sessions.
3. Cookies: `HttpOnly`, `Secure` in production, `SameSite=Lax` (same-origin proxy), `Path=/`.
4. CORS `credentials: true` with an explicit allowed frontend origin; no wildcard. Drop the current `.arpusauri.my.id` suffix wildcard if strictness is desired. With the proxy, requests are same-origin; keep CORS config correct for direct/local use.
5. CSRF: Origin/Referer check for cookie-authenticated state-changing requests (defense in depth on top of `SameSite=Lax`).
6. `vercel.json`: add a same-origin `/api` rewrite to the server function; remove the Supabase host from CSP `connect-src` (with the proxy, `connect-src 'self'` suffices); keep the SPA fallback.
7. Update `README.md` with Azure PostgreSQL variables, migration/seed, TLS/CA, custom-auth setup, demo-account note (non-prod), the `/api` proxy, cookie/CSRF notes, and removed Supabase vars.
8. Update `server/Dockerfile`: Node 20+, `npm ci`, `.dockerignore` (add), graceful shutdown (SIGTERM → `pool.end()`), immutable install. Note serverless/pool caveats in comments.

## Test conversion

1. Replace Supabase auth mocks with custom password/session/JWT test helpers (mint real JWTs/cookies using test secrets; bcrypt cost 4 in test).
2. Replace Supabase environment setup with auth-secret test values; keep the `pg` mock for the fast unit suite.
3. Keep Jest mocks for `pg`, but replace Supabase UID assertions with local numeric user ID assertions.
4. Add tests for:
   - Registration and duplicate email/username (409, correct constraint mapping).
   - Email/username login.
   - Wrong password and account lock behavior.
   - Access cookie validation and refresh rotation (old refresh rejected; new works; reuse revokes family).
   - Logout and refresh-session revocation.
   - Forgot-password generic response for known and unknown emails.
   - Reset-token expiry, reuse prevention, password update, and session revocation.
5. Add Supertest coverage for protected routes and cookie flags (`HttpOnly`, `SameSite=Lax`, `Secure` in prod).
6. Add optional real-Postgres integration tests (gated `RUN_INTEGRATION=1`) for migrations and transactional game operations.
7. Add an auth security pass and repository search for Supabase dependencies.

## Relevant files

- `server/server.js`: pool, custom auth middleware/routes, auth lookup removal, game routes retained.
- `server/auth/password.js`, `tokens.js`, `cookies.js`, `middleware.js`, `refresh.js`, `mail.js` (new): auth core.
- `server/routes/auth.js` (new): auth HTTP routes.
- `server/db/migrations/001_initial_schema.sql`: remove RLS/Supabase UID; add auth tables/columns.
- `server/db/migrate.js`, `server/db/seed.js`: keep PostgreSQL runners; remove Supabase-role grants; shared SSL helper; demo user (non-prod).
- `server/db/seeds/001_initial_seed.sql`: preserve banner seed (idempotent).
- `server/tests/server.test.js`: replace Supabase mocks with cookie/JWT helpers; update game-logic auth; add auth/security cases.
- `client/src/App.jsx`: replace Supabase session and direct player reads.
- `client/src/AuthPage.jsx`: remove Supabase usage (or delete if unused).
- `client/src/pages/`: replace login/register/forgot/reset flows.
- `client/src/components/HabitHeatmap.jsx`: remove Supabase session lookup; use credentials include.
- `client/src/components/LearderboardSection.jsx`: replace direct Supabase reads with paginated/search API.
- `client/src/supabaseClient.js`: delete.
- `server/package.json` / `client/package.json` + locks: remove Supabase, add `bcryptjs`, JWT/cookie deps.
- `vercel.json`: same-origin `/api` rewrite; CSP without Supabase origin.
- `server/Dockerfile`, new `server/.dockerignore`: runtime/immutable install/shutdown.
- `README.md`: Azure PostgreSQL and custom-auth setup.

## Verification

1. Create a fresh Azure PostgreSQL database and run migrations/seeds successfully.
2. Verify Azure SSL, firewall/private-network access, pool size, and server startup.
3. Run all Jest/Supertest tests (unit + optional integration).
4. Manually verify registration (auto-login), email/username login, refresh rotation, logout, forgot-password, reset-password, lockout, and unauthorized route denial.
5. Verify gacha, shop, shield, habit reorder, activity history, and daily reset remain atomic.
6. Verify Supabase cannot be reached or referenced by the deployed application.
7. Search for `supabase`, `@supabase`, `supabase_uid`, `auth.uid()`, `VITE_SUPABASE` and remove or intentionally document remaining matches (expect zero runtime hits; clean lockfiles).

## Implementation batches

- **Batch 0 — Branch & baseline.** Create branch; freeze `main`; record endpoint/auth contract; run `npm test` (24/24 baseline).
- **Batch 1 — Schema & migration (DONE, committed).** `001_initial_schema.sql` (drop `supabase_uid`/RLS/policies/grants; add users email/password_hash/email_verified_at/failed_login_count/locked_until/updated_at + `users_email_key`; add `auth_sessions`, `password_reset_tokens` + indexes); `db/pool.js` shared SSL-aware pool; `migrate.js` (drop Supabase-role grants, dotenv-before-pool); `seed.js` (advisory lock, idempotent banner, non-prod bcrypt demo user upsert). Structural SQL validated; live apply pending reachable Postgres.
- **Batch 2 — Connection & runtime config (DONE, committed).** (see commit history)
- **Batch 3 — Auth core (DONE, committed).** `server/auth/`: `password.js` (bcryptjs), `tokens.js` (HS256 JWT + sha256 refresh hashes), `cookies.js` (HttpOnly/Secure/SameSite=Lax), `middleware.js` (cookie access JWT → `req.userId`), `refresh.js` (rotate + reuse revokes family), `sanitize.js` (strips auth fields), `validation.js`, `mail.js` (dev log/file fallback; SMTP hook). Deps added: bcryptjs, jsonwebtoken, cookie-parser; Supabase removed.
- **Batch 4 — Auth routes (DONE, committed).** `server/routes/auth.js`: register (transactional, 23505 email/username → 409, sets cookies), login (email/username, lockout, generic errors, resets counter), me, refresh (rotation), logout (revoke + clear), forgot-password (generic + hashed token + mail), reset-password (body token, transactional, revokes sessions). `server.js` mounts cookie-parser + router, replaces Supabase middleware/sanitize, removes old Supabase routes/limiters. CSRF Origin guard (403) added.
- **Batch 5 — Reset & security extras (DONE, committed with Batch 3/4).** Lockout constants env-driven in the auth routes; mail transport with dev log/file fallback; Origin/Referer CSRF guard (403) for cookie-authenticated writes; reset tokens hashed/single-use/short-TTL and revoke sessions on reset.
- **Batch 6 — Tests (DONE, committed).** Rewrote `server.test.js`: cookie/JWT auth via minted tokens, replaced Supabase-specific tests, added register validation/duplicates/201, login generic+lockout, me 401/200 sanitized, logout, forgot-password generic (known+unknown, no token leak), reset invalid/short/success+revoke, protected-route 401, refresh rotation + reuse 401, and leaderboard/profile endpoint tests (45 total). Added `DISABLE_RATE_LIMIT` guard and full mock reset. Optional real-Postgres integration suite not added (no reachable DB here); the fast mocked suite covers the auth/security surface.
- **Batch 7 — Client (DONE, committed).** Deleted `supabaseClient.js`; added `api.js` (credentials include) + `AuthContext.jsx` (`/api/auth/me`, login/logout/refreshUser); updated `App.jsx` (no session/Bearer, `handleViewPlayer` → `/api/players/:id/profile`, logout via context), `AuthPage.jsx`, all four pages (reset reads `?token=`, POSTs body token), `HabitHeatmap` (credentialed, no header), `LearderboardSection` (paged/search API + `myRank`, added `apiUrl` prop). Client build passes; Supabase removed from package/lock.
- **Batch 8 — Endpoints for the client (DONE, committed).** Added `GET /api/players/:id/profile` (sanitized profile + totals/activeDays/cosmetics/totalPulls); extended `/api/leaderboard/level` and `/api/leaderboard/streak` with `page`/`limit`/`search`, `total`, `hasNextPage`, `myRank` (streak also `myMaxStreak`). Tests cover paging/search/profile.
- **Batch 9 — Deployment config (DONE, committed).** `vercel.json`: CSP no longer references Supabase (same-origin `/api` rewrite already present); `README.md` documents Azure PG, SSL/CA, custom auth, demo user, single-project proxy, migration/seed; `Dockerfile` Node 20 + `npm ci --omit=dev` + graceful shutdown; `server/.dockerignore`; `.env` sanitized (no Supabase keys, not tracked).
- **Batch 10 — Verification (done as far as environment allows).** 45/45 server tests pass; client `vite build` passes; zero Supabase in client/server runtime source (only this plan doc); `.env` not tracked and sanitized. Live migrate/seed + full manual E2E + Azure SSL need a reachable PostgreSQL/deploy (Docker daemon was not startable here) — see Verification.

## Sequencing & risk

- Order: 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10. Batches 3–5 define the contract; 6–7 depend on it; 8–9 are wiring; 10 is proof.
- Risk 1: `server.js` is large; extracting auth into `server/auth/` + `server/routes/auth.js` keeps the diff reviewable. Game routes stay in `server.js` unless a later refactor is requested.
- Risk 2: existing tests mock `pg` with precise call sequences; adding transactions around registration/reset changes mock counts — update deliberately.
- Risk 3: bcrypt cost 12 in tests is slow; use cost 4 via env in test.
- Risk 4: the same-origin Vercel `/api` rewrite must work for the Express function; validate with a build if tooling is available, otherwise mark as a deploy-time check.
