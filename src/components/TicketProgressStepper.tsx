import { Check } from "lucide-react";

const MILESTONE_STEPS = [
  { key: "SUBMITTED", label: "Submitted" },
  { key: "TRIAGED", label: "Triaged" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "ESCALATED", label: "Escalated" },
  { key: "RESOLVED", label: "Resolved" },
] as const;

function resolveStepIndex(status: string): number {
  switch (status) {
    case "SUBMITTED":
      return 0;
    case "TRIAGED":
      return 1;
    case "IN_PROGRESS":
    case "AWAITING_CLIENT":
      return 2;
    case "ESCALATED":
      return 3;
    case "RESOLVED":
    case "CLOSED":
      return 4;
    default:
      return 0;
  }
}

export function TicketProgressStepper({ status }: { status: string }) {
  const activeIndex = resolveStepIndex(status);
  const isClosed = status === "CLOSED";
  const awaitingClient = status === "AWAITING_CLIENT";

  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          Recovery Progress Tracker
        </span>
        {awaitingClient && (
          <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[11px] font-semibold text-purple-800">
            Action Needed: Awaiting Client Response
          </span>
        )}
        {isClosed && (
          <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
            Case Closed
          </span>
        )}
      </div>

      <ol className="grid grid-cols-5 gap-2">
        {MILESTONE_STEPS.map((step, idx) => {
          const completed = idx < activeIndex || (idx === 4 && activeIndex === 4);
          const current = idx === activeIndex && activeIndex < 4;

          return (
            <li key={step.key} className="flex flex-col items-center text-center">
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold transition ${
                  completed
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : current
                      ? "border-indigo-600 bg-indigo-600 text-white ring-4 ring-indigo-100"
                      : "border-slate-300 bg-white text-slate-400"
                }`}
              >
                {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </div>
              <span
                className={`mt-1.5 text-[11px] leading-tight ${
                  completed || current
                    ? "font-semibold text-slate-900"
                    : "text-slate-400"
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
