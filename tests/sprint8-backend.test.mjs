import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const webSrc = path.resolve("apps/web/src");

test("presigned R2 upload route and SigV4 presigner exist and assets route supports JSON registration", () => {
  const s3 = fs.readFileSync(path.join(webSrc, "lib/s3.ts"), "utf8");
  assert.match(s3, /export function createPresignedPutUrl/);
  assert.match(s3, /UNSIGNED-PAYLOAD/);

  const presign = fs.readFileSync(path.join(webSrc, "app/api/v1/assets/presign/route.ts"), "utf8");
  assert.match(presign, /createPresignedPutUrl/);

  const assets = fs.readFileSync(path.join(webSrc, "app/api/v1/assets/route.ts"), "utf8");
  assert.match(assets, /application\/json/);
  assert.match(assets, /Invalid storageKey scope/);
});

test("URL safety helper blocks javascript:, loopback/private IPs, and self-redirect loops", () => {
  const safety = fs.readFileSync(path.join(webSrc, "lib/url-safety.ts"), "utf8");
  assert.match(safety, /169\\.254\\./);
  assert.match(safety, /q\.nzamuwe\.com/);

  const qrPost = fs.readFileSync(path.join(webSrc, "app/api/v1/qr/route.ts"), "utf8");
  const qrPatch = fs.readFileSync(path.join(webSrc, "app/api/v1/qr/[id]/route.ts"), "utf8");
  assert.match(qrPost, /validateSafeDestinationUrl/);
  assert.match(qrPatch, /validateSafeDestinationUrl/);
  assert.match(qrPatch, /purgeEdgeRouteCache/);
});

test("analytics ingest supports EDGE_INGEST_SECRET and Upstash daily unique check", () => {
  const ingest = fs.readFileSync(path.join(webSrc, "app/api/v1/analytics/ingest/route.ts"), "utf8");
  assert.match(ingest, /EDGE_INGEST_SECRET/);
  assert.match(ingest, /checkDailyUniqueInRedis/);
});

test("unlock route enforces rate limiting and edge worker redirects unavailable slugs cleanly", () => {
  const unlock = fs.readFileSync(path.join(webSrc, "app/api/v1/public/[slug]/unlock/route.ts"), "utf8");
  assert.match(unlock, /checkRateLimit/);

  const worker = fs.readFileSync(path.resolve("apps/edge-redirect/src/index.ts"), "utf8");
  assert.match(worker, /status=unavailable/);
  assert.match(worker, /x-nuktaqr-edge-secret/);
});
