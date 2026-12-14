const ACCESS_TOKEN_COOKIE = "gambit_access_token";
const REFRESH_TOKEN_COOKIE = "gambit_refresh_token";

const isProd = process.env.NODE_ENV === "production";

function baseCookieOptions() {
  return {
    httpOnly: true,
    secure: isProd ? process.env.COOKIE_SECURE !== "false" : false,
    sameSite: "Lax",
    path: "/",
  };
}

function setAuthCookies(res, { accessToken, refreshToken }) {
  const common = baseCookieOptions();
  res.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
    ...common,
    maxAge: ACCESS_TOKEN_TTL_MS(),
  });
  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
    ...common,
    maxAge: REFRESH_TOKEN_TTL_MS(),
  });
}

function clearAuthCookies(res) {
  const common = baseCookieOptions();
  res.clearCookie(ACCESS_TOKEN_COOKIE, common);
  res.clearCookie(REFRESH_TOKEN_COOKIE, common);
}

function ACCESS_TOKEN_TTL_MS() {
  const raw = Number(process.env.ACCESS_TOKEN_TTL_SECONDS);
  const secs = Number.isSafeInteger(raw) && raw > 0 ? raw : 900;
  return secs * 1000;
}

function REFRESH_TOKEN_TTL_MS() {
  const raw = Number(process.env.REFRESH_TOKEN_TTL_SECONDS);
  const secs = Number.isSafeInteger(raw) && raw > 0 ? raw : 2592000;
  return secs * 1000;
}

module.exports = {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  setAuthCookies,
  clearAuthCookies,
};