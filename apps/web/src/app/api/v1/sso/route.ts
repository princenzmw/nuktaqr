import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ssoProviders } from "@nuktaqr/db";
import { getCurrentSession, encryptSecret } from "@/lib/auth";
import { z } from "zod";

const ssoSchema = z.object({
  protocol: z.enum(["oidc", "saml", "entra-id"]),
  issuerUrl: z.string().url(),
  clientId: z.string().min(2),
  clientSecret: z.string().optional(),
  scimSyncEnabled: z.boolean().default(false),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select({
      id: ssoProviders.id,
      protocol: ssoProviders.protocol,
      issuerUrl: ssoProviders.issuerUrl,
      clientId: ssoProviders.clientId,
      scimSyncEnabled: ssoProviders.scimSyncEnabled,
      createdAt: ssoProviders.createdAt,
    })
    .from(ssoProviders)
    .where(eq(ssoProviders.workspaceId, session.workspace.workspaceId));

  return NextResponse.json({ data: rows });
}

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = ssoSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const [created] = await db
    .insert(ssoProviders)
    .values({
      workspaceId: session.workspace.workspaceId,
      protocol: parsed.data.protocol,
      issuerUrl: parsed.data.issuerUrl,
      clientId: parsed.data.clientId,
      clientSecretEnc: parsed.data.clientSecret ? encryptSecret(parsed.data.clientSecret) : null,
      scimSyncEnabled: parsed.data.scimSyncEnabled,
    })
    .returning({
      id: ssoProviders.id,
      protocol: ssoProviders.protocol,
      issuerUrl: ssoProviders.issuerUrl,
      clientId: ssoProviders.clientId,
      scimSyncEnabled: ssoProviders.scimSyncEnabled,
    });

  return NextResponse.json({ data: created }, { status: 201 });
}
