import { AppNavbar } from "@/components/AppNavbar";
import { TicketTrackerClient } from "@/components/TicketTrackerClient";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function TrackTicketPage() {
  const user = await getSessionUser();

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNavbar user={user} />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Track Recovery Ticket Status</h1>
          <p className="mt-1 text-sm text-slate-600">
            Enter your Astrovia ticket number and the email address used to submit the case to view
            live recovery milestones and SLA progress.
          </p>
        </div>

        <TicketTrackerClient />
      </main>
    </div>
  );
}
