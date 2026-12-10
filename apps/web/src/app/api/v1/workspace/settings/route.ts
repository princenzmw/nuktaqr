import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, workspaces } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { z } from "zod";

const adsSchema = z.object({
  ga4MeasurementId: z.string().max(40).optional(),
  metaPixelId: z.string().max(40).optional(),
  googleTagManagerId: z.string().max(40).optional(),
  cookieBannerEnabled: z.boolean().optional(),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, session.workspace.workspaceId))
    .limit(1);

  return NextResponse.json({ adsAnalyticsConfig: ws?.adsAnalyticsConfig ?? {} });
}

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = adsSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const [updated] = await db
    .update(workspaces)
    .set({ adsAnalyticsConfig: parsed.data })
    .where(eq(workspaces.id, session.workspace.workspaceId))
    .returning();

  return NextResponse.json({ adsAnalyticsConfig: updated?.adsAnalyticsConfig ?? {} });
}
