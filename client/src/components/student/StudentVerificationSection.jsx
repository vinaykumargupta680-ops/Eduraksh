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
    box: "border-white/70 bg-gradient-to-r from-[#E8F0FC]/75 to-white/65 text-[#0B1D3A] ring-1 ring-blue-950/5 backdrop-blur-md",
    pill: "bg-[#0F254A] text-[#93C5FD]",
    icon: CheckCircle2,
  },
  Pending: {
    box: "border-amber-200 bg-amber-50/80 text-amber-900",
    pill: "bg-amber-500 text-white",
    icon: Clock,
  },
  "Action Required": {
    box: "border-orange-200 bg-orange-50/80 text-orange-900",
    pill: "bg-orange-600 text-white",
    icon: AlertTriangle,
  },
  Rejected: {
    box: "border-red-200 bg-red-50/80 text-red-900",
    pill: "bg-red-600 text-white",
    icon: XCircle,
  },
  "Not Submitted": {
    box: "border-white/65 bg-white/65 text-slate-800 ring-1 ring-blue-950/5 backdrop-blur-md",
    pill: "bg-slate-700 text-white",
    icon: Info,
  },
};

/**
 * APAAR ID Verification view styled in Dashboard V22 mint & forest-emerald theme.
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
  const institutionVerification = student.institutionVerification || {
    status: verification.status || "Not Submitted",
  };
  const officialVerification = student.officialVerification || {
    status: "Not Connected (Simulation Only)",
    mode: "SIMULATED",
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
      toast.success(
        student.isDemo
          ? "Simulated APAAR verification request submitted"
          : "APAAR ID submitted for institution verification"
      );
      onUpdated?.();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Submission failed");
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
    <div className="space-y-4">
      {/* Integration / Prototype Disclaimer Banner */}
      <div className="animate-bento-in flex items-start gap-3 rounded-2xl border border-[#C7D8F4]/80 bg-[#E8F0FC]/70 px-4 py-3 text-xs text-[#0B1D3A] backdrop-blur-md">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F254A]" />
        <div>
          {student.isDemo ? (
            <>
              <strong className="font-bold">Demo / Simulated Verification:</strong> Format validation and status checks below demonstrate the end-to-end hackathon workflow and do not connect to live government APAAR or AICTE servers.
            </>
          ) : (
            <>
              <strong className="font-bold">Official APAAR &amp; AICTE APIs Not Connected:</strong>{" "}
              Identity and APAAR validation in this environment are verified exclusively by your linked institution&apos;s nodal officer. Live government APAAR / NAD and AICTE integrations are not active.
            </>
          )}
        </div>
      </div>

      {/* Current Request Status Card */}
      <div className={`animate-bento-in stagger-1 rounded-3xl border p-6 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md ${currentStyle.box}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F254A] text-[#93C5FD]">
              <StatusIcon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
                APAAR Verification Status (Dual Track)
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${currentStyle.pill}`}>
                  Institution: {institutionVerification.status}
                </span>
                <span className="rounded-full border border-amber-300/70 bg-amber-50 px-3 py-0.5 text-xs font-bold text-amber-900">
                  Official API: {officialVerification.status}
                </span>
                <span className="font-mono text-xs font-semibold">
                  ID: {maskApaarId(student.apaarId)}
                </span>
              </div>
            </div>
          </div>

          {verification.submittedAt && (
            <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200/70">
              Updated {formatDateTime(verification.reviewedAt || verification.submittedAt)}
            </span>
          )}
        </div>

        {verification.correctionNote && (
          <div className="mt-4 rounded-2xl border border-current/15 bg-white/80 px-4 py-3 text-xs font-medium">
            <strong>Correction Instructions:</strong> {verification.correctionNote}
          </div>
        )}
      </div>

      {/* Submit / Re-submit APAAR ID */}
      <form
        onSubmit={handleSubmit}
        className="animate-bento-in stagger-2 v22-card rounded-3xl p-6"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <h3 className="text-base font-extrabold text-[#0B1D3A]">
            Enter or Update APAAR ID for Verification
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {student.isDemo
            ? "Validates 12-digit numeric format before creating a simulated verification request."
            : "Validates 12-digit numeric format and queues your request for linked institution verification (Official APAAR API not connected)."}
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
              className={`w-full rounded-2xl border bg-white/55 px-4 py-2.5 font-mono text-sm text-slate-900 backdrop-blur-xs transition focus:bg-white/90 focus:ring-2 focus:outline-none ${
                error
                  ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
                  : "border-blue-950/15 focus:border-[#0F254A] focus:ring-[#0F254A]/15"
              }`}
            />
            {error && <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
          </div>

          <button
            type="submit"
            disabled={submitting || Boolean(error)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#0F254A] px-6 py-2.5 text-sm font-bold text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {submitting ? "Submitting..." : "Submit Verification"}
          </button>
        </div>

        {/* Demo Status Simulator Pills (Non-student reviewers in Demo mode only) */}
        {student.isDemo && user?.role !== "student" && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Demo Status Simulator (For Judge Walkthrough)
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {["Pending", "Verified", "Action Required", "Rejected"].map((st) => (
                <button
                  key={st}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSimulateStatus(st)}
                  className="rounded-full border border-blue-950/10 bg-[#F3F6FB] px-3.5 py-1.5 text-xs font-semibold text-[#0F254A] transition hover:bg-[#0F254A] hover:text-white disabled:opacity-50"
                >
                  Simulate {st}
                </button>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* Verification History */}
      <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-6">
        <h3 className="text-base font-extrabold text-[#0B1D3A]">
          APAAR Verification History
        </h3>
        {(verification.history || []).length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">
            No verification requests submitted yet.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {verification.history.map((entry) => (
              <div
                key={entry.id}
                className="v22-subcard flex flex-col justify-between gap-2 rounded-2xl px-4 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  <span className="inline-block rounded-full bg-[#E6EFFC] px-2.5 py-0.5 text-xs font-bold text-[#0F254A]">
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
