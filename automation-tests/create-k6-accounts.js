const fs = require("fs");
const path = require("path");

const baseUrl = (process.env.BASE_URL || "https://gambit-web-171225.azurewebsites.net").replace(/\/$/, "");
const count = Math.max(1, Number.parseInt(process.env.ACCOUNT_COUNT || "50", 10));
const password = process.env.ACCOUNT_PASSWORD || "LoadTest!2026";
const prefix = (process.env.ACCOUNT_PREFIX || "k6load")
  .replace(/[^a-zA-Z0-9]/g, "")
  .slice(0, 20);
const runId = (process.env.TEST_RUN_ID || Date.now().toString(36)).replace(/[^a-zA-Z0-9]/g, "").slice(0, 12);
const outputFile = path.resolve(process.env.OUTPUT_FILE || path.join(__dirname, "k6-accounts.json"));
const delayMs = Math.max(0, Number.parseInt(process.env.REQUEST_DELAY_MS || "250", 10));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestJson(url, options) {
  const response = await fetch(url, options);
  let body = null;
  try {
    body = await response.json();
  } catch (_) {}
  return { status: response.status, body, headers: response.headers };
}

async function verifyLogin(account) {
  const result = await requestJson(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: baseUrl,
    },
    body: JSON.stringify({ identifier: account.identifier, password: account.password }),
  });
  return result.status === 200;
}

async function main() {
  const accounts = [];
  const failures = [];

  console.log(`Creating/verifying ${count} accounts at ${baseUrl}`);
  console.log(`Output: ${outputFile}`);

  for (let i = 1; i <= count; i++) {
    const username = `${prefix}_${runId}_${String(i).padStart(3, "0")}`.slice(0, 50);
    const identifier = `${username}@loadtest.local`;
    const account = { identifier, password, username };

    const registration = await requestJson(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: baseUrl,
      },
      body: JSON.stringify({
        email: identifier,
        password,
        username,
      }),
    });

    if (registration.status === 201) {
      accounts.push({ identifier, password, username });
      process.stdout.write(`✓ ${i}/${count} ${identifier}\n`);
    } else if (registration.status === 409) {
      await sleep(50);
      const valid = await verifyLogin(account);

      if (valid) {
        accounts.push({ identifier, password, username });
        process.stdout.write(`✓ ${i}/${count} ${identifier} (existing)\n`);
      } else {
        failures.push({ i, identifier, status: "existing account login verification failed", registrationStatus: registration.status });
        process.stdout.write(`! ${i}/${count} existing account login verification failed: ${identifier}\n`);
      }
    } else {
      failures.push({ i, identifier, status: "registration failed", registrationStatus: registration.status });
      process.stdout.write(`! ${i}/${count} registration status ${registration.status}: ${identifier}\n`);

      if (registration.status === 429) {
        console.log("Registration rate limit reached. Stop or increase REQUEST_DELAY_MS and run against a staging environment with appropriate limits.");
      }
    }

    if (delayMs > 0 && i < count) await sleep(delayMs);
  }

  fs.mkdirSync(path.dirname(outputFile), { recursive: true });
  fs.writeFileSync(outputFile, JSON.stringify(accounts, null, 2), "utf8");

  console.log(`\nWrote ${accounts.length} usable accounts to ${outputFile}`);
  if (failures.length > 0) {
    console.log(`${failures.length} accounts could not be verified:`);
    console.log(JSON.stringify(failures, null, 2));
  }

  if (accounts.length === 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
