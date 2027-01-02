import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  DEFAULT_BRAND_HEX,
  PALETTE_SURFACES,
  compositeOver,
  contrastRatio,
  deriveBrandTokens,
  normalizeHexColor,
} from "../apps/web/src/lib/brand-theme.ts";

const root = path.resolve(import.meta.dirname, "..");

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

test("PublicSolutionClient applies payload theme and derived brand CSS variables without Tailwind dark: or prefers-color-scheme", () => {
  const src = fs.readFileSync(
    path.join(root, "apps/web/src/components/PublicSolutionClient.tsx"),
    "utf8"
  );

  assert.match(src, /parsePageTheme\(props\.payload\.theme\)/);
  assert.match(src, /deriveBrandTokens\(props\.payload\.brandColor,\s*theme\)/);
  assert.match(src, /--brand-fill/);
  assert.match(src, /--on-brand/);
  assert.match(src, /--brand-link/);
  assert.match(src, /--brand-badge-bg/);
  assert.match(src, /--brand-badge-text/);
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

test("deriveBrandTokens satisfies WCAG AA 4.5:1 for fill, hover, link, and translucent badges across light and dark palettes", () => {
  const samples = [
    "#0D6E6E",
    "#0F8080",
    "#F3D12F",
    "#777777",
    "#000000",
    "#FFFFFF",
    "#0F0",
    "not-a-color",
  ];

  for (const theme of ["light", "dark"]) {
    const spec = PALETTE_SURFACES[theme];
    const surfaces = [spec.pageBg, spec.cardBg, spec.tileBg];
    for (const raw of samples) {
      const tokens = deriveBrandTokens(raw, theme);
      const expectedSource = normalizeHexColor(raw) ?? DEFAULT_BRAND_HEX;
      assert.equal(tokens.sourceHex, expectedSource, `sourceHex must remain unmodified for ${raw}`);
      assert.equal(tokens.brandFill, expectedSource);

      const fillRatio = contrastRatio(tokens.onBrand, tokens.brandFill);
      assert.ok(
        fillRatio >= 4.5,
        `${theme} ${raw}: onBrand ${tokens.onBrand} on fill ${tokens.brandFill} was ${fillRatio.toFixed(2)}:1`
      );

      const hoverRatio = contrastRatio(tokens.onBrand, tokens.brandFillHover);
      assert.ok(
        hoverRatio >= 4.5,
        `${theme} ${raw}: onBrand ${tokens.onBrand} on hover ${tokens.brandFillHover} was ${hoverRatio.toFixed(2)}:1`
      );

      for (const surface of surfaces) {
        const linkRatio = contrastRatio(tokens.brandLink, surface);
        assert.ok(
          linkRatio >= 4.5,
          `${theme} ${raw}: brandLink ${tokens.brandLink} on ${surface} was ${linkRatio.toFixed(2)}:1`
        );

        const badgeBg = compositeOver(tokens.sourceHex, spec.badgeAlpha, surface);
        const badgeRatio = contrastRatio(tokens.brandBadgeText, badgeBg);
        assert.ok(
          badgeRatio >= 4.5,
          `${theme} ${raw}: brandBadgeText ${tokens.brandBadgeText} on composited ${badgeBg} was ${badgeRatio.toFixed(2)}:1`
        );
      }
    }
  }

  assert.equal(deriveBrandTokens("#0D6E6E", "dark").onBrand, "#FFFFFF");
  assert.equal(deriveBrandTokens("#F3D12F", "light").onBrand, "#000000");
  assert.equal(deriveBrandTokens("#777777", "light").onBrand, "#000000");
  assert.equal(deriveBrandTokens("#0F8080", "light").onBrand, "#FFFFFF");
});
