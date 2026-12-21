import { describe, expect, it, vi } from "vitest";
import {
  escapeHtml,
  sendEmailSafe,
  sendTicketCreatedEmail,
  sendTicketReplyEmail,
  sendTicketStatusChangedEmail,
  sendWelcomeEmail,
  type EmailClientLike,
} from "@/lib/email";

function makeMockClient(
  impl?: () => Promise<{ data: { id: string } | null; error: { message: string } | null }>
): { client: EmailClientLike; sendSpy: ReturnType<typeof vi.fn> } {
  const sendSpy = vi.fn(
    impl ??
      (async () => ({
        data: { id: "re_test_123" },
        error: null,
      }))
  );
  return {
    client: { emails: { send: sendSpy } },
    sendSpy,
  };
}

describe("Resend Email Service", () => {
  it("escapes HTML special characters in user-supplied fields", () => {
    expect(escapeHtml(`<script>alert("xss") & 'test'</script>`)).toBe(
      "&lt;script&gt;alert(&quot;xss&quot;) &amp; &#39;test&#39;&lt;/script&gt;"
    );
  });

  it("skips sending cleanly when RESEND_API_KEY is unset", async () => {
    const prevKey = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;

    const result = await sendEmailSafe({
      to: "client@example.com",
      subject: "Test",
      html: "<p>Hello</p>",
      text: "Hello",
    });

    if (prevKey !== undefined) process.env.RESEND_API_KEY = prevKey;

    expect(result.sent).toBe(false);
    expect(result.skipped).toBe(true);
  });

  it("sends ticket created confirmation with escaped HTML", async () => {
    const { client, sendSpy } = makeMockClient();

    const result = await sendTicketCreatedEmail(
      {
        to: "fatima@example.com",
        customerName: "Fatima <VIP>",
        ticketId: "tkt_1",
        ticketNumber: "AST-2026-0010",
        platformName: "Google Account",
        affectedIdentifier: "fatima@gmail.com",
        summary: `Account hacked & "locked"`,
        slaDueAt: new Date("2026-12-20T12:00:00.000Z"),
      },
      client
    );

    expect(result).toEqual({ sent: true, skipped: false, id: "re_test_123" });
    expect(sendSpy).toHaveBeenCalledTimes(1);
    const payload = sendSpy.mock.calls[0][0];
    expect(payload.to).toEqual(["fatima@example.com"]);
    expect(payload.subject).toContain("AST-2026-0010");
    expect(payload.html).toContain("Fatima &lt;VIP&gt;");
    expect(payload.html).toContain("Account hacked &amp; &quot;locked&quot;");
  });

  it("sends status change email with external platform ref", async () => {
    const { client, sendSpy } = makeMockClient();

    const result = await sendTicketStatusChangedEmail(
      {
        to: "fatima@example.com",
        customerName: "Fatima",
        ticketId: "tkt_1",
        ticketNumber: "AST-2026-0010",
        platformName: "WhatsApp",
        previousStatus: "SUBMITTED",
        newStatus: "ESCALATED",
        externalCaseRef: "WA-9910",
      },
      client
    );

    expect(result.sent).toBe(true);
    const payload = sendSpy.mock.calls[0][0];
    expect(payload.subject).toContain("Escalated to Platform");
    expect(payload.html).toContain("WA-9910");
  });

  it("never emails INTERNAL staff comments", async () => {
    const { client, sendSpy } = makeMockClient();

    const result = await sendTicketReplyEmail(
      {
        to: "fatima@example.com",
        recipientName: "Fatima",
        authorName: "Agent Zainab",
        ticketId: "tkt_1",
        ticketNumber: "AST-2026-0010",
        platformName: "Instagram",
        visibility: "INTERNAL",
        replyExcerpt: "Internal escalation notes only",
        recipientIsStaff: false,
      },
      client
    );

    expect(result).toEqual({
      sent: false,
      skipped: true,
      reason: "Internal comments are never emailed",
    });
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it("sends PUBLIC reply emails and links staff to /dashboard/tickets", async () => {
    const { client, sendSpy } = makeMockClient();

    const result = await sendTicketReplyEmail(
      {
        to: "agent1@astrovia.local",
        recipientName: "Zainab",
        authorName: "Fatima",
        ticketId: "tkt_1",
        ticketNumber: "AST-2026-0010",
        platformName: "TikTok",
        visibility: "PUBLIC",
        replyExcerpt: "Uploaded my ownership confirmation PDF.",
        recipientIsStaff: true,
      },
      client
    );

    expect(result.sent).toBe(true);
    const payload = sendSpy.mock.calls[0][0];
    expect(payload.html).toContain("/dashboard/tickets/tkt_1");
  });

  it("handles Resend API errors gracefully without throwing", async () => {
    const { client } = makeMockClient(async () => ({
      data: null,
      error: { message: "Domain not verified" },
    }));

    const result = await sendEmailSafe(
      {
        to: "client@example.com",
        subject: "Test",
        html: "<p>Test</p>",
        text: "Test",
      },
      client
    );

    expect(result).toEqual({
      sent: false,
      skipped: false,
      reason: "Domain not verified",
    });
  });

  it("sends welcome greeting email for new customers and staff onboarding", async () => {
    const { client, sendSpy } = makeMockClient();

    const customerRes = await sendWelcomeEmail(
      {
        to: "amina@example.com",
        name: "Amina <New>",
        role: "CUSTOMER",
      },
      client
    );
    expect(customerRes.sent).toBe(true);
    const custPayload = sendSpy.mock.calls[0][0];
    expect(custPayload.subject).toContain("Welcome to Astrovia Enterprise");
    expect(custPayload.html).toContain("Amina &lt;New&gt;");
    expect(custPayload.html).toContain("/portal");

    const staffRes = await sendWelcomeEmail(
      {
        to: "agent@astrovia.local",
        name: "Ibrahim",
        role: "AGENT",
      },
      client
    );
    expect(staffRes.sent).toBe(true);
    const staffPayload = sendSpy.mock.calls[1][0];
    expect(staffPayload.subject).toContain("Operations Desk");
    expect(staffPayload.html).toContain("Recovery Specialist");
    expect(staffPayload.html).toContain("/admin/login");
  });
});
