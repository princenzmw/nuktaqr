import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, customDomains, auditLogs } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";
import { z } from "zod";

const addDomainSchema = z.object({
  hostname: z
    .string()
    .min(4)
    .max(253)
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, "Must be a valid domain or subdomain"),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select()
    .from(customDomains)
    .where(eq(customDomains.workspaceId, session.workspace.workspaceId))
    .orderBy(desc(customDomains.createdAt));

  return NextResponse.json({
    data: rows,
    cnameTarget: "q.nzamuwe.com",
    cloudflareConfigured: Boolean(
      process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ZONE_ID
    ),
  });
}

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = addDomainSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const hostname = parsed.data.hostname.toLowerCase().trim();
  let cfHostnameId: string | null = null;
  let sslStatus = "pending_cname";

  const cfToken = process.env.CLOUDFLARE_API_TOKEN;
  const cfZone = process.env.CLOUDFLARE_ZONE_ID;
  if (cfToken && cfZone) {
    const cfRes = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${cfZone}/custom_hostnames`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          hostname,
          ssl: { method: "http", type: "dv" },
        }),
      }
    ).catch(() => null);

    if (cfRes?.ok) {
      const cfJson = (await cfRes.json()) as { result?: { id?: string; ssl?: { status?: string } } };
      cfHostnameId = cfJson.result?.id ?? null;
      sslStatus = cfJson.result?.ssl?.status ?? "pending_validation";
    }
  }

  const [created] = await db
    .insert(customDomains)
    .values({
      workspaceId: session.workspace.workspaceId,
      hostname,
      cloudflareHostnameId: cfHostnameId,
      status: "pending",
      sslStatus,
    })
    .returning();

  await db.insert(auditLogs).values({
    workspaceId: session.workspace.workspaceId,
    actorUserId: session.user.id,
    action: "domain.added",
    resourceType: "custom_domain",
    resourceId: created?.id ?? null,
    metadata: { hostname },
  });

  return NextResponse.json(
    {
      data: created,
      dnsInstruction: `Create a CNAME record pointing ${hostname} -> q.nzamuwe.com`,
    },
    { status: 201 }
  );
}
