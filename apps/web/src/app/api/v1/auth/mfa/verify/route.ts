import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, users } from "@nuktaqr/db";
import {
  getCurrentSession,
  verifyToken,
  decryptSecret,
  verifyTotpCode,
  setSessionCookie,
} from "@/lib/auth";
import { z } from "zod";

const schema = z.object({
  code: z.string().min(6).max(8),
  challengeToken: z.string().optional(),
  action: z.enum(["login", "enable", "disable"]).default("login"),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid code format" }, { status: 400 });
  }

  if (parsed.data.action === "login") {
    const challenge = verifyToken(parsed.data.challengeToken);
    if (!challenge || challenge.purpose !== "mfa-challenge") {
      return NextResponse.json({ error: "MFA session expired. Log in again." }, { status: 401 });
    }
    const [user] = await db.select().from(users).where(eq(users.id, challenge.userId)).limit(1);
    if (!user?.mfaTotpSecretEnc) {
      return NextResponse.json({ error: "MFA is not configured." }, { status: 400 });
    }
    const secret = decryptSecret(user.mfaTotpSecretEnc);
    if (!verifyTotpCode(secret, parsed.data.code)) {
      return NextResponse.json({ error: "Invalid 6-digit authenticator code." }, { status: 401 });
    }
    await setSessionCookie(user.id, challenge.workspaceId);
    return NextResponse.json({ ok: true });
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [user] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (!user?.mfaTotpSecretEnc) {
    return NextResponse.json({ error: "Run MFA setup first." }, { status: 400 });
  }
  const secret = decryptSecret(user.mfaTotpSecretEnc);
  if (!verifyTotpCode(secret, parsed.data.code)) {
    return NextResponse.json({ error: "Invalid 6-digit code." }, { status: 400 });
  }

  const enabling = parsed.data.action === "enable";
  await db
    .update(users)
    .set({
      mfaEnabled: enabling,
      mfaTotpSecretEnc: enabling ? user.mfaTotpSecretEnc : null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  return NextResponse.json({ ok: true, mfaEnabled: enabling });
}
