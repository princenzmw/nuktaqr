import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, qrCodes, contacts } from "@nuktaqr/db";
import { z } from "zod";

const alertSchema = z.object({
  finderName: z.string().min(1).max(120),
  finderPhone: z.string().min(4).max(40),
  locationNote: z.string().max(500).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const record = await db.query.qrCodes.findFirst({ where: eq(qrCodes.slug, slug) });
  if (!record || !record.isActive || record.deletedAt) {
    return NextResponse.json({ error: "Pet tag not found" }, { status: 404 });
  }

  const parsed = alertSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const [saved] = await db
    .insert(contacts)
    .values({
      workspaceId: record.workspaceId,
      qrCodeId: record.id,
      source: "pet-scan-alert",
      fullName: parsed.data.finderName.trim(),
      phone: parsed.data.finderPhone.trim(),
      notes: parsed.data.locationNote || "Pet tag scanned by finder.",
    })
    .returning();

  return NextResponse.json({ ok: true, alertId: saved?.id }, { status: 201 });
}
