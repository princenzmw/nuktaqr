import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, qrCodes } from "@nuktaqr/db";
import { getSolutionById } from "@nuktaqr/solutions";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const record = await db.query.qrCodes.findFirst({
    where: eq(qrCodes.slug, slug),
  });

  if (!record || !record.isActive || record.deletedAt) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const now = new Date();
  if (record.startsAt && now < record.startsAt) {
    return NextResponse.json({ error: "Campaign not active yet" }, { status: 410 });
  }
  if (record.expiresAt && now > record.expiresAt) {
    return NextResponse.json({ error: "QR code expired" }, { status: 410 });
  }
  if (record.maxScans && record.scanCount >= record.maxScans) {
    return NextResponse.json({ error: "Scan limit reached" }, { status: 410 });
  }

  const solution = getSolutionById(record.solutionType);
  const utm = record.utmParams
    ? new URLSearchParams(
        Object.entries(record.utmParams)
          .filter(([, v]) => Boolean(v))
          .map(([k, v]) => [`utm_${k}`, String(v)])
      ).toString()
    : undefined;

  return NextResponse.json({
    id: record.id,
    solutionType: record.solutionType,
    hasHostedPage: solution?.hasHostedPage ?? false,
    targetUrl: record.targetUrl,
    passcodeProtected: Boolean(record.passcodeHash),
    utmQuery: utm,
    iosUrl: (record.payload as Record<string, string>).iosUrl,
    androidUrl: (record.payload as Record<string, string>).androidUrl,
  });
}
