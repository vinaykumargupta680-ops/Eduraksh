import { useState } from "react";
import {
  UserPlus,
  Upload,
  Search,
  Sparkles,
  FileText,
  Activity,
  Users,
  BookOpen,
  Clock,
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

const QUICK_JUMP = [
  { keywords: ["stud", "enroll", "add", "csv"], tab: "students" },
  { keywords: ["apaar", "verif", "id"], tab: "verification" },
  { keywords: ["mark", "sem", "acad", "sgpa"], tab: "academics" },
  { keywords: ["doc", "pdf", "file"], tab: "documents" },
  { keywords: ["fac", "dept", "hod"], tab: "faculty" },
  { keywords: ["req", "qr", "consent"], tab: "requests" },
  { keywords: ["stat", "chart", "report"], tab: "analytics" },
  { keywords: ["notif", "alert"], tab: "notifications" },
  { keywords: ["prof", "aishe", "campus"], tab: "profile" },
  { keywords: ["audit", "log"], tab: "audit" },
  { keywords: ["pass", "set"], tab: "settings" },
];

/**
 * Dashboard V22 Bento Overview for APAAR Connect – College mirroring the video layout.
 */
export default function CollegeOverviewSection({
  data,
  onNavigate,
  onOpenAddStudent,
  onOpenBulkUpload,
}) {
  const [weekOffset, setWeekOffset] = useState(0);
  const calendarWeek = buildLiveCalendarWeek(weekOffset);
  const [selectedIso, setSelectedIso] = useState("");
  const activeIso = selectedIso || calendarWeek.todayIso;
  const [statsMode, setStatsMode] = useState("students"); // "students" | "docs"
  const [rightTab, setRightTab] = useState("docs");
  const [quickQuery, setQuickQuery] = useState("");

  const institute = data?.institute || {};
  const stats = data?.stats || {};
  const documents = data?.documents || [];
  const departments = data?.departments || [];
  const auditLogs = data?.auditLogs || [];

  const totalStudents = stats.totalStudents ?? 0;
  const verifiedStudents = stats.verifiedStudents ?? 0;
  const verifiedPct =
    totalStudents > 0 ? Math.round((verifiedStudents / totalStudents) * 100) : 0;

  const docsVerified = documents.filter((d) => d.status === "Verified").length;
  const docsPct =
    documents.length > 0 ? Math.round((docsVerified / documents.length) * 100) : 0;

  const meterPct = statsMode === "students" ? verifiedPct : docsPct;
  const campusEventDates = [
    ...auditLogs.map((l) => l.timestamp),
    ...documents.map((d) => d.uploadedAt),
  ].filter(Boolean);

  const deptTones = [
    "bg-[#DBEAFE] text-[#0F254A]",
    "bg-[#fbe4d4] text-[#843c16]",
    "bg-[#e3ebff] text-[#1d3a8a]",
  ];
  const deptNodes = departments.slice(0, 3).map((d, i) => ({
    key: d.id,
    code: String(d.code || "D").slice(0, 4),
    label: `${d.facultyCount} Staff`,
    sublabel: d.code,
    tone: deptTones[i % deptTones.length],
    dotColor: "bg-blue-600",
    pulse: i === 0,
  }));

  const capsuleBars = [
    {
      label: "Pending",
      value: stats.pendingVerifications ?? 0,
      grad: "from-[#f59f72] to-[#fbe0d1]",
    },
    {
      label: "Docs",
      value: stats.documentsTotal ?? 0,
      grad: "from-[#2563EB] to-[#BFDBFE]",
    },
    {
      label: "Scans",
      value: stats.verificationsDone ?? 0,
      grad: "from-[#1E40AF] to-[#60A5FA]",
    },
  ];
  const maxCapsule = Math.max(1, ...capsuleBars.map((b) => b.value));

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const q = quickQuery.trim().toLowerCase();
    if (!q) return;
    const hit = QUICK_JUMP.find((j) => j.keywords.some((k) => q.includes(k)));
    onNavigate(hit ? hit.tab : "students");
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* LEFT / CENTER 8 COLUMNS */}
      <div className="space-y-4 xl:col-span-8">
        {institute?.status && institute.status !== "approved" && (
          <div className="animate-bento-in flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs font-medium text-amber-900 shadow-2xs">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>
                  {institute.status === "pending"
                    ? "Pending Admin Approval:"
                    : `Institution ${institute.status}:`}
                </strong>{" "}
                {institute.status === "pending"
                  ? "Your college account is registered and awaiting Platform Admin approval before you can enroll students, upload CSVs, or add academic records."
                  : "Institutional access is restricted until Platform Admin updates your accreditation status."}
              </span>
            </div>
            {institute.code && (
              <span className="font-mono font-bold">Code: {institute.code}</span>
            )}
          </div>
        )}

        {/* Hero Welcome Banner */}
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
                APAAR Connect – College
              </div>

              <h2 className="mt-3 text-xl font-extrabold leading-tight tracking-tight sm:text-[31px]">
                Campus records{" "}
                <span className="font-serif text-[1.15em] font-normal italic text-[#f5c07a]">
                  better
                </span>{" "}
                verified together
              </h2>

              <p className="mt-1.5 text-xs font-medium leading-relaxed text-blue-100/85 sm:text-sm">
                {[institute.name, [institute.city, institute.state].filter(Boolean).join(", ")]
                  .filter(Boolean)
                  .join(" · ")}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenAddStudent}
                  className="v22-cta-amber inline-flex items-center gap-1.5 rounded-full px-4.5 py-2 text-xs font-extrabold text-[#0B1D3A]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add Student
                </button>
                <button
                  type="button"
                  onClick={onOpenBulkUpload}
                  className="v22-pill-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  <Upload className="h-3.5 w-3.5" />
                  CSV / Excel Upload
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
                    percent={verifiedPct}
                    size={46}
                    strokeWidth={4.5}
                    label="Campus verified rate"
                    dark
                    accentColor="#f4b975"
                  />
                  <div className="text-left">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200/80">
                      Verified
                    </p>
                    <p className="text-xs font-extrabold text-white tabular-nums">
                      {verifiedStudents}/{totalStudents} stu
                    </p>
                  </div>
                </div>
                <Lazy3DStage
                  variant="shield"
                  accentRole="College"
                  className="h-24 w-24 sm:h-28 sm:w-28"
                />
              </div>

              <div className="animate-float-3d flex items-center -space-x-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0F254A] bg-[#93C5FD] text-xs font-extrabold text-[#0B1D3A]">
                  {totalStudents}S
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0F254A] bg-[#f4b975] text-xs font-extrabold text-[#0B1D3A]">
                  {stats.recordsAdded ?? 0}R
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0F254A] bg-white/15 text-xs font-bold text-white backdrop-blur-xs">
                  +{departments.length}D
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-200">
                <span
                  className={`h-2 w-2 rounded-full ${
                    institute.status === "approved"
                      ? "login-pulse-dot bg-emerald-400"
                      : "bg-amber-400"
                  }`}
                />
                {institute.status === "approved" ? "Active Campus" : institute.status}
              </span>
            </div>
          </div>
        </div>

        {/* Middle 3 Video-Style Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Card 1: Faculty / Departments Constellation */}
          <div
            onClick={() => onNavigate("faculty")}
            className="animate-bento-in stagger-1 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Departments</p>
              <span className="rounded-full bg-[#E4EEFC] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                {departments.length} Active
              </span>
            </div>

            {deptNodes.length === 0 ? (
              <p className="v22-capsule-well mt-5 rounded-2xl border border-dashed border-[#0F254A]/15 px-3 py-5 text-center text-xs text-slate-500">
                No departments configured yet.
              </p>
            ) : (
              <NodeConstellationStrip nodes={deptNodes} />
            )}
          </div>

          {/* Card 2: Campus Data Bars */}
          <div
            onClick={() => onNavigate("students")}
            className="animate-bento-in stagger-2 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Campus Data</p>
              <span className="rounded-full bg-[#E4EEFC] px-2 py-0.5 text-xs font-extrabold text-[#1D4ED8] tabular-nums">
                {verifiedStudents}/{totalStudents}
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-3xl font-black tracking-tight text-[#0B1D3A] tabular-nums">
                {totalStudents} Stu
              </span>
              <span className="text-xs font-semibold text-slate-400 tabular-nums">
                {stats.recordsAdded ?? 0} rec
              </span>
            </div>

            <div className="mt-3.5 space-y-2.5">
              <div className="v22-capsule-well flex h-2.5 w-full overflow-hidden rounded-full">
                <div
                  className="rounded-full bg-gradient-to-r from-[#0F254A] to-[#1D4ED8] transition-all duration-500"
                  style={{ width: verifiedPct === 0 ? "0%" : `${Math.max(8, verifiedPct)}%` }}
                />
              </div>
              <div className="v22-capsule-well flex h-2.5 w-full overflow-hidden rounded-full">
                <div
                  className="rounded-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA] transition-all duration-500"
                  style={{ width: docsPct === 0 ? "0%" : `${Math.max(8, docsPct)}%` }}
                />
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-slate-500 tabular-nums">
              <span>• Verified {totalStudents > 0 ? `${verifiedPct}%` : "N/A"}</span>
              <span>• Docs {documents.length > 0 ? `${docsPct}%` : "N/A"}</span>
            </div>
          </div>

          {/* Card 3: Campus Pulse Capsules */}
          <div
            onClick={() => onNavigate("analytics")}
            className="animate-bento-in stagger-3 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Campus Pulse</p>
              <span className="text-[11px] font-semibold text-slate-400">
                Summary
              </span>
            </div>

            <div className="mt-4 flex h-24 items-end justify-around gap-3 px-1">
              {capsuleBars.map((bar) => {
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
                  ? `${verifiedStudents} / ${totalStudents}`
                  : `${docsVerified} / ${documents.length}`}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {statsMode === "students"
                  ? "APAAR verified students"
                  : "vault documents approved"}
              </span>
            </div>

            <TelemetrySpectrumMeter percent={meterPct} totalTicks={24} />

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="v22-subcard group flex flex-col items-center rounded-2xl p-4 text-center"
              >
                <BookOpen className="h-5 w-5 text-[#0F254A] transition-transform group-hover:scale-110" />
                <p className="mt-1.5 text-xl font-black text-[#0B1D3A] tabular-nums">
                  {stats.recordsAdded ?? 0}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Records Added
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("students")}
                className="v22-subcard group flex flex-col items-center rounded-2xl p-4 text-center"
              >
                <Users className="h-5 w-5 text-[#1D4ED8] transition-transform group-hover:scale-110" />
                <p className="mt-1.5 text-xl font-black text-[#0B1D3A] tabular-nums">
                  {stats.pendingVerifications ?? 0}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Pending APAAR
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
                  { label: "Students", tab: "students" },
                  { label: "APAAR", tab: "verification" },
                  { label: "Academics", tab: "academics" },
                  { label: "Risk Alerts", tab: "intelligence" },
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
              badgeText="Consent First"
              title="Campus Credential Control"
              description="Issue verified QR tokens and track external verifier queries cleanly."
              ctaLabel={`Review Requests (${stats.pendingRequests ?? 0})`}
              onAction={() => onNavigate("requests")}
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
          eventDates={campusEventDates}
          summaryText={institute.code || "Campus Telemetry"}
        />

        {/* 3 Horizontal Preview Cards */}
        <div className="animate-bento-in stagger-2 v22-card rounded-3xl p-5 hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0B1D3A]">Doc Queue</h3>
            <button
              type="button"
              onClick={() => onNavigate("documents")}
              className="text-xs font-bold text-[#1D4ED8] hover:underline"
            >
              All ({documents.length})
            </button>
          </div>

          <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0">
            {documents.length === 0 ? (
              <p className="col-span-3 w-full rounded-2xl bg-[#F7FAFE] px-3 py-5 text-center text-xs text-slate-500">
                No documents queued yet.
              </p>
            ) : (
              documents.slice(0, 3).map((doc, idx) => {
                const tints = [
                  "bg-[#E4EEFC] text-[#0F254A]",
                  "bg-[#e9effc] text-[#1d3a8a]",
                  "bg-[#fbe9dc] text-[#843c16]",
                ];
                return (
                  <button
                    key={`${doc.studentId}-${doc.id}`}
                    type="button"
                    onClick={() => onNavigate("documents")}
                    className="flex min-w-[120px] shrink-0 flex-col justify-between rounded-2xl border border-slate-100 bg-[#F7FAFE] p-2.5 text-left transition hover:border-blue-200 hover:bg-[#F0F5FC] sm:min-w-0 sm:shrink"
                  >
                    <div
                      className={`flex h-12 w-full items-center justify-center rounded-xl ${
                        tints[idx % tints.length]
                      }`}
                    >
                      <FileText className="h-5 w-5" />
                    </div>
                    <p className="mt-2 line-clamp-2 text-[11px] font-bold text-[#0B1D3A]">
                      {doc.title}
                    </p>
                    <span className="mt-1 text-[9px] font-medium text-slate-400">
                      {doc.studentName}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Live Feed */}
        <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-4 hover:-translate-y-1 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#0F254A]" />
              <h3 className="text-sm font-extrabold text-[#0B1D3A]">Campus Feed</h3>
            </div>

            <div className="inline-flex rounded-full bg-[#EDF2FA] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setRightTab("docs")}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  rightTab === "docs" ? "bg-[#0F254A] text-white" : "text-slate-600"
                }`}
              >
                Docs
              </button>
              <button
                type="button"
                onClick={() => setRightTab("audit")}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  rightTab === "audit" ? "bg-[#0F254A] text-white" : "text-slate-600"
                }`}
              >
                Audit
              </button>
            </div>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {rightTab === "docs" ? (
              documents.length === 0 ? (
                <p className="rounded-2xl bg-[#F7FAFE] p-4 text-center text-xs text-slate-500">
                  No student documents uploaded yet.
                </p>
              ) : (
                documents.slice(0, 3).map((doc) => (
                  <div
                    key={`${doc.studentId}-${doc.id}`}
                    onClick={() => onNavigate("documents")}
                    className="v22-subcard flex cursor-pointer items-center justify-between gap-2 rounded-2xl p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0B1D3A]">
                        {doc.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {doc.studentName} · {doc.status}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#0F254A] px-2.5 py-0.5 text-[10px] font-bold text-[#93C5FD]">
                      Live
                    </span>
                  </div>
                ))
              )
            ) : auditLogs.length === 0 ? (
              <p className="rounded-2xl bg-[#F7FAFE] p-4 text-center text-xs text-slate-500">
                No campus activity logged yet.
              </p>
            ) : (
              auditLogs.slice(0, 3).map((log) => (
                <div
                  key={log.id}
                  onClick={() => onNavigate("audit")}
                  className="v22-subcard cursor-pointer rounded-2xl p-3"
                >
                  <p className="truncate text-xs font-bold text-[#0B1D3A]">
                    {log.action}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {log.target}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {formatDateTime(log.timestamp)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
