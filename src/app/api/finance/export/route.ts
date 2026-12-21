import { NextResponse } from "next/server";
import { buildFinanceCsv } from "@/lib/csv";
import { generateFinanceReport, parseFinanceFilters } from "@/lib/payments";
import { requireApiAdmin } from "@/lib/rbac";

export async function GET(request: Request) {
  const adminCheck = await requireApiAdmin();
  if (adminCheck.error) return adminCheck.error;

  const url = new URL(request.url);
  const paramsObj: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    paramsObj[key] = value;
  });

  const filters = parseFinanceFilters(paramsObj);
  const report = await generateFinanceReport(filters);
  const csv = buildFinanceCsv(report.rows);

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="astrovia-finance-ledger-${stamp}.csv"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
