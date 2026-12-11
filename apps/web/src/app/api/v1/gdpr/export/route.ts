import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, qrCodes, contacts, folders, customDomains, auditLogs } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const wsId = session.workspace.workspaceId;
  const [wsQrs, wsContacts, wsFolders, wsDomains, wsAudit] = await Promise.all([
    db.select().from(qrCodes).where(eq(qrCodes.workspaceId, wsId)),
    db.select().from(contacts).where(eq(contacts.workspaceId, wsId)),
    db.select().from(folders).where(eq(folders.workspaceId, wsId)),
    db.select().from(customDomains).where(eq(customDomains.workspaceId, wsId)),
    db.select().from(auditLogs).where(eq(auditLogs.workspaceId, wsId)),
  ]);

  const bundle = {
    exportedAt: new Date().toISOString(),
    user: session.user,
    workspace: session.workspace,
    folders: wsFolders,
    qrCodes: wsQrs,
    contacts: wsContacts,
    customDomains: wsDomains,
    auditLogs: wsAudit,
  };

  return new NextResponse(JSON.stringify(bundle, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="nuktaqr-gdpr-export.json"',
    },
  });
}
