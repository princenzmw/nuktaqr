import QRCode from "qrcode";

export interface PrintSheetItem {
  label: string;
  data: string;
}

export type PrintSheetPresetName =
  | "a4"
  | "letter"
  | "avery-5160"
  | "avery-5163"
  | "avery-l7160";

export interface PrintSheetPreset {
  name: PrintSheetPresetName;
  label: string;
  pageWidth: number;
  pageHeight: number;
  marginLeft: number;
  marginRight: number;
  marginTop: number;
  marginBottom: number;
  columns: number;
  rows: number;
  gapX: number;
  gapY: number;
}

/**
 * Page and label dimensions in PDF points (1 in = 72 pt, 1 mm = 72 / 25.4 pt).
 * Avery specs match published Avery 5160 (3x10, 2.625x1 in), Avery 5163 (2x5, 4x2 in),
 * and Avery L7160 (A4 3x7, 63.5x38.1 mm) sheets.
 */
export const PRINT_SHEET_PRESETS: Record<PrintSheetPresetName, PrintSheetPreset> = {
  a4: {
    name: "a4",
    label: "A4 (3 x 4 grid)",
    pageWidth: 595,
    pageHeight: 842,
    marginLeft: 36,
    marginRight: 36,
    marginTop: 36,
    marginBottom: 36,
    columns: 3,
    rows: 4,
    gapX: 0,
    gapY: 0,
  },
  letter: {
    name: "letter",
    label: "US Letter (3 x 4 grid)",
    pageWidth: 612,
    pageHeight: 792,
    marginLeft: 36,
    marginRight: 36,
    marginTop: 36,
    marginBottom: 36,
    columns: 3,
    rows: 4,
    gapX: 0,
    gapY: 0,
  },
  "avery-5160": {
    name: "avery-5160",
    label: "Avery 5160 (Letter, 3 x 10)",
    pageWidth: 612,
    pageHeight: 792,
    marginLeft: 13.5,
    marginRight: 13.5,
    marginTop: 36,
    marginBottom: 36,
    columns: 3,
    rows: 10,
    gapX: 9,
    gapY: 0,
  },
  "avery-5163": {
    name: "avery-5163",
    label: "Avery 5163 (Letter, 2 x 5)",
    pageWidth: 612,
    pageHeight: 792,
    marginLeft: 11.25,
    marginRight: 11.25,
    marginTop: 36,
    marginBottom: 36,
    columns: 2,
    rows: 5,
    gapX: 13.5,
    gapY: 0,
  },
  "avery-l7160": {
    name: "avery-l7160",
    label: "Avery L7160 (A4, 3 x 7)",
    pageWidth: 595.28,
    pageHeight: 841.89,
    marginLeft: 20.41,
    marginRight: 20.41,
    marginTop: 42.94,
    marginBottom: 42.94,
    columns: 3,
    rows: 7,
    gapX: 7.09,
    gapY: 0,
  },
};

export function isPrintSheetPresetName(value: string): value is PrintSheetPresetName {
  return Object.hasOwn(PRINT_SHEET_PRESETS, value);
}

export function getPrintSheetPreset(name?: string): PrintSheetPreset | null {
  if (!name) return PRINT_SHEET_PRESETS.a4;
  return isPrintSheetPresetName(name) ? PRINT_SHEET_PRESETS[name] : null;
}

export interface PrintSheetOptions {
  preset?: PrintSheetPresetName;
  columns?: number;
  rows?: number;
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, "")
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)")
    .slice(0, 28);
}

/**
 * Generates a multi-page vector PDF print sheet containing a grid of scannable QR codes
 * with labels. Defaults to the A4 (595x842 pt) 3 x 4 sheet layout when no preset is passed.
 */
export function renderBulkPrintSheetPdf(
  items: PrintSheetItem[],
  options: PrintSheetOptions = {}
): Uint8Array {
  const preset = options.preset ? getPrintSheetPreset(options.preset) : PRINT_SHEET_PRESETS.a4;
  if (!preset) {
    throw new Error(`Unknown print-sheet preset: ${options.preset}`);
  }

  const cols = options.preset
    ? preset.columns
    : Math.max(1, Math.min(5, options.columns ?? preset.columns));
  const rows = options.preset
    ? preset.rows
    : Math.max(1, Math.min(6, options.rows ?? preset.rows));
  const perPage = cols * rows;
  const pageW = preset.pageWidth;
  const pageH = preset.pageHeight;
  const cellW =
    (pageW - preset.marginLeft - preset.marginRight - preset.gapX * (cols - 1)) / cols;
  const cellH =
    (pageH - preset.marginTop - preset.marginBottom - preset.gapY * (rows - 1)) / rows;
  const horizontalLabel = cellH < 96 && cellW > cellH * 1.6;

  const list = items.length > 0 ? items : [{ label: "Empty", data: "https://q.nzamuwe.com" }];
  const pageCount = Math.ceil(list.length / perPage);

  const pageStreams: string[] = [];
  for (let p = 0; p < pageCount; p++) {
    const slice = list.slice(p * perPage, (p + 1) * perPage);
    const ops: string[] = ["1 1 1 rg", `0 0 ${pageW} ${pageH} re f`];

    slice.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cellX = preset.marginLeft + col * (cellW + preset.gapX);
      const cellY = pageH - preset.marginTop - (row + 1) * cellH - row * preset.gapY;

      // Subtle cut border
      const inset = options.preset && options.preset.startsWith("avery-") ? 1 : 4;
      ops.push("0.85 0.85 0.88 RG 0.5 w");
      ops.push(
        `${(cellX + inset).toFixed(2)} ${(cellY + inset).toFixed(2)} ${(cellW - inset * 2).toFixed(2)} ${(cellH - inset * 2).toFixed(2)} re S`
      );

      const qr = QRCode.create(item.data || "https://q.nzamuwe.com", {
        errorCorrectionLevel: "M",
      });
      const count = qr.modules.size;
      const qrSize = horizontalLabel
        ? Math.max(18, Math.min(cellH - 12, cellW * 0.42))
        : Math.max(18, Math.min(cellW - 28, cellH - 42));
      const mod = qrSize / count;
      const qrX = horizontalLabel ? cellX + 8 : cellX + (cellW - qrSize) / 2;
      const qrTopY = horizontalLabel
        ? cellY + cellH - (cellH - qrSize) / 2
        : cellY + cellH - 16;

      ops.push("0.07 0.09 0.15 rg");
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (!qr.modules.get(r, c)) continue;
          const x = qrX + c * mod;
          const y = qrTopY - (r + 1) * mod;
          ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${mod.toFixed(2)} ${mod.toFixed(2)} re f`);
        }
      }

      const label = escapePdfText(item.label);
      if (horizontalLabel) {
        const textX = qrX + qrSize + 8;
        const textY = cellY + cellH / 2 - 3;
        ops.push(`BT /F1 7 Tf ${textX.toFixed(2)} ${textY.toFixed(2)} Td (${label}) Tj ET`);
      } else {
        const textX = cellX + 12;
        const textY = cellY + 14;
        ops.push(`BT /F1 9 Tf ${textX.toFixed(2)} ${textY.toFixed(2)} Td (${label}) Tj ET`);
      }
    });

    pageStreams.push(ops.join("\n"));
  }

  // Assemble valid PDF 1.4 with Type1 Helvetica font (/F1)
  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: Font
  const pageObjIds: number[] = [];
  let nextObjId = 4;
  const pageObjs: string[] = [];

  for (const stream of pageStreams) {
    const pageId = nextObjId++;
    const contentId = nextObjId++;
    pageObjIds.push(pageId);
    pageObjs.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    pageObjs.push(
      `${contentId} 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }

  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjIds.length} >>\nendobj\n`
  );
  objects.push(
    "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
  );
  objects.push(...pageObjs);

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}
