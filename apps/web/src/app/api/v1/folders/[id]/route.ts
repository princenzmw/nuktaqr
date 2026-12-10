import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, folders } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { z } from "zod";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const parsed = z.object({ name: z.string().min(1).max(100) }).safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid name" }, { status: 400 });

  const [updated] = await db
    .update(folders)
    .set({ name: parsed.data.name.trim() })
    .where(and(eq(folders.id, id), eq(folders.workspaceId, session.workspace.workspaceId)))
    .returning();

  if (!updated) return NextResponse.json({ error: "Folder not found" }, { status: 404 });
  return NextResponse.json({ data: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  await db
    .delete(folders)
    .where(and(eq(folders.id, id), eq(folders.workspaceId, session.workspace.workspaceId)));

  return NextResponse.json({ ok: true });
}
