import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

test("dashboard shell wires all 7 workspace routes and mobile drawer", () => {
  const shell = readFileSync(resolve("apps/web/src/components/DashboardShell.tsx"), "utf8");
  const layout = readFileSync(resolve("apps/web/src/app/dashboard/layout.tsx"), "utf8");
  for (const route of [
    "/dashboard",
    "/dashboard/analytics",
    "/dashboard/bulk",
    "/dashboard/assets",
    "/dashboard/crm",
    "/dashboard/enterprise",
    "/settings/security",
  ]) {
    assert.ok(shell.includes(route), `Missing nav link for ${route}`);
  }
  assert.ok(shell.includes("lg:hidden"), "Missing responsive mobile header/drawer");
  assert.ok(layout.includes("<DashboardShell>"), "Dashboard layout must wrap children in DashboardShell");
});

test("QR studio uses debounced auto-preview, sticky stage, SVG constraint, contrast check, and R2 upload", () => {
  const studio = readFileSync(resolve("apps/web/src/components/QrStudioPreview.tsx"), "utf8");
  assert.ok(studio.includes("setTimeout"), "Missing debounced live preview");
  assert.ok(studio.includes("lg:sticky"), "Missing sticky preview stage");
  assert.ok(studio.includes("[&>svg]:w-full"), "Missing SVG container width constraint");
  assert.ok(studio.includes("getContrastRatio"), "Missing scannability contrast ratio check");
  assert.ok(studio.includes('fetch("/api/v1/assets"'), "Missing inline R2 asset upload");
});

test("root layout loads Plus Jakarta Sans and JetBrains Mono fonts", () => {
  const layout = readFileSync(resolve("apps/web/src/app/layout.tsx"), "utf8");
  assert.ok(layout.includes("Plus_Jakarta_Sans"));
  assert.ok(layout.includes("JetBrains_Mono"));
});

test("login page does not prefill hardcoded demo credentials", () => {
  const login = readFileSync(resolve("apps/web/src/app/login/page.tsx"), "utf8");
  assert.equal(login.includes("NuktaQR2026!"), false, "Hardcoded password must not be prefilled in production login");
  assert.ok(login.includes('useState("")'));
});

test("site header is session-aware and uses BrandMark", () => {
  const header = readFileSync(resolve("apps/web/src/components/SiteHeader.tsx"), "utf8");
  assert.ok(header.includes("/api/v1/auth/me"));
  assert.ok(header.includes("BrandMark"));
});
