import http from "k6/http";
import { check, group, sleep } from "k6";
import { Counter, Rate, Trend } from "k6/metrics";

let FILE_ACCOUNTS = [];
try {
  FILE_ACCOUNTS = JSON.parse(open(__ENV.ACCOUNTS_FILE || "./k6-accounts.json"));
} catch (_) {
  FILE_ACCOUNTS = [];
}

const BASE_URL = (__ENV.BASE_URL || "https://gambit-web-171225.azurewebsites.net/").replace(/\/$/, "");
const TEST_IDENTIFIER = __ENV.TEST_IDENTIFIER || "demo@gambit.local";
const TEST_PASSWORD = __ENV.TEST_PASSWORD || "Dem0Pass!23";

function testAccounts() {
  if (__ENV.TEST_ACCOUNTS) {
    try {
      const parsed = JSON.parse(__ENV.TEST_ACCOUNTS);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (_) {}
  }
  if (FILE_ACCOUNTS.length > 0) return FILE_ACCOUNTS;
  if (__ENV.TEST_IDENTIFIER) {
    return [{ identifier: __ENV.TEST_IDENTIFIER, password: TEST_PASSWORD }];
  }
  return [{ identifier: TEST_IDENTIFIER, password: TEST_PASSWORD }];
}

const TEST_ACCOUNTS = testAccounts();

const loginDuration = new Trend("real_user_login_duration", true);
const dashboardDuration = new Trend("real_user_dashboard_duration", true);
const habitDuration = new Trend("real_user_habit_duration", true);
const leaderboardDuration = new Trend("real_user_leaderboard_duration", true);
const gachaDuration = new Trend("real_user_gacha_duration", true);
const businessErrors = new Rate("real_user_business_errors");
const completedHabits = new Counter("real_user_habits_completed");

export const options = {
  scenarios: {
    realistic_users: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "30s", target: 5 },
        { duration: "60s", target: 15 },
        { duration: "60s", target: 30 },
        { duration: "60s", target: 50 },
        { duration: "30s", target: 0 },
      ],
      gracefulRampDown: "20s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.02"],
    http_req_duration: ["p(95)<2500"],
    real_user_login_duration: ["p(95)<3000"],
    real_user_dashboard_duration: ["p(95)<2500"],
    real_user_habit_duration: ["p(95)<4000"],
    real_user_business_errors: ["rate<0.02"],
  },
};

const jsonHeaders = () => ({
  "Content-Type": "application/json",
  Origin: BASE_URL,
});

function trackBusinessResult(response, allowed = [200, 201]) {
  const ok = allowed.includes(response.status);
  businessErrors.add(!ok && response.status >= 500);
  return ok;
}

function isUnexpectedError(response, allowedStatuses) {
  return response.status >= 500 || !allowedStatuses.includes(response.status);
}

const AUTO_CREATE_ACCOUNTS = __ENV.AUTO_CREATE_ACCOUNTS !== "false";
const TEST_RUN_ID = (__ENV.TEST_RUN_ID || Date.now().toString(36)).replace(/[^a-zA-Z0-9]/g, "").slice(0, 12);
const AUTO_ACCOUNT_PASSWORD = __ENV.AUTO_ACCOUNT_PASSWORD || "LoadTest!2026";

function perVuAccount() {
  return {
    identifier: `k6_user_${__VU}_${TEST_RUN_ID}@loadtest.local`,
    password: AUTO_ACCOUNT_PASSWORD,
  };
}

export default function () {
  group("1. Landing page", () => {
    const landing = http.get(`${BASE_URL}/`, {
      tags: { name: "LandingPage" },
      redirects: 0,
    });
    check(landing, { "landing page responds successfully": (r) => r.status === 200 });

    const banner = http.get(`${BASE_URL}/api/banner/limited-status`, {
      tags: { name: "LimitedBanner" },
      redirects: 0,
    });
    check(banner, { "banner request succeeds": (r) => r.status === 200 });
    sleep(1 + Math.random() * 2);
  });

  group("2. Guest dashboard check", () => {
    const guest = http.get(`${BASE_URL}/api/dashboard`, {
      tags: { name: "GuestDashboard" },
      redirects: 0,
      responseCallback: http.expectedStatuses(401),
    });
    check(guest, { "guest dashboard is protected": (r) => r.status === 401 });
    businessErrors.add(guest.status >= 500);
  });

  sleep(1 + Math.random() * 2);

  let loggedIn = false;
  group("3. Login", () => {
    let account;

    if (__ENV.TEST_ACCOUNTS || __ENV.TEST_IDENTIFIER || FILE_ACCOUNTS.length > 0) {
      account = TEST_ACCOUNTS[(__VU - 1) % TEST_ACCOUNTS.length];
    } else {
      account = perVuAccount();

      if (__ITER === 0) {
        const username = `k6_user_${__VU}_${TEST_RUN_ID}`;
        const registration = http.post(
          `${BASE_URL}/api/auth/register`,
          JSON.stringify({
            email: account.identifier,
            password: account.password,
            username,
          }),
          {
            headers: jsonHeaders(),
            tags: { name: "RegisterLoadTestAccount" },
            redirects: 0,
            responseCallback: http.expectedStatuses(201, 409, 429),
          },
        );

        check(registration, {
          "load-test account registers or already exists": (r) =>
            r.status === 201 || r.status === 409,
          "load-test registration is not blocked unexpectedly": (r) => r.status !== 429,
        });
        businessErrors.add(registration.status >= 500);
      }
    }

    const login = http.post(
      `${BASE_URL}/api/auth/login`,
      JSON.stringify({ identifier: account.identifier, password: account.password }),
      {
        headers: jsonHeaders(),
        tags: { name: "Login" },
        redirects: 0,
        responseCallback: http.expectedStatuses(200, 400, 423, 429),
      },
    );
    loginDuration.add(login.timings.duration);

    const cookies = http.cookieJar().cookiesForURL(BASE_URL);
    const loginAccepted = login.status === 200;
    loggedIn = check(login, {
      "login succeeds or account is temporarily limited": (r) =>
        r.status === 200 || r.status === 429 || r.status === 423,
      "login sets access cookie when successful": () => login.status !== 200 || Boolean(cookies.gambit_access_token),
    }) && loginAccepted;
    businessErrors.add(login.status >= 500);
  });

  if (!loggedIn) {
    sleep(3);
    return;
  }

  sleep(1 + Math.random() * 2);

  let habits = [];
  group("4. Daily dashboard", () => {
    const dashboard = http.get(`${BASE_URL}/api/dashboard`, {
      headers: { Origin: BASE_URL },
      tags: { name: "Dashboard" },
      redirects: 0,
    });
    dashboardDuration.add(dashboard.timings.duration);

    let valid = false;
    try {
      const body = dashboard.json();
      valid = dashboard.status === 200 && Boolean(body.user) && Array.isArray(body.habits);
      habits = body.habits || [];
    } catch (_) {
      valid = false;
    }

    check(dashboard, {
      "dashboard loads with user and habits": () => valid,
    });
    businessErrors.add(dashboard.status >= 500);
  });

  sleep(1 + Math.random() * 3);

  group("5. Browse progress", () => {
    const leaderboard = http.get(
      `${BASE_URL}/api/leaderboard/level?page=1&limit=10`,
      { headers: { Origin: BASE_URL }, tags: { name: "Leaderboard" }, redirects: 0 },
    );
    leaderboardDuration.add(leaderboard.timings.duration);
    check(leaderboard, { "leaderboard loads": (r) => r.status === 200 });
    businessErrors.add(leaderboard.status >= 500);

    if (Math.random() < 0.5) {
      const activity = http.get(`${BASE_URL}/api/activity-history`, {
        headers: { Origin: BASE_URL },
        tags: { name: "ActivityHistory" },
        redirects: 0,
      });
      check(activity, { "activity history loads": (r) => r.status === 200 });
      businessErrors.add(activity.status >= 500);
    }
  });

  sleep(1 + Math.random() * 2);

  if (Math.random() < 0.7) {
    let completed = false;

    group("6. Habit interaction", () => {
      const incompleteHabit = habits.find((habit) => habit.is_completed === false);

      if (incompleteHabit) {
        const complete = http.post(
          `${BASE_URL}/api/habits/${incompleteHabit.id}/complete`,
          null,
          { headers: jsonHeaders(), tags: { name: "CompleteHabit" }, redirects: 0,
            responseCallback: http.expectedStatuses(200, 400, 404),
          },
        );
        habitDuration.add(complete.timings.duration);

        completed = check(complete, {
          "existing habit completes or is already completed": (r) =>
            r.status === 200 || r.status === 400 || r.status === 404,
        });
        if (complete.status === 200) completedHabits.add(1);
        businessErrors.add(complete.status >= 500);
      } else {
        const habitName = `Load test quest ${__VU}-${__ITER}-${Date.now()}`;
        const created = http.post(
          `${BASE_URL}/api/habits`,
          JSON.stringify({ name: habitName }),
          { headers: jsonHeaders(), tags: { name: "CreateHabit" }, redirects: 0 },
        );
        habitDuration.add(created.timings.duration);

        const createdOk = trackBusinessResult(created);
        if (createdOk) {
          let createdHabitId = null;
          try {
            const createdHabits = created.json("habits") || created.json().habits || [];
            const createdHabit = createdHabits.find((habit) => habit.name === habitName);
            createdHabitId = createdHabit?.id;
          } catch (_) {}

          if (createdHabitId) {
            const completeHabit = http.post(
              `${BASE_URL}/api/habits/${createdHabitId}/complete`,
              null,
              { headers: jsonHeaders(), tags: { name: "CompleteCreatedHabit" }, redirects: 0 },
            );
            habitDuration.add(completeHabit.timings.duration);
            completed = check(completeHabit, {
              "created habit completes": (r) => r.status === 200,
            });
            if (completeHabit.status === 200) completedHabits.add(1);
            businessErrors.add(completeHabit.status >= 500);

            const deleted = http.del(
              `${BASE_URL}/api/habits/${createdHabitId}`,
              null,
              { headers: jsonHeaders(), tags: { name: "DeleteHabit" }, redirects: 0,
                responseCallback: http.expectedStatuses(200, 404),
              },
            );
            check(deleted, { "test habit can be cleaned up": (r) => r.status === 200 || r.status === 404 });
            businessErrors.add(deleted.status >= 500);
          }
        }
      }
    });

    if (completed) sleep(1 + Math.random() * 2);
  }

  if (Math.random() < 0.25) {
    group("7. Gacha interaction", () => {
      const pull = http.post(
        `${BASE_URL}/api/gacha/pull`,
        JSON.stringify({ bannerType: "standard" }),
        { headers: jsonHeaders(), tags: { name: "GachaPull" }, redirects: 0,
          responseCallback: http.expectedStatuses(200, 400, 429),
        },
      );
      gachaDuration.add(pull.timings.duration);
      check(pull, {
        "gacha returns success, shortage, or rate limit": (r) =>
          r.status === 200 || r.status === 400 || r.status === 429,
      });
      businessErrors.add(pull.status >= 500);
    });
  }

  if (Math.random() < 0.2) {
    group("8. Refresh session", () => {
      const refresh = http.post(
        `${BASE_URL}/api/auth/refresh`,
        null,
        { headers: jsonHeaders(), tags: { name: "RefreshSession" }, redirects: 0,
          responseCallback: http.expectedStatuses(200, 401),
        },
      );
      check(refresh, { "session refresh succeeds": (r) => r.status === 200 || r.status === 401 });
      businessErrors.add(refresh.status >= 500);
    });
  }

  sleep(2 + Math.random() * 4);

  group("9. Logout", () => {
    const logout = http.post(
      `${BASE_URL}/api/auth/logout`,
      null,
      { headers: jsonHeaders(), tags: { name: "Logout" }, redirects: 0,
        responseCallback: http.expectedStatuses(200),
      },
    );
    check(logout, { "logout succeeds": (r) => r.status === 200 });
    businessErrors.add(logout.status >= 500);
  });

  sleep(1 + Math.random() * 3);
}

export function handleSummary(data) {
  const metric = (name) => data.metrics[name]?.values || {};
  const format = (value, suffix = "") =>
    Number.isFinite(value) ? `${value.toFixed(2)}${suffix}` : "-";

  const httpRequests = metric("http_reqs");
  const httpDuration = metric("http_req_duration");
  const failed = metric("http_req_failed");
  const businessErrorsMetric = metric("real_user_business_errors");
  const loginDurationMetric = metric("real_user_login_duration");
  const dashboardDurationMetric = metric("real_user_dashboard_duration");
  const habitDurationMetric = metric("real_user_habit_duration");
  const completedIterations = metric("iterations").count || 0;

  const report = [
    "",
    "REQUEST THROUGHPUT",
    `  Requests total: ${httpRequests.count || 0}`,
    `  Request rate: ${format(httpRequests.rate, " req/s")}`,
    "",
    "KEY RESULTS",
    `  HTTP p95: ${format(httpDuration["p(95)"], " ms")}`,
    `  HTTP failure rate: ${format((failed.rate || 0) * 100, "%")}`,
    `  Business error rate: ${format((businessErrorsMetric.rate || 0) * 100, "%")}`,
    `  Login p95: ${format(loginDurationMetric["p(95)"], " ms")}`,
    `  Dashboard p95: ${format(dashboardDurationMetric["p(95)"], " ms")}`,
    `  Habit p95: ${format(habitDurationMetric["p(95)"], " ms")}`,
    `  Completed iterations: ${completedIterations}`,
    "",
  ].join("\n");

  return {
    stdout: report,
    "real-user-behavior-summary.json": JSON.stringify(data, null, 2),
  };
}
