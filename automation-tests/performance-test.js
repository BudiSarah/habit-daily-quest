import http from "k6/http";
import { check, group, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

/**
 * Gambit (Habit Daily Quest) — Performance & Load Test (k6)
 *
 * Cara menjalankan:
 *   k6 run automation-tests/performance-test.js
 *
 * Opsional dengan environment variables:
 *   k6 run -e BASE_URL=http://localhost:5000 -e TEST_IDENTIFIER=demo@gambit.local -e TEST_PASSWORD=Dem0Pass!23 automation-tests/performance-test.js
 */

const BASE_URL = __ENV.BASE_URL || "http://localhost:5000";
const TEST_IDENTIFIER = __ENV.TEST_IDENTIFIER || "demo@gambit.local";
const TEST_PASSWORD = __ENV.TEST_PASSWORD || "Dem0Pass!23";

// Custom metrics untuk melacak rate limiter (429) dan durasi per modul
const rateLimitedRate = new Rate("rate_limited_429");
const authDuration = new Trend("endpoint_login_duration", true);
const dashboardDuration = new Trend("endpoint_dashboard_duration", true);
const habitCreateDuration = new Trend("endpoint_habit_create_duration", true);
const habitCompleteDuration = new Trend("endpoint_habit_complete_duration", true);
const gachaPullDuration = new Trend("endpoint_gacha_pull_duration", true);
const leaderboardDuration = new Trend("endpoint_leaderboard_duration", true);

export const options = {
  stages: [
    { duration: "15s", target: 10 }, // Ramp-up ke 10 VUs
    { duration: "30s", target: 30 }, // Naik ke 30 VUs
    { duration: "30s", target: 50 }, // Peak load 50 VUs
    { duration: "15s", target: 0 },  // Ramp-down
  ],
  thresholds: {
    http_req_duration: ["p(95)<500"], // 95% request harus < 500ms
    http_req_failed: ["rate<0.01"],   // Error rate < 1% (non-429 / 5xx)
  },
};

function trackStatus(res) {
  rateLimitedRate.add(res.status === 429);
}

export default function () {
  const jar = http.cookieJar();
  const jsonHeaders = { "Content-Type": "application/json" };

  // 1. Health Check Database
  group("GET /api/health/db", () => {
    const res = http.get(`${BASE_URL}/api/health/db`);
    trackStatus(res);
    check(res, {
      "health status 200": (r) => r.status === 200,
    });
  });

  // 2. Login (mengisi cookie gambit_access_token & gambit_refresh_token ke cookieJar)
  let loggedIn = false;
  group("POST /api/auth/login", () => {
    const payload = JSON.stringify({
      identifier: TEST_IDENTIFIER,
      password: TEST_PASSWORD,
    });
    const res = http.post(`${BASE_URL}/api/auth/login`, payload, {
      headers: jsonHeaders,
    });
    authDuration.add(res.timings.duration);
    trackStatus(res);

    const cookies = jar.cookiesForURL(BASE_URL);
    const hasAccessCookie = Boolean(cookies.gambit_access_token);

    loggedIn = check(res, {
      "login 200 or 429": (r) => r.status === 200 || r.status === 429,
      "access cookie set when 200": (r) => r.status !== 200 || hasAccessCookie,
    }) && res.status === 200;
  });

  if (!loggedIn) {
    sleep(1);
    return;
  }

  // 3. Dashboard
  group("GET /api/dashboard", () => {
    const res = http.get(`${BASE_URL}/api/dashboard`);
    dashboardDuration.add(res.timings.duration);
    trackStatus(res);
    check(res, {
      "dashboard 200": (r) => r.status === 200,
    });
  });

  // 4. Create Habit & Complete Habit
  let createdHabitId = null;
  group("POST /api/habits", () => {
    const payload = JSON.stringify({
      name: `Perf Quest VU-${__VU} Iter-${__ITER}`,
    });
    const res = http.post(`${BASE_URL}/api/habits`, payload, {
      headers: jsonHeaders,
    });
    habitCreateDuration.add(res.timings.duration);
    trackStatus(res);

    const ok = check(res, {
      "create habit 200": (r) => r.status === 200,
    });
    if (ok) {
      const body = res.json();
      const habits = body?.habits || [];
      if (habits.length > 0) {
        createdHabitId = habits[habits.length - 1].id;
      }
    }
  });

  if (createdHabitId) {
    group("POST /api/habits/:id/complete", () => {
      const res = http.post(`${BASE_URL}/api/habits/${createdHabitId}/complete`, null, {
        headers: jsonHeaders,
      });
      habitCompleteDuration.add(res.timings.duration);
      trackStatus(res);
      check(res, {
        "complete habit 200": (r) => r.status === 200,
      });
    });
  }

  // 5. Gacha Pull (Standard)
  group("POST /api/gacha/pull", () => {
    const res = http.post(
      `${BASE_URL}/api/gacha/pull`,
      JSON.stringify({ bannerType: "standard" }),
      { headers: jsonHeaders },
    );
    gachaPullDuration.add(res.timings.duration);
    trackStatus(res);
    check(res, {
      "gacha pull 200 / 400(no gems) / 429": (r) =>
        r.status === 200 || r.status === 400 || r.status === 429,
    });
  });

  // 6. Leaderboard Level
  group("GET /api/leaderboard/level", () => {
    const res = http.get(`${BASE_URL}/api/leaderboard/level?page=1&limit=10`);
    leaderboardDuration.add(res.timings.duration);
    trackStatus(res);
    check(res, {
      "leaderboard 200": (r) => r.status === 200,
    });
  });

  sleep(1);
}
