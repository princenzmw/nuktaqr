import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, workspaces } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { z } from "zod";

const whiteLabelSchema = z.object({
  brandName: z.string().max(100).optional(),
  logoUrl: z.string().url().optional().or(z.literal("")),
  primaryColor: z.string().max(20).optional(),
  hidePoweredBy: z.boolean().optional(),
  customSmtp: z
    .object({
      host: z.string().min(1),
      port: z.number().int().positive(),
      user: z.string(),
      fromEmail: z.string().email(),
    })
    .optional(),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, session.workspace.workspaceId))
    .limit(1);

  return NextResponse.json({ whiteLabelConfig: ws?.whiteLabelConfig ?? {} });
}

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = whiteLabelSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const [updated] = await db
    .update(workspaces)
    .set({ whiteLabelConfig: parsed.data })
    .where(eq(workspaces.id, session.workspace.workspaceId))
    .returning();

  return NextResponse.json({ whiteLabelConfig: updated?.whiteLabelConfig ?? {} });
}
