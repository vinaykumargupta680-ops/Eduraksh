import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ClipboardList,
  ShieldAlert,
} from "lucide-react";
import toast from "react-hot-toast";
import EmeraldModal from "../common/EmeraldModal";
import { apaarApi } from "../../api/client";

const RISK_BADGE_CLASSES = {
  Critical: "border-rose-200 bg-rose-50 text-rose-800",
  High: "border-orange-200 bg-orange-50 text-orange-800",
  Medium: "border-amber-200 bg-amber-50 text-amber-800",
  Low: "border-slate-200 bg-slate-100 text-slate-700",
};

const STATUS_OPTIONS = [
  "Open",
  "Under Review",
  "Confirmed Issue",
  "False Positive",
  "Resolved",
  "Superseded",
  "Out of Scope",
];

const REASON_CODE_OPTIONS = [
  { value: "", label: "Optional Rationale Category..." },
  { value: "confirmed_duplicate", label: "Confirmed Duplicate / Collision" },
  { value: "legitimate_transfer", label: "Verified Legitimate Campus Transfer" },
  { value: "permitted_dual_enrollment", label: "Permitted Dual Enrollment" },
  { value: "family_shared_contact", label: "Family / Household Shared Contact" },
  { value: "common_name_coincidence", label: "Common Name + DOB Coincidence" },
  { value: "data_entry_typo", label: "Campus Clerical / Data Entry Typo" },
  { value: "intake_reconciled", label: "Seat Intake Reconciled / Renewed" },
  { value: "escalated_for_regulator", label: "Escalated for Regulatory Review" },
  { value: "other", label: "Other (Described in Notes)" },
];

export default function IntelligenceAlertModal({
  alertId,
  isOpen,
  onClose,
  onReviewed,
}) {
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [nextStatus, setNextStatus] = useState("Under Review");
  const [reasonCode, setReasonCode] = useState("");
  const [evidenceSummary, setEvidenceSummary] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [identityDocsChecked, setIdentityDocsChecked] = useState(false);
  const [nodalOfficerVerified, setNodalOfficerVerified] = useState(false);
  const [dualEnrollmentOrTransferChecked, setDualEnrollmentOrTransferChecked] = useState(false);
  const [escalatedToAdmin, setEscalatedToAdmin] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [conflictWarning, setConflictWarning] = useState("");

  useEffect(() => {
    if (!isOpen || !alertId) return undefined;
    let cancelled = false;
    apaarApi
      .getIntelligenceAlertDetail(alertId)
      .then((res) => {
        if (cancelled) return;
        setAlert(res.alert || null);
        setReviews(res.reviews || []);
        setNextStatus(res.alert?.reviewStatus || "Under Review");
        setReasonCode(res.alert?.lastReasonCode || "");
        setEvidenceSummary("");
        setReviewNotes("");
        setIdentityDocsChecked(false);
        setNodalOfficerVerified(false);
        setDualEnrollmentOrTransferChecked(false);
        setEscalatedToAdmin(Boolean(res.alert?.escalatedToAdmin));
        setError("");
        setConflictWarning("");
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || "Could not load alert details");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, alertId]);

  const SENSITIVE_FINAL_STATUSES = [
    "Confirmed Issue",
    "False Positive",
    "Resolved",
    "Superseded",
    "Out of Scope",
  ];
  const isUnchangedReviewSubmission =
    Boolean(alert) &&
    nextStatus === alert.reviewStatus &&
    !(escalatedToAdmin && !alert.escalatedToAdmin) &&
    !reviewNotes.trim() &&
    !evidenceSummary.trim() &&
    reasonCode === (alert.lastReasonCode || "");

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setError("");
    setConflictWarning("");
    const cleanNotes = reviewNotes.trim();
    const cleanEvidence = evidenceSummary.trim();

    if (isUnchangedReviewSubmission) {
      setError(
        `No changes detected: alert is already "${alert.reviewStatus}". Add new reviewer notes or choose a new status.`
      );
      return;
    }

    if (nextStatus === "Under Review" && cleanNotes.length < 5) {
      setError(
        'Meaningful reviewer notes (min 5 chars) are required when marking an alert as "Under Review".'
      );
      return;
    }

    const sensitive = SENSITIVE_FINAL_STATUSES.includes(nextStatus);
    if (sensitive && cleanEvidence.length < 3) {
      setError(
        `Supporting evidence reference (min 3 chars) is required before setting status to ${nextStatus}.`
      );
      return;
    }
    if (sensitive && cleanNotes.length < 5) {
      setError(
        `Review justification notes (min 5 chars) are required for ${nextStatus}.`
      );
      return;
    }

    setSaving(true);
    try {
      const res = await apaarApi.reviewIntelligenceAlert(alert.id, {
        status: nextStatus,
        expectedReviewVersion: Number.isInteger(alert.reviewVersion) ? alert.reviewVersion : 0,
        expectedStatus: alert.reviewStatus,
        reasonCode,
        evidenceSummary: cleanEvidence,
        reviewNotes: cleanNotes,
        checklist: {
          identityDocsChecked,
          nodalOfficerVerified,
          dualEnrollmentOrTransferChecked,
        },
        escalatedToAdmin,
      });
      setAlert(res.alert);
      setReviews((prev) => [res.review, ...prev]);
      setEvidenceSummary("");
      setReviewNotes("");
      setConflictWarning("");
      toast.success(
        escalatedToAdmin && !alert.escalatedToAdmin
          ? `Alert escalated & updated to ${nextStatus}`
          : `Alert updated to ${nextStatus} (logged to audit trail)`
      );
      onReviewed?.();
    } catch (err) {
      const status = err?.response?.status;
      const msg =
        err?.response?.data?.message || err?.message || "Review update failed";
      if (status === 409) {
        setConflictWarning(
          `${msg} Latest authorized alert version has been loaded below while your unsaved draft notes remain intact.`
        );
        try {
          const fresh = await apaarApi.getIntelligenceAlertDetail(alert.id);
          if (fresh?.alert) setAlert(fresh.alert);
          if (Array.isArray(fresh?.reviews)) setReviews(fresh.reviews);
        } catch {
          // Keep existing alert state if background reload fails
        }
        onReviewed?.();
      } else {
        setError(msg);
      }
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <EmeraldModal
      isOpen={isOpen}
      onClose={onClose}
      title={alert?.title || "Intelligence Alert Inspector"}
      subtitle="Explainable rule-based risk analysis · Human review required before adverse action"
      icon={BrainCircuit}
      maxWidth="max-w-3xl"
      disabled={saving}
    >
      {loading && !alert ? (
        <div className="py-10 text-center text-xs text-slate-500">
          Loading explainable risk breakdown...
        </div>
      ) : !alert ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          {error || "Alert details unavailable."}
        </div>
      ) : (
        <div className="space-y-5 text-xs text-slate-700">
          {/* Risk Header Card */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    RISK_BADGE_CLASSES[alert.riskCategory] || RISK_BADGE_CLASSES.Low
                  }`}
                >
                  {alert.riskCategory} Risk · Score {alert.riskScore}/100
                </span>
                <span className="rounded-full bg-[#E4EEFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F254A]">
                  {alert.category}
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  Status: {alert.reviewStatus}
                </span>
                {alert.escalatedToAdmin && (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    Escalated to Admin
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Alert ID: <code>{alert.id}</code> · Version:{" "}
                <strong>v{alert.reviewVersion ?? 0}</strong> · Rule Version:{" "}
                <code>{alert.ruleVersion}</code> · Occurrences:{" "}
                <strong>{alert.occurrenceCount || 1}</strong> · Detected:{" "}
                {alert.detectedAt ? new Date(alert.detectedAt).toLocaleString() : "N/A"}
                {alert.slaDueAt && !SENSITIVE_FINAL_STATUSES.includes(alert.reviewStatus)
                  ? ` · Triage Target: ${new Date(alert.slaDueAt).toLocaleDateString()}`
                  : ""}
              </p>
            </div>
          </div>

          {/* Disclaimer */}
          <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/75 px-3.5 py-2.5 text-[11.5px] text-blue-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
            <span>
              {alert.modelDisclaimer} Official APAAR/NAD &amp; AICTE APIs are not connected;
              risk scores never revoke APAAR verification, QR sharing, or admissions automatically.
            </span>
          </div>

          {/* Human-readable explanation & Recommended Action */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <p className="text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                Explainable Findings
              </p>
              <p className="mt-1.5 leading-relaxed text-slate-800">{alert.explanation}</p>
            </div>
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3.5">
              <p className="text-[10.5px] font-bold tracking-wider text-amber-800 uppercase">
                Recommended Review Action
              </p>
              <p className="mt-1.5 leading-relaxed text-amber-950">
                {alert.recommendedAction}
              </p>
            </div>
          </div>

          {/* Triggered Detection Rules */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#0B1D3A] uppercase">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              Triggered Detection Rules (Capped at 100 · Anti-Double-Counted)
            </p>
            <div className="space-y-2">
              {(alert.triggeredRules || []).map((r, idx) => (
                <div
                  key={`${r.code}-${idx}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {r.label}{" "}
                      <code className="ml-1 text-[10px] text-slate-500">{r.code}</code>
                    </p>
                    {r.detail && (
                      <p className="mt-0.5 text-[11px] text-slate-600">{r.detail}</p>
                    )}
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      Correlation Group: {r.correlationGroup} ·{" "}
                      {r.counted
                        ? "Included in composite risk score"
                        : "Correlated signal deduplicated (not double-counted)"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                      r.counted
                        ? "bg-[#0F254A] text-[#93C5FD]"
                        : "bg-slate-200 text-slate-500 line-through"
                    }`}
                  >
                    +{r.weight}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Masked Evidence References */}
          {(alert.evidenceRefs || []).length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="mb-2 text-[11px] font-bold tracking-wider text-[#0B1D3A] uppercase">
                Masked Evidence References
              </p>
              <div className="space-y-1.5">
                {alert.evidenceRefs.map((ev, i) => (
                  <div
                    key={`${ev.type}-${i}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px]"
                  >
                    <span>
                      <strong className="text-slate-900">{ev.type}</strong> · Ref:{" "}
                      <code>{ev.refId || "N/A"}</code>
                      {ev.maskedApaar ? ` · APAAR: ${ev.maskedApaar}` : ""}
                    </span>
                    <span className="text-slate-600">{ev.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Review Decision Form */}
          <form
            onSubmit={handleSubmitReview}
            className="space-y-3 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/65 p-4"
          >
            <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#0F254A] uppercase">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#1D4ED8]" />
              Human Review &amp; Audit Decision
            </p>

            {conflictWarning && (
              <div
                role="alert"
                className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900"
              >
                {conflictWarning}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[10px] font-bold tracking-wider text-slate-600 uppercase">
                  Review Status
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold tracking-wider text-slate-600 uppercase">
                  Rationale Category
                </label>
                <select
                  value={reasonCode}
                  onChange={(e) => setReasonCode(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
                >
                  {REASON_CODE_OPTIONS.map((opt) => (
                    <option key={opt.value || "none"} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold tracking-wider text-slate-600 uppercase">
                  Supporting Evidence Ref
                </label>
                <input
                  type="text"
                  value={evidenceSummary}
                  onChange={(e) => setEvidenceSummary(e.target.value)}
                  placeholder="e.g. Admission Register #2025-44"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-0.5 text-[11px] font-medium text-slate-700">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={identityDocsChecked}
                  onChange={(e) => setIdentityDocsChecked(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#1D4ED8]"
                />
                Identity Docs Checked
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={nodalOfficerVerified}
                  onChange={(e) => setNodalOfficerVerified(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#1D4ED8]"
                />
                Nodal Officer Confirmed
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={dualEnrollmentOrTransferChecked}
                  onChange={(e) => setDualEnrollmentOrTransferChecked(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#1D4ED8]"
                />
                Transfer / Dual-Enrollment Checked
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-amber-800">
                <input
                  type="checkbox"
                  checked={escalatedToAdmin}
                  onChange={(e) => setEscalatedToAdmin(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-amber-400 text-amber-600"
                />
                Escalate to Platform Admin
              </label>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-bold tracking-wider text-slate-600 uppercase">
                Reviewer Notes (Audit Logged · Required for Under Review &amp; Final Decisions)
              </label>
              <textarea
                rows={2}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Document findings (min 5 chars for Under Review / decisions), false-positive rationale, or follow-up steps..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving || isUnchangedReviewSubmission}
                className="rounded-xl bg-[#0F254A] px-4 py-2 text-xs font-bold text-[#93C5FD] transition hover:bg-[#1D4ED8] hover:text-white disabled:opacity-60"
              >
                {saving ? "Recording Decision..." : "Save Review Decision"}
              </button>
            </div>
          </form>

          {/* Review History */}
          {reviews.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                <ClipboardList className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Review Audit Timeline
              </p>
              <div className="space-y-2">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-[11px]"
                  >
                    <p className="font-semibold text-slate-900">
                      {rev.previousStatus} → {rev.newStatus} ·{" "}
                      <span className="font-normal text-slate-600">
                        {rev.reviewerName} ({rev.reviewerRole})
                      </span>
                      {rev.reasonCode && (
                        <span className="ml-2 rounded-full bg-[#E8F0FC] px-2 py-0.5 text-[10px] font-bold text-[#0F254A]">
                          {rev.reasonCode}
                        </span>
                      )}
                      {rev.escalatedToAdmin && (
                        <span className="ml-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          Escalated
                        </span>
                      )}
                    </p>
                    {rev.evidenceSummary && (
                      <p className="text-slate-600">Evidence: {rev.evidenceSummary}</p>
                    )}
                    {rev.reviewNotes && (
                      <p className="text-slate-700">{rev.reviewNotes}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </EmeraldModal>
  );
}
