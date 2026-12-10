import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, contacts } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select()
    .from(contacts)
    .where(eq(contacts.workspaceId, session.workspace.workspaceId))
    .orderBy(desc(contacts.createdAt))
    .limit(500);

  return NextResponse.json({ data: rows });
}
