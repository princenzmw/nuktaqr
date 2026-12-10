import { NextResponse } from "next/server";
import {
  renderQrSvg,
  renderQrEps,
  renderQrPdf,
  qrDesignSchema,
} from "@nuktaqr/qr-engine";
import { z } from "zod";

const bodySchema = z.object({
  data: z.string().min(1),
  format: z.enum(["svg", "eps", "pdf"]).default("svg"),
  design: qrDesignSchema.partial().optional(),
});

export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.format === "eps") {
    const eps = renderQrEps(parsed.data.data, parsed.data.design);
    return new NextResponse(eps, {
      headers: {
        "Content-Type": "application/postscript",
        "Content-Disposition": 'attachment; filename="nuktaqr.eps"',
      },
    });
  }

  if (parsed.data.format === "pdf") {
    const pdfBytes = renderQrPdf(parsed.data.data, parsed.data.design);
    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="nuktaqr.pdf"',
      },
    });
  }

  const svg = renderQrSvg(parsed.data.data, parsed.data.design);
  return new NextResponse(svg, {
    headers: { "Content-Type": "image/svg+xml; charset=utf-8" },
  });
}
