import { useState } from "react";
import { X, UserPlus, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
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
 * Modal form for registering a student with 12-digit APAAR ID validation.
 */
export default function StudentForm({ isOpen, onClose, onSuccess }) {
  const [form, setForm] = useState(initialForm);
  const [apaarError, setApaarError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setSubmitError("");

    if (name === "apaarId") {
      if (value && !isValidApaar(value)) {
        setApaarError("APAAR ID must be exactly 12 digits (0-9)");
      } else {
        setApaarError("");
      }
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
      const msg = err.response?.data?.message || err.message || "Failed to add student";
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Add Student</h2>
              <p className="text-xs text-slate-500">
                Link student record with verified 12-digit APAAR ID
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {submitError && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Full Name
            </label>
            <input
              type="text"
              name="name"
              required
              value={form.name}
              onChange={handleChange}
              placeholder="e.g. Aarav Sharma"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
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
                className={`mt-1.5 w-full rounded-lg border px-3.5 py-2 font-mono text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  apaarError
                    ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
                    : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/20"
                }`}
              />
              {apaarError && (
                <p className="mt-1 text-xs font-medium text-red-600">{apaarError}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Date of Birth
              </label>
              <input
                type="date"
                name="dob"
                required
                value={form.dob}
                onChange={handleChange}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Course
              </label>
              <input
                type="text"
                name="course"
                required
                value={form.course}
                onChange={handleChange}
                placeholder="B.Tech / M.Tech / BCA"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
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
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Branch / Specialization
            </label>
            <input
              type="text"
              name="branch"
              required
              value={form.branch}
              onChange={handleChange}
              placeholder="e.g. Computer Science & Engineering"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(apaarError)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Registering..." : "Register Student"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
