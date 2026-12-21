import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { prisma } from "./db";
import { isTerminalStatus, type TicketPriority } from "./constants";
import { sendTicketCreatedEmail, sendTicketStatusChangedEmail } from "./email";
import { calculateSlaDueAt } from "./sla";

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
]);

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

export function getUploadDirectory(): string {
  const configured = process.env.UPLOAD_DIR ?? "./uploads";
  return path.resolve(process.cwd(), configured);
}

export async function generateNextTicketNumber(): Promise<string> {
  const year = new Date().getUTCFullYear();
  const prefix = `AST-${year}-`;
  const latest = await prisma.ticket.findFirst({
    where: { ticketNumber: { startsWith: prefix } },
    orderBy: { ticketNumber: "desc" },
    select: { ticketNumber: true },
  });

  let nextSeq = 1;
  if (latest) {
    const tail = latest.ticketNumber.slice(prefix.length);
    const parsed = Number.parseInt(tail, 10);
    if (!Number.isNaN(parsed)) {
      nextSeq = parsed + 1;
    }
  }
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

export async function createTicketRecord(input: {
  customerId: string;
  platformId: string;
  issueType: string;
  affectedIdentifier: string;
  contactPhone?: string;
  externalCaseRef?: string;
  priority: TicketPriority;
  summary: string;
  description: string;
  platformData: Record<string, string>;
}) {
  const platform = await prisma.platform.findUnique({
    where: { id: input.platformId },
  });

  if (!platform || !platform.isActive) {
    throw new Error("Selected platform is unavailable");
  }

  const now = new Date();
  const slaDueAt = calculateSlaDueAt(platform.slaHours, input.priority, now);

  // Retry loop protects against rare concurrent ticketNumber collision
  for (let attempt = 0; attempt < 3; attempt++) {
    const ticketNumber = await generateNextTicketNumber();
    try {
      const ticket = await prisma.$transaction(async (tx) => {
        const created = await tx.ticket.create({
          data: {
            ticketNumber,
            customerId: input.customerId,
            platformId: platform.id,
            issueType: input.issueType,
            affectedIdentifier: input.affectedIdentifier,
            contactPhone: input.contactPhone || null,
            externalCaseRef: input.externalCaseRef || null,
            priority: input.priority,
            status: "SUBMITTED",
            summary: input.summary,
            description: input.description,
            platformDataJson: JSON.stringify(input.platformData ?? {}),
            slaDueAt,
          },
          include: {
            platform: true,
            customer: { select: { id: true, name: true, email: true } },
          },
        });

        await tx.ticketAuditLog.create({
          data: {
            ticketId: created.id,
            actorId: input.customerId,
            action: "CREATED",
            newValue: "SUBMITTED",
            metadataJson: JSON.stringify({
              platform: platform.name,
              priority: input.priority,
              issueType: input.issueType,
            }),
          },
        });

        return created;
      });

      await sendTicketCreatedEmail({
        to: ticket.customer.email,
        customerName: ticket.customer.name,
        ticketId: ticket.id,
        ticketNumber: ticket.ticketNumber,
        platformName: ticket.platform.name,
        affectedIdentifier: ticket.affectedIdentifier,
        summary: ticket.summary,
        slaDueAt: ticket.slaDueAt,
      });

      return ticket;
    } catch (err: unknown) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? (err as { code?: string }).code
          : undefined;
      if (code === "P2002" && attempt < 2) {
        continue;
      }
      throw err;
    }
  }

  throw new Error("Could not allocate unique ticket number");
}

export async function updateTicketRecord(input: {
  ticketId: string;
  actorId: string;
  status?: string;
  priority?: string;
  assignedAgentId?: string | null;
  externalCaseRef?: string | null;
}) {
  const existing = await prisma.ticket.findUnique({
    where: { id: input.ticketId },
    include: { platform: true },
  });
  if (!existing) {
    return null;
  }

  const updates: Record<string, unknown> = {};
  const auditEntries: Array<{
    action: string;
    previousValue: string | null;
    newValue: string | null;
  }> = [];

  if (input.status !== undefined && input.status !== existing.status) {
    updates.status = input.status;
    if (isTerminalStatus(input.status) && !existing.resolvedAt) {
      updates.resolvedAt = new Date();
    } else if (!isTerminalStatus(input.status) && existing.resolvedAt) {
      updates.resolvedAt = null;
    }
    auditEntries.push({
      action: "STATUS_CHANGED",
      previousValue: existing.status,
      newValue: input.status,
    });
  }

  if (input.priority !== undefined && input.priority !== existing.priority) {
    updates.priority = input.priority;
    if (!isTerminalStatus(input.status ?? existing.status)) {
      updates.slaDueAt = calculateSlaDueAt(
        existing.platform.slaHours,
        input.priority as TicketPriority,
        existing.createdAt
      );
    }
    auditEntries.push({
      action: "PRIORITY_CHANGED",
      previousValue: existing.priority,
      newValue: input.priority,
    });
  }

  if (
    input.assignedAgentId !== undefined &&
    input.assignedAgentId !== existing.assignedAgentId
  ) {
    if (input.assignedAgentId !== null) {
      const agent = await prisma.user.findUnique({
        where: { id: input.assignedAgentId },
        select: { id: true, role: true, isActive: true },
      });
      if (!agent || !agent.isActive || (agent.role !== "AGENT" && agent.role !== "ADMIN")) {
        throw new Error("Assigned user must be an active staff agent or admin");
      }
    }
    updates.assignedAgentId = input.assignedAgentId;
    auditEntries.push({
      action: "ASSIGNED",
      previousValue: existing.assignedAgentId,
      newValue: input.assignedAgentId,
    });
  }

  if (input.externalCaseRef !== undefined) {
    const normalizedRef = input.externalCaseRef?.trim() || null;
    if (normalizedRef !== existing.externalCaseRef) {
      updates.externalCaseRef = normalizedRef;
      auditEntries.push({
        action: "EXTERNAL_REF_UPDATED",
        previousValue: existing.externalCaseRef,
        newValue: normalizedRef,
      });
    }
  }

  if (Object.keys(updates).length === 0) {
    return existing;
  }

  const updatedTicket = await prisma.$transaction(async (tx) => {
    const updated = await tx.ticket.update({
      where: { id: existing.id },
      data: updates,
      include: {
        platform: true,
        customer: { select: { id: true, name: true, email: true } },
        assignedAgent: { select: { id: true, name: true, email: true } },
      },
    });

    if (auditEntries.length > 0) {
      await tx.ticketAuditLog.createMany({
        data: auditEntries.map((entry) => ({
          ticketId: existing.id,
          actorId: input.actorId,
          action: entry.action,
          previousValue: entry.previousValue,
          newValue: entry.newValue,
        })),
      });
    }

    return updated;
  });

  if (typeof updates.status === "string") {
    await sendTicketStatusChangedEmail({
      to: updatedTicket.customer.email,
      customerName: updatedTicket.customer.name,
      ticketId: updatedTicket.id,
      ticketNumber: updatedTicket.ticketNumber,
      platformName: updatedTicket.platform.name,
      previousStatus: existing.status,
      newStatus: updatedTicket.status,
      externalCaseRef: updatedTicket.externalCaseRef,
    });
  }

  return updatedTicket;
}

export async function storeSafeAttachment(input: {
  ticketId: string;
  uploadedById: string;
  file: File;
}) {
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(input.file.type)) {
    throw new Error("Only PNG, JPEG, WEBP, and PDF files are allowed");
  }
  if (input.file.size <= 0 || input.file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error("Attachment must be between 1 byte and 5 MB");
  }

  const uploadDir = getUploadDirectory();
  await fs.mkdir(uploadDir, { recursive: true });

  const safeOriginalName = path.basename(input.file.name).replace(/[^\w.\- ]+/g, "_");
  const extMap: Record<string, string> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
  };
  const ext = extMap[input.file.type] ?? "";
  const storedName = `${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(uploadDir, storedName);

  const buffer = Buffer.from(await input.file.arrayBuffer());
  await fs.writeFile(fullPath, buffer);

  return prisma.$transaction(async (tx) => {
    const attachment = await tx.ticketAttachment.create({
      data: {
        ticketId: input.ticketId,
        uploadedById: input.uploadedById,
        originalName: safeOriginalName || `evidence${ext}`,
        storedName,
        mimeType: input.file.type,
        sizeBytes: input.file.size,
      },
    });

    await tx.ticketAuditLog.create({
      data: {
        ticketId: input.ticketId,
        actorId: input.uploadedById,
        action: "ATTACHMENT_ADDED",
        newValue: attachment.originalName,
      },
    });

    return attachment;
  });
}
