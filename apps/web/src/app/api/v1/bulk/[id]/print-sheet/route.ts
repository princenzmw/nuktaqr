import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, qrCodes } from "@nuktaqr/db";
import {
  PRINT_SHEET_PRESETS,
  isPrintSheetPresetName,
  renderBulkPrintSheetPdf,
} from "@nuktaqr/qr-engine";
import { getCurrentSession } from "@/lib/auth";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const url = new URL(req.url);
  const presetParam = url.searchParams.get("preset")?.trim();
  if (presetParam && !isPrintSheetPresetName(presetParam)) {
    return NextResponse.json(
      {
        error: `Unknown print-sheet preset: ${presetParam}. Valid presets: ${Object.keys(PRINT_SHEET_PRESETS).join(", ")}`,
      },
      { status: 400 }
    );
  }
  const cols = Number(url.searchParams.get("cols") ?? 3);
  const rows = Number(url.searchParams.get("rows") ?? 4);
  const shortBase = (process.env.NEXT_PUBLIC_SHORT_DOMAIN ?? "http://localhost:8787").replace(/\/+$/, "");

  const items = await db
    .select()
    .from(qrCodes)
    .where(and(eq(qrCodes.bulkBatchId, id), eq(qrCodes.workspaceId, session.workspace.workspaceId)));

  if (items.length === 0) {
    return NextResponse.json({ error: "No QR codes found for batch" }, { status: 404 });
  }

  const pdfBytes = renderBulkPrintSheetPdf(
    items.map((qr) => ({
      label: `${qr.name} (/${qr.slug})`,
      data: `${shortBase}/${qr.slug}`,
    })),
    presetParam && isPrintSheetPresetName(presetParam)
      ? { preset: presetParam }
      : { columns: cols, rows }
  );

  return new NextResponse(Buffer.from(pdfBytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="nuktaqr-print-sheet-${id.slice(0, 8)}.pdf"`,
    },
  });
}
