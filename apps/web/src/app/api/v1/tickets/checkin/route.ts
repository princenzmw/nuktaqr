import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, eventTickets } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { z } from "zod";

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = z.object({ ticketCode: z.string().min(3) }).safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "ticketCode required" }, { status: 400 });

  const code = parsed.data.ticketCode.trim().toUpperCase();
  const [ticket] = await db
    .select()
    .from(eventTickets)
    .where(eq(eventTickets.ticketCode, code))
    .limit(1);

  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  if (ticket.checkedIn) {
    return NextResponse.json(
      { error: "Already checked in", checkedInAt: ticket.checkedInAt, ticket },
      { status: 409 }
    );
  }

  const [updated] = await db
    .update(eventTickets)
    .set({ checkedIn: true, checkedInAt: new Date() })
    .where(eq(eventTickets.id, ticket.id))
    .returning();

  return NextResponse.json({ ok: true, ticket: updated });
}
