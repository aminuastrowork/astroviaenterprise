import { redirect } from "next/navigation";
import { AppNavbar } from "@/components/AppNavbar";
import { AuthForm } from "@/components/AuthForm";
import { getSessionUser } from "@/lib/auth";
import { isStaffRole } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) {
    redirect(isStaffRole(user.role) ? "/dashboard" : "/portal");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNavbar user={null} />
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <AuthForm mode="register" />
      </main>
    </div>
  );
}
