import { NextResponse } from "next/server";
import { eq, asc } from "drizzle-orm";
import { db, folders } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { z } from "zod";

const createFolderSchema = z.object({
  name: z.string().min(1).max(100),
  parentId: z.string().uuid().optional(),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select()
    .from(folders)
    .where(eq(folders.workspaceId, session.workspace.workspaceId))
    .orderBy(asc(folders.name));

  return NextResponse.json({ data: rows });
}

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = createFolderSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const [created] = await db
    .insert(folders)
    .values({
      workspaceId: session.workspace.workspaceId,
      name: parsed.data.name.trim(),
      parentId: parsed.data.parentId ?? null,
    })
    .returning();

  return NextResponse.json({ data: created }, { status: 201 });
}
