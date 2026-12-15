import { useState } from "react";
import { PlusCircle, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../api/client";
import { useAuth } from "../context/useAuth";
import {
  calculateSgpa,
  deriveGrade,
  deriveResult,
  normalizeGradingConfig,
  normalizeSemesterKey,
  parseSubjectsInput,
} from "../utils/apaar";

/**
 * Form to append a semester academic record (V22 forest-emerald bento styling).
 */
export default function RecordForm({
  studentId,
  existingRecords = [],
  gradingConfig = null,
  onSuccess,
}) {
  const defaultSemNum = (existingRecords?.length || 0) + 1;
  const [semester, setSemester] = useState(`Semester ${defaultSemNum}`);
  const [subjectsText, setSubjectsText] = useState("");
  const [marks, setMarks] = useState("");
  const [credits, setCredits] = useState("22");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();

  const rules = normalizeGradingConfig(gradingConfig);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    const trimmedSemester = semester.trim();
    const marksNum = Number(marks);
    const creditsNum = Number(credits);

    if (!studentId) {
      const msg = "Student record identifier is missing.";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (!trimmedSemester || trimmedSemester.length < 2 || trimmedSemester.length > 80) {
      const msg = "Semester name must be between 2 and 80 characters.";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (
      existingRecords.some(
        (r) => normalizeSemesterKey(r.semester) === normalizeSemesterKey(trimmedSemester)
      )
    ) {
      const msg = `A record for "${trimmedSemester}" already exists. Edit the existing record instead.`;
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (marks === "" || Number.isNaN(marksNum) || marksNum < 0 || marksNum > 100) {
      const msg = "Marks must be between 0 and 100.";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (credits === "" || Number.isNaN(creditsNum) || creditsNum < 1 || creditsNum > 40) {
      const msg = "Credits must be between 1 and 40.";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    const derivedGrade = deriveGrade(marksNum, rules);
    const derivedSgpa = calculateSgpa(marksNum, rules, derivedGrade);

    setSubmitting(true);
    try {
      const record = await apaarApi.addRecord(
        studentId,
        {
          semester: trimmedSemester,
          subjects: parseSubjectsInput(subjectsText),
          marks: marksNum,
          grade: derivedGrade,
          sgpa: derivedSgpa,
          credits: creditsNum,
        },
        user
      );
      toast.success(`Added ${record.semester} record`);
      setMarks("");
      setSubjectsText("");
      setSemester(`Semester ${existingRecords.length + 2}`);
      onSuccess?.(record);
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || "Failed to add record";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const hasValidMarks =
    marks !== "" &&
    !Number.isNaN(Number(marks)) &&
    Number(marks) >= 0 &&
    Number(marks) <= 100;
  const previewGrade = hasValidMarks ? deriveGrade(marks, rules) : "—";
  const previewSgpa = hasValidMarks ? calculateSgpa(marks, rules, previewGrade) : "—";
  const previewResult = hasValidMarks ? deriveResult(marks, previewGrade, rules) : "—";
  const inputClass =
    "mt-1.5 w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2.5 text-sm text-[#0B1D3A] transition focus:border-[#1D4ED8] focus:bg-white focus:ring-2 focus:ring-[#0F254A]/15 focus:outline-none";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="v22-card no-3d-tilt rounded-3xl p-5 sm:p-6"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
          <PlusCircle className="h-4 w-4" />
        </span>
        <div>
          <h3 className="text-base font-extrabold text-[#0B1D3A]">
            Add Academic Record
          </h3>
          <p className="text-xs font-medium text-slate-600">
            Enter semester marks (%) and earned credits ({rules.scale}-point scale · pass {rules.passMarks}%).
          </p>
        </div>
      </div>

      {formError && (
        <div className="mt-3.5 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
            Semester
          </label>
          <input
            type="text"
            required
            value={semester}
            onChange={(e) => {
              setSemester(e.target.value);
              setFormError("");
            }}
            placeholder="e.g. Semester 1"
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
            Marks (%)
          </label>
          <input
            type="number"
            required
            min={0}
            max={100}
            step="0.01"
            value={marks}
            onChange={(e) => {
              setMarks(e.target.value);
              setFormError("");
            }}
            placeholder="e.g. 88"
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
            Credits
          </label>
          <input
            type="number"
            required
            min={1}
            max={40}
            step="0.5"
            value={credits}
            onChange={(e) => {
              setCredits(e.target.value);
              setFormError("");
            }}
            placeholder="22"
            className={inputClass}
          />
        </div>
      </div>

      <div className="mt-3.5">
        <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
          Subjects (Optional, comma-separated)
        </label>
        <input
          type="text"
          value={subjectsText}
          onChange={(e) => {
            setSubjectsText(e.target.value);
            setFormError("");
          }}
          placeholder="e.g. Data Structures, Operating Systems, DBMS"
          className={inputClass}
        />
      </div>

      <div className="v22-subcard no-3d-tilt mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs text-slate-700">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            Derived Grade:{" "}
            <strong className="text-sm font-black text-[#0F254A]">
              {previewGrade}
            </strong>
          </span>
          <span>
            Derived SGPA:{" "}
            <strong className="text-sm font-black text-[#0F254A]">
              {previewSgpa}
            </strong>
          </span>
          <span>
            Result:{" "}
            <strong className="text-sm font-extrabold text-[#0B1D3A]">
              {previewResult}
            </strong>
          </span>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#0F254A] px-5 py-2 text-xs font-extrabold text-[#93C5FD] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Saving Record..." : "Add Record"}
        </button>
      </div>
    </form>
  );
}
