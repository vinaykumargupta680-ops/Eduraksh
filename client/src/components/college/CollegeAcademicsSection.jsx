import { useMemo, useState } from "react";
import { BookOpen, Plus, X, GraduationCap } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";

/**
 * College Academic Records: manage campus student semester marksheets, calculate SGPA/credits,
 * and add new verified semester records directly from the College console.
 */
export default function CollegeAcademicsSection({ students = [], onUpdated }) {
  const { user } = useAuth();
  const [courseFilter, setCourseFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    studentId: students[0]?.id || "",
    semester: "Semester 4",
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
          marks: Number(form.marks),
          credits: Number(form.credits),
        },
        user
      );
      toast.success("Semester academic record published");
      setModalOpen(false);
      setForm((f) => ({ ...f, marks: "" }));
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
          <span className="text-xs font-bold text-[#0d261f]">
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
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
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
    { header: "Semester", key: "semester", accessor: "semester" },
    {
      header: "Marks %",
      key: "marks",
      render: (row) => <span className="font-semibold">{row.marks}%</span>,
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
              ? "bg-emerald-50 text-emerald-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {row.result}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="animate-bento-in v22-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
            <BookOpen className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0d261f]">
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
            className="rounded-full border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2 text-xs font-semibold text-[#112e25]"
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
              setForm((f) => ({ ...f, studentId: students[0]?.id || f.studentId }));
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#13352b] px-4.5 py-2 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:bg-[#1a473a]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Semester Record
          </button>
        </div>
      </div>

      <div className="animate-bento-in stagger-1">
        <div className="mb-2.5 flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-[#13352b]" />
          <h3 className="text-sm font-extrabold text-[#0d261f]">
            Student Academic Summary ({filtered.length})
          </h3>
        </div>
        <DataTable variant="emerald" columns={summaryColumns} data={filtered} />
      </div>

      <div className="animate-bento-in stagger-2">
        <h3 className="mb-2.5 text-sm font-extrabold text-[#0d261f]">
          Published Semester Marksheets ({allRecords.length})
        </h3>
        <DataTable
          variant="emerald"
          columns={transcriptColumns}
          data={allRecords}
          emptyTitle="No marksheets uploaded yet"
        />
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleAddRecord}
            className="animate-tab-enter w-full max-w-md space-y-3.5 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#0d261f]">
                Add Semester Record
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-[#eef5f1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Student
              </label>
              <select
                value={form.studentId || students[0]?.id || ""}
                onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}
                className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs font-semibold text-[#112e25]"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.enrollmentNo || s.course})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Semester
              </label>
              <input
                type="text"
                required
                value={form.semester}
                onChange={(e) => setForm((f) => ({ ...f, semester: e.target.value }))}
                placeholder="e.g., Semester 4"
                className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs outline-none focus:border-[#195e4a] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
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
                  className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs outline-none focus:border-[#195e4a] focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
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
                  className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs outline-none focus:border-[#195e4a] focus:bg-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#13352b] px-5 py-2 text-xs font-bold text-[#9ce5c4] hover:bg-[#1a473a] disabled:opacity-60"
              >
                {saving ? "Saving..." : "Publish Record"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
