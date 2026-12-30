import { NextResponse } from "next/server";
import {
  buildAppleWalletDeferredPass,
  buildGoogleWalletSaveUrl,
  buildSignedAppleWalletPkpass,
  isAppleWalletConfigured,
} from "@/lib/wallet";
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

  if (isAppleWalletConfigured()) {
    try {
      const pkpass = buildSignedAppleWalletPkpass(parsed.data);
      const safeName = parsed.data.serialNumber.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64) || "pass";
      return new NextResponse(Buffer.from(pkpass), {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.apple.pkpass",
          "Content-Disposition": `attachment; filename="${safeName}.pkpass"`,
        },
      });
    } catch (err) {
      console.error("Apple Wallet signing failed:", err);
      return NextResponse.json(
        { error: "Apple Wallet pass signing failed. Check certificate configuration." },
        { status: 500 }
      );
    }
  }

  const result = buildAppleWalletDeferredPass(parsed.data);
  return NextResponse.json(result);
}
