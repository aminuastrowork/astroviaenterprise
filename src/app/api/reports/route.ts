import { NextResponse } from "next/server";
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
  return NextResponse.json(report);
}
