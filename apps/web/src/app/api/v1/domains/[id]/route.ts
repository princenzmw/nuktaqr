import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, customDomains } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  await db
    .delete(customDomains)
    .where(and(eq(customDomains.id, id), eq(customDomains.workspaceId, session.workspace.workspaceId)));

  return NextResponse.json({ ok: true });
}
