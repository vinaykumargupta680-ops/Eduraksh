import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  UserPlus,
  Upload,
  Eye,
  QrCode,
  CheckCircle2,
  Clock,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import StudentForm from "../StudentForm";
import BulkUploadModal from "../BulkUploadModal";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { maskApaarId } from "../../utils/apaar";

/**
 * College Student Management: search & course filters, single student enrollment,
 * CSV bulk upload, masked APAAR roster, instant QR issuance, and Student Detail drill-down.
 */
export default function CollegeStudentsSection({ data, onUpdated }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [issuingId, setIssuingId] = useState(null);

  const institute = data?.institute;
  const students = useMemo(() => data?.students || [], [data?.students]);
  const isApproved = institute?.status === "approved";

  const courses = useMemo(
    () => [...new Set(students.map((s) => s.course).filter(Boolean))],
    [students]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const mCourse = courseFilter === "all" || s.course === courseFilter;
      const mQ =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.apaarId.toLowerCase().includes(q) ||
        maskApaarId(s.apaarId).toLowerCase().includes(q) ||
        (s.enrollmentNo || "").toLowerCase().includes(q) ||
        s.branch.toLowerCase().includes(q);
      return mCourse && mQ;
    });
  }, [students, search, courseFilter]);

  const handleIssueQr = async (student) => {
    setIssuingId(student.id);
    try {
      const res = await apaarApi.generateVerificationQr(student.id, user);
      toast.success(`Verification token issued: ${res.token}`);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not generate QR token");
    } finally {
      setIssuingId(null);
    }
  };

  const columns = [
    {
      header: "Student",
      key: "name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="font-mono text-[11px] text-slate-500">
            {row.enrollmentNo || `Batch ${row.admissionYear}`}
          </p>
        </div>
      ),
    },
    {
      header: "APAAR ID (Masked)",
      key: "apaarId",
      render: (row) => (
        <span className="rounded-full bg-[#e1f2e9] px-2.5 py-1 font-mono text-xs font-semibold text-[#13352b]">
          {maskApaarId(row.apaarId)}
        </span>
      ),
    },
    {
      header: "Course & Branch",
      key: "course",
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-800">{row.course}</p>
          <p className="text-slate-500">{row.branch}</p>
        </div>
      ),
    },
    {
      header: "Consent & Verify",
      key: "status",
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              row.consentGiven
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
            }`}
          >
            {row.consentGiven ? "Consent ON" : "Consent OFF"}
          </span>
          <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            {row.apaarVerification?.status || "Pending"}
          </span>
        </div>
      ),
    },
    {
      header: "Actions",
      key: "actions",
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigate(`/students/${row.id}`)}
            className="inline-flex items-center gap-1 rounded-full bg-[#e1f2e9] px-3 py-1.5 text-xs font-bold text-[#13352b] hover:bg-[#d0eadb]"
          >
            <Eye className="h-3.5 w-3.5" />
            Manage
          </button>
          <button
            type="button"
            disabled={issuingId === row.id}
            onClick={() => handleIssueQr(row)}
            className="inline-flex items-center gap-1 rounded-full bg-[#13352b] px-3 py-1.5 text-xs font-bold text-[#9ce5c4] hover:bg-[#1a473a] disabled:opacity-50"
          >
            <QrCode className="h-3.5 w-3.5" />
            {issuingId === row.id ? "Issuing..." : "Issue QR"}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {institute && (
        <div
          className={`animate-bento-in flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium shadow-2xs ${
            isApproved
              ? "border-[#add7bf] bg-[#e3f3ea]/90 text-[#0d261f]"
              : institute.status === "pending"
                ? "border-amber-200 bg-amber-50/90 text-amber-900"
                : "border-rose-200 bg-rose-50/90 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-2">
            {isApproved ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            ) : institute.status === "pending" ? (
              <Clock className="h-4 w-4 text-amber-600" />
            ) : (
              <XCircle className="h-4 w-4 text-rose-600" />
            )}
            <span>
              <strong>Institution Status:</strong>{" "}
              <span className="font-extrabold uppercase">{institute.status}</span>
              {!isApproved &&
                " — Sign in as Platform Admin to activate this campus before enrolling new students."}
            </span>
          </div>
          <span className="font-mono font-bold">Code: {institute.code}</span>
        </div>
      )}

      {/* Search & Action Toolbar */}
      <div className="animate-bento-in stagger-1 v22-card flex flex-col justify-between gap-3 rounded-3xl p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, APAAR, branch..."
              className="w-full rounded-full border border-emerald-950/10 bg-[#f7fbf9] py-2 pr-3.5 pl-10 text-xs text-slate-900 focus:border-[#195e4a] focus:bg-white focus:outline-none"
            />
          </div>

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
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowBulkModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#13352b]/15 bg-[#e6f3ec] px-4 py-2 text-xs font-bold text-[#13352b] transition hover:bg-[#d4eadc]"
          >
            <Upload className="h-3.5 w-3.5" />
            CSV Upload
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#13352b] px-4.5 py-2 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1a473a]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Student
          </button>
        </div>
      </div>

      <div className="animate-bento-in stagger-2">
        <DataTable
          variant="emerald"
          columns={columns}
          data={filtered}
          emptyTitle="No matching students"
          emptyMessage="Add your first student or import a CSV batch to populate the campus roster."
        />
      </div>

      <StudentForm
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={onUpdated}
      />
      <BulkUploadModal
        isOpen={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        onSuccess={onUpdated}
      />
    </div>
  );
}
