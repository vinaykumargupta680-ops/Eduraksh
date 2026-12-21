import { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  Eye,
  FileDown,
  Lock,
  CheckCircle2,
} from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime } from "../../utils/apaar";

const SENSITIVE_ACTIONS = new Set([
  "STUDENT_RECORD_ACCESSED",
  "STUDENT_STATUS_UPDATED",
  "DUPLICATE_FLAGGED",
  "DUPLICATE_CLEARED",
  "REPORT_EXPORTED",
  "USER_STATUS_CHANGED",
  "ROLE_USER_ASSIGNED",
  "INSTITUTION_STATUS_UPDATED",
  "ADMIN_VERIFICATION_UPDATED",
  "VERIFICATION_REVIEWED",
  "DOCUMENT_REVIEWED",
  "DEMO_DATABASE_RESET",
  "INTELLIGENCE_ALERT_REVIEWED",
  "INTELLIGENCE_ALERT_ESCALATED",
  "INTELLIGENCE_SCAN_COMPLETED",
  "SEAT_INTAKE_CONFIGURED",
  "SEAT_INTAKE_VERIFICATION_UPDATED",
  "COMPLIANCE_EVIDENCE_EXPORTED",
  "CORRECTION_REQUEST_APPROVED",
  "CORRECTION_REQUEST_REJECTED",
  "UNAUTHORIZED_MODIFICATION_BLOCKED",
  "IDENTITY_MODIFIED_RESET",
  "QR_REVOKED",
]);

function getComplianceBadge(inst) {
  if (inst.complianceScore !== null && inst.complianceScore !== undefined) {
    if (inst.complianceScore < 55 || inst.status === "rejected") {
      return {
        label: inst.complianceBand || "Needs Remediation",
        cls: "bg-rose-50 text-rose-700 border-rose-200",
      };
    }
    if (inst.complianceScore < 80 || inst.status === "pending") {
      return {
        label: inst.complianceBand || "Moderate Gaps",
        cls: "bg-amber-50 text-amber-700 border-amber-200",
      };
    }
    return {
      label: inst.complianceBand || "Strong Readiness",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (inst.status === "rejected" || inst.pendingActionsCount > 1) {
    return {
      label: "Action Required",
      cls: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  if (inst.status === "pending" || inst.pendingActionsCount > 0) {
    return {
      label: "Pending Review",
      cls: "bg-amber-50 text-amber-700 border-amber-200",
    };
  }
  return {
    label: "Compliant",
    cls: "bg-blue-50 text-blue-700 border-blue-200",
  };
}

/**
 * Compliance & Governance Monitoring: institutional submission status,
 * incomplete records / pending actions, sensitive record access log, consent history, and audit-logged export.
 */
export default function AdminComplianceSection({
  institutes = [],
  students = [],
  documents = [],
  auditLogs = [],
  consentEvents = [],
  dataScope = "all",
  onUpdated,
}) {
  const { user } = useAuth();
  const [liveCompliance, setLiveCompliance] = useState(null);

  useEffect(() => {
    let cancelled = false;
    apaarApi
      .getComplianceSummary({ scope: dataScope })
      .then((res) => {
        if (!cancelled) setLiveCompliance(res);
      })
      .catch(() => {
        // Fallback smoothly to dashboard props if compliance call is unavailable
      });
    return () => {
      cancelled = true;
    };
  }, [dataScope]);

  const complianceRows = useMemo(() => {
    const serverMap = new Map(
      (liveCompliance?.rows || []).map((r) => [r.instituteId, r])
    );
    return institutes.map((inst) => {
      const serverRow = serverMap.get(inst.id);
      const instStudents = students.filter((s) => s.instituteId === inst.id);
      const instDocs = documents.filter((d) => d.instituteId === inst.id);
      const unverified = instStudents.filter(
        (s) => s.apaarVerification?.status !== "Verified"
      ).length;
      const flaggedDocs = instDocs.filter(
        (d) => d.status === "Pending Review" || d.status === "Correction Needed"
      ).length;
      const verifiedPct =
        instStudents.length > 0
          ? Math.round(
              ((instStudents.length - unverified) / instStudents.length) * 100
            )
          : 0;
      const missingDocsStudents = instStudents.filter(
        (s) => !s.documents || s.documents.length < 3
      ).length;
      const openAlerts =
        (serverRow?.pillars?.riskAndExcessStanding?.openCritical || 0) +
        (serverRow?.pillars?.riskAndExcessStanding?.openHigh || 0);
      return {
        ...inst,
        verifiedPct,
        docsSubmitted: instDocs.length,
        missingDocsStudents,
        complianceScore: serverRow?.complianceScore ?? null,
        complianceBand: serverRow?.complianceBand ?? "",
        hasGradingScale: serverRow?.pillars?.academicConfig?.hasGradingScale ?? null,
        hasDefaultCredits: serverRow?.pillars?.academicConfig?.hasDefaultCredits ?? null,
        configuredIntakePrograms:
          serverRow?.pillars?.seatIntakeGovernance?.configuredPrograms ?? null,
        openCritHighAlerts: openAlerts,
        pendingActionsCount:
          unverified +
          flaggedDocs +
          openAlerts +
          (inst.status !== "approved" ? 1 : 0),
      };
    });
  }, [institutes, students, documents, liveCompliance]);

  const incompleteSummary = useMemo(() => {
    const unverifiedStudents = students.filter(
      (s) => s.apaarVerification?.status !== "Verified"
    ).length;
    const duplicateFlagged = students.filter((s) => s.potentialDuplicate).length;
    const docsCorrection = documents.filter(
      (d) => d.status === "Correction Needed"
    ).length;
    const docsPending = documents.filter(
      (d) => d.status === "Pending Review"
    ).length;
    return [
      {
        label: "Unverified / Pending APAAR IDs",
        count: unverifiedStudents,
        tone: "text-amber-800 bg-amber-50 border-amber-200",
      },
      {
        label: "Potential Duplicate Identifiers",
        count: duplicateFlagged,
        tone: "text-rose-700 bg-rose-50 border-rose-200",
      },
      {
        label: "Documents Needing Correction",
        count: docsCorrection,
        tone: "text-rose-700 bg-rose-50 border-rose-200",
      },
      {
        label: "Documents Awaiting Review",
        count: docsPending,
        tone: "text-[#0F254A] bg-[#E8F0FC] border-[#C7D8F4]",
      },
    ];
  }, [students, documents]);

  const sensitiveEvents = useMemo(
    () => auditLogs.filter((l) => SENSITIVE_ACTIONS.has(l.action)).slice(0, 8),
    [auditLogs]
  );

  const handleExportCompliance = async () => {
    const headers = [
      "Institution",
      "Code",
      "PortalStatus",
      "ReadinessScore",
      "Students",
      "VerificationCompletionPct",
      "GradingConfigured",
      "DefaultCreditsConfigured",
      "SeatIntakePrograms",
      "OpenCritHighAlerts",
      "DocumentsSubmitted",
      "PendingActions",
      "ComplianceStatus",
    ];
    const rows = complianceRows.map((r) => [
      `"${r.name}"`,
      r.code,
      r.status,
      r.complianceScore ?? "N/A",
      r.studentsCount,
      `${r.verifiedPct}%`,
      r.hasGradingScale === null ? "N/A" : r.hasGradingScale ? "Yes" : "No",
      r.hasDefaultCredits === null ? "N/A" : r.hasDefaultCredits ? "Yes" : "No",
      r.configuredIntakePrograms ?? "N/A",
      r.openCritHighAlerts ?? 0,
      r.docsSubmitted,
      r.pendingActionsCount,
      `"${getComplianceBadge(r).label}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `eduraksh-compliance-summary-${dataScope}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    await apaarApi.logAdminExport("CSV", `Institutional Compliance Summary (${dataScope})`, user);
    toast.success("Compliance summary exported (logged to Audit Trail)");
    onUpdated?.();
  };

  const columns = [
    {
      header: "Institution",
      key: "name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-[11px] text-slate-500">
            {row.code} · {row.state}
          </p>
        </div>
      ),
    },
    {
      header: "Readiness Index",
      key: "complianceScore",
      render: (row) =>
        row.complianceScore !== null ? (
          <div className="text-xs">
            <p className="font-extrabold text-[#0F254A]">{row.complianceScore}/100</p>
            <p className="text-[10.5px] text-slate-500">
              {row.hasGradingScale ? "Grading OK" : "No Scale"} ·{" "}
              {row.configuredIntakePrograms > 0
                ? `${row.configuredIntakePrograms} Intake(s)`
                : "0 Intakes"}
            </p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      header: "Verification Rate",
      key: "verifiedPct",
      render: (row) => (
        <div className="min-w-[110px]">
          <div className="mb-1 flex justify-between text-xs">
            <span className="font-bold text-[#0B1D3A]">{row.verifiedPct}%</span>
            <span className="text-slate-500">{row.studentsCount} students</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e6efe9]">
            <div
              className="h-full rounded-full bg-[#1D4ED8]"
              style={{ width: `${row.verifiedPct}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      header: "Docs & Gaps",
      key: "docsSubmitted",
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-800">{row.docsSubmitted} uploaded</p>
          <p className="text-[11px] text-slate-500">
            {row.missingDocsStudents} student(s) &lt;3 docs
          </p>
        </div>
      ),
    },
    {
      header: "Pending Actions",
      key: "pendingActionsCount",
      render: (row) => (
        <span className="font-bold text-[#0B1D3A]">{row.pendingActionsCount}</span>
      ),
    },
    {
      header: "Compliance",
      key: "compliance",
      render: (row) => {
        const badge = getComplianceBadge(row);
        return (
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
          >
            {badge.label}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="animate-bento-in v22-card flex flex-col gap-3 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h2 className="text-base font-extrabold text-[#0B1D3A] sm:text-lg">
              Compliance &amp; Data Governance
            </h2>
          </div>
          <p className="mt-1 text-xs font-medium text-slate-600">
            Track institution submission completeness, sensitive data access, and student consent history.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCompliance}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0F254A] px-5 py-2.5 text-xs font-extrabold text-[#93C5FD] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1E40AF]"
        >
          <FileDown className="h-3.5 w-3.5" />
          Export Compliance Summary
        </button>
      </div>

      {/* Incomplete records & pending actions summary */}
      <div className="animate-bento-in stagger-1 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {incompleteSummary.map((item) => (
          <div
            key={item.label}
            className="v22-card rounded-3xl p-4 hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${item.tone}`}
              >
                <AlertTriangle className="h-3 w-3" /> Attention
              </span>
              <span className="text-3xl font-black text-[#0B1D3A]">
                {item.count}
              </span>
            </div>
            <p className="mt-2.5 text-xs font-bold text-[#0B1D3A]">
              {item.label}
            </p>
          </div>
        ))}
      </div>

      {/* Institutional Submission Status Table */}
      <div className="animate-bento-in stagger-2 v22-card rounded-3xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-extrabold text-[#0B1D3A]">
            Institutional Submission Status
          </h3>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F0FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F254A]">
            <Lock className="h-3 w-3" /> Permitted Metadata Only
          </span>
        </div>
        <DataTable
          variant="emerald"
          columns={columns}
          data={complianceRows}
          emptyTitle="No institutions enrolled"
          emptyMessage="Compliance metrics appear when institutions register."
        />
      </div>

      {/* Sensitive Access & Student Consent Events */}
      <div className="animate-bento-in stagger-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="v22-card rounded-3xl p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E2ECFB] text-[#0F254A]">
              <Eye className="h-4 w-4" />
            </span>
            <h3 className="text-base font-extrabold text-[#0B1D3A]">
              Sensitive Record Access &amp; Governance Log
            </h3>
          </div>
          <div className="mt-3 space-y-2.5">
            {sensitiveEvents.length === 0 ? (
              <p className="text-xs text-slate-500">
                No sensitive profile accesses or report exports recorded yet.
              </p>
            ) : (
              sensitiveEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="v22-subcard rounded-2xl px-3.5 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-[#E8F0FC] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0F254A]">
                      {ev.action}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(ev.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-800">
                    {ev.actorName} · {ev.target}
                  </p>
                  <p className="text-[11px] text-slate-500">{ev.details}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="v22-card rounded-3xl p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-800">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <h3 className="text-base font-extrabold text-[#0B1D3A]">
              Verification &amp; Student Consent History
            </h3>
          </div>
          <div className="mt-3 space-y-2.5">
            {consentEvents.length === 0 ? (
              <p className="text-xs text-slate-500">No consent events logged yet.</p>
            ) : (
              consentEvents.slice(0, 8).map((ce) => (
                <div
                  key={ce.id}
                  className="v22-subcard rounded-2xl px-3.5 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0B1D3A]">
                      {ce.studentName}
                    </span>
                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                      {ce.decision}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-700">
                    Target: {ce.target}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Permitted Fields: {ce.fieldsShared}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {ce.instituteName} · {formatDateTime(ce.timestamp)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
