export type PageThemeMode = "light" | "dark";

export const DEFAULT_BRAND_HEX = "#0D6E6E";
export const WCAG_AA_TEXT = 4.5;

export const PALETTE_SURFACES: Record<
  PageThemeMode,
  {
    pageBg: string;
    cardBg: string;
    tileBg: string;
    badgeAlpha: number;
    toward: "#000000" | "#FFFFFF";
  }
> = {
  light: {
    pageBg: "#F7F8FA",
    cardBg: "#FFFFFF",
    tileBg: "#F7F8FA",
    badgeAlpha: 0.12,
    toward: "#000000",
  },
  dark: {
    pageBg: "#0B1220",
    cardBg: "#111B2E",
    tileBg: "#18243A",
    badgeAlpha: 0.18,
    toward: "#FFFFFF",
  },
};

export interface BrandTokens {
  sourceHex: string;
  brandFill: string;
  brandFillHover: string;
  onBrand: "#000000" | "#FFFFFF";
  brandLink: string;
  brandBadgeBg: string;
  brandBadgeText: string;
  cssVars: {
    "--brand-fill": string;
    "--brand-fill-hover": string;
    "--on-brand": "#000000" | "#FFFFFF";
    "--brand-link": string;
    "--brand-badge-bg": string;
    "--brand-badge-text": string;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[r, g, b]
    .map((v) => clampByte(v).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

export function normalizeHexColor(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch?.[1]) {
    const digits = shortMatch[1];
    return `#${digits[0]}${digits[0]}${digits[1]}${digits[1]}${digits[2]}${digits[2]}`.toUpperCase();
  }
  const fullMatch = /^#([0-9a-fA-F]{6})$/.exec(trimmed);
  if (fullMatch?.[1]) {
    return `#${fullMatch[1].toUpperCase()}`;
  }
  return null;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function mixHex(hexA: string, hexB: string, ratioB: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const t = Math.max(0, Math.min(1, ratioB));
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export function compositeOver(fgHex: string, alpha: number, bgHex: string): string {
  return mixHex(bgHex, fgHex, alpha);
}

export function pickOnBrand(fillHex: string): "#000000" | "#FFFFFF" {
  const whiteContrast = contrastRatio("#FFFFFF", fillHex);
  const blackContrast = contrastRatio("#000000", fillHex);
  return whiteContrast >= blackContrast ? "#FFFFFF" : "#000000";
}

function meetsAll(fgHex: string, surfaces: readonly string[], minRatio: number): boolean {
  return surfaces.every((surface) => contrastRatio(fgHex, surface) >= minRatio);
}

export function deriveAccessibleColor(
  rawHex: string,
  surfaces: readonly string[],
  towardHex: "#000000" | "#FFFFFF",
  minRatio = WCAG_AA_TEXT
): string {
  if (meetsAll(rawHex, surfaces, minRatio)) return rawHex;

  let lo = 0;
  let hi = 1;
  let best: string = towardHex;
  for (let step = 0; step < 18; step += 1) {
    const mid = (lo + hi) / 2;
    const candidate = mixHex(rawHex, towardHex, mid);
    if (meetsAll(candidate, surfaces, minRatio)) {
      best = candidate;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return best;
}

export function deriveBrandHover(fillHex: string, onBrand: "#000000" | "#FFFFFF"): string {
  const darkened = mixHex(fillHex, "#000000", 0.12);
  if (contrastRatio(onBrand, darkened) >= WCAG_AA_TEXT) {
    return darkened;
  }
  const lightened = mixHex(fillHex, "#FFFFFF", 0.14);
  if (contrastRatio(onBrand, lightened) >= WCAG_AA_TEXT) {
    return lightened;
  }
  return deriveAccessibleColor(lightened, [onBrand], onBrand === "#FFFFFF" ? "#000000" : "#FFFFFF");
}

export function deriveBrandTokens(rawInput: unknown, theme: PageThemeMode): BrandTokens {
  const sourceHex = normalizeHexColor(rawInput) ?? DEFAULT_BRAND_HEX;
  const spec = PALETTE_SURFACES[theme];
  const baseSurfaces = [spec.pageBg, spec.cardBg, spec.tileBg];
  const brandFill = sourceHex;
  const onBrand = pickOnBrand(brandFill);
  const brandFillHover = deriveBrandHover(brandFill, onBrand);
  const brandLink = deriveAccessibleColor(sourceHex, baseSurfaces, spec.toward, WCAG_AA_TEXT);

  const [r, g, b] = hexToRgb(sourceHex);
  const brandBadgeBg = `rgba(${r}, ${g}, ${b}, ${spec.badgeAlpha})`;
  const badgeSurfaces = baseSurfaces.map((surface) =>
    compositeOver(sourceHex, spec.badgeAlpha, surface)
  );
  const brandBadgeText = deriveAccessibleColor(
    sourceHex,
    badgeSurfaces,
    spec.toward,
    WCAG_AA_TEXT
  );

  return {
    sourceHex,
    brandFill,
    brandFillHover,
    onBrand,
    brandLink,
    brandBadgeBg,
    brandBadgeText,
    cssVars: {
      "--brand-fill": brandFill,
      "--brand-fill-hover": brandFillHover,
      "--on-brand": onBrand,
      "--brand-link": brandLink,
      "--brand-badge-bg": brandBadgeBg,
      "--brand-badge-text": brandBadgeText,
    },
  };
}
