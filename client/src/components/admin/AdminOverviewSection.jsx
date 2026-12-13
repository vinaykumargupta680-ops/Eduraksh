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
        <div className="animate-bento-in v22-hero relative overflow-hidden rounded-[26px] p-5 text-white sm:p-7">
          <div className="pointer-events-none absolute -top-20 -right-10 h-56 w-56 rounded-full bg-[#9ce5c4]/18 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 left-12 h-44 w-44 rounded-full bg-[#f4b975]/15 blur-2xl" />

          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="max-w-lg">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#9ce5c4]/25 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#9ce5c4]">
                <Sparkles className="h-3 w-3" />
                Central Monitoring Console (Demo / Simulated)
              </div>

              <h2 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-[30px]">
                Institution-wide{" "}
                <span className="font-serif font-normal italic text-[#f5c07a]">
                  visibility
                </span>{" "}
                &amp; trusted records
              </h2>

              <p className="mt-1.5 text-xs font-medium leading-relaxed text-emerald-50/90 sm:text-sm">
                One platform. Institution-wide visibility. Trusted academic records.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate("verification")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#f4b975] px-4.5 py-2.5 text-xs font-extrabold text-[#102d24] shadow-md transition hover:-translate-y-0.5 hover:bg-[#f7c88f]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Monitor Verification Queue
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("analytics")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/12 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/20"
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
            className="animate-bento-in stagger-1 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-[#0d261f]">Institutions</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                <CheckCircle2 className="h-3 w-3" />
                {activeInst} Active
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-4xl font-black tracking-tight text-[#0d261f]">
                {totalInst}
              </span>
              <span className="text-xs font-bold text-slate-500">
                registered
              </span>
            </div>

            <div className="mt-4 flex h-3.5 w-full gap-1 overflow-hidden rounded-full bg-[#dcebe3] p-0.5 shadow-inner">
              <div
                className="h-full rounded-full bg-[#13352b] transition-all duration-500"
                style={{ width: `${Math.max(15, activeInstPct)}%` }}
              />
              <div
                className="h-full rounded-full bg-[#3ebd87] transition-all duration-500"
                style={{ width: `${Math.max(8, 100 - activeInstPct)}%` }}
              />
            </div>

            <div className="mt-2.5 flex justify-between text-xs font-medium text-slate-600">
              <span>Onboarded Network</span>
              <span className="font-extrabold text-[#13352b]">
                {activeInstPct}% Active
              </span>
            </div>
          </div>

          {/* Card 2: Students & Verified Count */}
          <div
            onClick={() => onNavigate("students")}
            className="animate-bento-in stagger-2 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0d261f]">Students</p>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#e1f2e9] px-2.5 py-0.5 text-[11px] font-extrabold text-[#13352b]">
                <ArrowUpRight className="h-3 w-3" />
                {verifiedStu} Verified
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-4xl font-black tracking-tight text-[#0d261f]">
                {totalStu}
              </span>
              <span className="text-xs font-bold text-slate-500">
                registered profiles
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-[#e1f2e9] px-2.5 py-0.5 text-[11px] font-bold text-[#102d24] ring-1 ring-[#13352b]/10">
                ✓ Masked APAAR IDs
              </span>
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
                {pendingReqs} Pending
              </span>
            </div>
          </div>

          {/* Card 3: Queue & Documents Capsule Chart */}
          <div
            onClick={() => onNavigate("academics")}
            className="animate-bento-in stagger-3 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0d261f]">Queue &amp; Docs</p>
              <span className="rounded-full bg-[#edf5f0] px-2 py-0.5 text-[11px] font-bold text-[#195e4a]">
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
                    <span className="text-[11px] font-extrabold text-[#0d261f]">
                      {bar.value}
                    </span>
                    <div className="flex h-14 w-full max-w-[38px] items-end rounded-2xl bg-[#e3efe8] p-1 shadow-inner">
                      <div
                        className={`animate-bar-rise w-full rounded-xl bg-gradient-to-b ${bar.grad} shadow-xs transition-all duration-500`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-slate-600">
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
          <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-5 hover:-translate-y-1 md:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-base font-extrabold text-[#0d261f]">
                  Verification &amp; Compliance Rate
                </p>
                <p className="text-xs font-medium text-slate-600">
                  {verifiedStu} of {totalStu} students verified ·{" "}
                  {docsVerified}/{docsTotal} documents verified ({docsPending}{" "}
                  pending, {docsCorrection} fix)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("compliance")}
                className="rounded-full border border-[#13352b]/15 bg-[#e6f3ec] px-3.5 py-1.5 text-xs font-bold text-[#13352b] transition hover:bg-[#13352b] hover:text-white"
              >
                Compliance
              </button>
            </div>

            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="text-4xl font-black tracking-tight text-[#0d261f]">
                {verifiedPct}%
              </span>
              <span className="rounded-full bg-[#e1f2e9] px-2.5 py-0.5 text-xs font-bold text-[#13352b]">
                Demo / Simulated completion
              </span>
            </div>

            {/* Segmented Vertical Pill Meter (matches Student V22 Statistics widget) */}
            <div className="mt-3 flex items-center gap-0.5 sm:gap-1">
              {Array.from({ length: totalTicks }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-5 flex-1 rounded-full transition-colors duration-300 ${
                    idx < filledTicks ? "bg-[#195e4a] shadow-2xs" : "bg-[#d4e5dc]"
                  }`}
                />
              ))}
            </div>

            {/* Clickable Breakdown Tiles for Pending & Rejected/Action & Docs */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => onNavigate("institutions")}
                className="v22-subcard rounded-2xl p-3 text-left"
              >
                <Building2 className="h-4 w-4 text-[#13352b]" />
                <p className="mt-1 text-xl font-black text-[#0d261f]">
                  {activeInst}/{totalInst}
                </p>
                <p className="text-[11px] font-bold text-[#195e4a]">
                  Active Inst
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("students")}
                className="v22-subcard rounded-2xl p-3 text-left"
              >
                <GraduationCap className="h-4 w-4 text-[#13352b]" />
                <p className="mt-1 text-xl font-black text-[#0d261f]">
                  {verifiedStu}/{totalStu}
                </p>
                <p className="text-[11px] font-bold text-[#195e4a]">
                  Verified Stu
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("verification")}
                className="v22-subcard rounded-2xl p-3 text-left"
              >
                <Clock className="h-4 w-4 text-amber-600" />
                <p className="mt-1 text-xl font-black text-[#0d261f]">
                  {pendingReqs}
                </p>
                <p className="text-[11px] font-bold text-[#195e4a]">
                  Pending Req
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="v22-subcard rounded-2xl p-3 text-left"
              >
                <AlertTriangle className="h-4 w-4 text-rose-600" />
                <p className="mt-1 text-xl font-black text-[#0d261f]">
                  {rejectedReqs} · {docsTotal}D
                </p>
                <p className="text-[11px] font-bold text-[#195e4a]">
                  Action · Docs
                </p>
              </button>
            </div>
          </div>

          {/* Search Jump Bar + Governance Control Promo Card */}
          <div className="animate-bento-in stagger-4 flex flex-col justify-between gap-4 md:col-span-5">
            <form
              onSubmit={handleQuickSearch}
              className="v22-card flex items-center gap-2 rounded-full px-4 py-2.5"
            >
              <Search className="h-4 w-4 shrink-0 text-[#195e4a]" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Jump to institutions, audit, roles..."
                className="w-full bg-transparent text-xs font-medium text-[#0d261f] placeholder-slate-500 focus:outline-none"
              />
            </form>

            <div className="v22-card flex flex-1 flex-col justify-between rounded-3xl bg-gradient-to-br from-[#e2f3ea]/85 via-white/75 to-[#f4faf7]/80 p-5 hover:-translate-y-1">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4] shadow-xs">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-900 ring-1 ring-emerald-300">
                    Audit Active
                  </span>
                </div>
                <h3 className="mt-3 text-base font-extrabold text-[#0d261f]">
                  Oversight Without Exposure
                </h3>
                <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600">
                  APAAR numbers stay masked while every export, flag, and profile access is logged.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("audit")}
                className="mt-4 w-full rounded-full bg-[#13352b] py-2.5 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:bg-[#1b4a3c]"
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
        <div className="animate-bento-in stagger-1 v22-card rounded-3xl p-5 hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0d261f]">December, 2026</h3>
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
        <div className="animate-bento-in stagger-2 v22-card rounded-3xl p-5 hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0d261f]">
              Participating Campuses
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("institutions")}
              className="rounded-full bg-[#e6f3ec] px-2.5 py-0.5 text-xs font-bold text-[#13352b] hover:bg-[#d3eadc]"
            >
              Manage all ({institutes.length})
            </button>
          </div>

          <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0">
            {institutes.slice(0, 3).map((inst, idx) => {
              const tints = [
                "bg-emerald-100/80 text-emerald-800",
                "bg-sky-100/80 text-sky-800",
                "bg-amber-100/80 text-amber-800",
              ];
              return (
                <button
                  key={inst.id}
                  type="button"
                  onClick={() => onNavigate("institutions")}
                  className="v22-subcard flex min-w-[132px] shrink-0 flex-col justify-between rounded-2xl p-2.5 text-left sm:min-w-0 sm:shrink"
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
        <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-5 hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#e1f2e9] text-[#13352b]">
                <Activity className="h-3.5 w-3.5" />
              </span>
              <h3 className="text-sm font-extrabold text-[#0d261f]">Live Activity</h3>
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
                    className="v22-subcard flex cursor-pointer items-start justify-between gap-2.5 rounded-2xl p-3"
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
                    className="v22-subcard flex cursor-pointer items-center justify-between gap-2 rounded-2xl p-3"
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
