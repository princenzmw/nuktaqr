import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, qrCodes, contacts } from "@nuktaqr/db";
import { z } from "zod";

const contactSchema = z.object({
  fullName: z.string().min(1).max(160),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().max(40).optional(),
  company: z.string().max(120).optional(),
  jobTitle: z.string().max(120).optional(),
  notes: z.string().max(1000).optional(),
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

  const parsed = contactSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const [saved] = await db
    .insert(contacts)
    .values({
      workspaceId: record.workspaceId,
      qrCodeId: record.id,
      source: "contact-exchange",
      fullName: parsed.data.fullName.trim(),
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      company: parsed.data.company || null,
      jobTitle: parsed.data.jobTitle || null,
      notes: parsed.data.notes || null,
    })
    .returning();

  return NextResponse.json({ data: saved }, { status: 201 });
}
