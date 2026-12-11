import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, assets } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { uploadToS3 } from "@/lib/s3";
import { z } from "zod";
import crypto from "node:crypto";

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

const registerSchema = z.object({
  fileName: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(120).default("application/octet-stream"),
  sizeBytes: z.number().int().positive().max(MAX_BYTES),
  storageKey: z.string().min(1),
  publicUrl: z.string().url(),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select()
    .from(assets)
    .where(eq(assets.workspaceId, session.workspace.workspaceId))
    .orderBy(desc(assets.createdAt))
    .limit(200);

  return NextResponse.json({ data: rows });
}

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    const parsed = registerSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    if (!parsed.data.storageKey.startsWith(`${session.workspace.workspaceId}/`)) {
      return NextResponse.json({ error: "Invalid storageKey scope" }, { status: 403 });
    }
    const [created] = await db
      .insert(assets)
      .values({
        workspaceId: session.workspace.workspaceId,
        fileName: parsed.data.fileName,
        mimeType: parsed.data.mimeType,
        sizeBytes: parsed.data.sizeBytes,
        storageKey: parsed.data.storageKey,
        publicUrl: parsed.data.publicUrl,
      })
      .returning();
    return NextResponse.json({ data: created }, { status: 201 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file field is required" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "File exceeds 15 MB limit" }, { status: 413 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `${session.workspace.workspaceId}/${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safeName}`;

  const uploaded = await uploadToS3({
    key,
    body: buffer,
    contentType: file.type || "application/octet-stream",
  });

  const [created] = await db
    .insert(assets)
    .values({
      workspaceId: session.workspace.workspaceId,
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      sizeBytes: file.size,
      storageKey: uploaded.storageKey,
      publicUrl: uploaded.publicUrl,
    })
    .returning();

  return NextResponse.json({ data: created }, { status: 201 });
}
