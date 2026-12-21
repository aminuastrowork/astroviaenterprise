import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessTicket, requireApiAuth } from "@/lib/rbac";
import { getUploadDirectory } from "@/lib/tickets";

export async function GET(
  _request: Request,
  context: { params: Promise<{ attachmentId: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { attachmentId } = await context.params;
  const attachment = await prisma.ticketAttachment.findUnique({
    where: { id: attachmentId },
    include: {
      ticket: { select: { customerId: true } },
    },
  });

  if (!attachment) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }
  if (!canAccessTicket(auth.user, attachment.ticket)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const safeStored = path.basename(attachment.storedName);
  const fullPath = path.join(getUploadDirectory(), safeStored);

  try {
    const bytes = await fs.readFile(fullPath);
    const safeDownloadName = attachment.originalName.replace(/["\r\n]/g, "_");
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Disposition": `attachment; filename="${safeDownloadName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Attachment file missing" }, { status: 404 });
  }
}
