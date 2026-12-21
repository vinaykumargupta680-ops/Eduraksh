/**
 * Institution-Level Compliance & Governance Readiness Service (Phase 3.0)
 *
 * Computes deterministic, explainable 0-100 Institutional Governance Readiness metrics
 * and Institution Risk Assessment scores without mutating records or triggering
 * automated punitive actions against institutions or students.
 */

import { Document } from "../models/Document.js";
import { Institution } from "../models/Institution.js";
import { IntelligenceAlert } from "../models/IntelligenceAlert.js";
import { SeatIntake } from "../models/SeatIntake.js";
import { Student } from "../models/Student.js";
import { buildMongoScopeFilter, normalizeDatasetScope } from "./datasetScopeService.js";

function normalizeCourseKey(val = "") {
  return String(val || "").trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Pure compliance evaluator for a single institution across 5 transparent 20-pt pillars.
 * Completely separate from student identity fraud scores and never invents official accreditation.
 */
export function evaluateInstitutionCompliance({
  institution,
  students = [],
  documents = [],
  seatIntakes = [],
  activeAlerts = [],
  referenceDate = new Date().toISOString().slice(0, 10),
} = {}) {
  const inst = institution || {};
  const linkedStudents = students.filter(
    (s) => s.instituteId === inst.id && s.institutionLinkStatus === "linked" && s.recordStatus !== "Inactive"
  );
  const allInstStudents = students.filter((s) => s.instituteId === inst.id);
  const instStudentIds = new Set(allInstStudents.map((s) => s.id));
  const instDocs = documents.filter(
    (d) => d.instituteId === inst.id || instStudentIds.has(d.studentId)
  );
  const instIntakes = seatIntakes.filter((si) => si.instituteId === inst.id);

  // Pillar 1 (20 pts): Portal Approval & Status
  const portalStatus = inst.status || "pending";
  const portalScore =
    portalStatus === "approved" ? 20 : portalStatus === "pending" ? 10 : 0;

  // Pillar 2 (20 pts): Academic Schema Readiness (gradingConfig.scale + defaultProgramCredits)
  const hasGradingScale = Boolean(
    inst.gradingConfig &&
      typeof inst.gradingConfig === "object" &&
      Number.isFinite(Number(inst.gradingConfig.scale)) &&
      Number(inst.gradingConfig.scale) > 0
  );
  const hasDefaultCredits =
    Number.isFinite(Number(inst.defaultProgramCredits)) &&
    Number(inst.defaultProgramCredits) > 0;
  const academicConfigScore = (hasGradingScale ? 10 : 0) + (hasDefaultCredits ? 10 : 0);

  // Pillar 3 (20 pts): Seat Intake Declaration & Active Sanction Governance
  const activePrograms = new Map();
  for (const st of linkedStudents) {
    const year = Number(st.admissionYear || 0);
    if (!year) continue;
    const course = normalizeCourseKey(st.course || "Not Provided");
    const branch = normalizeCourseKey(st.branch || "");
    activePrograms.set(`${year}||${course}||${branch}`, { year, course, branch });
  }
  const configuredProgramsCount = instIntakes.length;
  const verifiedProgramsCount = instIntakes.filter(
    (i) => i.verificationStatus === "Verified"
  ).length;
  const expiredProgramsCount = instIntakes.filter(
    (i) => i.effectiveTo && String(i.effectiveTo).trim() && String(i.effectiveTo).trim() < referenceDate
  ).length;

  let matchedProgramKeys = 0;
  for (const [, prog] of activePrograms.entries()) {
    const hasMatch = instIntakes.some((intake) => {
      if (Number(intake.academicYear || 0) !== prog.year) return false;
      if (normalizeCourseKey(intake.course) !== prog.course) return false;
      const nb = normalizeCourseKey(intake.branch);
      return !nb || nb === prog.branch;
    });
    if (hasMatch) matchedProgramKeys++;
  }

  const totalEnrolledPrograms = activePrograms.size;
  let seatGovernanceScore = 10; // baseline when 0 active linked programs yet
  if (totalEnrolledPrograms > 0) {
    const coverageRatio = matchedProgramKeys / totalEnrolledPrograms;
    const verifiedRatio =
      configuredProgramsCount > 0 ? verifiedProgramsCount / configuredProgramsCount : 0;
    const activeWindowRatio =
      configuredProgramsCount > 0
        ? Math.max(0, configuredProgramsCount - expiredProgramsCount) / configuredProgramsCount
        : 0;
    seatGovernanceScore = Math.round(
      coverageRatio * 10 + verifiedRatio * 6 + activeWindowRatio * 4
    );
  } else if (configuredProgramsCount > 0) {
    seatGovernanceScore = verifiedProgramsCount > 0 ? 20 : 14;
  }

  // Pillar 4 (20 pts): Student Identity Verification & Document Coverage
  const docsByStudent = new Map();
  for (const d of instDocs) {
    docsByStudent.set(d.studentId, (docsByStudent.get(d.studentId) || 0) + 1);
  }
  const verifiedStudentsCount = linkedStudents.filter(
    (s) =>
      (s.institutionVerification?.status || s.apaarVerification?.status) === "Verified"
  ).length;
  const docReadyCount = linkedStudents.filter(
    (s) => (docsByStudent.get(s.id) || 0) >= 1
  ).length;
  const pendingDocsCount = instDocs.filter((d) =>
    ["Pending Review", "Correction Needed"].includes(d.status)
  ).length;

  let studentReadinessScore = 10;
  if (linkedStudents.length > 0) {
    const vRatio = verifiedStudentsCount / linkedStudents.length;
    const dRatio = docReadyCount / linkedStudents.length;
    studentReadinessScore = Math.round(vRatio * 14 + dRatio * 6);
  }

  // Pillar 5 (20 pts): Intelligence Alert & Excess Intake Standing
  const openCritical = activeAlerts.filter((a) => a.riskCategory === "Critical").length;
  const openHigh = activeAlerts.filter((a) => a.riskCategory === "High").length;
  const openMedium = activeAlerts.filter((a) => a.riskCategory === "Medium").length;
  const openLow = activeAlerts.filter((a) => a.riskCategory === "Low").length;
  const excessAlerts = activeAlerts.filter((a) => a.category === "Seat Intake Excess").length;

  const standingDeductions =
    openCritical * 10 + openHigh * 6 + openMedium * 3 + openLow * 1 + excessAlerts * 8;
  const standingScore = Math.max(0, 20 - standingDeductions);

  const complianceScore = Math.max(
    0,
    Math.min(
      100,
      portalScore +
        academicConfigScore +
        seatGovernanceScore +
        studentReadinessScore +
        standingScore
    )
  );

  const complianceBand =
    complianceScore >= 80
      ? "Strong Readiness"
      : complianceScore >= 55
        ? "Moderate Gaps"
        : "Needs Remediation";

  const remediationChecklist = [];
  if (portalStatus !== "approved") {
    remediationChecklist.push(`Institution onboarding status is "${portalStatus}" (requires Admin approval).`);
  }
  if (!hasGradingScale) {
    remediationChecklist.push("Configure explicit gradingConfig.scale (4-pt or 10-pt) in Campus Profile.");
  }
  if (!hasDefaultCredits) {
    remediationChecklist.push("Set defaultProgramCredits to track degree progress accurately.");
  }
  if (totalEnrolledPrograms > matchedProgramKeys) {
    remediationChecklist.push(
      `Declare approved SeatIntake limits for ${totalEnrolledPrograms - matchedProgramKeys} unconfigured enrolled program(s).`
    );
  } else if (totalEnrolledPrograms === 0 && configuredProgramsCount === 0) {
    remediationChecklist.push("Configure approved SeatIntake baseline before new admissions open.");
  }
  if (expiredProgramsCount > 0) {
    remediationChecklist.push(`Renew ${expiredProgramsCount} expired SeatIntake approval window(s).`);
  }
  if (openCritical + openHigh > 0) {
    remediationChecklist.push(
      `Review ${openCritical + openHigh} open Critical/High intelligence alert(s) with evidence notes.`
    );
  }
  if (linkedStudents.length > 0 && verifiedStudentsCount < linkedStudents.length) {
    remediationChecklist.push(
      `Complete institutional identity verification for ${linkedStudents.length - verifiedStudentsCount} linked student(s).`
    );
  }

  // Separate Institution Intelligence Risk Score (0-100 risk prioritization, NOT compliance inversion)
  const riskWeights = activeAlerts.map((a) => Number(a.riskScore || 0));
  const peakRiskScore = riskWeights.length > 0 ? Math.max(...riskWeights) : 0;
  const avgAlertRisk =
    riskWeights.length > 0
      ? Math.round(riskWeights.reduce((acc, v) => acc + v, 0) / riskWeights.length)
      : 0;
  const institutionRiskScore = Math.min(
    100,
    Math.round(
      peakRiskScore > 0
        ? peakRiskScore * 0.65 + avgAlertRisk * 0.35
        : expiredProgramsCount > 0
          ? 20
          : 0
    )
  );
  const institutionRiskCategory =
    institutionRiskScore >= 90
      ? "Critical"
      : institutionRiskScore >= 70
        ? "High"
        : institutionRiskScore >= 40
          ? "Medium"
          : "Low";

  return {
    instituteId: inst.id,
    instituteName: inst.name || inst.id,
    instituteCode: inst.code || "",
    state: inst.state || "",
    status: portalStatus,
    aicteStatus: inst.aicteVerification?.status || "Not Connected (Simulation Only)",
    complianceScore,
    complianceBand,
    institutionRiskScore,
    institutionRiskCategory,
    pillars: {
      portalApproval: { score: portalScore, max: 20, status: portalStatus },
      academicConfig: {
        score: academicConfigScore,
        max: 20,
        hasGradingScale,
        hasDefaultCredits,
      },
      seatIntakeGovernance: {
        score: seatGovernanceScore,
        max: 20,
        totalEnrolledPrograms,
        configuredPrograms: configuredProgramsCount,
        matchedEnrolledPrograms: matchedProgramKeys,
        verifiedPrograms: verifiedProgramsCount,
        expiredPrograms: expiredProgramsCount,
      },
      studentIdentityReadiness: {
        score: studentReadinessScore,
        max: 20,
        linkedStudents: linkedStudents.length,
        verifiedStudents: verifiedStudentsCount,
        studentsWithDocs: docReadyCount,
        totalDocs: instDocs.length,
        pendingDocs: pendingDocsCount,
      },
      riskAndExcessStanding: {
        score: standingScore,
        max: 20,
        openCritical,
        openHigh,
        openMedium,
        openLow,
        excessAlerts,
      },
    },
    remediationChecklist,
    isDemo: Boolean(inst.isDemo),
    dataOrigin: inst.dataOrigin || (inst.isDemo ? "demo" : "uncertain"),
  };
}

/**
 * Loads scoped compliance telemetry directly from MongoDB (read-only).
 */
export async function buildComplianceSummary({
  scope = "all",
  instituteId = null,
  includeCrossInstitution = true,
} = {}) {
  const normalizedScope = normalizeDatasetScope(scope);
  const scopeFilter = instituteId ? { id: instituteId } : buildMongoScopeFilter(normalizedScope);
  const stuFilter = instituteId
    ? { instituteId }
    : buildMongoScopeFilter(normalizedScope);
  const intakeFilter = instituteId
    ? { instituteId }
    : buildMongoScopeFilter(normalizedScope);
  const alertFilter = instituteId
    ? {
        ...(includeCrossInstitution
          ? { $or: [{ instituteId }, { relatedInstituteIds: instituteId }] }
          : { instituteId, crossInstitution: false }),
        reviewStatus: {
          $nin: ["False Positive", "Resolved", "Superseded", "Out of Scope"],
        },
      }
    : {
        ...buildMongoScopeFilter(normalizedScope),
        reviewStatus: {
          $nin: ["False Positive", "Resolved", "Superseded", "Out of Scope"],
        },
      };

  const [institutions, students, seatIntakes, activeAlerts] = await Promise.all([
    Institution.find(scopeFilter).sort({ sortOrder: -1 }).lean(),
    Student.find(stuFilter)
      .select(
        "id instituteId institutionLinkStatus recordStatus admissionYear course branch apaarVerification institutionVerification isDemo dataOrigin"
      )
      .lean(),
    SeatIntake.find(intakeFilter).lean(),
    IntelligenceAlert.find(alertFilter)
      .select("id instituteId relatedInstituteIds crossInstitution riskCategory riskScore category reviewStatus")
      .lean(),
  ]);

  const studentIds = students.map((s) => s.id);
  const documents =
    studentIds.length > 0
      ? await Document.find({ studentId: { $in: studentIds } })
          .select("id studentId status")
          .lean()
      : [];

  const rows = institutions.map((inst) => {
    const instAlerts = activeAlerts.filter((a) => {
      if (!includeCrossInstitution && a.crossInstitution) return false;
      return (
        a.instituteId === inst.id ||
        (Array.isArray(a.relatedInstituteIds) && a.relatedInstituteIds.includes(inst.id))
      );
    });
    return evaluateInstitutionCompliance({
      institution: inst,
      students,
      documents,
      seatIntakes,
      activeAlerts: instAlerts,
    });
  });

  rows.sort((a, b) => a.complianceScore - b.complianceScore || b.institutionRiskScore - a.institutionRiskScore);

  const avgComplianceScore =
    rows.length > 0
      ? Math.round(rows.reduce((acc, r) => acc + r.complianceScore, 0) / rows.length)
      : 0;
  const avgRiskScore =
    rows.length > 0
      ? Math.round(rows.reduce((acc, r) => acc + r.institutionRiskScore, 0) / rows.length)
      : 0;

  return {
    scope: normalizedScope,
    totals: {
      institutionsCount: rows.length,
      avgComplianceScore,
      avgRiskScore,
      strongReadinessCount: rows.filter((r) => r.complianceBand === "Strong Readiness").length,
      moderateGapsCount: rows.filter((r) => r.complianceBand === "Moderate Gaps").length,
      needsRemediationCount: rows.filter((r) => r.complianceBand === "Needs Remediation").length,
      missingGradingConfigCount: rows.filter((r) => !r.pillars.academicConfig.hasGradingScale).length,
      missingDefaultCreditsCount: rows.filter((r) => !r.pillars.academicConfig.hasDefaultCredits).length,
      unconfiguredIntakeCampusesCount: rows.filter(
        (r) =>
          r.pillars.seatIntakeGovernance.configuredPrograms === 0 ||
          r.pillars.seatIntakeGovernance.totalEnrolledPrograms >
            r.pillars.seatIntakeGovernance.matchedEnrolledPrograms
      ).length,
    },
    rows,
  };
}
