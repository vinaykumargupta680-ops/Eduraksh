import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  Building2,
  ChevronLeft,
  ChevronRight,
  Database,
  Eye,
  FileDown,
  FileWarning,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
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

export default function AdminIntelligenceSection({ dataScope = "all" }) {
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
  const [category, setCategory] = useState("All");
  const [instituteId, setInstituteId] = useState("All");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const [selectedAlertId, setSelectedAlertId] = useState(null);
  const [selectedComplianceInst, setSelectedComplianceInst] = useState(null);
  const [showIntakeModal, setShowIntakeModal] = useState(false);
  const requestIdRef = useRef(0);

  const queryKey = JSON.stringify({
    dataScope,
    academicYear,
    riskCategory,
    reviewStatus,
    category,
    instituteId,
    q,
    page,
    refreshKey,
  });

  const overview = fetchState.overview;
  const scopeMismatch = Boolean(overview && overview.scope && overview.scope !== dataScope);
  const loading = fetchState.key !== queryKey || scopeMismatch;
  const error = fetchState.error;

  const fetchOverview = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    const reqId = ++requestIdRef.current;
    let cancelled = false;
    apaarApi
      .getAdminIntelligenceOverview({
        scope: dataScope,
        academicYear: academicYear || undefined,
        riskCategory,
        reviewStatus,
        category,
        instituteId,
        q,
        page,
        limit: 8,
      })
      .then((res) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        setFetchState({ key: queryKey, overview: res, error: "" });
      })
      .catch((err) => {
        if (cancelled || reqId !== requestIdRef.current) return;
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "Failed to load AI Intelligence metrics";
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
  }, [
    dataScope,
    academicYear,
    riskCategory,
    reviewStatus,
    category,
    instituteId,
    q,
    page,
    queryKey,
  ]);

  const handleRunScan = async () => {
    setScanning(true);
    try {
      const res = await apaarApi.runAdminIntelligenceScan({ scope: dataScope });
      toast.success(
        `Scan finished: ${res.scan?.recordsScanned || 0} students scanned (${res.scan?.alertsGenerated || 0} new, ${res.scan?.alertsUpdated || 0} updated).`
      );
      setPage(1);
      fetchOverview();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Scan failed");
    } finally {
      setScanning(false);
    }
  };

  const handleVerifySeatIntake = async (row) => {
    try {
      const nextStatus = row.verificationStatus === "Verified" ? "Unverified" : "Verified";
      await apaarApi.verifySeatIntakeConfig(row.id, { verificationStatus: nextStatus });
      toast.success(`Seat intake marked as ${nextStatus}`);
      fetchOverview();
    } catch (err) {
      toast.error(err?.message || "Could not update intake verification");
    }
  };

  const handleExportEvidenceReport = async () => {
    try {
      const bundle = await apaarApi.exportComplianceEvidenceReport({
        scope: dataScope,
        ...(instituteId && instituteId !== "All" ? { instituteId } : {}),
      });
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: "application/json;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `eduraksh-intelligence-evidence-${dataScope}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Zero-PII governance & intelligence evidence bundle exported");
    } catch (err) {
      toast.error(err?.message || "Could not export governance evidence bundle");
    }
  };

  const kpis = overview?.kpis || {};
  const lastScan = overview?.lastScan;

  const alertColumns = [
    {
      header: "Alert & Masked Refs",
      key: "title",
      render: (row) => (
        <div>
          <p className="font-bold text-slate-900">{row.title}</p>
          <p className="text-[11px] text-slate-500">
            {row.category} · {(row.maskedApaars || []).join(", ") || "No APAAR"} ·{" "}
            {row.crossInstitution ? "Cross-Institution" : "Single Campus"}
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
      header: "Rules",
      key: "rules",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-700">
          {(row.triggeredRules || []).length} signal(s)
        </span>
      ),
    },
    {
      header: "Status",
      key: "reviewStatus",
      render: (row) => (
        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0F254A]">
          {row.reviewStatus}
        </span>
      ),
    },
    {
      header: "Inspect",
      key: "action",
      render: (row) => (
        <button
          type="button"
          onClick={() => setSelectedAlertId(row.id)}
          className="inline-flex items-center gap-1 rounded-full bg-[#0F254A] px-3 py-1 text-[11px] font-bold text-[#93C5FD] transition hover:bg-[#1D4ED8] hover:text-white"
        >
          <Eye className="h-3 w-3" />
          Review
        </button>
      ),
    },
  ];

  const instColumns = [
    {
      header: "Institution",
      key: "instituteName",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.instituteName}</p>
          <p className="text-[11px] text-slate-500">{row.instituteCode}</p>
        </div>
      ),
    },
    { header: "Active Alerts", key: "alertCount", accessor: "alertCount" },
    { header: "Critical / High", key: "criticalHighCount", accessor: "criticalHighCount" },
    {
      header: "Peak Score",
      key: "maxRiskScore",
      render: (row) => (
        <span className="font-extrabold text-[#0F254A]">{row.maxRiskScore}/100</span>
      ),
    },
    { header: "Avg Score", key: "avgRiskScore", accessor: "avgRiskScore" },
    {
      header: "Governance Readiness",
      key: "complianceScore",
      render: (row) => {
        const complianceRow = (overview?.complianceSummary?.rows || []).find(
          (r) => r.instituteId === row.instituteId
        );
        if (row.complianceScore === null || row.complianceScore === undefined) {
          return <span className="text-xs text-slate-400">Not Assessed</span>;
        }
        return (
          <button
            type="button"
            onClick={() =>
              setSelectedComplianceInst(
                complianceRow || {
                  ...row,
                  name: row.instituteName,
                  code: row.instituteCode,
                }
              )
            }
            title="Inspect backend readiness formula breakdown"
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition hover:brightness-95 ${
              row.complianceScore >= 80
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : row.complianceScore >= 55
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {row.complianceScore}/100 · {row.complianceBand}
          </button>
        );
      },
    },
  ];

  if (loading && (!overview || scopeMismatch)) {
    return (
      <div className="space-y-4" data-testid="intelligence-loading-skeleton">
        <div className="v22-card animate-pulse rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2.5">
              <div className="h-5 w-64 rounded-full bg-slate-200" />
              <div className="h-3.5 w-96 max-w-full rounded-full bg-slate-100" />
            </div>
            <div className="h-9 w-44 rounded-full bg-slate-200" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="v22-card animate-pulse rounded-3xl p-5">
              <div className="h-3.5 w-28 rounded-full bg-slate-200" />
              <div className="mt-3 h-7 w-20 rounded-xl bg-slate-200" />
              <div className="mt-2 h-3 w-40 rounded-full bg-slate-100" />
            </div>
          ))}
        </div>
        <p className="text-center text-xs font-semibold text-slate-500">
          Loading AI Intelligence Engine telemetry from MongoDB...
        </p>
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div
        className="v22-card rounded-3xl border border-rose-200 bg-rose-50/70 p-6 text-center"
        data-testid="intelligence-error-state"
      >
        <AlertTriangle className="mx-auto h-8 w-8 text-rose-600" />
        <h3 className="mt-2 text-sm font-extrabold text-rose-900">
          Unable to Load AI Intelligence Engine Telemetry
        </h3>
        <p className="mt-1 text-xs text-rose-700">{error}</p>
        <button
          type="button"
          onClick={fetchOverview}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#0F254A] px-4 py-2 text-xs font-bold text-[#93C5FD] transition hover:bg-[#1D4ED8]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry Telemetry Load
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && overview && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          <span>Refresh failed ({error}). Showing previous verified snapshot.</span>
          <button
            type="button"
            onClick={fetchOverview}
            className="inline-flex items-center gap-1 rounded-full bg-rose-700 px-3 py-1 text-[11px] font-bold text-white"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {/* Governance Header & Scan Controls */}
      <div className="v22-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
        <div className="max-w-2xl space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F254A] px-3 py-0.5 text-[10.5px] font-extrabold text-[#93C5FD]">
              <BrainCircuit className="h-3.5 w-3.5" />
              RULE-BASED &amp; STATISTICAL ENGINE (
              {overview?.providerStatus?.ruleVersion || "Loading Engine..."})
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
              Official APAAR / AICTE APIs: Disconnected
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            {overview?.disclaimer ||
              "Explainable rule-based and statistical risk prioritization (0–100). Not a trained ML model, not fraud probability, and never auto-revokes credentials."}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportEvidenceReport}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#0F254A] shadow-xs transition hover:bg-[#E8F0FC]"
            >
              <FileDown className="h-3.5 w-3.5 text-[#1D4ED8]" />
              Export Evidence Bundle
            </button>
            <button
              type="button"
              disabled={scanning}
              onClick={handleRunScan}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0F254A] to-[#1D4ED8] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5" />
              {scanning ? "Scanning MongoDB Cohorts..." : "Run Intelligence Scan"}
            </button>
          </div>
          <p className="text-[11px] font-medium text-slate-500">
            Last Full Scan:{" "}
            {overview?.lastFullScan?.completedAt
              ? `${new Date(overview.lastFullScan.completedAt).toLocaleString()} (${overview.lastFullScan.scope || "all"} · ${overview.lastFullScan.status})`
              : lastScan?.completedAt
                ? `${new Date(lastScan.completedAt).toLocaleString()} (${lastScan.scope || "all"} · ${lastScan.status})`
                : lastScan?.startedAt
                  ? `${new Date(lastScan.startedAt).toLocaleString()} (${lastScan.status})`
                  : "Not Yet Scanned"}
            {overview?.lastTargetedScan?.completedAt
              ? ` · Last Targeted: ${new Date(overview.lastTargetedScan.completedAt).toLocaleString()} (${overview.lastTargetedScan.recordsScanned ?? 1} record)`
              : ""}
          </p>
        </div>
      </div>

      {overview?.provenanceCounts && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/80 px-4 py-2.5 text-[11px] font-semibold text-slate-600 shadow-sm">
          <span className="font-bold uppercase tracking-wider text-slate-500">
            Dataset Provenance:
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700 border border-emerald-200">
            Registered: {overview.provenanceCounts.registered_real ?? 0}
          </span>
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800 border border-amber-200">
            Uncertain: {overview.provenanceCounts.uncertain ?? 0}
          </span>
          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-sky-700 border border-sky-200">
            Demo: {overview.provenanceCounts.demo ?? 0}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700 border border-slate-200">
            Confirmed Synthetic Test: {overview.provenanceCounts.confirmed_synthetic_test ?? 0}
          </span>
        </div>
      )}

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Records Scanned"
          value={
            kpis.lastFullScanRecords !== null && kpis.lastFullScanRecords !== undefined
              ? kpis.lastFullScanRecords
              : "Not Yet Scanned"
          }
          subtitle={`Eligible Cohort: ${kpis.totalEligibleStudents ?? 0} · Targeted: ${kpis.lastTargetedScanRecords ?? 0}`}
          tooltip="Number of students evaluated in the latest completed full scan for the active dataset scope. Single-student targeted checks never overwrite full scan counts."
          icon={Database}
          highlight="blue"
        />
        <StatCard
          title="Blocked Duplicate Attempts"
          value={kpis.totalBlockedDuplicateAttempts ?? 0}
          subtitle="Rejected HTTP 409 / bulk APAAR events"
          tooltip="Total rejected attempts to submit an already-registered APAAR ID. Repeated tries increment this event counter without creating extra alerts or inflating risk scores."
          icon={ShieldAlert}
          highlight="amber"
        />
        <StatCard
          title="Conflicting Pairs"
          value={kpis.uniqueConflictingPairs ?? kpis.duplicateMatchingPairs ?? 0}
          subtitle="Deduplicated duplicate identity cases"
          tooltip="Count of unique active Duplicate Identity alerts (deduplicated conflicting submissions or record pairs, regardless of how many times an attempt was retried)."
          icon={Users}
          highlight="amber"
        />
        <StatCard
          title="Active Intelligence Alerts"
          value={kpis.totalActiveAlerts ?? 0}
          subtitle={`Open / Under Review / Confirmed`}
          tooltip="Total unresolved intelligence alerts across all categories in the selected dataset scope (excludes False Positive, Resolved, Superseded, and Out of Scope)."
          icon={BrainCircuit}
          highlight="indigo"
        />
        <StatCard
          title="Affected Students"
          value={kpis.uniqueAffectedStudents ?? 0}
          subtitle="Distinct students in active alerts"
          tooltip="Unique student records referenced across all active intelligence alerts. A student involved in multiple rules or repeated attempts is counted once."
          icon={Users}
          highlight="blue"
        />
        <StatCard
          title="Suspicious APAAR Signals"
          value={kpis.suspiciousApaarSignals ?? 0}
          subtitle="Format & verification validation flags"
          tooltip="Active alerts flagged by 12-digit APAAR format rules, verification inconsistencies, or repeated rejected verifications (separated from duplicate APAAR attempts and not official government verification)."
          icon={FileWarning}
          highlight="indigo"
        />
        <StatCard
          title="Admission Anomalies"
          value={kpis.admissionAnomalies ?? 0}
          subtitle="Spikes, dates & excess intake"
          tooltip="Active alerts for statistical cohort admission spikes, implausible chronological dates, or admissions exceeding configured approved seat intake."
          icon={AlertTriangle}
          highlight="slate"
        />
        <StatCard
          title="Critical & High Alerts"
          value={kpis.criticalAndHighAlerts ?? 0}
          subtitle="Score >= 70 requiring human review"
          tooltip="Active alerts with explainable rule-based prioritization scores >= 70/100. High scores never automatically suspend students or revoke QR credentials."
          icon={ShieldAlert}
          highlight="amber"
        />
      </div>

      {/* Charts */}
      <IntelligenceChartsRow
        riskDistribution={overview?.riskDistribution}
        admissionAnomalyTrends={overview?.admissionAnomalyTrends}
        thresholds={overview?.thresholds}
      />

      {/* Historical Risk Trends */}
      <HistoricalRiskTrendsPanel riskTrends={overview?.riskTrends} />

      {/* Seat Intake Comparison */}
      <SeatIntakeComparisonPanel
        seatIntakeSummary={overview?.seatIntakeSummary}
        availableYears={overview?.availableYears}
        academicYear={academicYear}
        onAcademicYearChange={setAcademicYear}
        onOpenModal={() => setShowIntakeModal(true)}
        isAdmin
        onVerifySeatIntake={handleVerifySeatIntake}
      />

      {/* Institution-wise Risk Table */}
      <div className="space-y-3">
        <SectionBar
          icon={Building2}
          title="Institution-Wise Risk Analysis"
          subtitle="Active non-resolved risk aggregation by campus"
          badge={`${(overview?.institutionRiskBreakdown || []).length} Campuses`}
        />
        <DataTable
          variant="emerald"
          columns={instColumns}
          data={overview?.institutionRiskBreakdown || []}
          loading={loading && !overview}
          emptyTitle="No active institution risk alerts"
          emptyMessage="Run an intelligence scan to evaluate institutional risk distributions."
        />
      </div>

      {/* Paginated Alert Explorer */}
      <div className="space-y-3">
        <SectionBar
          icon={ShieldAlert}
          title="Explainable Intelligence Alerts"
          subtitle="Masked identifiers only · Human review and audit trail enforced"
          badge={`${overview?.pagination?.total || 0} Alerts`}
        />

        {/* Filters */}
        <div className="v22-card grid grid-cols-1 gap-2.5 rounded-2xl p-3.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search ref, rule, APAAR mask..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/25"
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
            <option value="Superseded">Superseded (Reconciled)</option>
            <option value="Out of Scope">Out of Scope (Synthetic Isolated)</option>
          </select>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none"
          >
            <option value="All">All Alert Categories</option>
            <option value="Duplicate Identity">Duplicate Identity</option>
            <option value="Suspicious APAAR">Suspicious APAAR</option>
            <option value="Admission Anomaly">Admission Anomaly</option>
            <option value="Seat Intake Excess">Seat Intake Excess</option>
            <option value="Academic Inconsistency">Academic Inconsistency</option>
          </select>

          <select
            value={instituteId}
            onChange={(e) => {
              setInstituteId(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none"
          >
            <option value="All">All Institutions</option>
            {(overview?.institutes || []).map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name} ({inst.code})
              </option>
            ))}
          </select>
        </div>

        <DataTable
          variant="emerald"
          columns={alertColumns}
          data={overview?.alerts || []}
          loading={loading && !overview}
          emptyTitle="No intelligence alerts match filters"
          emptyMessage="Click Run Intelligence Scan or relax filters to inspect historical signals."
        />

        {/* Pagination */}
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
        isAdmin
        institutes={overview?.institutes || []}
      />

      <ReadinessBreakdownModal
        isOpen={Boolean(selectedComplianceInst)}
        onClose={() => setSelectedComplianceInst(null)}
        instituteRow={selectedComplianceInst}
        formulaVersion={overview?.complianceFormulaVersion || "compliance-v2.0"}
      />
    </div>
  );
}
