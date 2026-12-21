import { describe, expect, it } from "vitest";
import { buildTicketsCsv, escapeCsvCell } from "@/lib/csv";
import { canAccessTicket, canViewComment, isAdminRole, isStaffRole } from "@/lib/rbac";
import { calculateSlaDueAt, getResolutionHours, isTicketOverdue } from "@/lib/sla";
import { containsSensitiveSecret, createTicketSchema } from "@/lib/validators";

describe("Security & Validation Guardrails", () => {
  it("flags password and 2FA secret disclosures in ticket narratives", () => {
    expect(containsSensitiveSecret("My password is: SecretValue123")).toBe(true);
    expect(containsSensitiveSecret("backup code: 8821-9912")).toBe(true);
    expect(containsSensitiveSecret("2FA secret=JBSWY3DPEHPK3PXP")).toBe(true);
    expect(
      containsSensitiveSecret(
        "Account lost access at 02:00 UTC after unrecognized login email from Google."
      )
    ).toBe(false);
  });

  it("rejects tickets containing passwords via createTicketSchema", () => {
    const res = createTicketSchema.safeParse({
      platformId: "plat_1",
      issueType: "HACKED",
      affectedIdentifier: "user@gmail.com",
      priority: "HIGH",
      summary: "Google account hacked yesterday",
      description: "My password is: MyOldPassword123 and attacker changed recovery phone.",
      platformData: {},
    });
    expect(res.success).toBe(false);
  });

  it("accepts clean recovery ticket payloads", () => {
    const res = createTicketSchema.safeParse({
      platformId: "plat_1",
      issueType: "HACKED",
      affectedIdentifier: "@creator_handle",
      priority: "HIGH",
      summary: "Instagram creator account compromised",
      description:
        "Received a suspicious notification at 14:10 UTC and lost login access within 5 minutes.",
      platformData: { accountType: "Creator" },
    });
    expect(res.success).toBe(true);
  });
});

describe("RBAC Isolation", () => {
  it("restricts customer access to own tickets and public comments only", () => {
    const customerA = { id: "cust-a", role: "CUSTOMER" as const };
    const ticketB = { customerId: "cust-b" };
    const ticketA = { customerId: "cust-a" };

    expect(canAccessTicket(customerA, ticketA)).toBe(true);
    expect(canAccessTicket(customerA, ticketB)).toBe(false);
    expect(canViewComment(customerA, { visibility: "PUBLIC" })).toBe(true);
    expect(canViewComment(customerA, { visibility: "INTERNAL" })).toBe(false);
  });

  it("allows staff to view all tickets and internal notes while restricting admin actions", () => {
    const agent = { id: "agent-1", role: "AGENT" as const };
    const admin = { id: "admin-1", role: "ADMIN" as const };

    expect(isStaffRole(agent.role)).toBe(true);
    expect(isAdminRole(agent.role)).toBe(false);
    expect(isAdminRole(admin.role)).toBe(true);
    expect(canAccessTicket(agent, { customerId: "cust-b" })).toBe(true);
    expect(canViewComment(agent, { visibility: "INTERNAL" })).toBe(true);
  });
});

describe("SLA & CSV Export", () => {
  it("computes priority-scaled SLA deadlines and overdue status", () => {
    const start = new Date("2026-12-01T00:00:00.000Z");
    const criticalDue = calculateSlaDueAt(48, "CRITICAL", start);
    expect(criticalDue.toISOString()).toBe("2026-12-01T12:00:00.000Z");

    const openOverdue = isTicketOverdue(
      { status: "IN_PROGRESS", slaDueAt: criticalDue, resolvedAt: null },
      new Date("2026-12-01T13:00:00.000Z")
    );
    expect(openOverdue).toBe(true);

    const resolvedOnTime = isTicketOverdue(
      {
        status: "RESOLVED",
        slaDueAt: criticalDue,
        resolvedAt: new Date("2026-12-01T10:00:00.000Z"),
      },
      new Date("2026-12-02T00:00:00.000Z")
    );
    expect(resolvedOnTime).toBe(false);
    expect(
      getResolutionHours(start, new Date("2026-12-01T06:30:00.000Z"))
    ).toBe(6.5);
  });

  it("neutralizes spreadsheet formula injection in CSV cells", () => {
    expect(escapeCsvCell("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
    expect(escapeCsvCell("+123456")).toBe("'+123456");
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');

    const csv = buildTicketsCsv([
      {
        ticketNumber: "AST-2026-0001",
        platformName: "Google Account",
        issueType: "HACKED",
        affectedIdentifier: "=evil@gmail.com",
        priority: "CRITICAL",
        status: "ESCALATED",
        customerName: "Fatima",
        customerEmail: "fatima@example.com",
        agentName: null,
        externalCaseRef: "GOOG-1",
        slaDueAt: "2026-12-01T12:00:00.000Z",
        resolvedAt: null,
        createdAt: "2026-12-01T00:00:00.000Z",
      },
    ]);

    expect(csv).toContain("Ticket Number,Platform,Issue Type");
    expect(csv).toContain("'=evil@gmail.com");
  });
});
