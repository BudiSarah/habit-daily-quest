const fs = require("fs");
const path = require("path");

require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const bcrypt = require("bcryptjs");
const { createPool } = require("./pool");

const DEMO_EMAIL = "demo@gambit.local";
const DEMO_USERNAME = "demoplayer";
const DEMO_PASSWORD = "Dem0Pass!23";
const BCRYPT_SALT_ROUNDS = 12;

async function seed() {
  const pool = createPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('habit-daily-quest-seed'))",
    );

    const sql = fs.readFileSync(
      path.join(__dirname, "seeds", "001_initial_seed.sql"),
      "utf8",
    );
    await client.query(sql);
    await client.query("COMMIT");

    if (process.env.NODE_ENV === "production") {
      console.log("Database seed completed (production: demo user skipped).");
      return;
    }

    await client.query("BEGIN");
    const hash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_SALT_ROUNDS);
    const result = await client.query(
      `INSERT INTO public.users (username, email, password_hash, email_verified_at)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
       ON CONFLICT (email) DO UPDATE
       SET password_hash = EXCLUDED.password_hash
       RETURNING id`,
      [DEMO_USERNAME, DEMO_EMAIL, hash],
    );
    await client.query("COMMIT");
    console.log(
      `Database seed completed. Demo user available: ${DEMO_EMAIL} / ${DEMO_PASSWORD} (id ${result.rows[0].id})`,
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((error) => {
  console.error("Database seed failed:", error.message);
  process.exitCode = 1;
});