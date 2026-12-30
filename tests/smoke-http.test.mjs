/**
 * HTTP smoke tests for NuktaQR public entry points.
 *
 * Run against a running server:
 *   BASE_URL=http://127.0.0.1:3000 node --test tests/smoke-http.test.mjs
 *
 * Or build first and let this suite start `next start` on a local ephemeral port:
 *   pnpm --filter @nuktaqr/web build
 *   SMOKE_START_SERVER=1 node --test tests/smoke-http.test.mjs
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import test, { after, before } from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const webDir = path.join(root, "apps/web");
const externalBaseUrl = process.env.BASE_URL?.trim().replace(/\/+$/, "") || "";
const shouldStartServer = !externalBaseUrl && process.env.SMOKE_START_SERVER === "1";
const smokeEnabled = Boolean(externalBaseUrl || shouldStartServer);

let baseUrl = externalBaseUrl;
let serverProcess = null;
let serverLogs = "";
let dbReady = false;
let healthChecked = false;

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      if (!address || typeof address === "string") {
        srv.close(() => reject(new Error("Could not determine free port.")));
        return;
      }
      const { port } = address;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForServer(url, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (serverProcess && serverProcess.exitCode !== null) {
      throw new Error(
        `next start exited early with code ${serverProcess.exitCode}.\n${serverLogs}`
      );
    }
    try {
      const res = await fetch(`${url}/`, { signal: AbortSignal.timeout(2000) });
      if (res.status >= 200 && res.status < 500) {
        return;
      }
    } catch {
      // Server not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${url} after ${timeoutMs}ms.\n${serverLogs}`);
}

async function checkDbReady() {
  if (healthChecked) return dbReady;
  healthChecked = true;
  const res = await fetch(`${baseUrl}/api/v1/health`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    dbReady = false;
    return false;
  }
  const data = await res.json();
  dbReady = data?.integrations?.database === "ok";
  return dbReady;
}

const SKIP_REASON = "Set BASE_URL or SMOKE_START_SERVER=1 to run HTTP smoke tests.";

before(async () => {
  if (!shouldStartServer) return;

  const buildIdPath = path.join(webDir, ".next/BUILD_ID");
  if (!fs.existsSync(buildIdPath)) {
    throw new Error(
      "Missing apps/web/.next/BUILD_ID. Run `pnpm --filter @nuktaqr/web build` first."
    );
  }

  const nextBin = path.join(webDir, "node_modules/next/dist/bin/next");
  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}`;

  serverProcess = spawn(
    process.execPath,
    [nextBin, "start", "-p", String(port), "-H", "127.0.0.1"],
    {
      cwd: webDir,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  serverProcess.stdout.on("data", (chunk) => {
    serverLogs += chunk.toString();
  });
  serverProcess.stderr.on("data", (chunk) => {
    serverLogs += chunk.toString();
  });

  await waitForServer(baseUrl);
});

after(() => {
  if (serverProcess && serverProcess.exitCode === null) {
    serverProcess.kill();
  }
});

test("smoke: GET / returns 200 and renders NuktaQR", async (t) => {
  if (!smokeEnabled) {
    t.skip(SKIP_REASON);
    return;
  }
  const res = await fetch(`${baseUrl}/`, { signal: AbortSignal.timeout(10000) });
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /NuktaQR/);
});

test("smoke: GET /api/v1/health returns 200 JSON", async (t) => {
  if (!smokeEnabled) {
    t.skip(SKIP_REASON);
    return;
  }
  const res = await fetch(`${baseUrl}/api/v1/health`, {
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.service, "nuktaqr-web");
  assert.ok(data.status === "ok" || data.status === "degraded");
  healthChecked = true;
  dbReady = data?.integrations?.database === "ok";
});

test("smoke: GET /p/demo returns 200 and renders the demo card when seeded", async (t) => {
  if (!smokeEnabled) {
    t.skip(SKIP_REASON);
    return;
  }
  if (!(await checkDbReady())) {
    t.skip("Database is unreachable; skipping /p/demo smoke test.");
    return;
  }
  const res = await fetch(`${baseUrl}/p/demo`, { signal: AbortSignal.timeout(15000) });
  if (res.status === 404) {
    t.skip("Demo card /p/demo is not seeded; run `pnpm db:seed` to test it.");
    return;
  }
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /Prince/);
  assert.match(html, /Nzamuwe/);
});

test("smoke: concurrent GET /api/v1/resolve/demo requests finish cleanly", async (t) => {
  if (!smokeEnabled) {
    t.skip(SKIP_REASON);
    return;
  }
  if (!(await checkDbReady())) {
    t.skip("Database is unreachable; skipping concurrent resolve smoke test.");
    return;
  }
  const [first, second] = await Promise.all([
    fetch(`${baseUrl}/api/v1/resolve/demo`, { signal: AbortSignal.timeout(10000) }),
    fetch(`${baseUrl}/api/v1/resolve/demo`, { signal: AbortSignal.timeout(10000) }),
  ]);
  if (first.status === 404 && second.status === 404) {
    t.skip("Demo card /p/demo is not seeded; run `pnpm db:seed` to test it.");
    return;
  }
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  const [firstJson, secondJson] = await Promise.all([first.json(), second.json()]);
  assert.equal(firstJson.hasHostedPage, true);
  assert.equal(secondJson.hasHostedPage, true);
});

test("smoke: POST /api/v1/wallet handles google provider without crashing", async (t) => {
  if (!smokeEnabled) {
    t.skip(SKIP_REASON);
    return;
  }
  const res = await fetch(`${baseUrl}/api/v1/wallet`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      provider: "google",
      serialNumber: "smoke-google-001",
      fullName: "Smoke Test User",
      qrUrl: "https://qr.nzamuwe.com/p/demo",
    }),
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.provider, "google");
  assert.equal(typeof data.signed, "boolean");
  if (data.signed) {
    assert.match(String(data.saveUrl), /^https:\/\/pay\.google\.com\/gp\/v\/save\//);
  } else {
    assert.equal(data.saveUrl, null);
  }
});

test("smoke: POST /api/v1/wallet returns deferred response for apple provider", async (t) => {
  if (!smokeEnabled) {
    t.skip(SKIP_REASON);
    return;
  }
  const res = await fetch(`${baseUrl}/api/v1/wallet`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      provider: "apple",
      serialNumber: "smoke-apple-001",
      fullName: "Smoke Test User",
      qrUrl: "https://qr.nzamuwe.com/p/demo",
    }),
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.provider, "apple");
  assert.equal(data.signed, false);
  assert.equal(data.status, "deferred_paid_signing");
  assert.equal(typeof data.passJson, "object");
  assert.ok(data.passJson !== null);
});
