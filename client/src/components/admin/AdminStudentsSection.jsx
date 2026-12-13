import { useMemo, useState } from "react";
import { Search, Flag, Eye, ShieldAlert, X } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { maskApaarId } from "../../utils/apaar";

/**
 * Admin Student Management: multi-field search, strictly masked APAAR IDs,
 * potential duplicate flagging, access-logged academic profile viewer, and approved restriction controls.
 */
export default function AdminStudentsSection({ students = [], institutes = [], onUpdated }) {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [instituteFilter, setInstituteFilter] = useState("all");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchInst = instituteFilter === "all" || s.instituteId === instituteFilter;
      const matchQ =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.instituteName.toLowerCase().includes(q) ||
        s.course.toLowerCase().includes(q) ||
        s.branch.toLowerCase().includes(q) ||
        (s.enrollmentNo || "").toLowerCase().includes(q);
      return matchInst && matchQ;
    });
  }, [students, search, instituteFilter]);

  const handleViewProfile = async (student) => {
    setSelectedStudent(student);
    await apaarApi.logAdminStudentAccess(student.id, user);
    onUpdated?.();
  };

  const handleToggleDuplicate = async (student) => {
    setBusyId(student.id);
    try {
      await apaarApi.flagStudentDuplicate(student.id, !student.duplicateFlag, user);
      toast.success(
        !student.duplicateFlag
          ? `Flagged ${student.name} for duplicate review`
          : `Cleared duplicate flag for ${student.name}`
      );
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Action failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleRecordStatus = async (student, nextStatus) => {
    setBusyId(student.id);
    try {
      await apaarApi.updateStudentRecordStatus(
        student.id,
        nextStatus,
        "Updated through approved administrative review",
        user
      );
      toast.success(`Student record marked ${nextStatus}`);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not update record status");
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    {
      header: "Student",
      key: "name",
      render: (row) => (
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="font-semibold text-slate-900">{row.name}</p>
            {row.potentialDuplicate && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                <Flag className="h-2.5 w-2.5" /> Duplicate Flag
              </span>
            )}
          </div>
          <p className="font-mono text-[11px] text-slate-500">{row.enrollmentNo}</p>
        </div>
      ),
    },
    {
      header: "APAAR ID (Masked)",
      key: "apaarId",
      render: (row) => (
        <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
          {maskApaarId(row.apaarId)}
        </span>
      ),
    },
    {
      header: "Institution & Program",
      key: "program",
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-800">{row.instituteName}</p>
          <p className="text-slate-500">
            {row.course} · {row.branch}
          </p>
        </div>
      ),
    },
    {
      header: "Record Status",
      key: "recordStatus",
      render: (row) => {
        const cls =
          row.recordStatus === "Active"
            ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
            : row.recordStatus === "Restricted"
              ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
              : "bg-red-50 text-red-700 ring-1 ring-red-200";
        return (
          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
            {row.recordStatus || "Active"}
          </span>
        );
      },
    },
    {
      header: "Actions",
      key: "actions",
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleViewProfile(row)}
            className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          >
            <Eye className="h-3.5 w-3.5" />
            Profile
          </button>
          <button
            type="button"
            disabled={busyId === row.id}
            onClick={() => handleToggleDuplicate(row)}
            className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {row.duplicateFlag ? "Clear Flag" : "Flag Dup"}
          </button>
          {row.recordStatus === "Active" ? (
            <button
              type="button"
              disabled={busyId === row.id}
              onClick={() => handleRecordStatus(row, "Restricted")}
              className="rounded-full border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50"
            >
              Restrict
            </button>
          ) : (
            <button
              type="button"
              disabled={busyId === row.id}
              onClick={() => handleRecordStatus(row, "Active")}
              className="rounded-full border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
            >
              Activate
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 rounded-3xl border border-blue-950/5 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:p-5">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, college, course, enrollment..."
            className="w-full rounded-full border border-slate-200 bg-[#f7f9fc] py-2 pr-3.5 pl-10 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={instituteFilter}
          onChange={(e) => setInstituteFilter(e.target.value)}
          className="rounded-full border border-slate-200 bg-[#f7f9fc] px-3.5 py-2 text-xs font-semibold text-slate-700 focus:outline-none"
        >
          <option value="all">All Institutions</option>
          {institutes.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        emptyTitle="No student records match your search"
      />

      {/* Permitted Academic Profile Modal (Data Minimization + Access Logged) */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs sm:p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-[#0f2454]">
                  Permitted Student Academic Profile
                </h3>
                <p className="text-xs text-slate-500">
                  Access logged to Audit Trail · Masked APAAR ID enforced
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-sm font-bold text-slate-900">{selectedStudent.name}</p>
                <p className="mt-1 font-mono text-blue-700">
                  APAAR ID: {maskApaarId(selectedStudent.apaarId)} · {selectedStudent.enrollmentNo}
                </p>
                <p className="mt-1 text-slate-600">
                  {selectedStudent.course} · {selectedStudent.branch} · {selectedStudent.instituteName}
                </p>
              </div>

              <div>
                <p className="mb-2 font-bold text-slate-800">
                  Published Semester Records ({selectedStudent.records?.length || 0})
                </p>
                {(selectedStudent.records || []).length === 0 ? (
                  <p className="text-slate-500">No semester records uploaded yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedStudent.records.map((r) => (
                      <div
                        key={r.id}
                        className="flex justify-between rounded-xl border border-slate-100 px-3 py-2"
                      >
                        <span className="font-semibold text-slate-800">{r.semester}</span>
                        <span className="text-slate-600">
                          SGPA <strong>{r.sgpa}</strong> · {r.credits} cr · {r.result}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-[11px] text-blue-900">
                <ShieldAlert className="h-4 w-4 shrink-0 text-blue-700" />
                <span>
                  Sensitive phone numbers, DOB, and private vault files are hidden by Admin data-minimization policy.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
