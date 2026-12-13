import { useState } from "react";
import {
  UserPlus,
  Upload,
  ArrowUpRight,
  CheckCircle2,
  ShieldCheck,
  Search,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  FileText,
  Activity,
  Users,
  BookOpen,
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
 * Dashboard V22 prominent Bento Overview for APAAR Connect – College.
 */
export default function CollegeOverviewSection({
  data,
  onNavigate,
  onOpenAddStudent,
  onOpenBulkUpload,
}) {
  const [selectedDay, setSelectedDay] = useState(13);
  const [weekOffset, setWeekOffset] = useState(0);
  const [rightTab, setRightTab] = useState("docs"); // "docs" | "audit"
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

  const totalTicks = 22;
  const filledTicks = Math.round((verifiedPct / 100) * totalTicks);

  const capsuleBars = [
    {
      label: "Pending",
      value: stats.pendingVerifications ?? 0,
      grad: "from-[#eb8856] to-[#f9ceba]",
    },
    {
      label: "Docs",
      value: stats.documentsTotal ?? 0,
      grad: "from-[#3dbd84] to-[#a9ebd0]",
    },
    {
      label: "QR Scans",
      value: stats.verificationsDone ?? 0,
      grad: "from-[#13352b] to-[#4cc392]",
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
      {/* LEFT / CENTER MAIN BENTO */}
      <div className="space-y-4 xl:col-span-8">
        {/* Forest-Emerald Hero Welcome Card */}
        <div className="animate-bento-in v22-hero relative overflow-hidden rounded-[26px] p-5 text-white sm:p-7">
          <div className="pointer-events-none absolute -top-20 -right-10 h-56 w-56 rounded-full bg-[#9ce5c4]/18 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 left-12 h-44 w-44 rounded-full bg-[#f4b975]/15 blur-2xl" />

          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="max-w-lg">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#9ce5c4]/25 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#9ce5c4]">
                <Sparkles className="h-3 w-3" />
                APAAR Connect – College (Demo / Simulated)
              </div>

              <h2 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-[30px]">
                Welcome back,{" "}
                <span className="font-serif font-normal italic text-[#f5c07a]">
                  {institute.code || "Campus"}
                </span>
              </h2>

              <p className="mt-1.5 text-xs font-medium leading-relaxed text-emerald-50/90 sm:text-sm">
                {institute.name} · {institute.city}, {institute.state} · AISHE:{" "}
                {institute.aisheCode}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenAddStudent}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#f4b975] px-4.5 py-2.5 text-xs font-extrabold text-[#102d24] shadow-md transition hover:-translate-y-0.5 hover:bg-[#f7c88f]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add Student
                </button>
                <button
                  type="button"
                  onClick={onOpenBulkUpload}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/12 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/20"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Bulk CSV Upload
                </button>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
              <div className="flex items-center -space-x-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#13352b] bg-[#9ce5c4] text-xs font-extrabold text-[#102d24]">
                  {totalStudents}S
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#13352b] bg-[#f4b975] text-xs font-extrabold text-[#102d24]">
                  {stats.recordsAdded ?? 0}R
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#13352b] bg-white/15 text-xs font-bold text-white backdrop-blur-xs">
                  +{stats.departmentsCount ?? 0}D
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-200">
                <span
                  className={`h-2 w-2 rounded-full ${
                    institute.status === "approved"
                      ? "bg-emerald-400"
                      : "bg-amber-400"
                  }`}
                />
                Campus Status: {institute.status === "approved" ? "Active" : institute.status}
              </span>
            </div>
          </div>
        </div>

        {/* Middle 3 Bento KPI Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Card 1: Enrolled Students & Verified */}
          <div
            onClick={() => onNavigate("students")}
            className="animate-bento-in stagger-1 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-[#0d261f]">Students</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                <CheckCircle2 className="h-3 w-3" />
                {verifiedStudents} Verified
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-4xl font-black tracking-tight text-[#0d261f]">
                {totalStudents}
              </span>
              <span className="text-xs font-bold text-slate-500">enrolled</span>
            </div>

            <div className="mt-4 flex h-3.5 w-full gap-1 overflow-hidden rounded-full bg-[#dcebe3] p-0.5 shadow-inner">
              <div
                className="h-full rounded-full bg-[#13352b] transition-all duration-500"
                style={{ width: `${Math.max(12, verifiedPct)}%` }}
              />
              <div
                className="h-full rounded-full bg-[#3ebd87] transition-all duration-500"
                style={{ width: `${Math.max(8, 100 - verifiedPct)}%` }}
              />
            </div>

            <div className="mt-2.5 flex justify-between text-xs font-medium text-slate-600">
              <span>APAAR Format Checked</span>
              <span className="font-extrabold text-[#13352b]">{verifiedPct}%</span>
            </div>
          </div>

          {/* Card 2: Academic Records & Departments */}
          <div
            onClick={() => onNavigate("academics")}
            className="animate-bento-in stagger-2 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0d261f]">Academic Records</p>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#e1f2e9] px-2.5 py-0.5 text-[11px] font-extrabold text-[#13352b]">
                <ArrowUpRight className="h-3 w-3" />
                {departments.length} Depts
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-4xl font-black tracking-tight text-[#0d261f]">
                {stats.recordsAdded ?? 0}
              </span>
              <span className="text-xs font-bold text-slate-500">
                semester marksheets
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-[#e1f2e9] px-2.5 py-0.5 text-[11px] font-bold text-[#102d24] ring-1 ring-[#13352b]/10">
                ✓ {stats.documentsTotal ?? 0} Vault Files
              </span>
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
                {stats.docsPending ?? 0} Docs Pending
              </span>
            </div>
          </div>

          {/* Card 3: Capsule Chart */}
          <div
            onClick={() => onNavigate("verification")}
            className="animate-bento-in stagger-3 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0d261f]">Campus Pulse</p>
              <span className="rounded-full bg-[#edf5f0] px-2 py-0.5 text-[11px] font-bold text-[#195e4a]">
                Live demo
              </span>
            </div>

            <div className="mt-4 flex h-24 items-end justify-around gap-3 px-2">
              {capsuleBars.map((bar) => {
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
                        className={`animate-bar-rise w-full rounded-xl bg-gradient-to-b ${bar.grad} shadow-xs`}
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

        {/* Bottom 2 Bento Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-5 hover:-translate-y-1 md:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-base font-extrabold text-[#0d261f]">
                  APAAR Verification Progress
                </p>
                <p className="text-xs font-medium text-slate-600">
                  {verifiedStudents} of {totalStudents} campus students verified (Demo / Simulated)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("verification")}
                className="rounded-full border border-[#13352b]/15 bg-[#e6f3ec] px-3.5 py-1.5 text-xs font-bold text-[#13352b] transition hover:bg-[#13352b] hover:text-white"
              >
                Verify Queue
              </button>
            </div>

            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="text-4xl font-black tracking-tight text-[#0d261f]">
                {verifiedPct}%
              </span>
              <span className="rounded-full bg-[#e1f2e9] px-2.5 py-0.5 text-xs font-bold text-[#13352b]">
                Campus readiness
              </span>
            </div>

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

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => onNavigate("students")}
                className="v22-subcard rounded-2xl p-3 text-left"
              >
                <Users className="h-4 w-4 text-[#13352b]" />
                <p className="mt-1 text-xl font-black text-[#0d261f]">{totalStudents}</p>
                <p className="text-[11px] font-bold text-[#195e4a]">Roster</p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="v22-subcard rounded-2xl p-3 text-left"
              >
                <BookOpen className="h-4 w-4 text-[#13352b]" />
                <p className="mt-1 text-xl font-black text-[#0d261f]">
                  {stats.recordsAdded ?? 0}
                </p>
                <p className="text-[11px] font-bold text-[#195e4a]">Semesters</p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("documents")}
                className="v22-subcard rounded-2xl p-3 text-left"
              >
                <FileText className="h-4 w-4 text-amber-600" />
                <p className="mt-1 text-xl font-black text-[#0d261f]">
                  {stats.docsPending ?? 0}
                </p>
                <p className="text-[11px] font-bold text-[#195e4a]">Pending Docs</p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("requests")}
                className="v22-subcard rounded-2xl p-3 text-left"
              >
                <ShieldCheck className="h-4 w-4 text-[#13352b]" />
                <p className="mt-1 text-xl font-black text-[#0d261f]">
                  {stats.pendingRequests ?? 0}
                </p>
                <p className="text-[11px] font-bold text-[#195e4a]">Requests</p>
              </button>
            </div>
          </div>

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
                placeholder="Jump to students, faculty, docs..."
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
                    Consent First
                  </span>
                </div>
                <h3 className="mt-3 text-base font-extrabold text-[#0d261f]">
                  Campus Credential Issuance
                </h3>
                <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600">
                  Manage external verification requests, issue QR passes, and review uploaded dossiers.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("requests")}
                className="mt-4 w-full rounded-full bg-[#13352b] py-2.5 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:bg-[#1b4a3c]"
              >
                Open Verification Requests ({stats.pendingRequests ?? 0})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: CALENDAR + DEPARTMENTS STRIP + LIVE UPDATES */}
      <div className="space-y-4 xl:col-span-4">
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
              const displayDate = Math.max(1, Math.min(31, item.date + weekOffset));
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

        {/* Departments Strip */}
        <div className="animate-bento-in stagger-2 v22-card rounded-3xl p-5 hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0d261f]">
              Departments &amp; Nodal HODs
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("faculty")}
              className="rounded-full bg-[#e6f3ec] px-2.5 py-0.5 text-xs font-bold text-[#13352b] hover:bg-[#d3eadc]"
            >
              Manage ({departments.length})
            </button>
          </div>

          <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0">
            {departments.slice(0, 3).map((dept, idx) => {
              const tints = [
                "bg-emerald-100/80 text-emerald-800",
                "bg-sky-100/80 text-sky-800",
                "bg-amber-100/80 text-amber-800",
              ];
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => onNavigate("faculty")}
                  className="v22-subcard flex min-w-[125px] shrink-0 flex-col justify-between rounded-2xl p-2.5 text-left sm:min-w-0 sm:shrink"
                >
                  <div
                    className={`flex h-9 w-full items-center justify-center rounded-xl font-mono text-xs font-black ${
                      tints[idx % tints.length]
                    }`}
                  >
                    {dept.code}
                  </div>
                  <p className="mt-2 line-clamp-2 text-[11px] font-bold text-slate-800">
                    {dept.hod}
                  </p>
                  <span className="mt-1 text-[9px] font-medium text-slate-500">
                    {dept.facultyCount} Faculty
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Switcher: Pending Docs | Audit Events */}
        <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-5 hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#e1f2e9] text-[#13352b]">
                <Activity className="h-3.5 w-3.5" />
              </span>
              <h3 className="text-sm font-extrabold text-[#0d261f]">Campus Feed</h3>
            </div>

            <div className="inline-flex rounded-full bg-[#eef4f0] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setRightTab("docs")}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  rightTab === "docs" ? "bg-[#13352b] text-white" : "text-slate-600"
                }`}
              >
                Docs
              </button>
              <button
                type="button"
                onClick={() => setRightTab("audit")}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  rightTab === "audit" ? "bg-[#13352b] text-white" : "text-slate-600"
                }`}
              >
                Audit
              </button>
            </div>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {rightTab === "docs"
              ? documents.slice(0, 3).map((doc) => (
                  <div
                    key={`${doc.studentId}-${doc.id}`}
                    onClick={() => onNavigate("documents")}
                    className="v22-subcard flex cursor-pointer items-start justify-between gap-2 rounded-2xl p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {doc.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {doc.studentName} · {doc.status}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#13352b] ring-1 ring-slate-200">
                      Review
                    </span>
                  </div>
                ))
              : auditLogs.slice(0, 3).map((log) => (
                  <div
                    key={log.id}
                    onClick={() => onNavigate("audit")}
                    className="v22-subcard cursor-pointer rounded-2xl p-3"
                  >
                    <p className="truncate text-xs font-bold text-slate-900">
                      {log.action}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {log.target}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {formatDateTime(log.timestamp)}
                    </p>
                  </div>
                ))}
          </div>
        </div>
      </div>
    </div>
  );
}
