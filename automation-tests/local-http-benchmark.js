/**
 * Local HTTP Load & Rate-Limit Benchmark against Express app (Mocked PostgreSQL Pool)
 * Measures real Express routing, JSON parsing, JWT auth, validation, and rate-limiter behavior
 * without requiring an external PostgreSQL server.
 */
const http = require("http");
const path = require("path");

// Load .env from repo root
require(path.resolve(__dirname, "../server/node_modules/dotenv")).config({
  path: path.resolve(__dirname, "../.env"),
});

process.env.NODE_ENV = "test";
process.env.COOKIE_SECURE = "false";
process.env.DISABLE_RATE_LIMIT = "false";

// Mock pg pool before requiring server.js
const poolPath = path.resolve(__dirname, "../server/db/pool.js");
const mockClient = {
  query: async (sql) => {
    const q = String(sql);
    if (q.includes("BEGIN") || q.includes("COMMIT") || q.includes("ROLLBACK")) return { rows: [], rowCount: 0 };
    if (q.includes("FROM habits WHERE id =")) {
      return { rows: [{ id: 1, user_id: 1, name: "Bench Quest", is_completed: false, streak: 0 }], rowCount: 1 };
    }
    if (q.includes("SELECT COUNT(*) FROM habits")) return { rows: [{ count: "0" }], rowCount: 1 };
    if (q.includes("SELECT gems, level, exp FROM users")) return { rows: [{ gems: 1000, level: 1, exp: 0 }], rowCount: 1 };
    if (q.includes("SELECT gems FROM users")) return { rows: [{ gems: 1000 }], rowCount: 1 };
    if (q.includes("standard_pity")) return { rows: [{ standard_pity: 5, limited_pity: 0, limited_guaranteed: false }], rowCount: 1 };
    if (q.includes("FROM inventory")) return { rows: [], rowCount: 0 };
    if (q.includes("FROM users WHERE id")) {
      return { rows: [{ id: 1, username: "benchuser", email: "bench@test.com", gems: 950, level: 1, exp: 50, standard_pity: 6, shards: 0 }], rowCount: 1 };
    }
    if (q.includes("FROM habits WHERE user_id")) {
      return { rows: [{ id: 1, user_id: 1, name: "Bench Quest", is_completed: true, streak: 1 }], rowCount: 1 };
    }
    return { rows: [], rowCount: 1 };
  },
  release: () => {},
};

const mockPool = {
  connect: async () => mockClient,
  query: async (sql) => {
    const q = String(sql);
    if (q.trim() === "SELECT 1") return { rows: [{ "?column?": 1 }], rowCount: 1 };
    if (q.includes("last_reset_date")) return { rows: [{ last_reset_date: new Date().toISOString().split("T")[0] }], rowCount: 1 };
    if (q.includes("FROM users WHERE id")) {
      return {
        rows: [{ id: 1, username: "benchuser", email: "bench@test.com", role: "player", gems: 1000, level: 1, exp: 0, last_login: new Date(), shards: 0 }],
        rowCount: 1,
      };
    }
    if (q.includes("FROM habits WHERE user_id")) return { rows: [{ id: 1, user_id: 1, name: "Bench Quest", is_completed: false, streak: 0 }], rowCount: 1 };
    if (q.includes("COUNT(*) AS total") || q.includes("COUNT(*) as total") || q.includes("SUM(completed_count)")) return { rows: [{ total: "10" }], rowCount: 1 };
    if (q.includes("COUNT(*) as rank") || q.includes("COUNT(*) AS rank")) return { rows: [{ rank: "0" }], rowCount: 1 };
    if (q.includes("FROM inventory")) return { rows: [], rowCount: 0 };
    if (q.includes("FROM users u")) return { rows: [{ id: 1, username: "benchuser", level: 1, exp: 0, last_login: new Date() }], rowCount: 1 };
    if (q.includes("COALESCE(MAX(sort_order)")) return { rows: [{ next_order: 1 }], rowCount: 1 };
    return { rows: [], rowCount: 1 };
  },
  end: async () => {},
};

require.cache[poolPath] = {
  id: poolPath,
  filename: poolPath,
  loaded: true,
  exports: { createPool: () => mockPool },
};

const app = require("../server/server");
const { signAccessToken } = require("../server/auth/tokens");

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, idx))];
}

function summarize(name, records, elapsedSec) {
  const durations = records.map((r) => r.ms).sort((a, b) => a - b);
  const total = records.length;
  const okCount = records.filter((r) => r.status >= 200 && r.status < 400).length;
  const count429 = records.filter((r) => r.status === 429).length;
  const errNon429 = records.filter((r) => r.status >= 400 && r.status !== 429).length;
  const sum = durations.reduce((a, b) => a + b, 0);

  return {
    endpoint: name,
    total,
    rps: +(total / elapsedSec).toFixed(2),
    avgMs: +(sum / total).toFixed(2),
    minMs: +durations[0].toFixed(2),
    medMs: +percentile(durations, 50).toFixed(2),
    p90Ms: +percentile(durations, 90).toFixed(2),
    p95Ms: +percentile(durations, 95).toFixed(2),
    maxMs: +durations[durations.length - 1].toFixed(2),
    okCount,
    count429,
    errRatePct: +((errNon429 / total) * 100).toFixed(2),
  };
}

async function runStage(baseUrl, cookie, endpointCfg, concurrency, requestsPerWorker) {
  const records = [];
  const startAll = performance.now();

  const workers = Array.from({ length: concurrency }, async () => {
    for (let i = 0; i < requestsPerWorker; i++) {
      const t0 = performance.now();
      const res = await fetch(`${baseUrl}${endpointCfg.path}`, {
        method: endpointCfg.method,
        headers: {
          Cookie: cookie,
          ...(endpointCfg.body ? { "Content-Type": "application/json" } : {}),
        },
        body: endpointCfg.body ? JSON.stringify(endpointCfg.body) : undefined,
      });
      await res.arrayBuffer();
      const ms = performance.now() - t0;
      records.push({ status: res.status, ms });
    }
  });

  await Promise.all(workers);
  const elapsedSec = (performance.now() - startAll) / 1000;
  return summarize(endpointCfg.label, records, elapsedSec);
}

async function main() {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const token = signAccessToken(1);
  const cookie = `gambit_access_token=${token}`;

  const endpoints = [
    { label: "GET /api/health/db", method: "GET", path: "/api/health/db" },
    { label: "GET /api/dashboard", method: "GET", path: "/api/dashboard" },
    { label: "POST /api/habits", method: "POST", path: "/api/habits", body: { name: "Benchmark Quest" } },
    { label: "POST /api/habits/1/complete", method: "POST", path: "/api/habits/1/complete" },
    { label: "POST /api/gacha/pull", method: "POST", path: "/api/gacha/pull", body: { bannerType: "standard" } },
    { label: "GET /api/leaderboard/level", method: "GET", path: "/api/leaderboard/level?page=1&limit=10" },
  ];

  const stages = [
    { name: "Stage 1 (10 VUs x 10 req)", concurrency: 10, reqs: 10 },
    { name: "Stage 2 (30 VUs x 10 req)", concurrency: 30, reqs: 10 },
    { name: "Stage 3 (50 VUs x 10 req)", concurrency: 50, reqs: 10 },
  ];

  const allResults = {};
  for (const stage of stages) {
    allResults[stage.name] = [];
    for (const ep of endpoints) {
      const summary = await runStage(baseUrl, cookie, ep, stage.concurrency, stage.reqs);
      allResults[stage.name].push(summary);
    }
  }

  console.log(JSON.stringify(allResults, null, 2));
  server.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
