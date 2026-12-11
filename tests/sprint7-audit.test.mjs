import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const webSrc = path.resolve("apps/web/src");

test("settings layout wraps /settings/* in DashboardShell", () => {
  const layout = fs.readFileSync(path.join(webSrc, "app/settings/layout.tsx"), "utf8");
  assert.match(layout, /DashboardShell/);
});

test("all 6 dashboard/settings subpages remove redundant Back to Dashboard links and old zinc wireframe styles", () => {
  const pages = [
    "app/dashboard/analytics/page.tsx",
    "app/dashboard/assets/page.tsx",
    "app/dashboard/bulk/page.tsx",
    "app/dashboard/crm/page.tsx",
    "app/dashboard/enterprise/page.tsx",
    "app/settings/security/page.tsx",
  ];
  for (const rel of pages) {
    const src = fs.readFileSync(path.join(webSrc, rel), "utf8");
    assert.doesNotMatch(src, /Back to Dashboard/, `${rel} still has redundant back link`);
    assert.doesNotMatch(src, /bg-zinc-900/, `${rel} still uses old bg-zinc-900 wireframe style`);
    assert.match(src, /#0D6E6E/, `${rel} missing brand teal accent token`);
  }
});

test("enterprise OCR supports Gemini Vision image upload and does not prefill hardcoded demo text", () => {
  const src = fs.readFileSync(path.join(webSrc, "app/dashboard/enterprise/page.tsx"), "utf8");
  assert.match(src, /imageBase64/);
  assert.match(src, /type="file"/);
  assert.match(src, /useState\(""\)/);
  assert.doesNotMatch(src, /useState\("Jane Muthoni/);
});

test("PublicSolutionClient provides clickable Google Wallet fallback link and clean Apple Wallet message", () => {
  const src = fs.readFileSync(path.join(webSrc, "components/PublicSolutionClient.tsx"), "utf8");
  assert.match(src, /Open Google Wallet pass/);
  assert.doesNotMatch(src, /configure env keys for live signing/);
  assert.doesNotMatch(src, /bg-zinc-900/);
});
