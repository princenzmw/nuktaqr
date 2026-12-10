import { NextResponse } from "next/server";
import { desc, isNull } from "drizzle-orm";
import { db, qrCodes } from "@nuktaqr/db";
import { z } from "zod";
import crypto from "node:crypto";

const createQrSchema = z.object({
  workspaceId: z.string().uuid(),
  name: z.string().min(1).max(160),
  slug: z.string().min(3).max(80).optional(),
  mode: z.enum(["static", "dynamic"]).default("dynamic"),
  solutionType: z.string().default("url"),
  targetUrl: z.string().url().optional(),
  payload: z.record(z.unknown()).default({}),
  designConfig: z.record(z.unknown()).default({}),
});

export async function GET() {
  const rows = await db
    .select()
    .from(qrCodes)
    .where(isNull(qrCodes.deletedAt))
    .orderBy(desc(qrCodes.createdAt))
    .limit(100);
  return NextResponse.json({ data: rows });
}

export async function POST(req: Request) {
  const parsed = createQrSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const slug =
    parsed.data.slug ?? crypto.randomBytes(4).toString("base64url").toLowerCase();

  const [created] = await db
    .insert(qrCodes)
    .values({
      workspaceId: parsed.data.workspaceId,
      name: parsed.data.name,
      slug,
      mode: parsed.data.mode,
      solutionType: parsed.data.solutionType as typeof qrCodes.$inferInsert.solutionType,
      targetUrl: parsed.data.targetUrl,
      payload: parsed.data.payload,
      designConfig: parsed.data.designConfig,
    })
    .returning();

  return NextResponse.json({ data: created }, { status: 201 });
}
