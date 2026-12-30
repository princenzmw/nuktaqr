import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");

test("register API wraps database calls and returns 503 JSON on failure", () => {
  const src = fs.readFileSync(
    path.join(root, "apps/web/src/app/api/v1/auth/register/route.ts"),
    "utf8"
  );

  assert.match(src, /try\s*\{[\s\S]*await db\.select\(\)[\s\S]*\}\s*catch\s*\(/);
  assert.match(src, /status:\s*503/);
  assert.match(src, /Registration is temporarily unavailable\. Please try again later\./);
  assert.match(src, /status:\s*409/);
  assert.match(src, /console\.error\(/);
  assert.match(src, /parsed\.error\.issues/);
  assert.match(src, /body = await req\.json\(\)/);
});

test("register page catches fetch and JSON parse errors and formats field errors", () => {
  const src = fs.readFileSync(
    path.join(root, "apps/web/src/app/register/page.tsx"),
    "utf8"
  );

  assert.match(src, /catch\s*\{[\s\S]*Could not reach the server\. Please try again\./);
  assert.match(src, /function formatRegisterError\(/);
  assert.match(src, /fieldErrors/);
  assert.match(src, /formErrors/);
  assert.match(src, /setError\(formatRegisterError\(data\?\.error\)\)/);
});
