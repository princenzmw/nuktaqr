import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, users, workspaceMembers } from "@nuktaqr/db";
import { verifyPassword, setSessionCookie, signToken } from "@/lib/auth";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  const parsed = loginSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase().trim();
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  const [membership] = await db
    .select()
    .from(workspaceMembers)
    .where(eq(workspaceMembers.userId, user.id))
    .limit(1);

  if (!membership) {
    return NextResponse.json({ error: "No workspace found for this account." }, { status: 403 });
  }

  if (user.mfaEnabled) {
    const challengeToken = signToken({
      userId: user.id,
      workspaceId: membership.workspaceId,
      purpose: "mfa-challenge",
      exp: Date.now() + 5 * 60 * 1000,
    });
    return NextResponse.json({ mfaRequired: true, challengeToken });
  }

  await setSessionCookie(user.id, membership.workspaceId);
  return NextResponse.json({
    mfaRequired: false,
    user: { id: user.id, email: user.email, name: user.name, mfaEnabled: user.mfaEnabled },
  });
}
