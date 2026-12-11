import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, bulkBatches, qrCodes } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { parseCsv } from "@/lib/csv";
import crypto from "node:crypto";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const batches = await db
    .select()
    .from(bulkBatches)
    .where(eq(bulkBatches.workspaceId, session.workspace.workspaceId))
    .orderBy(desc(bulkBatches.createdAt))
    .limit(50);

  return NextResponse.json({ data: batches });
}

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as {
    batchName?: string;
    solutionType?: string;
    csvText?: string;
  };

  const solutionType = (body.solutionType || "url") as typeof bulkBatches.$inferInsert.solutionType;
  const records = parseCsv(body.csvText ?? "");
  if (records.length === 0) {
    return NextResponse.json({ error: "CSV must include a header row and at least 1 data row." }, { status: 400 });
  }

  const [batch] = await db
    .insert(bulkBatches)
    .values({
      workspaceId: session.workspace.workspaceId,
      name: body.batchName?.trim() || `Bulk ${solutionType} (${records.length})`,
      solutionType,
      status: "processing",
      totalRows: records.length,
      processedRows: 0,
    })
    .returning();

  if (!batch) return NextResponse.json({ error: "Failed to create batch" }, { status: 500 });

  const createdRows = [];
  for (let i = 0; i < records.length; i++) {
    const rec = records[i] ?? {};
    const slug =
      (rec.slug && /^[a-z0-9-]+$/.test(rec.slug) ? rec.slug : null) ??
      crypto.randomBytes(4).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "x");
    const name = rec.name || rec.firstName || rec.headline || `${batch.name} #${i + 1}`;
    const targetUrl = rec.targetUrl || rec.url || null;

    const [qr] = await db
      .insert(qrCodes)
      .values({
        workspaceId: session.workspace.workspaceId,
        bulkBatchId: batch.id,
        name,
        slug,
        mode: "dynamic",
        solutionType,
        targetUrl,
        payload: rec,
      })
      .returning();
    if (qr) createdRows.push(qr);
  }

  const [completed] = await db
    .update(bulkBatches)
    .set({ status: "completed", processedRows: createdRows.length })
    .where(eq(bulkBatches.id, batch.id))
    .returning();

  return NextResponse.json({ batch: completed, createdCount: createdRows.length }, { status: 201 });
}
