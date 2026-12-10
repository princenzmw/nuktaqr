import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, eventTickets, qrCodes } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { z } from "zod";
import crypto from "node:crypto";

const issueSchema = z.object({
  qrCodeId: z.string().uuid(),
  attendeeName: z.string().min(1).max(140),
  attendeeEmail: z.string().email().optional().or(z.literal("")),
  tier: z.string().default("general"),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select({
      id: eventTickets.id,
      ticketCode: eventTickets.ticketCode,
      attendeeName: eventTickets.attendeeName,
      attendeeEmail: eventTickets.attendeeEmail,
      tier: eventTickets.tier,
      checkedIn: eventTickets.checkedIn,
      checkedInAt: eventTickets.checkedInAt,
      eventQrName: qrCodes.name,
    })
    .from(eventTickets)
    .innerJoin(qrCodes, eq(eventTickets.qrCodeId, qrCodes.id))
    .where(eq(qrCodes.workspaceId, session.workspace.workspaceId))
    .orderBy(desc(eventTickets.createdAt))
    .limit(500);

  return NextResponse.json({ data: rows });
}

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = issueSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const ticketCode = `TKT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const [created] = await db
    .insert(eventTickets)
    .values({
      qrCodeId: parsed.data.qrCodeId,
      ticketCode,
      attendeeName: parsed.data.attendeeName.trim(),
      attendeeEmail: parsed.data.attendeeEmail || null,
      tier: parsed.data.tier,
    })
    .returning();

  return NextResponse.json({ data: created }, { status: 201 });
}
