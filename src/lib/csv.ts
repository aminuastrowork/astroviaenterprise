import {
  ISSUE_TYPE_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type IssueType,
  type TicketPriority,
  type TicketStatus,
} from "./constants";
import { getResolutionHours, isTicketOverdue } from "./sla";

const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

/**
 * Neutralize spreadsheet formula injection and apply RFC 4180 CSV quoting.
 */
export function escapeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  let value = String(raw);
  if (value.length > 0 && FORMULA_PREFIXES.some((prefix) => value.startsWith(prefix))) {
    value = `'${value}`;
  }
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export interface CsvTicketRow {
  ticketNumber: string;
  platformName: string;
  issueType: string;
  affectedIdentifier: string;
  priority: string;
  status: string;
  customerName: string;
  customerEmail: string;
  agentName: string | null;
  externalCaseRef: string | null;
  slaDueAt: Date | string;
  resolvedAt: Date | string | null;
  createdAt: Date | string;
}

export function buildTicketsCsv(rows: CsvTicketRow[], now: Date = new Date()): string {
  const headers = [
    "Ticket Number",
    "Platform",
    "Issue Type",
    "Affected Identifier",
    "Priority",
    "Status",
    "Customer Name",
    "Customer Email",
    "Assigned Agent",
    "External Case Ref",
    "Created At (UTC)",
    "SLA Due At (UTC)",
    "Resolved At (UTC)",
    "Resolution Hours",
    "SLA Overdue",
  ];

  const lines = [headers.map(escapeCsvCell).join(",")];

  for (const row of rows) {
    const resHours = getResolutionHours(row.createdAt, row.resolvedAt);
    const overdue = isTicketOverdue(
      { status: row.status, slaDueAt: row.slaDueAt, resolvedAt: row.resolvedAt },
      now
    );

    const cells = [
      row.ticketNumber,
      row.platformName,
      ISSUE_TYPE_LABELS[row.issueType as IssueType] ?? row.issueType,
      row.affectedIdentifier,
      PRIORITY_LABELS[row.priority as TicketPriority] ?? row.priority,
      STATUS_LABELS[row.status as TicketStatus] ?? row.status,
      row.customerName,
      row.customerEmail,
      row.agentName ?? "Unassigned",
      row.externalCaseRef ?? "",
      new Date(row.createdAt).toISOString(),
      new Date(row.slaDueAt).toISOString(),
      row.resolvedAt ? new Date(row.resolvedAt).toISOString() : "",
      resHours !== null ? resHours.toString() : "",
      overdue ? "YES" : "NO",
    ];
    lines.push(cells.map(escapeCsvCell).join(","));
  }

  return lines.join("\r\n");
}

export interface CsvFinanceRow {
  reference: string;
  ticketNumber: string;
  platformName: string;
  customerName: string;
  customerEmail: string;
  description: string;
  provider: string;
  providerRef: string | null;
  currency: string;
  amountFormatted: string;
  status: string;
  paidAt: string | null;
  createdAt: string;
}

export function buildFinanceCsv(rows: CsvFinanceRow[]): string {
  const headers = [
    "Payment Reference",
    "Ticket Number",
    "Platform",
    "Customer Name",
    "Customer Email",
    "Description",
    "Provider",
    "Provider Ref",
    "Currency",
    "Amount",
    "Status",
    "Paid At (UTC)",
    "Created At (UTC)",
  ];

  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    const cells = [
      row.reference,
      row.ticketNumber,
      row.platformName,
      row.customerName,
      row.customerEmail,
      row.description,
      row.provider,
      row.providerRef ?? "",
      row.currency,
      row.amountFormatted,
      row.status,
      row.paidAt ?? "",
      row.createdAt,
    ];
    lines.push(cells.map(escapeCsvCell).join(","));
  }
  return lines.join("\r\n");
}
