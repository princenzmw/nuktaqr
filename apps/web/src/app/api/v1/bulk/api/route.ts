import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, qrCodes } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { z } from "zod";
import crypto from "node:crypto";

const bulkApiSchema = z.object({
  action: z.enum(["find", "add", "update", "delete"]),
  bulkBatchId: z.string().uuid().optional(),
  slug: z.string().optional(),
  records: z
    .array(
      z.object({
        name: z.string().min(1),
        slug: z.string().optional(),
        solutionType: z.string().default("digital-business-card"),
        targetUrl: z.string().optional(),
        payload: z.record(z.string(), z.unknown()).default({}),
      })
    )
    .max(500)
    .optional(),
});

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = bulkApiSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const wsId = session.workspace.workspaceId;
  const { action, slug, bulkBatchId, records = [] } = parsed.data;

  if (action === "find") {
    if (!slug) return NextResponse.json({ error: "slug required for find" }, { status: 400 });
    const [found] = await db
      .select()
      .from(qrCodes)
      .where(and(eq(qrCodes.workspaceId, wsId), eq(qrCodes.slug, slug)))
      .limit(1);
    return NextResponse.json({ data: found ?? null });
  }

  if (action === "add") {
    const inserted = [];
    for (const r of records) {
      const s =
        r.slug ?? crypto.randomBytes(4).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "x");
      const [row] = await db
        .insert(qrCodes)
        .values({
          workspaceId: wsId,
          bulkBatchId: bulkBatchId ?? null,
          name: r.name,
          slug: s,
          mode: "dynamic",
          solutionType: r.solutionType as typeof qrCodes.$inferInsert.solutionType,
          targetUrl: r.targetUrl ?? null,
          payload: r.payload,
        })
        .returning();
      if (row) inserted.push(row);
    }
    return NextResponse.json({ data: inserted }, { status: 201 });
  }

  if (action === "update") {
    if (!slug || records.length === 0) {
      return NextResponse.json({ error: "slug and records[0] required for update" }, { status: 400 });
    }
    const r = records[0]!;
    const [updated] = await db
      .update(qrCodes)
      .set({
        name: r.name,
        targetUrl: r.targetUrl ?? null,
        payload: r.payload,
        updatedAt: new Date(),
      })
      .where(and(eq(qrCodes.workspaceId, wsId), eq(qrCodes.slug, slug)))
      .returning();
    return NextResponse.json({ data: updated ?? null });
  }

  // delete
  if (!slug) return NextResponse.json({ error: "slug required for delete" }, { status: 400 });
  await db
    .update(qrCodes)
    .set({ deletedAt: new Date() })
    .where(and(eq(qrCodes.workspaceId, wsId), eq(qrCodes.slug, slug)));
  return NextResponse.json({ ok: true, deletedSlug: slug });
}
