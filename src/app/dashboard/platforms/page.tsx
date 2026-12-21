import { redirect } from "next/navigation";
import { AppNavbar } from "@/components/AppNavbar";
import { PlatformsManager } from "@/components/PlatformsManager";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isAdminRole, isStaffRole } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function PlatformsAdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isStaffRole(user.role)) redirect("/portal");
  if (!isAdminRole(user.role)) redirect("/dashboard");

  const platforms = await prisma.platform.findMany({
    include: { _count: { select: { tickets: true } } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNavbar user={user} />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Recovery Platform Catalog</h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure SLA targets, enable or disable services, and add new platforms to Astrovia&apos;s intake form.
          </p>
        </div>

        <PlatformsManager platforms={platforms} />
      </main>
    </div>
  );
}
