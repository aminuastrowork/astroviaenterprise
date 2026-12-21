import { redirect } from "next/navigation";
import { AppNavbar } from "@/components/AppNavbar";
import { UsersManager } from "@/components/UsersManager";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isFirebaseAdminConfigured } from "@/lib/firebase-admin";
import { isAdminRole, isStaffRole } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function UsersAdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!isStaffRole(user.role)) redirect("/portal");
  if (!isAdminRole(user.role)) redirect("/dashboard");

  const users = await prisma.user.findMany({
    select: {
      id: true,
      firebaseUid: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      _count: { select: { submittedTickets: true, assignedTickets: true } },
    },
    orderBy: [{ role: "asc" }, { createdAt: "desc" }],
  });

  const serialized = users.map((u) => ({
    ...u,
    createdAt: u.createdAt.toISOString(),
  }));

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNavbar user={user} />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Team &amp; User Access Control</h1>
          <p className="mt-1 text-sm text-slate-600">
            Provision Astrovia specialists and administrators, manage roles, and control portal access.
          </p>
        </div>

        <UsersManager
          users={serialized}
          currentAdminId={user.id}
          firebaseAdminEnabled={isFirebaseAdminConfigured()}
        />
      </main>
    </div>
  );
}
