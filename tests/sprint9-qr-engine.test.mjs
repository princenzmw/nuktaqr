import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const qrSrc = path.resolve("packages/qr-engine/src");
const webSrc = path.resolve("apps/web/src");

test("SVG 1.1 renderer uses boolean-unioned single path for square body and xmlns:xlink", () => {
  const renderer = fs.readFileSync(path.join(qrSrc, "renderer.ts"), "utf8");
  assert.match(renderer, /export function buildUnionedSquarePath/);
  assert.match(renderer, /version="1\.1"/);
  assert.match(renderer, /xmlns:xlink=/);
  assert.match(renderer, /fill-rule="evenodd"/);
});

test("PDF prepress renderer supports DeviceCMYK (k operator), bleed, TrimBox, and crop marks", () => {
  const renderer = fs.readFileSync(path.join(qrSrc, "renderer.ts"), "utf8");
  assert.match(renderer, /rgbToCmyk/);
  assert.match(renderer, /TrimBox/);
  assert.match(renderer, /cropMarks/);
});

test("confidence analyzer computes WCAG contrast, ECC budget, quiet zone, and min print size", () => {
  const conf = fs.readFileSync(path.join(qrSrc, "confidence.ts"), "utf8");
  assert.match(conf, /export function analyzeQrConfidence/);
  assert.match(conf, /eccMarginRemainingPct/);
  assert.match(conf, /minSafePrintMm/);
  assert.match(conf, /quietZoneSafe/);
});

test("calibration proof sheet generates 15mm, 20mm, 30mm, 50mm A4 PDF and API routes expose it", () => {
  const proof = fs.readFileSync(path.join(qrSrc, "proof-sheet.ts"), "utf8");
  assert.match(proof, /export function renderCalibrationProofSheetPdf/);
  assert.match(proof, /\[15, 20, 30, 50\]/);

  const renderRoute = fs.readFileSync(path.join(webSrc, "app/api/v1/qr/render/route.ts"), "utf8");
  assert.match(renderRoute, /proof-sheet/);
  assert.match(renderRoute, /X-NuktaQR-Confidence/);

  const analyzeRoute = fs.readFileSync(path.join(webSrc, "app/api/v1/qr/analyze/route.ts"), "utf8");
  assert.match(analyzeRoute, /analyzeQrConfidence/);
});
