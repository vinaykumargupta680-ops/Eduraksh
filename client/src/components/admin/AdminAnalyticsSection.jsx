import { Download, FileSpreadsheet, BarChart3, TrendingUp, Building2 } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import SectionBar from "../common/SectionBar";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";

const MONTHLY_TREND = [
  { month: "Aug", verifications: 18 },
  { month: "Sep", verifications: 29 },
  { month: "Oct", verifications: 44 },
  { month: "Nov", verifications: 63 },
  { month: "Dec", verifications: 84 },
];

/**
 * Analytics & Reports: institution registration chart, completion %,
 * monthly capsule trends, course/branch stats, comparison table, and CSV/PDF export (V22 emerald theme).
 */
export default function AdminAnalyticsSection({
  institutes = [],
  students = [],
  stats = {},
  onExported,
}) {
  const { user } = useAuth();

  const totalStudents = Math.max(1, stats.totalStudents || students.length);
  const completionPct = Math.round(
    ((stats.verifiedStudents || 0) / totalStudents) * 100
  );
  const maxInstStudents = Math.max(1, ...institutes.map((i) => i.studentsCount || 0));
  const maxTrend = Math.max(1, ...MONTHLY_TREND.map((m) => m.verifications));

  const totalTicks = 20;
  const filledTicks = Math.round((completionPct / 100) * totalTicks);

  const courseCounts = {};
  for (const s of students) {
    const key = `${s.course} · ${s.branch}`;
    courseCounts[key] = (courseCounts[key] || 0) + 1;
  }
  const courseEntries = Object.entries(courseCounts);

  const handleExportCsv = async () => {
    const headers = [
      "Institution",
      "Code",
      "State",
      "Status",
      "Students",
      "VerifiedStudents",
      "Documents",
      "Scans",
    ];
    const rows = institutes.map((i) => [
      `"${i.name}"`,
      i.code,
      `"${i.state}"`,
      i.status,
      i.studentsCount,
      i.verifiedStudentsCount || 0,
      i.docsCount || 0,
      i.verificationsCount || 0,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vidyasatya-admin-summary-report.csv";
    a.click();
    URL.revokeObjectURL(url);

    await apaarApi.logAdminExport("CSV", "Institution Comparison Summary", user);
    toast.success("Exported CSV summary (logged to Audit Trail)");
    onExported?.();
  };

  const handleExportPdf = async () => {
    await apaarApi.logAdminExport("PDF Print", "Platform Analytics Report", user);
    toast.success("Preparing printable PDF summary (logged to Audit Trail)");
    window.print();
    onExported?.();
  };

  const comparisonColumns = [
    {
      header: "Institution",
      key: "name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">
            {row.code} · {row.state}
          </p>
        </div>
      ),
    },
    { header: "Students", key: "studentsCount", accessor: "studentsCount" },
    {
      header: "Verified %",
      key: "verifiedPct",
      render: (row) => {
        const pct =
          row.studentsCount > 0
            ? Math.round(((row.verifiedStudentsCount || 0) / row.studentsCount) * 100)
            : 0;
        return <span className="font-bold text-[#13352b]">{pct}%</span>;
      },
    },
    {
      header: "Docs Uploaded",
      key: "docsCount",
      render: (row) => <span>{row.docsCount || 0}</span>,
    },
    {
      header: "QR Verifications",
      key: "verificationsCount",
      render: (row) => <span>{row.verificationsCount || 0}</span>,
    },
  ];

  const barGradients = [
    "from-[#6fd4a6] to-[#cbeee0]",
    "from-[#f29f74] to-[#fbe1d2]",
    "from-[#1b5e4a] to-[#74d3a7]",
  ];

  return (
    <div className="space-y-4">
      {/* Export Toolbar */}
      <div className="animate-bento-in v22-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5">
        <div>
          <h2 className="text-base font-extrabold text-[#0d261f] sm:text-lg">
            Analytics &amp; Permitted Summary Reports
          </h2>
          <p className="text-xs font-medium text-slate-600">
            Aggregate demo statistics without exposing raw sensitive identifiers.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#13352b] px-4.5 py-2 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1b4a3c]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-950/10 bg-[#f3f8f5] px-4 py-2 text-xs font-semibold text-[#112e25] hover:bg-[#e7f4ed]"
          >
            <Download className="h-3.5 w-3.5" />
            Export PDF / Print
          </button>
        </div>
      </div>

      {/* Completion % + Monthly Verification Trend */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="animate-bento-in stagger-1 v22-card rounded-3xl p-5 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
              <BarChart3 className="h-4 w-4" />
            </span>
            <h3 className="text-base font-extrabold text-[#0d261f]">
              APAAR Verification Completion
            </h3>
          </div>
          <p className="mt-3 text-4xl font-black tracking-tight text-[#0d261f]">{completionPct}%</p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.verifiedStudents || 0} of {stats.totalStudents || 0} students verified (Demo / Simulated)
          </p>

          {/* Segmented Pill Meter */}
          <div className="mt-4 flex items-center gap-0.5 sm:gap-1">
            {Array.from({ length: totalTicks }).map((_, idx) => (
              <span
                key={idx}
                className={`h-5 flex-1 rounded-full transition-colors duration-300 ${
                  idx < filledTicks ? "bg-[#195e4a]" : "bg-[#dce9e2]"
                }`}
              />
            ))}
          </div>

          {/* Course & Branch Breakdown */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              Course &amp; Branch Distribution
            </p>
            <div className="space-y-2">
              {courseEntries.map(([label, count]) => (
                <div key={label} className="flex justify-between rounded-xl bg-[#f7fbf9] px-3 py-1.5 text-xs">
                  <span className="truncate font-medium text-slate-700">{label}</span>
                  <span className="font-bold text-[#13352b]">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Monthly Trends + Institution Chart */}
        <div className="animate-bento-in stagger-2 space-y-4 lg:col-span-7">
          <div className="v22-card rounded-3xl p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#e1f2e9] text-[#13352b]">
                <TrendingUp className="h-4 w-4" />
              </span>
              <h3 className="text-base font-extrabold text-[#0d261f]">
                Monthly Verification Trends (Demo)
              </h3>
            </div>
            <div className="mt-4 flex h-32 items-end justify-around gap-3">
              {MONTHLY_TREND.map((m, idx) => {
                const pct = Math.max(15, Math.round((m.verifications / maxTrend) * 100));
                return (
                  <div key={m.month} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-xs font-extrabold text-[#0d261f]">
                      {m.verifications}
                    </span>
                    <div className="flex h-20 w-full max-w-[42px] items-end rounded-2xl bg-[#e3efe8] p-1 shadow-inner">
                      <div
                        className={`animate-bar-rise w-full rounded-xl bg-gradient-to-b ${
                          barGradients[idx % barGradients.length]
                        } shadow-xs`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-slate-600">{m.month}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="v22-card rounded-3xl p-5">
            <h3 className="text-base font-extrabold text-[#0d261f]">
              Institution-wise Student Registrations
            </h3>
            <div className="mt-3 space-y-2.5">
              {institutes.map((inst) => {
                const pct = Math.max(8, Math.round((inst.studentsCount / maxInstStudents) * 100));
                return (
                  <div key={inst.id}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-semibold text-slate-800">{inst.name}</span>
                      <span className="font-bold text-[#13352b]">{inst.studentsCount}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#e6efe9]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#13352b] to-[#5ec499]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Institution Comparison Table */}
      <div className="animate-bento-in stagger-3">
        <SectionBar
          icon={Building2}
          title="Institution Comparison Metrics"
          badge={`${institutes.length} Campuses`}
        />
        <DataTable variant="emerald" columns={comparisonColumns} data={institutes} />
      </div>
    </div>
  );
}
