import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, qrCodes, scanEvents } from "@nuktaqr/db";

function countBy(items: Array<string | null | undefined>): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) {
    const key = item && item.trim() ? item : "Unknown";
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ qrId: string }> }
) {
  const { qrId } = await context.params;

  const qr = await db.query.qrCodes.findFirst({
    where: eq(qrCodes.id, qrId),
  });

  if (!qr) {
    return NextResponse.json({ error: "QR code not found" }, { status: 404 });
  }

  const events = await db
    .select()
    .from(scanEvents)
    .where(eq(scanEvents.qrCodeId, qrId))
    .orderBy(desc(scanEvents.scannedAt))
    .limit(500);

  const uniqueScans = events.filter((e) => e.isUnique).length;

  return NextResponse.json({
    qrCodeId: qr.id,
    slug: qr.slug,
    name: qr.name,
    totalScans: qr.scanCount,
    uniqueScans,
    breakdowns: {
      countries: countBy(events.map((e) => e.country)),
      devices: countBy(events.map((e) => e.deviceType)),
      os: countBy(events.map((e) => e.os)),
      browsers: countBy(events.map((e) => e.browser)),
    },
    recentScans: events.slice(0, 25),
  });
}
