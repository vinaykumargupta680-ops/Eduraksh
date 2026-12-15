import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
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

  const totalTicks = 24;
  const meterPct = statsMode === "students" ? verifiedPct : docsPct;
  const filledTicks = Math.round((meterPct / 100) * totalTicks);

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
        <div className="animate-bento-in v22-hero rounded-[24px] p-4 text-white sm:rounded-[26px] sm:p-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
          >
            <div className="absolute -top-20 -right-10 h-56 w-56 rounded-full bg-[#93C5FD]/15 blur-2xl" />
            <div className="animate-orbit-3d absolute -right-10 -bottom-14 h-52 w-52 rounded-full border border-[#93C5FD]/25" />
          </div>

          <div
            style={{ transformStyle: "preserve-3d" }}
            className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center sm:gap-5"
          >
            <div className="max-w-lg" style={{ transform: "translateZ(18px)" }}>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#93C5FD]">
                <Sparkles className="h-3 w-3" />
                Central Monitoring Console
                {dataScope === "demo"
                  ? " (Demo / Simulated)"
                  : dataScope === "real"
                    ? " · Official APAAR & AICTE APIs Not Connected"
                    : ""}
              </div>

              <h2 className="mt-2.5 text-xl font-extrabold leading-tight tracking-tight sm:text-[30px]">
                Institution-wide{" "}
                <span className="font-serif font-normal italic text-[#f5c07a]">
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
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#f4b975] px-4 py-2 text-xs font-extrabold text-[#0B1D3A] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#f7c88f]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verification Queue
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("analytics")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  Analytics &amp; Exports
                </button>
              </div>
            </div>

            <div
              className="flex shrink-0 flex-col items-start gap-2 sm:items-end"
              style={{ transform: "translateZ(24px)" }}
            >
              <Lazy3DStage
                variant="shield"
                accentRole="Admin"
                className="h-28 w-28 sm:h-32 sm:w-32"
              />
              <div className="animate-float-3d flex items-center -space-x-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#0F254A] bg-[#93C5FD] text-xs font-extrabold text-[#0B1D3A]">
                  {totalInst}I
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#0F254A] bg-[#f4b975] text-xs font-extrabold text-[#0B1D3A]">
                  {totalStu}S
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#0F254A] bg-white/15 text-xs font-bold text-white backdrop-blur-xs">
                  +{docsTotal}D
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-200">
                <span className="h-2 w-2 rounded-full bg-blue-400" />
                {activeInst} Active Campuses
              </span>
            </div>
          </div>
        </div>

        {/* Middle 3 Video-Style Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Card 1: Campuses Circle Nodes */}
          <div
            onClick={() => onNavigate("institutions")}
            className="animate-bento-in stagger-1 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Campuses</p>
              <span className="rounded-full bg-[#E4EEFC] px-2 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                {activeInst}/{totalInst} Active
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              {institutes.slice(0, 3).map((inst, i) => {
                const tones = [
                  "bg-[#DBEAFE] text-[#0F254A]",
                  "bg-[#fbe4d4] text-[#843c16]",
                  "bg-[#e3ebff] text-[#1d3a8a]",
                ];
                return (
                  <div key={inst.id} className="group flex flex-col items-center">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-full font-mono text-[10px] font-extrabold transition-transform duration-300 group-hover:scale-110 group-hover:-translate-y-0.5 ${
                        tones[i % tones.length]
                      }`}
                    >
                      {inst.code.slice(0, 4)}
                    </div>
                    <p className="mt-1.5 truncate text-[11px] font-bold text-[#0B1D3A]">
                      {inst.studentsCount} Stu
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Card 2: Network Data Progress */}
          <div
            onClick={() => onNavigate("students")}
            className="animate-bento-in stagger-2 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Registry Data</p>
              <span className="text-xs font-bold text-[#1D4ED8]">
                {verifiedStu} Verified
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-3xl font-black tracking-tight text-[#0B1D3A]">
                {totalStu} Stu
              </span>
              <span className="text-xs font-semibold text-slate-400">
                {docsTotal} docs
              </span>
            </div>

            <div className="mt-3.5 space-y-2">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E8EEF8]">
                <div
                  className="rounded-full bg-[#0F254A] transition-all duration-500"
                  style={{ width: activeInstPct === 0 ? "0%" : `${Math.max(8, activeInstPct)}%` }}
                />
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E8EEF8]">
                <div
                  className="rounded-full bg-[#2563EB] transition-all duration-500"
                  style={{ width: verifiedPct === 0 ? "0%" : `${Math.max(8, verifiedPct)}%` }}
                />
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-slate-500">
              <span>• Inst {activeInstPct}%</span>
              <span>• Verified {verifiedPct}%</span>
            </div>
          </div>

          {/* Card 3: Queue & Docs Capsule Chart */}
          <div
            onClick={() => onNavigate("academics")}
            className="animate-bento-in stagger-3 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Queue &amp; Docs</p>
              <span className="text-[11px] font-semibold text-slate-400">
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
                    className="flex flex-1 flex-col items-center gap-1.5"
                  >
                    <span className="text-[10px] font-extrabold text-[#0B1D3A]">
                      {bar.value}
                    </span>
                    <div className="flex h-16 w-full max-w-[34px] items-end rounded-2xl bg-[#EDF2FA] p-1">
                      <div
                        className={`animate-bar-rise w-full rounded-xl bg-gradient-to-b ${bar.grad}`}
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
              <p className="text-sm font-extrabold text-[#0B1D3A]">Statistics</p>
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
              <span className="text-3xl font-black tracking-tight text-[#0B1D3A]">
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

            <div className="mt-3.5 flex items-center gap-[2px] sm:gap-1">
              {Array.from({ length: totalTicks }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-4 flex-1 rounded-full transition-colors duration-300 sm:h-5 ${
                    idx < filledTicks ? "bg-[#1D4ED8]" : "bg-[#D7E3F5]"
                  }`}
                />
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate("verification")}
                className="v22-subcard flex flex-col items-center rounded-2xl p-4 text-center"
              >
                <Clock className="h-5 w-5 text-[#0F254A]" />
                <p className="mt-1.5 text-xl font-black text-[#0B1D3A]">
                  {pendingReqs}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Pending Requests
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("compliance")}
                className="v22-subcard flex flex-col items-center rounded-2xl p-4 text-center"
              >
                <FileText className="h-5 w-5 text-[#1D4ED8]" />
                <p className="mt-1.5 text-xl font-black text-[#0B1D3A]">
                  {rejectedReqs} · {docsTotal}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Action · Total Docs
                </p>
              </button>
            </div>
          </div>

          <div className="animate-bento-in stagger-4 flex flex-col justify-between gap-4 md:col-span-5">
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

            <div className="v22-card flex flex-1 flex-col justify-between rounded-3xl bg-gradient-to-br from-[#E8F0FC] via-white to-[#F4F7FC] p-5 hover:-translate-y-1">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-blue-800">
                    Audit Active
                  </span>
                </div>
                <h3 className="mt-3 text-base font-extrabold text-[#0B1D3A]">
                  Oversight Without Exposure
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  APAAR IDs stay masked while every export, flag, and view is logged.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("audit")}
                className="mt-4 w-full rounded-full bg-[#0F254A] py-2.5 text-xs font-bold text-[#93C5FD] transition hover:bg-[#1E40AF]"
              >
                Inspect Audit Trail ({auditLogs.length})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT 4 COLUMNS */}
      <div className="space-y-4 xl:col-span-4">
        <div className="animate-bento-in stagger-1 v22-card rounded-3xl p-5 hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0B1D3A]">{calendarWeek.label}</h3>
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
            {calendarWeek.days.map((item) => {
              const active = activeIso === item.isoKey;
              return (
                <button
                  key={item.isoKey}
                  type="button"
                  onClick={() => setSelectedIso(item.isoKey)}
                  className={`flex flex-col items-center rounded-full py-1.5 text-[10px] transition sm:py-2 sm:text-[11px] ${
                    active
                      ? "bg-[#0F254A] text-white shadow-sm"
                      : "text-slate-600 hover:bg-[#EDF2FA]"
                  }`}
                >
                  <span className="text-[10px] opacity-75">{item.day}</span>
                  <span className="mt-1 font-extrabold">{item.date}</span>
                </button>
              );
            })}
          </div>
        </div>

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
