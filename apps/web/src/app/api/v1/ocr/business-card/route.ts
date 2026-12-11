import { NextResponse } from "next/server";
import { db, contacts } from "@nuktaqr/db";
import { parseBusinessCardText } from "@nuktaqr/ocr";
import { getCurrentSession } from "@/lib/auth";
import { z } from "zod";

const schema = z.object({
  rawText: z.string().min(1),
  saveToContacts: z.boolean().default(false),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const extracted = parseBusinessCardText(parsed.data.rawText);

  if (parsed.data.saveToContacts) {
    const session = await getCurrentSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const [saved] = await db
      .insert(contacts)
      .values({
        workspaceId: session.workspace.workspaceId,
        source: "ocr-reader",
        fullName: extracted.fullName || "Scanned Card",
        email: extracted.email ?? null,
        phone: extracted.phone ?? null,
        company: extracted.company ?? null,
        jobTitle: extracted.jobTitle ?? null,
        notes: extracted.website ? `Website: ${extracted.website}` : null,
      })
      .returning();

    return NextResponse.json({ data: extracted, savedContact: saved }, { status: 201 });
  }

  return NextResponse.json({ data: extracted });
}
