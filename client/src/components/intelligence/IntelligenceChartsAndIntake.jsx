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
}) {
  const distEntries = [
    { key: "Critical", label: "Critical (90–100)", color: "bg-rose-600" },
    { key: "High", label: "High (70–89)", color: "bg-orange-500" },
    { key: "Medium", label: "Medium (40–69)", color: "bg-amber-500" },
    { key: "Low", label: "Low (0–39)", color: "bg-blue-600" },
  ];
  const totalRisk = Math.max(
    1,
    distEntries.reduce((acc, d) => acc + (riskDistribution[d.key] || 0), 0)
  );
  const hasAnyRisk = distEntries.some((d) => (riskDistribution[d.key] || 0) > 0);

  const trendSeries = admissionAnomalyTrends?.trendSeries || [];
  const maxAdmissions = Math.max(
    1,
    ...trendSeries.map((item) => Number(item.admissions || 0))
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Risk Distribution Chart */}
      <div className="v22-card rounded-3xl p-5 lg:col-span-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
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

        <div className="mt-4 space-y-3">
          {distEntries.map((item) => {
            const count = riskDistribution[item.key] || 0;
            const widthPct = hasAnyRisk ? Math.round((count / totalRisk) * 100) : 0;
            return (
              <div key={item.key}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">{item.label}</span>
                  <span className="font-bold text-[#0F254A]">{count}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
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
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
              <TrendingUp className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-[#0B1D3A]">
                Admission Cohort Anomaly Trends
              </h3>
              <p className="text-[11px] text-slate-500">
                Statistical cohort baseline comparison (Z-score ≥ 2.5 flags spikes)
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
          <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white/60 p-6 text-center text-xs text-slate-500">
            No admission cohorts found for statistical analysis yet.
          </div>
        ) : (
          <>
            <div className="mt-5 flex h-36 items-end gap-2 px-1">
              {trendSeries.map((pt) => {
                const hPct = Math.round((pt.admissions / maxAdmissions) * 100);
                return (
                  <div
                    key={pt.monthKey}
                    className="flex flex-1 flex-col items-center gap-1.5"
                  >
                    <span className="text-[10px] font-bold text-[#0F254A]">
                      {pt.admissions}
                    </span>
                    <div className="flex h-24 w-full items-end rounded-xl bg-slate-100/80 p-1">
                      <div
                        className={`w-full rounded-lg transition-all duration-500 ${
                          pt.anomalous
                            ? "bg-gradient-to-t from-rose-600 to-amber-400"
                            : "bg-gradient-to-t from-[#0F254A] to-[#60A5FA]"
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
                Note: At least 3 monthly cohorts and 10 admissions are required per
                institution before statistical spike alerts can be triggered reliably.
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
        if (row.approvedSeats === null) {
          return <span className="text-xs text-slate-400">—</span>;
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
        row.occupancyPct !== null ? (
          <span
            className={`font-bold ${
              row.occupancyPct > 100 ? "text-rose-700" : "text-slate-800"
            }`}
          >
            {row.occupancyPct}%
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      header: "Source & Status",
      key: "verificationStatus",
      render: (row) => (
        <div className="space-y-1">
          <span
            className={`inline-block rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${
              row.verificationStatus === "Verified"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : row.verificationStatus === "Unverified"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-slate-200 bg-slate-100 text-slate-600"
            }`}
          >
            {row.verificationStatus}
          </span>
          <p className="text-[10px] text-slate-500">{row.source}</p>
        </div>
      ),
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
            {rows.slice(0, 6).map((row) => (
              <div key={row.id} className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-slate-800">
                    {row.course} ({row.branch}) · {row.academicYear}
                    {isAdmin ? ` · ${row.instituteCode || row.instituteName}` : ""}
                  </span>
                  <span className="font-bold text-[#0F254A]">
                    Actual {row.actualAdmissions} /{" "}
                    {row.approvedSeats !== null ? row.approvedSeats : "Not Configured"}
                  </span>
                </div>
                <div className="space-y-1">
                  {row.approvedSeats !== null && (
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-slate-400"
                        style={{
                          width: `${Math.max(4, Math.round((row.approvedSeats / maxVal) * 100))}%`,
                        }}
                      />
                    </div>
                  )}
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        (row.excessAdmissions || 0) > 0 ? "bg-rose-600" : "bg-[#1D4ED8]"
                      }`}
                      style={{
                        width: `${Math.max(4, Math.round((row.actualAdmissions / maxVal) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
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
