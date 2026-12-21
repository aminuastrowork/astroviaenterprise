import { redirect } from "next/navigation";
import { AppNavbar } from "@/components/AppNavbar";
import { NewTicketForm } from "@/components/NewTicketForm";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isStaffRole } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function NewTicketPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const platforms = await prisma.platform.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNavbar user={user} />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Create Support &amp; Recovery Ticket</h1>
          <p className="mt-1 text-sm text-slate-600">
            Select a platform and capture structured diagnostic details for Astrovia&apos;s recovery desk.
          </p>
        </div>

        <NewTicketForm platforms={platforms} isStaff={isStaffRole(user.role)} />
      </main>
    </div>
  );
}
