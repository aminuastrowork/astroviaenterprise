import { NextResponse } from "next/server";
import { buildTicketsCsv } from "@/lib/csv";
import { requireApiStaff } from "@/lib/rbac";
import { generateTicketReport, parseReportFilters } from "@/lib/reports";

export async function GET(request: Request) {
  const staffCheck = await requireApiStaff();
  if (staffCheck.error) return staffCheck.error;

  const url = new URL(request.url);
  const paramsObj: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    paramsObj[key] = value;
  });

  const filters = parseReportFilters(paramsObj);
  const report = await generateTicketReport(filters);
  const csv = buildTicketsCsv(report.rows);

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="astrovia-recovery-report-${stamp}.csv"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
