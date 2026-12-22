import { useEffect } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldCheck,
  X,
} from "lucide-react";

/**
 * Accessible Governance Readiness Breakdown modal/drawer that reconciles
 * 100% with backend complianceService.js (`compliance-v2.0`) numerators,
 * denominators, not-applicable rules, and remediation actions.
 */
export default function ReadinessBreakdownModal({
  isOpen,
  onClose,
  instituteRow,
  formulaVersion = "compliance-v2.0",
  disclaimers = null,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !instituteRow) return null;

  const pillars = Array.isArray(instituteRow.pillarDetails)
    ? instituteRow.pillarDetails
    : [];
  const remediation = Array.isArray(instituteRow.remediationChecklist)
    ? instituteRow.remediationChecklist
    : [];
  const score = instituteRow.complianceScore;
  const band = instituteRow.complianceBand || "Not Assessed";
  const earned = instituteRow.earnedPoints ?? 0;
  const maxPts = instituteRow.applicableMaxPoints ?? 0;
  const versionLabel = instituteRow.formulaVersion || formulaVersion;
  const disclaimerText =
    instituteRow.disclaimers?.note ||
    disclaimers?.note ||
    "Internal Institutional Governance Readiness Index (schema & workflow completeness check only). Does NOT represent AI Risk Score or official AICTE, UGC, NAD, or APAAR government accreditation.";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="readiness-modal-title"
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#BFDBFE] bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0F254A] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#93C5FD]">
                <ShieldCheck className="h-3 w-3" />
                {versionLabel}
              </span>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                Not Official Govt Certification
              </span>
            </div>
            <h3
              id="readiness-modal-title"
              className="text-base font-extrabold text-[#0B1D3A] sm:text-lg"
            >
              {instituteRow.instituteName || instituteRow.name} — Governance Readiness Breakdown
            </h3>
            <p className="text-xs text-slate-500">
              {instituteRow.instituteCode || instituteRow.code}
              {instituteRow.state ? ` · ${instituteRow.state}` : ""} · Portal Status:{" "}
              <strong className="text-[#0F254A] uppercase">
                {instituteRow.status || "pending"}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close readiness breakdown"
            className="rounded-full border border-slate-200 p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Authoritative Formula & Total Score Reconciliation */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#C7D8F4] bg-[#EFF6FF] p-3.5">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#1E40AF]">
              Readiness Index
            </p>
            <p className="mt-1 text-2xl font-black text-[#0F254A] tabular-nums">
              {score !== null && score !== undefined ? `${score}/100` : "N/A"}
            </p>
            <p className="text-[11px] font-semibold text-slate-600">{band}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
              Backend Points Formula
            </p>
            <p className="mt-1 text-2xl font-black text-[#0B1D3A] tabular-nums">
              {maxPts > 0 ? `${earned} / ${maxPts}` : "N/A"}
            </p>
            <p className="text-[11px] text-slate-500">
              round({earned}/{maxPts || 0} × 100) · N/A factors excluded
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
              Intelligence Risk Indicator
            </p>
            <p className="mt-1 text-2xl font-black text-[#0B1D3A] tabular-nums">
              {instituteRow.institutionRiskScore ?? 0}/100
            </p>
            <p className="text-[11px] text-slate-500">
              Risk Band: {instituteRow.institutionRiskCategory || "Low"} (separate from readiness)
            </p>
          </div>
        </div>

        {/* Disclaimer Notice */}
        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 text-[11px] text-slate-600">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
          <span>{disclaimerText}</span>
        </div>

        {/* Per-Pillar Breakdown */}
        <div className="mt-4 space-y-2.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#0B1D3A]">
            Factor-by-Factor Breakdown ({pillars.length} Pillars)
          </p>
          {pillars.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
              Detailed factor telemetry is loading or unavailable for this record.
            </p>
          ) : (
            pillars.map((p) => {
              const pct = p.applicable && p.max > 0 ? Math.round((p.earned / p.max) * 100) : 0;
              return (
                <div
                  key={p.key}
                  className="rounded-2xl border border-slate-200/80 bg-[#F8FBFF] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#0B1D3A]">{p.label}</p>
                      <p className="text-[11px] text-slate-500">{p.detail}</p>
                    </div>
                    <div className="text-right">
                      {p.applicable ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-[#0F254A] shadow-2xs ring-1 ring-slate-200 tabular-nums">
                          {p.earned} / {p.max} pts
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-bold text-slate-600">
                          Not Applicable (Excluded)
                        </span>
                      )}
                      <p className="mt-0.5 text-[10px] font-semibold text-slate-500 tabular-nums">
                        {p.applicable
                          ? `Ratio ${p.numerator ?? 0}/${p.denominator ?? 0} (${p.pctLabel || `${pct}%`})`
                          : p.pctLabel || "N/A"}
                      </p>
                    </div>
                  </div>
                  {p.applicable && (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className="h-full rounded-full bg-[#1D4ED8]"
                        style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
                      />
                    </div>
                  )}
                  {Array.isArray(p.missingItems) && p.missingItems.length > 0 && (
                    <p className="mt-1.5 flex items-center gap-1 text-[10.5px] font-semibold text-amber-800">
                      <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" />
                      Missing / Attention: {p.missingItems.join(" · ")}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Remediation Guidance */}
        <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-bold text-[#0F254A]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#1D4ED8]" />
            Actionable Remediation Checklist
          </p>
          {remediation.length === 0 ? (
            <p className="mt-1 text-[11px] text-slate-600">
              All applicable readiness criteria are configured with no pending governance remediation items.
            </p>
          ) : (
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-slate-700">
              {remediation.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
