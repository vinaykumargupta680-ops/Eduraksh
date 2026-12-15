import { useState } from "react";
import { Pencil, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import EmeraldModal from "./common/EmeraldModal";
import { apaarApi } from "../api/client";
import { useAuth } from "../context/useAuth";
import {
  VALID_GRADES,
  calculateSgpa,
  deriveGrade,
  deriveResult,
  normalizeGradingConfig,
  normalizeSemesterKey,
  parseSubjectsInput,
} from "../utils/apaar";

function EditRecordForm({
  onClose,
  studentId,
  record,
  existingRecords = [],
  gradingConfig = null,
  onSuccess,
  saving,
  setSaving,
}) {
  const { user } = useAuth();
  const rules = normalizeGradingConfig(gradingConfig);
  const [form, setForm] = useState(() => ({
    semester: record.semester || "",
    subjectsText: Array.isArray(record.subjects)
      ? record.subjects.join(", ")
      : "",
    marks: String(record.marks ?? ""),
    grade: record.grade || deriveGrade(record.marks, rules),
    sgpa: String(record.sgpa ?? calculateSgpa(record.marks, rules)),
    credits: String(record.credits ?? "22"),
    correctionReason: "",
  }));
  const [autoSync, setAutoSync] = useState(true);
  const [formError, setFormError] = useState("");

  const handleMarksChange = (value) => {
    setForm((prev) => {
      const next = { ...prev, marks: value };
      if (autoSync && value !== "" && !Number.isNaN(Number(value))) {
        const g = deriveGrade(value, rules);
        next.grade = g;
        next.sgpa = calculateSgpa(value, rules, g);
      }
      return next;
    });
    setFormError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    const semester = form.semester.trim();
    const marksNum = Number(form.marks);
    const sgpaNum = Number(form.sgpa);
    const creditsNum = Number(form.credits);
    const reason = form.correctionReason.trim();

    if (!semester || semester.length < 2 || semester.length > 80) {
      setFormError("Semester name must be between 2 and 80 characters.");
      return;
    }
    if (
      existingRecords.some(
        (r) =>
          r.id !== record.id &&
          normalizeSemesterKey(r.semester) === normalizeSemesterKey(semester)
      )
    ) {
      setFormError(`Another record for "${semester}" already exists for this student.`);
      return;
    }
    if (
      form.marks === "" ||
      Number.isNaN(marksNum) ||
      marksNum < 0 ||
      marksNum > 100
    ) {
      setFormError("Marks must be between 0 and 100.");
      return;
    }
    if (
      form.sgpa === "" ||
      Number.isNaN(sgpaNum) ||
      sgpaNum < 0 ||
      sgpaNum > rules.scale
    ) {
      setFormError(`SGPA must be between 0.00 and ${rules.scale}.00.`);
      return;
    }
    if (!VALID_GRADES.includes(form.grade)) {
      setFormError("Select a valid academic grade.");
      return;
    }
    if (Number.isNaN(creditsNum) || creditsNum < 1 || creditsNum > 40) {
      setFormError("Credits must be between 1 and 40.");
      return;
    }
    if (reason.length < 5) {
      setFormError(
        "A correction reason (at least 5 characters) is required for modifying published records."
      );
      return;
    }

    setSaving(true);
    try {
      const updated = await apaarApi.updateRecord(
        studentId,
        record.id,
        {
          semester,
          subjects: parseSubjectsInput(form.subjectsText),
          marks: marksNum,
          grade: form.grade,
          sgpa: sgpaNum.toFixed(2),
          credits: creditsNum,
          correctionReason: reason,
        },
        user
      );
      toast.success(
        `Updated ${updated.semester} — student notified & audit log recorded`
      );
      onSuccess?.(updated);
      onClose();
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || "Could not update record";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const derivedResult =
    form.marks !== ""
      ? deriveResult(form.marks, form.grade, rules)
      : record?.result || "—";

  const inputCls =
    "mt-1 w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs text-[#0B1D3A] outline-none transition focus:border-[#1D4ED8] focus:bg-white";

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      {formError && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
            Semester Details
          </label>
          <input
            type="text"
            required
            value={form.semester}
            onChange={(e) => {
              setForm((f) => ({ ...f, semester: e.target.value }));
              setFormError("");
            }}
            placeholder="e.g., Semester 4"
            className={inputCls}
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
            value={form.credits}
            onChange={(e) => {
              setForm((f) => ({ ...f, credits: e.target.value }));
              setFormError("");
            }}
            className={inputCls}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
          Subjects (comma-separated)
        </label>
        <input
          type="text"
          value={form.subjectsText}
          onChange={(e) => {
            setForm((f) => ({ ...f, subjectsText: e.target.value }));
            setFormError("");
          }}
          placeholder="e.g., Data Structures, DBMS, Operating Systems"
          className={inputCls}
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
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
            value={form.marks}
            onChange={(e) => handleMarksChange(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
            Grade
          </label>
          <select
            value={form.grade}
            onChange={(e) => {
              setAutoSync(false);
              setForm((f) => ({ ...f, grade: e.target.value }));
              setFormError("");
            }}
            className={inputCls}
          >
            {VALID_GRADES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
            SGPA
          </label>
          <input
            type="number"
            required
            min={0}
            max={rules.scale}
            step="0.01"
            value={form.sgpa}
            onChange={(e) => {
              setAutoSync(false);
              setForm((f) => ({ ...f, sgpa: e.target.value }));
              setFormError("");
            }}
            className={inputCls}
          />
        </div>
      </div>

      <div className="v22-subcard flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-xs">
        <span className="text-slate-600">
          Result Status:{" "}
          <strong
            className={
              derivedResult === "Pass" ? "text-blue-700" : "text-rose-700"
            }
          >
            {derivedResult}
          </strong>
        </span>
        <button
          type="button"
          onClick={() => {
            setAutoSync(true);
            if (form.marks !== "" && !Number.isNaN(Number(form.marks))) {
              const g = deriveGrade(form.marks, rules);
              setForm((f) => ({
                ...f,
                grade: g,
                sgpa: calculateSgpa(f.marks, rules, g),
              }));
            }
          }}
          className="text-[11px] font-bold text-[#1D4ED8] hover:underline"
        >
          Auto-derive SGPA &amp; Grade
        </button>
      </div>

      <div>
        <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
          Correction Reason (Required)
        </label>
        <textarea
          rows={2}
          required
          minLength={5}
          value={form.correctionReason}
          onChange={(e) => {
            setForm((f) => ({ ...f, correctionReason: e.target.value }));
            setFormError("");
          }}
          placeholder="e.g., Re-evaluation moderation approved by Examination Cell"
          className={inputCls}
        />
      </div>

      <div className="flex justify-end gap-2 border-t border-blue-950/10 pt-3">
        <button
          type="button"
          disabled={saving}
          onClick={onClose}
          className="rounded-full border border-blue-950/15 bg-[#F3F6FB] px-4 py-2 text-xs font-bold text-[#0B1D3A]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-[#0F254A] px-5 py-2 text-xs font-extrabold text-[#93C5FD] hover:bg-[#1E40AF] disabled:opacity-60"
        >
          {saving ? "Saving Correction..." : "Save Correction"}
        </button>
      </div>
    </form>
  );
}

/**
 * Dashboard V22 modal for authorized college/admin staff to amend a published academic record
 * (semester, subjects, marks, grade, SGPA, credits) with a mandatory correction reason.
 */
export default function EditRecordModal({
  isOpen,
  onClose,
  studentId,
  studentName,
  record,
  existingRecords = [],
  gradingConfig = null,
  onSuccess,
}) {
  const [saving, setSaving] = useState(false);

  return (
    <EmeraldModal
      isOpen={isOpen && Boolean(record)}
      onClose={onClose}
      disabled={saving}
      icon={Pencil}
      maxWidth="max-w-lg"
      title="Edit Academic Record"
      subtitle={
        studentName
          ? `${studentName} · Modifying published semester record`
          : "Amend published semester transcript & record reason"
      }
    >
      {record && (
        <EditRecordForm
          key={`${record.id}-${record.revisionCount || 0}`}
          onClose={onClose}
          studentId={studentId}
          record={record}
          existingRecords={existingRecords}
          gradingConfig={gradingConfig}
          onSuccess={onSuccess}
          saving={saving}
          setSaving={setSaving}
        />
      )}
    </EmeraldModal>
  );
}
