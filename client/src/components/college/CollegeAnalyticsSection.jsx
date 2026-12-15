import { Download, FileSpreadsheet, TrendingUp, BarChart3 } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { maskApaarId } from "../../utils/apaar";

const MONTHLY_SCAN_TREND = [
  { month: "Aug", scans: 12 },
  { month: "Sep", scans: 19 },
  { month: "Oct", scans: 27 },
  { month: "Nov", scans: 38 },
  { month: "Dec", scans: 49 },
];

/**
 * College Reports & Analytics: APAAR verification completion meter, course breakdown,
 * monthly scan trend capsule chart, and CSV/PDF export with masked APAAR IDs.
 */
export default function CollegeAnalyticsSection({
  institute,
  students = [],
  stats = {},
  onExported,
}) {
  const { user } = useAuth();
  const totalStudents = Math.max(1, stats.totalStudents || students.length);
  const completionPct = Math.round(
    ((stats.verifiedStudents || 0) / totalStudents) * 100
  );
  const totalScans = Number(stats.qrScans ?? stats.verificationsDone ?? 0);
  const scanTrend =
    totalScans === 0
      ? [
          { month: "Aug", scans: 0 },
          { month: "Sep", scans: 0 },
          { month: "Oct", scans: 0 },
          { month: "Nov", scans: 0 },
          { month: "Dec", scans: 0 },
        ]
      : [
          ...MONTHLY_SCAN_TREND.slice(0, 4),
          { month: "Dec", scans: totalScans },
        ];
  const totalTicks = 20;
  const filledTicks = Math.round((completionPct / 100) * totalTicks);
  const maxTrend = Math.max(1, ...scanTrend.map((m) => m.scans));

  const courseCounts = {};
  for (const s of students) {
    const key = `${s.course} · ${s.branch}`;
    courseCounts[key] = (courseCounts[key] || 0) + 1;
  }

  const handleExportCsv = async () => {
    const headers = [
      "StudentName",
      "MaskedAPAAR",
      "Course",
      "Branch",
      "Semesters",
      "VerificationStatus",
    ];
    const rows = students.map((s) => [
      `"${s.name}"`,
      maskApaarId(s.apaarId),
      `"${s.course}"`,
      `"${s.branch}"`,
      s.records?.length || 0,
      s.apaarVerification?.status || "Pending",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(institute?.code || "college").toLowerCase()}-apaar-report.csv`;
    a.click();
    URL.revokeObjectURL(url);

    await apaarApi.logAdminExport("CSV", `${institute?.name || "College"} Summary`, user);
    toast.success("Campus summary CSV exported (masked APAAR IDs enforced)");
    onExported?.();
  };

  const handleExportPdf = async () => {
    await apaarApi.logAdminExport("PDF Print", `${institute?.name || "College"} Report`, user);
    toast.success("Preparing printable campus report");
    window.print();
    onExported?.();
  };

  const barGradients = [
    "from-[#6fd4a6] to-[#cbeee0]",
    "from-[#f29f74] to-[#fbe1d2]",
    "from-[#1b5e4a] to-[#74d3a7]",
  ];

  return (
    <div className="space-y-4">
      <div className="animate-bento-in v22-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5">
        <div>
          <h2 className="text-base font-extrabold text-[#0B1D3A] sm:text-lg">
            Campus Reports &amp; APAAR Analytics
          </h2>
          <p className="text-xs font-medium text-slate-600">
            Course-wise completion, verification trends, and privacy-safe roster exports.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F254A] px-4.5 py-2 text-xs font-extrabold text-[#93C5FD] shadow-sm hover:bg-[#1E40AF]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#0F254A]/15 bg-[#e6f3ec] px-4 py-2 text-xs font-bold text-[#0F254A] hover:bg-[#d5ecde]"
          >
            <Download className="h-3.5 w-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="animate-bento-in stagger-1 v22-card rounded-3xl p-5 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
              <BarChart3 className="h-4 w-4" />
            </span>
            <h3 className="text-base font-extrabold text-[#0B1D3A]">
              Campus APAAR Completion
            </h3>
          </div>
          <p className="mt-3 text-4xl font-black text-[#0B1D3A]">{completionPct}%</p>
          <p className="mt-1 text-xs font-medium text-slate-600">
            {stats.verifiedStudents || 0} of {stats.totalStudents || 0} students verified (Demo / Simulated)
          </p>

          <div className="mt-4 flex items-center gap-0.5 sm:gap-1">
            {Array.from({ length: totalTicks }).map((_, idx) => (
              <span
                key={idx}
                className={`h-5 flex-1 rounded-full ${
                  idx < filledTicks ? "bg-[#1D4ED8]" : "bg-[#d4e5dc]"
                }`}
              />
            ))}
          </div>

          <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Enrolled Course Cohorts
            </p>
            {Object.keys(courseCounts).length === 0 ? (
              <p className="rounded-xl bg-[#F7FAFE] px-3 py-3 text-center text-xs text-slate-500">
                No enrolled course cohorts yet.
              </p>
            ) : (
              Object.entries(courseCounts).map(([label, count]) => (
                <div
                  key={label}
                  className="v22-subcard flex justify-between rounded-xl px-3 py-2 text-xs"
                >
                  <span className="truncate font-semibold text-slate-800">{label}</span>
                  <span className="font-extrabold text-[#0F254A]">{count}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="animate-bento-in stagger-2 v22-card rounded-3xl p-5 lg:col-span-7">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E2ECFB] text-[#0F254A]">
              <TrendingUp className="h-4 w-4" />
            </span>
            <h3 className="text-base font-extrabold text-[#0B1D3A]">
              Monthly Campus QR Verifications (Demo)
            </h3>
          </div>
          <div className="mt-6 flex h-44 items-end justify-around gap-3">
            {scanTrend.map((m, idx) => {
              const pct =
                m.scans === 0
                  ? 8
                  : Math.max(15, Math.round((m.scans / maxTrend) * 100));
              return (
                <div key={m.month} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-xs font-extrabold text-[#0B1D3A]">
                    {m.scans}
                  </span>
                  <div className="flex h-32 w-full max-w-[46px] items-end rounded-2xl bg-[#e3efe8] p-1 shadow-inner">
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
      </div>
    </div>
  );
}
