import { NextResponse } from "next/server";
import { eq, and, sql } from "drizzle-orm";
import { db, qrCodes, scanEvents } from "@nuktaqr/db";
import crypto from "node:crypto";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    qrCodeId: string;
    ip?: string;
    country?: string | null;
    region?: string | null;
    city?: string | null;
    deviceType?: string;
    os?: string;
    browser?: string;
    referrer?: string | null;
  };

  if (!body.qrCodeId) {
    return NextResponse.json({ error: "qrCodeId required" }, { status: 400 });
  }

  const salt = process.env.IP_HASH_SALT ?? "nuktaqr-dev-salt";
  const ipHash = crypto
    .createHash("sha256")
    .update(`${salt}:${body.ip ?? "0.0.0.0"}`)
    .digest("hex");

  const existing = await db.query.scanEvents.findFirst({
    where: and(eq(scanEvents.qrCodeId, body.qrCodeId), eq(scanEvents.ipHash, ipHash)),
  });

  await db.insert(scanEvents).values({
    qrCodeId: body.qrCodeId,
    ipHash,
    isUnique: !existing,
    country: body.country ?? null,
    region: body.region ?? null,
    city: body.city ?? null,
    deviceType: body.deviceType ?? "unknown",
    os: body.os ?? "unknown",
    browser: body.browser ?? "unknown",
    referrer: body.referrer ?? null,
  });

  await db
    .update(qrCodes)
    .set({ scanCount: sql`${qrCodes.scanCount} + 1` })
    .where(eq(qrCodes.id, body.qrCodeId));

  return NextResponse.json({ ok: true });
}
