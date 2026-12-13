import { useState } from "react";
import { PlusCircle } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../api/client";
import { useAuth } from "../context/useAuth";
import { calculateSgpa, deriveResult } from "../utils/apaar";

/**
 * Form to append a semester academic record (V22 forest-emerald bento styling).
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
      toast.error(
        err.response?.data?.message || err.message || "Failed to add record"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const previewSgpa = marks !== "" ? calculateSgpa(marks) : "—";
  const previewResult = marks !== "" ? deriveResult(marks) : "—";
  const inputClass =
    "mt-1.5 w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2.5 text-sm text-[#0d261f] transition focus:border-[#195e4a] focus:bg-white focus:ring-2 focus:ring-[#13352b]/15 focus:outline-none";

  return (
    <form onSubmit={handleSubmit} className="v22-card rounded-3xl p-5 sm:p-6">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
          <PlusCircle className="h-4 w-4" />
        </span>
        <div>
          <h3 className="text-base font-extrabold text-[#0d261f]">
            Add Academic Record
          </h3>
          <p className="text-xs font-medium text-slate-600">
            Enter semester marks (%) and earned credits to compute SGPA automatically.
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#13352b]">
            Semester
          </label>
          <input
            type="text"
            required
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            placeholder="e.g. Semester 4"
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#13352b]">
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
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#13352b]">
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
            className={inputClass}
          />
        </div>
      </div>

      <div className="v22-subcard mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs text-slate-700">
        <div className="flex items-center gap-4">
          <span>
            Derived SGPA:{" "}
            <strong className="text-sm font-black text-[#13352b]">
              {previewSgpa}
            </strong>
          </span>
          <span>
            Result:{" "}
            <strong className="text-sm font-extrabold text-[#0d261f]">
              {previewResult}
            </strong>
          </span>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#13352b] px-5 py-2 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1a473a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Saving Record..." : "Add Record"}
        </button>
      </div>
    </form>
  );
}
