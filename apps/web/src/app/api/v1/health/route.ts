import { NextResponse } from "next/server";
import { db } from "@nuktaqr/db";
import { sql } from "drizzle-orm";

export async function GET() {
  let dbStatus = "ok";
  try {
    await db.execute(sql`SELECT 1`);
  } catch {
    dbStatus = "error";
  }

  const s3Endpoint = process.env.S3_ENDPOINT || "";
  const objectStorage = s3Endpoint.includes("r2.cloudflarestorage.com")
    ? "cloudflare-r2"
    : s3Endpoint.includes("supabase.co")
      ? "supabase-s3"
      : "local-s3";

  return NextResponse.json({
    service: "nuktaqr-web",
    status: dbStatus === "ok" ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    integrations: {
      database: dbStatus,
      redisRateLimit: process.env.UPSTASH_REDIS_REST_URL ? "upstash" : "memory-local",
      objectStorage,
      email: process.env.RESEND_API_KEY ? "resend" : "local-log",
      customDomains:
        process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ZONE_ID
          ? "cloudflare-for-saas"
          : "local-fallback",
      googleWallet:
        process.env.GOOGLE_WALLET_ISSUER_ID && process.env.GOOGLE_WALLET_PRIVATE_KEY
          ? "live-rs256"
          : "unconfigured",
      appleWallet: process.env.APPLE_PASS_CERT_BASE64 ? "live" : "deferred-paid-99yr",
      visionOcr:
        process.env.OCR_PROVIDER === "gemini" && process.env.OCR_LLM_API_KEY
          ? "gemini-vision"
          : "regex-local",
    },
  });
}
