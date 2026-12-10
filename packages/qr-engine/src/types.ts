import { z } from "zod";

export const OUTER_SHAPES = [
  "none",
  "circle",
  "heart",
  "shield",
  "hexagon",
  "badge",
  "star",
  "coffee",
  "food",
  "leaf",
  "cart",
  "gift",
  "cake",
  "flower",
  "cat",
  "dog",
  "truck",
  "video",
  "party",
  "medical",
  "apparel",
] as const;

export const qrDesignSchema = z.object({
  bodyShape: z
    .enum([
      "square",
      "rounded",
      "dots",
      "diamond",
      "classy",
      "extra-rounded",
      "star",
      "vertical-bars",
    ])
    .default("rounded"),
  eyeFrameShape: z
    .enum(["square", "rounded", "circle", "leaf", "diamond"])
    .default("rounded"),
  eyeBallShape: z
    .enum(["square", "rounded", "circle", "diamond"])
    .default("circle"),
  outerShape: z.enum(OUTER_SHAPES).default("none"),
  foregroundColor: z.string().default("#111827"),
  foregroundGradientEnd: z.string().optional(),
  backgroundColor: z.string().default("#FFFFFF"),
  eyeColor: z.string().optional(),
  frameStyle: z
    .enum([
      "none",
      "scan-me-bottom",
      "scan-me-top",
      "ribbon",
      "pill",
      "bubble",
      "phone",
      "3d-card",
    ])
    .default("none"),
  frameText: z.string().max(40).default("SCAN ME"),
  frameColor: z.string().default("#111827"),
  frameTextColor: z.string().default("#FFFFFF"),
  logoUrl: z.string().optional(),
  logoScale: z.number().min(0.1).max(0.28).default(0.22),
  // Decorate Your Picture / Brochure QR mode
  backgroundImageUrl: z.string().optional(),
  qrOverlayScale: z.number().min(0.25).max(1).default(0.55),
  qrOverlayX: z.number().min(0).max(100).default(50),
  qrOverlayY: z.number().min(0).max(100).default(50),
  qrOverlayOpacity: z.number().min(0.5).max(1).default(0.95),
  errorCorrectionLevel: z.enum(["L", "M", "Q", "H"]).default("H"),
  size: z.number().min(256).max(4096).default(1024),
  margin: z.number().min(0).max(12).default(4),
});

export type QrDesignConfig = z.infer<typeof qrDesignSchema>;
export type QrExportFormat = "svg" | "png" | "pdf" | "eps";
