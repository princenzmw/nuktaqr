import { NextResponse } from "next/server";
import {
  renderQrSvg,
  renderQrEps,
  renderQrPdf,
  renderCalibrationProofSheetPdf,
  analyzeQrConfidence,
  qrDesignSchema,
} from "@nuktaqr/qr-engine";
import { z } from "zod";

const bodySchema = z.object({
  data: z.string().min(1),
  format: z.enum(["svg", "eps", "pdf", "proof-sheet"]).default("svg"),
  design: qrDesignSchema.partial().optional(),
  prepress: z
    .object({
      colorSpace: z.enum(["rgb", "cmyk"]).optional(),
      bleedMm: z.number().min(0).max(10).optional(),
      cropMarks: z.boolean().optional(),
    })
    .optional(),
});

export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const confidence = analyzeQrConfidence(parsed.data.data, parsed.data.design);

  if (parsed.data.format === "eps") {
    const eps = renderQrEps(parsed.data.data, parsed.data.design);
    return new NextResponse(eps, {
      headers: {
        "Content-Type": "application/postscript",
        "Content-Disposition": 'attachment; filename="nuktaqr.eps"',
        "X-NuktaQR-Confidence": confidence.grade,
      },
    });
  }

  if (parsed.data.format === "proof-sheet") {
    const pdfBytes = renderCalibrationProofSheetPdf(parsed.data.data, parsed.data.design);
    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="nuktaqr-proof-sheet.pdf"',
        "X-NuktaQR-Confidence": confidence.grade,
      },
    });
  }

  if (parsed.data.format === "pdf") {
    const pdfBytes = renderQrPdf(parsed.data.data, parsed.data.design, parsed.data.prepress);
    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="nuktaqr.pdf"',
        "X-NuktaQR-Confidence": confidence.grade,
      },
    });
  }

  const svg = renderQrSvg(parsed.data.data, parsed.data.design);
  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "X-NuktaQR-Confidence": confidence.grade,
    },
  });
}
