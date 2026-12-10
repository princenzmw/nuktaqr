import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, formSubmissions, qrCodes } from "@nuktaqr/db";
import { getCurrentSession } from "@/lib/auth";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select({
      id: formSubmissions.id,
      qrCodeId: formSubmissions.qrCodeId,
      qrName: qrCodes.name,
      solutionType: qrCodes.solutionType,
      rating: formSubmissions.rating,
      answers: formSubmissions.answers,
      submittedAt: formSubmissions.submittedAt,
    })
    .from(formSubmissions)
    .innerJoin(qrCodes, eq(formSubmissions.qrCodeId, qrCodes.id))
    .where(eq(qrCodes.workspaceId, session.workspace.workspaceId))
    .orderBy(desc(formSubmissions.submittedAt))
    .limit(500);

  return NextResponse.json({ data: rows });
}
