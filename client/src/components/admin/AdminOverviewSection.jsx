import { useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Building2,
  CheckCircle2,
  GraduationCap,
  ShieldCheck,
  Clock,
  AlertTriangle,
  FileText,
  Search,
  Sparkles,
  Activity,
} from "lucide-react";
import { formatDateTime } from "../../utils/apaar";

const WEEK_DAYS = [
  { day: "Mon", date: 7 },
  { day: "Tue", date: 8 },
  { day: "Wed", date: 9 },
  { day: "Thu", date: 10 },
  { day: "Fri", date: 11 },
  { day: "Sat", date: 12 },
  { day: "Sun", date: 13 },
];

const QUICK_MODULE_MAP = [
  { keywords: ["inst", "college", "campus", "nodal"], tab: "institutions" },
  { keywords: ["stud", "dup", "enroll", "apaar"], tab: "students" },
  { keywords: ["verif", "queue", "approve", "reject"], tab: "verification" },
  { keywords: ["acad", "doc", "mark", "course"], tab: "academics" },
  { keywords: ["stat", "chart", "report", "csv", "pdf"], tab: "analytics" },
  { keywords: ["comp", "consent", "gap"], tab: "compliance" },
  { keywords: ["audit", "log", "trail"], tab: "audit" },
  { keywords: ["notif", "announc", "notice"], tab: "notifications" },
  { keywords: ["role", "admin", "rbac", "user"], tab: "roles" },
  { keywords: ["pass", "set", "reset"], tab: "settings" },
];

const statusBadge = {
  approved: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  rejected: "bg-red-100 text-red-800",
  inactive: "bg-slate-100 text-slate-700",
};

const statusLabel = {
  approved: "Active",
  pending: "Pending",
  rejected: "Action Req",
  inactive: "Inactive",
};

/**
 * Dashboard V22 Bento Overview for AICTE Admin Portal:
 * Hero banner with tagline, 3 middle KPI & capsule cards covering all 7 overview stats,
 * segmented completion meter, calendar strip, campus highlight cards, and live audit feed.
 */
export default function AdminOverviewSection({ data, onNavigate }) {
  const [selectedDay, setSelectedDay] = useState(13);
  const [weekOffset, setWeekOffset] = useState(0);
  const [rightFeedTab, setRightFeedTab] = useState("audit"); // "audit" | "institutes"
  const [quickQuery, setQuickQuery] = useState("");

  const stats = data?.stats || {};
  const institutes = data?.institutes || [];
  const auditLogs = data?.auditLogs || [];

  const totalInst = stats.totalInstitutions ?? institutes.length;
  const activeInst = stats.activeInstitutions ?? 0;
  const activeInstPct =
    totalInst > 0 ? Math.round((activeInst / totalInst) * 100) : 0;

  const totalStu = stats.totalStudents ?? 0;
  const verifiedStu = stats.verifiedStudents ?? 0;
  const verifiedPct = totalStu > 0 ? Math.round((verifiedStu / totalStu) * 100) : 0;

  const totalTicks = 22;
  const filledTicks = Math.round((verifiedPct / 100) * totalTicks);

  const docsTotal = stats.academicDocuments ?? 0;
  const docsVerified = stats.docsVerified ?? 0;
  const docsPending = stats.docsPending ?? 0;
  const docsCorrection = stats.docsCorrection ?? 0;
  const pendingReqs = stats.pendingRequests ?? 0;
  const rejectedReqs = stats.rejectedOrActionRequired ?? 0;

  const capsuleMetrics = [
    {
      label: "Pending",
      value: pendingReqs,
      grad: "from-[#f29f74] to-[#fbe1d2]",
    },
    {
      label: "Action",
      value: rejectedReqs,
      grad: "from-[#6fd4a6] to-[#cbeee0]",
    },
    {
      label: "Docs",
      value: docsTotal,
      grad: "from-[#1b5e4a] to-[#74d3a7]",
    },
  ];
  const maxCapsule = Math.max(1, ...capsuleMetrics.map((c) => c.value));

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const q = quickQuery.trim().toLowerCase();
    if (!q) return;
    const hit = QUICK_MODULE_MAP.find((m) =>
      m.keywords.some((kw) => q.includes(kw))
    );
    onNavigate(hit ? hit.tab : "students");
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* LEFT / CENTER MAIN BENTO AREA */}
      <div className="space-y-4 xl:col-span-8">
        {/* Top Dark Forest-Emerald Hero Welcome Card */}
        <div className="animate-bento-in relative overflow-hidden rounded-[26px] bg-gradient-to-r from-[#13352b] via-[#173f33] to-[#1d4c3e] p-4 text-white shadow-md sm:p-6">
          <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-emerald-300/10 blur-2xl" />

          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="max-w-lg">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
                <Sparkles className="h-3 w-3" />
                Central Monitoring Console (Demo / Simulated)
              </div>

              <h2 className="mt-2.5 text-xl font-bold tracking-tight sm:text-[26px]">
                Institution-wide{" "}
                <span className="font-serif font-normal italic text-[#f5c07a]">
                  visibility
                </span>{" "}
                &amp; trusted records
              </h2>

              <p className="mt-1.5 text-xs leading-relaxed text-emerald-100/80 sm:text-sm">
                One platform. Institution-wide visibility. Trusted academic records.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate("verification")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#f4b975] px-4 py-2 text-xs font-bold text-[#102d24] shadow-xs transition hover:-translate-y-0.5 hover:bg-[#f7c88f]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Monitor Verification Queue
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("analytics")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                >
                  Analytics &amp; Exports
                </button>
              </div>
            </div>

            {/* Overlapping Circular Summary Snapshot */}
            <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
              <div className="flex items-center -space-x-2">
                <div
                  title="Registered Institutions"
                  className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#13352b] bg-[#9ce5c4] text-xs font-extrabold text-[#102d24]"
                >
                  {totalInst}I
                </div>
                <div
                  title="Registered Students"
                  className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#13352b] bg-[#f4b975] text-xs font-extrabold text-[#102d24]"
                >
                  {totalStu}S
                </div>
                <div
                  title="Academic Documents"
                  className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#13352b] bg-white/15 text-xs font-bold text-white backdrop-blur-xs"
                >
                  +{docsTotal}D
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-200">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                {activeInst} Active Campuses
              </span>
            </div>
          </div>
        </div>

        {/* Middle 3 Bento KPI & Chart Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Card 1: Institutions Registered vs Active */}
          <div
            onClick={() => onNavigate("institutions")}
            className="animate-bento-in stagger-1 cursor-pointer rounded-3xl border border-emerald-950/5 bg-white p-5 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-900">Institutions</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                <CheckCircle2 className="h-3 w-3" />
                {activeInst} Active
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold tracking-tight text-[#112e25]">
                {totalInst}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                registered
              </span>
            </div>

            <div className="mt-4 flex h-3 w-full gap-1 overflow-hidden rounded-full bg-[#e6efe9] p-0.5">
              <div
                className="h-full rounded-full bg-[#13352b] transition-all duration-500"
                style={{ width: `${Math.max(15, activeInstPct)}%` }}
              />
              <div
                className="h-full rounded-full bg-[#5ec499] transition-all duration-500"
                style={{ width: `${Math.max(8, 100 - activeInstPct)}%` }}
              />
            </div>

            <div className="mt-2.5 flex justify-between text-[11px] text-slate-500">
              <span>Onboarded Network</span>
              <span className="font-semibold text-[#13352b]">
                {activeInstPct}% Active
              </span>
            </div>
          </div>

          {/* Card 2: Students & Verified Count */}
          <div
            onClick={() => onNavigate("students")}
            className="animate-bento-in stagger-2 cursor-pointer rounded-3xl border border-emerald-950/5 bg-white p-5 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-slate-900">Students</p>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                <ArrowUpRight className="h-3 w-3" />
                {verifiedStu} Verified
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold tracking-tight text-[#112e25]">
                {totalStu}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                registered profiles
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-[#e7f3ec] px-2.5 py-0.5 text-[11px] font-semibold text-[#13352b]">
                ✓ Masked APAAR IDs
              </span>
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                {pendingReqs} Pending
              </span>
            </div>
          </div>

          {/* Card 3: Queue & Documents Capsule Chart */}
          <div
            onClick={() => onNavigate("academics")}
            className="animate-bento-in stagger-3 cursor-pointer rounded-3xl border border-emerald-950/5 bg-white p-5 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-slate-900">Queue &amp; Docs</p>
              <span className="text-[11px] font-semibold text-slate-400">
                {docsTotal} files
              </span>
            </div>

            <div className="mt-4 flex h-24 items-end justify-around gap-3 px-2">
              {capsuleMetrics.map((bar) => {
                const pct = Math.max(
                  24,
                  Math.min(100, Math.round((bar.value / maxCapsule) * 100))
                );
                return (
                  <div
                    key={bar.label}
                    className="flex flex-1 flex-col items-center gap-1.5"
                  >
                    <span className="text-[10px] font-bold text-slate-700">
                      {bar.value}
                    </span>
                    <div className="flex h-14 w-full max-w-[34px] items-end rounded-2xl bg-[#eef4f0] p-1">
                      <div
                        className={`animate-bar-rise w-full rounded-xl bg-gradient-to-b ${bar.grad} transition-all duration-500`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-500">
                      {bar.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom 2 Bento Cards: All 7 Overview Metrics + Quick Governance */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {/* Segmented Verification Meter + Complete 7-Stat Matrix */}
          <div className="animate-bento-in stagger-3 rounded-3xl border border-emerald-950/5 bg-white p-5 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md md:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Verification &amp; Compliance Rate
                </p>
                <p className="text-[11px] text-slate-500">
                  {verifiedStu} of {totalStu} students verified ·{" "}
                  {docsVerified}/{docsTotal} documents verified ({docsPending}{" "}
                  pending, {docsCorrection} fix)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("compliance")}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#13352b]"
              >
                Compliance
              </button>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-[#112e25]">
                {verifiedPct}%
              </span>
              <span className="text-xs font-medium text-emerald-700">
                Demo / Simulated completion
              </span>
            </div>

            {/* Segmented Vertical Pill Meter (matches Student V22 Statistics widget) */}
            <div className="mt-3 flex items-center gap-0.5 sm:gap-1">
              {Array.from({ length: totalTicks }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-5 flex-1 rounded-full transition-colors duration-300 ${
                    idx < filledTicks ? "bg-[#195e4a]" : "bg-[#dce9e2]"
                  }`}
                />
              ))}
            </div>

            {/* Clickable Breakdown Tiles for Pending & Rejected/Action & Docs */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => onNavigate("institutions")}
                className="rounded-2xl bg-[#f3f8f5] p-3 text-left transition hover:bg-[#e7f2ec]"
              >
                <Building2 className="h-3.5 w-3.5 text-[#13352b]" />
                <p className="mt-1 text-lg font-extrabold text-[#112e25]">
                  {activeInst}/{totalInst}
                </p>
                <p className="text-[10px] font-semibold text-slate-600">
                  Active Inst
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("students")}
                className="rounded-2xl bg-[#f3f8f5] p-3 text-left transition hover:bg-[#e7f2ec]"
              >
                <GraduationCap className="h-3.5 w-3.5 text-[#13352b]" />
                <p className="mt-1 text-lg font-extrabold text-[#112e25]">
                  {verifiedStu}/{totalStu}
                </p>
                <p className="text-[10px] font-semibold text-slate-600">
                  Verified Stu
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("verification")}
                className="rounded-2xl bg-[#f3f8f5] p-3 text-left transition hover:bg-[#e7f2ec]"
              >
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                <p className="mt-1 text-lg font-extrabold text-[#112e25]">
                  {pendingReqs}
                </p>
                <p className="text-[10px] font-semibold text-slate-600">
                  Pending Req
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="rounded-2xl bg-[#f3f8f5] p-3 text-left transition hover:bg-[#e7f2ec]"
              >
                <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                <p className="mt-1 text-lg font-extrabold text-[#112e25]">
                  {rejectedReqs} · {docsTotal}D
                </p>
                <p className="text-[10px] font-semibold text-slate-600">
                  Action · Docs
                </p>
              </button>
            </div>
          </div>

          {/* Search Jump Bar + Governance Control Promo Card */}
          <div className="animate-bento-in stagger-4 flex flex-col justify-between gap-4 md:col-span-5">
            <form
              onSubmit={handleQuickSearch}
              className="flex items-center gap-2 rounded-full border border-emerald-950/5 bg-white px-4 py-2.5 shadow-xs"
            >
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Jump to institutions, audit, roles..."
                className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
              />
            </form>

            <div className="flex flex-1 flex-col justify-between rounded-3xl border border-emerald-950/5 bg-gradient-to-br from-[#e7f4ed] via-white to-[#f4faf7] p-5 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                    Audit Active
                  </span>
                </div>
                <h3 className="mt-3 text-base font-bold text-[#112e25]">
                  Oversight Without Exposure
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  APAAR numbers stay masked while every export, flag, and profile access is logged.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("audit")}
                className="mt-4 w-full rounded-full bg-[#13352b] py-2 text-xs font-bold text-white transition hover:bg-[#1b4a3c]"
              >
                Inspect Audit Trail ({auditLogs.length})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: CALENDAR + CAMPUSES STRIP + LIVE AUDIT/INSTITUTE SWITCHER */}
      <div className="space-y-4 xl:col-span-4">
        {/* Mini Calendar Week Strip */}
        <div className="animate-bento-in stagger-1 rounded-3xl border border-emerald-950/5 bg-white p-5 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">December, 2026</h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 7)}
                aria-label="Previous week"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 7)}
                aria-label="Next week"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-0.5 text-center sm:gap-1">
            {WEEK_DAYS.map((item) => {
              const displayDate = Math.max(
                1,
                Math.min(31, item.date + weekOffset)
              );
              const active = selectedDay === displayDate;
              return (
                <button
                  key={item.day}
                  type="button"
                  onClick={() => setSelectedDay(displayDate)}
                  className={`flex flex-col items-center rounded-xl py-1.5 text-[11px] transition sm:rounded-2xl sm:py-2 sm:text-xs ${
                    active
                      ? "bg-[#13352b] text-white shadow-sm"
                      : "text-slate-600 hover:bg-[#eef5f1]"
                  }`}
                >
                  <span className="text-[10px] opacity-75">{item.day}</span>
                  <span className="mt-1 font-bold">{displayDate}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Participating Campuses Highlight Strip (matches Recent Documents 3-tile strip) */}
        <div className="animate-bento-in stagger-2 rounded-3xl border border-emerald-950/5 bg-white p-5 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Participating Campuses
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("institutions")}
              className="text-xs font-semibold text-[#13352b] hover:underline"
            >
              Manage all ({institutes.length})
            </button>
          </div>

          <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0">
            {institutes.slice(0, 3).map((inst, idx) => {
              const tints = [
                "bg-emerald-50 text-emerald-700",
                "bg-blue-50 text-blue-700",
                "bg-amber-50 text-amber-700",
              ];
              return (
                <button
                  key={inst.id}
                  type="button"
                  onClick={() => onNavigate("institutions")}
                  className="flex min-w-[132px] shrink-0 flex-col justify-between rounded-2xl border border-slate-100 bg-[#f8fbf9] p-2.5 text-left transition hover:border-emerald-200 hover:bg-[#eef6f1] sm:min-w-0 sm:shrink"
                >
                  <div
                    className={`flex h-9 w-full items-center justify-center rounded-xl ${
                      tints[idx % tints.length]
                    }`}
                  >
                    <Building2 className="h-4 w-4" />
                  </div>
                  <p className="mt-2 line-clamp-2 text-[11px] font-bold text-slate-800">
                    {inst.code}
                  </p>
                  <span className="mt-1 text-[9px] font-medium text-slate-500">
                    {inst.studentsCount} stu · {statusLabel[inst.status] || inst.status}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Updates Switcher (Audit Trail | Institutions) */}
        <div className="animate-bento-in stagger-3 rounded-3xl border border-emerald-950/5 bg-white p-5 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#13352b]" />
              <h3 className="text-sm font-bold text-slate-900">Live Activity</h3>
            </div>

            <div className="inline-flex rounded-full bg-[#eef4f0] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setRightFeedTab("audit")}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  rightFeedTab === "audit"
                    ? "bg-[#13352b] text-white"
                    : "text-slate-600"
                }`}
              >
                Audit
              </button>
              <button
                type="button"
                onClick={() => setRightFeedTab("institutes")}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  rightFeedTab === "institutes"
                    ? "bg-[#13352b] text-white"
                    : "text-slate-600"
                }`}
              >
                Campuses
              </button>
            </div>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {rightFeedTab === "audit"
              ? auditLogs.slice(0, 3).map((log) => (
                  <div
                    key={log.id}
                    onClick={() => onNavigate("audit")}
                    className="flex cursor-pointer items-start justify-between gap-2.5 rounded-2xl border border-slate-100 bg-[#f9fcfa] p-3 transition hover:border-emerald-200"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {log.action}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {log.actorName} · {log.target}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {formatDateTime(log.timestamp)}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#13352b] ring-1 ring-slate-200">
                      View
                    </span>
                  </div>
                ))
              : institutes.slice(0, 4).map((inst) => (
                  <div
                    key={inst.id}
                    onClick={() => onNavigate("institutions")}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-[#f9fcfa] p-3 transition hover:border-emerald-200"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {inst.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {inst.code} · {inst.studentsCount} students
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        statusBadge[inst.status] || statusBadge.pending
                      }`}
                    >
                      {statusLabel[inst.status] || inst.status}
                    </span>
                  </div>
                ))}
          </div>

          <button
            type="button"
            onClick={() =>
              onNavigate(rightFeedTab === "audit" ? "audit" : "institutions")
            }
            className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#13352b] hover:underline"
          >
            <FileText className="h-3 w-3" />
            {rightFeedTab === "audit"
              ? `Explore all ${auditLogs.length} audit events →`
              : `View all ${institutes.length} institutions →`}
          </button>
        </div>
      </div>
    </div>
  );
}
