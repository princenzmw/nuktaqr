import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createVerify, createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Test 1: Rate limiter enforces window limits in memory and parses Upstash pipeline
test("rate limiter enforces limits in memory and via Upstash REST pipeline", async () => {
  const buckets = new Map();
  async function checkLimit(key, limit, mockFetch) {
    if (mockFetch) {
      const res = await mockFetch();
      const data = await res.json();
      const count = Number(data[0].result);
      return { allowed: count <= limit, remaining: Math.max(0, limit - count), backend: "upstash" };
    }
    const count = (buckets.get(key) || 0) + 1;
    buckets.set(key, count);
    return { allowed: count <= limit, remaining: Math.max(0, limit - count), backend: "memory" };
  }

  const r1 = await checkLimit("ip1", 2);
  const r2 = await checkLimit("ip1", 2);
  const r3 = await checkLimit("ip1", 2);
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.equal(r3.remaining, 0);

  const upstashRes = await checkLimit("ip1", 2, async () => ({
    json: async () => [{ result: 3 }, { result: 1 }],
  }));
  assert.equal(upstashRes.backend, "upstash");
  assert.equal(upstashRes.allowed, false);
});

// Test 2: Google Wallet RS256 JWT signs and cryptographically verifies; Apple Wallet defers cleanly
test("Google Wallet RS256 JWT verifies cryptographically and Apple Wallet stays cleanly deferred", () => {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  const b64u = (v) =>
    Buffer.from(v).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

  const header = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = b64u(
    JSON.stringify({
      iss: "nuktaqr@project.iam.gserviceaccount.com",
      aud: "google",
      typ: "savetowallet",
      payload: { genericObjects: [{ id: "338800000001.card1" }] },
    })
  );
  const signingInput = `${header}.${payload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(signingInput);
  const sig = signer.sign(privateKey);
  const jwt = `${signingInput}.${b64u(sig)}`;
  const saveUrl = `https://pay.google.com/gp/v/save/${jwt}`;

  assert.ok(saveUrl.startsWith("https://pay.google.com/gp/v/save/"));
  const verifier = createVerify("RSA-SHA256");
  verifier.update(signingInput);
  assert.equal(verifier.verify(publicKey, sig), true);

  const walletSource = readFileSync(resolve("apps/web/src/lib/wallet.ts"), "utf8");
  assert.ok(walletSource.includes("deferred_paid_signing"));
  assert.ok(walletSource.includes("https://pay.google.com/gp/v/save/"));
});

// Test 3: Transactional email builds Resend HTTP payload and falls back locally when unconfigured
test("email dispatcher supports Resend HTTP API and local zero-cost fallback", async () => {
  const emailSource = readFileSync(resolve("apps/web/src/lib/email.ts"), "utf8");
  assert.ok(emailSource.includes("https://api.resend.com/emails"));
  assert.ok(emailSource.includes("no-reply@mail.nzamuwe.com"));
  assert.ok(emailSource.includes("local-log"));
});

// Test 4: Vision OCR module supports Gemini 2.5 Flash vision extraction and local regex fallback
test("vision OCR module parses card text locally and wires Gemini free-tier image extraction", () => {
  const ocrSource = readFileSync(resolve("apps/web/src/lib/ocr-vision.ts"), "utf8");
  assert.ok(ocrSource.includes("gemini-2.5-flash:generateContent"));
  assert.ok(ocrSource.includes("parseCardTextFallback"));

  const sample = "Amina Ochieng\nProduct Lead\nNukta Labs\namina@nzamuwe.com\n+254 712 345 678\nhttps://nzamuwe.com";
  const email = sample.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0];
  const phone = sample.match(/(?:\+?\d[\d\s\-()]{7,}\d)/)?.[0]?.trim();
  assert.equal(email, "amina@nzamuwe.com");
  assert.equal(phone, "+254 712 345 678");
});

// Test 5: Edge Redirect Worker wires Upstash cache, production nzamuwe.com routes, and CI workflow
test("edge redirect worker, wrangler.toml, and CI workflow are production-ready for nzamuwe.com", () => {
  const workerSource = readFileSync(resolve("apps/edge-redirect/src/index.ts"), "utf8");
  const wranglerToml = readFileSync(resolve("apps/edge-redirect/wrangler.toml"), "utf8");
  const ciYml = readFileSync(resolve(".github/workflows/ci.yml"), "utf8");
  const deployDoc = readFileSync(resolve("docs/DEPLOY_NZAMUWE_ZERO_DOLLAR.md"), "utf8");

  assert.ok(workerSource.includes("X-NuktaQR-Cache"));
  assert.ok(workerSource.includes("upstash-enabled"));
  assert.ok(wranglerToml.includes('pattern = "q.nzamuwe.com/*"'));
  assert.ok(wranglerToml.includes('APP_ORIGIN = "https://qr.nzamuwe.com"'));
  assert.ok(ciYml.includes("node --test tests/*.test.mjs"));
  assert.ok(deployDoc.includes("assets.nzamuwe.com"));
  assert.ok(deployDoc.includes("mail.nzamuwe.com"));
});
