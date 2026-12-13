import { useState } from "react";
import { PlusCircle } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../api/client";
import { useAuth } from "../context/useAuth";
import { calculateSgpa, deriveResult } from "../utils/apaar";

/**
 * Form to append a semester academic record (semester, marks, credits) to a student.
 */
export default function RecordForm({ studentId, onSuccess }) {
  const [semester, setSemester] = useState("Semester 4");
  const [marks, setMarks] = useState("");
  const [credits, setCredits] = useState("22");
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const marksNum = Number(marks);
    const creditsNum = Number(credits);

    if (Number.isNaN(marksNum) || marksNum < 0 || marksNum > 100) {
      toast.error("Marks must be between 0 and 100");
      return;
    }
    if (Number.isNaN(creditsNum) || creditsNum <= 0) {
      toast.error("Credits must be greater than 0");
      return;
    }

    setSubmitting(true);
    try {
      const record = await apaarApi.addRecord(
        studentId,
        { semester, marks: marksNum, credits: creditsNum },
        user
      );
      toast.success(`Added ${record.semester} record`);
      setMarks("");
      onSuccess?.(record);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Failed to add record");
    } finally {
      setSubmitting(false);
    }
  };

  const previewSgpa = marks !== "" ? calculateSgpa(marks) : "—";
  const previewResult = marks !== "" ? deriveResult(marks) : "—";

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-center gap-2">
        <PlusCircle className="h-5 w-5 text-blue-700" />
        <h3 className="text-base font-semibold text-slate-900">Add Academic Record</h3>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Enter semester marks (%) and earned credits to compute SGPA automatically.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Semester
          </label>
          <input
            type="text"
            required
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            placeholder="e.g. Semester 4"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Marks (%)
          </label>
          <input
            type="number"
            required
            min={0}
            max={100}
            step="0.1"
            value={marks}
            onChange={(e) => setMarks(e.target.value)}
            placeholder="e.g. 88"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Credits
          </label>
          <input
            type="number"
            required
            min={1}
            max={40}
            value={credits}
            onChange={(e) => setCredits(e.target.value)}
            placeholder="22"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
        <div className="flex items-center gap-4">
          <span>
            Derived SGPA: <strong className="text-slate-900">{previewSgpa}</strong>
          </span>
          <span>
            Result: <strong className="text-slate-900">{previewResult}</strong>
          </span>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Saving Record..." : "Add Record"}
        </button>
      </div>
    </form>
  );
}
