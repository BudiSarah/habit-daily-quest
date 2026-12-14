const { Pool } = require("pg");

const SSL_ENABLED = process.env.NODE_ENV === "production";

function buildPoolConfig() {
  const config = {
    connectionString: process.env.DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };

  if (SSL_ENABLED) {
    const ca = process.env.DATABASE_SSL_CA;
    config.ssl = ca
      ? { rejectUnauthorized: true, ca }
      : { rejectUnauthorized: true };
  } else {
    config.ssl = false;
  }

  return config;
}

function createPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required.");
  }
  return new Pool(buildPoolConfig());
}

module.exports = { createPool, buildPoolConfig };