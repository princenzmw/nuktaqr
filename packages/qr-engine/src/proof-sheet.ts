import QRCode from "qrcode";
import { analyzeQrConfidence } from "./confidence";
import { qrDesignSchema, type QrDesignConfig } from "./types";

function mmToPt(mm: number): number {
  return (mm * 72) / 25.4;
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, "")
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)");
}

/**
 * Generates a single-page A4 (595 x 842 pt) Calibration Proof Sheet rendering
 * the exact QR code at 15mm, 20mm, 30mm, and 50mm side-by-side for physical
 * test-scanning before commercial offset printing.
 */
export function renderCalibrationProofSheetPdf(
  data: string,
  rawDesign: Partial<QrDesignConfig> = {}
): Uint8Array {
  const design = qrDesignSchema.parse(rawDesign);
  const report = analyzeQrConfidence(data, design);
  const qr = QRCode.create(data || "https://q.nzamuwe.com", {
    errorCorrectionLevel: report.effectiveEcl,
  });

  const pageW = 595;
  const pageH = 842;
  const count = qr.modules.size;

  const ops: string[] = [
    "1 1 1 rg",
    `0 0 ${pageW} ${pageH} re f`,
    "0.05 0.09 0.15 rg",
    `BT /F1 16 Tf 42 ${pageH - 52} Td (NuktaQR Print Calibration Proof Sheet) Tj ET`,
    `BT /F1 10 Tf 42 ${pageH - 72} Td (${escapePdfText(
      `QR Version ${report.version} (${count}x${count}) | ECC ${report.effectiveEcl} (${report.eccCapacityPct}%) | Contrast ${report.contrastRatio}:1 | Min Safe Size ${report.minSafePrintMm}mm`
    )}) Tj ET`,
    `BT /F1 9 Tf 42 ${pageH - 88} Td (Print at 100% scale - Do not fit to page. Scan each size below with your phone before offset printing.) Tj ET`,
  ];

  const sizesMm = [15, 20, 30, 50];
  let cursorX = 42;
  const baselineTopY = pageH - 130;

  for (const mm of sizesMm) {
    const boxPt = mmToPt(mm);
    const modPt = boxPt / count;

    // Subtle cut border
    ops.push("0.82 0.85 0.89 RG 0.5 w");
    ops.push(`${(cursorX - 4).toFixed(2)} ${(baselineTopY - boxPt - 4).toFixed(2)} ${(boxPt + 8).toFixed(2)} ${(boxPt + 8).toFixed(2)} re S`);

    ops.push("0.05 0.09 0.15 rg");
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (!qr.modules.get(r, c)) continue;
        const x = cursorX + c * modPt;
        const y = baselineTopY - (r + 1) * modPt;
        ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${modPt.toFixed(2)} ${modPt.toFixed(2)} re f`);
      }
    }

    const label = `${mm}mm x ${mm}mm`;
    ops.push(`BT /F1 9 Tf ${cursorX.toFixed(2)} ${(baselineTopY - boxPt - 18).toFixed(2)} Td (${label}) Tj ET`);
    cursorX += boxPt + 36;
  }

  const stream = ops.join("\n");
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream\nendobj\n`,
  ];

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
