import { NextResponse } from "next/server";
import { parseBusinessCardText } from "@nuktaqr/ocr";
import { z } from "zod";

const schema = z.object({
  rawText: z.string().min(1),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  return NextResponse.json({ data: parseBusinessCardText(parsed.data.rawText) });
}
