import { NextResponse } from "next/server";
import { and, desc, eq, ilike, isNotNull, isNull } from "drizzle-orm";
import { db, qrCodes } from "@nuktaqr/db";
import { getCurrentSession, hashPassword } from "@/lib/auth";
import { validateSafeDestinationUrl } from "@/lib/url-safety";
import { z } from "zod";
import crypto from "node:crypto";

const createQrSchema = z.object({
  name: z.string().min(1).max(160),
  slug: z.string().regex(/^[a-z0-9-]+$/).min(3).max(80).optional(),
  folderId: z.string().uuid().nullable().optional(),
  mode: z.enum(["static", "dynamic"]).default("dynamic"),
  solutionType: z.string().default("url"),
  targetUrl: z.string().url().optional().or(z.literal("")),
  payload: z.record(z.string(), z.unknown()).default({}),
  designConfig: z.record(z.string(), z.unknown()).default({}),
  passcode: z.string().min(4).max(64).optional(),
  startsAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().optional(),
  maxScans: z.number().int().positive().optional(),
  utmParams: z
    .object({
      source: z.string().optional(),
      medium: z.string().optional(),
      campaign: z.string().optional(),
      term: z.string().optional(),
      content: z.string().optional(),
    })
    .optional(),
});

export async function GET(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const folderId = url.searchParams.get("folderId");
  const search = url.searchParams.get("search")?.trim();
  const trash = url.searchParams.get("trash") === "true";

  const conditions = [
    eq(qrCodes.workspaceId, session.workspace.workspaceId),
    trash ? isNotNull(qrCodes.deletedAt) : isNull(qrCodes.deletedAt),
  ];

  if (folderId) conditions.push(eq(qrCodes.folderId, folderId));
  if (search) conditions.push(ilike(qrCodes.name, `%${search}%`));

  const rows = await db
    .select()
    .from(qrCodes)
    .where(and(...conditions))
    .orderBy(desc(qrCodes.updatedAt))
    .limit(200);

  return NextResponse.json({ data: rows });
}

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = createQrSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  let safeTargetUrl: string | null = null;
  if (parsed.data.targetUrl) {
    const check = validateSafeDestinationUrl(parsed.data.targetUrl);
    if (!check.ok) {
      return NextResponse.json({ error: check.reason }, { status: 400 });
    }
    safeTargetUrl = check.url;
  }

  const slug =
    parsed.data.slug ?? crypto.randomBytes(4).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "x");

  const [created] = await db
    .insert(qrCodes)
    .values({
      workspaceId: session.workspace.workspaceId,
      folderId: parsed.data.folderId ?? null,
      name: parsed.data.name.trim(),
      slug,
      mode: parsed.data.mode,
      solutionType: parsed.data.solutionType as typeof qrCodes.$inferInsert.solutionType,
      targetUrl: safeTargetUrl,
      payload: parsed.data.payload,
      designConfig: parsed.data.designConfig,
      passcodeHash: parsed.data.passcode ? hashPassword(parsed.data.passcode) : null,
      startsAt: parsed.data.startsAt ? new Date(parsed.data.startsAt) : null,
      expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
      maxScans: parsed.data.maxScans ?? null,
      utmParams: parsed.data.utmParams ?? null,
    })
    .returning();

  return NextResponse.json({ data: created }, { status: 201 });
}
