import QRCode from "qrcode";
import { qrDesignSchema, type QrDesignConfig } from "./types";

export interface PdfPrepressOptions {
  colorSpace?: "rgb" | "cmyk";
  bleedMm?: number;
  cropMarks?: boolean;
}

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

/**
 * Traces a boolean matrix of active QR modules into a single SVG 1.1 unioned <path>
 * by extracting boundary edges and stitching closed contour loops.
 * Eliminates hairline seams between adjacent square modules in Illustrator/Figma/Affinity.
 */
export function buildUnionedSquarePath(
  isDark: (r: number, c: number) => boolean,
  count: number,
  originX: number,
  originY: number,
  moduleSize: number
): string {
  const edges = new Map<string, Array<[number, number]>>();
  const addEdge = (x1: number, y1: number, x2: number, y2: number) => {
    const key = `${x1},${y1}`;
    const list = edges.get(key);
    if (list) list.push([x2, y2]);
    else edges.set(key, [[x2, y2]]);
  };

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!isDark(r, c)) continue;
      // Top edge (left -> right)
      if (r === 0 || !isDark(r - 1, c)) addEdge(c, r, c + 1, r);
      // Right edge (top -> bottom)
      if (c === count - 1 || !isDark(r, c + 1)) addEdge(c + 1, r, c + 1, r + 1);
      // Bottom edge (right -> left)
      if (r === count - 1 || !isDark(r + 1, c)) addEdge(c + 1, r + 1, c, r + 1);
      // Left edge (bottom -> top)
      if (c === 0 || !isDark(r, c - 1)) addEdge(c, r + 1, c, r);
    }
  }

  const commands: string[] = [];
  for (const [startKey, startList] of edges.entries()) {
    while (startList.length > 0) {
      const [sx, sy] = startKey.split(",").map(Number) as [number, number];
      let next = startList.pop()!;
      const pts: Array<[number, number]> = [[sx, sy], next];

      while (next[0] !== sx || next[1] !== sy) {
        const curKey = `${next[0]},${next[1]}`;
        const candidates = edges.get(curKey);
        if (!candidates || candidates.length === 0) break;
        next = candidates.pop()!;
        pts.push(next);
      }

      // Simplify collinear points along straight runs
      const simplified: Array<[number, number]> = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const prev = simplified[simplified.length - 1];
        const curr = pts[i]!;
        const nxt = pts[i + 1]!;
        if (prev && ((prev[0] === curr[0] && curr[0] === nxt[0]) || (prev[1] === curr[1] && curr[1] === nxt[1]))) {
          continue;
        }
        simplified.push(curr);
      }

      if (simplified.length >= 3) {
        const [p0x, p0y] = simplified[0]!;
        let sub = `M${originX + p0x * moduleSize} ${originY + p0y * moduleSize}`;
        for (let i = 1; i < simplified.length; i++) {
          const [px, py] = simplified[i]!;
          const [lx, ly] = simplified[i - 1]!;
          if (px === lx) sub += `V${originY + py * moduleSize}`;
          else if (py === ly) sub += `H${originX + px * moduleSize}`;
          else sub += `L${originX + px * moduleSize} ${originY + py * moduleSize}`;
        }
        sub += "Z";
        commands.push(sub);
      }
    }
  }

  return commands.join(" ");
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

  if (design.eyeFrameShape === "diamond") {
    const cx = x + outer / 2;
    const cy = y + outer / 2;
    const r = outer / 2 - moduleSize / 2;
    const ir = innerSize / 2;
    return `
      <polygon points="${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}" fill="none" stroke="${fill}" stroke-width="${moduleSize}" />
      <polygon points="${cx},${cy - ir} ${cx + ir},${cy} ${cx},${cy + ir} ${cx - ir},${cy}" fill="${fill}" />
    `;
  }

  const frameRx =
    design.eyeFrameShape === "circle"
      ? outer / 2
      : design.eyeFrameShape === "rounded"
        ? moduleSize * 1.4
        : design.eyeFrameShape === "leaf"
          ? moduleSize * 2.4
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

function renderOuterShapeBackdrop(
  shape: QrDesignConfig["outerShape"],
  w: number,
  h: number,
  color: string,
  bg: string
): string {
  if (shape === "none") {
    return `<rect width="${w}" height="${h}" rx="20" fill="${bg}" />`;
  }

  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * 0.49;

  if (shape === "circle") {
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${bg}" stroke="${color}" stroke-width="10" />`;
  }
  if (shape === "hexagon") {
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
    return `<polygon points="${pts}" fill="${bg}" stroke="${color}" stroke-width="10" />`;
  }
  if (shape === "heart") {
    return `
      <path d="M ${cx} ${h * 0.94} C ${w * 0.04} ${h * 0.64}, ${w * 0.02} ${h * 0.14}, ${cx} ${h * 0.28} C ${w * 0.98} ${h * 0.14}, ${w * 0.96} ${h * 0.64}, ${cx} ${h * 0.94} Z" fill="${bg}" stroke="${color}" stroke-width="10" />
    `;
  }
  if (shape === "shield") {
    return `
      <path d="M ${cx} ${h * 0.03} L ${w * 0.95} ${h * 0.16} L ${w * 0.9} ${h * 0.66} Q ${cx} ${h * 0.98} ${cx} ${h * 0.98} Q ${cx} ${h * 0.98} ${w * 0.1} ${h * 0.66} L ${w * 0.05} ${h * 0.16} Z" fill="${bg}" stroke="${color}" stroke-width="10" />
    `;
  }
  if (shape === "star") {
    const pts = Array.from({ length: 10 }, (_, i) => {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.78;
      return `${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
    return `<polygon points="${pts}" fill="${bg}" stroke="${color}" stroke-width="8" />`;
  }

  const label = shape.toUpperCase();
  return `
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="34" fill="${bg}" stroke="${color}" stroke-width="10" stroke-dasharray="${shape === "gift" || shape === "party" ? "18 8" : "none"}" />
    <rect x="${cx - 64}" y="0" width="128" height="26" rx="13" fill="${color}" />
    <text x="${cx}" y="17" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" letter-spacing="1.5" fill="${bg}">${escapeXml(label)}</text>
  `;
}

/**
 * Generates an Adobe Illustrator-compatible SVG 1.1 QR code.
 * Uses boolean-unioned single-<path> geometry for square body shapes to eliminate hairline seams.
 */
export function renderQrSvg(data: string, rawDesign: Partial<QrDesignConfig> = {}): string {
  const design = qrDesignSchema.parse(rawDesign);
  const ecl = design.logoUrl || design.outerShape !== "none" ? "H" : design.errorCorrectionLevel;
  const qr = QRCode.create(data || "https://q.nzamuwe.com", {
    errorCorrectionLevel: ecl,
  });

  const count = qr.modules.size;
  const moduleSize = 10;
  const extraPad = design.outerShape !== "none" ? 30 : 0;
  const quietZone = design.margin * moduleSize + extraPad;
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

  const isBodyModuleDark = (r: number, c: number): boolean => {
    if (!qr.modules.get(r, c)) return false;
    if (isFinderZone(r, c, count)) return false;
    if (
      design.logoUrl &&
      r >= centerStart &&
      r < centerEnd &&
      c >= centerStart &&
      c < centerEnd
    ) {
      return false;
    }
    return true;
  };

  let bodyMarkup = "";
  if (design.bodyShape === "square") {
    const unionPath = buildUnionedSquarePath(
      isBodyModuleDark,
      count,
      quietZone,
      qrOffsetY + quietZone,
      moduleSize
    );
    bodyMarkup = unionPath
      ? `<path d="${unionPath}" fill="${fillRef}" fill-rule="evenodd" />`
      : "";
  } else {
    const bodyParts: string[] = [];
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (!isBodyModuleDark(r, c)) continue;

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
        } else if (design.bodyShape === "star") {
          const cx = x + moduleSize / 2;
          const cy = y + moduleSize / 2;
          const r1 = moduleSize * 0.5;
          const r2 = moduleSize * 0.24;
          const pts = Array.from({ length: 8 }, (_, i) => {
            const a = (Math.PI / 4) * i;
            const rad = i % 2 === 0 ? r1 : r2;
            return `${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`;
          }).join(" ");
          bodyParts.push(`<polygon points="${pts}" fill="${fillRef}" />`);
        } else if (design.bodyShape === "vertical-bars") {
          bodyParts.push(
            `<rect x="${x + 1.5}" y="${y}" width="${moduleSize - 3}" height="${moduleSize + 0.5}" rx="3" fill="${fillRef}" />`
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
    bodyMarkup = bodyParts.join("\n      ");
  }

  const eyes = [
    renderEye(quietZone, qrOffsetY + quietZone, moduleSize, design, eyeFill),
    renderEye(
      quietZone + (count - 7) * moduleSize,
      qrOffsetY + quietZone,
      moduleSize,
      design,
      eyeFill
    ),
    renderEye(
      quietZone,
      qrOffsetY + quietZone + (count - 7) * moduleSize,
      moduleSize,
      design,
      eyeFill
    ),
  ].join("\n");

  const logoSize = qrSpan * design.logoScale;
  const logoX = (totalWidth - logoSize) / 2;
  const logoY = qrOffsetY + (qrBoxSize - logoSize) / 2;
  const safeLogoUrl = design.logoUrl ? escapeXml(design.logoUrl) : "";
  const logoMarkup = design.logoUrl
    ? `<rect x="${logoX - 6}" y="${logoY - 6}" width="${logoSize + 12}" height="${logoSize + 12}" rx="12" fill="${design.backgroundColor}" />
       <image xlink:href="${safeLogoUrl}" href="${safeLogoUrl}" x="${logoX}" y="${logoY}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid meet" />`
    : "";

  const frameY = design.frameStyle === "scan-me-top" ? 14 : qrBoxSize + 10;
  let frameMarkup = "";
  if (design.frameStyle !== "none") {
    const rx =
      design.frameStyle === "pill" || design.frameStyle === "bubble"
        ? 36
        : design.frameStyle === "ribbon"
          ? 6
          : 16;
    const shadow =
      design.frameStyle === "3d-card"
        ? `<rect x="26" y="${frameY + 6}" width="${totalWidth - 40}" height="72" rx="${rx}" fill="#00000033" />`
        : "";
    frameMarkup = `
      ${shadow}
      <rect x="20" y="${frameY}" width="${totalWidth - 40}" height="72" rx="${rx}" fill="${design.frameColor}" />
      <text x="${totalWidth / 2}" y="${frameY + 46}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="28" font-weight="700" letter-spacing="2" fill="${design.frameTextColor}">${escapeXml(design.frameText)}</text>
    `;
  }

  const defs = `
    <defs>
      ${
        design.foregroundGradientEnd
          ? `<linearGradient id="nuktaqr-grad" x1="0%" y1="0%" x2="100%" y2="100%">
               <stop offset="0%" stop-color="${design.foregroundColor}" />
               <stop offset="100%" stop-color="${design.foregroundGradientEnd}" />
             </linearGradient>`
          : ""
      }
      ${
        design.frameStyle === "3d-card"
          ? `<filter id="nuktaqr-3d" x="-10%" y="-10%" width="125%" height="125%">
               <feDropShadow dx="8" dy="10" stdDeviation="6" flood-opacity="0.22" />
             </filter>`
          : ""
      }
    </defs>
  `;

  const coreGroup = `
    <g ${design.frameStyle === "3d-card" ? 'filter="url(#nuktaqr-3d)"' : ""}>
      ${renderOuterShapeBackdrop(design.outerShape, totalWidth, totalHeight, design.frameColor, design.backgroundColor)}
      ${bodyMarkup}
      ${eyes}
      ${logoMarkup}
      ${frameMarkup}
    </g>
  `;

  if (design.backgroundImageUrl) {
    const canvasW = 1000;
    const canvasH = 1000;
    const overlayW = canvasW * design.qrOverlayScale;
    const overlayH = (overlayW * totalHeight) / totalWidth;
    const ox = (canvasW * design.qrOverlayX) / 100 - overlayW / 2;
    const oy = (canvasH * design.qrOverlayY) / 100 - overlayH / 2;
    const scaleX = overlayW / totalWidth;
    const scaleY = overlayH / totalHeight;
    const safeBg = escapeXml(design.backgroundImageUrl);

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" width="${design.size}" height="${design.size}" viewBox="0 0 ${canvasW} ${canvasH}" role="img" aria-label="NuktaQR Brochure Code">
  ${defs}
  <image xlink:href="${safeBg}" href="${safeBg}" x="0" y="0" width="${canvasW}" height="${canvasH}" preserveAspectRatio="xMidYMid slice" />
  <g transform="translate(${ox.toFixed(1)} ${oy.toFixed(1)}) scale(${scaleX.toFixed(4)} ${scaleY.toFixed(4)})" opacity="${design.qrOverlayOpacity}">
    ${coreGroup}
  </g>
</svg>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" width="${design.size}" height="${Math.round((design.size * totalHeight) / totalWidth)}" viewBox="0 0 ${totalWidth} ${totalHeight}" role="img" aria-label="NuktaQR Code">
  ${defs}
  ${coreGroup}
</svg>`;
}

/**
 * Generates an EPS vector file for commercial print shops.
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

function hexToRgbUnit(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").padEnd(6, "0").slice(0, 6);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [Number.isFinite(r) ? r : 0, Number.isFinite(g) ? g : 0, Number.isFinite(b) ? b : 0];
}

function rgbToCmyk(r: number, g: number, b: number): [number, number, number, number] {
  const k = 1 - Math.max(r, g, b);
  if (k >= 0.999) return [0, 0, 0, 1];
  const c = (1 - r - k) / (1 - k);
  const m = (1 - g - k) / (1 - k);
  const y = (1 - b - k) / (1 - k);
  return [c, m, y, k];
}

/**
 * Pure-TypeScript vector PDF 1.4 generator supporting RGB or DeviceCMYK color space,
 * optional 3mm print bleed, and vector crop marks.
 */
export function renderQrPdf(
  data: string,
  rawDesign: Partial<QrDesignConfig> = {},
  prepress: PdfPrepressOptions = {}
): Uint8Array {
  const design = qrDesignSchema.parse(rawDesign);
  const qr = QRCode.create(data || "https://q.nzamuwe.com", {
    errorCorrectionLevel: design.errorCorrectionLevel,
  });

  const colorSpace = prepress.colorSpace ?? "rgb";
  const bleedPt = ((prepress.bleedMm ?? 0) * 72) / 25.4;
  const cropMarks = Boolean(prepress.cropMarks);
  const markPad = cropMarks ? 18 : 0;

  const count = qr.modules.size;
  const trimSize = 400;
  const pageSize = trimSize + (bleedPt + markPad) * 2;
  const trimOrigin = bleedPt + markPad;
  const marginPt = 36;
  const modulePt = (trimSize - marginPt * 2) / count;

  const [fr, fg, fb] = hexToRgbUnit(design.foregroundColor);
  const [br, bg, bb] = hexToRgbUnit(design.backgroundColor);

  const fillColorOp = (r: number, g: number, b: number) => {
    if (colorSpace === "cmyk") {
      const [c, m, y, k] = rgbToCmyk(r, g, b);
      return `${c.toFixed(3)} ${m.toFixed(3)} ${y.toFixed(3)} ${k.toFixed(3)} k`;
    }
    return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`;
  };

  const ops: string[] = [
    fillColorOp(br, bg, bb),
    `${markPad.toFixed(2)} ${markPad.toFixed(2)} ${(trimSize + bleedPt * 2).toFixed(2)} ${(trimSize + bleedPt * 2).toFixed(2)} re f`,
    fillColorOp(fr, fg, fb),
  ];

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!qr.modules.get(r, c)) continue;
      const x = trimOrigin + marginPt + c * modulePt;
      const y = trimOrigin + trimSize - marginPt - (r + 1) * modulePt;
      ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${modulePt.toFixed(2)} ${modulePt.toFixed(2)} re f`);
    }
  }

  if (cropMarks) {
    const strokeOp = colorSpace === "cmyk" ? "0 0 0 1 K 0.5 w" : "0 0 0 RG 0.5 w";
    ops.push(strokeOp);
    const t0 = trimOrigin;
    const t1 = trimOrigin + trimSize;
    const len = 10;
    const gap = 4;
    // 4-corner crop marks
    const lines: Array<[number, number, number, number]> = [
      [t0 - gap - len, t0, t0 - gap, t0],
      [t0, t0 - gap - len, t0, t0 - gap],
      [t1 + gap, t0, t1 + gap + len, t0],
      [t1, t0 - gap - len, t1, t0 - gap],
      [t0 - gap - len, t1, t0 - gap, t1],
      [t0, t1 + gap, t0, t1 + gap + len],
      [t1 + gap, t1, t1 + gap + len, t1],
      [t1, t1 + gap, t1, t1 + gap + len],
    ];
    for (const [x1, y1, x2, y2] of lines) {
      ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
    }
  }

  const stream = ops.join("\n");
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageSize.toFixed(2)} ${pageSize.toFixed(2)}] /TrimBox [${trimOrigin.toFixed(2)} ${trimOrigin.toFixed(2)} ${(trimOrigin + trimSize).toFixed(2)} ${(trimOrigin + trimSize).toFixed(2)}] /Contents 4 0 R >>\nendobj\n`,
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream\nendobj\n`,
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
