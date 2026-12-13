import { useMemo, useState } from "react";
import { FileText, Check, AlertTriangle, GraduationCap } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDate } from "../../utils/apaar";

const docStatusBadge = {
  Verified: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  "Pending Review": "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  "Correction Needed": "bg-red-50 text-red-700 ring-1 ring-red-200",
};

/**
 * Academic Records Monitoring: institution submissions by course/branch/semester,
 * missing record indicators, and authorized document review workflow (V22 emerald theme).
 */
export default function AdminAcademicsSection({
  students = [],
  documents = [],
  onUpdated,
}) {
  const { user } = useAuth();
  const [courseFilter, setCourseFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [busyDocKey, setBusyDocKey] = useState(null);

  const courses = useMemo(
    () => [...new Set(students.map((s) => s.course).filter(Boolean))],
    [students]
  );
  const branches = useMemo(
    () => [...new Set(students.map((s) => s.branch).filter(Boolean))],
    [students]
  );

  const filteredStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          (courseFilter === "all" || s.course === courseFilter) &&
          (branchFilter === "all" || s.branch === branchFilter)
      ),
    [students, courseFilter, branchFilter]
  );

  const filteredDocs = useMemo(
    () =>
      documents.filter(
        (d) =>
          (courseFilter === "all" || d.course === courseFilter) &&
          (branchFilter === "all" || d.branch === branchFilter)
      ),
    [documents, courseFilter, branchFilter]
  );

  const handleReviewDoc = async (doc, status) => {
    const key = `${doc.studentId}-${doc.id}`;
    setBusyDocKey(key);
    try {
      await apaarApi.adminReviewDocument(
        doc.studentId,
        doc.id,
        status,
        status === "Correction Needed"
          ? "Scan is incomplete or unreadable; please upload a clearer PDF/JPG/PNG."
          : "Document verified by authorized reviewer.",
        user
      );
      toast.success(`${doc.title} marked ${status}`);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not update document status");
    } finally {
      setBusyDocKey(null);
    }
  };

  const recordColumns = [
    {
      header: "Student & Institution",
      key: "student",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">{row.instituteName}</p>
        </div>
      ),
    },
    {
      header: "Course & Branch",
      key: "course",
      render: (row) => (
        <span className="text-xs text-slate-700">
          {row.course} · {row.branch}
        </span>
      ),
    },
    {
      header: "Semesters & Credits",
      key: "semesters",
      render: (row) => {
        const count = row.records?.length || 0;
        const credits = (row.records || []).reduce(
          (sum, r) => sum + Number(r.credits || 0),
          0
        );
        return (
          <span className="text-xs font-semibold text-[#112e25]">
            {count} sem(s) · {credits} credits
          </span>
        );
      },
    },
    {
      header: "Submission Indicator",
      key: "indicator",
      render: (row) => {
        const hasRecords = (row.records?.length || 0) > 0;
        const hasDocs = (row.documents?.length || 0) > 0;
        if (!hasRecords) {
          return (
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
              Missing Records
            </span>
          );
        }
        if (!hasDocs) {
          return (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
              Docs Missing
            </span>
          );
        }
        return (
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            Complete
          </span>
        );
      },
    },
  ];

  const docColumns = [
    {
      header: "Document",
      key: "title",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.title}</p>
          <p className="text-xs text-slate-500">
            {row.type} · {row.fileName} · {formatDate(row.uploadedAt)}
          </p>
        </div>
      ),
    },
    {
      header: "Student & College",
      key: "studentName",
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-800">{row.studentName}</p>
          <p className="text-slate-500">{row.instituteName}</p>
        </div>
      ),
    },
    {
      header: "Review Status",
      key: "status",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            docStatusBadge[row.status] || docStatusBadge["Pending Review"]
          }`}
        >
          {row.status}
        </span>
      ),
    },
    {
      header: "Reviewer Action",
      key: "actions",
      render: (row) => {
        const key = `${row.studentId}-${row.id}`;
        return (
          <div className="flex flex-wrap gap-1.5">
            {row.status !== "Verified" && (
              <button
                type="button"
                disabled={busyDocKey === key}
                onClick={() => handleReviewDoc(row, "Verified")}
                className="inline-flex items-center gap-1 rounded-full bg-[#13352b] px-2.5 py-1 text-xs font-semibold text-[#9ce5c4] hover:bg-[#1a473a] disabled:opacity-50"
              >
                <Check className="h-3 w-3" />
                Verify
              </button>
            )}
            {row.status !== "Correction Needed" && (
              <button
                type="button"
                disabled={busyDocKey === key}
                onClick={() => handleReviewDoc(row, "Correction Needed")}
                className="inline-flex items-center gap-1 rounded-full border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                <AlertTriangle className="h-3 w-3" />
                Correction
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="animate-bento-in v22-card flex flex-wrap items-center gap-3 rounded-3xl p-4">
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="rounded-full border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2 text-xs font-semibold text-[#112e25] focus:border-[#195e4a] focus:outline-none"
        >
          <option value="all">All Courses</option>
          {courses.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className="rounded-full border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2 text-xs font-semibold text-[#112e25] focus:border-[#195e4a] focus:outline-none"
        >
          <option value="all">All Branches</option>
          {branches.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      {/* Semester Submissions */}
      <div className="animate-bento-in stagger-1">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
            <GraduationCap className="h-4 w-4" />
          </span>
          <h3 className="text-base font-extrabold text-[#0d261f]">
            Academic Record Submissions ({filteredStudents.length})
          </h3>
        </div>
        <DataTable variant="emerald" columns={recordColumns} data={filteredStudents} />
      </div>

      {/* Uploaded Document Review Queue */}
      <div className="animate-bento-in stagger-2">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
            <FileText className="h-4 w-4" />
          </span>
          <h3 className="text-base font-extrabold text-[#0d261f]">
            Document Review &amp; Quality Indicators ({filteredDocs.length})
          </h3>
        </div>
        <DataTable
          variant="emerald"
          columns={docColumns}
          data={filteredDocs}
          emptyTitle="No documents uploaded for selected filter"
        />
      </div>
    </div>
  );
}
