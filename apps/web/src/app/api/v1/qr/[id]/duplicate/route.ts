import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, qrCodes } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import crypto from "node:crypto";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const [source] = await db
    .select()
    .from(qrCodes)
    .where(and(eq(qrCodes.id, id), eq(qrCodes.workspaceId, session.workspace.workspaceId)))
    .limit(1);

  if (!source) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const newSlug = crypto.randomBytes(4).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "x");
  const [copy] = await db
    .insert(qrCodes)
    .values({
      workspaceId: source.workspaceId,
      folderId: source.folderId,
      name: `${source.name} (Copy)`,
      slug: newSlug,
      mode: source.mode,
      solutionType: source.solutionType,
      targetUrl: source.targetUrl,
      payload: source.payload,
      designConfig: source.designConfig,
      utmParams: source.utmParams,
      isActive: true,
    })
    .returning();

  return NextResponse.json({ data: copy }, { status: 201 });
}
