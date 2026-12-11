import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { createPresignedPutUrl } from "@/lib/s3";
import { z } from "zod";
import crypto from "node:crypto";

const MAX_BYTES = 15 * 1024 * 1024;

const schema = z.object({
  fileName: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(120).default("application/octet-stream"),
  sizeBytes: z.number().int().positive().max(MAX_BYTES),
});

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const safeName = parsed.data.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `${session.workspace.workspaceId}/${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safeName}`;
  const signed = createPresignedPutUrl({ key });

  return NextResponse.json({ data: signed });
}
