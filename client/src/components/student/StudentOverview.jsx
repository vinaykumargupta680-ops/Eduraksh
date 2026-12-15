import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Bell,
  Award,
  FolderCheck,
} from "lucide-react";
import {
  calculateCgpa,
  formatDate,
  formatDateTime,
  maskApaarId,
  normalizeGradingConfig,
} from "../../utils/apaar";
import { buildLiveCalendarWeek } from "../../utils/calendar";
import Lazy3DStage from "../common/Lazy3DStage";

const QUICK_MODULE_MAP = [
  { keywords: ["profile", "name", "phone", "email", "dob"], tab: "profile" },
  { keywords: ["apaar", "verify", "id", "status"], tab: "verification" },
  { keywords: ["mark", "sgpa", "cgpa", "sem", "10", "12"], tab: "academics" },
  { keywords: ["doc", "pdf", "upload", "vault", "file"], tab: "documents" },
  { keywords: ["qr", "scan", "share"], tab: "qr" },
  { keywords: ["request", "consent", "approve"], tab: "requests" },
  { keywords: ["notif", "alert", "update"], tab: "notifications" },
  { keywords: ["pass", "2fa", "security", "setting"], tab: "settings" },
];

/**
 * Dashboard V22 Bento Overview for Student Portal mirroring the exact visual architecture:
 * Hero banner, 3 middle cards (Trustees avatars, Credits data bars, SGPA capsule chart),
 * segmented Statistics card, Search pill + Control promo, Week Calendar, Docs strip, and Updates feed.
 */
export default function StudentOverview({ student, onNavigate }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const calendarWeek = buildLiveCalendarWeek(weekOffset);
  const [selectedIso, setSelectedIso] = useState("");
  const activeIso = selectedIso || calendarWeek.todayIso;
  const [statsMode, setStatsMode] = useState("overview"); // "overview" | "docs"
  const [rightFeedTab, setRightFeedTab] = useState("notifications"); // "notifications" | "activity"
  const [quickQuery, setQuickQuery] = useState("");

  const hasLinkedInstitute =
    Boolean(student.instituteId) && student.institutionLinkStatus === "linked";
  const hasValidApaar = /^\d{12}$/.test(String(student.apaarId || ""));
  const isIdentityVerified =
    student.institutionVerification?.status === "Verified" ||
    student.apaarVerification?.status === "Verified";

  const checklist = [
    Boolean(student.name),
    Boolean(student.dob),
    Boolean(student.gender),
    Boolean(student.mobile),
    Boolean(student.email),
    Boolean(student.course && student.branch),
    hasLinkedInstitute,
    hasValidApaar && isIdentityVerified,
    (student.documents?.length || 0) > 0,
  ];
  const completedChecks = checklist.filter(Boolean).length;
  const totalChecks = checklist.length;
  const completionPct = Math.round((completedChecks / totalChecks) * 100);

  const records = student.records || [];
  const gradingConfig = normalizeGradingConfig(student.gradingConfig);
  const totalCredits = records.reduce((sum, r) => sum + Number(r.credits || 0), 0);
  const requiredCredits =
    Number(student.requiredCredits) > 0 ? Number(student.requiredCredits) : null;
  const creditPct = requiredCredits
    ? Math.min(100, Math.round((totalCredits / requiredCredits) * 100))
    : 0;
  const avgSgpa =
    records.length > 0
      ? student.cgpa || calculateCgpa(records, gradingConfig)
      : "0.00";

  const docs = student.documents || [];
  const docsVerified = docs.filter((d) => d.status === "Verified").length;
  const docsVerifiedPct =
    docs.length > 0 ? Math.round((docsVerified / docs.length) * 100) : 0;
  const pendingRequests = (student.verificationRequests || []).filter(
    (r) => r.status === "Pending"
  ).length;
  const notifications = student.notifications || [];
  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const totalTicks = 24;
  const meterPct = statsMode === "overview" ? completionPct : docsVerifiedPct;
  const filledTicks = Math.round((meterPct / 100) * totalTicks);

  const instituteLabel = hasLinkedInstitute
    ? student.instituteName || "Linked Institution"
    : student.institutionLinkStatus === "pending_approval"
      ? student.instituteName || "Institution Link Pending"
      : "Institution Not Linked";
  const courseLabel = student.course || "Not Provided";
  const branchLabel = student.branch || "Not Provided";
  const verificationStatusLabel =
    student.institutionVerification?.status ||
    student.apaarVerification?.status ||
    "Not Submitted";
  const qrEligible = student.qrEligible !== false;

  const trustees = [
    {
      name: "Institute",
      initials: "IN",
      state: hasLinkedInstitute
        ? "Linked"
        : student.institutionLinkStatus === "pending_approval"
          ? "Pending"
          : "Not Linked",
      bg: hasLinkedInstitute
        ? "bg-[#DBEAFE] text-[#0F254A]"
        : "bg-slate-100 text-slate-500",
    },
    {
      name: "APAAR ID",
      initials: "AP",
      state: isIdentityVerified
        ? "Verified"
        : hasValidApaar
          ? verificationStatusLabel
          : "Not Verified",
      bg: isIdentityVerified
        ? "bg-[#DBEAFE] text-[#0F254A]"
        : "bg-[#fbe4d4] text-[#843c16]",
    },
    {
      name: "QR Pass",
      initials: "QR",
      state: !qrEligible
        ? "Locked"
        : student.consentGiven
          ? "Active"
          : "Paused",
      bg:
        qrEligible && student.consentGiven
          ? "bg-[#e3ebff] text-[#1d3a8a]"
          : "bg-amber-50 text-amber-800",
    },
  ];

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
      {/* LEFT / CENTER 8 COLUMNS */}
      <div className="space-y-4 xl:col-span-8">
        {/* Hero Welcome Banner */}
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
                {student.isDemo
                  ? "Demo / Simulated Student Workspace"
                  : "Student Workspace"}
              </div>

              <h2 className="mt-2.5 text-xl font-extrabold leading-tight tracking-tight sm:text-[30px]">
                Academic identity{" "}
                <span className="font-serif font-normal italic text-[#f5c07a]">
                  better
                </span>{" "}
                under your control
              </h2>

              <p className="mt-1.5 text-xs font-medium leading-relaxed text-blue-100/85 sm:text-sm">
                {`${courseLabel} · ${branchLabel} · ${instituteLabel}`}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate("qr")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#f4b975] px-4 py-2 text-xs font-extrabold text-[#0B1D3A] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#f7c88f]"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  Open My QR
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("profile")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 font-mono text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  {maskApaarId(student.apaarId)}
                </button>
              </div>
            </div>

            <div
              className="flex shrink-0 flex-col items-start gap-2 sm:items-end"
              style={{ transform: "translateZ(24px)" }}
            >
              <Lazy3DStage
                variant="graduation"
                accentRole="Student"
                className="h-28 w-28 sm:h-32 sm:w-32"
              />
              <div className="animate-float-3d flex items-center -space-x-2">
                {student.photoUrl ? (
                  <img
                    src={student.photoUrl}
                    alt={student.name}
                    className="h-11 w-11 rounded-full border-2 border-[#0F254A] object-cover shadow"
                  />
                ) : (
                  <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#0F254A] bg-[#93C5FD] text-xs font-extrabold text-[#0B1D3A]">
                    {(student.name || "ST")
                      .split(" ")
                      .filter(Boolean)
                      .map((p) => p[0])
                      .slice(0, 2)
                      .join("")}
                  </div>
                )}
                <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#0F254A] bg-[#f4b975] text-xs font-extrabold text-[#0B1D3A]">
                  {records.length}S
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#0F254A] bg-white/15 text-xs font-bold text-white backdrop-blur-xs">
                  +{docs.length}D
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-200">
                <span
                  className={`h-2 w-2 rounded-full ${
                    !qrEligible
                      ? "bg-amber-400"
                      : student.consentGiven
                        ? "bg-blue-400"
                        : "bg-slate-400"
                  }`}
                />
                {!qrEligible
                  ? "QR Locked · Verification Required"
                  : student.consentGiven
                    ? "QR Sharing Active"
                    : "QR Sharing Paused"}
              </span>
            </div>
          </div>
        </div>

        {/* Middle 3 Video-Style Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Card 1: Circle Cohort / Status Nodes (matches "Members") */}
          <div
            onClick={() => onNavigate("verification")}
            className="animate-bento-in stagger-1 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Trust Nodes</p>
              <span className="rounded-full bg-[#E4EEFC] px-2 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                {verificationStatusLabel}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {trustees.map((t) => (
                <div key={t.name} className="group flex flex-col items-center">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-full text-xs font-extrabold shadow-2xs transition-transform duration-300 group-hover:scale-110 group-hover:-translate-y-0.5 ${t.bg}`}
                  >
                    {t.initials}
                  </div>
                  <p className="mt-1.5 text-[11px] font-bold text-[#0B1D3A]">
                    {t.name}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-500">
                    {t.state}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-center text-[10px] font-medium text-slate-400">
              Official APAAR &amp; AICTE APIs: Not Connected
            </p>
          </div>

          {/* Card 2: Data Progress Bars (matches "Data 00,0h") */}
          <div
            onClick={() => onNavigate("academics")}
            className="animate-bento-in stagger-2 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Academic Data</p>
              <span className="text-xs font-bold text-[#1D4ED8]">{avgSgpa} CGPA</span>
            </div>

            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-3xl font-black tracking-tight text-[#0B1D3A]">
                {totalCredits} Cr
              </span>
              <span className="text-xs font-semibold text-slate-400">
                {requiredCredits ? `/ ${requiredCredits}` : "· Target not set"}
              </span>
            </div>

            <div className="mt-3.5 space-y-2">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E8EEF8]">
                <div
                  className="rounded-full bg-[#0F254A] transition-all duration-500"
                  style={{ width: creditPct === 0 ? "0%" : `${Math.max(8, creditPct)}%` }}
                />
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E8EEF8]">
                <div
                  className="rounded-full bg-[#2563EB] transition-all duration-500"
                  style={{ width: docsVerifiedPct === 0 ? "0%" : `${Math.max(8, docsVerifiedPct)}%` }}
                />
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-slate-500">
              <span>{requiredCredits ? `• Credits ${creditPct}%` : "• Target Not Set"}</span>
              <span>• Docs {docsVerifiedPct}%</span>
            </div>
          </div>

          {/* Card 3: Capsule Bar Chart (matches "Engagement") */}
          <div
            onClick={() => onNavigate("academics")}
            className="animate-bento-in stagger-3 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">SGPA Trend</p>
              <span className="text-[11px] font-semibold text-slate-400">
                Semesters
              </span>
            </div>

            <div className="mt-4 flex h-24 items-end justify-around gap-3 px-1">
              {records.length === 0 ? (
                <div className="flex h-full w-full items-center justify-center rounded-2xl bg-[#EDF2FA]/70 px-3 text-center text-xs font-medium text-slate-500">
                  No semester grades yet.
                </div>
              ) : (
                records.slice(-3).map((rec, idx) => {
                  const pct = Math.max(
                    24,
                    Math.min(
                      100,
                      Math.round((Number(rec.sgpa) / (gradingConfig.scale || 10)) * 100)
                    )
                  );
                  const grads = [
                    "from-[#2563EB] to-[#BFDBFE]",
                    "from-[#f59f72] to-[#fbe0d1]",
                    "from-[#1E40AF] to-[#60A5FA]",
                  ];
                  return (
                    <div
                      key={rec.id}
                      className="flex flex-1 flex-col items-center gap-1.5"
                    >
                      <span className="text-[10px] font-extrabold text-[#0B1D3A]">
                        {rec.sgpa}
                      </span>
                      <div className="flex h-16 w-full max-w-[34px] items-end rounded-2xl bg-[#EDF2FA] p-1">
                        <div
                          className={`animate-bar-rise w-full rounded-xl bg-gradient-to-b ${
                            grads[idx % grads.length]
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-slate-500">
                        S{idx + 1}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Bottom 2 Video-Style Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {/* Statistics Card with Vertical Segmented Barcode Meter */}
          <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-4 hover:-translate-y-1 sm:p-5 md:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Statistics</p>
              <div className="inline-flex rounded-full bg-[#EDF2FA] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setStatsMode("overview")}
                  className={`rounded-full px-3 py-1 transition ${
                    statsMode === "overview"
                      ? "bg-[#0F254A] text-white"
                      : "text-slate-600"
                  }`}
                >
                  Profile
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
                  Vault
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-black tracking-tight text-[#0B1D3A]">
                {statsMode === "overview"
                  ? `${completedChecks} / ${totalChecks}`
                  : `${docsVerified} / ${docs.length}`}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {statsMode === "overview"
                  ? "identity checks completed"
                  : "documents verified"}
              </span>
            </div>

            {/* Segmented Vertical Pill Meter */}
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

            {/* 2 Clean Soft-Gray Sub-Cards matching video "Statistics" */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate("documents")}
                className="v22-subcard flex flex-col items-center rounded-2xl p-4 text-center"
              >
                <FolderCheck className="h-5 w-5 text-[#0F254A]" />
                <p className="mt-1.5 text-xl font-black text-[#0B1D3A]">
                  {docsVerified}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Verified Docs
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("requests")}
                className="v22-subcard flex flex-col items-center rounded-2xl p-4 text-center"
              >
                <Award className="h-5 w-5 text-[#1D4ED8]" />
                <p className="mt-1.5 text-xl font-black text-[#0B1D3A]">
                  {pendingRequests}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Pending Requests
                </p>
              </button>
            </div>
          </div>

          {/* Search Pill + Mint Promo Card */}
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
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      !qrEligible
                        ? "bg-amber-100 text-amber-800"
                        : student.consentGiven
                          ? "bg-blue-100 text-blue-800"
                          : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {!qrEligible
                      ? "QR Locked"
                      : student.consentGiven
                        ? "Consent ON"
                        : "Consent OFF"}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-extrabold text-[#0B1D3A]">
                  Your Records. Your Control.
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {qrEligible
                    ? "Approve verifier requests or toggle public QR visibility in one click. Official APAAR & AICTE APIs are not connected."
                    : student.qrEligibilityReason ||
                      "Link your institution and complete verification to unlock public QR sharing."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("requests")}
                className="mt-4 w-full rounded-full bg-[#0F254A] py-2.5 text-xs font-bold text-[#93C5FD] transition hover:bg-[#1E40AF]"
              >
                Manage Consent ({pendingRequests})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT 4 COLUMNS */}
      <div className="space-y-4 xl:col-span-4">
        {/* Calendar Strip */}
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

        {/* 3 Horizontal Preview Cards (matches "Last videos") */}
        <div className="animate-bento-in stagger-2 v22-card rounded-3xl p-5 hover:-translate-y-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0B1D3A]">Last Vault Docs</h3>
            <button
              type="button"
              onClick={() => onNavigate("documents")}
              className="text-xs font-bold text-[#1D4ED8] hover:underline"
            >
              All ({docs.length})
            </button>
          </div>

          <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0">
            {docs.length === 0 ? (
              <p className="col-span-3 w-full rounded-2xl bg-[#F7FAFE] px-3 py-5 text-center text-xs text-slate-500">
                No documents uploaded yet.
              </p>
            ) : (
              docs.slice(0, 3).map((doc, idx) => {
              const tints = [
                "bg-[#E4EEFC] text-[#0F254A]",
                "bg-[#e9effc] text-[#1d3a8a]",
                "bg-[#fbe9dc] text-[#843c16]",
              ];
              return (
                <button
                  key={doc.id}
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
                    {formatDate(doc.uploadedAt)}
                  </span>
                </button>
              );
            })
            )}
          </div>
        </div>

        {/* Notifications Card (matches "Notifications") */}
        <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-4 hover:-translate-y-1 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#0F254A]" />
              <h3 className="text-sm font-extrabold text-[#0B1D3A]">
                Notifications {unreadNotifs > 0 && `(${unreadNotifs})`}
              </h3>
            </div>

            <div className="inline-flex rounded-full bg-[#EDF2FA] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setRightFeedTab("notifications")}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  rightFeedTab === "notifications"
                    ? "bg-[#0F254A] text-white"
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
                    ? "bg-[#0F254A] text-white"
                    : "text-slate-600"
                }`}
              >
                Activity
              </button>
            </div>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {rightFeedTab === "notifications" ? (
              notifications.length === 0 ? (
                <p className="rounded-2xl bg-[#F7FAFE] p-4 text-center text-xs text-slate-500">
                  No notifications yet.
                </p>
              ) : (
                notifications.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => onNavigate("notifications")}
                    className="v22-subcard flex cursor-pointer items-center justify-between gap-2.5 rounded-2xl p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0B1D3A]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {item.message}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#0F254A] px-2.5 py-0.5 text-[10px] font-bold text-[#93C5FD]">
                      View
                    </span>
                  </div>
                ))
              )
            ) : (student.recentActivity || []).length === 0 ? (
              <p className="rounded-2xl bg-[#F7FAFE] p-4 text-center text-xs text-slate-500">
                No recent activity yet.
              </p>
            ) : (
              (student.recentActivity || []).slice(0, 3).map((act) => (
                <div
                  key={act.id}
                  className="v22-subcard rounded-2xl p-3"
                >
                  <p className="text-xs font-bold text-[#0B1D3A]">{act.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {act.detail}
                  </p>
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
