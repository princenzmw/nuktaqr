import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, qrCodes, scanEvents } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { toCsv } from "@/lib/csv";

function countBy(items: Array<string | null | undefined>): Array<{ label: string; count: number }> {
  const map = new Map<string, number>();
  for (const item of items) {
    const key = item && item.trim() ? item : "Unknown";
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

export async function GET(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const wsId = session.workspace.workspaceId;
  const events = await db
    .select({
      id: scanEvents.id,
      qrName: qrCodes.name,
      slug: qrCodes.slug,
      scannedAt: scanEvents.scannedAt,
      isUnique: scanEvents.isUnique,
      country: scanEvents.country,
      city: scanEvents.city,
      deviceType: scanEvents.deviceType,
      os: scanEvents.os,
      browser: scanEvents.browser,
    })
    .from(scanEvents)
    .innerJoin(qrCodes, eq(scanEvents.qrCodeId, qrCodes.id))
    .where(eq(qrCodes.workspaceId, wsId))
    .orderBy(desc(scanEvents.scannedAt))
    .limit(2000);

  if (new URL(req.url).searchParams.get("format") === "csv") {
    const csv = toCsv(
      ["scannedAt", "qrName", "slug", "isUnique", "country", "city", "deviceType", "os", "browser"],
      events.map((e) => ({ ...e, scannedAt: e.scannedAt.toISOString() }))
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="nuktaqr-analytics.csv"',
      },
    });
  }

  return NextResponse.json({
    totalScans: events.length,
    uniqueScans: events.filter((e) => e.isUnique).length,
    byQr: countBy(events.map((e) => `${e.qrName} (/${e.slug})`)).slice(0, 10),
    byCountry: countBy(events.map((e) => e.country)).slice(0, 10),
    byDevice: countBy(events.map((e) => e.deviceType)),
    byOs: countBy(events.map((e) => e.os)),
    byBrowser: countBy(events.map((e) => e.browser)),
    recentScans: events.slice(0, 20),
  });
}
