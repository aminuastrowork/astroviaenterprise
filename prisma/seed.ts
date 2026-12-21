import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

export interface IntakeFieldDefinition {
  key: string;
  label: string;
  type: "text" | "email" | "url" | "select";
  placeholder?: string;
  required?: boolean;
  options?: string[];
  helpText?: string;
}

const DEFAULT_PLATFORMS: Array<{
  slug: string;
  name: string;
  category: string;
  description: string;
  slaHours: number;
  sortOrder: number;
  intakeFields: IntakeFieldDefinition[];
}> = [
  {
    slug: "google-account",
    name: "Google Account",
    category: "EMAIL",
    description:
      "Gmail, Google Workspace, YouTube-linked Google Accounts, disabled or hijacked recovery workflows.",
    slaHours: 24,
    sortOrder: 1,
    intakeFields: [
      {
        key: "recoveryEmailOnFile",
        label: "Known Recovery Email",
        type: "email",
        placeholder: "backup@example.com",
        helpText: "Last verified recovery email associated with the account (never share passwords).",
      },
      {
        key: "workspaceOrPersonal",
        label: "Account Edition",
        type: "select",
        options: ["Personal (@gmail.com)", "Google Workspace (Custom Domain)"],
        required: true,
      },
      {
        key: "lastKnownAccessLocation",
        label: "Last Known Sign-In City / Device",
        type: "text",
        placeholder: "e.g., Lagos / MacBook Pro Chrome",
      },
    ],
  },
  {
    slug: "facebook",
    name: "Facebook",
    category: "SOCIAL",
    description:
      "Personal profiles, Business Manager, Meta Ad Accounts, disabled or compromised Facebook accounts.",
    slaHours: 48,
    sortOrder: 2,
    intakeFields: [
      {
        key: "profileUrl",
        label: "Profile / Page URL",
        type: "url",
        placeholder: "https://facebook.com/username",
      },
      {
        key: "businessManagerImpact",
        label: "Business Manager / Ad Account Impacted?",
        type: "select",
        options: ["No", "Yes - Business Manager", "Yes - Ad Account"],
        required: true,
      },
      {
        key: "disabledNoticeReason",
        label: "Platform Notice / Restriction Message",
        type: "text",
        placeholder: "Summary of Meta notice shown on login",
      },
    ],
  },
  {
    slug: "whatsapp",
    name: "WhatsApp",
    category: "MESSAGING",
    description:
      "WhatsApp Messenger & WhatsApp Business number bans, SIM-swap hijackings, and 2FA lockouts.",
    slaHours: 24,
    sortOrder: 3,
    intakeFields: [
      {
        key: "accountEdition",
        label: "WhatsApp Edition",
        type: "select",
        options: ["WhatsApp Messenger", "WhatsApp Business App", "WhatsApp Business API"],
        required: true,
      },
      {
        key: "banOrErrorText",
        label: "Exact Screen Message",
        type: "text",
        placeholder: "e.g., This account is not allowed to use WhatsApp",
      },
      {
        key: "simSwapSuspected",
        label: "SIM Swap or Verification Code Theft Suspected?",
        type: "select",
        options: ["No", "Yes", "Unsure"],
      },
    ],
  },
  {
    slug: "instagram",
    name: "Instagram",
    category: "SOCIAL",
    description:
      "Creator, brand, and personal Instagram handle recovery, impersonation takedowns, and suspension appeals.",
    slaHours: 48,
    sortOrder: 4,
    intakeFields: [
      {
        key: "accountType",
        label: "Account Type",
        type: "select",
        options: ["Personal", "Creator", "Business"],
        required: true,
      },
      {
        key: "metaVerified",
        label: "Meta Verified Enrolled?",
        type: "select",
        options: ["No", "Yes"],
      },
      {
        key: "originalSignupEmail",
        label: "Original Sign-Up Email (if known)",
        type: "email",
        placeholder: "creator@example.com",
      },
    ],
  },
  {
    slug: "tiktok",
    name: "TikTok",
    category: "SOCIAL",
    description:
      "Compromised TikTok creator accounts, banned profiles, TikTok Shop access issues, and 2FA recovery.",
    slaHours: 48,
    sortOrder: 5,
    intakeFields: [
      {
        key: "accountTier",
        label: "TikTok Account Tier",
        type: "select",
        options: ["Standard Creator", "TikTok Business", "TikTok Shop Seller"],
        required: true,
      },
      {
        key: "countryRegion",
        label: "Account Region / Country",
        type: "text",
        placeholder: "e.g., Nigeria / UK / US",
      },
      {
        key: "linkedLoginMethod",
        label: "Primary Login Method",
        type: "select",
        options: ["Phone", "Email", "Google", "Apple", "Facebook"],
      },
    ],
  },
  {
    slug: "x-twitter",
    name: "X (Twitter)",
    category: "SOCIAL",
    description: "Suspended handles, hacked X accounts, and 2FA lockout support.",
    slaHours: 72,
    sortOrder: 6,
    intakeFields: [
      {
        key: "suspensionNotice",
        label: "Suspension / Lockout Reason",
        type: "text",
        placeholder: "Summary from X support email",
      },
    ],
  },
  {
    slug: "linkedin",
    name: "LinkedIn",
    category: "SOCIAL",
    description: "Restricted profiles, corporate page access recovery, and identity verification holds.",
    slaHours: 48,
    sortOrder: 7,
    intakeFields: [
      {
        key: "profileUrl",
        label: "LinkedIn Profile URL",
        type: "url",
        placeholder: "https://linkedin.com/in/username",
      },
    ],
  },
  {
    slug: "apple-id",
    name: "Apple Account (Apple ID)",
    category: "CLOUD",
    description: "Locked Apple Accounts, trusted device loss, and activation/recovery workflows.",
    slaHours: 48,
    sortOrder: 8,
    intakeFields: [
      {
        key: "trustedDeviceAvailable",
        label: "Trusted Apple Device Available?",
        type: "select",
        options: ["Yes", "No", "Lost/Stolen"],
      },
    ],
  },
  {
    slug: "microsoft",
    name: "Microsoft / Outlook",
    category: "EMAIL",
    description: "Outlook.com, Microsoft 365 personal & tenant admin recovery support.",
    slaHours: 48,
    sortOrder: 9,
    intakeFields: [
      {
        key: "accountScope",
        label: "Account Scope",
        type: "select",
        options: ["Personal Microsoft Account", "Microsoft 365 Organization"],
      },
    ],
  },
  {
    slug: "other",
    name: "Other Platform",
    category: "OTHER",
    description: "Snapchat, Telegram, Discord, Shopify, YouTube, or any other digital service recovery.",
    slaHours: 72,
    sortOrder: 99,
    intakeFields: [
      {
        key: "customPlatformName",
        label: "Platform / Service Name",
        type: "text",
        placeholder: "e.g., Snapchat, Telegram, Discord, Shopify",
        required: true,
      },
      {
        key: "serviceUrl",
        label: "Platform URL",
        type: "url",
        placeholder: "https://...",
      },
    ],
  },
];

async function main() {
  for (const p of DEFAULT_PLATFORMS) {
    await prisma.platform.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        category: p.category,
        description: p.description,
        slaHours: p.slaHours,
        sortOrder: p.sortOrder,
        intakeFieldsJson: JSON.stringify(p.intakeFields),
      },
      create: {
        slug: p.slug,
        name: p.name,
        category: p.category,
        description: p.description,
        slaHours: p.slaHours,
        sortOrder: p.sortOrder,
        intakeFieldsJson: JSON.stringify(p.intakeFields),
        isActive: true,
      },
    });
  }

  const adminHash = await bcrypt.hash("Admin1234!", 10);
  const agentHash = await bcrypt.hash("Agent1234!", 10);
  const clientHash = await bcrypt.hash("Client1234!", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@astrovia.local" },
    update: {},
    create: {
      name: "Astrovia Lead Admin",
      email: "admin@astrovia.local",
      passwordHash: adminHash,
      role: "ADMIN",
    },
  });

  const agent1 = await prisma.user.upsert({
    where: { email: "agent1@astrovia.local" },
    update: {},
    create: {
      name: "Zainab Musa",
      email: "agent1@astrovia.local",
      passwordHash: agentHash,
      role: "AGENT",
    },
  });

  const agent2 = await prisma.user.upsert({
    where: { email: "agent2@astrovia.local" },
    update: {},
    create: {
      name: "Daniel Okafor",
      email: "agent2@astrovia.local",
      passwordHash: agentHash,
      role: "AGENT",
    },
  });

  const client1 = await prisma.user.upsert({
    where: { email: "client@astrovia.local" },
    update: {},
    create: {
      name: "Fatima Bello",
      email: "client@astrovia.local",
      passwordHash: clientHash,
      role: "CUSTOMER",
    },
  });

  const client2 = await prisma.user.upsert({
    where: { email: "chidi@example.com" },
    update: {},
    create: {
      name: "Chidi Nwosu",
      email: "chidi@example.com",
      passwordHash: clientHash,
      role: "CUSTOMER",
    },
  });

  const existingTicketCount = await prisma.ticket.count();
  if (existingTicketCount === 0) {
    const platforms = await prisma.platform.findMany();
    const bySlug = new Map(platforms.map((p) => [p.slug, p]));

    const now = new Date();
    const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000);
    const hoursFromNow = (h: number) => new Date(now.getTime() + h * 3600_000);

    const sampleTickets = [
      {
        ticketNumber: "AST-2026-0001",
        customerId: client1.id,
        assignedAgentId: agent1.id,
        platformId: bySlug.get("google-account")!.id,
        issueType: "HACKED",
        affectedIdentifier: "fatima.studio@gmail.com",
        contactPhone: "+2348012345678",
        externalCaseRef: "GOOG-994120",
        priority: "CRITICAL",
        status: "ESCALATED",
        summary: "Google Account compromised; recovery email changed overnight",
        description:
          "Client lost access at 02:15 WAT after receiving an unrecognized sign-in alert. Recovery email and phone were altered before alert was noticed. YouTube channel linked to this account is currently inaccessible.",
        platformDataJson: JSON.stringify({
          recoveryEmailOnFile: "fatima.alt@example.com",
          workspaceOrPersonal: "Personal (@gmail.com)",
          lastKnownAccessLocation: "Abuja / Pixel 8",
        }),
        slaDueAt: hoursAgo(4), // Intentionally overdue for realistic SLA reporting
        createdAt: hoursAgo(28),
        resolvedAt: null,
      },
      {
        ticketNumber: "AST-2026-0002",
        customerId: client1.id,
        assignedAgentId: agent2.id,
        platformId: bySlug.get("whatsapp")!.id,
        issueType: "DISABLED",
        affectedIdentifier: "+2348098765432",
        contactPhone: "+2348098765432",
        externalCaseRef: "WA-APPEAL-4418",
        priority: "HIGH",
        status: "IN_PROGRESS",
        summary: "WhatsApp Business number flagged immediately after catalog update",
        description:
          "Business catalog update triggered an automated account restriction. Client submitted initial in-app review and needs escalation tracking.",
        platformDataJson: JSON.stringify({
          accountEdition: "WhatsApp Business App",
          banOrErrorText: "This account is not allowed to use WhatsApp due to spam",
          simSwapSuspected: "No",
        }),
        slaDueAt: hoursFromNow(14),
        createdAt: hoursAgo(10),
        resolvedAt: null,
      },
      {
        ticketNumber: "AST-2026-0003",
        customerId: client2.id,
        assignedAgentId: agent1.id,
        platformId: bySlug.get("instagram")!.id,
        issueType: "HACKED",
        affectedIdentifier: "@chidi.visuals",
        contactPhone: "+2348033334444",
        externalCaseRef: "META-IG-88210",
        priority: "HIGH",
        status: "RESOLVED",
        summary: "Creator Instagram handle hijacked via phishing DM link",
        description:
          "Attacker changed handle email and enabled third-party authenticator. Client completed selfie video verification through official Meta recovery flow with agent guidance.",
        platformDataJson: JSON.stringify({
          accountType: "Creator",
          metaVerified: "Yes",
          originalSignupEmail: "chidi@example.com",
        }),
        slaDueAt: hoursAgo(12),
        createdAt: hoursAgo(60),
        resolvedAt: hoursAgo(18),
      },
      {
        ticketNumber: "AST-2026-0004",
        customerId: client2.id,
        assignedAgentId: null,
        platformId: bySlug.get("tiktok")!.id,
        issueType: "SUSPENDED",
        affectedIdentifier: "@chidicreates",
        contactPhone: "+2348033334444",
        externalCaseRef: null,
        priority: "MEDIUM",
        status: "SUBMITTED",
        summary: "TikTok Creator account temporarily suspended after false copyright flag",
        description:
          "Original music beat was flagged incorrectly. Client has licensing documentation ready for counter-notification.",
        platformDataJson: JSON.stringify({
          accountTier: "Standard Creator",
          countryRegion: "Nigeria",
          linkedLoginMethod: "Email",
        }),
        slaDueAt: hoursFromNow(44),
        createdAt: hoursAgo(4),
        resolvedAt: null,
      },
      {
        ticketNumber: "AST-2026-0005",
        customerId: client1.id,
        assignedAgentId: agent2.id,
        platformId: bySlug.get("facebook")!.id,
        issueType: "LOCKED_2FA",
        affectedIdentifier: "https://facebook.com/astrovia.partner",
        contactPhone: "+2348012345678",
        externalCaseRef: "META-FB-31092",
        priority: "MEDIUM",
        status: "AWAITING_CLIENT",
        summary: "Locked out of Facebook Business Manager after device replacement",
        description:
          "Old phone with authenticator app was wiped before transferring 2FA tokens. Waiting on client to upload business registration PDF via official Meta portal.",
        platformDataJson: JSON.stringify({
          profileUrl: "https://facebook.com/astrovia.partner",
          businessManagerImpact: "Yes - Business Manager",
          disabledNoticeReason: "Two-factor authentication code required",
        }),
        slaDueAt: hoursFromNow(22),
        createdAt: hoursAgo(26),
        resolvedAt: null,
      },
    ];

    for (const t of sampleTickets) {
      const created = await prisma.ticket.create({
        data: t,
      });

      await prisma.ticketAuditLog.create({
        data: {
          ticketId: created.id,
          actorId: t.customerId,
          action: "CREATED",
          newValue: t.status,
          metadataJson: JSON.stringify({ priority: t.priority }),
          createdAt: t.createdAt,
        },
      });

      if (t.assignedAgentId) {
        await prisma.ticketAuditLog.create({
          data: {
            ticketId: created.id,
            actorId: admin.id,
            action: "ASSIGNED",
            newValue: t.assignedAgentId,
            createdAt: new Date(t.createdAt.getTime() + 1800_000),
          },
        });
      }

      if (t.ticketNumber === "AST-2026-0001") {
        await prisma.ticketComment.createMany({
          data: [
            {
              ticketId: created.id,
              authorId: agent1.id,
              visibility: "PUBLIC",
              body: "We have verified your incident timeline and logged your official Google appeal reference GOOG-994120. Please avoid repeated recovery form retries for the next 12 hours while escalation is reviewed.",
              createdAt: hoursAgo(20),
            },
            {
              ticketId: created.id,
              authorId: agent1.id,
              visibility: "INTERNAL",
              body: "Internal note: Client confirmed original device IMEI and ISP IP range match. Escalating to senior tier for SLA follow-up.",
              createdAt: hoursAgo(6),
            },
          ],
        });
      }

      if (t.ticketNumber === "AST-2026-0003") {
        await prisma.ticketComment.create({
          data: {
            ticketId: created.id,
            authorId: agent1.id,
            visibility: "PUBLIC",
            body: "Recovery confirmed! Client regained full access and rotated 2FA to an independent hardware/authenticator app. Closing case.",
            createdAt: hoursAgo(18),
          },
        });
      }
    }
  }

  const existingPaymentCount = await prisma.payment.count();
  if (existingPaymentCount === 0) {
    const resolvedTicket = await prisma.ticket.findUnique({
      where: { ticketNumber: "AST-2026-0003" },
    });
    const pendingTicket = await prisma.ticket.findUnique({
      where: { ticketNumber: "AST-2026-0002" },
    });
    const now = new Date();
    const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000);

    if (resolvedTicket) {
      await prisma.payment.create({
        data: {
          reference: "AST-PAY-2026-0001",
          ticketId: resolvedTicket.id,
          customerId: resolvedTicket.customerId,
          provider: "PAYSTACK",
          providerRef: "PSK_9812045",
          description: "Creator Instagram Account Recovery Fee",
          amountMinor: 3500000, // NGN 35,000.00
          currency: "NGN",
          status: "PAID",
          paidAt: hoursAgo(18),
          createdAt: hoursAgo(24),
        },
      });
    }

    if (pendingTicket) {
      await prisma.payment.create({
        data: {
          reference: "AST-PAY-2026-0002",
          ticketId: pendingTicket.id,
          customerId: pendingTicket.customerId,
          provider: "PAYSTACK",
          description: "WhatsApp Business Appeal & Escalation Fee",
          amountMinor: 2500000, // NGN 25,000.00
          currency: "NGN",
          status: "PENDING",
          createdAt: hoursAgo(6),
        },
      });
    }
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
