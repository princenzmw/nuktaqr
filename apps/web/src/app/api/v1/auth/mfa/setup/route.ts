import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, users } from "@nuktaqr/db";
import {
  getCurrentSession,
  generateTotpSecret,
  encryptSecret,
  buildOtpAuthUri,
} from "@/lib/auth";
import { renderQrSvg } from "@nuktaqr/qr-engine";

export async function POST() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const secret = generateTotpSecret();
  const otpauthUri = buildOtpAuthUri(session.user.email, secret);
  const qrSvg = renderQrSvg(otpauthUri, { size: 280, bodyShape: "rounded" });

  await db
    .update(users)
    .set({ mfaTotpSecretEnc: encryptSecret(secret), updatedAt: new Date() })
    .where(eq(users.id, session.user.id));

  return NextResponse.json({ secret, otpauthUri, qrSvg });
}
