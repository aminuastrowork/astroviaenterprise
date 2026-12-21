import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessTicket, requireApiAuth } from "@/lib/rbac";
import { storeSafeAttachment } from "@/lib/tickets";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const ticket = await prisma.ticket.findUnique({
    where: { id },
    select: { id: true, customerId: true },
  });

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }
  if (!canAccessTicket(auth.user, ticket)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Attachment file is required" }, { status: 400 });
    }

    const attachment = await storeSafeAttachment({
      ticketId: ticket.id,
      uploadedById: auth.user.id,
      file,
    });

    return NextResponse.json({ attachment }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    const isValidation =
      message.includes("Only PNG") || message.includes("Attachment must be");
    return NextResponse.json({ error: message }, { status: isValidation ? 400 : 500 });
  }
}
