import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");

function hexLuminance(hex) {
  const clean = hex.replace("#", "");
  const rgb = [0, 2, 4].map((i) => {
    const c = parseInt(clean.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrastRatio(fg, bg) {
  const l1 = hexLuminance(fg);
  const l2 = hexLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test("digital-business-card exposes theme select field and parsePageTheme helper", () => {
  const fieldsSrc = fs.readFileSync(path.join(root, "packages/solutions/src/fields.ts"), "utf8");
  const indexSrc = fs.readFileSync(path.join(root, "packages/solutions/src/index.ts"), "utf8");

  assert.match(fieldsSrc, /key:\s*"theme"/);
  assert.match(fieldsSrc, /options:\s*\["light",\s*"dark"\]/);
  assert.match(fieldsSrc, /"digital-business-card":\s*\[[\s\S]*?PAGE_THEME_FIELD/);
  assert.match(fieldsSrc, /export function parsePageTheme\(/);
  assert.match(fieldsSrc, /return value === "dark" \? "dark" : "light"/);
  assert.match(indexSrc, /parsePageTheme/);
});

test("PublicSolutionClient applies payload theme without Tailwind dark: or prefers-color-scheme", () => {
  const src = fs.readFileSync(
    path.join(root, "apps/web/src/components/PublicSolutionClient.tsx"),
    "utf8"
  );

  assert.match(src, /parsePageTheme\(props\.payload\.theme\)/);
  assert.match(src, /const DARK_THEME = \{/);
  assert.equal(src.includes("dark:"), false);
  assert.equal(/prefers-color-scheme/.test(src), false);
});

test("dark theme text and button pairs meet WCAG AA 4.5:1 contrast", () => {
  const pairs = [
    ["#F1F5F9", "#0B1220"],
    ["#F1F5F9", "#111B2E"],
    ["#F1F5F9", "#18243A"],
    ["#B0C0D4", "#0B1220"],
    ["#B0C0D4", "#111B2E"],
    ["#B0C0D4", "#18243A"],
    ["#5EEAD4", "#111B2E"],
    ["#5EEAD4", "#18243A"],
    ["#FFFFFF", "#0D6E6E"],
  ];

  for (const [fg, bg] of pairs) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= 4.5, `Expected ${fg} on ${bg} to be >= 4.5:1, got ${ratio.toFixed(2)}:1`);
  }
});
