import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  PRINT_SHEET_PRESETS,
  getPrintSheetPreset,
  isPrintSheetPresetName,
  renderBulkPrintSheetPdf,
} from "../packages/qr-engine/src/print-sheet.ts";

const root = path.resolve(import.meta.dirname, "..");

const sampleItems = [
  { label: "Item 1 (/i1)", data: "https://q.nzamuwe.com/i1" },
  { label: "Item 2 (/i2)", data: "https://q.nzamuwe.com/i2" },
];

function extractMediaBoxes(pdfBytes) {
  const text = Buffer.from(pdfBytes).toString("utf8");
  return [...text.matchAll(/\/MediaBox \[([^\]]+)\]/g)].map((m) => m[1]);
}

test("default renderBulkPrintSheetPdf matches A4 3x4 MediaBox", () => {
  const defaultPdf = renderBulkPrintSheetPdf(sampleItems);
  const a4Pdf = renderBulkPrintSheetPdf(sampleItems, { preset: "a4" });

  assert.deepEqual(extractMediaBoxes(defaultPdf), ["0 0 595 842"]);
  assert.deepEqual(extractMediaBoxes(a4Pdf), ["0 0 595 842"]);
  assert.equal(Buffer.from(defaultPdf).equals(Buffer.from(a4Pdf)), true);
});

test("every print-sheet preset emits its expected PDF MediaBox and page count", () => {
  const expected = {
    a4: "0 0 595 842",
    letter: "0 0 612 792",
    "avery-5160": "0 0 612 792",
    "avery-5163": "0 0 612 792",
    "avery-l7160": "0 0 595.28 841.89",
  };

  for (const [name, mediaBox] of Object.entries(expected)) {
    assert.equal(isPrintSheetPresetName(name), true);
    const preset = getPrintSheetPreset(name);
    assert.ok(preset);
    const perPage = preset.columns * preset.rows;
    const items = Array.from({ length: perPage + 1 }, (_, i) => ({
      label: `Code ${i + 1}`,
      data: `https://q.nzamuwe.com/c${i + 1}`,
    }));
    const boxes = extractMediaBoxes(renderBulkPrintSheetPdf(items, { preset: name }));
    assert.deepEqual(boxes, [mediaBox, mediaBox], `Unexpected MediaBox for preset ${name}`);
  }
});

test("unknown preset throws in renderer and returns 400 in API route", () => {
  assert.equal(getPrintSheetPreset("nonexistent"), null);
  assert.equal(isPrintSheetPresetName("nonexistent"), false);
  assert.throws(() => renderBulkPrintSheetPdf(sampleItems, { preset: "nonexistent" }));

  const routeSrc = fs.readFileSync(
    path.join(root, "apps/web/src/app/api/v1/bulk/[id]/print-sheet/route.ts"),
    "utf8"
  );
  assert.match(routeSrc, /isPrintSheetPresetName\(presetParam\)/);
  assert.match(routeSrc, /status:\s*400/);
  assert.ok(Object.keys(PRINT_SHEET_PRESETS).includes("avery-5160"));
});
