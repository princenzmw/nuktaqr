import { NextResponse } from "next/server";
import { getFieldsForSolution } from "@nuktaqr/solutions";
import { toCsv } from "@/lib/csv";

export async function GET(req: Request) {
  const solutionType = new URL(req.url).searchParams.get("solutionType") || "digital-business-card";
  const fields = getFieldsForSolution(solutionType);
  const headers = ["name", "slug", ...fields.map((f) => f.key)];
  const sampleRow: Record<string, string> = {
    name: `Sample ${solutionType} 1`,
    slug: "",
  };
  for (const f of fields) {
    sampleRow[f.key] = f.placeholder ?? "";
  }

  const csv = toCsv(headers, [sampleRow]);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="nuktaqr-bulk-${solutionType}.csv"`,
    },
  });
}
