import { NextResponse } from "next/server";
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
  return NextResponse.json(report);
}
