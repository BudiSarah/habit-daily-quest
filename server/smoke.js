process.env.JWT_ACCESS_SECRET = "test-secret";
process.env.SESSION_SECRET = "test-session";
process.env.DATABASE_URL = "postgresql://x:y@localhost:5432/z";
process.env.NODE_ENV = "test";
process.env.APP_ORIGIN = "http://localhost:5173";

const request = require("supertest");
const app = require("./server.js");

(async () => {
  const r1 = await request(app).get("/api/auth/me");
  console.log("GET /me no cookie ->", r1.status);

  const r2 = await request(app).post("/api/auth/login").send({ identifier: "a", password: "bbbbbbbb" });
  console.log("POST /login bad origin (no origin header) ->", r2.status);

  const r3 = await request(app)
    .post("/api/auth/login")
    .set("Origin", "https://evil.example.com")
    .send({ identifier: "a", password: "bbbbbbbb" });
  console.log("POST /login evil origin ->", r3.status, JSON.stringify(r3.body));

  const r4 = await request(app)
    .post("/api/auth/login")
    .set("Origin", "http://localhost:5173")
    .send({ identifier: "a", password: "bbbbbbbb" });
  console.log("POST /login good origin (db down) ->", r4.status);

  process.exit(0);
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });