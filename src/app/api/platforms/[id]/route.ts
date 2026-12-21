import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiAdmin } from "@/lib/rbac";
import { updatePlatformSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const adminCheck = await requireApiAdmin();
  if (adminCheck.error) return adminCheck.error;

  const { id } = await context.params;
  try {
    const body = await request.json().catch(() => null);
    const parsed = updatePlatformSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
        { status: 400 }
      );
    }

    const existing = await prisma.platform.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Platform not found" }, { status: 404 });
    }

    const platform = await prisma.platform.update({
      where: { id },
      data: {
        name: parsed.data.name ?? existing.name,
        category: parsed.data.category ?? existing.category,
        description: parsed.data.description ?? existing.description,
        slaHours: parsed.data.slaHours ?? existing.slaHours,
        isActive: parsed.data.isActive ?? existing.isActive,
        intakeFieldsJson: parsed.data.intakeFields
          ? JSON.stringify(parsed.data.intakeFields)
          : existing.intakeFieldsJson,
      },
    });

    return NextResponse.json({ platform });
  } catch {
    return NextResponse.json({ error: "Failed to update platform" }, { status: 500 });
  }
}
