const { verifyAccessToken } = require("./tokens");
const { ACCESS_TOKEN_COOKIE } = require("./cookies");

async function authenticateUser(req, res, next) {
  try {
    const token = req.cookies ? req.cookies[ACCESS_TOKEN_COOKIE] : null;
    if (!token) {
      return res
        .status(401)
        .json({ error: "Akses ditolak. Sesi tidak ditemukan." });
    }

    const payload = verifyAccessToken(token);
    if (!payload) {
      return res
        .status(401)
        .json({ error: "Sesi kedaluwarsa atau token tidak valid." });
    }

    req.userId = payload.userId;
    return next();
  } catch (err) {
    console.error("Auth Middleware Error:", err.message);
    return res.status(500).json({ error: "Sistem otentikasi internal error." });
  }
}

module.exports = { authenticateUser };