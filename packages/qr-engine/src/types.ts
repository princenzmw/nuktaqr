import { z } from "zod";

export const qrDesignSchema = z.object({
  bodyShape: z
    .enum([
      "square",
      "rounded",
      "dots",
      "diamond",
      "classy",
      "extra-rounded",
    ])
    .default("rounded"),
  eyeFrameShape: z.enum(["square", "rounded", "circle", "leaf"]).default("rounded"),
  eyeBallShape: z.enum(["square", "rounded", "circle", "diamond"]).default("circle"),
  outerShape: z
    .enum(["none", "circle", "heart", "shield", "hexagon", "badge"])
    .default("none"),
  foregroundColor: z.string().default("#111827"),
  foregroundGradientEnd: z.string().optional(),
  backgroundColor: z.string().default("#FFFFFF"),
  eyeColor: z.string().optional(),
  frameStyle: z
    .enum(["none", "scan-me-bottom", "scan-me-top", "ribbon", "pill", "3d-card"])
    .default("none"),
  frameText: z.string().max(40).default("SCAN ME"),
  frameColor: z.string().default("#111827"),
  frameTextColor: z.string().default("#FFFFFF"),
  logoUrl: z.string().optional(),
  logoScale: z.number().min(0.1).max(0.3).default(0.22),
  errorCorrectionLevel: z.enum(["L", "M", "Q", "H"]).default("H"),
  size: z.number().min(256).max(4096).default(1024),
  margin: z.number().min(0).max(12).default(4),
});

export type QrDesignConfig = z.infer<typeof qrDesignSchema>;
export type QrExportFormat = "svg" | "png" | "pdf" | "eps";
