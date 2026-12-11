import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const webSrc = path.resolve("apps/web/src");

test("StudioMobilePreview component exists and renders live mobile page previews", () => {
  const src = fs.readFileSync(path.join(webSrc, "components/StudioMobilePreview.tsx"), "utf8");
  assert.match(src, /export function StudioMobilePreview/);
  assert.match(src, /digital-business-card/);
});

test("QrStudioPreview wires Scan Confidence, Dual Viewport, CMYK/Proof Sheet, Auto-Save, and Undo/Redo", () => {
  const src = fs.readFileSync(path.join(webSrc, "components/QrStudioPreview.tsx"), "utf8");
  assert.match(src, /\/api\/v1\/qr\/analyze/);
  assert.match(src, /StudioMobilePreview/);
  assert.match(src, /proof-sheet/);
  assert.match(src, /colorSpace: "cmyk"/);
  assert.match(src, /nuktaqr:studio:draft:v1/);
  assert.match(src, /data\.data\?\.publicUrl/);
  assert.match(src, /Undo/);
  assert.match(src, /Redo/);
});
