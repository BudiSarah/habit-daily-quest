const bcrypt = require("bcryptjs");

const ROUNDS = (() => {
  const raw = Number(process.env.BCRYPT_ROUNDS);
  return Number.isSafeInteger(raw) && raw > 0 ? raw : 12;
})();

async function hashPassword(password) {
  return bcrypt.hash(password, ROUNDS);
}

async function verifyPassword(password, hash) {
  if (!hash || typeof password !== "string") return false;
  return bcrypt.compare(password, hash);
}

module.exports = { hashPassword, verifyPassword, BCRYPT_ROUNDS: ROUNDS };