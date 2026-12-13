import { useState } from "react";
import { UserPlus, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import EmeraldModal from "./common/EmeraldModal";
import { apaarApi } from "../api/client";
import { useAuth } from "../context/useAuth";
import { isValidApaar } from "../utils/apaar";

const initialForm = {
  name: "",
  apaarId: "",
  dob: "",
  course: "B.Tech",
  branch: "",
  admissionYear: new Date().getFullYear().toString(),
};

/**
 * V22 forest-emerald modal form for registering a student with 12-digit APAAR validation.
 */
export default function StudentForm({ isOpen, onClose, onSuccess }) {
  const [form, setForm] = useState(initialForm);
  const [apaarError, setApaarError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSubmitError("");

    if (name === "apaarId") {
      setApaarError(
        value && !isValidApaar(value)
          ? "APAAR ID must be exactly 12 digits (0-9)"
          : ""
      );
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError("");

    if (!isValidApaar(form.apaarId)) {
      setApaarError("APAAR ID must be exactly 12 digits (0-9)");
      return;
    }

    setSubmitting(true);
    try {
      const created = await apaarApi.addStudent(form, user);
      toast.success(`Student ${created.name} registered successfully`);
      setForm(initialForm);
      setApaarError("");
      onSuccess?.(created);
      onClose();
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || "Failed to add student";
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    "mt-1.5 w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2.5 text-sm text-[#0d261f] transition focus:border-[#195e4a] focus:bg-white focus:ring-2 focus:ring-[#13352b]/15 focus:outline-none";

  return (
    <EmeraldModal
      isOpen={isOpen}
      onClose={onClose}
      disabled={submitting}
      icon={UserPlus}
      title="Add Student"
      subtitle="Link student record with verified 12-digit APAAR ID"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#13352b]">
            Full Name
          </label>
          <input
            type="text"
            name="name"
            required
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. Aarav Sharma"
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#13352b]">
              APAAR ID (12 Digits)
            </label>
            <input
              type="text"
              name="apaarId"
              required
              maxLength={12}
              inputMode="numeric"
              value={form.apaarId}
              onChange={handleChange}
              placeholder="901234567890"
              className={`mt-1.5 w-full rounded-2xl border bg-[#f7fbf9] px-3.5 py-2.5 font-mono text-sm text-[#0d261f] transition focus:bg-white focus:ring-2 focus:outline-none ${
                apaarError
                  ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                  : "border-emerald-950/15 focus:border-[#195e4a] focus:ring-[#13352b]/15"
              }`}
            />
            {apaarError && (
              <p className="mt-1 text-xs font-semibold text-rose-600">
                {apaarError}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#13352b]">
              Date of Birth
            </label>
            <input
              type="date"
              name="dob"
              required
              value={form.dob}
              onChange={handleChange}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#13352b]">
              Course
            </label>
            <input
              type="text"
              name="course"
              required
              value={form.course}
              onChange={handleChange}
              placeholder="B.Tech / M.Tech / BCA"
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#13352b]">
              Admission Year
            </label>
            <input
              type="number"
              name="admissionYear"
              required
              min={2015}
              max={2030}
              value={form.admissionYear}
              onChange={handleChange}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#13352b]">
            Branch / Specialization
          </label>
          <input
            type="text"
            name="branch"
            required
            value={form.branch}
            onChange={handleChange}
            placeholder="e.g. Computer Science & Engineering"
            className={inputClass}
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-emerald-950/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-full border border-emerald-950/15 bg-[#f3f8f5] px-5 py-2.5 text-xs font-bold text-[#112e25] transition hover:bg-[#e4f0e9]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || Boolean(apaarError)}
            className="inline-flex items-center gap-2 rounded-full bg-[#13352b] px-6 py-2.5 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1a473a] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Registering..." : "Register Student"}
          </button>
        </div>
      </form>
    </EmeraldModal>
  );
}
