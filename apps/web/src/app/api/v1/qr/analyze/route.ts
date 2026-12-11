import { NextResponse } from "next/server";
import { analyzeQrConfidence, qrDesignSchema } from "@nuktaqr/qr-engine";
import { z } from "zod";

const schema = z.object({
  data: z.string().min(1),
  design: qrDesignSchema.partial().optional(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const report = analyzeQrConfidence(parsed.data.data, parsed.data.design);
  return NextResponse.json({ data: report });
}
