import { useEffect, useMemo, useRef, useState } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  Eye,
  FileDown,
  Lock,
  CheckCircle2,
  Info,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import ReadinessBreakdownModal from "../intelligence/ReadinessBreakdownModal";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { escapeCsvCell, formatDateTime } from "../../utils/apaar";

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

function getReadinessBadge(inst) {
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
      label: "Needs Remediation",
      cls: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  if (inst.status === "pending" || inst.pendingActionsCount > 0) {
    return {
      label: "Moderate Gaps",
      cls: "bg-amber-50 text-amber-700 border-amber-200",
    };
  }
  return {
    label: "Not Assessed",
    cls: "bg-slate-100 text-slate-700 border-slate-200",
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
  globalAuditLogs = [],
  consentEvents = [],
  dataScope = "all",
  onUpdated,
}) {
  const { user } = useAuth();
  const [complianceRefreshKey, setComplianceRefreshKey] = useState(0);
  const [complianceState, setComplianceState] = useState({
    key: "",
    data: null,
    error: "",
  });
  const [auditTab, setAuditTab] = useState("scoped"); // "scoped" | "global"
  const [selectedBreakdownRow, setSelectedBreakdownRow] = useState(null);
  const complianceReqRef = useRef(0);

  const complianceKey = `${dataScope}:${complianceRefreshKey}`;
  const liveCompliance = complianceState.data;
  const complianceLoading = complianceState.key !== complianceKey;
  const complianceError = complianceState.key === complianceKey ? complianceState.error : "";

  const loadComplianceSummary = () => {
    setComplianceRefreshKey((k) => k + 1);
  };

  useEffect(() => {
    const reqId = ++complianceReqRef.current;
    let cancelled = false;
    apaarApi
      .getComplianceSummary({ scope: dataScope })
      .then((res) => {
        if (cancelled || reqId !== complianceReqRef.current) return;
        setComplianceState({ key: complianceKey, data: res, error: "" });
      })
      .catch((err) => {
        if (cancelled || reqId !== complianceReqRef.current) return;
        setComplianceState((prev) => ({
          key: complianceKey,
          data: prev.data,
          error:
            err?.response?.data?.message ||
            err?.message ||
            "Could not load backend readiness index",
        }));
      });
    return () => {
      cancelled = true;
    };
  }, [dataScope, complianceKey]);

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
          : null;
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
        earnedPoints: serverRow?.earnedPoints ?? 0,
        applicableMaxPoints: serverRow?.applicableMaxPoints ?? 0,
        formulaVersion: serverRow?.formulaVersion || liveCompliance?.formulaVersion || "compliance-v2.0",
        pillarDetails: serverRow?.pillarDetails || [],
        remediationChecklist: serverRow?.remediationChecklist || [],
        institutionRiskScore: serverRow?.institutionRiskScore ?? 0,
        institutionRiskCategory: serverRow?.institutionRiskCategory || "Low",
        disclaimers: serverRow?.disclaimers || liveCompliance?.disclaimers || null,
        hasGradingScale: serverRow?.pillars?.academicConfig?.hasGradingScale ?? null,
        hasDefaultCredits: serverRow?.pillars?.academicConfig?.hasDefaultCredits ?? null,
        seatConfigStatus:
          serverRow?.seatConfigStatus ||
          serverRow?.pillars?.seatIntakeGovernance?.seatConfigStatus ||
          "Not Configured",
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
        zeroLabel: "Clear (0)",
        activeTone: "text-amber-800 bg-amber-50 border-amber-200",
      },
      {
        label: "Potential Duplicate Identifiers",
        count: duplicateFlagged,
        zeroLabel: "Clear (0)",
        activeTone: "text-rose-700 bg-rose-50 border-rose-200",
      },
      {
        label: "Documents Needing Correction",
        count: docsCorrection,
        zeroLabel: "Clear (0)",
        activeTone: "text-rose-700 bg-rose-50 border-rose-200",
      },
      {
        label: "Documents Awaiting Review",
        count: docsPending,
        zeroLabel: "Clear (0)",
        activeTone: "text-[#0F254A] bg-[#E8F0FC] border-[#C7D8F4]",
      },
    ];
  }, [students, documents]);

  const scopedSensitiveEvents = useMemo(
    () => auditLogs.filter((l) => SENSITIVE_ACTIONS.has(l.action)).slice(0, 8),
    [auditLogs]
  );
  const globalSensitiveEvents = useMemo(
    () => globalAuditLogs.filter((l) => SENSITIVE_ACTIONS.has(l.action)).slice(0, 8),
    [globalAuditLogs]
  );
  const sensitiveEvents =
    auditTab === "global" ? globalSensitiveEvents : scopedSensitiveEvents;

  const handleExportCompliance = async () => {
    const headers = [
      "Institution",
      "Code",
      "PortalStatus",
      "ReadinessIndex",
      "ReadinessPoints",
      "Students",
      "VerificationCompletionPct",
      "GradingConfigured",
      "DefaultCreditsConfigured",
      "SeatConfigStatus",
      "OpenCritHighAlerts",
      "DocumentsSubmitted",
      "PendingActions",
      "GovernanceReadinessBand",
      "OfficialApisConnected",
    ];
    const rows = complianceRows.map((r) => [
      escapeCsvCell(r.name),
      escapeCsvCell(r.code),
      escapeCsvCell(r.status),
      escapeCsvCell(r.complianceScore !== null ? r.complianceScore : "N/A"),
      escapeCsvCell(r.applicableMaxPoints > 0 ? `${r.earnedPoints}/${r.applicableMaxPoints}` : "N/A"),
      escapeCsvCell(r.studentsCount),
      escapeCsvCell(r.verifiedPct !== null ? `${r.verifiedPct}%` : "N/A (No Students)"),
      escapeCsvCell(r.hasGradingScale === null ? "N/A" : r.hasGradingScale ? "Yes" : "No"),
      escapeCsvCell(r.hasDefaultCredits === null ? "N/A" : r.hasDefaultCredits ? "Yes" : "No"),
      escapeCsvCell(r.seatConfigStatus),
      escapeCsvCell(r.openCritHighAlerts ?? 0),
      escapeCsvCell(r.docsSubmitted),
      escapeCsvCell(r.pendingActionsCount),
      escapeCsvCell(getReadinessBadge(r).label),
      escapeCsvCell("No (Official APAAR/AICTE APIs Disconnected)"),
    ]);
    const csv = [headers.map(escapeCsvCell).join(","), ...rows.map((row) => row.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `eduraksh-governance-readiness-${dataScope}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    await apaarApi.logAdminExport(
      "CSV",
      `Institutional Governance Readiness Summary (${dataScope})`,
      user,
      dataScope
    );
    toast.success("Governance readiness summary exported (logged to Audit Trail)");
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
      header: "Governance Readiness Index",
      key: "complianceScore",
      render: (row) => {
        if (complianceLoading && row.complianceScore === null) {
          return <span className="text-xs text-slate-400">Loading...</span>;
        }
        return row.complianceScore !== null ? (
          <div className="text-xs">
            <div className="flex items-center gap-1.5">
              <p className="font-extrabold text-[#0F254A]">
                {row.complianceScore}/100
              </p>
              <button
                type="button"
                onClick={() => setSelectedBreakdownRow(row)}
                className="inline-flex items-center gap-0.5 rounded-full border border-blue-200 bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
              >
                <Info className="h-2.5 w-2.5" />
                Breakdown
              </button>
            </div>
            <p className="mt-0.5 text-[10.5px] text-slate-500">
              {row.earnedPoints}/{row.applicableMaxPoints} pts · {row.seatConfigStatus}
            </p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Not Assessed</span>
        );
      },
    },
    {
      header: "Verification Rate",
      key: "verifiedPct",
      render: (row) => {
        const hasStudents = row.verifiedPct !== null && row.studentsCount > 0;
        return (
          <div className="min-w-[120px]">
            <div className="mb-1 flex justify-between gap-2 text-xs">
              <span className="font-bold text-[#0B1D3A]">
                {hasStudents ? `${row.verifiedPct}%` : "N/A (No Students)"}
              </span>
              <span className="text-slate-500">{row.studentsCount} students</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e6efe9]">
              <div
                className="h-full rounded-full bg-[#1D4ED8]"
                style={{ width: `${hasStudents ? row.verifiedPct : 0}%` }}
              />
            </div>
          </div>
        );
      },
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
      header: "Readiness Band",
      key: "compliance",
      render: (row) => {
        const badge = getReadinessBadge(row);
        return (
          <div className="space-y-0.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
            >
              {badge.label}
            </span>
            <p className="text-[9.5px] text-slate-400">Official API: Not Connected</p>
          </div>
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
            Portal operational readiness &amp; consent monitoring ({liveCompliance?.formulaVersion || "compliance-v2.0"}). Official APAAR, DigiLocker, NAD, and AICTE APIs are not connected.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCompliance}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0F254A] px-5 py-2.5 text-xs font-extrabold text-[#93C5FD] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1E40AF]"
        >
          <FileDown className="h-3.5 w-3.5" />
          Export Readiness Summary
        </button>
      </div>

      {complianceError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          <span>Readiness telemetry error: {complianceError}</span>
          <button
            type="button"
            onClick={loadComplianceSummary}
            className="inline-flex items-center gap-1 rounded-full bg-rose-700 px-3 py-1 text-[11px] font-bold text-white"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {/* Incomplete records & pending actions summary */}
      <div className="animate-bento-in stagger-1 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {incompleteSummary.map((item) => {
          const isUnavailable = item.count === null || item.count === undefined;
          const isClear = !isUnavailable && item.count === 0;
          const badgeTone = isUnavailable
            ? "text-slate-600 bg-slate-100 border-slate-200"
            : isClear
              ? "text-emerald-700 bg-emerald-50 border-emerald-200"
              : item.activeTone;
          return (
            <div
              key={item.label}
              className="v22-card rounded-3xl p-4 hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeTone}`}
                >
                  {isUnavailable ? (
                    <>Unavailable</>
                  ) : isClear ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> {item.zeroLabel}
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-3 w-3" /> Attention
                    </>
                  )}
                </span>
                <span className="text-3xl font-black text-[#0B1D3A]">
                  {isUnavailable ? "—" : item.count}
                </span>
              </div>
              <p className="mt-2.5 text-xs font-bold text-[#0B1D3A]">
                {item.label}
              </p>
            </div>
          );
        })}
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E2ECFB] text-[#0F254A]">
                <Eye className="h-4 w-4" />
              </span>
              <h3 className="text-base font-extrabold text-[#0B1D3A]">
                Sensitive Record Access &amp; Governance Log
              </h3>
            </div>
            {globalAuditLogs.length > 0 && (
              <div className="inline-flex rounded-full bg-[#EDF2FA] p-0.5 text-[10.5px] font-bold">
                <button
                  type="button"
                  onClick={() => setAuditTab("scoped")}
                  className={`rounded-full px-2.5 py-0.5 transition ${
                    auditTab === "scoped"
                      ? "bg-[#0F254A] text-[#93C5FD]"
                      : "text-slate-600"
                  }`}
                >
                  {dataScope === "real" ? "Registered Scope" : "Dataset Scoped"} ({scopedSensitiveEvents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAuditTab("global")}
                  className={`rounded-full px-2.5 py-0.5 transition ${
                    auditTab === "global"
                      ? "bg-[#0F254A] text-[#93C5FD]"
                      : "text-slate-600"
                  }`}
                >
                  Platform-Global ({globalSensitiveEvents.length})
                </button>
              </div>
            )}
          </div>
          <div className="mt-3 space-y-2.5">
            {sensitiveEvents.length === 0 ? (
              <p className="text-xs text-slate-500">
                No {auditTab === "global" ? "platform-global" : `${dataScope}-scoped`} sensitive accesses or report exports recorded yet.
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

      <ReadinessBreakdownModal
        isOpen={Boolean(selectedBreakdownRow)}
        onClose={() => setSelectedBreakdownRow(null)}
        instituteRow={selectedBreakdownRow}
        formulaVersion={liveCompliance?.formulaVersion || "compliance-v2.0"}
        disclaimers={liveCompliance?.disclaimers || null}
      />
    </div>
  );
}
