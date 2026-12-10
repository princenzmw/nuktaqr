import QRCode from "qrcode";
import { qrDesignSchema, type QrDesignConfig } from "./types";

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function isFinderZone(row: number, col: number, count: number): boolean {
  const topLeft = row < 7 && col < 7;
  const topRight = row < 7 && col >= count - 7;
  const bottomLeft = row >= count - 7 && col < 7;
  return topLeft || topRight || bottomLeft;
}

function renderEye(
  x: number,
  y: number,
  moduleSize: number,
  design: QrDesignConfig,
  fill: string
): string {
  const outer = 7 * moduleSize;
  const innerOffset = 2 * moduleSize;
  const innerSize = 3 * moduleSize;

  const frameRx =
    design.eyeFrameShape === "circle"
      ? outer / 2
      : design.eyeFrameShape === "rounded"
        ? moduleSize * 1.4
        : design.eyeFrameShape === "leaf"
          ? moduleSize * 2.2
          : 0;

  const ballRx =
    design.eyeBallShape === "circle"
      ? innerSize / 2
      : design.eyeBallShape === "rounded"
        ? moduleSize * 0.7
        : 0;

  return `
    <rect x="${x + moduleSize / 2}" y="${y + moduleSize / 2}" width="${outer - moduleSize}" height="${outer - moduleSize}" rx="${frameRx}" fill="none" stroke="${fill}" stroke-width="${moduleSize}" />
    <rect x="${x + innerOffset}" y="${y + innerOffset}" width="${innerSize}" height="${innerSize}" rx="${ballRx}" fill="${fill}" />
  `;
}

/**
 * Generates a print-ready, styled vector SVG QR code supporting custom module shapes,
 * eye styles, gradients, CTA frames/stickers, and centered logo embeds.
 */
export function renderQrSvg(data: string, rawDesign: Partial<QrDesignConfig> = {}): string {
  const design = qrDesignSchema.parse(rawDesign);
  const ecl = design.logoUrl ? "H" : design.errorCorrectionLevel;
  const qr = QRCode.create(data || "https://q.nzamuwe.com", {
    errorCorrectionLevel: ecl,
  });

  const count = qr.modules.size;
  const moduleSize = 10;
  const quietZone = design.margin * moduleSize;
  const qrSpan = count * moduleSize;
  const qrBoxSize = qrSpan + quietZone * 2;
  const frameExtraHeight = design.frameStyle !== "none" ? 96 : 0;
  const totalWidth = qrBoxSize;
  const totalHeight = qrBoxSize + frameExtraHeight;
  const qrOffsetY = design.frameStyle === "scan-me-top" ? frameExtraHeight : 0;

  const fillRef = design.foregroundGradientEnd
    ? "url(#nuktaqr-grad)"
    : design.foregroundColor;
  const eyeFill = design.eyeColor ?? fillRef;

  const centerStart = Math.floor(count * (0.5 - design.logoScale / 2));
  const centerEnd = Math.ceil(count * (0.5 + design.logoScale / 2));

  const bodyParts: string[] = [];
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!qr.modules.get(r, c)) continue;
      if (isFinderZone(r, c, count)) continue;
      if (design.logoUrl && r >= centerStart && r < centerEnd && c >= centerStart && c < centerEnd) {
        continue;
      }

      const x = quietZone + c * moduleSize;
      const y = qrOffsetY + quietZone + r * moduleSize;

      if (design.bodyShape === "dots") {
        bodyParts.push(
          `<circle cx="${x + moduleSize / 2}" cy="${y + moduleSize / 2}" r="${moduleSize * 0.44}" fill="${fillRef}" />`
        );
      } else if (design.bodyShape === "diamond") {
        const cx = x + moduleSize / 2;
        const cy = y + moduleSize / 2;
        const h = moduleSize * 0.48;
        bodyParts.push(
          `<polygon points="${cx},${cy - h} ${cx + h},${cy} ${cx},${cy + h} ${cx - h},${cy}" fill="${fillRef}" />`
        );
      } else {
        const rx =
          design.bodyShape === "extra-rounded"
            ? moduleSize * 0.42
            : design.bodyShape === "rounded" || design.bodyShape === "classy"
              ? moduleSize * 0.28
              : 0;
        bodyParts.push(
          `<rect x="${x}" y="${y}" width="${moduleSize}" height="${moduleSize}" rx="${rx}" fill="${fillRef}" />`
        );
      }
    }
  }

  const eyes = [
    renderEye(quietZone, qrOffsetY + quietZone, moduleSize, design, eyeFill),
    renderEye(quietZone + (count - 7) * moduleSize, qrOffsetY + quietZone, moduleSize, design, eyeFill),
    renderEye(quietZone, qrOffsetY + quietZone + (count - 7) * moduleSize, moduleSize, design, eyeFill),
  ].join("\n");

  const logoSize = qrSpan * design.logoScale;
  const logoX = (totalWidth - logoSize) / 2;
  const logoY = qrOffsetY + (qrBoxSize - logoSize) / 2;
  const logoMarkup = design.logoUrl
    ? `<rect x="${logoX - 6}" y="${logoY - 6}" width="${logoSize + 12}" height="${logoSize + 12}" rx="12" fill="${design.backgroundColor}" />
       <image href="${escapeXml(design.logoUrl)}" x="${logoX}" y="${logoY}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid meet" />`
    : "";

  const frameY = design.frameStyle === "scan-me-top" ? 14 : qrBoxSize + 10;
  const frameMarkup =
    design.frameStyle !== "none"
      ? `<rect x="20" y="${frameY}" width="${totalWidth - 40}" height="72" rx="${design.frameStyle === "pill" ? 36 : 16}" fill="${design.frameColor}" />
         <text x="${totalWidth / 2}" y="${frameY + 46}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="700" letter-spacing="2" fill="${design.frameTextColor}">${escapeXml(design.frameText)}</text>`
      : "";

  const defs = design.foregroundGradientEnd
    ? `<defs>
         <linearGradient id="nuktaqr-grad" x1="0%" y1="0%" x2="100%" y2="100%">
           <stop offset="0%" stop-color="${design.foregroundColor}" />
           <stop offset="100%" stop-color="${design.foregroundGradientEnd}" />
         </linearGradient>
       </defs>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${design.size}" height="${Math.round((design.size * totalHeight) / totalWidth)}" viewBox="0 0 ${totalWidth} ${totalHeight}" role="img" aria-label="NuktaQR Code">
  ${defs}
  <rect width="${totalWidth}" height="${totalHeight}" rx="${design.outerShape === "circle" ? totalWidth / 2 : 20}" fill="${design.backgroundColor}" />
  ${bodyParts.join("\n  ")}
  ${eyes}
  ${logoMarkup}
  ${frameMarkup}
</svg>`;
}

/**
 * Generates an EPS vector wrapper from a QR matrix for commercial print shops.
 */
export function renderQrEps(data: string, rawDesign: Partial<QrDesignConfig> = {}): string {
  const design = qrDesignSchema.parse(rawDesign);
  const qr = QRCode.create(data || "https://q.nzamuwe.com", {
    errorCorrectionLevel: design.errorCorrectionLevel,
  });
  const count = qr.modules.size;
  const scale = 10;
  const margin = design.margin * scale;
  const box = count * scale + margin * 2;

  const lines = [
    "%!PS-Adobe-3.0 EPSF-3.0",
    `%%BoundingBox: 0 0 ${box} ${box}`,
    "%%Creator: NuktaQR",
    "1 1 1 setrgbcolor",
    `0 0 ${box} ${box} rectfill`,
    "0 0 0 setrgbcolor",
  ];

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!qr.modules.get(r, c)) continue;
      const x = margin + c * scale;
      const y = box - margin - (r + 1) * scale;
      lines.push(`${x} ${y} ${scale} ${scale} rectfill`);
    }
  }
  lines.push("%%EOF");
  return lines.join("\n");
}
