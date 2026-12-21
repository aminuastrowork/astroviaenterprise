import { Resend } from "resend";
import { STATUS_LABELS, type TicketStatus, type UserRole } from "./constants";

export interface EmailSendResult {
  sent: boolean;
  skipped: boolean;
  id?: string;
  reason?: string;
}

export interface EmailClientLike {
  emails: {
    send(payload: {
      from: string;
      to: string[];
      subject: string;
      html: string;
      text: string;
    }): Promise<{ data: { id: string } | null; error: { message: string } | null }>;
  };
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getAppBaseUrl(): string {
  const base = process.env.APP_BASE_URL?.trim() || "http://localhost:3000";
  return base.replace(/\/+$/, "");
}

function getEmailFrom(): string {
  return (
    process.env.EMAIL_FROM?.trim() ||
    "Astrovia Support <onboarding@resend.dev>"
  );
}

function renderEmailShell(input: {
  title: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="background:#4f46e5;padding:18px 24px;color:#ffffff;">
          <div style="font-size:16px;font-weight:700;">Astrovia Enterprise</div>
          <div style="font-size:12px;opacity:0.9;">Support &amp; Account Recovery Portal</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <h1 style="margin:0 0 12px;font-size:18px;color:#0f172a;">${escapeHtml(input.title)}</h1>
          <div style="font-size:14px;line-height:1.6;color:#334155;">${input.bodyHtml}</div>
          <div style="margin-top:24px;">
            <a href="${escapeHtml(input.ctaUrl)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:8px;">
              ${escapeHtml(input.ctaLabel)}
            </a>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:14px 24px;background:#f1f5f9;font-size:11px;color:#64748b;">
          Security reminder: Astrovia Enterprise will never ask for your password, PIN, or 2FA backup codes via email.
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendEmailSafe(
  input: {
    to: string;
    subject: string;
    html: string;
    text: string;
  },
  clientOverride?: EmailClientLike
): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!clientOverride && !apiKey) {
    return {
      sent: false,
      skipped: true,
      reason: "RESEND_API_KEY not configured",
    };
  }

  try {
    const client: EmailClientLike = clientOverride ?? new Resend(apiKey);
    const { data, error } = await client.emails.send({
      from: getEmailFrom(),
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    });

    if (error) {
      console.error("[Astrovia Email] Resend API error:", error.message);
      return { sent: false, skipped: false, reason: error.message };
    }

    return { sent: true, skipped: false, id: data?.id };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown email error";
    console.error("[Astrovia Email] Delivery failed:", message);
    return { sent: false, skipped: false, reason: message };
  }
}

export async function sendTicketCreatedEmail(
  input: {
    to: string;
    customerName: string;
    ticketId: string;
    ticketNumber: string;
    platformName: string;
    affectedIdentifier: string;
    summary: string;
    slaDueAt: Date;
  },
  clientOverride?: EmailClientLike
): Promise<EmailSendResult> {
  const portalUrl = `${getAppBaseUrl()}/portal/tickets/${input.ticketId}`;
  const slaLabel = input.slaDueAt.toUTCString();
  const subject = `[${input.ticketNumber}] Recovery Ticket Received — ${input.platformName}`;

  const bodyHtml = `
    <p>Hello ${escapeHtml(input.customerName)},</p>
    <p>Your account recovery ticket has been logged with Astrovia Enterprise.</p>
    <ul style="padding-left:18px;margin:12px 0;">
      <li><strong>Ticket:</strong> ${escapeHtml(input.ticketNumber)}</li>
      <li><strong>Platform:</strong> ${escapeHtml(input.platformName)}</li>
      <li><strong>Affected Account:</strong> ${escapeHtml(input.affectedIdentifier)}</li>
      <li><strong>Summary:</strong> ${escapeHtml(input.summary)}</li>
      <li><strong>Target SLA:</strong> ${escapeHtml(slaLabel)}</li>
    </ul>
  `;

  const text = [
    `Hello ${input.customerName},`,
    "",
    `Your recovery ticket ${input.ticketNumber} for ${input.platformName} (${input.affectedIdentifier}) has been received.`,
    `Summary: ${input.summary}`,
    `Target SLA: ${slaLabel}`,
    `Track your ticket: ${portalUrl}`,
  ].join("\n");

  return sendEmailSafe(
    {
      to: input.to,
      subject,
      html: renderEmailShell({
        title: `Ticket ${input.ticketNumber} Received`,
        bodyHtml,
        ctaLabel: "Track Ticket Progress",
        ctaUrl: portalUrl,
      }),
      text,
    },
    clientOverride
  );
}

export async function sendTicketStatusChangedEmail(
  input: {
    to: string;
    customerName: string;
    ticketId: string;
    ticketNumber: string;
    platformName: string;
    previousStatus: string;
    newStatus: string;
    externalCaseRef?: string | null;
  },
  clientOverride?: EmailClientLike
): Promise<EmailSendResult> {
  const portalUrl = `${getAppBaseUrl()}/portal/tickets/${input.ticketId}`;
  const prevLabel = STATUS_LABELS[input.previousStatus as TicketStatus] ?? input.previousStatus;
  const nextLabel = STATUS_LABELS[input.newStatus as TicketStatus] ?? input.newStatus;
  const subject = `[${input.ticketNumber}] Status Updated to ${nextLabel}`;

  const extRefHtml = input.externalCaseRef
    ? `<li><strong>Official Platform Ref:</strong> ${escapeHtml(input.externalCaseRef)}</li>`
    : "";

  const bodyHtml = `
    <p>Hello ${escapeHtml(input.customerName)},</p>
    <p>The status of your <strong>${escapeHtml(input.platformName)}</strong> recovery case has been updated.</p>
    <ul style="padding-left:18px;margin:12px 0;">
      <li><strong>Ticket:</strong> ${escapeHtml(input.ticketNumber)}</li>
      <li><strong>Previous Status:</strong> ${escapeHtml(prevLabel)}</li>
      <li><strong>New Status:</strong> ${escapeHtml(nextLabel)}</li>
      ${extRefHtml}
    </ul>
  `;

  const text = [
    `Hello ${input.customerName},`,
    "",
    `Your ticket ${input.ticketNumber} (${input.platformName}) status changed from ${prevLabel} to ${nextLabel}.`,
    input.externalCaseRef ? `Official Platform Ref: ${input.externalCaseRef}` : "",
    `View updates: ${portalUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  return sendEmailSafe(
    {
      to: input.to,
      subject,
      html: renderEmailShell({
        title: `Case Status: ${nextLabel}`,
        bodyHtml,
        ctaLabel: "View Case Details",
        ctaUrl: portalUrl,
      }),
      text,
    },
    clientOverride
  );
}

export async function sendTicketReplyEmail(
  input: {
    to: string;
    recipientName: string;
    authorName: string;
    ticketId: string;
    ticketNumber: string;
    platformName: string;
    visibility: string;
    replyExcerpt: string;
    recipientIsStaff: boolean;
  },
  clientOverride?: EmailClientLike
): Promise<EmailSendResult> {
  if (input.visibility !== "PUBLIC") {
    return {
      sent: false,
      skipped: true,
      reason: "Internal comments are never emailed",
    };
  }

  const routePath = input.recipientIsStaff ? "/dashboard/tickets" : "/portal/tickets";
  const ticketUrl = `${getAppBaseUrl()}${routePath}/${input.ticketId}`;
  const trimmedExcerpt =
    input.replyExcerpt.length > 320
      ? `${input.replyExcerpt.slice(0, 317)}...`
      : input.replyExcerpt;

  const subject = `[${input.ticketNumber}] New Update from ${input.authorName}`;
  const bodyHtml = `
    <p>Hello ${escapeHtml(input.recipientName)},</p>
    <p><strong>${escapeHtml(input.authorName)}</strong> posted an update on your <strong>${escapeHtml(input.platformName)}</strong> case (${escapeHtml(input.ticketNumber)}):</p>
    <blockquote style="margin:12px 0;padding:12px 16px;border-left:3px solid #4f46e5;background:#f8fafc;color:#1e293b;">
      ${escapeHtml(trimmedExcerpt)}
    </blockquote>
  `;

  const text = [
    `Hello ${input.recipientName},`,
    "",
    `${input.authorName} posted an update on ${input.ticketNumber} (${input.platformName}):`,
    trimmedExcerpt,
    "",
    `View & reply: ${ticketUrl}`,
  ].join("\n");

  return sendEmailSafe(
    {
      to: input.to,
      subject,
      html: renderEmailShell({
        title: `New Update on ${input.ticketNumber}`,
        bodyHtml,
        ctaLabel: "Open Ticket Thread",
        ctaUrl: ticketUrl,
      }),
      text,
    },
    clientOverride
  );
}

export async function sendWelcomeEmail(
  input: {
    to: string;
    name: string;
    role: UserRole;
  },
  clientOverride?: EmailClientLike
): Promise<EmailSendResult> {
  const isStaff = input.role === "AGENT" || input.role === "ADMIN";
  const targetPath = isStaff ? "/admin/login" : "/portal";
  const actionUrl = `${getAppBaseUrl()}${targetPath}`;
  const roleLabel =
    input.role === "ADMIN"
      ? "Administrator"
      : input.role === "AGENT"
        ? "Recovery Specialist"
        : "Client";

  const subject = isStaff
    ? "Welcome to Astrovia Enterprise Operations Desk"
    : "Welcome to Astrovia Enterprise Support & Account Recovery";

  const bodyHtml = isStaff
    ? `
      <p>Hello ${escapeHtml(input.name)},</p>
      <p>Your Astrovia Enterprise staff account has been provisioned with the <strong>${escapeHtml(roleLabel)}</strong> role.</p>
      <p>Sign in through the Staff &amp; Admin Portal to manage recovery cases, track SLAs, and generate operational reports.</p>
    `
    : `
      <p>Hello ${escapeHtml(input.name)},</p>
      <p>Welcome to <strong>Astrovia Enterprise</strong>. Your client portal account is ready.</p>
      <p>You can now submit account recovery tickets for Google Account, Facebook, WhatsApp, Instagram, TikTok, and more, upload supporting evidence, and track case milestones in real time.</p>
    `;

  const text = isStaff
    ? [
        `Hello ${input.name},`,
        "",
        `Your Astrovia Enterprise staff account (${roleLabel}) is ready.`,
        `Sign in to the Operations Desk: ${actionUrl}`,
      ].join("\n")
    : [
        `Hello ${input.name},`,
        "",
        "Welcome to Astrovia Enterprise Support & Account Recovery Portal.",
        `Open your client portal to submit or track a ticket: ${actionUrl}`,
      ].join("\n");

  return sendEmailSafe(
    {
      to: input.to,
      subject,
      html: renderEmailShell({
        title: isStaff ? "Staff Account Provisioned" : "Welcome to Astrovia Enterprise",
        bodyHtml,
        ctaLabel: isStaff ? "Open Staff Sign In" : "Open Support Portal",
        ctaUrl: actionUrl,
      }),
      text,
    },
    clientOverride
  );
}

export async function sendPaymentReceiptEmail(
  input: {
    to: string;
    customerName: string;
    ticketId: string;
    ticketNumber: string;
    platformName: string;
    reference: string;
    amountFormatted: string;
    description: string;
    paidAt: Date;
  },
  clientOverride?: EmailClientLike
): Promise<EmailSendResult> {
  const portalUrl = `${getAppBaseUrl()}/portal/tickets/${input.ticketId}`;
  const subject = `[${input.ticketNumber}] Payment Receipt (${input.reference})`;

  const bodyHtml = `
    <p>Hello ${escapeHtml(input.customerName)},</p>
    <p>Thank you. We have confirmed your payment for <strong>${escapeHtml(input.platformName)}</strong> case <strong>${escapeHtml(input.ticketNumber)}</strong>.</p>
    <ul style="padding-left:18px;margin:12px 0;">
      <li><strong>Payment Reference:</strong> ${escapeHtml(input.reference)}</li>
      <li><strong>Amount Paid:</strong> ${escapeHtml(input.amountFormatted)}</li>
      <li><strong>Description:</strong> ${escapeHtml(input.description)}</li>
      <li><strong>Paid At:</strong> ${escapeHtml(input.paidAt.toUTCString())}</li>
    </ul>
  `;

  const text = [
    `Hello ${input.customerName},`,
    "",
    `Payment confirmed for ${input.ticketNumber} (${input.platformName}).`,
    `Reference: ${input.reference}`,
    `Amount: ${input.amountFormatted}`,
    `Description: ${input.description}`,
    `View ticket: ${portalUrl}`,
  ].join("\n");

  return sendEmailSafe(
    {
      to: input.to,
      subject,
      html: renderEmailShell({
        title: `Payment Confirmed (${input.reference})`,
        bodyHtml,
        ctaLabel: "View Ticket & Receipt",
        ctaUrl: portalUrl,
      }),
      text,
    },
    clientOverride
  );
}
