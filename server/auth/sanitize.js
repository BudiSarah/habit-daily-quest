const AUTH_FIELDS = new Set([
  "password_hash",
  "failed_login_count",
  "locked_until",
  "refresh_token_hash",
  "replaced_by_hash",
  "revoked_at",
  "used_at",
  "token_hash",
  "expires_at",
]);

function sanitizeUser(user) {
  if (!user) return user;
  const safe = {};
  for (const [key, value] of Object.entries(user)) {
    if (AUTH_FIELDS.has(key)) continue;
    safe[key] = value;
  }
  return safe;
}

module.exports = { sanitizeUser };