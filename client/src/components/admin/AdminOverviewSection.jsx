import {
  Building2,
  CheckCircle2,
  GraduationCap,
  ShieldCheck,
  Clock,
  AlertTriangle,
  FileText,
  ArrowRight,
  Activity,
} from "lucide-react";
import { formatDateTime } from "../../utils/apaar";

/**
 * Admin Dashboard Overview showing all 7 specification metrics, institution participation,
 * and recent verification/audit activity.
 */
export default function AdminOverviewSection({ data, onNavigate }) {
  const stats = data?.stats || {};
  const institutes = data?.institutes || [];
  const auditLogs = data?.auditLogs || [];

  const metrics = [
    {
      label: "Total Registered Institutions",
      value: stats.totalInstitutions ?? 0,
      sub: "Participating prototype campuses",
      icon: Building2,
      tab: "institutions",
      tone: "bg-[#0f2454] text-[#93c5fd]",
    },
    {
      label: "Active Institutions",
      value: stats.activeInstitutions ?? 0,
      sub: "Currently enabled for onboarding",
      icon: CheckCircle2,
      tab: "institutions",
      tone: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Total Registered Students",
      value: stats.totalStudents ?? 0,
      sub: "Profiles submitted by colleges",
      icon: GraduationCap,
      tab: "students",
      tone: "bg-blue-50 text-blue-700",
    },
    {
      label: "Verified Students",
      value: stats.verifiedStudents ?? 0,
      sub: "Completed Demo / Simulated status",
      icon: ShieldCheck,
      tab: "verification",
      tone: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Pending Requests",
      value: stats.pendingRequests ?? 0,
      sub: "Awaiting authorized review",
      icon: Clock,
      tab: "verification",
      tone: "bg-amber-50 text-amber-700",
    },
    {
      label: "Rejected / Action Required",
      value: stats.rejectedOrActionRequired ?? 0,
      sub: "Returned for correction",
      icon: AlertTriangle,
      tab: "verification",
      tone: "bg-red-50 text-red-700",
    },
    {
      label: "Academic Documents",
      value: stats.academicDocuments ?? 0,
      sub: `${stats.docsVerified ?? 0} verified · ${stats.docsPending ?? 0} pending · ${stats.docsCorrection ?? 0} fix`,
      icon: FileText,
      tab: "academics",
      tone: "bg-indigo-50 text-indigo-700",
    },
  ];

  const statusBadge = {
    approved: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    pending: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    rejected: "bg-red-50 text-red-700 ring-1 ring-red-200",
    inactive: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  };

  const statusLabel = {
    approved: "Active",
    pending: "Pending",
    rejected: "Action Required",
    inactive: "Inactive",
  };

  return (
    <div className="space-y-4">
      {/* Executive Banner */}
      <div className="animate-bento-in relative overflow-hidden rounded-[26px] bg-gradient-to-r from-[#0f2454] via-[#173373] to-[#1e40af] p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-200">
              Central Monitoring Console (Demo / Simulated)
            </p>
            <h2 className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">
              One platform. Institution-wide visibility. Trusted academic records.
            </h2>
            <p className="mt-1 text-xs text-blue-100/80 sm:text-sm">
              Monitor participating institutions, masked student rosters, verification queues, document compliance, and audit events.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate("verification")}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0f2454] shadow-xs transition hover:bg-blue-50"
            >
              Monitor Queue
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              Export Reports
            </button>
          </div>
        </div>
      </div>

      {/* All 7 Overview Metrics */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m, idx) => {
          const Icon = m.icon;
          const staggers = ["stagger-1", "stagger-2", "stagger-3", "stagger-4"];
          return (
            <button
              key={m.label}
              type="button"
              onClick={() => onNavigate(m.tab)}
              className={`animate-bento-in ${staggers[idx % staggers.length]} flex flex-col justify-between rounded-3xl border border-blue-950/5 bg-white p-5 text-left shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md`}
            >
              <div className="flex w-full items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {m.label}
                  </p>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight text-[#0f2454]">
                    {m.value}
                  </p>
                </div>
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${m.tone}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500">{m.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Institution Participation Snapshot + Recent Audit Events */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="animate-bento-in stagger-2 rounded-3xl border border-blue-950/5 bg-white p-5 shadow-xs lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0f2454]">
              Institution Participation Summary
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("institutions")}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Manage all →
            </button>
          </div>
          <div className="space-y-2.5">
            {institutes.map((inst) => (
              <div
                key={inst.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-[#f7f9fc] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">
                    {inst.name}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {inst.code} · {inst.studentsCount} students · {inst.verificationsCount} scans
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    statusBadge[inst.status] || statusBadge.pending
                  }`}
                >
                  {statusLabel[inst.status] || inst.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="animate-bento-in stagger-3 rounded-3xl border border-blue-950/5 bg-white p-5 shadow-xs lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-700" />
              <h3 className="text-sm font-bold text-[#0f2454]">Recent Audit Events</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("audit")}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Full trail →
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {auditLogs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">
                    {log.action} · <span className="font-medium">{log.target}</span>
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {log.actorName} ({log.actorRole}) — {log.details}
                  </p>
                </div>
                <span className="shrink-0 text-[10px] text-slate-400">
                  {formatDateTime(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
