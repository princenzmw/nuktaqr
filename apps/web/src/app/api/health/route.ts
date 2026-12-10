import { NextResponse } from "next/server";
import { QR_SOLUTIONS } from "@nuktaqr/solutions";

export async function GET() {
  return NextResponse.json({
    service: "nuktaqr-web",
    status: "ok",
    solutionsCount: QR_SOLUTIONS.length,
    timestamp: new Date().toISOString(),
  });
}
