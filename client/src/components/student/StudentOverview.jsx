import { useState } from "react";
import {
  FileText,
  QrCode,
  Search,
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
import {
  ControlShieldCard,
  InteractiveWeekStrip,
  NodeConstellationStrip,
  RadialCompletionRing,
  TelemetrySpectrumMeter,
} from "../common/DashboardVisuals";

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

  const meterPct = statsMode === "overview" ? completionPct : docsVerifiedPct;

  const studentEventDates = [
    ...notifications.map((n) => n.timestamp || n.createdAt),
    ...(student.recentActivity || []).map((a) => a.timestamp),
    ...docs.map((d) => d.uploadedAt),
  ].filter(Boolean);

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

  const constellationNodes = [
    {
      key: "inst",
      label: "Institute",
      code: "IN",
      sublabel: hasLinkedInstitute
        ? "Linked"
        : student.institutionLinkStatus === "pending_approval"
          ? "Pending"
          : "Not Linked",
      tone: hasLinkedInstitute
        ? "bg-[#DBEAFE] text-[#0F254A]"
        : "bg-slate-100 text-slate-500",
      dotColor: hasLinkedInstitute ? "bg-emerald-500" : "bg-amber-400",
      pulse: hasLinkedInstitute,
    },
    {
      key: "apaar",
      label: "APAAR ID",
      code: "AP",
      sublabel: isIdentityVerified
        ? "Verified"
        : hasValidApaar
          ? verificationStatusLabel
          : "Not Verified",
      tone: isIdentityVerified
        ? "bg-[#DBEAFE] text-[#0F254A]"
        : "bg-[#fbe4d4] text-[#843c16]",
      dotColor: isIdentityVerified ? "bg-emerald-500" : "bg-amber-500",
      pulse: isIdentityVerified,
    },
    {
      key: "qr",
      label: "QR Pass",
      code: "QR",
      sublabel: !qrEligible
        ? "Locked"
        : student.consentGiven
          ? "Active"
          : "Paused",
      tone:
        qrEligible && student.consentGiven
          ? "bg-[#e3ebff] text-[#1d3a8a]"
          : "bg-amber-50 text-amber-800",
      dotColor:
        qrEligible && student.consentGiven ? "bg-blue-600" : "bg-slate-400",
      pulse: qrEligible && student.consentGiven,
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
                {student.isDemo
                  ? "Demo / Simulated Student Workspace"
                  : "Student Workspace"}
              </div>

              <h2 className="mt-3 text-xl font-extrabold leading-tight tracking-tight sm:text-[31px]">
                Academic identity{" "}
                <span className="font-serif text-[1.15em] font-normal italic text-[#f5c07a]">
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
                  className="v22-cta-amber inline-flex items-center gap-1.5 rounded-full px-4.5 py-2 text-xs font-extrabold text-[#0B1D3A]"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  Open My QR
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("profile")}
                  className="v22-pill-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-mono text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  {maskApaarId(student.apaarId)}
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
                    percent={completionPct}
                    size={46}
                    strokeWidth={4.5}
                    label="Identity completion"
                    dark
                    accentColor="#f4b975"
                  />
                  <div className="text-left">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200/80">
                      Readiness
                    </p>
                    <p className="text-xs font-extrabold text-white tabular-nums">
                      {completedChecks}/{totalChecks} checks
                    </p>
                  </div>
                </div>
                <Lazy3DStage
                  variant="graduation"
                  accentRole="Student"
                  className="h-24 w-24 sm:h-28 sm:w-28"
                />
              </div>

              <div className="animate-float-3d flex items-center -space-x-2">
                {student.photoUrl ? (
                  <img
                    src={student.photoUrl}
                    alt={student.name}
                    className="h-10 w-10 rounded-full border-2 border-[#0F254A] object-cover shadow"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0F254A] bg-[#93C5FD] text-xs font-extrabold text-[#0B1D3A]">
                    {(student.name || "ST")
                      .split(" ")
                      .filter(Boolean)
                      .map((p) => p[0])
                      .slice(0, 2)
                      .join("")}
                  </div>
                )}
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0F254A] bg-[#f4b975] text-xs font-extrabold text-[#0B1D3A]">
                  {records.length}S
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0F254A] bg-white/15 text-xs font-bold text-white backdrop-blur-xs">
                  +{docs.length}D
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-200">
                <span
                  className={`h-2 w-2 rounded-full ${
                    !qrEligible
                      ? "bg-amber-400"
                      : student.consentGiven
                        ? "login-pulse-dot bg-emerald-400"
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
          {/* Card 1: Circle Cohort / Status Nodes */}
          <div
            onClick={() => onNavigate("verification")}
            className="animate-bento-in stagger-1 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Trust Nodes</p>
              <span className="rounded-full bg-[#E4EEFC] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                {verificationStatusLabel}
              </span>
            </div>

            <NodeConstellationStrip nodes={constellationNodes} />

            <p className="mt-3 text-center text-[10px] font-medium text-slate-400">
              Official APAAR &amp; AICTE APIs: Not Connected
            </p>
          </div>

          {/* Card 2: Data Progress Bars */}
          <div
            onClick={() => onNavigate("academics")}
            className="animate-bento-in stagger-2 v22-card cursor-pointer rounded-3xl p-5 hover:-translate-y-1"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-extrabold text-[#0B1D3A]">Academic Data</p>
              <span className="rounded-full bg-[#E4EEFC] px-2 py-0.5 text-xs font-extrabold text-[#1D4ED8] tabular-nums">
                {avgSgpa} CGPA
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-3xl font-black tracking-tight text-[#0B1D3A] tabular-nums">
                {totalCredits} Cr
              </span>
              <span className="text-xs font-semibold text-slate-400 tabular-nums">
                {requiredCredits ? `/ ${requiredCredits}` : "· Target not set"}
              </span>
            </div>

            <div className="mt-3.5 space-y-2.5">
              <div className="v22-capsule-well flex h-2.5 w-full overflow-hidden rounded-full">
                <div
                  className="rounded-full bg-gradient-to-r from-[#0F254A] to-[#1D4ED8] transition-all duration-500"
                  style={{ width: creditPct === 0 ? "0%" : `${Math.max(8, creditPct)}%` }}
                />
              </div>
              <div className="v22-capsule-well flex h-2.5 w-full overflow-hidden rounded-full">
                <div
                  className="rounded-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA] transition-all duration-500"
                  style={{ width: docsVerifiedPct === 0 ? "0%" : `${Math.max(8, docsVerifiedPct)}%` }}
                />
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-slate-500 tabular-nums">
              <span>{requiredCredits ? `• Credits ${creditPct}%` : "• Target Not Set"}</span>
              <span>• Docs {docsVerifiedPct}%</span>
            </div>
          </div>

          {/* Card 3: Capsule Bar Chart */}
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
                <div className="v22-capsule-well flex h-full w-full items-center justify-center rounded-2xl border border-dashed border-[#0F254A]/15 px-3 text-center text-xs font-medium text-slate-500">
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
                    "from-[#1D4ED8] to-[#93C5FD]",
                    "from-[#f59f72] to-[#fbe0d1]",
                    "from-[#0F254A] to-[#60A5FA]",
                  ];
                  return (
                    <div
                      key={rec.id}
                      className="group flex flex-1 flex-col items-center gap-1.5"
                    >
                      <span className="rounded-full bg-[#EDF2FA] px-2 py-0.5 text-[10px] font-extrabold text-[#0B1D3A] tabular-nums transition group-hover:bg-[#0F254A] group-hover:text-white">
                        {rec.sgpa}
                      </span>
                      <div className="v22-capsule-well flex h-16 w-full max-w-[36px] items-end rounded-2xl p-1">
                        <div
                          className={`animate-bar-rise w-full rounded-xl bg-gradient-to-b shadow-xs ${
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
          {/* Statistics Card with Harmonic Spectrum Meter */}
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
              <span className="text-3xl font-black tracking-tight text-[#0B1D3A] tabular-nums">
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

            <TelemetrySpectrumMeter percent={meterPct} totalTicks={24} />

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate("documents")}
                className="v22-subcard group flex flex-col items-center rounded-2xl p-4 text-center"
              >
                <FolderCheck className="h-5 w-5 text-[#0F254A] transition-transform group-hover:scale-110" />
                <p className="mt-1.5 text-xl font-black text-[#0B1D3A] tabular-nums">
                  {docsVerified}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Verified Docs
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("requests")}
                className="v22-subcard group flex flex-col items-center rounded-2xl p-4 text-center"
              >
                <Award className="h-5 w-5 text-[#1D4ED8] transition-transform group-hover:scale-110" />
                <p className="mt-1.5 text-xl font-black text-[#0B1D3A] tabular-nums">
                  {pendingRequests}
                </p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Pending Requests
                </p>
              </button>
            </div>
          </div>

          {/* Search Pill + Quick Jump Chips + Control Card */}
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
                  { label: "APAAR ID", tab: "verification" },
                  { label: "Vault", tab: "documents" },
                  { label: "QR Pass", tab: "qr" },
                  { label: "Academics", tab: "academics" },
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
              badgeText={
                !qrEligible
                  ? "QR Locked"
                  : student.consentGiven
                    ? "Consent ON"
                    : "Consent OFF"
              }
              badgeToneClass={
                !qrEligible
                  ? "bg-amber-100 text-amber-800"
                  : student.consentGiven
                    ? "bg-blue-100 text-blue-800"
                    : "bg-slate-200 text-slate-700"
              }
              title="Your Records. Your Control."
              description={
                qrEligible
                  ? "Approve verifier requests or toggle public QR visibility in one click. Official APAAR & AICTE APIs are not connected."
                  : student.qrEligibilityReason ||
                    "Link your institution and complete verification to unlock public QR sharing."
              }
              ctaLabel={`Manage Consent (${pendingRequests})`}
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
          eventDates={studentEventDates}
          summaryText={qrEligible ? "Credential Ready" : "Verification Sync"}
        />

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
