import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Eye,
  Info,
  Lock,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import StatCard from "../common/StatCard";
import DataTable from "../common/DataTable";
import SectionBar from "../common/SectionBar";
import IntelligenceAlertModal from "../intelligence/IntelligenceAlertModal";
import ReadinessBreakdownModal from "../intelligence/ReadinessBreakdownModal";
import SeatIntakeModal from "../intelligence/SeatIntakeModal";
import {
  HistoricalRiskTrendsPanel,
  IntelligenceChartsRow,
  RiskScoreBadge,
  SeatIntakeComparisonPanel,
} from "../intelligence/IntelligenceChartsAndIntake";
import { apaarApi } from "../../api/client";

export default function CollegeIntelligenceSection({ instituteId }) {
  const [refreshKey, setRefreshKey] = useState(0);
  const [fetchState, setFetchState] = useState({
    key: "",
    overview: null,
    error: "",
  });
  const [scanning, setScanning] = useState(false);

  const [academicYear, setAcademicYear] = useState("");
  const [riskCategory, setRiskCategory] = useState("All");
  const [reviewStatus, setReviewStatus] = useState("All");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const [selectedAlertId, setSelectedAlertId] = useState(null);
  const [showReadinessModal, setShowReadinessModal] = useState(false);
  const [showIntakeModal, setShowIntakeModal] = useState(false);
  const reqIdRef = useRef(0);

  const queryKey = JSON.stringify({
    instituteId,
    academicYear,
    riskCategory,
    reviewStatus,
    q,
    page,
    refreshKey,
  });

  const overview = fetchState.overview;
  const loading = fetchState.key !== queryKey;
  const error = fetchState.error;

  const fetchOverview = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!instituteId) return undefined;
    const reqId = ++reqIdRef.current;
    let cancelled = false;
    apaarApi
      .getInstituteIntelligenceOverview({
        ...(instituteId !== "default" ? { instituteId } : {}),
        academicYear: academicYear || undefined,
        riskCategory,
        reviewStatus,
        q,
        page,
        limit: 8,
      })
      .then((res) => {
        if (cancelled || reqId !== reqIdRef.current) return;
        setFetchState({ key: queryKey, overview: res, error: "" });
      })
      .catch((err) => {
        if (cancelled || reqId !== reqIdRef.current) return;
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "Failed to load campus risk & anomaly report";
        setFetchState((prev) => ({
          key: queryKey,
          overview: prev.overview,
          error: msg,
        }));
        toast.error(msg);
      });
    return () => {
      cancelled = true;
    };
  }, [instituteId, academicYear, riskCategory, reviewStatus, q, page, queryKey]);

  const handleRunCampusScan = async () => {
    setScanning(true);
    try {
      const res = await apaarApi.runInstituteIntelligenceScan(
        instituteId && instituteId !== "default" ? { instituteId } : {}
      );
      toast.success(
        `Campus scan complete: ${res.scan?.recordsScanned || 0} student records analyzed.`
      );
      setPage(1);
      fetchOverview();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Campus scan failed");
    } finally {
      setScanning(false);
    }
  };

  const kpis = overview?.kpis || {};
  const lastScan = overview?.lastScan;

  const alertColumns = [
    {
      header: "Campus Alert",
      key: "title",
      render: (row) => (
        <div>
          <p className="font-bold text-slate-900">{row.title}</p>
          <p className="text-[11px] text-slate-500">
            {row.category} · {(row.maskedApaars || []).join(", ") || "Masked Ref"}
          </p>
        </div>
      ),
    },
    {
      header: "Risk Score",
      key: "riskScore",
      render: (row) => (
        <RiskScoreBadge
          riskScore={row.riskScore}
          riskCategory={row.riskCategory}
        />
      ),
    },
    {
      header: "Status",
      key: "reviewStatus",
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0F254A]">
            {row.reviewStatus}
          </span>
          {row.escalatedToAdmin && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              Escalated
            </span>
          )}
        </div>
      ),
    },
    {
      header: "Action",
      key: "action",
      render: (row) => (
        <button
          type="button"
          onClick={() => setSelectedAlertId(row.id)}
          className="inline-flex items-center gap-1 rounded-full bg-[#0F254A] px-3 py-1 text-[11px] font-bold text-[#93C5FD] transition hover:bg-[#1D4ED8] hover:text-white"
        >
          <Eye className="h-3 w-3" />
          Inspect &amp; Review
        </button>
      ),
    },
  ];

  if (loading && !overview) {
    return (
      <div className="space-y-4" data-testid="college-intelligence-skeleton">
        <div className="v22-card animate-pulse rounded-3xl p-6">
          <div className="h-5 w-56 rounded-full bg-slate-200" />
          <div className="mt-2.5 h-3.5 w-80 max-w-full rounded-full bg-slate-100" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="v22-card animate-pulse rounded-3xl p-5">
              <div className="h-3.5 w-24 rounded-full bg-slate-200" />
              <div className="mt-3 h-7 w-16 rounded-xl bg-slate-200" />
              <div className="mt-2 h-3 w-36 rounded-full bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="v22-card rounded-3xl border border-rose-200 bg-rose-50/70 p-6 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-rose-600" />
        <h3 className="mt-2 text-sm font-extrabold text-rose-900">
          Unable to Load Campus Risk &amp; Anomaly Report
        </h3>
        <p className="mt-1 text-xs text-rose-700">{error}</p>
        <button
          type="button"
          onClick={fetchOverview}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#0F254A] px-4 py-2 text-xs font-bold text-[#93C5FD]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry Load
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="v22-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
        <div className="max-w-2xl space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F254A] px-3 py-0.5 text-[10.5px] font-extrabold text-[#93C5FD]">
              <BrainCircuit className="h-3.5 w-3.5" />
              CAMPUS RISK &amp; ANOMALY REPORTS ({overview?.providerStatus?.ruleVersion || "Loading Engine..."})
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
              <Lock className="h-3 w-3 text-[#1D4ED8]" />
              Institution-Scoped Only · Official APIs Disconnected
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            {overview?.disclaimer ||
              "Rule-based and statistical risk signals scoped strictly to your institution. External-campus PII is never exposed."}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <button
            type="button"
            disabled={scanning}
            onClick={handleRunCampusScan}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0F254A] to-[#1D4ED8] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            {scanning ? "Scanning Campus Records..." : "Run Campus Intelligence Scan"}
          </button>
          <p className="text-[11px] text-slate-500">
            Last Full Scan:{" "}
            {lastScan?.completedAt
              ? `${new Date(lastScan.completedAt).toLocaleString()} (${lastScan.status || "completed"})`
              : "Not Yet Scanned"}
          </p>
        </div>
      </div>

      {/* Cross-Institution Privacy Escalation Notice */}
      {(kpis.escalatedCrossInstituteCount || 0) > 0 && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">
              {kpis.escalatedCrossInstituteCount} Cross-Institution Escalation(s) Routed to
              Platform Admin
            </p>
            <p className="mt-0.5 text-[11px] text-amber-800">
              To protect cross-campus student privacy, potential duplicates spanning multiple
              institutions are withheld from campus views and escalated exclusively to authorized
              Platform Admin reviewers.
            </p>
          </div>
        </div>
      )}

      {/* Campus KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Campus Records Scanned"
          value={
            kpis.lastCampusScanRecords !== null && kpis.lastCampusScanRecords !== undefined
              ? kpis.lastCampusScanRecords
              : "Not Yet Scanned"
          }
          subtitle={`Campus Eligible: ${kpis.totalCampusEligibleStudents ?? kpis.totalCampusStudentsScanned ?? 0} · Blocked Dup Attempts: ${kpis.totalBlockedDuplicateAttempts ?? 0}`}
          tooltip="Number of students in your institution evaluated by the latest completed scan, plus count-only campus duplicate submission rejections (cross-campus PII stays masked/withheld)."
          icon={Database}
          highlight="blue"
        />
        <StatCard
          title="Open Campus Alerts"
          value={kpis.campusOpenAlerts ?? 0}
          subtitle={`Unique Affected: ${kpis.uniqueAffectedStudents ?? 0} students`}
          tooltip="Active institution-scoped intelligence alerts awaiting human review and distinct campus students referenced."
          icon={AlertTriangle}
          highlight="amber"
        />
        <StatCard
          title="Critical & High Alerts"
          value={kpis.criticalAndHighAlerts ?? 0}
          subtitle="Score >= 70 inside your campus"
          tooltip="Institution alerts scoring >= 70/100 on explainable rules. Scores never auto-suspend accounts or revoke QR passes."
          icon={ShieldAlert}
          highlight="indigo"
        />
        <StatCard
          title="Excess Intake Programs"
          value={kpis.excessSeatPrograms ?? 0}
          subtitle="Programs exceeding configured seats"
          tooltip="Configured academic programs where active linked admissions exceed approved seat intake."
          icon={BrainCircuit}
          highlight="slate"
        />
      </div>

      {/* Campus Governance & Compliance Readiness */}
      {overview?.campusCompliance && (
        <div className="v22-card rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F254A] to-[#1D4ED8] text-[#93C5FD]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-[#0B1D3A]">
                  Campus Governance &amp; Compliance Readiness
                </h3>
                <p className="text-[11px] text-slate-500">
                  {overview.campusCompliance.formulaVersion || "compliance-v2.0"} ·{" "}
                  {overview.campusCompliance.earnedPoints ?? 0}/
                  {overview.campusCompliance.applicableMaxPoints ?? 0} applicable pts · Not an
                  official AICTE/APAAR government certification
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-3 py-1 text-xs font-extrabold ${
                  overview.campusCompliance.complianceScore === null ||
                  overview.campusCompliance.complianceScore === undefined
                    ? "border-slate-200 bg-slate-100 text-slate-700"
                    : overview.campusCompliance.complianceScore >= 80
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : overview.campusCompliance.complianceScore >= 55
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {overview.campusCompliance.complianceScore !== null &&
                overview.campusCompliance.complianceScore !== undefined
                  ? `${overview.campusCompliance.complianceScore}/100`
                  : "N/A"}{" "}
                · {overview.campusCompliance.complianceBand}
              </span>
              <button
                type="button"
                onClick={() => setShowReadinessModal(true)}
                className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-[#EFF6FF] px-3 py-1 text-[11px] font-bold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
              >
                <Info className="h-3 w-3" />
                Formula Breakdown
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {(overview.campusCompliance.pillarDetails || []).map((p) => (
              <div key={p.key} className="v22-subcard rounded-2xl px-3 py-2">
                <p className="text-[10.5px] font-semibold text-slate-500">{p.label}</p>
                {p.applicable ? (
                  <>
                    <p className="mt-0.5 text-base font-black text-[#0F254A]">
                      {p.earned} <span className="text-[10.5px] font-semibold text-slate-400">/ {p.max}</span>
                    </p>
                    <p className="text-[9.5px] text-slate-500">
                      Ratio {p.numerator ?? 0}/{p.denominator ?? 0}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-xs font-bold text-slate-500">N/A (Excluded)</p>
                )}
              </div>
            ))}
          </div>

          {(overview.campusCompliance.remediationChecklist || []).length > 0 && (
            <div className="mt-3 rounded-2xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5">
              <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-[#0F254A]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Recommended Compliance Actions
              </p>
              <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-slate-700">
                {overview.campusCompliance.remediationChecklist.slice(0, 4).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Charts */}
      <IntelligenceChartsRow
        riskDistribution={overview?.riskDistribution}
        admissionAnomalyTrends={overview?.admissionAnomalyTrends}
        thresholds={overview?.thresholds}
      />

      {/* Historical Campus Risk Trends */}
      <HistoricalRiskTrendsPanel riskTrends={overview?.riskTrends} />

      {/* Seat Intake */}
      <SeatIntakeComparisonPanel
        seatIntakeSummary={overview?.seatIntakeSummary}
        availableYears={overview?.availableYears}
        academicYear={academicYear}
        onAcademicYearChange={setAcademicYear}
        onOpenModal={() => setShowIntakeModal(true)}
        isAdmin={false}
      />

      {/* Campus Alert Explorer */}
      <div className="space-y-3">
        <SectionBar
          icon={ShieldAlert}
          title="Campus Anomaly & Verification Alerts"
          subtitle="Single-institution records only · Human review required before adverse action"
          badge={`${overview?.pagination?.total || 0} Alerts`}
        />

        <div className="v22-card grid grid-cols-1 gap-2.5 rounded-2xl p-3.5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search campus alert or APAAR mask..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs text-slate-900 outline-none"
            />
          </div>

          <select
            value={riskCategory}
            onChange={(e) => {
              setRiskCategory(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none"
          >
            <option value="All">All Risk Levels</option>
            <option value="Critical">Critical (90–100)</option>
            <option value="High">High (70–89)</option>
            <option value="Medium">Medium (40–69)</option>
            <option value="Low">Low (0–39)</option>
          </select>

          <select
            value={reviewStatus}
            onChange={(e) => {
              setReviewStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none"
          >
            <option value="All">All Review Statuses</option>
            <option value="Open">Open</option>
            <option value="Under Review">Under Review</option>
            <option value="Confirmed Issue">Confirmed Issue</option>
            <option value="False Positive">False Positive</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>

        <DataTable
          variant="emerald"
          columns={alertColumns}
          data={overview?.alerts || []}
          loading={loading && !overview}
          emptyTitle="No campus alerts detected"
          emptyMessage="Run a campus scan or clear filters to review campus records."
        />

        {(overview?.pagination?.totalPages || 1) > 1 && (
          <div className="flex items-center justify-between px-1 text-xs font-semibold text-slate-600">
            <span>
              Page {overview.pagination.page} of {overview.pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page >= overview.pagination.totalPages}
                onClick={() =>
                  setPage((p) => Math.min(overview.pagination.totalPages, p + 1))
                }
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      <IntelligenceAlertModal
        alertId={selectedAlertId}
        isOpen={Boolean(selectedAlertId)}
        onClose={() => setSelectedAlertId(null)}
        onReviewed={fetchOverview}
      />

      <SeatIntakeModal
        isOpen={showIntakeModal}
        onClose={() => setShowIntakeModal(false)}
        onSaved={fetchOverview}
        isAdmin={false}
        defaultInstituteId={overview?.institute?.id || instituteId}
      />

      <ReadinessBreakdownModal
        isOpen={showReadinessModal}
        onClose={() => setShowReadinessModal(false)}
        instituteRow={overview?.campusCompliance}
        formulaVersion={overview?.campusCompliance?.formulaVersion || "compliance-v2.0"}
      />
    </div>
  );
}
