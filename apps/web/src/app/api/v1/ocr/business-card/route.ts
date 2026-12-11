import { NextResponse } from "next/server";
import { db, contacts } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { extractBusinessCardWithVision } from "@/lib/ocr-vision";
import { checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { z } from "zod";

const schema = z
  .object({
    rawText: z.string().optional(),
    imageBase64: z.string().optional(),
    mimeType: z.string().optional(),
    saveToContacts: z.boolean().default(false),
  })
  .refine((d) => Boolean(d.rawText?.trim() || d.imageBase64?.trim()), {
    message: "Provide either rawText or imageBase64",
  });

export async function POST(req: Request) {
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "local";
  const rl = await checkRateLimit(`ocr:${ip}`, 20, 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const extracted = await extractBusinessCardWithVision(parsed.data);

  if (parsed.data.saveToContacts) {
    const session = await getCurrentSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const [saved] = await db
      .insert(contacts)
      .values({
        workspaceId: session.workspace.workspaceId,
        source: extracted.provider === "gemini-vision" ? "ocr-vision" : "ocr-reader",
        fullName: extracted.fullName || "Scanned Card",
        email: extracted.email ?? null,
        phone: extracted.phone ?? null,
        company: extracted.company ?? null,
        jobTitle: extracted.jobTitle ?? null,
        notes: extracted.website ? `Website: ${extracted.website}` : null,
      })
      .returning();

    return NextResponse.json(
      { data: extracted, savedContact: saved },
      { status: 201, headers: rateLimitHeaders(rl) }
    );
  }

  return NextResponse.json({ data: extracted }, { headers: rateLimitHeaders(rl) });
}
