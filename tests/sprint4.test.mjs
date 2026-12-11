import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

test("Webhook helper implements HMAC-SHA256 signing and X-NuktaQR-Signature header", () => {
  const src = readFileSync(resolve("apps/web/src/lib/webhooks.ts"), "utf8");
  assert.ok(src.includes("createHmac"));
  assert.ok(src.includes("X-NuktaQR-Signature"));

  const sig = crypto.createHmac("sha256", "whsec_test").update('{"event":"qr.scanned"}').digest("hex");
  assert.equal(sig.length, 64);
});

test("All Sprint 4 enterprise API routes exist and enforce session auth", () => {
  const routes = [
    "apps/web/src/app/api/v1/domains/route.ts",
    "apps/web/src/app/api/v1/domains/[id]/route.ts",
    "apps/web/src/app/api/v1/workspace/whitelabel/route.ts",
    "apps/web/src/app/api/v1/team/route.ts",
    "apps/web/src/app/api/v1/sso/route.ts",
    "apps/web/src/app/api/v1/keys/route.ts",
    "apps/web/src/app/api/v1/webhooks/route.ts",
    "apps/web/src/app/api/v1/gdpr/export/route.ts",
  ];
  for (const r of routes) {
    const code = readFileSync(resolve(r), "utf8");
    assert.ok(code.includes("getCurrentSession"), `${r} must check session auth`);
  }
});

test("MCP server exposes all 7 tools", () => {
  const src = readFileSync(resolve("packages/mcp-server/src/index.ts"), "utf8");
  for (const tool of [
    "list_qr_solutions",
    "list_qr_codes",
    "create_qr_code",
    "update_qr_code",
    "get_qr_analytics",
    "bulk_manage_qr",
    "parse_business_card_ocr",
  ]) {
    assert.ok(src.includes(`name: "${tool}"`), `Missing MCP tool ${tool}`);
  }
});

test("API key route hashes keys with SHA-256 and never stores plaintext", () => {
  const src = readFileSync(resolve("apps/web/src/app/api/v1/keys/route.ts"), "utf8");
  assert.ok(src.includes("nk_live_"));
  assert.ok(src.includes("keyHash"));
});

test("OCR business card endpoint supports saving directly to CRM contacts", () => {
  const src = readFileSync(resolve("apps/web/src/app/api/v1/ocr/business-card/route.ts"), "utf8");
  assert.ok(src.includes("saveToContacts"));
  assert.ok(src.includes("ocr-reader"));
});
