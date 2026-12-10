import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, qrCodes } from "@nuktaqr/db";
import { verifyPassword, signToken } from "@/lib/auth";
import { z } from "zod";

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const parsed = z.object({ passcode: z.string().min(1) }).safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Passcode required" }, { status: 400 });

  const record = await db.query.qrCodes.findFirst({ where: eq(qrCodes.slug, slug) });
  if (!record || !record.passcodeHash) {
    return NextResponse.json({ error: "Not protected" }, { status: 404 });
  }

  if (!verifyPassword(parsed.data.passcode, record.passcodeHash)) {
    return NextResponse.json({ error: "Incorrect passcode" }, { status: 401 });
  }

  const unlockToken = signToken({
    userId: record.id,
    workspaceId: slug,
    purpose: "session",
    exp: Date.now() + 60 * 60 * 1000,
  });

  const jar = await cookies();
  jar.set(`nuktaqr_unlock_${slug}`, unlockToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 3600,
  });

  return NextResponse.json({ ok: true });
}
