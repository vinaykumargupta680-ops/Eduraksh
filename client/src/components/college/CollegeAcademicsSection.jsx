import { useMemo, useState } from "react";
import { BookOpen, Plus, GraduationCap, FileSpreadsheet, Pencil } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import SectionBar from "../common/SectionBar";
import EmeraldModal from "../common/EmeraldModal";
import EditRecordModal from "../EditRecordModal";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { deriveGrade, parseSubjectsInput } from "../../utils/apaar";

/**
 * College Academic Records: manage campus student semester marksheets, calculate SGPA/credits,
 * and add new verified semester records directly from the College console.
 */
export default function CollegeAcademicsSection({ students = [], onUpdated }) {
  const { user } = useAuth();
  const [courseFilter, setCourseFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    studentId: students[0]?.id || "",
    semester: "Semester 4",
    subjectsText: "",
    marks: "",
    credits: "24",
  });

  const courses = useMemo(
    () => [...new Set(students.map((s) => s.course).filter(Boolean))],
    [students]
  );

  const filtered = useMemo(
    () =>
      students.filter((s) => courseFilter === "all" || s.course === courseFilter),
    [students, courseFilter]
  );

  const allRecords = useMemo(
    () =>
      filtered.flatMap((s) =>
        (s.records || []).map((r) => ({
          ...r,
          studentId: s.id,
          studentName: s.name,
          course: s.course,
          branch: s.branch,
          enrollmentNo: s.enrollmentNo,
        }))
      ),
    [filtered]
  );

  const handleAddRecord = async (e) => {
    e.preventDefault();
    const targetId = form.studentId || students[0]?.id;
    if (!targetId) {
      toast.error("Please select an enrolled student");
      return;
    }
    setSaving(true);
    try {
      await apaarApi.addRecord(
        targetId,
        {
          semester: form.semester,
          subjects: parseSubjectsInput(form.subjectsText),
          marks: Number(form.marks),
          grade: deriveGrade(Number(form.marks)),
          credits: Number(form.credits),
        },
        user
      );
      toast.success("Semester academic record published");
      setModalOpen(false);
      setForm((f) => ({ ...f, marks: "", subjectsText: "" }));
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not publish record");
    } finally {
      setSaving(false);
    }
  };

  const summaryColumns = [
    {
      header: "Student & Enrollment",
      key: "name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="font-mono text-[11px] text-slate-500">{row.enrollmentNo}</p>
        </div>
      ),
    },
    {
      header: "Program",
      key: "course",
      render: (row) => (
        <span className="text-xs text-slate-700">
          {row.course} · {row.branch}
        </span>
      ),
    },
    {
      header: "Semesters & Credits",
      key: "credits",
      render: (row) => {
        const recs = row.records || [];
        const credits = recs.reduce((sum, r) => sum + Number(r.credits || 0), 0);
        const avgSgpa =
          recs.length > 0
            ? (recs.reduce((s, r) => s + Number(r.sgpa || 0), 0) / recs.length).toFixed(2)
            : "0.00";
        return (
          <span className="text-xs font-bold text-[#0B1D3A]">
            {recs.length} sem · {credits} cr · {avgSgpa} SGPA
          </span>
        );
      },
    },
    {
      header: "Standing",
      key: "standing",
      render: (row) =>
        (row.records?.length || 0) > 0 ? (
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
            Up to Date
          </span>
        ) : (
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
            No Transcripts
          </span>
        ),
    },
  ];

  const transcriptColumns = [
    {
      header: "Student",
      key: "studentName",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.studentName}</p>
          <p className="text-xs text-slate-500">{row.course}</p>
        </div>
      ),
    },
    {
      header: "Semester & Subjects",
      key: "semester",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">
            {row.semester}
            {row.revisionCount > 0 && (
              <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                Revised
              </span>
            )}
          </p>
          {row.subjects?.length > 0 && (
            <p className="mt-0.5 max-w-xs truncate text-[11px] text-slate-500">
              {row.subjects.join(", ")}
            </p>
          )}
        </div>
      ),
    },
    {
      header: "Marks / Grade",
      key: "marks",
      render: (row) => (
        <span className="font-semibold">
          {row.marks}% ({row.grade || deriveGrade(row.marks)})
        </span>
      ),
    },
    {
      header: "SGPA",
      key: "sgpa",
      render: (row) => <span className="font-bold text-[#0F254A]">{row.sgpa}</span>,
    },
    { header: "Credits", key: "credits", accessor: "credits" },
    {
      header: "Result",
      key: "result",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            row.result === "Pass"
              ? "bg-blue-50 text-blue-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {row.result}
        </span>
      ),
    },
    {
      header: "Action",
      key: "action",
      render: (row) => (
        <button
          type="button"
          onClick={() => setEditingRecord(row)}
          className="inline-flex items-center gap-1 rounded-full bg-[#E2ECFB] px-3 py-1 text-xs font-bold text-[#0F254A] transition hover:bg-[#cde0f9]"
        >
          <Pencil className="h-3 w-3" />
          Edit
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="animate-bento-in v22-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
            <BookOpen className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0B1D3A]">
              Campus Academic Records &amp; Transcripts
            </h2>
            <p className="text-xs font-medium text-slate-600">
              Publish semester marksheets, SGPA grades, and credit logs.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="rounded-full border border-blue-950/10 bg-[#F7FAFE] px-3.5 py-2 text-xs font-semibold text-[#0B1D3A]"
          >
            <option value="all">All Courses</option>
            {courses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              if (students.length === 0) {
                toast.error("Enroll at least one student before publishing semester records.");
                return;
              }
              setForm((f) => ({ ...f, studentId: students[0]?.id || f.studentId }));
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F254A] px-4.5 py-2 text-xs font-extrabold text-[#93C5FD] shadow-sm transition hover:bg-[#1E40AF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Semester Record
          </button>
        </div>
      </div>

      <div className="animate-bento-in stagger-1">
        <SectionBar
          icon={GraduationCap}
          title="Student Academic Summary"
          badge={`${filtered.length} Students`}
        />
        <DataTable variant="emerald" columns={summaryColumns} data={filtered} />
      </div>

      <div className="animate-bento-in stagger-2">
        <SectionBar
          icon={FileSpreadsheet}
          title="Published Semester Marksheets"
          badge={`${allRecords.length} Records`}
        />
        <DataTable
          variant="emerald"
          columns={transcriptColumns}
          data={allRecords}
          emptyTitle="No marksheets uploaded yet"
        />
      </div>

      <EmeraldModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        disabled={saving}
        icon={BookOpen}
        maxWidth="max-w-md"
        title="Add Semester Record"
        subtitle="Publish verified marksheet and auto-compute SGPA"
      >
        <form onSubmit={handleAddRecord} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
              Student
            </label>
            <select
              value={form.studentId || students[0]?.id || ""}
              onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}
              className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs font-semibold text-[#0B1D3A]"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.enrollmentNo || s.course})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
              Semester
            </label>
            <input
              type="text"
              required
              value={form.semester}
              onChange={(e) => setForm((f) => ({ ...f, semester: e.target.value }))}
              placeholder="e.g., Semester 4"
              className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
              Subjects (optional, comma-separated)
            </label>
            <input
              type="text"
              value={form.subjectsText}
              onChange={(e) => setForm((f) => ({ ...f, subjectsText: e.target.value }))}
              placeholder="e.g., Algorithms, Operating Systems, DBMS"
              className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
                Marks (%)
              </label>
              <input
                type="number"
                required
                min={0}
                max={100}
                value={form.marks}
                onChange={(e) => setForm((f) => ({ ...f, marks: e.target.value }))}
                placeholder="88"
                className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
                Credits
              </label>
              <input
                type="number"
                required
                min={1}
                max={40}
                value={form.credits}
                onChange={(e) => setForm((f) => ({ ...f, credits: e.target.value }))}
                placeholder="24"
                className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-blue-950/10 pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-full border border-blue-950/15 bg-[#F3F6FB] px-4 py-2 text-xs font-bold text-[#0B1D3A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#0F254A] px-5 py-2 text-xs font-extrabold text-[#93C5FD] hover:bg-[#1E40AF] disabled:opacity-60"
            >
              {saving ? "Saving..." : "Publish Record"}
            </button>
          </div>
        </form>
      </EmeraldModal>

      <EditRecordModal
        isOpen={Boolean(editingRecord)}
        onClose={() => setEditingRecord(null)}
        studentId={editingRecord?.studentId}
        studentName={editingRecord?.studentName}
        record={editingRecord}
        onSuccess={onUpdated}
      />
    </div>
  );
}
