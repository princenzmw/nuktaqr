import { NextResponse } from "next/server";
import { buildGoogleWalletSaveUrl, buildAppleWalletDeferredPass } from "@/lib/wallet";
import { z } from "zod";

const schema = z.object({
  provider: z.enum(["google", "apple"]),
  serialNumber: z.string().min(1),
  fullName: z.string().min(1),
  jobTitle: z.string().optional(),
  company: z.string().optional(),
  qrUrl: z.string().url(),
  accentHex: z.string().optional(),
  passType: z.enum(["business-card", "event-ticket"]).optional(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.provider === "google") {
    const result = buildGoogleWalletSaveUrl(parsed.data);
    return NextResponse.json(result);
  }

  const result = buildAppleWalletDeferredPass(parsed.data);
  return NextResponse.json(result);
}
