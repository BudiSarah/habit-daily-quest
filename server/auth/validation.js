const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[A-Za-z0-9_]{3,50}$/;

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function normalizeUsername(username) {
  return String(username || "").trim();
}

function isValidEmail(email) {
  return EMAIL_REGEX.test(String(email || "").trim());
}

function isValidUsername(username) {
  return USERNAME_REGEX.test(normalizeUsername(username));
}

function isValidPassword(password) {
  return typeof password === "string" && password.length >= 8;
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

module.exports = {
  EMAIL_REGEX,
  USERNAME_REGEX,
  normalizeEmail,
  normalizeUsername,
  isValidEmail,
  isValidUsername,
  isValidPassword,
  parseId,
};