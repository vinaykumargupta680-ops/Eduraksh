import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  FileText,
  UserCheck,
  ArrowRight,
  Activity,
  ShieldCheck,
} from "lucide-react";
import StatCard from "../common/StatCard";
import { formatDateTime, maskApaarId } from "../../utils/apaar";

const statusBadgeMap = {
  Verified: {
    cls: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    icon: CheckCircle2,
  },
  Pending: {
    cls: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    icon: Clock,
  },
  "Action Required": {
    cls: "bg-orange-50 text-orange-700 ring-1 ring-orange-200",
    icon: AlertTriangle,
  },
  Rejected: {
    cls: "bg-red-50 text-red-700 ring-1 ring-red-200",
    icon: XCircle,
  },
  "Not Submitted": {
    cls: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
    icon: Clock,
  },
};

/**
 * Student Dashboard Overview: Welcome panel, APAAR status, profile completion checklist,
 * document summary, and recent activity feed.
 */
export default function StudentOverview({ student, onNavigate }) {
  const apaarStatus = student.apaarVerification?.status || "Not Submitted";
  const statusMeta = statusBadgeMap[apaarStatus] || statusBadgeMap["Not Submitted"];
  const StatusIcon = statusMeta.icon;

  const checklist = [
    { label: "Full Name", done: Boolean(student.name) },
    { label: "Date of Birth", done: Boolean(student.dob) },
    { label: "Gender", done: Boolean(student.gender) },
    { label: "Mobile Number", done: Boolean(student.mobile) },
    { label: "Email Address", done: Boolean(student.email) },
    { label: "University & Enrollment", done: Boolean(student.university && student.enrollmentNo) },
    { label: "12-Digit APAAR ID", done: /^\d{12}$/.test(String(student.apaarId || "")) },
    { label: "Supporting Document", done: (student.documents?.length || 0) > 0 },
  ];
  const completedCount = checklist.filter((c) => c.done).length;
  const completionPct = Math.round((completedCount / checklist.length) * 100);

  const docs = student.documents || [];
  const docsVerified = docs.filter((d) => d.status === "Verified").length;
  const docsPending = docs.filter((d) => d.status === "Pending Review").length;
  const docsCorrection = docs.filter((d) => d.status === "Correction Needed").length;

  const pendingRequests = (student.verificationRequests || []).filter(
    (r) => r.status === "Pending"
  ).length;

  return (
    <div className="space-y-6">
      {/* Welcome Panel */}
      <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-700 via-blue-700 to-indigo-700 p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            {student.photoUrl ? (
              <img
                src={student.photoUrl}
                alt={student.name}
                className="h-16 w-16 rounded-2xl border-2 border-white/40 object-cover shadow-sm"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/30 bg-white/15 text-xl font-bold text-white">
                {student.name
                  .split(" ")
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase()}
              </div>
            )}

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
                Welcome back
              </p>
              <h2 className="text-2xl font-bold tracking-tight">{student.name}</h2>
              <p className="mt-0.5 text-sm text-blue-100">
                {student.course} · {student.branch} · {student.instituteName}
              </p>
              <p className="mt-1.5 text-xs italic text-blue-200">
                &ldquo;Your academic identity. Your records. Your control.&rdquo;
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <span className="rounded-lg bg-white/15 px-3 py-1 font-mono text-xs font-semibold text-white">
              APAAR: {maskApaarId(student.apaarId)}
            </span>
            <button
              type="button"
              onClick={() => onNavigate("qr")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-blue-700 shadow-xs transition hover:bg-blue-50"
            >
              Open My QR Code
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Top Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            APAAR Status (Demo)
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${statusMeta.cls}`}
            >
              <StatusIcon className="h-3.5 w-3.5" />
              {apaarStatus}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("verification")}
            className="mt-3 text-xs font-semibold text-blue-700 hover:underline"
          >
            Manage verification →
          </button>
        </div>

        <StatCard
          title="Profile Completion"
          value={`${completionPct}%`}
          subtitle={`${completedCount} of ${checklist.length} fields completed`}
          icon={UserCheck}
          highlight="blue"
        />

        <StatCard
          title="Document Vault"
          value={docs.length}
          subtitle={`${docsVerified} verified · ${docsPending} pending · ${docsCorrection} fix`}
          icon={FileText}
          highlight="indigo"
        />

        <StatCard
          title="Pending Requests"
          value={pendingRequests}
          subtitle={
            student.consentGiven
              ? "QR sharing consent: ON"
              : "QR sharing consent: OFF"
          }
          icon={ShieldCheck}
          highlight="amber"
        />
      </div>

      {/* Profile Checklist & Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profile Completion Checklist */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Profile Completion</h3>
            <span className="text-sm font-bold text-blue-700">{completionPct}%</span>
          </div>

          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-500"
              style={{ width: `${completionPct}%` }}
            />
          </div>

          <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {checklist.map((item) => (
              <li
                key={item.label}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="font-medium text-slate-700">{item.label}</span>
                {item.done ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Done
                  </span>
                ) : (
                  <span className="font-semibold text-amber-600">Missing</span>
                )}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => onNavigate("profile")}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
          >
            Edit My Profile <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Recent Activity & Document Review Status */}
        <div className="space-y-6 lg:col-span-7">
          {/* Document Summary Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Document Summary</h3>
              <button
                type="button"
                onClick={() => onNavigate("documents")}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Open Vault →
              </button>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
                <p className="text-xl font-bold text-emerald-700">{docsVerified}</p>
                <p className="text-[11px] font-semibold text-emerald-800">Verified</p>
              </div>
              <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3">
                <p className="text-xl font-bold text-amber-700">{docsPending}</p>
                <p className="text-[11px] font-semibold text-amber-800">Pending Review</p>
              </div>
              <div className="rounded-xl border border-red-100 bg-red-50/70 p-3">
                <p className="text-xl font-bold text-red-700">{docsCorrection}</p>
                <p className="text-[11px] font-semibold text-red-800">Needs Fix</p>
              </div>
            </div>
          </div>

          {/* Recent Activity Feed */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-700" />
              <h3 className="text-base font-bold text-slate-900">Recent Activity</h3>
            </div>
            {(student.recentActivity || []).length === 0 ? (
              <p className="text-xs text-slate-500">No recent activity recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {student.recentActivity.slice(0, 5).map((act) => (
                  <div
                    key={act.id}
                    className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{act.title}</p>
                      <p className="text-xs text-slate-500">{act.detail}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {formatDateTime(act.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
