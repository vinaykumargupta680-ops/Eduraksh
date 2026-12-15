import { useMemo, useState } from "react";
import { BookOpen, Plus, GraduationCap, FileSpreadsheet, Pencil, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import SectionBar from "../common/SectionBar";
import EmeraldModal from "../common/EmeraldModal";
import EditRecordModal from "../EditRecordModal";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import {
  calculateCgpa,
  calculateSgpa,
  deriveGrade,
  deriveResult,
  normalizeGradingConfig,
  normalizeSemesterKey,
  parseSubjectsInput,
} from "../../utils/apaar";

/**
 * College Academic Records: manage campus student semester marksheets, calculate SGPA/credits,
 * and add new verified semester records directly from the College console.
 */
export default function CollegeAcademicsSection({
  students = [],
  institute = null,
  onUpdated,
}) {
  const { user } = useAuth();
  const [courseFilter, setCourseFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    studentId: students[0]?.id || "",
    semester: "Semester 1",
    subjectsText: "",
    marks: "",
    credits: "22",
  });

  const gradingConfig = useMemo(
    () => normalizeGradingConfig(institute?.gradingConfig),
    [institute?.gradingConfig]
  );

  const activeStudentId = useMemo(
    () =>
      students.some((s) => s.id === form.studentId)
        ? form.studentId
        : students[0]?.id || "",
    [students, form.studentId]
  );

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
          existingRecords: s.records || [],
          gradingConfig: s.gradingConfig || gradingConfig,
        }))
      ),
    [filtered, gradingConfig]
  );

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === activeStudentId) || null,
    [students, activeStudentId]
  );

  const handleAddRecord = async (e) => {
    e.preventDefault();
    setFormError("");
    const targetId = activeStudentId;
    if (!targetId) {
      const msg = "Please select an enrolled student.";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    const semester = form.semester.trim();
    const marksNum = Number(form.marks);
    const creditsNum = Number(form.credits);

    if (!semester || semester.length < 2 || semester.length > 80) {
      const msg = "Semester name must be between 2 and 80 characters.";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    const existingForStudent = selectedStudent?.records || [];
    if (
      existingForStudent.some(
        (r) => normalizeSemesterKey(r.semester) === normalizeSemesterKey(semester)
      )
    ) {
      const msg = `A record for "${semester}" already exists for ${selectedStudent?.name || "this student"}. Use Edit instead.`;
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (form.marks === "" || Number.isNaN(marksNum) || marksNum < 0 || marksNum > 100) {
      const msg = "Marks must be between 0 and 100.";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (form.credits === "" || Number.isNaN(creditsNum) || creditsNum < 1 || creditsNum > 40) {
      const msg = "Credits must be between 1 and 40.";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    const derivedGrade = deriveGrade(marksNum, gradingConfig);
    const derivedSgpa = calculateSgpa(marksNum, gradingConfig, derivedGrade);

    setSaving(true);
    try {
      await apaarApi.addRecord(
        targetId,
        {
          semester,
          subjects: parseSubjectsInput(form.subjectsText),
          marks: marksNum,
          grade: derivedGrade,
          sgpa: derivedSgpa,
          credits: creditsNum,
        },
        user
      );
      toast.success(`Semester academic record (${semester}) published`);
      setModalOpen(false);
      setFormError("");
      setForm((f) => ({ ...f, marks: "", subjectsText: "" }));
      onUpdated?.();
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || "Could not publish record";
      setFormError(msg);
      toast.error(msg);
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
          {row.course || "Not Provided"} · {row.branch || "Not Provided"}
        </span>
      ),
    },
    {
      header: "Semesters & Credits",
      key: "credits",
      render: (row) => {
        const recs = row.records || [];
        const credits = recs.reduce((sum, r) => sum + Number(r.credits || 0), 0);
        const cgpa = calculateCgpa(recs, row.gradingConfig || gradingConfig);
        return (
          <span className="text-xs font-bold text-[#0B1D3A]">
            {recs.length} sem · {credits} cr · {cgpa} CGPA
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
              const defaultStu =
                students.find((s) => s.id === form.studentId) || students[0];
              const nextSem = `Semester ${(defaultStu?.records?.length || 0) + 1}`;
              setFormError("");
              setForm((f) => ({
                ...f,
                studentId: defaultStu?.id || f.studentId,
                semester: nextSem,
              }));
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
        onClose={() => {
          setModalOpen(false);
          setFormError("");
        }}
        disabled={saving}
        icon={BookOpen}
        maxWidth="max-w-md"
        title="Add Semester Record"
        subtitle={`Compute SGPA (${gradingConfig.scale}-point scale · pass ${gradingConfig.passMarks}%)`}
      >
        <form onSubmit={handleAddRecord} noValidate className="space-y-3.5">
          {formError && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
              Student
            </label>
            <select
              value={activeStudentId}
              onChange={(e) => {
                const nextStu = students.find((s) => s.id === e.target.value);
                setFormError("");
                setForm((f) => ({
                  ...f,
                  studentId: e.target.value,
                  semester: nextStu
                    ? `Semester ${(nextStu.records?.length || 0) + 1}`
                    : f.semester,
                }));
              }}
              className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs font-semibold text-[#0B1D3A]"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.enrollmentNo || s.course || "Linked Student"})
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
              onChange={(e) => {
                setFormError("");
                setForm((f) => ({ ...f, semester: e.target.value }));
              }}
              placeholder="e.g., Semester 1"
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
              onChange={(e) => {
                setFormError("");
                setForm((f) => ({ ...f, subjectsText: e.target.value }));
              }}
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
                step="0.01"
                value={form.marks}
                onChange={(e) => {
                  setFormError("");
                  setForm((f) => ({ ...f, marks: e.target.value }));
                }}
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
                step="0.5"
                value={form.credits}
                onChange={(e) => {
                  setFormError("");
                  setForm((f) => ({ ...f, credits: e.target.value }));
                }}
                placeholder="22"
                className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
          </div>

          {form.marks !== "" &&
            !Number.isNaN(Number(form.marks)) &&
            Number(form.marks) >= 0 &&
            Number(form.marks) <= 100 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F3F6FB] px-3.5 py-2 text-[11px] font-semibold text-slate-700">
                <span>
                  Grade:{" "}
                  <strong className="text-[#0F254A]">
                    {deriveGrade(Number(form.marks), gradingConfig)}
                  </strong>
                </span>
                <span>
                  SGPA:{" "}
                  <strong className="text-[#0F254A]">
                    {calculateSgpa(Number(form.marks), gradingConfig)}
                  </strong>
                </span>
                <span>
                  Result:{" "}
                  <strong className="text-[#0B1D3A]">
                    {deriveResult(
                      Number(form.marks),
                      deriveGrade(Number(form.marks), gradingConfig),
                      gradingConfig
                    )}
                  </strong>
                </span>
              </div>
            )}

          <div className="flex justify-end gap-2 border-t border-blue-950/10 pt-3">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                setFormError("");
              }}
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
        existingRecords={editingRecord?.existingRecords || []}
        gradingConfig={editingRecord?.gradingConfig || gradingConfig}
        onSuccess={onUpdated}
      />
    </div>
  );
}
