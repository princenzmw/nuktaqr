import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, assets } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { deleteFromS3 } from "@/lib/s3";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const [row] = await db
    .select()
    .from(assets)
    .where(and(eq(assets.id, id), eq(assets.workspaceId, session.workspace.workspaceId)))
    .limit(1);

  if (!row) return NextResponse.json({ error: "Asset not found" }, { status: 404 });

  await deleteFromS3(row.storageKey);
  await db.delete(assets).where(eq(assets.id, row.id));
  return NextResponse.json({ ok: true });
}
