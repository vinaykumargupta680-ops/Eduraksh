import { BarChart3, Building2, Plus, ShieldCheck, TrendingUp } from "lucide-react";
import DataTable from "../common/DataTable";
import SectionBar from "../common/SectionBar";

const RISK_PILL_STYLE = {
  Critical: "border-rose-200 bg-rose-50 text-rose-800",
  High: "border-orange-200 bg-orange-50 text-orange-800",
  Medium: "border-amber-200 bg-amber-50 text-amber-800",
  Low: "border-slate-200 bg-slate-100 text-slate-700",
};

export function RiskScoreBadge({ riskScore, riskCategory }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-extrabold ${
        RISK_PILL_STYLE[riskCategory] || RISK_PILL_STYLE.Low
      }`}
    >
      {riskScore} · {riskCategory}
    </span>
  );
}

export function IntelligenceChartsRow({
  riskDistribution = {},
  admissionAnomalyTrends = {},
  thresholds = null,
}) {
  const minCohortsReq =
    thresholds?.minCohorts ?? admissionAnomalyTrends?.minCohortsRequired ?? 4;
  const minAdmissionsReq =
    thresholds?.minAdmissions ?? admissionAnomalyTrends?.minAdmissionsRequired ?? 15;
  const zThresholdReq = thresholds?.zScoreThreshold ?? 2.5;
  const dateProvenance = admissionAnomalyTrends?.dateProvenance || null;
  const distEntries = [
    { key: "Critical", label: "Critical (90–100)", color: "bg-gradient-to-r from-rose-600 to-rose-500", dot: "bg-rose-500" },
    { key: "High", label: "High (70–89)", color: "bg-gradient-to-r from-orange-600 to-amber-500", dot: "bg-orange-500" },
    { key: "Medium", label: "Medium (40–69)", color: "bg-gradient-to-r from-amber-500 to-yellow-400", dot: "bg-amber-500" },
    { key: "Low", label: "Low (0–39)", color: "bg-gradient-to-r from-[#0F254A] to-[#2563EB]", dot: "bg-blue-600" },
  ];
  const rawTotalRisk = distEntries.reduce((acc, d) => acc + (riskDistribution[d.key] || 0), 0);
  const totalRisk = Math.max(1, rawTotalRisk);
  const hasAnyRisk = rawTotalRisk > 0;

  const trendSeries = admissionAnomalyTrends?.trendSeries || [];
  const maxAdmissions = Math.max(
    1,
    ...trendSeries.map((item) => Number(item.admissions || 0))
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Risk Distribution Chart */}
      <div className="v22-card rounded-3xl p-5 lg:col-span-5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F254A] to-[#1D4ED8] text-[#93C5FD] shadow-xs">
              <BarChart3 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-[#0B1D3A]">
                Active Alert Risk Distribution
              </h3>
              <p className="text-[11px] text-slate-500">
                Non-resolved alerts grouped by 0–100 risk score band
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#F3F6FB] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0F254A] tabular-nums">
            {rawTotalRisk} Total
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {distEntries.map((item) => {
            const count = riskDistribution[item.key] || 0;
            const widthPct = hasAnyRisk ? Math.round((count / totalRisk) * 100) : 0;
            return (
              <div key={item.key} className="group">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                    <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                    {item.label}
                  </span>
                  <span className="font-extrabold text-[#0F254A] tabular-nums">
                    {count}{" "}
                    <span className="text-[10px] font-semibold text-slate-400">
                      ({widthPct}%)
                    </span>
                  </span>
                </div>
                <div className="v22-capsule-well h-2.5 w-full overflow-hidden rounded-full">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${item.color}`}
                    style={{ width: `${Math.max(count > 0 ? 6 : 0, widthPct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Admission Anomaly Trends */}
      <div className="v22-card rounded-3xl p-5 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F254A] to-[#1D4ED8] text-[#93C5FD] shadow-xs">
              <TrendingUp className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-[#0B1D3A]">
                Admission Cohort Anomaly Trends
              </h3>
              <p className="text-[11px] text-slate-500">
                Leave-one-out cohort baseline comparison (Modified Z / Z-score ≥ {zThresholdReq} eligibility threshold)
              </p>
            </div>
          </div>
          {admissionAnomalyTrends?.insufficientData && (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
              Insufficient Historical Baseline
            </span>
          )}
        </div>

        {trendSeries.length === 0 ? (
          <div className="v22-capsule-well mt-4 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs font-medium text-slate-500">
            No admission cohorts found for statistical analysis yet.
          </div>
        ) : (
          <>
            <div className="relative mt-5 flex h-36 items-end gap-2 px-1">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-5 bottom-6 flex flex-col justify-between"
              >
                <span className="border-t border-dashed border-slate-200/80" />
                <span className="border-t border-dashed border-slate-200/80" />
                <span className="border-t border-dashed border-slate-200/80" />
              </div>
              {trendSeries.map((pt) => {
                const hPct = Math.round((pt.admissions / maxAdmissions) * 100);
                return (
                  <div
                    key={pt.monthKey}
                    className="group relative z-10 flex flex-1 flex-col items-center gap-1.5"
                  >
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums transition ${
                        pt.anomalous
                          ? "bg-rose-100 text-rose-800"
                          : "text-[#0F254A] group-hover:bg-[#E8F0FC]"
                      }`}
                    >
                      {pt.admissions}
                    </span>
                    <div className="v22-capsule-well flex h-24 w-full items-end rounded-xl p-1">
                      <div
                        className={`animate-bar-rise w-full rounded-lg transition-all duration-500 ${
                          pt.anomalous
                            ? "bg-gradient-to-t from-rose-600 to-amber-400 shadow-[0_0_12px_rgba(244,63,94,0.35)]"
                            : "bg-gradient-to-t from-[#0F254A] via-[#1D4ED8] to-[#93C5FD]"
                        }`}
                        style={{ height: `${Math.max(8, hPct)}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-500">
                      {pt.monthKey}
                    </span>
                  </div>
                );
              })}
            </div>
            {admissionAnomalyTrends?.insufficientData && (
              <p className="mt-3 text-[11px] text-slate-500">
                Note: At least {minCohortsReq} monthly cohorts and {minAdmissionsReq} admissions per
                institution are required before statistical spike checks become eligible. Meeting
                minimum volume checks eligibility only and does not prove misconduct.
              </p>
            )}
            {dateProvenance?.usesOnboardingFallback && (
              <p className="mt-1.5 text-[10.5px] font-medium text-amber-800">
                Date provenance: {dateProvenance.onboardingFallbackCount} record(s) use portal onboarding
                timestamp fallback because explicit admission dates are missing.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function SeatIntakeComparisonPanel({
  seatIntakeSummary = { rows: [], totals: {} },
  availableYears = [],
  academicYear,
  onAcademicYearChange,
  onOpenModal,
  isAdmin = false,
  onVerifySeatIntake,
}) {
  const rows = seatIntakeSummary?.rows || [];
  const totals = seatIntakeSummary?.totals || {};
  const maxVal = Math.max(
    1,
    ...rows.map((r) => Math.max(r.approvedSeats || 0, r.actualAdmissions || 0))
  );

  const columns = [
    ...(isAdmin
      ? [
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
        ]
      : []),
    {
      header: "Year · Program",
      key: "program",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            {row.course} — {row.branch}
          </p>
          <p className="text-[11px] text-slate-500">Year {row.academicYear}</p>
        </div>
      ),
    },
    {
      header: "Approved",
      key: "approvedSeats",
      render: (row) =>
        row.approvedSeats !== null ? (
          <span className="font-bold text-[#0F254A]">{row.approvedSeats}</span>
        ) : (
          <span className="text-xs font-medium text-slate-400">Not Configured</span>
        ),
    },
    {
      header: "Actual",
      key: "actualAdmissions",
      render: (row) => <span className="font-semibold">{row.actualAdmissions}</span>,
    },
    {
      header: "Available / Excess",
      key: "delta",
      render: (row) => {
        if (row.approvedSeats === null || row.approvedSeats === undefined) {
          return (
            <span className="text-[11px] font-medium text-slate-500">
              Cannot Assess (Intake Not Configured)
            </span>
          );
        }
        if (row.excessAdmissions > 0) {
          return (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
              +{row.excessAdmissions} Excess
            </span>
          );
        }
        return (
          <span className="text-xs font-semibold text-emerald-700">
            {row.availableSeats} Available
          </span>
        );
      },
    },
    {
      header: "Occupancy",
      key: "occupancyPct",
      render: (row) =>
        row.occupancyPct !== null && row.occupancyPct !== undefined ? (
          <span
            className={`font-bold ${
              row.occupancyPct > 100 ? "text-rose-700" : "text-slate-800"
            }`}
          >
            {row.occupancyPct}%
          </span>
        ) : (
          <span className="text-xs font-medium text-slate-400">N/A</span>
        ),
    },
    {
      header: "Source & Status",
      key: "verificationStatus",
      render: (row) => {
        const statusLabel = row.configStatus || row.verificationStatus || "Not Configured";
        const badgeCls =
          statusLabel === "Verified and Active" || statusLabel === "Verified"
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : statusLabel === "Conflicting or Overlapping Sanctions"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : statusLabel === "Expired" || statusLabel === "Future Effective Date"
                ? "border-purple-200 bg-purple-50 text-purple-800"
                : statusLabel === "Self-Declared / Unverified" || statusLabel === "Unverified"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-slate-200 bg-slate-100 text-slate-600";
        return (
          <div className="space-y-1">
            <span
              className={`inline-block rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${badgeCls}`}
            >
              {statusLabel}
            </span>
            <p className="text-[10px] text-slate-500">
              {row.source}
              {row.effectiveWindowStatus &&
              row.effectiveWindowStatus !== "Not Specified" &&
              row.effectiveWindowStatus !== "Not Configured"
                ? ` · Window: ${row.effectiveWindowStatus}`
                : ""}
            </p>
          </div>
        );
      },
    },
    ...(isAdmin
      ? [
          {
            header: "Action",
            key: "verifyBtn",
            render: (row) =>
              row.approvedSeats !== null && !String(row.id).startsWith("unconf-") ? (
                <button
                  type="button"
                  onClick={() => onVerifySeatIntake?.(row)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F254A] hover:bg-[#E4EEFC]"
                >
                  <ShieldCheck className="h-3 w-3 text-[#1D4ED8]" />
                  {row.verificationStatus === "Verified" ? "Mark Unverified" : "Verify"}
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">—</span>
              ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-3">
      <SectionBar
        icon={Building2}
        title="Approved vs Actual Seat Intake Comparison"
        subtitle={`Configured: ${totals.configuredPrograms || 0} · Unconfigured: ${totals.unconfiguredPrograms || 0} · Excess Admissions: ${totals.totalExcessAdmissions || 0}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={academicYear || ""}
              onChange={(e) => onAcademicYearChange(e.target.value)}
              className="rounded-full border border-blue-950/10 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F254A] outline-none"
            >
              <option value="">All Academic Years</option>
              {availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  Year {yr}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onOpenModal}
              className="inline-flex items-center gap-1 rounded-full bg-[#0F254A] px-3.5 py-1.5 text-xs font-bold text-[#93C5FD] transition hover:bg-[#1D4ED8] hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              {isAdmin ? "Configure Seat Intake" : "Declare Seat Intake"}
            </button>
          </div>
        }
      />

      {/* Course-wise Visual Bar Comparison */}
      {rows.length > 0 && (
        <div className="v22-card rounded-3xl p-5">
          <p className="mb-3 text-xs font-extrabold text-[#0B1D3A]">
            Course-Wise Intake Occupancy Chart
          </p>
          <div className="space-y-3">
            {rows.slice(0, 6).map((row) => {
              const hasApproved =
                row.approvedSeats !== null &&
                row.approvedSeats !== undefined &&
                row.approvedSeats > 0;
              return (
                <div key={row.id} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-800">
                      {row.course} ({row.branch}) · {row.academicYear}
                      {isAdmin ? ` · ${row.instituteCode || row.instituteName}` : ""}
                    </span>
                    <span className="font-bold text-[#0F254A]">
                      {hasApproved
                        ? `Actual ${row.actualAdmissions} / Approved ${row.approvedSeats} (${row.occupancyPct ?? Math.round((row.actualAdmissions / row.approvedSeats) * 100)}%)`
                        : `Actual: ${row.actualAdmissions} · Occupancy N/A (${row.configStatus || "Intake Not Configured"})`}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {hasApproved ? (
                      <>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-slate-400"
                            style={{
                              width: `${Math.max(4, Math.min(100, Math.round((row.approvedSeats / maxVal) * 100)))}%`,
                            }}
                          />
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              (row.excessAdmissions || 0) > 0 ? "bg-rose-600" : "bg-[#1D4ED8]"
                            }`}
                            style={{
                              width: `${Math.max(4, Math.min(100, Math.round((row.actualAdmissions / maxVal) * 100)))}%`,
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      <div className="flex h-3 w-full items-center rounded-full border border-dashed border-slate-300 bg-slate-50 px-2.5 text-[9.5px] font-semibold text-slate-500">
                        Capacity Unknown — Cannot assess excess without sanctioned seats ({row.actualAdmissions} enrolled)
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <DataTable
        variant="emerald"
        columns={columns}
        data={rows}
        emptyTitle="No seat intake records yet"
        emptyMessage="Configure sanctioned intake per course and year or link admissions to compare capacity."
      />
    </div>
  );
}

export function HistoricalRiskTrendsPanel({ riskTrends = [] }) {
  const maxAlerts = Math.max(
    1,
    ...riskTrends.map((t) => Number(t.activeAlertsCount || 0))
  );

  return (
    <div className="v22-card rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F254A] to-[#1D4ED8] text-[#93C5FD] shadow-xs">
            <TrendingUp className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-[#0B1D3A]">
              Historical Intelligence Risk &amp; Alert Trends
            </h3>
            <p className="text-[11px] text-slate-500">
              Chronological snapshots from completed platform/campus scans (not overwritten by single-student updates)
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[#F3F6FB] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0F254A] tabular-nums">
          {riskTrends.length} Scan Snapshot(s)
        </span>
      </div>

      {riskTrends.length === 0 ? (
        <div className="v22-capsule-well mt-4 rounded-2xl border border-dashed border-slate-300 p-5 text-center text-xs font-medium text-slate-500">
          Run a full platform or campus scan to begin recording chronological risk &amp; readiness trend snapshots.
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="flex h-36 items-end gap-2 px-1 lg:col-span-7">
            {riskTrends.map((snap) => {
              const alertsCount = Number(snap.activeAlertsCount || 0);
              const critHigh = Number(snap.criticalCount || 0) + Number(snap.highCount || 0);
              const hPct = alertsCount > 0 ? Math.max(12, Math.round((alertsCount / maxAlerts) * 100)) : 6;
              return (
                <div
                  key={snap.id || snap.scanId}
                  title={`Scan: ${new Date(snap.scannedAt).toLocaleString()} · Active: ${alertsCount} (Crit/High: ${critHigh}) · Avg Readiness: ${snap.avgInstitutionComplianceScore ?? "N/A"}/100`}
                  className="group flex flex-1 flex-col items-center gap-1"
                >
                  <span className="text-[10px] font-extrabold text-[#0F254A] tabular-nums">
                    {alertsCount}
                  </span>
                  <div className="v22-capsule-well flex h-24 w-full items-end rounded-xl p-1">
                    <div
                      className={`w-full rounded-lg transition-all duration-500 ${
                        critHigh > 0
                          ? "bg-gradient-to-t from-orange-600 to-amber-400"
                          : "bg-gradient-to-t from-[#0F254A] via-[#1D4ED8] to-[#93C5FD]"
                      }`}
                      style={{ height: `${hPct}%` }}
                    />
                  </div>
                  <span className="text-[9.5px] font-medium text-slate-500">
                    {String(snap.scannedAt || "").slice(5, 10)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="space-y-2 lg:col-span-5">
            {riskTrends.slice(-3).reverse().map((snap) => (
              <div
                key={`row-${snap.id || snap.scanId}`}
                className="v22-subcard flex items-center justify-between rounded-2xl px-3.5 py-2 text-[11px]"
              >
                <div>
                  <p className="font-bold text-[#0B1D3A]">
                    {new Date(snap.scannedAt).toLocaleDateString()} ·{" "}
                    <span className="font-mono text-[10px] text-slate-500">
                      {snap.ruleVersion || "2.0.0-rules"}
                    </span>
                  </p>
                  <p className="text-[10.5px] text-slate-500">
                    Scanned {snap.recordsScanned} · Crit/High{" "}
                    {(snap.criticalCount || 0) + (snap.highCount || 0)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-extrabold text-[#0F254A]">
                    {snap.avgInstitutionComplianceScore !== null &&
                    snap.avgInstitutionComplianceScore !== undefined
                      ? `${snap.avgInstitutionComplianceScore}/100`
                      : "—"}
                  </p>
                  <p className="text-[10px] text-slate-400">Readiness Avg</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
