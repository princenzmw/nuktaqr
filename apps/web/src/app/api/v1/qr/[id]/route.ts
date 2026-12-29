import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, qrCodes } from "@nuktaqr/db";
import { getCurrentSession, hashPassword } from "@/lib/auth";
import { validateSafeDestinationUrl } from "@/lib/url-safety";
import { purgeEdgeRouteCache } from "@/lib/edge-cache";
import { z } from "zod";

const patchQrSchema = z.object({
  name: z.string().min(1).max(160).optional(),
  folderId: z.string().uuid().nullable().optional(),
  targetUrl: z.string().url().nullable().optional().or(z.literal("")),
  payload: z.record(z.string(), z.unknown()).optional(),
  designConfig: z.record(z.string(), z.unknown()).optional(),
  isActive: z.boolean().optional(),
  passcode: z.string().min(4).max(64).nullable().optional(),
  maxScans: z.number().int().positive().nullable().optional(),
  restore: z.boolean().optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const [row] = await db
    .select()
    .from(qrCodes)
    .where(and(eq(qrCodes.id, id), eq(qrCodes.workspaceId, session.workspace.workspaceId)))
    .limit(1);

  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ data: row });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const parsed = patchQrSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name.trim();
  if (parsed.data.folderId !== undefined) updateData.folderId = parsed.data.folderId;
  if (parsed.data.targetUrl !== undefined) {
    if (parsed.data.targetUrl) {
      const check = validateSafeDestinationUrl(parsed.data.targetUrl);
      if (!check.ok) {
        return NextResponse.json({ error: check.reason }, { status: 400 });
      }
      updateData.targetUrl = check.url;
    } else {
      updateData.targetUrl = null;
    }
  }
  if (parsed.data.payload !== undefined) updateData.payload = parsed.data.payload;
  if (parsed.data.designConfig !== undefined) updateData.designConfig = parsed.data.designConfig;
  if (parsed.data.isActive !== undefined) updateData.isActive = parsed.data.isActive;
  if (parsed.data.maxScans !== undefined) updateData.maxScans = parsed.data.maxScans;
  if (parsed.data.passcode !== undefined) {
    updateData.passcodeHash = parsed.data.passcode ? hashPassword(parsed.data.passcode) : null;
  }
  if (parsed.data.restore) updateData.deletedAt = null;

  const [updated] = await db
    .update(qrCodes)
    .set(updateData)
    .where(and(eq(qrCodes.id, id), eq(qrCodes.workspaceId, session.workspace.workspaceId)))
    .returning();

  if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await purgeEdgeRouteCache(updated.slug);
  return NextResponse.json({ data: updated });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const permanent = new URL(req.url).searchParams.get("permanent") === "true";

  if (permanent) {
    const [deleted] = await db
      .delete(qrCodes)
      .where(and(eq(qrCodes.id, id), eq(qrCodes.workspaceId, session.workspace.workspaceId)))
      .returning({ slug: qrCodes.slug });
    if (deleted) await purgeEdgeRouteCache(deleted.slug);
    return NextResponse.json({ ok: true, deleted: "permanent" });
  }

  const [trashed] = await db
    .update(qrCodes)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(qrCodes.id, id), eq(qrCodes.workspaceId, session.workspace.workspaceId)))
    .returning({ slug: qrCodes.slug });

  if (trashed) await purgeEdgeRouteCache(trashed.slug);
  return NextResponse.json({ ok: true, deleted: "trash" });
}
