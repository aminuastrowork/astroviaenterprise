import { prisma } from "./db";
import { isTerminalStatus } from "./constants";
import { getResolutionHours, isTicketOverdue } from "./sla";

export interface ReportFilters {
  from?: string;
  to?: string;
  platformId?: string;
  status?: string;
  priority?: string;
  issueType?: string;
  assignedAgentId?: string;
}

export function parseReportFilters(
  params: Record<string, string | string[] | undefined>
): ReportFilters {
  const first = (v: string | string[] | undefined) =>
    Array.isArray(v) ? v[0] : v;
  const clean = (v?: string) => (v && v.trim() !== "" && v !== "ALL" ? v.trim() : undefined);

  return {
    from: clean(first(params.from)),
    to: clean(first(params.to)),
    platformId: clean(first(params.platformId)),
    status: clean(first(params.status)),
    priority: clean(first(params.priority)),
    issueType: clean(first(params.issueType)),
    assignedAgentId: clean(first(params.assignedAgentId)),
  };
}

export async function generateTicketReport(filters: ReportFilters) {
  const where: Record<string, unknown> = {};

  if (filters.platformId) where.platformId = filters.platformId;
  if (filters.status) where.status = filters.status;
  if (filters.priority) where.priority = filters.priority;
  if (filters.issueType) where.issueType = filters.issueType;
  if (filters.assignedAgentId) {
    where.assignedAgentId =
      filters.assignedAgentId === "UNASSIGNED" ? null : filters.assignedAgentId;
  }

  if (filters.from || filters.to) {
    const createdAt: Record<string, Date> = {};
    if (filters.from) {
      const fromDate = new Date(`${filters.from}T00:00:00.000Z`);
      if (!Number.isNaN(fromDate.getTime())) createdAt.gte = fromDate;
    }
    if (filters.to) {
      const toDate = new Date(`${filters.to}T23:59:59.999Z`);
      if (!Number.isNaN(toDate.getTime())) createdAt.lte = toDate;
    }
    if (Object.keys(createdAt).length > 0) {
      where.createdAt = createdAt;
    }
  }

  const tickets = await prisma.ticket.findMany({
    where,
    include: {
      platform: { select: { id: true, name: true, slug: true, category: true } },
      customer: { select: { id: true, name: true, email: true } },
      assignedAgent: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const now = new Date();
  let openCount = 0;
  let resolvedCount = 0;
  let overdueOpenCount = 0;
  let slaBreachedTotal = 0;
  const resolutionHoursList: number[] = [];

  const byPlatformMap = new Map<
    string,
    { platformId: string; platformName: string; total: number; resolved: number; open: number; overdue: number }
  >();
  const byIssueMap = new Map<string, { issueType: string; total: number }>();
  const byStatusMap = new Map<string, { status: string; total: number }>();

  for (const t of tickets) {
    const terminal = isTerminalStatus(t.status);
    const overdue = isTicketOverdue(t, now);
    if (terminal) {
      resolvedCount += 1;
      const hours = getResolutionHours(t.createdAt, t.resolvedAt);
      if (hours !== null) resolutionHoursList.push(hours);
    } else {
      openCount += 1;
      if (overdue) overdueOpenCount += 1;
    }
    if (overdue) slaBreachedTotal += 1;

    const pEntry = byPlatformMap.get(t.platform.id) ?? {
      platformId: t.platform.id,
      platformName: t.platform.name,
      total: 0,
      resolved: 0,
      open: 0,
      overdue: 0,
    };
    pEntry.total += 1;
    if (terminal) pEntry.resolved += 1;
    else pEntry.open += 1;
    if (overdue) pEntry.overdue += 1;
    byPlatformMap.set(t.platform.id, pEntry);

    const iEntry = byIssueMap.get(t.issueType) ?? { issueType: t.issueType, total: 0 };
    iEntry.total += 1;
    byIssueMap.set(t.issueType, iEntry);

    const sEntry = byStatusMap.get(t.status) ?? { status: t.status, total: 0 };
    sEntry.total += 1;
    byStatusMap.set(t.status, sEntry);
  }

  const totalCount = tickets.length;
  const resolutionRatePct =
    totalCount > 0 ? Math.round((resolvedCount / totalCount) * 1000) / 10 : 0;
  const avgResolutionHours =
    resolutionHoursList.length > 0
      ? Math.round(
          (resolutionHoursList.reduce((acc, n) => acc + n, 0) /
            resolutionHoursList.length) *
            10
        ) / 10
      : null;

  return {
    generatedAt: now.toISOString(),
    summary: {
      totalCount,
      openCount,
      resolvedCount,
      overdueOpenCount,
      slaBreachedTotal,
      resolutionRatePct,
      avgResolutionHours,
    },
    byPlatform: Array.from(byPlatformMap.values()).sort((a, b) => b.total - a.total),
    byIssueType: Array.from(byIssueMap.values()).sort((a, b) => b.total - a.total),
    byStatus: Array.from(byStatusMap.values()).sort((a, b) => b.total - a.total),
    rows: tickets.map((t) => ({
      id: t.id,
      ticketNumber: t.ticketNumber,
      platformId: t.platform.id,
      platformName: t.platform.name,
      issueType: t.issueType,
      affectedIdentifier: t.affectedIdentifier,
      priority: t.priority,
      status: t.status,
      summary: t.summary,
      customerName: t.customer.name,
      customerEmail: t.customer.email,
      agentName: t.assignedAgent?.name ?? null,
      externalCaseRef: t.externalCaseRef,
      slaDueAt: t.slaDueAt.toISOString(),
      resolvedAt: t.resolvedAt ? t.resolvedAt.toISOString() : null,
      createdAt: t.createdAt.toISOString(),
      isOverdue: isTicketOverdue(t, now),
    })),
  };
}
