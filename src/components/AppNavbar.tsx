"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ShieldCheck,
  LogOut,
  LayoutDashboard,
  FileBarChart2,
  Layers,
  PlusCircle,
  Ticket,
  Search,
  Users,
  Lock,
  Wallet,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";

export function AppNavbar({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const isStaff = user?.role === "AGENT" || user?.role === "ADMIN";
  const isAdmin = user?.role === "ADMIN";

  const isActivePath = (href: string) => {
    if (href === "/dashboard") {
      return pathname === "/dashboard" || pathname.startsWith("/dashboard/tickets/");
    }
    if (href === "/portal") {
      return (
        pathname === "/portal" ||
        (pathname.startsWith("/portal/tickets/") && pathname !== "/portal/tickets/new")
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const linkClass = (href: string) => {
    const active = isActivePath(href);
    return `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      active
        ? "bg-indigo-50 text-indigo-700"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-slate-900">
                Astrovia Enterprise
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Recovery &amp; Support Desk
              </span>
            </div>
          </Link>

          {user && (
            <nav className="flex flex-wrap items-center gap-1">
              {!isStaff && (
                <>
                  <Link href="/portal" className={linkClass("/portal")}>
                    <Ticket className="h-4 w-4" />
                    My Tickets
                  </Link>
                  <Link href="/portal/tickets/new" className={linkClass("/portal/tickets/new")}>
                    <PlusCircle className="h-4 w-4" />
                    New Ticket
                  </Link>
                  <Link href="/track" className={linkClass("/track")}>
                    <Search className="h-4 w-4" />
                    Track Ticket
                  </Link>
                </>
              )}

              {isStaff && (
                <>
                  <Link href="/dashboard" className={linkClass("/dashboard")}>
                    <LayoutDashboard className="h-4 w-4" />
                    Case Queue
                  </Link>
                  <Link href="/dashboard/reports" className={linkClass("/dashboard/reports")}>
                    <FileBarChart2 className="h-4 w-4" />
                    Reports
                  </Link>
                  {isAdmin && (
                    <>
                      <Link href="/dashboard/platforms" className={linkClass("/dashboard/platforms")}>
                        <Layers className="h-4 w-4" />
                        Platforms
                      </Link>
                      <Link href="/dashboard/users" className={linkClass("/dashboard/users")}>
                        <Users className="h-4 w-4" />
                        Team &amp; Users
                      </Link>
                      <Link href="/dashboard/finance" className={linkClass("/dashboard/finance")}>
                        <Wallet className="h-4 w-4" />
                        Finance
                      </Link>
                    </>
                  )}
                  <Link href="/portal/tickets/new" className={linkClass("/portal/tickets/new")}>
                    <PlusCircle className="h-4 w-4" />
                    Log Ticket
                  </Link>
                </>
              )}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div className="hidden text-right sm:block">
                <div className="text-sm font-medium text-slate-900">{user.name}</div>
                <div className="text-xs text-slate-500">
                  {user.role === "ADMIN"
                    ? "Administrator"
                    : user.role === "AGENT"
                      ? "Recovery Specialist"
                      : "Client Account"}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/track"
                className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <Search className="h-3.5 w-3.5" />
                Track Ticket
              </Link>
              <Link
                href="/admin/login"
                className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <Lock className="h-3.5 w-3.5" />
                Staff Sign In
              </Link>
              <Link
                href="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Client Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
              >
                Open Account
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
