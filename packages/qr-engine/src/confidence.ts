import QRCode from "qrcode";
import { qrDesignSchema, type QrDesignConfig } from "./types";

export interface QrConfidenceReport {
  version: number;
  moduleCount: number;
  effectiveEcl: "L" | "M" | "Q" | "H";
  eccCapacityPct: number;
  logoOcclusionPct: number;
  eccMarginRemainingPct: number;
  quietZoneModules: number;
  quietZoneSafe: boolean;
  contrastRatio: number;
  contrastSafe: boolean;
  minSafePrintMm: number;
  grade: "safe" | "caution" | "risky";
  warnings: string[];
}

const ECC_CAPACITY: Record<"L" | "M" | "Q" | "H", number> = {
  L: 7,
  M: 15,
  Q: 25,
  H: 30,
};

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return [Number.isFinite(r) ? r : 0, Number.isFinite(g) ? g : 0, Number.isFinite(b) ? b : 0];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function analyzeQrConfidence(
  data: string,
  rawDesign: Partial<QrDesignConfig> = {}
): QrConfidenceReport {
  const design = qrDesignSchema.parse(rawDesign);
  const effectiveEcl: "L" | "M" | "Q" | "H" =
    design.logoUrl || design.outerShape !== "none" ? "H" : design.errorCorrectionLevel;

  const qr = QRCode.create(data || "https://q.nzamuwe.com", {
    errorCorrectionLevel: effectiveEcl,
  });

  const moduleCount = qr.modules.size;
  const version = Math.max(1, Math.round((moduleCount - 17) / 4));
  const eccCapacityPct = ECC_CAPACITY[effectiveEcl];

  // Exact logo occlusion percentage against total QR area
  let logoOcclusionPct = 0;
  if (design.logoUrl) {
    const start = Math.floor(moduleCount * (0.5 - design.logoScale / 2));
    const end = Math.ceil(moduleCount * (0.5 + design.logoScale / 2));
    const coveredModules = Math.max(0, end - start) * Math.max(0, end - start);
    logoOcclusionPct = Number(((coveredModules / (moduleCount * moduleCount)) * 100).toFixed(1));
  }

  const eccMarginRemainingPct = Number((eccCapacityPct - logoOcclusionPct).toFixed(1));
  const quietZoneModules = design.margin;
  const quietZoneSafe = quietZoneModules >= 4;

  // Check worst-case contrast across foreground and optional gradient end
  const primaryContrast = computeContrastRatio(design.foregroundColor, design.backgroundColor);
  const gradientContrast = design.foregroundGradientEnd
    ? computeContrastRatio(design.foregroundGradientEnd, design.backgroundColor)
    : primaryContrast;
  const contrastRatio = Math.min(primaryContrast, gradientContrast);
  const contrastSafe = contrastRatio >= 4.5;

  // ISO/print guideline: >= 0.45mm per module at 300 DPI, minimum 15mm total
  const minSafePrintMm = Math.max(15, Math.ceil((moduleCount + quietZoneModules * 2) * 0.45));

  const warnings: string[] = [];
  if (!contrastSafe) {
    warnings.push(
      `Low contrast (${contrastRatio}:1). Increase foreground/background contrast to at least 4.5:1.`
    );
  }
  if (!quietZoneSafe) {
    warnings.push(
      `Quiet zone is ${quietZoneModules} modules. ISO standard recommends at least 4 modules.`
    );
  }
  if (design.logoUrl && eccMarginRemainingPct < 10) {
    warnings.push(
      `Logo occludes ${logoOcclusionPct}% of the matrix, leaving only ${eccMarginRemainingPct}% error-correction margin.`
    );
  }
  if (relativeLuminance(design.foregroundColor) > relativeLuminance(design.backgroundColor)) {
    warnings.push("Inverted colors (light modules on dark background) fail on some older scanners.");
  }

  let grade: "safe" | "caution" | "risky" = "safe";
  if (contrastRatio < 3 || eccMarginRemainingPct < 5 || quietZoneModules < 2) {
    grade = "risky";
  } else if (warnings.length > 0) {
    grade = "caution";
  }

  return {
    version,
    moduleCount,
    effectiveEcl,
    eccCapacityPct,
    logoOcclusionPct,
    eccMarginRemainingPct,
    quietZoneModules,
    quietZoneSafe,
    contrastRatio,
    contrastSafe,
    minSafePrintMm,
    grade,
    warnings,
  };
}
