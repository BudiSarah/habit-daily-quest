const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required to run migrations.");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function migrate() {
  const client = await pool.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await client.query(
      "ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY",
    );
    await client.query(
      "REVOKE ALL ON TABLE public.schema_migrations FROM PUBLIC, anon, authenticated",
    );

    const migrationDirectory = path.join(__dirname, "migrations");
    const migrationFiles = fs
      .readdirSync(migrationDirectory)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    for (const file of migrationFiles) {
      const applied = await client.query(
        "SELECT 1 FROM public.schema_migrations WHERE name = $1",
        [file],
      );
      if (applied.rowCount > 0) continue;

      await client.query("BEGIN");
      try {
        const sql = fs.readFileSync(path.join(migrationDirectory, file), "utf8");
        await client.query(sql);
        await client.query(
          "INSERT INTO public.schema_migrations (name) VALUES ($1)",
          [file],
        );
        await client.query("COMMIT");
        console.log(`Applied migration: ${file}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    client.release();
  }
}

migrate()
  .catch((error) => {
    console.error("Database migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());