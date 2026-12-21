import { isTerminalStatus, type TicketPriority } from "./constants";

const PRIORITY_MULTIPLIER: Record<TicketPriority, number> = {
  CRITICAL: 0.25,
  HIGH: 0.5,
  MEDIUM: 1,
  LOW: 1.5,
};

/**
 * Compute SLA due timestamp from platform baseline hours and ticket priority.
 * Ensures a minimum 4-hour SLA floor even for CRITICAL cases.
 */
export function calculateSlaDueAt(
  platformSlaHours: number,
  priority: TicketPriority,
  fromDate: Date = new Date()
): Date {
  const safeBaseline = Math.max(4, platformSlaHours);
  const multiplier = PRIORITY_MULTIPLIER[priority] ?? 1;
  const effectiveHours = Math.max(4, Math.round(safeBaseline * multiplier));
  return new Date(fromDate.getTime() + effectiveHours * 3600_000);
}

/**
 * Returns true if an open ticket has passed its SLA deadline.
 * Resolved or closed tickets are evaluated against resolvedAt when available.
 */
export function isTicketOverdue(
  ticket: { status: string; slaDueAt: Date | string; resolvedAt?: Date | string | null },
  now: Date = new Date()
): boolean {
  const due = new Date(ticket.slaDueAt);
  if (isTerminalStatus(ticket.status)) {
    if (!ticket.resolvedAt) return false;
    return new Date(ticket.resolvedAt).getTime() > due.getTime();
  }
  return now.getTime() > due.getTime();
}

export function getResolutionHours(
  createdAt: Date | string,
  resolvedAt?: Date | string | null
): number | null {
  if (!resolvedAt) return null;
  const diffMs = new Date(resolvedAt).getTime() - new Date(createdAt).getTime();
  if (diffMs < 0) return 0;
  return Math.round((diffMs / 3600_000) * 10) / 10;
}
