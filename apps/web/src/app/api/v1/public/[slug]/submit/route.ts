import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, qrCodes, formSubmissions } from "@nuktaqr/db";
import { z } from "zod";

const submitSchema = z.object({
  answers: z.record(z.string(), z.unknown()),
  rating: z.number().int().min(1).max(5).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const record = await db.query.qrCodes.findFirst({ where: eq(qrCodes.slug, slug) });
  if (!record || !record.isActive || record.deletedAt) {
    return NextResponse.json({ error: "QR not found" }, { status: 404 });
  }

  const parsed = submitSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const [saved] = await db
    .insert(formSubmissions)
    .values({
      qrCodeId: record.id,
      answers: parsed.data.answers,
      rating: parsed.data.rating ?? null,
    })
    .returning();

  return NextResponse.json({ data: saved }, { status: 201 });
}
