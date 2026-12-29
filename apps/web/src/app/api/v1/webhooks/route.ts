import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, webhooks } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { z } from "zod";
import crypto from "node:crypto";

const webhookSchema = z.object({
  url: z.string().url(),
  events: z.array(z.string()).min(1).max(20).default(["qr.scanned", "lead.created", "form.submitted"]),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select()
    .from(webhooks)
    .where(eq(webhooks.workspaceId, session.workspace.workspaceId))
    .orderBy(desc(webhooks.createdAt));

  return NextResponse.json({ data: rows });
}

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = webhookSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const secret = `whsec_${crypto.randomBytes(16).toString("hex")}`;
  const [created] = await db
    .insert(webhooks)
    .values({
      workspaceId: session.workspace.workspaceId,
      url: parsed.data.url,
      secret,
      events: parsed.data.events,
    })
    .returning();

  return NextResponse.json({ data: created }, { status: 201 });
}
