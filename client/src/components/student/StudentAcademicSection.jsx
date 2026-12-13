import { GraduationCap, Award, BookOpen, CheckCircle2, FileBadge } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";

/**
 * Academic Records view styled in Dashboard V22 mint & forest-emerald bento cards.
 */
export default function StudentAcademicSection({ student }) {
  const records = student.records || [];
  const totalCredits = records.reduce((s, r) => s + Number(r.credits || 0), 0);
  const avgSgpa =
    records.length > 0
      ? (
          records.reduce((s, r) => s + Number(r.sgpa || 0), 0) / records.length
        ).toFixed(2)
      : "—";

  const schooling = student.schooling || {};
  const backlogs = student.backlogs || [];
  const certificates = student.certificates || [];

  const handleDownloadStatement = (title, contentLines) => {
    const blob = new Blob([contentLines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${title} summary`);
  };

  const recordColumns = [
    {
      header: "Semester",
      key: "semester",
      render: (row) => <span className="font-semibold text-slate-900">{row.semester}</span>,
    },
    {
      header: "Marks",
      key: "marks",
      render: (row) => <span className="text-slate-700">{row.marks}%</span>,
    },
    {
      header: "SGPA",
      key: "sgpa",
      render: (row) => <span className="font-bold text-[#13352b]">{row.sgpa}</span>,
    },
    { header: "Credits", key: "credits", accessor: "credits" },
    {
      header: "Result",
      key: "result",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            row.result === "Pass"
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
              : "bg-red-50 text-red-700 ring-1 ring-red-200"
          }`}
        >
          {row.result}
        </span>
      ),
    },
  ];

  const kpiCards = [
    {
      label: "CGPA / Avg SGPA",
      value: avgSgpa,
      sub: `${records.length} semester(s) published`,
      icon: Award,
      iconBg: "bg-[#13352b] text-[#9ce5c4]",
    },
    {
      label: "Credits Earned",
      value: totalCredits,
      sub: `${student.course} · ${student.branch}`,
      icon: GraduationCap,
      iconBg: "bg-[#e7f4ed] text-[#13352b]",
    },
    {
      label: "Active Backlogs",
      value: backlogs.length,
      sub: backlogs.length === 0 ? "Clear academic standing" : "Pending clearance",
      icon: BookOpen,
      iconBg: "bg-[#fbe9d6] text-[#8a4f16]",
    },
  ];

  return (
    <div className="space-y-4">
      {/* V22 KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {kpiCards.map((card, idx) => {
          const Icon = card.icon;
          const staggers = ["stagger-1", "stagger-2", "stagger-3"];
          return (
            <div
              key={card.label}
              className={`animate-bento-in ${staggers[idx % staggers.length]} rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:bg-white/75 hover:shadow-md`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {card.label}
                  </p>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight text-[#112e25]">
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
                </div>
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${card.iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Class 10 & Class 12 Bento Cards */}
      <div className="animate-bento-in stagger-2 grid grid-cols-1 gap-4 md:grid-cols-2">
        {[
          { label: "Class 10 Details", data: schooling.class10 },
          { label: "Class 12 Details", data: schooling.class12 },
        ].map(({ label, data }) => (
          <div
            key={label}
            className="rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:bg-white/75 hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#112e25]">{label}</h3>
              <span className="rounded-full bg-[#e7f3ec] px-3 py-0.5 text-xs font-bold text-[#13352b]">
                {data?.year || "—"}
              </span>
            </div>
            <dl className="mt-3.5 space-y-2 rounded-2xl border border-white/60 bg-white/45 p-4 text-xs backdrop-blur-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Board</dt>
                <dd className="font-semibold text-slate-900">{data?.board || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">School</dt>
                <dd className="text-right font-semibold text-slate-900">
                  {data?.school || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Percentage / Score</dt>
                <dd className="font-bold text-emerald-700">{data?.score || "—"}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Certificate Ref</dt>
                <dd className="font-mono text-slate-700">
                  {data?.certificateNo || "—"}
                </dd>
              </div>
            </dl>
          </div>
        ))}
      </div>

      {/* Semester-wise Marksheets */}
      <div className="animate-bento-in stagger-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#112e25]">
            Semester-wise Marksheets &amp; Grades
          </h3>
          {records.length > 0 && (
            <button
              type="button"
              onClick={() =>
                handleDownloadStatement(`${student.name}-transcript-summary`, [
                  "VidyaSatya APAAR Academic Statement (Demo / Simulated)",
                  `Student: ${student.name} | Course: ${student.course} (${student.branch})`,
                  `Enrollment: ${student.enrollmentNo || "—"} | Average SGPA: ${avgSgpa}`,
                  "",
                  ...records.map(
                    (r) =>
                      `${r.semester}: Marks ${r.marks}% | SGPA ${r.sgpa} | Credits ${r.credits} | ${r.result}`
                  ),
                ])
              }
              className="rounded-full bg-[#13352b] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1a473a]"
            >
              Download Transcript Summary
            </button>
          )}
        </div>
        <DataTable
          variant="emerald"
          columns={recordColumns}
          data={records}
          emptyTitle="No semester marksheets published"
          emptyMessage="Semester results added by your institute will appear here."
        />
      </div>

      {/* Backlog Details */}
      <div className="animate-bento-in stagger-3 rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md">
        <h3 className="text-base font-bold text-[#112e25]">Backlog Details</h3>
        {backlogs.length === 0 ? (
          <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-[#c7e2d3] bg-[#e7f4ed] px-4 py-3 text-xs font-medium text-[#112e25]">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <span>No active or pending academic backlogs across completed semesters.</span>
          </div>
        ) : (
          <ul className="mt-3 space-y-2 text-xs text-slate-700">
            {backlogs.map((b, idx) => (
              <li key={idx} className="rounded-2xl bg-amber-50 px-3 py-2">
                {b.subject} ({b.semester}) — {b.status}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Course Completion & Academic Certificates */}
      <div className="animate-bento-in stagger-4 rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md">
        <div className="mb-3 flex items-center gap-2">
          <FileBadge className="h-5 w-5 text-[#13352b]" />
          <h3 className="text-base font-bold text-[#112e25]">
            Course Completion &amp; Academic Certificates
          </h3>
        </div>
        {certificates.length === 0 ? (
          <p className="text-xs text-slate-500">
            Course completion certificates will appear here once issued.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-white/65 bg-white/45 p-4 backdrop-blur-xs transition hover:bg-[#e7f4ed]/70"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{cert.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{cert.issuer}</p>
                  <p className="mt-2 font-mono text-[11px] text-slate-600">
                    Code: {cert.code} · Issued {cert.issuedAt}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadStatement(cert.title, [
                      "VidyaSatya Demo Academic Certificate",
                      `Title: ${cert.title}`,
                      `Recipient: ${student.name}`,
                      `Issuer: ${cert.issuer}`,
                      `Code: ${cert.code} | Issued: ${cert.issuedAt}`,
                    ])
                  }
                  className="w-full rounded-full bg-[#13352b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a473a] sm:w-auto sm:self-start"
                >
                  Download Demo Certificate
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
