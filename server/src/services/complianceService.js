/**
 * Institution-Level Compliance & Governance Readiness Service (Phase 3.5 — compliance-v2.0)
 *
 * Computes deterministic, explainable 0-100 Institutional Governance Readiness metrics
 * with transparent zero-denominator N/A handling, overlapping sanction detection,
 * and separate non-punitive Institution Risk Assessment scores.
 *
 * Never implies official government APAAR/NAD/AICTE accreditation.
 */

import { Document } from "../models/Document.js";
import { Institution } from "../models/Institution.js";
import { IntelligenceAlert } from "../models/IntelligenceAlert.js";
import { SeatIntake } from "../models/SeatIntake.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import {
  buildMongoScopeFilter,
  normalizeDatasetScope,
  resolveEffectiveDatasetScopeMatch,
} from "./datasetScopeService.js";

export const COMPLIANCE_FORMULA_VERSION = "compliance-v2.0";

function normalizeCourseKey(val = "") {
  return String(val || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function datesOverlap(fromA, toA, fromB, toB) {
  const startA = fromA || "0000-01-01";
  const endA = toA || "9999-12-31";
  const startB = fromB || "0000-01-01";
  const endB = toB || "9999-12-31";
  return startA <= endB && startB <= endA;
}

/**
 * Classifies seat intake declarations per course & year into strict, unambiguous statuses
 * and detects conflicting/overlapping sanctions on the same campus + year + course.
 */
export function detectOverlappingSeatIntakes(seatIntakes = []) {
  const conflictIds = new Set();
  const byCourseYear = new Map();

  for (const row of seatIntakes) {
    const key = `${row.instituteId}||${Number(row.academicYear || 0)}||${normalizeCourseKey(row.course)}`;
    if (!byCourseYear.has(key)) byCourseYear.set(key, []);
    byCourseYear.get(key).push(row);
  }

  for (const group of byCourseYear.values()) {
    if (group.length < 2) continue;
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i];
        const b = group[j];
        const brA = normalizeCourseKey(a.branch);
        const brB = normalizeCourseKey(b.branch);
        const branchOverlaps = !brA || !brB || brA === brB;
        if (branchOverlaps && datesOverlap(a.effectiveFrom, a.effectiveTo, b.effectiveFrom, b.effectiveTo)) {
          if (a.id) conflictIds.add(a.id);
          if (b.id) conflictIds.add(b.id);
        }
      }
    }
  }
  return conflictIds;
}

export function classifySeatIntakeStatus(intake, referenceDate = new Date().toISOString().slice(0, 10), conflictIds = new Set()) {
  if (!intake || intake.approvedSeats === null || intake.approvedSeats === undefined) {
    return {
      effectiveWindowStatus: "Not Configured",
      configStatus: "Not Configured",
    };
  }
  const effectiveFrom = String(intake.effectiveFrom || "").trim();
  const effectiveTo = String(intake.effectiveTo || "").trim();
  const hasConflict = Boolean(intake.id && conflictIds.has(intake.id));

  let effectiveWindowStatus = "Not Specified";
  if (effectiveTo && effectiveTo < referenceDate) {
    effectiveWindowStatus = "Expired";
  } else if (effectiveFrom && effectiveFrom > referenceDate) {
    effectiveWindowStatus = "Future Effective Date";
  } else if (effectiveFrom || effectiveTo) {
    effectiveWindowStatus = "Active";
  }

  let configStatus = "Self-Declared / Unverified";
  if (hasConflict) {
    configStatus = "Conflicting or Overlapping Sanctions";
  } else if (effectiveWindowStatus === "Expired") {
    configStatus = "Expired";
  } else if (effectiveWindowStatus === "Future Effective Date") {
    configStatus = "Future Effective Date";
  } else if (intake.verificationStatus === "Verified") {
    configStatus = "Verified and Active";
  }

  return {
    effectiveWindowStatus,
    configStatus,
    hasOverlapConflict: hasConflict,
  };
}

/**
 * Pure compliance evaluator for a single institution with strict zero-denominator N/A handling
 * so UI explanations reconcile 100% with the returned server score.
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
  const conflictIds = detectOverlappingSeatIntakes(instIntakes);

  // Pillar 1 (Weight 20): Portal Approval & Status
  const portalStatus = inst.status || "pending";
  const portalScore =
    portalStatus === "approved" ? 20 : portalStatus === "pending" ? 10 : 0;

  // Pillar 2 (Weight 20): Academic Schema Readiness (gradingConfig.scale + defaultProgramCredits)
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
  const missingAcademicItems = [];
  if (!hasGradingScale) missingAcademicItems.push("gradingConfig.scale");
  if (!hasDefaultCredits) missingAcademicItems.push("defaultProgramCredits");

  // Pillar 3 (Weight 20): Seat Intake Governance (N/A when 0 enrolled programs AND 0 declared intakes)
  const activePrograms = new Map();
  for (const st of linkedStudents) {
    const year = Number(st.admissionYear || 0);
    if (!year) continue;
    const course = normalizeCourseKey(st.course || "Not Provided");
    const branch = normalizeCourseKey(st.branch || "");
    activePrograms.set(`${year}||${course}||${branch}`, { year, course, branch });
  }
  const intakeStatuses = instIntakes.map((si) => ({
    raw: si,
    classified: classifySeatIntakeStatus(si, referenceDate, conflictIds),
  }));
  const configuredProgramsCount = intakeStatuses.length;
  const verifiedActiveCount = intakeStatuses.filter(
    (x) => x.classified.configStatus === "Verified and Active"
  ).length;
  const unverifiedDeclaredCount = intakeStatuses.filter(
    (x) => x.classified.configStatus === "Self-Declared / Unverified"
  ).length;
  const expiredProgramsCount = intakeStatuses.filter(
    (x) => x.classified.configStatus === "Expired"
  ).length;
  const futureProgramsCount = intakeStatuses.filter(
    (x) => x.classified.configStatus === "Future Effective Date"
  ).length;
  const overlappingProgramsCount = intakeStatuses.filter(
    (x) => x.classified.hasOverlapConflict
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
  const seatApplicable = totalEnrolledPrograms > 0 || configuredProgramsCount > 0;
  let seatGovernanceScore = 0;
  if (totalEnrolledPrograms > 0) {
    const coverageRatio = matchedProgramKeys / totalEnrolledPrograms;
    const verifiedRatio =
      configuredProgramsCount > 0 ? verifiedActiveCount / configuredProgramsCount : 0;
    const nonConflictingRatio =
      configuredProgramsCount > 0
        ? Math.max(0, configuredProgramsCount - expiredProgramsCount - overlappingProgramsCount) /
          configuredProgramsCount
        : 0;
    seatGovernanceScore = Math.round(
      coverageRatio * 10 + verifiedRatio * 6 + nonConflictingRatio * 4
    );
  } else if (configuredProgramsCount > 0) {
    seatGovernanceScore = verifiedActiveCount > 0 && overlappingProgramsCount === 0 ? 20 : 12;
  }

  let seatSummaryLabel = "Not Configured";
  if (overlappingProgramsCount > 0) seatSummaryLabel = "Conflicting or Overlapping Sanctions";
  else if (verifiedActiveCount > 0 && matchedProgramKeys >= totalEnrolledPrograms && expiredProgramsCount === 0) {
    seatSummaryLabel = "Verified and Active";
  } else if (expiredProgramsCount > 0 && verifiedActiveCount === 0) seatSummaryLabel = "Expired";
  else if (futureProgramsCount > 0 && verifiedActiveCount === 0) seatSummaryLabel = "Future Effective Date";
  else if (unverifiedDeclaredCount > 0) seatSummaryLabel = "Self-Declared / Unverified";
  else if (totalEnrolledPrograms === 0 && configuredProgramsCount === 0) seatSummaryLabel = "Not Configured";

  // Pillar 4 (Weight 20): Student Identity Readiness & Document Coverage (N/A when 0 linked students!)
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

  const studentReadinessApplicable = linkedStudents.length > 0;
  let studentReadinessScore = 0;
  if (studentReadinessApplicable) {
    const vRatio = verifiedStudentsCount / linkedStudents.length;
    const dRatio = docReadyCount / linkedStudents.length;
    studentReadinessScore = Math.round(vRatio * 14 + dRatio * 6);
  }

  // Pillar 5 (Weight 20): Intelligence Alert & Excess Intake Standing
  const openCritical = activeAlerts.filter((a) => a.riskCategory === "Critical").length;
  const openHigh = activeAlerts.filter((a) => a.riskCategory === "High").length;
  const openMedium = activeAlerts.filter((a) => a.riskCategory === "Medium").length;
  const openLow = activeAlerts.filter((a) => a.riskCategory === "Low").length;
  const excessAlerts = activeAlerts.filter((a) => a.category === "Seat Intake Excess").length;

  const standingDeductions =
    openCritical * 10 + openHigh * 6 + openMedium * 3 + openLow * 1 + excessAlerts * 8;
  const standingScore = Math.max(0, 20 - standingDeductions);

  const pillarList = [
    {
      key: "portalApproval",
      label: "Portal Onboarding Status",
      earned: portalScore,
      max: 20,
      applicable: true,
      numerator: portalStatus === "approved" ? 1 : 0,
      denominator: 1,
      pctLabel: portalStatus === "approved" ? "100%" : portalStatus === "pending" ? "50%" : "0%",
      missingItems: portalStatus !== "approved" ? [`Admin onboarding approval (${portalStatus})`] : [],
      detail: `Institution portal status: ${portalStatus}`,
    },
    {
      key: "academicConfig",
      label: "Academic Grading & Credit Schema",
      earned: academicConfigScore,
      max: 20,
      applicable: true,
      numerator: (hasGradingScale ? 1 : 0) + (hasDefaultCredits ? 1 : 0),
      denominator: 2,
      pctLabel: `${Math.round((((hasGradingScale ? 1 : 0) + (hasDefaultCredits ? 1 : 0)) / 2) * 100)}%`,
      missingItems: missingAcademicItems,
      detail: `${hasGradingScale ? `${inst.gradingConfig.scale}-pt scale set` : "Grading scale missing"} · ${hasDefaultCredits ? `${inst.defaultProgramCredits} default credits` : "Default credits missing"}`,
    },
    {
      key: "seatIntakeGovernance",
      label: "Seat Intake Configuration",
      earned: seatApplicable ? seatGovernanceScore : 0,
      max: seatApplicable ? 20 : 0,
      applicable: seatApplicable,
      numerator: matchedProgramKeys,
      denominator: totalEnrolledPrograms > 0 ? totalEnrolledPrograms : configuredProgramsCount,
      pctLabel: !seatApplicable
        ? "N/A (Not Applicable)"
        : totalEnrolledPrograms > 0
          ? `${Math.round((matchedProgramKeys / totalEnrolledPrograms) * 100)}% covered`
          : `${verifiedActiveCount}/${configuredProgramsCount} verified`,
      missingItems: [
        ...(totalEnrolledPrograms > matchedProgramKeys
          ? [`${totalEnrolledPrograms - matchedProgramKeys} enrolled program(s) unconfigured`]
          : []),
        ...(overlappingProgramsCount > 0 ? [`${overlappingProgramsCount} overlapping sanction(s)`] : []),
        ...(expiredProgramsCount > 0 ? [`${expiredProgramsCount} expired intake sanction(s)`] : []),
      ],
      detail: !seatApplicable
        ? "No active enrolled programs or declared seat intake yet (excluded from readiness denominator)"
        : `${seatSummaryLabel}: ${matchedProgramKeys}/${totalEnrolledPrograms} active programs covered, ${verifiedActiveCount} verified & active`,
    },
    {
      key: "studentIdentityReadiness",
      label: "Student Identity & Document Readiness",
      earned: studentReadinessApplicable ? studentReadinessScore : 0,
      max: studentReadinessApplicable ? 20 : 0,
      applicable: studentReadinessApplicable,
      numerator: verifiedStudentsCount,
      denominator: linkedStudents.length,
      pctLabel: studentReadinessApplicable
        ? `${Math.round((verifiedStudentsCount / linkedStudents.length) * 100)}%`
        : "N/A (No Students)",
      missingItems:
        studentReadinessApplicable && verifiedStudentsCount < linkedStudents.length
          ? [`${linkedStudents.length - verifiedStudentsCount} unverified linked student(s)`]
          : [],
      detail: studentReadinessApplicable
        ? `${verifiedStudentsCount}/${linkedStudents.length} verified · ${docReadyCount}/${linkedStudents.length} with docs`
        : "No linked students yet (excluded from readiness denominator)",
    },
    {
      key: "riskAndExcessStanding",
      label: "Active Alert & Excess Standing",
      earned: standingScore,
      max: 20,
      applicable: true,
      numerator: Math.max(0, 20 - standingDeductions),
      denominator: 20,
      pctLabel: `${Math.round((standingScore / 20) * 100)}%`,
      missingItems:
        openCritical + openHigh + excessAlerts > 0
          ? [`${openCritical} Critical, ${openHigh} High, ${excessAlerts} Excess alerts open`]
          : [],
      detail: `${openCritical} Critical · ${openHigh} High · ${openMedium} Medium · ${excessAlerts} Excess`,
    },
  ];

  const earnedPoints = pillarList.reduce((acc, p) => acc + (p.applicable ? p.earned : 0), 0);
  const applicableMaxPoints = pillarList.reduce((acc, p) => acc + (p.applicable ? p.max : 0), 0);
  const complianceScore =
    applicableMaxPoints > 0 ? Math.round((earnedPoints / applicableMaxPoints) * 100) : null;

  const complianceBand =
    complianceScore === null
      ? "Not Assessed"
      : complianceScore >= 80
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
  if (overlappingProgramsCount > 0) {
    remediationChecklist.push(
      `Resolve ${overlappingProgramsCount} conflicting or overlapping SeatIntake declaration(s).`
    );
  }
  if (totalEnrolledPrograms > matchedProgramKeys) {
    remediationChecklist.push(
      `Declare approved SeatIntake limits for ${totalEnrolledPrograms - matchedProgramKeys} unconfigured enrolled program(s) (missing setup alone is not a violation).`
    );
  }
  if (unverifiedDeclaredCount > 0) {
    remediationChecklist.push(
      `${unverifiedDeclaredCount} self-declared seat intake entry(ies) await Platform Admin verification.`
    );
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
        : overlappingProgramsCount > 0
          ? 25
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
    formulaVersion: COMPLIANCE_FORMULA_VERSION,
    earnedPoints,
    applicableMaxPoints,
    complianceScore,
    complianceBand,
    institutionRiskScore,
    institutionRiskCategory,
    seatConfigStatus: seatSummaryLabel,
    disclaimers: {
      isOfficialGovernmentCertification: false,
      note: "Internal Institutional Governance Readiness Index (operational schema & workflow check only — not official AICTE, UGC, NAD, or APAAR government accreditation).",
    },
    pillars: {
      portalApproval: { score: portalScore, max: 20, applicable: true, status: portalStatus },
      academicConfig: {
        score: academicConfigScore,
        max: 20,
        applicable: true,
        hasGradingScale,
        hasDefaultCredits,
      },
      seatIntakeGovernance: {
        score: seatApplicable ? seatGovernanceScore : 0,
        max: seatApplicable ? 20 : 0,
        applicable: seatApplicable,
        seatConfigStatus: seatSummaryLabel,
        totalEnrolledPrograms,
        configuredPrograms: configuredProgramsCount,
        matchedEnrolledPrograms: matchedProgramKeys,
        verifiedPrograms: verifiedActiveCount,
        unverifiedPrograms: unverifiedDeclaredCount,
        expiredPrograms: expiredProgramsCount,
        futurePrograms: futureProgramsCount,
        overlappingPrograms: overlappingProgramsCount,
      },
      studentIdentityReadiness: {
        score: studentReadinessApplicable ? studentReadinessScore : 0,
        max: studentReadinessApplicable ? 20 : 0,
        applicable: studentReadinessApplicable,
        linkedStudents: linkedStudents.length,
        verifiedStudents: verifiedStudentsCount,
        verificationRatePct: studentReadinessApplicable
          ? Math.round((verifiedStudentsCount / linkedStudents.length) * 100)
          : null,
        studentsWithDocs: docReadyCount,
        totalDocs: instDocs.length,
        pendingDocs: pendingDocsCount,
      },
      riskAndExcessStanding: {
        score: standingScore,
        max: 20,
        applicable: true,
        openCritical,
        openHigh,
        openMedium,
        openLow,
        excessAlerts,
      },
    },
    pillarDetails: pillarList,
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
    : normalizedScope === "synthetic_test"
      ? { isDemo: { $ne: true } }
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

  const [institutions, rawStudents, seatIntakes, activeAlerts, rawUsers] = await Promise.all([
    Institution.find(scopeFilter).sort({ sortOrder: -1 }).lean(),
    Student.find(stuFilter)
      .select(
        "id name email instituteId institutionLinkStatus recordStatus admissionYear course branch dob apaarVerification institutionVerification isDemo dataOrigin"
      )
      .lean(),
    SeatIntake.find(intakeFilter).lean(),
    IntelligenceAlert.find(alertFilter)
      .select("id instituteId relatedInstituteIds crossInstitution riskCategory riskScore category reviewStatus")
      .lean(),
    instituteId
      ? Promise.resolve([])
      : User.find({}).select("id studentId authProviders email isDemo dataOrigin").lean(),
  ]);

  const instMap = new Map(institutions.map((i) => [i.id, i]));
  const userByStu = new Map();
  for (const u of rawUsers) {
    if (u?.studentId) userByStu.set(u.studentId, u);
  }
  const students = instituteId
    ? rawStudents
    : rawStudents.filter((s) =>
        resolveEffectiveDatasetScopeMatch(
          s,
          normalizedScope,
          instMap.get(s.instituteId),
          userByStu.get(s.id)
        )
      );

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

  rows.sort((a, b) => (a.complianceScore ?? -1) - (b.complianceScore ?? -1) || b.institutionRiskScore - a.institutionRiskScore);

  const scoredRows = rows.filter((r) => r.complianceScore !== null);
  const avgComplianceScore =
    scoredRows.length > 0
      ? Math.round(scoredRows.reduce((acc, r) => acc + r.complianceScore, 0) / scoredRows.length)
      : null;
  const avgRiskScore =
    rows.length > 0
      ? Math.round(rows.reduce((acc, r) => acc + r.institutionRiskScore, 0) / rows.length)
      : 0;

  return {
    scope: normalizedScope,
    formulaVersion: COMPLIANCE_FORMULA_VERSION,
    officialApisConnected: false,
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
