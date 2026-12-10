import QRCode from "qrcode";

export interface PrintSheetItem {
  label: string;
  data: string;
}

export interface PrintSheetOptions {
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
 * Generates a multi-page A4 (595x842 pt) vector PDF print sheet containing
 * a grid of scannable QR codes with labels underneath each code.
 */
export function renderBulkPrintSheetPdf(
  items: PrintSheetItem[],
  options: PrintSheetOptions = {}
): Uint8Array {
  const cols = Math.max(1, Math.min(5, options.columns ?? 3));
  const rows = Math.max(1, Math.min(6, options.rows ?? 4));
  const perPage = cols * rows;
  const pageW = 595;
  const pageH = 842;
  const margin = 36;
  const cellW = (pageW - margin * 2) / cols;
  const cellH = (pageH - margin * 2) / rows;

  const list = items.length > 0 ? items : [{ label: "Empty", data: "https://q.nzamuwe.com" }];
  const pageCount = Math.ceil(list.length / perPage);

  const pageStreams: string[] = [];
  for (let p = 0; p < pageCount; p++) {
    const slice = list.slice(p * perPage, (p + 1) * perPage);
    const ops: string[] = ["1 1 1 rg", `0 0 ${pageW} ${pageH} re f`];

    slice.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cellX = margin + col * cellW;
      const cellY = pageH - margin - (row + 1) * cellH;

      // Subtle cut border
      ops.push("0.85 0.85 0.88 RG 0.5 w");
      ops.push(`${(cellX + 4).toFixed(2)} ${(cellY + 4).toFixed(2)} ${(cellW - 8).toFixed(2)} ${(cellH - 8).toFixed(2)} re S`);

      const qr = QRCode.create(item.data || "https://q.nzamuwe.com", {
        errorCorrectionLevel: "M",
      });
      const count = qr.modules.size;
      const qrSize = Math.min(cellW - 28, cellH - 42);
      const mod = qrSize / count;
      const qrX = cellX + (cellW - qrSize) / 2;
      const qrTopY = cellY + cellH - 16;

      ops.push("0.07 0.09 0.15 rg");
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (!qr.modules.get(r, c)) continue;
          const x = qrX + c * mod;
          const y = qrTopY - (r + 1) * mod;
          ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${mod.toFixed(2)} ${mod.toFixed(2)} re f`);
        }
      }

      // Label below QR
      const label = escapePdfText(item.label);
      const textX = cellX + 12;
      const textY = cellY + 14;
      ops.push(`BT /F1 9 Tf ${textX.toFixed(2)} ${textY.toFixed(2)} Td (${label}) Tj ET`);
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
