const { generateRefreshToken, hashRefreshToken, signAccessToken } = require("./tokens");
const { setAuthCookies } = require("./cookies");

const REFRESH_TTL_SECONDS = (() => {
  const raw = Number(process.env.REFRESH_TOKEN_TTL_SECONDS);
  return Number.isSafeInteger(raw) && raw > 0 ? raw : 2592000;
})();

async function createSession(client, userId) {
  const refreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_SECONDS * 1000);

  await client.query(
    `INSERT INTO auth_sessions (user_id, refresh_token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt],
  );

  return { refreshToken, tokenHash, expiresAt };
}

async function issueSession(res, client, userId) {
  const { refreshToken } = await createSession(client, userId);
  const accessToken = signAccessToken(userId);
  setAuthCookies(res, { accessToken, refreshToken });
  return accessToken;
}

async function rotateSession(client, refreshToken) {
  if (!refreshToken) return { error: "missing_refresh" };

  const tokenHash = hashRefreshToken(refreshToken);
  const result = await client.query(
    `SELECT id, user_id, expires_at, revoked_at
     FROM auth_sessions
     WHERE refresh_token_hash = $1
     FOR UPDATE`,
    [tokenHash],
  );

  const session = result.rows[0];
  if (!session) return { error: "invalid_refresh" };

  // Reuse of a revoked/replaced token: revoke the whole family for this user.
  if (session.revoked_at) {
    await client.query(
      `UPDATE auth_sessions
       SET revoked_at = CURRENT_TIMESTAMP
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [session.user_id],
    );
    return { error: "refresh_reuse" };
  }

  if (new Date(session.expires_at).getTime() <= Date.now()) {
    await client.query(
      "UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE id = $1",
      [session.id],
    );
    return { error: "expired_refresh" };
  }

  const next = await createSession(client, session.user_id);

  await client.query(
    `UPDATE auth_sessions
     SET revoked_at = CURRENT_TIMESTAMP, replaced_by_hash = $1
     WHERE id = $2`,
    [next.tokenHash, session.id],
  );

  return { refreshToken: next.refreshToken, userId: session.user_id };
}

module.exports = { issueSession, rotateSession, createSession };