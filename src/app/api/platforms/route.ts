import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isStaffRole, requireApiAdmin } from "@/lib/rbac";
import { createPlatformSchema } from "@/lib/validators";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const includeInactive = url.searchParams.get("all") === "1";

  let allowInactive = false;
  if (includeInactive) {
    const user = await getSessionUser();
    allowInactive = Boolean(user && isStaffRole(user.role));
  }

  const platforms = await prisma.platform.findMany({
    where: allowInactive ? undefined : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({ platforms });
}

export async function POST(request: Request) {
  const adminCheck = await requireApiAdmin();
  if (adminCheck.error) return adminCheck.error;

  try {
    const body = await request.json().catch(() => null);
    const parsed = createPlatformSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid platform payload" },
        { status: 400 }
      );
    }

    const existing = await prisma.platform.findUnique({
      where: { slug: parsed.data.slug },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A platform with that slug already exists" },
        { status: 409 }
      );
    }

    const platform = await prisma.platform.create({
      data: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        category: parsed.data.category,
        description: parsed.data.description,
        slaHours: parsed.data.slaHours,
        intakeFieldsJson: JSON.stringify(parsed.data.intakeFields),
        sortOrder: 50,
        isActive: true,
      },
    });

    return NextResponse.json({ platform }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create platform" }, { status: 500 });
  }
}
