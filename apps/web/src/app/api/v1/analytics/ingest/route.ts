import { NextResponse } from "next/server";
import { eq, and, sql } from "drizzle-orm";
import { db, qrCodes, scanEvents } from "@nuktaqr/db";
import crypto from "node:crypto";

async function checkDailyUniqueInRedis(qrCodeId: string, ipHash: string): Promise<boolean | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  const day = new Date().toISOString().slice(0, 10);
  const key = `nuktaqr:uniq:${qrCodeId}:${day}:${ipHash.slice(0, 16)}`;
  try {
    const base = url.replace(/\/+$/, "");
    const res = await fetch(`${base}/set/${encodeURIComponent(key)}/1/EX/86400/NX`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string | null };
    return data.result === "OK";
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const expectedSecret = process.env.EDGE_INGEST_SECRET;
  if (expectedSecret) {
    const provided = req.headers.get("x-nuktaqr-edge-secret");
    if (provided !== expectedSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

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

  let isUnique = await checkDailyUniqueInRedis(body.qrCodeId, ipHash);
  if (isUnique === null) {
    const existing = await db.query.scanEvents.findFirst({
      where: and(eq(scanEvents.qrCodeId, body.qrCodeId), eq(scanEvents.ipHash, ipHash)),
    });
    isUnique = !existing;
  }

  await db.insert(scanEvents).values({
    qrCodeId: body.qrCodeId,
    ipHash,
    isUnique,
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
