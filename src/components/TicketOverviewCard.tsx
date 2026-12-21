import { Clock, ExternalLink, ShieldCheck, UserCheck } from "lucide-react";
import {
  parseIntakeFields,
  parseJsonRecord,
} from "@/lib/constants";
import { IssueBadge, PriorityBadge, SlaBadge, StatusBadge } from "./Badges";
import { TicketProgressStepper } from "./TicketProgressStepper";

export interface TicketDetailData {
  id: string;
  ticketNumber: string;
  summary: string;
  description: string;
  affectedIdentifier: string;
  contactPhone: string | null;
  externalCaseRef: string | null;
  issueType: string;
  priority: string;
  status: string;
  slaDueAt: Date;
  resolvedAt: Date | null;
  createdAt: Date;
  platformDataJson: string;
  platform: {
    name: string;
    category: string;
    slaHours: number;
    intakeFieldsJson: string;
  };
  customer: {
    name: string;
    email: string;
  };
  assignedAgent: {
    name: string;
    email: string;
  } | null;
}

export function TicketOverviewCard({
  ticket,
  isOverdue,
}: {
  ticket: TicketDetailData;
  isOverdue: boolean;
}) {
  const fieldDefs = parseIntakeFields(ticket.platform.intakeFieldsJson);
  const fieldValues = parseJsonRecord(ticket.platformDataJson);
  const labelByKey = new Map(fieldDefs.map((f) => [f.key, f.label]));
  const diagnosticEntries = Object.entries(fieldValues).filter(([, v]) => v.trim() !== "");

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-indigo-600">
              {ticket.ticketNumber}
            </span>
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              {ticket.platform.name}
            </span>
            <IssueBadge issueType={ticket.issueType} />
          </div>
          <h1 className="mt-2 text-xl font-bold text-slate-900">{ticket.summary}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
          <SlaBadge overdue={isOverdue} />
        </div>
      </div>

      <div className="mt-4">
        <TicketProgressStepper status={ticket.status} />
      </div>

      <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <dt className="text-xs font-medium text-slate-500">Affected Account Identifier</dt>
          <dd className="mt-0.5 font-mono text-sm font-medium text-slate-900">
            {ticket.affectedIdentifier}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium text-slate-500">Client</dt>
          <dd className="mt-0.5 text-slate-900">
            {ticket.customer.name}{" "}
            <span className="text-xs text-slate-500">({ticket.customer.email})</span>
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium text-slate-500">Assigned Specialist</dt>
          <dd className="mt-0.5 flex items-center gap-1.5 text-slate-900">
            <UserCheck className="h-3.5 w-3.5 text-slate-400" />
            {ticket.assignedAgent ? ticket.assignedAgent.name : "Pending assignment"}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium text-slate-500">Official Platform Case Ref</dt>
          <dd className="mt-0.5 flex items-center gap-1.5 font-mono text-slate-900">
            <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            {ticket.externalCaseRef || "Not logged yet"}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium text-slate-500">SLA Target</dt>
          <dd className="mt-0.5 flex items-center gap-1.5 text-slate-900">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {new Date(ticket.slaDueAt).toLocaleString()}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium text-slate-500">Contact Phone</dt>
          <dd className="mt-0.5 text-slate-900">{ticket.contactPhone || "Not provided"}</dd>
        </div>
      </dl>

      {diagnosticEntries.length > 0 && (
        <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50 p-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
            <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
            {ticket.platform.name} Diagnostic Metadata
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {diagnosticEntries.map(([key, val]) => (
              <div key={key}>
                <dt className="text-xs text-slate-500">{labelByKey.get(key) ?? key}</dt>
                <dd className="font-medium text-slate-800">{val}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <div className="mt-5 border-t border-slate-100 pt-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Incident Narrative
        </h2>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
          {ticket.description}
        </p>
      </div>
    </section>
  );
}
