import { useState } from "react";
import {
  Building2,
  ShieldCheck,
  Clock,
  FileText,
  Search,
  Sparkles,
  Activity,
} from "lucide-react";
import { formatDateTime } from "../../utils/apaar";
import { buildLiveCalendarWeek } from "../../utils/calendar";
import Lazy3DStage from "../common/Lazy3DStage";
import {
  ControlShieldCard,
  InteractiveWeekStrip,
  NodeConstellationStrip,
  RadialCompletionRing,
  TelemetrySpectrumMeter,
} from "../common/DashboardVisuals";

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

const statusLabel = {
  approved: "Active",
  pending: "Pending",
  rejected: "Action Req",
  inactive: "Inactive",
};

/**
 * Dashboard V22 Bento Overview for Platform Admin Portal mirroring the exact video design.
 */
export default function AdminOverviewSection({ data, dataScope = "all", onNavigate }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const calendarWeek = buildLiveCalendarWeek(weekOffset);
  const [selectedIso, setSelectedIso] = useState("");
  const activeIso = selectedIso || calendarWeek.todayIso;
  const [statsMode, setStatsMode] = useState("students"); // "students" | "docs"
  const [rightFeedTab, setRightFeedTab] = useState("audit");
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

  const docsTotal = stats.academicDocuments ?? 0;
  const docsVerified = stats.docsVerified ?? 0;
  const docsPct = docsTotal > 0 ? Math.round((docsVerified / docsTotal) * 100) : 0;
  const pendingReqs = stats.pendingRequests ?? 0;
  const rejectedReqs = stats.rejectedOrActionRequired ?? 0;

  const meterPct = statsMode === "students" ? verifiedPct : docsPct;
  const adminEventDates = [
    ...auditLogs.map((l) => l.timestamp),
    ...institutes.map((i) => i.reviewedAt || i.submittedAt),
  ].filter(Boolean);

  const instTones = [
    "bg-[#DBEAFE] text-[#0F254A]",
    "bg-[#fbe4d4] text-[#843c16]",
    "bg-[#e3ebff] text-[#1d3a8a]",
  ];
  const campusNodes = institutes.slice(0, 3).map((inst, i) => ({
    key: inst.id,
    code: String(inst.code || "INST").slice(0, 4),
    label: `${inst.studentsCount} Stu`,
    sublabel: statusLabel[inst.status] || inst.status,
    tone: instTones[i % instTones.length],
    dotColor: inst.status === "approved" ? "bg-emerald-500" : "bg-amber-400",
    pulse: inst.status === "approved" && i === 0,
  }));

  const capsuleMetrics = [
    {
      label: "Pending",
      value: pendingReqs,
      grad: "from-[#f59f72] to-[#fbe0d1]",
    },
    {
      label: "Action",
      value: rejectedReqs,
      grad: "from-[#2563EB] to-[#BFDBFE]",
    },
    {
      label: "Docs",
      value: docsTotal,
      grad: "from-[#1E40AF] to-[#60A5FA]",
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
      {/* LEFT / CENTER 8 COLUMNS */}
      <div className="space-y-4 xl:col-span-8">
        <div className="animate-bento-in v22-hero overflow-hidden rounded-[24px] p-4 text-white sm:rounded-[26px] sm:p-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
          >
            <div className="v22-aurora-blob absolute -top-24 right-8 h-64 w-64 rounded-full bg-[#60A5FA]/20 blur-3xl" />
            <div className="absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-[#f4b975]/10 blur-3xl" />
            <div className="animate-orbit-3d absolute -right-10 -bottom-14 h-52 w-52 rounded-full border border-[#93C5FD]/25" />
            <div className="animate-orbit-3d-reverse absolute top-4 right-24 hidden h-36 w-36 rounded-full border border-dashed border-white/10 sm:block" />
          </div>

          <div
            style={{ transformStyle: "preserve-3d" }}
            className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center sm:gap-5"
          >
            <div className="max-w-lg" style={{ transform: "translateZ(18px)" }}>
              <div className="v22-pill-glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#93C5FD]">
                <Sparkles className="h-3 w-3" />
                Central Monitoring Console
                {dataScope === "demo"
                  ? " (Demo / Simulated)"
                  : dataScope === "real"
                    ? " · Official APAAR & AICTE APIs Not Connected"
                    : ""}
              </div>

              <h2 className="mt-3 text-xl font-extrabold leading-tight tracking-tight sm:text-[31px]">
                Institution-wide{" "}
                <span className="font-serif text-[1.15em] font-normal italic text-[#f5c07a]">
                  visibility
                </span>{" "}
                &amp; trusted records
              </h2>

              <p className="mt-1.5 text-xs font-medium leading-relaxed text-blue-100/85 sm:text-sm">
                One platform. Institution-wide visibility. Trusted academic records.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate("verification")}
                  className="v22-cta-amber inline-flex items-center gap-1.5 rounded-full px-4.5 py-2 text-xs font-extrabold text-[#0B1D3A]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verification Queue
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("analytics")}
                  className="v22-pill-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  Analytics &amp; Exports
                </button>
              </div>
            </div>

            <div
              className="flex shrink-0 flex-col items-start gap-2.5 sm:items-end"
              style={{ transform: "translateZ(24px)" }}
            >
              <div className="flex items-center gap-3">
                <div className="v22-pill-glass flex items-center gap-2.5 rounded-2xl px-3 py-2">
                  <RadialCompletionRing
                    percent={activeInstPct}
                    size={46}
                    strokeWidth={4.5}
                    label="Active institution coverage"
                    dark
                    accentColor="#f4b975"
                  />
                  <div className="text-left">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200/80">
                      Campuses
                    </p>
                    <p className="text-xs font-extrabold text-white tabular-nums">
                      {activeInst}/{totalInst} active
                    </p>
                  </div>
                </div>
                <Lazy3DStage
                  variant="shield"
                  accentRole="Admin"
                  className="h-24 w-24 sm:h-28 sm:w-28"
                />
              </div>

              <div className="animate-float-3d flex items-center -space-x-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0F254A] bg-[#93C5FD] text-xs font-extrabold text-[#0B1D3A]">
                  {totalInst}I
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0F254A] bg-[#f4b975] text-xs font-extrabold text-[#0B1D3A]">
                  {totalStu}S
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0F254A] bg-white/15 text-xs font-bold text-white backdrop-blur-xs">
                  +{docsTotal}D
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-200">
                <span className="login-pulse-dot h-2 w-2 rounded-full bg-emerald-400" />
                {activeInst} Active Campuses
              </span>
            </div>
          </div>
        </div>

        {/* Middle 3 Video-Style Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Card 1: Campuses Constellation */}
          <div
            onClick={() => onNavigate("institutions")}
            className="animate-bento-in stagger-1 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Campuses</p>
              <span className="rounded-full bg-[#E4EEFC] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8] tabular-nums">
                {activeInst}/{totalInst} Active
              </span>
            </div>

            {campusNodes.length === 0 ? (
              <p className="v22-capsule-well mt-5 rounded-2xl border border-dashed border-[#0F254A]/15 px-3 py-5 text-center text-xs text-slate-500">
                No campuses registered yet.
              </p>
            ) : (
              <NodeConstellationStrip nodes={campusNodes} />
            )}
          </div>

          {/* Card 2: Network Data Progress */}
          <div
            onClick={() => onNavigate("students")}
            className="animate-bento-in stagger-2 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Registry Data</p>
              <span className="rounded-full bg-[#E4EEFC] px-2 py-0.5 text-xs font-extrabold text-[#1D4ED8] tabular-nums">
                {verifiedStu} Verified
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-3xl font-black tracking-tight text-[#0B1D3A] tabular-nums">
                {totalStu} Stu
              </span>
              <span className="text-xs font-semibold text-slate-400 tabular-nums">
                {docsTotal} docs
              </span>
            </div>

            <div className="mt-3.5 space-y-2.5">
              <div className="v22-capsule-well flex h-2.5 w-full overflow-hidden rounded-full">
                <div
                  className="rounded-full bg-gradient-to-r from-[#0F254A] to-[#1D4ED8] transition-all duration-500"
                  style={{ width: activeInstPct === 0 ? "0%" : `${Math.max(8, activeInstPct)}%` }}
                />
              </div>
              <div className="v22-capsule-well flex h-2.5 w-full overflow-hidden rounded-full">
                <div
                  className="rounded-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA] transition-all duration-500"
                  style={{ width: verifiedPct === 0 ? "0%" : `${Math.max(8, verifiedPct)}%` }}
                />
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-slate-500 tabular-nums">
              <span>• Inst {totalInst > 0 ? `${activeInstPct}%` : "N/A"}</span>
              <span>• Verified {totalStu > 0 ? `${verifiedPct}%` : "N/A"}</span>
            </div>
          </div>

          {/* Card 3: Queue & Docs Capsule Chart */}
          <div
            onClick={() => onNavigate("academics")}
            className="animate-bento-in stagger-3 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Queue &amp; Docs</p>
              <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                {docsTotal} files
              </span>
            </div>

            <div className="mt-4 flex h-24 items-end justify-around gap-3 px-1">
              {capsuleMetrics.map((bar) => {
                const pct =
                  bar.value === 0
                    ? 8
                    : Math.max(24, Math.min(100, Math.round((bar.value / maxCapsule) * 100)));
                return (
                  <div
                    key={bar.label}
                    className="group flex flex-1 flex-col items-center gap-1.5"
                  >
                    <span className="rounded-full bg-[#EDF2FA] px-2 py-0.5 text-[10px] font-extrabold text-[#0B1D3A] tabular-nums transition group-hover:bg-[#0F254A] group-hover:text-white">
                      {bar.value}
                    </span>
                    <div className="v22-capsule-well flex h-16 w-full max-w-[36px] items-end rounded-2xl p-1">
                      <div
                        className={`animate-bar-rise w-full rounded-xl bg-gradient-to-b shadow-xs ${bar.grad}`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500">
                      {bar.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom 2 Video-Style Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-4 hover:-translate-y-1 sm:p-5 md:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <RadialCompletionRing
                  percent={meterPct}
                  size={38}
                  strokeWidth={4}
                  accentColor="#1D4ED8"
                />
                <p className="text-sm font-extrabold text-[#0B1D3A]">Statistics</p>
              </div>
              <div className="inline-flex rounded-full bg-[#EDF2FA] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setStatsMode("students")}
                  className={`rounded-full px-3 py-1 transition ${
                    statsMode === "students"
                      ? "bg-[#0F254A] text-white"
                      : "text-slate-600"
                  }`}
                >
                  Students
                </button>
                <button
                  type="button"
                  onClick={() => setStatsMode("docs")}
                  className={`rounded-full px-3 py-1 transition ${
                    statsMode === "docs"
                      ? "bg-[#0F254A] text-white"
                      : "text-slate-600"
                  }`}
                >
                  Docs
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black tracking-tight text-[#0B1D3A] tabular-nums">
                {statsMode === "students"
                  ? `${verifiedStu} / ${totalStu}`
                  : `${docsVerified} / ${docsTotal}`}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {statsMode === "students"
                  ? `verified student profiles${dataScope === "demo" ? " (Demo)" : ""}`
                  : "academic documents verified"}
              </span>
            </div>

            <TelemetrySpectrumMeter percent={meterPct} totalTicks={24} />

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate("verification")}
                className="v22-subcard group flex flex-col items-center rounded-2xl p-4 text-center"
              >
                <Clock className="h-5 w-5 text-[#0F254A] transition-transform group-hover:scale-110" />
                <p className="mt-1.5 text-xl font-black text-[#0B1D3A] tabular-nums">
                  {pendingReqs}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Pending Requests
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("compliance")}
                className="v22-subcard group flex flex-col items-center rounded-2xl p-4 text-center"
              >
                <FileText className="h-5 w-5 text-[#1D4ED8] transition-transform group-hover:scale-110" />
                <p className="mt-1.5 text-xl font-black text-[#0B1D3A] tabular-nums">
                  {rejectedReqs} · {docsTotal}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Action · Total Docs
                </p>
              </button>
            </div>
          </div>

          <div className="animate-bento-in stagger-4 flex flex-col justify-between gap-3 md:col-span-5">
            <div className="space-y-2">
              <form
                onSubmit={handleQuickSearch}
                className="v22-card flex items-center justify-between gap-2 rounded-full px-4 py-2.5"
              >
                <input
                  type="text"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Search through workspace..."
                  className="w-full bg-transparent text-xs font-medium text-[#0B1D3A] placeholder-slate-400 focus:outline-none"
                />
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
              </form>
              <div className="flex flex-wrap gap-1.5 px-1">
                {[
                  { label: "AI Intelligence", tab: "intelligence" },
                  { label: "Campuses", tab: "institutions" },
                  { label: "Queue", tab: "verification" },
                  { label: "Audit", tab: "audit" },
                ].map((chip) => (
                  <button
                    key={chip.tab}
                    type="button"
                    onClick={() => onNavigate(chip.tab)}
                    className="rounded-full border border-[#0F254A]/10 bg-white/80 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#0F254A] transition hover:border-[#1D4ED8]/35 hover:bg-[#E8F0FC]"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            <ControlShieldCard
              badgeText="Audit Active"
              title="Oversight Without Exposure"
              description="APAAR IDs stay masked while every export, flag, and view is logged."
              ctaLabel={`Inspect Audit Trail (${auditLogs.length})`}
              onAction={() => onNavigate("audit")}
            />
          </div>
        </div>
      </div>

      {/* RIGHT 4 COLUMNS */}
      <div className="space-y-4 xl:col-span-4">
        <InteractiveWeekStrip
          calendarWeek={calendarWeek}
          activeIso={activeIso}
          onSelectIso={setSelectedIso}
          onShiftWeek={(delta) => setWeekOffset((w) => w + delta)}
          onResetToday={() => {
            setWeekOffset(0);
            setSelectedIso("");
          }}
          eventDates={adminEventDates}
          summaryText={dataScope === "real" ? "Registered Scope" : dataScope === "demo" ? "Demo Scope" : "All Governance"}
        />

        {/* 3 Horizontal Preview Cards */}
        <div className="animate-bento-in stagger-2 v22-card rounded-3xl p-5 hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0B1D3A]">Institutions</h3>
            <button
              type="button"
              onClick={() => onNavigate("institutions")}
              className="text-xs font-bold text-[#1D4ED8] hover:underline"
            >
              All ({institutes.length})
            </button>
          </div>

          <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0">
            {institutes.slice(0, 3).map((inst, idx) => {
              const tints = [
                "bg-[#E4EEFC] text-[#0F254A]",
                "bg-[#e9effc] text-[#1d3a8a]",
                "bg-[#fbe9dc] text-[#843c16]",
              ];
              return (
                <button
                  key={inst.id}
                  type="button"
                  onClick={() => onNavigate("institutions")}
                  className="flex min-w-[120px] shrink-0 flex-col justify-between rounded-2xl border border-slate-100 bg-[#F7FAFE] p-2.5 text-left transition hover:border-blue-200 hover:bg-[#F0F5FC] sm:min-w-0 sm:shrink"
                >
                  <div
                    className={`flex h-12 w-full items-center justify-center rounded-xl ${
                      tints[idx % tints.length]
                    }`}
                  >
                    <Building2 className="h-5 w-5" />
                  </div>
                  <p className="mt-2 line-clamp-2 text-[11px] font-bold text-[#0B1D3A]">
                    {inst.code}
                  </p>
                  <span className="mt-1 text-[9px] font-medium text-slate-400">
                    {statusLabel[inst.status] || inst.status}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Updates Feed */}
        <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-4 hover:-translate-y-1 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#0F254A]" />
              <h3 className="text-sm font-extrabold text-[#0B1D3A]">Live Activity</h3>
            </div>

            <div className="inline-flex rounded-full bg-[#EDF2FA] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setRightFeedTab("audit")}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  rightFeedTab === "audit"
                    ? "bg-[#0F254A] text-white"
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
                    ? "bg-[#0F254A] text-white"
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
                    className="v22-subcard flex cursor-pointer items-center justify-between gap-2 rounded-2xl p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0B1D3A]">
                        {log.action}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {log.actorName} · {log.target}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {formatDateTime(log.timestamp)}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#0F254A] px-2.5 py-0.5 text-[10px] font-bold text-[#93C5FD]">
                      View
                    </span>
                  </div>
                ))
              : institutes.slice(0, 3).map((inst) => (
                  <div
                    key={inst.id}
                    onClick={() => onNavigate("institutions")}
                    className="v22-subcard flex cursor-pointer items-center justify-between gap-2 rounded-2xl p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0B1D3A]">
                        {inst.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {inst.code} · {inst.studentsCount} students
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#0F254A] px-2.5 py-0.5 text-[10px] font-bold text-[#93C5FD]">
                      {statusLabel[inst.status] || inst.status}
                    </span>
                  </div>
                ))}
          </div>
        </div>
      </div>
    </div>
  );
}
