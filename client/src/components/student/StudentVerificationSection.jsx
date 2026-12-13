import { useState } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  XCircle,
  Send,
  Info,
} from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime, isValidApaar, maskApaarId } from "../../utils/apaar";

const statusStyles = {
  Verified: {
    box: "border-emerald-200 bg-emerald-50 text-emerald-900",
    pill: "bg-emerald-600 text-white",
    icon: CheckCircle2,
  },
  Pending: {
    box: "border-amber-200 bg-amber-50 text-amber-900",
    pill: "bg-amber-500 text-white",
    icon: Clock,
  },
  "Action Required": {
    box: "border-orange-200 bg-orange-50 text-orange-900",
    pill: "bg-orange-600 text-white",
    icon: AlertTriangle,
  },
  Rejected: {
    box: "border-red-200 bg-red-50 text-red-900",
    pill: "bg-red-600 text-white",
    icon: XCircle,
  },
  "Not Submitted": {
    box: "border-slate-200 bg-slate-50 text-slate-800",
    pill: "bg-slate-600 text-white",
    icon: Info,
  },
};

/**
 * APAAR ID Verification module: 12-digit validation, simulated request submission,
 * status tracking, correction instructions, and verification history.
 */
export default function StudentVerificationSection({ student, onUpdated }) {
  const { user } = useAuth();
  const [apaarInput, setApaarInput] = useState(student.apaarId || "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const verification = student.apaarVerification || {
    status: "Not Submitted",
    history: [],
    correctionNote: "",
  };
  const currentStyle = statusStyles[verification.status] || statusStyles["Not Submitted"];
  const StatusIcon = currentStyle.icon;

  const handleInputChange = (e) => {
    const val = e.target.value;
    setApaarInput(val);
    setError(val && !isValidApaar(val) ? "APAAR ID must be exactly 12 numeric digits" : "");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidApaar(apaarInput)) {
      setError("APAAR ID must be exactly 12 numeric digits");
      return;
    }
    setSubmitting(true);
    try {
      await apaarApi.submitApaarVerification(student.id, apaarInput, user);
      toast.success("Simulated APAAR verification request submitted");
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateStatus = async (nextStatus) => {
    setSubmitting(true);
    try {
      await apaarApi.simulateApaarStatus(
        student.id,
        nextStatus,
        nextStatus === "Action Required"
          ? "Please confirm middle name spelling matches Class 12 certificate and re-submit."
          : nextStatus === "Rejected"
            ? "Enrollment number mismatch in simulated demo review."
            : "",
        user
      );
      toast.success(`Demo verification status set to ${nextStatus}`);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not simulate status");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Prototype Disclaimer */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
        <div>
          <strong className="font-bold">Demo / Simulated Verification:</strong> Format validation and status checks below demonstrate the end-to-end hackathon workflow and do not connect to live government APAAR servers.
        </div>
      </div>

      {/* Current Request Status Banner */}
      <div className={`rounded-xl border p-5 ${currentStyle.box}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <StatusIcon className="h-6 w-6 shrink-0" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                Current APAAR Request Status
              </p>
              <div className="mt-1 flex items-center gap-2.5">
                <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${currentStyle.pill}`}>
                  {verification.status}
                </span>
                <span className="font-mono text-xs font-semibold">
                  ID: {maskApaarId(student.apaarId)}
                </span>
              </div>
            </div>
          </div>

          {verification.submittedAt && (
            <span className="text-xs opacity-80">
              Last updated: {formatDateTime(verification.reviewedAt || verification.submittedAt)}
            </span>
          )}
        </div>

        {verification.correctionNote && (
          <div className="mt-4 rounded-lg border border-current/20 bg-white/70 px-3.5 py-2.5 text-xs font-medium">
            <strong>Correction Instructions:</strong> {verification.correctionNote}
          </div>
        )}
      </div>

      {/* Submit / Re-submit APAAR ID */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-blue-700" />
          <h3 className="text-base font-bold text-slate-900">
            Enter or Update APAAR ID for Verification
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Validates 12-digit numeric format before creating a simulated verification request.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="flex-1">
            <input
              type="text"
              maxLength={12}
              inputMode="numeric"
              required
              value={apaarInput}
              onChange={handleInputChange}
              placeholder="Enter 12-digit APAAR ID (e.g. 901234567890)"
              className={`w-full rounded-lg border px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                error
                  ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
                  : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/20"
              }`}
            />
            {error && <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
          </div>

          <button
            type="submit"
            disabled={submitting || Boolean(error)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {submitting ? "Submitting..." : "Submit Verification"}
          </button>
        </div>

        {/* Hackathon Demo Review Simulator Controls */}
        <div className="mt-5 border-t border-slate-100 pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Demo Status Simulator (For Judge Walkthrough)
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {["Pending", "Verified", "Action Required", "Rejected"].map((st) => (
              <button
                key={st}
                type="button"
                disabled={submitting}
                onClick={() => handleSimulateStatus(st)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
              >
                Simulate {st}
              </button>
            ))}
          </div>
        </div>
      </form>

      {/* Verification History */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h3 className="text-base font-bold text-slate-900">
          APAAR Verification History
        </h3>
        {(verification.history || []).length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">
            No verification requests submitted yet.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {verification.history.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                    {entry.status}
                  </span>
                  <p className="mt-1 text-xs text-slate-600">{entry.note}</p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">
                  {formatDateTime(entry.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
