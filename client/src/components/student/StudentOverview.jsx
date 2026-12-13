import { useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  FileText,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Bell,
} from "lucide-react";
import { formatDate, formatDateTime, maskApaarId } from "../../utils/apaar";

const WEEK_DAYS = [
  { day: "Mon", date: 7 },
  { day: "Tue", date: 8 },
  { day: "Wed", date: 9 },
  { day: "Thu", date: 10 },
  { day: "Fri", date: 11 },
  { day: "Sat", date: 12 },
  { day: "Sun", date: 13 },
];

const statusBadgeMap = {
  Verified: {
    cls: "bg-emerald-100 text-emerald-800",
    icon: CheckCircle2,
  },
  Pending: {
    cls: "bg-amber-100 text-amber-800",
    icon: Clock,
  },
  "Action Required": {
    cls: "bg-orange-100 text-orange-800",
    icon: AlertTriangle,
  },
  Rejected: {
    cls: "bg-red-100 text-red-800",
    icon: XCircle,
  },
  "Not Submitted": {
    cls: "bg-slate-100 text-slate-700",
    icon: Clock,
  },
};

const QUICK_MODULE_MAP = [
  { keywords: ["profile", "name", "phone", "email", "dob"], tab: "profile", label: "My Profile" },
  { keywords: ["apaar", "verify", "id", "status"], tab: "verification", label: "APAAR Verification" },
  { keywords: ["mark", "sgpa", "cgpa", "sem", "10", "12", "backlog"], tab: "academics", label: "Academic Records" },
  { keywords: ["doc", "pdf", "upload", "vault", "file"], tab: "documents", label: "Document Vault" },
  { keywords: ["qr", "scan", "share"], tab: "qr", label: "My QR Code" },
  { keywords: ["request", "consent", "approve"], tab: "requests", label: "Verify Requests" },
  { keywords: ["notif", "alert", "update"], tab: "notifications", label: "Notifications" },
  { keywords: ["pass", "2fa", "security", "setting"], tab: "settings", label: "Settings" },
];

/**
 * Dashboard V22 Bento Overview for Student Portal:
 * Hero banner, middle KPI & SGPA capsule widgets, segmented completion meter,
 * calendar strip, vault preview cards, and live notifications feed.
 */
export default function StudentOverview({ student, onNavigate }) {
  const [selectedDay, setSelectedDay] = useState(13);
  const [weekOffset, setWeekOffset] = useState(0);
  const [rightFeedTab, setRightFeedTab] = useState("notifications"); // "notifications" | "activity"
  const [quickQuery, setQuickQuery] = useState("");

  const apaarStatus = student.apaarVerification?.status || "Not Submitted";
  const statusMeta = statusBadgeMap[apaarStatus] || statusBadgeMap["Not Submitted"];
  const StatusIcon = statusMeta.icon;

  const checklist = [
    { label: "Name", done: Boolean(student.name) },
    { label: "DOB", done: Boolean(student.dob) },
    { label: "Gender", done: Boolean(student.gender) },
    { label: "Mobile", done: Boolean(student.mobile) },
    { label: "Email", done: Boolean(student.email) },
    { label: "Enrollment", done: Boolean(student.university && student.enrollmentNo) },
    { label: "APAAR", done: /^\d{12}$/.test(String(student.apaarId || "")) },
    { label: "Docs", done: (student.documents?.length || 0) > 0 },
  ];
  const completedCount = checklist.filter((c) => c.done).length;
  const completionPct = Math.round((completedCount / checklist.length) * 100);
  const totalTicks = 22;
  const filledTicks = Math.round((completionPct / 100) * totalTicks);

  const records = student.records || [];
  const totalCredits = records.reduce((sum, r) => sum + Number(r.credits || 0), 0);
  const targetCredits = 160;
  const creditPct = Math.min(100, Math.round((totalCredits / targetCredits) * 100));
  const avgSgpa =
    records.length > 0
      ? (
          records.reduce((sum, r) => sum + Number(r.sgpa || 0), 0) / records.length
        ).toFixed(2)
      : "0.00";

  const docs = student.documents || [];
  const docsVerified = docs.filter((d) => d.status === "Verified").length;
  const pendingRequests = (student.verificationRequests || []).filter(
    (r) => r.status === "Pending"
  ).length;
  const notifications = student.notifications || [];
  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const q = quickQuery.trim().toLowerCase();
    if (!q) return;
    const match = QUICK_MODULE_MAP.find((m) =>
      m.keywords.some((kw) => q.includes(kw))
    );
    onNavigate(match ? match.tab : "documents");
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
                Demo / Simulated Student Portal
              </div>

              <h2 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-[32px]">
                Welcome back,{" "}
                <span className="font-serif font-normal italic text-[#f5c07a]">
                  {student.name}
                </span>
              </h2>

              <p className="mt-1.5 text-xs font-medium leading-relaxed text-emerald-50/90 sm:text-sm">
                {student.course} · {student.branch} · {student.instituteName}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate("qr")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#f4b975] px-4.5 py-2.5 text-xs font-extrabold text-[#102d24] shadow-md transition hover:-translate-y-0.5 hover:bg-[#f7c88f]"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  Open My QR
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("profile")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/12 px-4 py-2.5 font-mono text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/20"
                >
                  APAAR: {maskApaarId(student.apaarId)}
                </button>
              </div>
            </div>

            {/* Avatar Stack / Identity Snapshot */}
            <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
              <div className="flex items-center -space-x-2">
                {student.photoUrl ? (
                  <img
                    src={student.photoUrl}
                    alt={student.name}
                    className="h-12 w-12 rounded-full border-2 border-[#13352b] object-cover shadow"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#13352b] bg-[#9ce5c4] text-sm font-extrabold text-[#102d24]">
                    {student.name
                      .split(" ")
                      .map((p) => p[0])
                      .slice(0, 2)
                      .join("")}
                  </div>
                )}
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#13352b] bg-[#f4b975] text-xs font-extrabold text-[#102d24]">
                  {records.length}S
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#13352b] bg-white/15 text-xs font-bold text-white backdrop-blur-xs">
                  +{docs.length}D
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-200">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                {student.consentGiven ? "QR Sharing Active" : "QR Sharing Paused"}
              </span>
            </div>
          </div>
        </div>

        {/* Middle 3 Bento KPI & Chart Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Card 1: APAAR Verification & Checklist */}
          <div
            onClick={() => onNavigate("verification")}
            className="animate-bento-in stagger-1 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-[#0d261f]">APAAR Status</p>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-2xs ${statusMeta.cls}`}
              >
                <StatusIcon className="h-3 w-3" />
                {apaarStatus}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {checklist.slice(0, 6).map((item) => (
                <span
                  key={item.label}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    item.done
                      ? "bg-[#e1f2e9] text-[#102d24] ring-1 ring-[#13352b]/10"
                      : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                  }`}
                >
                  {item.done ? "✓ " : "• "}
                  {item.label}
                </span>
              ))}
            </div>

            <p className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#13352b]">
              Track or submit ID →
            </p>
          </div>

          {/* Card 2: Credits & SGPA Progress */}
          <div
            onClick={() => onNavigate("academics")}
            className="animate-bento-in stagger-2 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0d261f]">Credits Earned</p>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#e1f2e9] px-2.5 py-0.5 text-[11px] font-extrabold text-[#13352b]">
                <ArrowUpRight className="h-3 w-3" />
                {avgSgpa} SGPA
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-4xl font-black tracking-tight text-[#0d261f]">
                {totalCredits}
              </span>
              <span className="text-xs font-bold text-slate-500">
                / {targetCredits} cr
              </span>
            </div>

            {/* Dual-Tone Pill Progress Track */}
            <div className="mt-4 flex h-3.5 w-full gap-1 overflow-hidden rounded-full bg-[#dcebe3] p-0.5 shadow-inner">
              <div
                className="h-full rounded-full bg-[#13352b] transition-all duration-500"
                style={{ width: `${Math.max(12, Math.round(creditPct * 0.7))}%` }}
              />
              <div
                className="h-full rounded-full bg-[#3ebd87] transition-all duration-500"
                style={{ width: `${Math.max(8, Math.round(creditPct * 0.3))}%` }}
              />
            </div>

            <div className="mt-2.5 flex justify-between text-xs font-medium text-slate-600">
              <span>{records.length} Semesters</span>
              <span className="font-extrabold text-[#13352b]">{creditPct}% Goal</span>
            </div>
          </div>

          {/* Card 3: Semester SGPA Capsule Chart */}
          <div
            onClick={() => onNavigate("academics")}
            className="animate-bento-in stagger-3 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0d261f]">SGPA Trend</p>
              <span className="rounded-full bg-[#edf5f0] px-2 py-0.5 text-[11px] font-bold text-[#195e4a]">
                10 pt scale
              </span>
            </div>

            <div className="mt-4 flex h-24 items-end justify-around gap-3 px-2">
              {(records.length > 0
                ? records.slice(-3)
                : [
                    { id: "d1", semester: "Sem 1", sgpa: "0" },
                    { id: "d2", semester: "Sem 2", sgpa: "0" },
                  ]
              ).map((rec, idx) => {
                const pct = Math.max(24, Math.min(100, Math.round((Number(rec.sgpa) / 10) * 100)));
                const barColors = [
                  "from-[#3dbd84] to-[#a9ebd0]",
                  "from-[#eb8856] to-[#f9ceba]",
                  "from-[#13352b] to-[#4cc392]",
                ];
                return (
                  <div key={rec.id} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[11px] font-extrabold text-[#0d261f]">{rec.sgpa}</span>
                    <div className="flex h-16 w-full max-w-[38px] items-end rounded-2xl bg-[#e3efe8] p-1 shadow-inner">
                      <div
                        className={`animate-bar-rise w-full rounded-xl bg-gradient-to-b ${
                          barColors[idx % barColors.length]
                        } shadow-xs transition-all duration-500`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-slate-600">
                      S{idx + 1}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom 2 Bento Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {/* Segmented Statistics & Profile Completion Card */}
          <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-5 hover:-translate-y-1 md:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-base font-extrabold text-[#0d261f]">Profile Completion</p>
                <p className="text-xs font-medium text-slate-600">
                  {completedCount} of {checklist.length} identity checks finished
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("profile")}
                className="rounded-full border border-[#13352b]/15 bg-[#e6f3ec] px-3.5 py-1.5 text-xs font-bold text-[#13352b] transition hover:bg-[#13352b] hover:text-white"
              >
                Edit Profile
              </button>
            </div>

            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="text-4xl font-black tracking-tight text-[#0d261f]">
                {completionPct}%
              </span>
              <span className="rounded-full bg-[#e1f2e9] px-2.5 py-0.5 text-xs font-bold text-[#13352b]">
                Ready for verification
              </span>
            </div>

            {/* Segmented Vertical Pill Meter (matches V22 Statistics widget) */}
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

            {/* 2 Mini Sub-Cards */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate("documents")}
                className="v22-subcard rounded-2xl p-3.5 text-left"
              >
                <p className="text-2xl font-black text-[#0d261f]">{docsVerified}</p>
                <p className="mt-0.5 text-xs font-bold text-[#195e4a]">
                  Verified Docs
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("requests")}
                className="v22-subcard rounded-2xl p-3.5 text-left"
              >
                <p className="text-2xl font-black text-[#0d261f]">
                  {pendingRequests}
                </p>
                <p className="mt-0.5 text-xs font-bold text-[#195e4a]">
                  Pending Requests
                </p>
              </button>
            </div>
          </div>

          {/* Search Jump Bar + Consent Control Promo Card */}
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
                placeholder="Jump to records, docs, QR..."
                className="w-full bg-transparent text-xs font-medium text-[#0d261f] placeholder-slate-500 focus:outline-none"
              />
            </form>

            <div className="v22-card flex flex-1 flex-col justify-between rounded-3xl bg-gradient-to-br from-[#e2f3ea]/85 via-white/75 to-[#f4faf7]/80 p-5 hover:-translate-y-1">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4] shadow-xs">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                      student.consentGiven
                        ? "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-300"
                        : "bg-amber-100 text-amber-900 ring-1 ring-amber-300"
                    }`}
                  >
                    {student.consentGiven ? "Consent ON" : "Consent OFF"}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-extrabold text-[#0d261f]">
                  Your Records. Your Control.
                </h3>
                <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600">
                  Review verifier access requests or pause public QR verification anytime.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("requests")}
                className="mt-4 w-full rounded-full bg-[#13352b] py-2.5 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:bg-[#1b4a3c]"
              >
                Review Requests ({pendingRequests})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: CALENDAR + RECENT VAULT + NOTIFICATIONS */}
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

        {/* Vault Documents Highlight Strip (3 compact cards) */}
        <div className="animate-bento-in stagger-2 v22-card rounded-3xl p-5 hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0d261f]">Recent Documents</h3>
            <button
              type="button"
              onClick={() => onNavigate("documents")}
              className="rounded-full bg-[#e6f3ec] px-2.5 py-0.5 text-xs font-bold text-[#13352b] hover:bg-[#d3eadc]"
            >
              View all ({docs.length})
            </button>
          </div>

          <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0">
            {docs.slice(0, 3).map((doc, idx) => {
              const tints = [
                "bg-emerald-100/80 text-emerald-800",
                "bg-sky-100/80 text-sky-800",
                "bg-amber-100/80 text-amber-800",
              ];
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onNavigate("documents")}
                  className="v22-subcard flex min-w-[132px] shrink-0 flex-col justify-between rounded-2xl p-2.5 text-left sm:min-w-0 sm:shrink"
                >
                  <div
                    className={`flex h-9 w-full items-center justify-center rounded-xl ${
                      tints[idx % tints.length]
                    }`}
                  >
                    <FileText className="h-4 w-4" />
                  </div>
                  <p className="mt-2 line-clamp-2 text-[11px] font-bold text-slate-800">
                    {doc.title}
                  </p>
                  <span className="mt-1 text-[9px] font-medium text-slate-400">
                    {formatDate(doc.uploadedAt)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Notifications & Activity Panel */}
        <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-5 hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#e1f2e9] text-[#13352b]">
                <Bell className="h-3.5 w-3.5" />
              </span>
              <h3 className="text-sm font-extrabold text-[#0d261f]">
                Updates {unreadNotifs > 0 && `(${unreadNotifs})`}
              </h3>
            </div>

            <div className="inline-flex rounded-full bg-[#eef4f0] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setRightFeedTab("notifications")}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  rightFeedTab === "notifications"
                    ? "bg-[#13352b] text-white"
                    : "text-slate-600"
                }`}
              >
                Alerts
              </button>
              <button
                type="button"
                onClick={() => setRightFeedTab("activity")}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  rightFeedTab === "activity"
                    ? "bg-[#13352b] text-white"
                    : "text-slate-600"
                }`}
              >
                Activity
              </button>
            </div>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {rightFeedTab === "notifications" ? (
              notifications.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  onClick={() => onNavigate("notifications")}
                  className="v22-subcard flex cursor-pointer items-start justify-between gap-2.5 rounded-2xl p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {!item.read && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
                      )}
                      <p className="truncate text-xs font-bold text-slate-900">
                        {item.title}
                      </p>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                      {item.message}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#13352b] ring-1 ring-slate-200">
                    View
                  </span>
                </div>
              ))
            ) : (
              (student.recentActivity || []).slice(0, 3).map((act) => (
                <div
                  key={act.id}
                  className="v22-subcard rounded-2xl p-3"
                >
                  <p className="text-xs font-bold text-slate-900">{act.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{act.detail}</p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    {formatDateTime(act.timestamp)}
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
