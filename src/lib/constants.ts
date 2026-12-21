export const USER_ROLES = ["CUSTOMER", "AGENT", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const TICKET_STATUSES = [
  "SUBMITTED",
  "TRIAGED",
  "IN_PROGRESS",
  "ESCALATED",
  "AWAITING_CLIENT",
  "RESOLVED",
  "CLOSED",
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const ISSUE_TYPES = [
  "HACKED",
  "DISABLED",
  "LOCKED_2FA",
  "IMPERSONATION",
  "SUSPENDED",
  "ACCESS_LOSS",
  "OTHER",
] as const;
export type IssueType = (typeof ISSUE_TYPES)[number];

export const PLATFORM_CATEGORIES = [
  "EMAIL",
  "SOCIAL",
  "MESSAGING",
  "CLOUD",
  "OTHER",
] as const;
export type PlatformCategory = (typeof PLATFORM_CATEGORIES)[number];

export const COMMENT_VISIBILITIES = ["PUBLIC", "INTERNAL"] as const;
export type CommentVisibility = (typeof COMMENT_VISIBILITIES)[number];

export const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_CURRENCIES = ["NGN", "USD", "GBP", "EUR"] as const;
export type PaymentCurrency = (typeof PAYMENT_CURRENCIES)[number];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: "Pending",
  PAID: "Paid",
  FAILED: "Failed",
  REFUNDED: "Refunded",
};

export const STATUS_LABELS: Record<TicketStatus, string> = {
  SUBMITTED: "Submitted",
  TRIAGED: "Triaged",
  IN_PROGRESS: "In Progress",
  ESCALATED: "Escalated to Platform",
  AWAITING_CLIENT: "Awaiting Client",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  CRITICAL: "Critical",
};

export const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  HACKED: "Compromised / Hacked",
  DISABLED: "Account Disabled",
  LOCKED_2FA: "2FA / Verification Lockout",
  IMPERSONATION: "Impersonation Report",
  SUSPENDED: "Suspended / Policy Hold",
  ACCESS_LOSS: "Lost Recovery Access",
  OTHER: "Other Recovery Issue",
};

export const CATEGORY_LABELS: Record<PlatformCategory, string> = {
  EMAIL: "Email & Identity",
  SOCIAL: "Social Media",
  MESSAGING: "Messaging",
  CLOUD: "Cloud & Ecosystem",
  OTHER: "Other Service",
};

export function isTerminalStatus(status: string): boolean {
  return status === "RESOLVED" || status === "CLOSED";
}

export interface IntakeFieldDefinition {
  key: string;
  label: string;
  type: "text" | "email" | "url" | "select";
  placeholder?: string;
  required?: boolean;
  options?: string[];
  helpText?: string;
}

export function parseIntakeFields(json: string): IntakeFieldDefinition[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function parseJsonRecord(json: string): Record<string, string> {
  try {
    const parsed = JSON.parse(json);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (v !== null && v !== undefined) {
          out[k] = String(v);
        }
      }
      return out;
    }
    return {};
  } catch {
    return {};
  }
}
