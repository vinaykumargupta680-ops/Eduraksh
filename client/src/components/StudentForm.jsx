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
  email: "",
  enrollmentNo: "",
  dob: "",
  course: "",
  branch: "",
  admissionYear: new Date().getFullYear().toString(),
  requiredCredits: "",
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
    "mt-1.5 w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2.5 text-sm text-[#0B1D3A] transition focus:border-[#1D4ED8] focus:bg-white focus:ring-2 focus:ring-[#0F254A]/15 focus:outline-none";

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
          <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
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
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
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
              className={`mt-1.5 w-full rounded-2xl border bg-[#F7FAFE] px-3.5 py-2.5 font-mono text-sm text-[#0B1D3A] transition focus:bg-white focus:ring-2 focus:outline-none ${
                apaarError
                  ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                  : "border-blue-950/15 focus:border-[#1D4ED8] focus:ring-[#0F254A]/15"
              }`}
            />
            {apaarError && (
              <p className="mt-1 text-xs font-semibold text-rose-600">
                {apaarError}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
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
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
              Student Email (For Account Linking)
            </label>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="student@college.edu.in"
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
              Enrollment No. (Optional)
            </label>
            <input
              type="text"
              name="enrollmentNo"
              value={form.enrollmentNo}
              onChange={handleChange}
              placeholder="Auto-generated if blank"
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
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
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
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

          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
              Program Credits (Optional)
            </label>
            <input
              type="number"
              name="requiredCredits"
              min={1}
              max={400}
              value={form.requiredCredits}
              onChange={handleChange}
              placeholder="e.g. 160"
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-blue-950/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-full border border-blue-950/15 bg-[#F3F6FB] px-5 py-2.5 text-xs font-bold text-[#0B1D3A] transition hover:bg-[#e4f0e9]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || Boolean(apaarError)}
            className="inline-flex items-center gap-2 rounded-full bg-[#0F254A] px-6 py-2.5 text-xs font-extrabold text-[#93C5FD] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Registering..." : "Register Student"}
          </button>
        </div>
      </form>
    </EmeraldModal>
  );
}
