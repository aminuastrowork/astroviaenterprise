import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiStaff } from "@/lib/rbac";

export async function GET() {
  const staffCheck = await requireApiStaff();
  if (staffCheck.error) return staffCheck.error;

  const staff = await prisma.user.findMany({
    where: {
      isActive: true,
      role: { in: ["AGENT", "ADMIN"] },
    },
    select: { id: true, name: true, email: true, role: true },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ staff });
}
