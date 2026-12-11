import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, apiKeys } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { z } from "zod";
import crypto from "node:crypto";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select({
      id: apiKeys.id,
      name: apiKeys.name,
      keyPrefix: apiKeys.keyPrefix,
      lastUsedAt: apiKeys.lastUsedAt,
      createdAt: apiKeys.createdAt,
    })
    .from(apiKeys)
    .where(eq(apiKeys.workspaceId, session.workspace.workspaceId))
    .orderBy(desc(apiKeys.createdAt));

  return NextResponse.json({ data: rows });
}

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = z.object({ name: z.string().min(2).max(100) }).safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Key name required" }, { status: 400 });

  const rawKey = `nk_live_${crypto.randomBytes(24).toString("hex")}`;
  const keyPrefix = rawKey.slice(0, 14);
  const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");

  const [created] = await db
    .insert(apiKeys)
    .values({
      workspaceId: session.workspace.workspaceId,
      name: parsed.data.name.trim(),
      keyPrefix,
      keyHash,
    })
    .returning({ id: apiKeys.id, name: apiKeys.name, keyPrefix: apiKeys.keyPrefix });

  return NextResponse.json({ data: created, plaintextKey: rawKey }, { status: 201 });
}
