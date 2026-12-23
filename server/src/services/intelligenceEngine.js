import crypto from "node:crypto";
import mongoose from "mongoose";
import { getIntelligenceProviderStatus } from "../integrations/intelligenceProvider.js";
import { env } from "../config/env.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { AuditLog } from "../models/AuditLog.js";
import { Document } from "../models/Document.js";
import { DuplicateAttempt } from "../models/DuplicateAttempt.js";
import { Institution } from "../models/Institution.js";
import { IntelligenceAlert } from "../models/IntelligenceAlert.js";
import { IntelligenceReview } from "../models/IntelligenceReview.js";
import { IntelligenceScan } from "../models/IntelligenceScan.js";
import { ProfileCorrectionRequest } from "../models/ProfileCorrectionRequest.js";
import { RiskAssessment } from "../models/RiskAssessment.js";
import { RiskTrendSnapshot } from "../models/RiskTrendSnapshot.js";
import { SeatIntake } from "../models/SeatIntake.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import {
  calculateCgpa,
  calculateSgpa,
  createId,
  DEFAULT_GRADE_SCALE,
  isValidApaar,
  maskApaarId,
  normalizeGradingConfig,
  normalizeSemesterKey,
} from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";
import {
  buildPhoneticYearBucketKey,
  classifyDobRelation,
  computeNameSimilarity,
  evaluateAdvancedNameMatch,
  jaroWinklerSimilarity,
  normalizeDob,
  normalizePhoneticName,
  normalizeStudentName,
  tokenOverlapSimilarity,
  toPhoneticToken,
} from "../utils/identityMatcher.js";
import {
  classifySeatIntakeStatus,
  COMPLIANCE_FORMULA_VERSION,
  detectOverlappingSeatIntakes,
  evaluateInstitutionCompliance,
} from "./complianceService.js";
import {
  buildMongoScopeFilter,
  classifyRecordDatasetPartition,
  classifyStudentProvenance,
  normalizeDatasetScope,
  resolveEffectiveDatasetScopeMatch,
  resolveStudentEffectivePartition,
  summarizeDatasetBreakdown,
} from "./datasetScopeService.js";
import { hashApaarId, hasValidIdentitySnapshot } from "./integrityService.js";
import { appendAuditLog } from "./studentService.js";

export {
  classifyDobRelation,
  classifyStudentProvenance,
  computeNameSimilarity,
  evaluateAdvancedNameMatch,
  jaroWinklerSimilarity,
  normalizeDob,
  normalizePhoneticName,
  normalizeStudentName,
  tokenOverlapSimilarity,
};

export const INTELLIGENCE_RULE_VERSION = "2.0.0-rules";
export const MODEL_DISCLAIMER =
  "Explainable rule-based and statistical risk indicator (0-100 prioritization score). Not a trained machine learning model, not a probability of fraud, and not official APAAR/AICTE government verification.";

export const RISK_RULES = {
  CONFLICTING_DUPLICATE_APAAR: {
    code: "CONFLICTING_DUPLICATE_APAAR",
    label: "Conflicting duplicate APAAR submission/identifier",
    weight: 95,
    correlationGroup: "duplicate_identity_core",
    category: "Duplicate Identity",
    recommendedAction:
      "Escalate for manual institutional & Platform Admin identity comparison with official admission registers.",
  },
  EXCESS_APPROVED_SEAT_INTAKE: {
    code: "EXCESS_APPROVED_SEAT_INTAKE",
    label: "Admissions exceed configured approved seat intake",
    weight: 80,
    correlationGroup: "seat_intake_capacity",
    category: "Seat Intake Excess",
    recommendedAction:
      "Verify approved regulatory intake sanction letter and reconcile excess active admissions.",
  },
  INVALID_APAAR_FORMAT: {
    code: "INVALID_APAAR_FORMAT",
    label: "Invalid or synthetic APAAR identifier format",
    weight: 40,
    correlationGroup: "apaar_syntax",
    category: "Suspicious APAAR",
    recommendedAction:
      "Request corrected 12-digit APAAR identifier from student via institutional verification flow.",
  },
  DUPLICATE_ADMISSION: {
    code: "DUPLICATE_ADMISSION",
    label: "Duplicate admission / enrollment identifier",
    weight: 40,
    correlationGroup: "admission_duplication",
    category: "Admission Anomaly",
    recommendedAction:
      "Check campus admission register to confirm whether duplicate enrollment rows represent data-entry duplication.",
  },
  CONFLICTING_PROGRAM_ENROLLMENT: {
    code: "CONFLICTING_PROGRAM_ENROLLMENT",
    label: "Corroborated simultaneous conflicting program enrollment",
    weight: 40,
    correlationGroup: "program_and_contact",
    category: "Duplicate Identity",
    recommendedAction:
      "Review corroborated contact/identity overlap, transfer records, or permitted dual-degree approvals across programs.",
  },
  ADMISSION_SPIKE_ANOMALY: {
    code: "ADMISSION_SPIKE_ANOMALY",
    label: "Statistical surge above historical admission cohort baseline",
    weight: 40,
    correlationGroup: "cohort_spike",
    category: "Admission Anomaly",
    recommendedAction:
      "Review cohort intake batch approvals and bulk CSV upload logs for the flagged admission period.",
  },
  INVALID_ADMISSION_DATE: {
    code: "INVALID_ADMISSION_DATE",
    label: "Invalid or chronologically inconsistent admission/DOB date",
    weight: 35,
    correlationGroup: "admission_chronology",
    category: "Admission Anomaly",
    recommendedAction:
      "Verify date of birth and admission year against matriculation documents.",
  },
  CONFLICTING_IDENTITY_DETAILS: {
    code: "CONFLICTING_IDENTITY_DETAILS",
    label: "Conflicting identity attributes across verification/correction logs",
    weight: 35,
    correlationGroup: "identity_conflict",
    category: "Duplicate Identity",
    recommendedAction:
      "Compare identity correction history and verified institutional records before approving verification.",
  },
  VERIFICATION_STATUS_INCONSISTENCY: {
    code: "VERIFICATION_STATUS_INCONSISTENCY",
    label: "Inconsistent verification status or missing identity snapshot",
    weight: 35,
    correlationGroup: "verification_state",
    category: "Suspicious APAAR",
    recommendedAction:
      "Re-verify institution approval track and ensure a valid approved snapshot exists.",
  },
  REPEATED_REJECTED_SUBMISSIONS: {
    code: "REPEATED_REJECTED_SUBMISSIONS",
    label: "Repeated rejected APAAR/identity submissions",
    weight: 35,
    correlationGroup: "rejected_history",
    category: "Suspicious APAAR",
    recommendedAction:
      "Inspect rejection notes and contact student for documented verification support.",
  },
  SIMILAR_NAME_MATCHING_DOB: {
    code: "SIMILAR_NAME_MATCHING_DOB",
    label: "Similar normalized student name with matching date of birth",
    weight: 30,
    correlationGroup: "duplicate_identity_core",
    category: "Duplicate Identity",
    recommendedAction:
      "Low-risk similarity notice only — confirm manually before assuming records belong to the same student.",
  },
  ACADEMIC_RECORD_INCONSISTENCY: {
    code: "ACADEMIC_RECORD_INCONSISTENCY",
    label: "Academic marks, SGPA, credit, or semester sequence inconsistency",
    weight: 25,
    correlationGroup: "academic_records",
    category: "Academic Inconsistency",
    recommendedAction:
      "Audit semester marksheet entries, grading scale formula, and credit totals with academic office.",
  },
  SHARED_CONTACT_SIGNAL: {
    code: "SHARED_CONTACT_SIGNAL",
    label: "Shared email or mobile number across multiple records (supporting signal)",
    weight: 20,
    correlationGroup: "program_and_contact",
    category: "Duplicate Identity",
    recommendedAction:
      "Verify whether records represent sibling/guardian shared contact or an actual duplicate profile.",
  },
};

// Identity matching helpers are provided by ../utils/identityMatcher.js

export function validateApaarSyntax(apaarId = "") {
  const cleaned = String(apaarId || "").trim();
  if (!cleaned) {
    return { provided: false, formatValid: true, suspiciousPattern: false, reason: "" };
  }
  if (!isValidApaar(cleaned)) {
    return {
      provided: true,
      formatValid: false,
      suspiciousPattern: true,
      reason: "Identifier does not match the mandatory 12-digit numeric APAAR specification.",
    };
  }
  if (/^(\d)\1{11}$/.test(cleaned) || cleaned === "123456789012" || cleaned === "012345678901") {
    return {
      provided: true,
      formatValid: false,
      suspiciousPattern: true,
      reason: "12-digit identifier matches a synthetic sequential/repeated-digit test pattern.",
    };
  }
  return { provided: true, formatValid: true, suspiciousPattern: false, reason: "" };
}

export function deriveRiskCategory(score = 0) {
  const num = Number(score || 0);
  if (num >= 90) return "Critical";
  if (num >= 70) return "High";
  if (num >= 40) return "Medium";
  return "Low";
}

/**
 * Computes deduplicated risk score (0-100) without double-counting correlated signals.
 */
export function calculateRiskScore(signals = []) {
  if (!Array.isArray(signals) || signals.length === 0) {
    return {
      riskScore: 0,
      riskCategory: "Low",
      triggeredRules: [],
    };
  }

  // Deduplicate exact same rule code first, keeping highest weight entry
  const uniqueByCode = new Map();
  for (const sig of signals) {
    const def = RISK_RULES[sig.code] || {};
    const weight = Number(sig.weight ?? def.weight ?? 0);
    const correlationGroup = sig.correlationGroup || def.correlationGroup || sig.code;
    const prev = uniqueByCode.get(sig.code);
    if (!prev || weight > prev.weight) {
      uniqueByCode.set(sig.code, {
        code: sig.code,
        label: sig.label || def.label || sig.code,
        weight,
        correlationGroup,
        detail: sig.detail || "",
        counted: true,
      });
    }
  }

  // Prevent double-counting within the same correlationGroup (keep highest-weight signal per group)
  const bestInGroup = new Map();
  for (const item of uniqueByCode.values()) {
    const existing = bestInGroup.get(item.correlationGroup);
    if (!existing || item.weight > existing.weight) {
      bestInGroup.set(item.correlationGroup, item);
    }
  }

  const countedCodes = new Set([...bestInGroup.values()].map((item) => item.code));
  const triggeredRules = [...uniqueByCode.values()].map((item) => ({
    code: item.code,
    label: item.label,
    weight: item.weight,
    correlationGroup: item.correlationGroup,
    counted: countedCodes.has(item.code),
    detail: item.detail,
  }));

  const rawScore = [...bestInGroup.values()].reduce(
    (sum, item) => sum + Number(item.weight || 0),
    0
  );
  const riskScore = Math.min(100, Math.max(0, Math.round(rawScore)));

  return {
    riskScore,
    riskCategory: deriveRiskCategory(riskScore),
    triggeredRules,
  };
}

function buildSuppressionFingerprint(triggeredRules = [], riskScore = 0, category = "") {
  const codes = triggeredRules
    .map((r) => `${r.code}:${r.weight}`)
    .sort()
    .join("|");
  return crypto
    .createHash("sha256")
    .update(`${codes}#${riskScore}#${category}`)
    .digest("hex");
}

function normalizeCourseKey(val = "") {
  return String(val || "").trim().toLowerCase().replace(/\s+/g, " ");
}

export function normalizePhoneDigits(mobile = "") {
  const digits = String(mobile || "").replace(/\D/g, "");
  if (digits.length < 10) return "";
  return digits.slice(-10);
}

/**
 * Pure Academic Record grading validator:
 * - Validates marks, SGPA, CGPA, grade & credits against configured scale + rounding tolerance.
 * - Supports legitimate 10-point records during institutional grading transitions.
 * - When gradingConfig is missing, reports insufficient_configuration rather than guessing.
 */
export function evaluateAcademicRecordIntegrity(
  records = [],
  instituteGradingConfig = null,
  { studentId = "unknown", instituteId = null, maskedApaar = "Not Submitted", declaredCgpa = null } = {}
) {
  const signals = [];
  const evidenceRefs = [];

  const hasExplicitConfig = Boolean(
    instituteGradingConfig &&
      typeof instituteGradingConfig === "object" &&
      Number.isFinite(Number(instituteGradingConfig.scale))
  );

  if (!hasExplicitConfig) {
    const semCounts = new Map();
    for (const rec of records) {
      const semKey = normalizeSemesterKey(rec.semester);
      semCounts.set(semKey, (semCounts.get(semKey) || 0) + 1);
      const marks = Number(rec.marks);
      const credits = Number(rec.credits);
      if (!Number.isFinite(marks) || marks < 0 || marks > 100 || !Number.isFinite(credits) || credits < 1 || credits > 60) {
        signals.push({
          code: "ACADEMIC_RECORD_INCONSISTENCY",
          detail: `Semester "${rec.semester}" contains out-of-range marks (${marks}) or credits (${credits}).`,
        });
        evidenceRefs.push({
          type: "AcademicRecord",
          refId: rec.id || studentId,
          instituteId,
          maskedApaar,
          detail: `Marks=${marks}, Credits=${credits}`,
        });
      }
    }
    for (const [semKey, cnt] of semCounts.entries()) {
      if (cnt > 1) {
        signals.push({
          code: "ACADEMIC_RECORD_INCONSISTENCY",
          detail: `Duplicate semester records found (${cnt} rows for "${semKey}").`,
        });
      }
    }
    return {
      gradingCheckStatus: "insufficient_configuration",
      signals,
      evidenceRefs,
    };
  }

  const cfg = normalizeGradingConfig(instituteGradingConfig);
  const std10Direct = normalizeGradingConfig({
    scale: 10,
    method: "percentage_direct",
    cgpaMethod: cfg.cgpaMethod,
    passMarks: cfg.passMarks,
    gradeScale: DEFAULT_GRADE_SCALE,
  });
  const std10Points = normalizeGradingConfig({
    scale: 10,
    method: "grade_points",
    cgpaMethod: cfg.cgpaMethod,
    passMarks: cfg.passMarks,
    gradeScale: DEFAULT_GRADE_SCALE,
  });

  const semCounts = new Map();
  let usedTenPointFallback = false;

  for (const rec of records) {
    const semKey = normalizeSemesterKey(rec.semester);
    semCounts.set(semKey, (semCounts.get(semKey) || 0) + 1);

    const marks = Number(rec.marks);
    const sgpa = Number(rec.sgpa);
    const credits = Number(rec.credits);
    const expectedCfg = Number(calculateSgpa(marks, cfg, rec.grade));
    const expected10Dir = Number(calculateSgpa(marks, std10Direct, rec.grade));
    const expected10Pts = Number(calculateSgpa(marks, std10Points, rec.grade));

    const basicInvalid =
      !Number.isFinite(marks) ||
      marks < 0 ||
      marks > 100 ||
      !Number.isFinite(sgpa) ||
      sgpa < 0 ||
      !Number.isFinite(credits) ||
      credits < 1 ||
      credits > 45;

    const tolCfg = cfg.method === "percentage_direct" ? 0.25 : 0.2;
    const matchesConfigured =
      sgpa <= cfg.scale && Math.abs(sgpa - expectedCfg) <= tolCfg;

    const matchesTenPointScale =
      sgpa <= 10 &&
      (Math.abs(sgpa - expected10Dir) <= 0.25 ||
        Math.abs(sgpa - expected10Pts) <= 0.25);

    if (cfg.scale < 10 && matchesTenPointScale) {
      usedTenPointFallback = true;
    }

    const scaleInvalid =
      !basicInvalid &&
      !matchesConfigured &&
      !(cfg.scale < 10 && matchesTenPointScale);

    const resultContradiction =
      !basicInvalid &&
      ((rec.result === "Pass" && marks < cfg.passMarks - 5 && String(rec.grade || "").toUpperCase() === "F") ||
        (rec.result === "Fail" && marks >= cfg.passMarks + 5 && String(rec.grade || "").toUpperCase() !== "F"));

    if (basicInvalid || scaleInvalid || resultContradiction) {
      signals.push({
        code: "ACADEMIC_RECORD_INCONSISTENCY",
        detail: `Semester "${rec.semester}" marks (${marks}), SGPA (${sgpa}), or credits (${credits}) inconsistent with configured ${cfg.scale}-point (${cfg.method}) and 10-point scales.`,
      });
      evidenceRefs.push({
        type: "AcademicRecord",
        refId: rec.id || studentId,
        instituteId,
        maskedApaar,
        detail: `Semester=${rec.semester}, Marks=${marks}, SGPA=${sgpa}, Expected(${cfg.scale}-pt)~${expectedCfg}`,
      });
    }
  }

  for (const [semKey, cnt] of semCounts.entries()) {
    if (cnt > 1) {
      signals.push({
        code: "ACADEMIC_RECORD_INCONSISTENCY",
        detail: `Duplicate semester records found (${cnt} rows for "${semKey}").`,
      });
      evidenceRefs.push({
        type: "AcademicRecordDuplicateSemester",
        refId: studentId,
        instituteId,
        maskedApaar,
        detail: `Duplicate semester: ${semKey} (${cnt} entries)`,
      });
    }
  }

  if (
    declaredCgpa !== null &&
    declaredCgpa !== undefined &&
    !usedTenPointFallback &&
    records.length > 0 &&
    Number.isFinite(Number(declaredCgpa))
  ) {
    const expectedCgpa = Number(calculateCgpa(records, cfg));
    if (Math.abs(Number(declaredCgpa) - expectedCgpa) > 0.35) {
      signals.push({
        code: "ACADEMIC_RECORD_INCONSISTENCY",
        detail: `Declared CGPA (${declaredCgpa}) diverges from credit-weighted semester CGPA (${expectedCgpa}).`,
      });
    }
  }

  return {
    gradingCheckStatus: usedTenPointFallback ? "mixed_configured_and_10pt" : "verified_against_config",
    signals,
    evidenceRefs,
  };
}

/**
 * Pure Phase 2 pairwise identity & program conflict evaluator:
 * - Similar names + matching DOB alone stays Low (30) and never auto-jumps to High (70).
 * - Requires independent corroborating evidence before escalating conflicting program enrollment.
 * - Treats shared email/mobile as supporting evidence (20 Low alone), never conclusive proof.
 * - Accounts for inactive records, legitimate transfers, and permitted dual enrollment.
 * - Distinct syntactically valid APAARs never bypass duplicate identity evaluation.
 */
export function getStudentDatasetPartition(student) {
  if (!student) return "real";
  return classifyRecordDatasetPartition(student);
}

export function resolveAlertReviewVersion(alert) {
  const rv = alert?.reviewVersion;
  return Number.isInteger(rv) && rv >= 1 ? rv : 0;
}

export function serializeIntelligenceAlert(alert) {
  if (!alert) return null;
  return {
    ...alert,
    reviewVersion: resolveAlertReviewVersion(alert),
  };
}

export function evaluatePairSignals(a, b, extraReasonOrOptions = "") {
  if (!a || !b || a.id === b.id) {
    return { signals: [], evidenceRefs: [], crossInstitution: false, sameEnrollmentSameInst: false, sameApaar: false };
  }
  if (getStudentDatasetPartition(a) !== getStudentDatasetPartition(b)) {
    return { signals: [], evidenceRefs: [], crossInstitution: false, sameEnrollmentSameInst: false, sameApaar: false };
  }

  const opts =
    typeof extraReasonOrOptions === "object" && extraReasonOrOptions !== null
      ? extraReasonOrOptions
      : { extraReason: String(extraReasonOrOptions || "") };
  const extraReason = opts.extraReason || "";

  const nameMatch = evaluateAdvancedNameMatch(a.name, b.name, {
    cohortNameFreqMap: opts.cohortNameFreqMap || null,
    cohortSize: Number(opts.cohortSize || 0),
  });
  const sim = nameMatch.compositeSimilarity;
  const dobRel = classifyDobRelation(a.dob, b.dob);
  const dobMatch = dobRel.matched;
  const sameEmail =
    Boolean(a.email && b.email) &&
    String(a.email).trim().toLowerCase() === String(b.email).trim().toLowerCase();
  const mobA = normalizePhoneDigits(a.mobile);
  const mobB = normalizePhoneDigits(b.mobile);
  const sameMobile = Boolean(mobA && mobB && mobA === mobB);
  const hasContactOverlap = sameEmail || sameMobile;

  const sameApaar = Boolean(a.apaarId && b.apaarId && a.apaarId === b.apaarId);
  const sameEnrollmentSameInst =
    Boolean(a.instituteId && b.instituteId && a.enrollmentNo && b.enrollmentNo) &&
    a.instituteId === b.instituteId &&
    String(a.enrollmentNo).trim().toLowerCase() ===
      String(b.enrollmentNo).trim().toLowerCase();
  const crossInstitution = Boolean(
    a.instituteId && b.instituteId && a.instituteId !== b.instituteId
  );

  const legitimateTransferOrDual =
    a.recordStatus === "Inactive" ||
    b.recordStatus === "Inactive" ||
    a.transferStatus === "Transferred" ||
    b.transferStatus === "Transferred" ||
    Boolean(a.permittedDualEnrollment) ||
    Boolean(b.permittedDualEnrollment);

  const signals = [];

  if (sameApaar) {
    signals.push({
      code: "CONFLICTING_DUPLICATE_APAAR",
      detail: `Multiple student accounts reference identical APAAR (${maskApaarId(a.apaarId)}).`,
    });
  }
  if (sameEnrollmentSameInst) {
    signals.push({
      code: "DUPLICATE_ADMISSION",
      detail: `Shared enrollment number ${a.enrollmentNo} inside the same institution.`,
    });
  }
  if (hasContactOverlap) {
    const possibleFamilyMobileOnly =
      sameMobile && !sameEmail && !sameApaar && dobRel.relation === "conflict" && sim < 0.65;
    signals.push({
      code: "SHARED_CONTACT_SIGNAL",
      detail: sameEmail && sameMobile
        ? "Shared email and mobile number across records (supporting indicator only)."
        : sameEmail
          ? "Shared email address across records (supporting indicator only)."
          : possibleFamilyMobileOnly
            ? "Shared mobile number across distinct names and DOBs (possible family/guardian contact; Low priority)."
            : "Shared mobile number across records (supporting indicator only).",
    });
  }

  const nearDobNameAligned =
    (dobRel.relation === "exact" && sim >= 0.84) ||
    (dobRel.relation === "swapped_day_month" && sim >= 0.86) ||
    (dobRel.relation === "single_digit_typo" && sim >= 0.9 && hasContactOverlap);

  if (nearDobNameAligned) {
    const modeNotes = [];
    if (nameMatch.initialAligned) modeNotes.push("initial expansion match");
    else if (nameMatch.phoneticScore >= 0.9 && nameMatch.exactScore < 0.84) {
      modeNotes.push("phonetic transliteration match");
    }
    if (dobRel.relation === "swapped_day_month") modeNotes.push("swapped DOB day/month");
    if (dobRel.relation === "single_digit_typo") modeNotes.push("near-DOB typo");
    if (nameMatch.commonNameGuard) {
      modeNotes.push(`common-name frequency guard (${nameMatch.normalizedNameFreq} cohort matches)`);
    }
    signals.push({
      code: "SIMILAR_NAME_MATCHING_DOB",
      detail: `Identity name similarity ${(sim * 100).toFixed(0)}% (${dobRel.detail}${modeNotes.length > 0 ? ` · ${modeNotes.join(", ")}` : ""}).`,
    });
  }

  // Conflicting simultaneous program escalation REQUIRES independent corroboration AND false-positive damping checks
  const firstTokA = normalizeStudentName(a.name).split(" ")[0] || "";
  const firstTokB = normalizeStudentName(b.name).split(" ")[0] || "";
  const distinctFirstTokens =
    firstTokA &&
    firstTokB &&
    !nameMatch.initialAligned &&
    jaroWinklerSimilarity(firstTokA, firstTokB) < 0.72 &&
    jaroWinklerSimilarity(toPhoneticToken(firstTokA), toPhoneticToken(firstTokB)) < 0.75;

  const householdTwinGuard =
    !sameApaar &&
    !sameEnrollmentSameInst &&
    !sameEmail &&
    sameMobile &&
    (sim < 0.84 || distinctFirstTokens);
  const hasIndependentCorroboration =
    sameApaar ||
    sameEnrollmentSameInst ||
    (!householdTwinGuard &&
      hasContactOverlap &&
      (dobMatch || sim >= 0.78 || (dobRel.relation === "single_digit_typo" && sim >= 0.85)));

  if (
    !legitimateTransferOrDual &&
    hasIndependentCorroboration &&
    Number(a.admissionYear || 0) > 0 &&
    Number(a.admissionYear || 0) === Number(b.admissionYear || 0) &&
    (crossInstitution ||
      normalizeCourseKey(a.course) !== normalizeCourseKey(b.course) ||
      normalizeCourseKey(a.branch) !== normalizeCourseKey(b.branch))
  ) {
    signals.push({
      code: "CONFLICTING_PROGRAM_ENROLLMENT",
      detail: `Corroborated identity overlap across active programs (${a.course || "Unknown"} vs ${b.course || "Unknown"}) in admission year ${a.admissionYear}.`,
    });
  }

  if (signals.length === 0) {
    return {
      signals: [],
      evidenceRefs: [],
      crossInstitution,
      sameEnrollmentSameInst,
      sameApaar,
      matchBreakdown: {
        exactNameScore: nameMatch.exactScore,
        phoneticNameScore: nameMatch.phoneticScore,
        initialAligned: nameMatch.initialAligned,
        compositeSimilarity: sim,
        dobRelation: dobRel.relation,
        commonNameGuard: nameMatch.commonNameGuard,
      },
    };
  }

  const evidenceRefs = [
    {
      type: "StudentRecord",
      refId: a.id,
      instituteId: a.instituteId || null,
      maskedApaar: a.apaarId ? maskApaarId(a.apaarId) : "Not Submitted",
      detail: `Program: ${a.course || "Not Provided"} · Year: ${a.admissionYear || "N/A"}`,
    },
    {
      type: "StudentRecord",
      refId: b.id,
      instituteId: b.instituteId || null,
      maskedApaar: b.apaarId ? maskApaarId(b.apaarId) : "Not Submitted",
      detail: `Program: ${b.course || "Not Provided"} · Year: ${b.admissionYear || "N/A"}${extraReason ? ` · ${extraReason}` : ""}`,
    },
    {
      type: "IdentityMatchBreakdown",
      refId: `${a.id}:${b.id}`,
      instituteId: crossInstitution ? null : a.instituteId || null,
      maskedApaar: "",
      detail: `Composite=${Math.round(sim * 100)}% (Exact=${Math.round(nameMatch.exactScore * 100)}%, Phonetic=${Math.round(nameMatch.phoneticScore * 100)}%, Initial=${nameMatch.initialAligned ? "Yes" : "No"}) · DOB=${dobRel.relation} · CommonNameGuard=${nameMatch.commonNameGuard ? "Active" : "No"}`,
    },
  ];

  return {
    signals,
    evidenceRefs,
    crossInstitution,
    sameEnrollmentSameInst,
    sameApaar,
    matchBreakdown: {
      exactNameScore: nameMatch.exactScore,
      phoneticNameScore: nameMatch.phoneticScore,
      initialAligned: nameMatch.initialAligned,
      compositeSimilarity: sim,
      dobRelation: dobRel.relation,
      commonNameGuard: nameMatch.commonNameGuard,
    },
  };
}

/**
 * Compares approved seat intake entries against actual active linked admissions.
 * Never invents approved intake figures; unconfigured programs explicitly display Not Configured.
 */
export function computeSeatIntakeAnalysis({
  students = [],
  seatIntakes = [],
  institutionsMap = new Map(),
  academicYearFilter = null,
  instituteFilter = null,
  referenceDate = new Date().toISOString().slice(0, 10),
} = {}) {
  const actualCounts = new Map();
  const actualMeta = new Map();

  for (const st of students) {
    if (!st?.instituteId || st.institutionLinkStatus !== "linked" || st.recordStatus === "Inactive") {
      continue;
    }
    if (instituteFilter && st.instituteId !== instituteFilter) continue;
    const year = Number(st.admissionYear || 0);
    if (!year) continue;
    if (academicYearFilter && year !== Number(academicYearFilter)) continue;

    const course = String(st.course || "Not Provided").trim() || "Not Provided";
    const branch = String(st.branch || "").trim();
    const fullKey = `${st.instituteId}||${year}||${normalizeCourseKey(course)}||${normalizeCourseKey(branch)}`;
    actualCounts.set(fullKey, (actualCounts.get(fullKey) || 0) + 1);
    if (!actualMeta.has(fullKey)) {
      actualMeta.set(fullKey, {
        instituteId: st.instituteId,
        academicYear: year,
        course,
        branch,
        isDemo: Boolean(st.isDemo),
      });
    }
  }

  const matchedKeys = new Set();
  const rows = [];
  const filteredIntakes = seatIntakes.filter((intake) => {
    if (instituteFilter && intake.instituteId !== instituteFilter) return false;
    const year = Number(intake.academicYear || 0);
    if (academicYearFilter && year !== Number(academicYearFilter)) return false;
    return true;
  });
  const conflictIds = detectOverlappingSeatIntakes(filteredIntakes);

  for (const intake of filteredIntakes) {
    const year = Number(intake.academicYear || 0);
    const inst = institutionsMap.get(intake.instituteId);
    const normCourse = normalizeCourseKey(intake.course);
    const normBranch = normalizeCourseKey(intake.branch);

    let actualAdmissions = 0;
    for (const [key, count] of actualCounts.entries()) {
      const meta = actualMeta.get(key);
      if (meta.instituteId !== intake.instituteId || meta.academicYear !== year) continue;
      if (normalizeCourseKey(meta.course) !== normCourse) continue;
      if (!normBranch || normalizeCourseKey(meta.branch) === normBranch) {
        actualAdmissions += count;
        matchedKeys.add(key);
      }
    }

    const approvedSeats = Number(intake.approvedSeats || 0);
    const availableSeats = Math.max(0, approvedSeats - actualAdmissions);
    const excessAdmissions = Math.max(0, actualAdmissions - approvedSeats);
    const occupancyPct =
      approvedSeats > 0
        ? Math.round((actualAdmissions / approvedSeats) * 1000) / 10
        : null;

    const effectiveFrom = String(intake.effectiveFrom || "").trim();
    const effectiveTo = String(intake.effectiveTo || "").trim();
    const statusInfo = classifySeatIntakeStatus(intake, referenceDate, conflictIds);

    rows.push({
      id: intake.id,
      instituteId: intake.instituteId,
      instituteName: inst?.name || intake.instituteId,
      instituteCode: inst?.code || "",
      academicYear: year,
      course: intake.course,
      branch: intake.branch || "All Branches",
      approvedSeats,
      actualAdmissions,
      availableSeats,
      excessAdmissions,
      occupancyPct,
      source: intake.source || "Institution Self-Reported",
      verificationStatus: intake.verificationStatus || "Unverified",
      effectiveFrom,
      effectiveTo,
      effectiveWindowStatus: statusInfo.effectiveWindowStatus,
      configStatus: statusInfo.configStatus,
      hasOverlapConflict: Boolean(statusInfo.hasOverlapConflict),
      notes: intake.notes || "",
      isDemo: Boolean(intake.isDemo ?? inst?.isDemo),
    });
  }

  // Include active programs without configured approved intake (NEVER invent seat numbers or occupancy %!)
  for (const [key, actualAdmissions] of actualCounts.entries()) {
    if (matchedKeys.has(key)) continue;
    const meta = actualMeta.get(key);
    const inst = institutionsMap.get(meta.instituteId);
    rows.push({
      id: `unconf-${key}`,
      instituteId: meta.instituteId,
      instituteName: inst?.name || meta.instituteId,
      instituteCode: inst?.code || "",
      academicYear: meta.academicYear,
      course: meta.course,
      branch: meta.branch || "Not Provided",
      approvedSeats: null,
      actualAdmissions,
      availableSeats: null,
      excessAdmissions: null,
      occupancyPct: null,
      source: "No Intake Approval Configured",
      verificationStatus: "Not Configured",
      effectiveFrom: "",
      effectiveTo: "",
      effectiveWindowStatus: "Not Configured",
      configStatus: "Not Configured",
      hasOverlapConflict: false,
      notes: "Official approved seat intake capacity unknown; missing setup is not a violation by itself.",
      isDemo: meta.isDemo,
    });
  }

  rows.sort((a, b) => (b.excessAdmissions || 0) - (a.excessAdmissions || 0) || b.actualAdmissions - a.actualAdmissions);

  return {
    rows,
    totals: {
      configuredPrograms: rows.filter((r) => r.approvedSeats !== null).length,
      unconfiguredPrograms: rows.filter((r) => r.approvedSeats === null).length,
      unknownExcessPrograms: rows.filter((r) => r.approvedSeats === null).length,
      expiredPrograms: rows.filter((r) => r.effectiveWindowStatus === "Expired").length,
      futurePrograms: rows.filter((r) => r.effectiveWindowStatus === "Future Effective Date").length,
      overlappingPrograms: rows.filter((r) => r.hasOverlapConflict).length,
      totalApprovedSeats: rows.reduce((acc, r) => acc + (r.approvedSeats || 0), 0),
      totalActualAdmissions: rows.reduce((acc, r) => acc + (r.actualAdmissions || 0), 0),
      totalExcessAdmissions: rows.reduce((acc, r) => acc + (r.excessAdmissions || 0), 0),
    },
  };
}

function computeMedian(sortedNums = []) {
  if (sortedNums.length === 0) return 0;
  const mid = Math.floor(sortedNums.length / 2);
  if (sortedNums.length % 2 === 0) {
    return (sortedNums[mid - 1] + sortedNums[mid]) / 2;
  }
  return sortedNums[mid];
}

export const MIN_ANOMALY_COHORTS = 4;
export const MIN_ANOMALY_ADMISSIONS = 15;
export const ANOMALY_THRESHOLDS = Object.freeze({
  minCohorts: MIN_ANOMALY_COHORTS,
  minAdmissions: MIN_ANOMALY_ADMISSIONS,
  minBaselineCohorts: 3,
  zScoreThreshold: 2.5,
  modifiedZThreshold: 3.0,
  minAbsoluteSpikeDelta: 5,
  commonNameMinCount: 3,
  commonNameRatioThreshold: 0.08,
});

const PEAK_ADMISSION_CALENDAR_MONTHS = new Set(["07", "08", "09"]);

/**
 * Explainable cohort Z-score + robust Median/MAD admission spike analyzer per institution.
 * - Requires minimum 4 monthly cohorts and 15 linked admissions as an eligibility guard.
 * - Uses leave-one-out historical baseline so the evaluated cohort never skews its own baseline.
 * - Handles zero standard deviation / zero MAD cleanly without division by zero.
 * - Tracks admissionDate vs onboarding fallback provenance and guards recurring seasonal intake waves.
 */
export function detectHistoricalAdmissionAnomalies(students = [], institutionsMap = new Map()) {
  const instCohortMap = new Map();
  const instTotalMap = new Map();
  let explicitAdmissionDateCount = 0;
  let onboardingFallbackCount = 0;
  let missingDateCount = 0;

  for (const st of students) {
    if (!st?.instituteId || st.institutionLinkStatus !== "linked") continue;
    let rawTs = "";
    if (st.admissionDate) {
      rawTs = st.admissionDate;
      explicitAdmissionDateCount++;
    } else if (st.apaarVerification?.submittedAt || st.createdAt) {
      rawTs = st.apaarVerification?.submittedAt || st.createdAt;
      onboardingFallbackCount++;
    } else if (st.admissionYear) {
      rawTs = `${st.admissionYear}-07-01T00:00:00.000Z`;
      missingDateCount++;
    } else {
      missingDateCount++;
      continue;
    }

    const parsed = rawTs ? new Date(rawTs) : null;
    if (!parsed || Number.isNaN(parsed.getTime())) {
      missingDateCount++;
      continue;
    }
    const monthKey = parsed.toISOString().slice(0, 7); // YYYY-MM

    instTotalMap.set(st.instituteId, (instTotalMap.get(st.instituteId) || 0) + 1);
    if (!instCohortMap.has(st.instituteId)) {
      instCohortMap.set(st.instituteId, new Map());
    }
    const buckets = instCohortMap.get(st.instituteId);
    buckets.set(monthKey, (buckets.get(monthKey) || 0) + 1);
  }

  const instituteAnalyses = [];
  const spikeAnomalies = [];
  const monthlyTrendMap = new Map();

  for (const [instId, buckets] of instCohortMap.entries()) {
    const inst = institutionsMap.get(instId);
    const total = instTotalMap.get(instId) || 0;
    const entries = [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b));

    for (const [monthKey, count] of entries) {
      monthlyTrendMap.set(monthKey, (monthlyTrendMap.get(monthKey) || 0) + count);
    }

    if (entries.length < MIN_ANOMALY_COHORTS || total < MIN_ANOMALY_ADMISSIONS) {
      instituteAnalyses.push({
        instituteId: instId,
        instituteName: inst?.name || instId,
        status: "insufficient_data",
        insufficientData: true,
        cohortsCount: entries.length,
        totalAdmissions: total,
        minCohortsRequired: MIN_ANOMALY_COHORTS,
        minAdmissionsRequired: MIN_ANOMALY_ADMISSIONS,
        reason: `Eligibility guard active: minimum ${MIN_ANOMALY_COHORTS} monthly cohorts and ${MIN_ANOMALY_ADMISSIONS} linked admissions required before spike screening (observed ${entries.length} cohort(s) / ${total} admission(s); minimum threshold is not a guarantee of statistical reliability).`,
        cohorts: entries.map(([monthKey, count]) => ({
          monthKey,
          count,
          zScore: null,
          modifiedZScore: null,
        })),
      });
      continue;
    }

    const counts = entries.map(([, c]) => c);
    const overallMean = counts.reduce((a, b) => a + b, 0) / counts.length;
    const overallSorted = [...counts].sort((a, b) => a - b);
    const overallMedian = computeMedian(overallSorted);
    const overallMad = computeMedian(overallSorted.map((c) => Math.abs(c - overallMedian)).sort((a, b) => a - b));
    const overallStdDev = Math.sqrt(counts.reduce((acc, c) => acc + (c - overallMean) ** 2, 0) / counts.length);

    const cohorts = entries.map(([monthKey, count], idx) => {
      // Leave-one-out historical baseline excludes evaluated cohort cleanly
      const baseline = counts.filter((_, j) => j !== idx);
      const bMean = baseline.reduce((a, b) => a + b, 0) / baseline.length;
      const bSorted = [...baseline].sort((a, b) => a - b);
      const bMedian = computeMedian(bSorted);
      const bMad = computeMedian(bSorted.map((c) => Math.abs(c - bMedian)).sort((a, b) => a - b));
      const bStdDev = Math.sqrt(baseline.reduce((acc, c) => acc + (c - bMean) ** 2, 0) / baseline.length);

      const effectiveStd = bStdDev > 0 ? bStdDev : Math.max(1, Math.sqrt(Math.max(1, bMean)));
      const zScore = Number(((count - bMean) / effectiveStd).toFixed(2));
      const modifiedZScore =
        bMad > 0
          ? Number(((0.6745 * (count - bMedian)) / bMad).toFixed(2))
          : count - bMedian >= Math.max(6, Math.ceil(bMedian * 2))
            ? 3.5
            : 0;

      const calMonth = monthKey.slice(5, 7);
      const priorSameMonthCounts = entries
        .filter(([mk], j) => j !== idx && mk.slice(5, 7) === calMonth)
        .map(([, c]) => c);
      const isSeasonalRepeat =
        PEAK_ADMISSION_CALENDAR_MONTHS.has(calMonth) &&
        priorSameMonthCounts.some((prevC) => prevC >= count * 0.7);
      const seasonalContext = PEAK_ADMISSION_CALENDAR_MONTHS.has(calMonth)
        ? "standard_intake_window"
        : "off_season";

      const isSpike =
        !isSeasonalRepeat &&
        zScore >= ANOMALY_THRESHOLDS.zScoreThreshold &&
        modifiedZScore >= ANOMALY_THRESHOLDS.modifiedZThreshold &&
        count - bMean >= ANOMALY_THRESHOLDS.minAbsoluteSpikeDelta &&
        count - bMedian >= ANOMALY_THRESHOLDS.minAbsoluteSpikeDelta;

      if (isSpike) {
        spikeAnomalies.push({
          instituteId: instId,
          instituteName: inst?.name || instId,
          isDemo: Boolean(inst?.isDemo),
          monthKey,
          observedCount: count,
          historicalMean: Number(bMean.toFixed(2)),
          historicalMedian: Number(bMedian.toFixed(2)),
          mad: Number(bMad.toFixed(2)),
          stdDev: Number(bStdDev.toFixed(2)),
          zScore,
          modifiedZScore,
          seasonalContext,
          isSeasonalRepeat,
        });
      }
      return {
        monthKey,
        count,
        baselineMean: Number(bMean.toFixed(2)),
        baselineMedian: Number(bMedian.toFixed(2)),
        zScore,
        modifiedZScore,
        seasonalContext,
        isSeasonalRepeat,
        isSpike,
      };
    });

    instituteAnalyses.push({
      instituteId: instId,
      instituteName: inst?.name || instId,
      status: spikeAnomalies.some((s) => s.instituteId === instId)
        ? "spike_detected"
        : "normal_baseline",
      insufficientData: false,
      cohortsCount: entries.length,
      totalAdmissions: total,
      minCohortsRequired: MIN_ANOMALY_COHORTS,
      minAdmissionsRequired: MIN_ANOMALY_ADMISSIONS,
      historicalMean: Number(overallMean.toFixed(2)),
      historicalMedian: Number(overallMedian.toFixed(2)),
      mad: Number(overallMad.toFixed(2)),
      stdDev: Number(overallStdDev.toFixed(2)),
      cohorts,
    });
  }

  const trendSeries = [...monthlyTrendMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([monthKey, count]) => ({
      monthKey,
      admissions: count,
      anomalous: spikeAnomalies.some((s) => s.monthKey === monthKey),
    }));

  return {
    insufficientData:
      instituteAnalyses.length === 0 ||
      instituteAnalyses.every((item) => item.insufficientData),
    minCohortsRequired: MIN_ANOMALY_COHORTS,
    minAdmissionsRequired: MIN_ANOMALY_ADMISSIONS,
    thresholds: ANOMALY_THRESHOLDS,
    dateProvenance: {
      explicitAdmissionDateCount,
      onboardingFallbackCount,
      missingDateCount,
      usesOnboardingFallback: explicitAdmissionDateCount === 0 && onboardingFallbackCount > 0,
    },
    instituteAnalyses,
    spikeAnomalies,
    trendSeries,
  };
}

/**
 * Captures a rejected duplicate APAAR submission attempt securely without storing raw
 * 12-digit APAAR numbers or allowing duplicate insertion.
 */
export async function captureDuplicateApaarAttempt({
  apaarId,
  attemptedName = "",
  attemptedDob = "",
  attemptedInstituteId = null,
  existingStudentId = "",
  attemptedStudentId = null,
  sourceRoute = "unknown",
  actorRole = "unknown",
  isDemo = false,
} = {}) {
  const cleanApaar = String(apaarId || "").trim();
  if (!cleanApaar) return null;

  const apaarHash = hashApaarId(cleanApaar);
  const maskedApaar = maskApaarId(cleanApaar);
  const nowIso = new Date().toISOString();

  const existing = existingStudentId
    ? await Student.findOne({ id: existingStudentId })
        .select("id name dob instituteId isDemo dataOrigin")
        .lean()
    : await Student.findOne({ apaarId: cleanApaar })
        .select("id name dob instituteId isDemo dataOrigin")
        .lean();

  if (!existing) return null;

  const sim = attemptedName
    ? computeNameSimilarity(attemptedName, existing.name)
    : 0;
  const dobConflict = Boolean(
    attemptedDob &&
      existing.dob &&
      normalizeDob(attemptedDob) !== normalizeDob(existing.dob)
  );
  const crossInstitution = Boolean(
    attemptedInstituteId &&
      existing.instituteId &&
      attemptedInstituteId !== existing.instituteId
  );
  const identityConflict =
    dobConflict ||
    crossInstitution ||
    (Boolean(attemptedName) && sim < 0.72);

  const attemptOrigin =
    isDemo || existing.isDemo
      ? "demo"
      : existing.dataOrigin === "synthetic_test"
        ? "synthetic_test"
        : "registered";

  const attemptDoc = await DuplicateAttempt.create({
    id: createId("dpa"),
    apaarHash,
    maskedApaar,
    sourceRoute,
    existingStudentId: existing.id,
    existingInstituteId: existing.instituteId || null,
    attemptedStudentId: attemptedStudentId || null,
    attemptedInstituteId: attemptedInstituteId || null,
    attemptedNameNormalized: normalizeStudentName(attemptedName),
    identityConflict,
    nameSimilarity: sim,
    dobConflict,
    crossInstitution,
    actorRole,
    occurredAt: nowIso,
    isDemo: Boolean(isDemo || existing.isDemo),
    dataOrigin: attemptOrigin,
  });

  const signals = [
    identityConflict
      ? {
          code: "CONFLICTING_DUPLICATE_APAAR",
          detail: `Rejected duplicate submission for ${maskedApaar} via ${sourceRoute} (${dobConflict ? "DOB mismatch" : crossInstitution ? "cross-institution conflict" : `name similarity ${Math.round(sim * 100)}%`}).`,
        }
      : {
          code: "DUPLICATE_ADMISSION",
          detail: `Repeated duplicate submission of ${maskedApaar} rejected via ${sourceRoute}.`,
        },
  ];
  if (!identityConflict && attemptedName && sim >= 0.84) {
    signals.push({
      code: "SIMILAR_NAME_MATCHING_DOB",
      detail: `Attempted name similarity ${Math.round(sim * 100)}% with existing APAAR holder.`,
    });
  }

  const scored = calculateRiskScore(signals);
  const alertKey = `dup_apaar_attempt:${apaarHash}`;
  const relatedInstIds = [
    ...new Set(
      [existing.instituteId, attemptedInstituteId].filter(Boolean)
    ),
  ];
  const studentIds = [
    ...new Set([existing.id, attemptedStudentId].filter(Boolean)),
  ];

  await upsertAlertIdempotent({
    alertKey,
    scope: crossInstitution ? "cross_institution" : "institution",
    crossInstitution,
    category: "Duplicate Identity",
    title: crossInstitution
      ? `Cross-Institution Duplicate APAAR Attempt (${maskedApaar})`
      : `Rejected Duplicate APAAR Submission (${maskedApaar})`,
    instituteId: crossInstitution ? null : existing.instituteId || attemptedInstituteId || null,
    relatedInstituteIds: relatedInstIds,
    studentIds,
    maskedApaars: [maskedApaar],
    subjectLabels: [
      `Existing student ref ${existing.id}`,
      ...(attemptedStudentId ? [`Attempted student ref ${attemptedStudentId}`] : []),
    ],
    riskScore: scored.riskScore,
    riskCategory: scored.riskCategory,
    triggeredRules: scored.triggeredRules,
    explanation: `System blocked duplicate APAAR submission (${maskedApaar}) on ${sourceRoute}. Existing holder reference ${existing.id}${crossInstitution ? " belongs to another institution (escalated for Platform Admin review without cross-campus PII exposure)" : ""}.`,
    evidenceRefs: [
      {
        type: "DuplicateAttempt",
        refId: attemptDoc.id,
        instituteId: attemptedInstituteId || null,
        maskedApaar,
        detail: `Source: ${sourceRoute} · Name similarity: ${Math.round(sim * 100)}%${dobConflict ? " · DOB conflict" : ""}`,
      },
    ],
    recommendedAction: RISK_RULES.CONFLICTING_DUPLICATE_APAAR.recommendedAction,
    isDemo: Boolean(isDemo || existing.isDemo),
    dataOrigin:
      isDemo || existing.isDemo
        ? "demo"
        : existing.dataOrigin === "synthetic_test"
          ? "synthetic_test"
          : "registered",
    nowIso,
  });

  return attemptDoc.toObject();
}

async function upsertAlertIdempotent({
  alertKey,
  scope,
  crossInstitution,
  category,
  title,
  instituteId,
  relatedInstituteIds,
  studentIds,
  maskedApaars,
  subjectLabels,
  riskScore,
  riskCategory,
  triggeredRules,
  explanation,
  evidenceRefs,
  recommendedAction,
  scanId = null,
  isDemo = false,
  dataOrigin = null,
  nowIso = new Date().toISOString(),
}) {
  const fingerprint = buildSuppressionFingerprint(triggeredRules, riskScore, category);
  const resolvedOrigin = dataOrigin || (isDemo ? "demo" : "registered");
  let effectiveAlertKey = alertKey;
  let existing = await IntelligenceAlert.findOne({ alertKey: effectiveAlertKey }).lean();

  // Preserve historical reconciled Superseded / Out of Scope alerts untouched (ID, score, rules, timestamps)
  if (
    existing &&
    ["Superseded", "Out of Scope"].includes(existing.reviewStatus) &&
    (existing.reconciledByMigrationId || existing.ruleVersion !== INTELLIGENCE_RULE_VERSION)
  ) {
    effectiveAlertKey = `${alertKey}::${INTELLIGENCE_RULE_VERSION}`;
    existing = await IntelligenceAlert.findOne({ alertKey: effectiveAlertKey }).lean();
  }

  if (existing) {
    const keepSuppressed =
      existing.reviewStatus === "False Positive" &&
      existing.suppressionFingerprint === fingerprint;

    const nextReviewStatus = keepSuppressed
      ? "False Positive"
      : existing.reviewStatus === "Resolved" && existing.suppressionFingerprint !== fingerprint
        ? "Open"
        : existing.reviewStatus;

    const mergedEvidence = [...(existing.evidenceRefs || [])];
    for (const ev of evidenceRefs || []) {
      const idx = mergedEvidence.findIndex(
        (m) => m.type === ev.type && m.refId === ev.refId
      );
      if (idx === -1) mergedEvidence.push(ev);
    }
    const cappedEvidence = mergedEvidence.slice(-15);

    const updated = await IntelligenceAlert.findOneAndUpdate(
      { id: existing.id },
      {
        $set: {
          scope,
          crossInstitution: Boolean(existing.crossInstitution || crossInstitution),
          category,
          title,
          instituteId:
            existing.crossInstitution || crossInstitution ? null : instituteId,
          relatedInstituteIds: [
            ...new Set([
              ...(existing.relatedInstituteIds || []),
              ...(relatedInstituteIds || []),
            ]),
          ],
          studentIds: [
            ...new Set([...(existing.studentIds || []), ...(studentIds || [])]),
          ],
          maskedApaars: [
            ...new Set([
              ...(existing.maskedApaars || []),
              ...(maskedApaars || []),
            ]),
          ],
          subjectLabels: [
            ...new Set([
              ...(existing.subjectLabels || []),
              ...(subjectLabels || []),
            ]),
          ],
          riskScore:
            existing.ruleVersion === INTELLIGENCE_RULE_VERSION
              ? Math.max(existing.riskScore || 0, riskScore)
              : riskScore,
          riskCategory:
            existing.ruleVersion === INTELLIGENCE_RULE_VERSION &&
            (existing.riskScore || 0) >= riskScore
              ? existing.riskCategory
              : riskCategory,
          triggeredRules:
            existing.ruleVersion === INTELLIGENCE_RULE_VERSION &&
            (existing.riskScore || 0) > riskScore
              ? existing.triggeredRules
              : triggeredRules,
          explanation,
          evidenceRefs: cappedEvidence,
          recommendedAction,
          ruleVersion: INTELLIGENCE_RULE_VERSION,
          reviewStatus: nextReviewStatus,
          suppressionFingerprint: fingerprint,
          lastScanId: scanId || existing.lastScanId,
          lastSeenAt: nowIso,
          isDemo,
          dataOrigin: resolvedOrigin,
        },
        $inc: { occurrenceCount: 1 },
      },
      { new: true }
    ).lean();

    return { created: false, alert: updated };
  }

  const slaDueAt =
    riskCategory === "Critical"
      ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      : riskCategory === "High"
        ? new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString()
        : null;

  const created = await IntelligenceAlert.create({
    id: createId("alt"),
    alertKey: effectiveAlertKey,
    scope,
    crossInstitution,
    category,
    title,
    instituteId,
    relatedInstituteIds,
    studentIds,
    maskedApaars,
    subjectLabels,
    riskScore,
    riskCategory,
    triggeredRules,
    explanation,
    evidenceRefs,
    recommendedAction,
    ruleVersion: INTELLIGENCE_RULE_VERSION,
    modelDisclaimer: MODEL_DISCLAIMER,
    reviewStatus: "Open",
    slaDueAt,
    suppressionFingerprint: fingerprint,
    lastScanId: scanId,
    detectedAt: nowIso,
    lastSeenAt: nowIso,
    occurrenceCount: 1,
    isDemo,
    dataOrigin: resolvedOrigin,
  });

  return { created: true, alert: created.toObject() };
}

function evaluateSingleStudentSignals(
  student,
  { records = [], duplicateAttemptsCount = 0, rejectedCorrectionsCount = 0, instituteGradingConfig = null }
) {
  const signals = [];
  const evidenceRefs = [];
  const maskedApaar = student.apaarId ? maskApaarId(student.apaarId) : "Not Submitted";
  const nowYear = new Date().getFullYear();

  // 1. APAAR Format Check (distinct from official authenticity verification)
  const syntax = validateApaarSyntax(student.apaarId);
  if (syntax.provided && !syntax.formatValid) {
    signals.push({
      code: "INVALID_APAAR_FORMAT",
      detail: syntax.reason,
    });
    evidenceRefs.push({
      type: "StudentApaarSyntax",
      refId: student.id,
      instituteId: student.instituteId || null,
      maskedApaar,
      detail: syntax.reason,
    });
  }

  // 2. Repeated rejected identity submissions
  const rejectedHistCount = Array.isArray(student.apaarVerification?.history)
    ? student.apaarVerification.history.filter((h) => h?.status === "Rejected").length
    : 0;
  if (rejectedHistCount + duplicateAttemptsCount >= 2) {
    signals.push({
      code: "REPEATED_REJECTED_SUBMISSIONS",
      detail: `${rejectedHistCount} rejected verification attempt(s) and ${duplicateAttemptsCount} rejected duplicate attempt(s) recorded.`,
    });
    evidenceRefs.push({
      type: "VerificationHistory",
      refId: student.id,
      instituteId: student.instituteId || null,
      maskedApaar,
      detail: `Rejected submissions count: ${rejectedHistCount + duplicateAttemptsCount}`,
    });
  }

  // 3. Conflicting identity details (corrections rejected or status/snapshot contradiction)
  const apaarSt = student.apaarVerification?.status || "Not Submitted";
  const instSt = student.institutionVerification?.status || "Not Submitted";
  const snapCheck = hasValidIdentitySnapshot(student);
  if (
    (instSt === "Verified" && (apaarSt === "Rejected" || apaarSt === "Not Submitted")) ||
    ((instSt === "Verified" || apaarSt === "Verified") && !snapCheck.valid)
  ) {
    signals.push({
      code: "VERIFICATION_STATUS_INCONSISTENCY",
      detail:
        !snapCheck.valid && (instSt === "Verified" || apaarSt === "Verified")
          ? snapCheck.reason
          : `Institution status (${instSt}) conflicts with APAAR verification status (${apaarSt}).`,
    });
    evidenceRefs.push({
      type: "VerificationStatus",
      refId: student.id,
      instituteId: student.instituteId || null,
      maskedApaar,
      detail: `APAAR=${apaarSt}, Institution=${instSt}, SnapshotValid=${snapCheck.valid}`,
    });
  }

  if (rejectedCorrectionsCount >= 2) {
    signals.push({
      code: "CONFLICTING_IDENTITY_DETAILS",
      detail: `${rejectedCorrectionsCount} rejected profile/identity correction requests detected.`,
    });
    evidenceRefs.push({
      type: "ProfileCorrectionRequest",
      refId: student.id,
      instituteId: student.instituteId || null,
      maskedApaar,
      detail: `Rejected corrections: ${rejectedCorrectionsCount}`,
    });
  }

  // 4. Admission Date / Age Chronology Checks
  const dobNorm = normalizeDob(student.dob);
  const admYear = Number(student.admissionYear || 0);
  if (dobNorm) {
    const dobDate = new Date(`${dobNorm}T00:00:00.000Z`);
    const dobYear = dobDate.getUTCFullYear();
    if (dobDate > new Date()) {
      signals.push({
        code: "INVALID_ADMISSION_DATE",
        detail: "Student date of birth is set in the future.",
      });
    } else if (admYear && (admYear - dobYear < 14 || admYear - dobYear > 85)) {
      signals.push({
        code: "INVALID_ADMISSION_DATE",
        detail: `Implausible age (${admYear - dobYear} years) derived from DOB year ${dobYear} and admission year ${admYear}.`,
      });
    }
  }
  if (admYear && (admYear < 1950 || admYear > nowYear + 2)) {
    signals.push({
      code: "INVALID_ADMISSION_DATE",
      detail: `Admission year (${admYear}) falls outside valid range [1950..${nowYear + 2}].`,
    });
  }

  // 5. Academic Record Inconsistencies (delegated to pure grading validator)
  const academicCheck = evaluateAcademicRecordIntegrity(records, instituteGradingConfig, {
    studentId: student.id,
    instituteId: student.instituteId || null,
    maskedApaar,
  });
  for (const sig of academicCheck.signals) {
    signals.push(sig);
  }
  for (const ev of academicCheck.evidenceRefs) {
    evidenceRefs.push(ev);
  }

  return { signals, evidenceRefs, gradingCheckStatus: academicCheck.gradingCheckStatus };
}

/**
 * Batched, idempotent rule-based & statistical intelligence scan across platform or scoped cohorts.
 */
export async function runIntelligenceScan({
  triggerType = "manual",
  scope = "all",
  targetId = null,
  startedBy = "system",
  throwOnConcurrent = true,
} = {}) {
  const threeMinAgo = new Date(Date.now() - 3 * 60 * 1000).toISOString();
  const concurrent = await IntelligenceScan.findOne({
    status: "running",
    scope,
    targetId: targetId || null,
    startedAt: { $gt: threeMinAgo },
  }).lean();

  if (concurrent) {
    if (throwOnConcurrent) {
      throw new HttpError(
        409,
        "An intelligence scan is already running for this scope. Please wait for completion."
      );
    }
    return { skipped: true, reason: "concurrent_scan_active" };
  }

  const scanStartMs = Date.now();
  const nowIso = new Date().toISOString();
  const scanId = createId("scn");
  const isFullScan =
    triggerType !== "targeted" && ["all", "real", "demo", "synthetic_test"].includes(scope);

  await IntelligenceScan.create({
    id: scanId,
    triggerType,
    scope,
    targetId: targetId || null,
    isFullScan,
    status: "running",
    progressPct: 5,
    startedBy,
    startedAt: nowIso,
    isDemo: scope === "demo",
  });

  try {
    const [instDocs, userDocs] = await Promise.all([
      Institution.find({}).lean(),
      User.find({}).select("id studentId authProviders email dataOrigin isDemo").lean(),
    ]);
    const instMap = new Map(instDocs.map((i) => [i.id, i]));
    const userByStu = new Map();
    for (const u of userDocs) {
      if (u?.studentId) userByStu.set(u.studentId, u);
    }

    // Never silently exclude uncertain records from real monitoring!
    const normalizedScanScope =
      scope === "institution" || scope === "student"
        ? scope
        : normalizeDatasetScope(scope);
    const studentFilter =
      normalizedScanScope === "institution" && targetId
        ? { $or: [{ instituteId: targetId }, { pendingInstituteId: targetId }] }
        : normalizedScanScope === "synthetic_test"
          ? { isDemo: { $ne: true } }
          : buildMongoScopeFilter(normalizedScanScope);

    const totalTargetStudents = await Student.countDocuments(studentFilter);
    const BATCH_SIZE = 200;
    const rawStudents = [];

    for (let skip = 0; skip < totalTargetStudents; skip += BATCH_SIZE) {
      const chunk = await Student.find(studentFilter)
        .sort({ sortOrder: 1 })
        .skip(skip)
        .limit(BATCH_SIZE)
        .lean();
      rawStudents.push(...chunk);
    }

    const allStudents = ["real", "demo", "synthetic_test"].includes(normalizedScanScope)
      ? rawStudents.filter((s) =>
          resolveEffectiveDatasetScopeMatch(
            s,
            normalizedScanScope,
            instMap.get(s.instituteId),
            userByStu.get(s.id)
          )
        )
      : rawStudents;

    // For targeted student scan, still compare cross-account identity/duplicates cleanly
    const activeStudents =
      scope === "student" && targetId
        ? allStudents.filter((s) => s.id === targetId)
        : allStudents;

    const studentIds = activeStudents.map((s) => s.id);
    const [records, corrections, dupAttempts, seatIntakes] = await Promise.all([
      studentIds.length > 0
        ? AcademicRecord.find({ studentId: { $in: studentIds } }).lean()
        : [],
      studentIds.length > 0
        ? ProfileCorrectionRequest.find({
            studentId: { $in: studentIds },
            status: "Rejected",
          }).lean()
        : [],
      DuplicateAttempt.find(
        scope === "institution" && targetId
          ? {
              $or: [
                { existingInstituteId: targetId },
                { attemptedInstituteId: targetId },
              ],
            }
          : {}
      ).lean(),
      SeatIntake.find(
        scope === "institution" && targetId ? { instituteId: targetId } : {}
      ).lean(),
    ]);

    const recordsByStudent = new Map();
    for (const r of records) {
      if (!recordsByStudent.has(r.studentId)) recordsByStudent.set(r.studentId, []);
      recordsByStudent.get(r.studentId).push(r);
    }
    const rejectedCorrByStudent = new Map();
    for (const c of corrections) {
      rejectedCorrByStudent.set(
        c.studentId,
        (rejectedCorrByStudent.get(c.studentId) || 0) + 1
      );
    }
    // Count distinct conflicting APAAR hashes per ATTEMPTING student only (never blame verified original holders or inflate repeated attempts)
    const attemptedHashesByStudent = new Map();
    for (const d of dupAttempts) {
      if (d.attemptedStudentId && d.apaarHash) {
        if (!attemptedHashesByStudent.has(d.attemptedStudentId)) {
          attemptedHashesByStudent.set(d.attemptedStudentId, new Set());
        }
        attemptedHashesByStudent.get(d.attemptedStudentId).add(d.apaarHash);
      }
    }
    const dupCountByStudent = new Map();
    for (const [sid, hashSet] of attemptedHashesByStudent.entries()) {
      dupCountByStudent.set(sid, hashSet.size);
    }

    let alertsGenerated = 0;
    let alertsUpdated = 0;
    const studentRiskSignalsMap = new Map();

    // A. Evaluate individual student records (APAAR syntax, status consistency, academics, chronology)
    for (const student of activeStudents) {
      const inst = instMap.get(student.instituteId);
      const { signals, evidenceRefs } = evaluateSingleStudentSignals(student, {
        records: recordsByStudent.get(student.id) || [],
        duplicateAttemptsCount: dupCountByStudent.get(student.id) || 0,
        rejectedCorrectionsCount: rejectedCorrByStudent.get(student.id) || 0,
        instituteGradingConfig: inst?.gradingConfig || null,
      });

      if (signals.length > 0) {
        studentRiskSignalsMap.set(student.id, signals);
        const scored = calculateRiskScore(signals);
        const maskedApaar = student.apaarId ? maskApaarId(student.apaarId) : "Not Submitted";
        const primaryRule = RISK_RULES[scored.triggeredRules[0]?.code] || {};
        const up = await upsertAlertIdempotent({
          alertKey: `student_integrity:${student.id}`,
          scope: "institution",
          crossInstitution: false,
          category: primaryRule.category || "Suspicious APAAR",
          title: `${primaryRule.label || "Record Integrity Alert"} (${maskedApaar})`,
          instituteId: student.instituteId || student.pendingInstituteId || null,
          relatedInstituteIds: [student.instituteId || student.pendingInstituteId].filter(Boolean),
          studentIds: [student.id],
          maskedApaars: student.apaarId ? [maskedApaar] : [],
          subjectLabels: [`Student ref ${student.id}`],
          riskScore: scored.riskScore,
          riskCategory: scored.riskCategory,
          triggeredRules: scored.triggeredRules,
          explanation: scored.triggeredRules
            .map((r) => `${r.label}${r.detail ? `: ${r.detail}` : ""}`)
            .join(" | "),
          evidenceRefs,
          recommendedAction:
            primaryRule.recommendedAction ||
            "Review flagged identity and academic fields before granting approval.",
          scanId,
          isDemo: Boolean(student.isDemo),
          dataOrigin:
            resolveStudentEffectivePartition(student, inst, userByStu.get(student.id)) === "demo"
              ? "demo"
              : resolveStudentEffectivePartition(student, inst, userByStu.get(student.id)) === "synthetic_test"
                ? "synthetic_test"
                : "registered",
          nowIso,
        });
        if (up.created) alertsGenerated++;
        else alertsUpdated++;
      }
    }

    // B. Bucketed Pairwise Duplicate Detection (Phase 3 phonetic + DOB-transposition + common-name guard)
    const cohortNameFreqMap = new Map();
    const dobBuckets = new Map();
    const phoneticYearBuckets = new Map();
    const enrollmentBuckets = new Map();
    const apaarBuckets = new Map();
    const emailBuckets = new Map();
    const mobileBuckets = new Map();

    for (const s of allStudents) {
      const normName = normalizeStudentName(s.name);
      if (normName) {
        cohortNameFreqMap.set(normName, (cohortNameFreqMap.get(normName) || 0) + 1);
      }
      const dobKey = normalizeDob(s.dob);
      if (dobKey) {
        if (!dobBuckets.has(dobKey)) dobBuckets.set(dobKey, []);
        dobBuckets.get(dobKey).push(s);
      }
      const pYearKey = buildPhoneticYearBucketKey(s.name, s.dob);
      if (pYearKey) {
        if (!phoneticYearBuckets.has(pYearKey)) phoneticYearBuckets.set(pYearKey, []);
        phoneticYearBuckets.get(pYearKey).push(s);
      }
      if (s.instituteId && s.enrollmentNo) {
        const enrKey = `${s.instituteId}::${String(s.enrollmentNo).trim().toLowerCase()}`;
        if (!enrollmentBuckets.has(enrKey)) enrollmentBuckets.set(enrKey, []);
        enrollmentBuckets.get(enrKey).push(s);
      }
      if (s.apaarId && isValidApaar(s.apaarId)) {
        const aHash = hashApaarId(s.apaarId);
        if (!apaarBuckets.has(aHash)) apaarBuckets.set(aHash, []);
        apaarBuckets.get(aHash).push(s);
      }
      if (s.email) {
        const eKey = String(s.email).trim().toLowerCase();
        if (!emailBuckets.has(eKey)) emailBuckets.set(eKey, []);
        emailBuckets.get(eKey).push(s);
      }
      const mobKey = normalizePhoneDigits(s.mobile);
      if (mobKey) {
        if (!mobileBuckets.has(mobKey)) mobileBuckets.set(mobKey, []);
        mobileBuckets.get(mobKey).push(s);
      }
    }

    const handledPairs = new Set();
    const evaluatePair = async (a, b, extraReason = "") => {
      if (!a || !b || a.id === b.id) return;
      const partA = resolveStudentEffectivePartition(a, instMap.get(a.instituteId), userByStu.get(a.id));
      const partB = resolveStudentEffectivePartition(b, instMap.get(b.instituteId), userByStu.get(b.id));
      if (partA !== partB) return;
      if (
        scope === "student" &&
        targetId &&
        a.id !== targetId &&
        b.id !== targetId
      ) {
        return;
      }
      const pairIds = [a.id, b.id].sort();
      const pairKey = `${pairIds[0]}::${pairIds[1]}`;
      if (handledPairs.has(pairKey)) return;
      handledPairs.add(pairKey);

      const evaluated = evaluatePairSignals(a, b, {
        extraReason,
        cohortNameFreqMap,
        cohortSize: allStudents.length,
      });
      if (evaluated.signals.length === 0) return;

      const { signals, evidenceRefs, crossInstitution, sameEnrollmentSameInst, sameApaar } =
        evaluated;

      for (const st of [a, b]) {
        const list = studentRiskSignalsMap.get(st.id) || [];
        studentRiskSignalsMap.set(st.id, [...list, ...signals]);
      }

      const scored = calculateRiskScore(signals);
      const relatedInsts = [...new Set([a.instituteId, b.instituteId].filter(Boolean))];
      const up = await upsertAlertIdempotent({
        alertKey: `pair_dup:${pairKey}`,
        scope: crossInstitution ? "cross_institution" : "institution",
        crossInstitution,
        category: sameEnrollmentSameInst && !sameApaar ? "Admission Anomaly" : "Duplicate Identity",
        title: crossInstitution
          ? `Cross-Institution Potential Duplicate Student (${pairIds[0]} ↔ ${pairIds[1]})`
          : `Potential Duplicate Student Record (${pairIds[0]} ↔ ${pairIds[1]})`,
        instituteId: crossInstitution ? null : relatedInsts[0] || null,
        relatedInstituteIds: relatedInsts,
        studentIds: pairIds,
        maskedApaars: [...new Set([a.apaarId, b.apaarId].filter(Boolean).map(maskApaarId))],
        subjectLabels: [`Student ref ${pairIds[0]}`, `Student ref ${pairIds[1]}`],
        riskScore: scored.riskScore,
        riskCategory: scored.riskCategory,
        triggeredRules: scored.triggeredRules,
        explanation: `${scored.triggeredRules.map((r) => r.label).join("; ")}. ${crossInstitution ? "Cross-institution comparison is restricted to Platform Admin reviewers to protect campus privacy." : "Verify records manually before any adverse action."}`,
        evidenceRefs,
        recommendedAction:
          "Confirm identity documents manually with both records; do not auto-merge or auto-suspend.",
        scanId,
        isDemo: Boolean(a.isDemo || b.isDemo),
        dataOrigin:
          resolveStudentEffectivePartition(a, instMap.get(a.instituteId), userByStu.get(a.id)) === "demo" ||
          resolveStudentEffectivePartition(b, instMap.get(b.instituteId), userByStu.get(b.id)) === "demo"
            ? "demo"
            : resolveStudentEffectivePartition(a, instMap.get(a.instituteId), userByStu.get(a.id)) === "synthetic_test" ||
                resolveStudentEffectivePartition(b, instMap.get(b.instituteId), userByStu.get(b.id)) === "synthetic_test"
              ? "synthetic_test"
              : "registered",
        nowIso,
      });
      if (up.created) alertsGenerated++;
      else alertsUpdated++;
    };

    for (const bucket of apaarBuckets.values()) {
      for (let i = 0; i < bucket.length; i++) {
        for (let j = i + 1; j < bucket.length; j++) {
          await evaluatePair(bucket[i], bucket[j], "Duplicate APAAR");
        }
      }
    }
    for (const bucket of enrollmentBuckets.values()) {
      for (let i = 0; i < bucket.length; i++) {
        for (let j = i + 1; j < bucket.length; j++) {
          await evaluatePair(bucket[i], bucket[j], "Same enrollmentNo");
        }
      }
    }
    for (const bucket of emailBuckets.values()) {
      if (bucket.length < 2) continue;
      for (let i = 0; i < bucket.length; i++) {
        for (let j = i + 1; j < bucket.length; j++) {
          await evaluatePair(bucket[i], bucket[j], "Shared email contact");
        }
      }
    }
    for (const bucket of mobileBuckets.values()) {
      if (bucket.length < 2) continue;
      for (let i = 0; i < bucket.length; i++) {
        for (let j = i + 1; j < bucket.length; j++) {
          await evaluatePair(bucket[i], bucket[j], "Shared mobile contact");
        }
      }
    }
    for (const bucket of dobBuckets.values()) {
      if (bucket.length < 2) continue;
      for (let i = 0; i < bucket.length; i++) {
        for (let j = i + 1; j < bucket.length; j++) {
          if (computeNameSimilarity(bucket[i].name, bucket[j].name) >= 0.84) {
            await evaluatePair(bucket[i], bucket[j], "Similar name + matching DOB");
          }
        }
      }
    }
    for (const bucket of phoneticYearBuckets.values()) {
      if (bucket.length < 2 || bucket.length > 150) continue;
      for (let i = 0; i < bucket.length; i++) {
        for (let j = i + 1; j < bucket.length; j++) {
          if (computeNameSimilarity(bucket[i].name, bucket[j].name) >= 0.84) {
            await evaluatePair(bucket[i], bucket[j], "Phonetic/initial + near-DOB candidate");
          }
        }
      }
    }

    // C & D isolate synthetic_test students from non-synthetic institution metrics even in scope=all
    const campusMonitorStudents =
      scope === "synthetic_test"
        ? allStudents
        : allStudents.filter(
            (s) =>
              resolveStudentEffectivePartition(s, instMap.get(s.instituteId), userByStu.get(s.id)) !==
                "synthetic_test" ||
              instMap.get(s.instituteId)?.dataOrigin === "synthetic_test"
          );

    // C. Seat Intake Excess Alerts (strictly from configured SeatIntake records)
    let seatAnalysis = null;
    if (scope !== "student") {
      seatAnalysis = computeSeatIntakeAnalysis({
        students: campusMonitorStudents,
        seatIntakes,
        institutionsMap: instMap,
        instituteFilter: scope === "institution" ? targetId : null,
      });
      for (const row of seatAnalysis.rows) {
        if (
          row.approvedSeats !== null &&
          row.excessAdmissions > 0 &&
          !["Expired", "Future Effective Date"].includes(row.effectiveWindowStatus)
        ) {
          const scored = calculateRiskScore([
            {
              code: "EXCESS_APPROVED_SEAT_INTAKE",
              detail: `${row.actualAdmissions} active admissions exceed configured intake of ${row.approvedSeats} by ${row.excessAdmissions} seat(s) (${row.course} - ${row.branch}, ${row.academicYear}).`,
            },
          ]);
          const alertKey = `seat_excess:${row.instituteId}:${row.academicYear}:${normalizeCourseKey(row.course)}:${normalizeCourseKey(row.branch)}`;
          const rowInst = instMap.get(row.instituteId);
          const up = await upsertAlertIdempotent({
            alertKey,
            scope: "institution",
            crossInstitution: false,
            category: "Seat Intake Excess",
            title: `Seat Intake Exceeded: ${row.course} (${row.academicYear})`,
            instituteId: row.instituteId,
            relatedInstituteIds: [row.instituteId],
            studentIds: [],
            maskedApaars: [],
            subjectLabels: [`${row.instituteName} · ${row.course}`],
            riskScore: scored.riskScore,
            riskCategory: scored.riskCategory,
            triggeredRules: scored.triggeredRules,
            explanation: `Active eligible admissions (${row.actualAdmissions}) exceed ${row.verificationStatus.toLowerCase()} approved seat intake (${row.approvedSeats}) by ${row.excessAdmissions} for ${row.course} (${row.branch}) in ${row.academicYear}. Source: ${row.source}.`,
            evidenceRefs: [
              {
                type: "SeatIntake",
                refId: row.id,
                instituteId: row.instituteId,
                maskedApaar: "",
                detail: `Approved=${row.approvedSeats}, Actual=${row.actualAdmissions}, Excess=${row.excessAdmissions}, Status=${row.verificationStatus}`,
              },
            ],
            recommendedAction: RISK_RULES.EXCESS_APPROVED_SEAT_INTAKE.recommendedAction,
            scanId,
            isDemo: Boolean(row.isDemo),
            dataOrigin: row.isDemo
              ? "demo"
              : rowInst?.dataOrigin === "synthetic_test"
                ? "synthetic_test"
                : "registered",
            nowIso,
          });
          if (up.created) alertsGenerated++;
          else alertsUpdated++;
        }
      }
    }

    // D. Statistical Cohort Admission Spike Analysis
    let anomalyStats = null;
    if (scope !== "student") {
      anomalyStats = detectHistoricalAdmissionAnomalies(campusMonitorStudents, instMap);
      for (const spike of anomalyStats.spikeAnomalies) {
        const scored = calculateRiskScore([
          {
            code: "ADMISSION_SPIKE_ANOMALY",
            detail: `${spike.observedCount} admissions in ${spike.monthKey} vs historical mean ${spike.historicalMean} (z-score=${spike.zScore}).`,
          },
        ]);
        const spikeInst = instMap.get(spike.instituteId);
        const up = await upsertAlertIdempotent({
          alertKey: `admission_spike:${spike.instituteId}:${spike.monthKey}`,
          scope: "institution",
          crossInstitution: false,
          category: "Admission Anomaly",
          title: `Admission Cohort Spike (${spike.monthKey})`,
          instituteId: spike.instituteId,
          relatedInstituteIds: [spike.instituteId],
          studentIds: [],
          maskedApaars: [],
          subjectLabels: [`${spike.instituteName} (${spike.monthKey})`],
          riskScore: scored.riskScore,
          riskCategory: scored.riskCategory,
          triggeredRules: scored.triggeredRules,
          explanation: `Cohort admissions in ${spike.monthKey} reached ${spike.observedCount} vs mean ${spike.historicalMean} (Z=${spike.zScore}) and median ${spike.historicalMedian} (MAD=${spike.mad}, modZ=${spike.modifiedZScore}). Statistical outlier signal only.`,
          evidenceRefs: [
            {
              type: "CohortZScore",
              refId: `${spike.instituteId}:${spike.monthKey}`,
              instituteId: spike.instituteId,
              maskedApaar: "",
              detail: `Observed=${spike.observedCount}, Mean=${spike.historicalMean}, Median=${spike.historicalMedian}, Z=${spike.zScore}, ModZ=${spike.modifiedZScore}`,
            },
          ],
          recommendedAction: RISK_RULES.ADMISSION_SPIKE_ANOMALY.recommendedAction,
          scanId,
          isDemo: Boolean(spike.isDemo),
          dataOrigin: spike.isDemo
            ? "demo"
            : spikeInst?.dataOrigin === "synthetic_test"
              ? "synthetic_test"
              : "registered",
          nowIso,
        });
        if (up.created) alertsGenerated++;
        else alertsUpdated++;
      }
    }

    // E. Persist Point-In-Time Risk Assessments per Student
    const assessmentOps = [];
    for (const st of activeStudents) {
      const signals = studentRiskSignalsMap.get(st.id) || [];
      const scored = calculateRiskScore(signals);
      assessmentOps.push({
        updateOne: {
          filter: { entityType: "student", entityId: st.id },
          update: {
            $set: {
              id: createId("rsk"),
              entityType: "student",
              entityId: st.id,
              instituteId: st.instituteId || null,
              maskedIdentifier: st.apaarId ? maskApaarId(st.apaarId) : "Not Submitted",
              riskScore: scored.riskScore,
              riskCategory: scored.riskCategory,
              triggeredRuleCodes: scored.triggeredRules.map((r) => r.code),
              ruleVersion: INTELLIGENCE_RULE_VERSION,
              scanId,
              assessedAt: nowIso,
              isDemo: Boolean(st.isDemo),
              dataOrigin:
                resolveStudentEffectivePartition(st, instMap.get(st.instituteId), userByStu.get(st.id)) === "demo"
                  ? "demo"
                  : resolveStudentEffectivePartition(st, instMap.get(st.instituteId), userByStu.get(st.id)) === "synthetic_test"
                    ? "synthetic_test"
                    : "registered",
            },
          },
          upsert: true,
        },
      });
    }
    if (assessmentOps.length > 0) {
      await RiskAssessment.bulkWrite(assessmentOps);
    }

    // F. Phase 3: Institution Compliance Evaluation, Institution RiskAssessment Upsert & RiskTrendSnapshot History
    const completedAt = new Date().toISOString();
    let avgComplianceScore = null;
    let avgInstitutionRiskScore = 0;

    if (scope !== "student") {
      const targetInsts =
        normalizedScanScope === "institution" && targetId
          ? instDocs.filter((i) => i.id === targetId)
          : instDocs.filter((i) =>
              normalizeDatasetScope(normalizedScanScope) === "all"
                ? true
                : classifyRecordDatasetPartition(i) === normalizeDatasetScope(normalizedScanScope)
            );

      const scopedAllStuIds = campusMonitorStudents.map((s) => s.id);
      const alertScopeQuery =
        normalizedScanScope === "institution" && targetId
          ? {
              $or: [{ instituteId: targetId }, { relatedInstituteIds: targetId }],
              reviewStatus: {
                $nin: ["False Positive", "Resolved", "Superseded", "Out of Scope"],
              },
            }
          : {
              ...buildMongoScopeFilter(normalizedScanScope),
              reviewStatus: {
                $nin: ["False Positive", "Resolved", "Superseded", "Out of Scope"],
              },
            };

      const [instDocsUploaded, scopedActiveAlerts] = await Promise.all([
        scopedAllStuIds.length > 0
          ? Document.find({ studentId: { $in: scopedAllStuIds } })
              .select("id studentId status")
              .lean()
          : [],
        IntelligenceAlert.find(alertScopeQuery).lean(),
      ]);

      const instAssessmentOps = [];
      let sumCompliance = 0;
      let sumInstRisk = 0;
      for (const inst of targetInsts) {
        const instAlerts = scopedActiveAlerts.filter(
          (a) =>
            a.instituteId === inst.id ||
            (Array.isArray(a.relatedInstituteIds) && a.relatedInstituteIds.includes(inst.id))
        );
        const comp = evaluateInstitutionCompliance({
          institution: inst,
          students: campusMonitorStudents,
          documents: instDocsUploaded,
          seatIntakes,
          activeAlerts: instAlerts,
        });
        sumCompliance += comp.complianceScore;
        sumInstRisk += comp.institutionRiskScore;

        const triggeredCodes = [
          ...new Set(
            instAlerts.flatMap((a) => (a.triggeredRules || []).map((r) => r.code))
          ),
        ];
        instAssessmentOps.push({
          updateOne: {
            filter: { entityType: "institution", entityId: inst.id },
            update: {
              $set: {
                id: createId("rsk"),
                entityType: "institution",
                entityId: inst.id,
                instituteId: inst.id,
                maskedIdentifier: inst.code || inst.id,
                riskScore: comp.institutionRiskScore,
                riskCategory: comp.institutionRiskCategory,
                triggeredRuleCodes: triggeredCodes,
                ruleVersion: INTELLIGENCE_RULE_VERSION,
                scanId,
                assessedAt: completedAt,
                isDemo: Boolean(inst.isDemo),
                dataOrigin:
                  classifyRecordDatasetPartition(inst) === "demo"
                    ? "demo"
                    : classifyRecordDatasetPartition(inst) === "synthetic_test"
                      ? "synthetic_test"
                      : "registered",
              },
            },
            upsert: true,
          },
        });
      }

      if (instAssessmentOps.length > 0) {
        await RiskAssessment.bulkWrite(instAssessmentOps);
      }

      avgComplianceScore =
        targetInsts.length > 0 ? Math.round(sumCompliance / targetInsts.length) : null;
      avgInstitutionRiskScore =
        targetInsts.length > 0 ? Math.round(sumInstRisk / targetInsts.length) : 0;

      const trendAlerts =
        normalizedScanScope === "institution" && targetId
          ? scopedActiveAlerts.filter((a) => a.instituteId === targetId && !a.crossInstitution)
          : scopedActiveAlerts;

      const existingSnap = await RiskTrendSnapshot.exists({ scanId });
      if (!existingSnap) {
        await RiskTrendSnapshot.create({
          id: createId("rtr"),
          scanId,
          triggerType,
          scope: normalizedScanScope,
          instituteId: normalizedScanScope === "institution" ? targetId : null,
          ruleVersion: INTELLIGENCE_RULE_VERSION,
          scannedAt: completedAt,
          recordsScanned: activeStudents.length,
          activeAlertsCount: trendAlerts.length,
          criticalCount: trendAlerts.filter((a) => a.riskCategory === "Critical").length,
          highCount: trendAlerts.filter((a) => a.riskCategory === "High").length,
          mediumCount: trendAlerts.filter((a) => a.riskCategory === "Medium").length,
          lowCount: trendAlerts.filter((a) => a.riskCategory === "Low").length,
          duplicateAlertsCount: trendAlerts.filter((a) => a.category === "Duplicate Identity").length,
          suspiciousApaarCount: trendAlerts.filter((a) => a.category === "Suspicious APAAR").length,
          admissionAnomalyCount: trendAlerts.filter((a) => a.category === "Admission Anomaly").length,
          seatExcessCount: trendAlerts.filter((a) => a.category === "Seat Intake Excess").length,
          academicInconsistencyCount: trendAlerts.filter(
            (a) => a.category === "Academic Inconsistency"
          ).length,
          avgInstitutionComplianceScore: avgComplianceScore,
          avgInstitutionRiskScore,
          configuredSeatPrograms: seatAnalysis?.totals?.configuredPrograms || 0,
          unconfiguredSeatPrograms: seatAnalysis?.totals?.unconfiguredPrograms || 0,
          isDemo: scope === "demo",
          dataOrigin:
            scope === "demo"
              ? "demo"
              : scope === "synthetic_test"
                ? "synthetic_test"
                : scope === "all"
                  ? "mixed"
                  : "registered",
        });
      }
    }

    const durationMs = Date.now() - scanStartMs;
    const scanUpdate = {
      status: "completed",
      progressPct: 100,
      recordsScanned: activeStudents.length,
      academicRecordsScanned: records.length,
      alertsGenerated,
      alertsUpdated,
      completedAt,
      durationMs,
      statisticsSnapshot: {
        insufficientHistoricalBaseline: anomalyStats?.insufficientData ?? false,
        cohortCount: anomalyStats?.trendSeries?.length || 0,
        configuredSeatPrograms: seatAnalysis?.totals?.configuredPrograms || 0,
        avgInstitutionComplianceScore: avgComplianceScore,
        ruleVersion: INTELLIGENCE_RULE_VERSION,
      },
    };

    const finishedScan = await IntelligenceScan.findOneAndUpdate(
      { id: scanId },
      { $set: scanUpdate },
      { new: true }
    ).lean();

    await appendAuditLog({
      actorName: startedBy,
      actorRole: triggerType === "scheduled" ? "SYSTEM" : "ADMIN",
      action: "INTELLIGENCE_SCAN_COMPLETED",
      target: `${scope}${targetId ? `:${targetId}` : ""}`,
      details: `Scanned ${activeStudents.length} student records and ${records.length} academic records in ${durationMs}ms (${alertsGenerated} new, ${alertsUpdated} updated)`,
      instituteId: scope === "institution" ? targetId : null,
      isDemo: scope === "demo",
      auditScope: normalizedScanScope,
      dataOrigin:
        normalizedScanScope === "demo"
          ? "demo"
          : normalizedScanScope === "synthetic_test"
            ? "synthetic_test"
            : normalizedScanScope === "all"
              ? "mixed"
              : "registered",
    }).catch(() => {});

    return finishedScan;
  } catch (err) {
    await IntelligenceScan.updateOne(
      { id: scanId },
      {
        $set: {
          status: "failed",
          errorMessage: err?.message || "Intelligence scan failed",
          completedAt: new Date().toISOString(),
          durationMs: Date.now() - scanStartMs,
        },
      }
    ).catch(() => {});
    throw err;
  }
}

export function scheduleTargetedScan({ scope = "student", targetId, startedBy = "system-hook" }) {
  if (!targetId) return;
  setImmediate(() => {
    runIntelligenceScan({
      triggerType: "targeted",
      scope,
      targetId,
      startedBy,
      throwOnConcurrent: false,
    }).catch(() => {});
  });
}

let schedulerTimer = null;
export function startIntelligenceScheduler() {
  if (schedulerTimer || !env.intelligenceScanIntervalMs || env.intelligenceScanIntervalMs < 60_000) {
    return null;
  }
  schedulerTimer = setInterval(() => {
    runIntelligenceScan({
      triggerType: "scheduled",
      scope: "all",
      startedBy: "scheduled-job",
      throwOnConcurrent: false,
    }).catch(() => {});
  }, env.intelligenceScanIntervalMs);
  if (typeof schedulerTimer.unref === "function") schedulerTimer.unref();
  return schedulerTimer;
}

export function stopIntelligenceScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}

const ALLOWED_REVIEW_REASON_CODES = new Set([
  "",
  "confirmed_duplicate",
  "legitimate_transfer",
  "permitted_dual_enrollment",
  "family_shared_contact",
  "common_name_coincidence",
  "data_entry_typo",
  "intake_reconciled",
  "escalated_for_regulator",
  "other",
]);

export async function reviewIntelligenceAlert({
  alertId,
  newStatus,
  expectedReviewVersion,
  expectedStatus = null,
  evidenceSummary = "",
  reviewNotes = "",
  reasonCode = "",
  evidenceRefs = [],
  checklist = {},
  escalatedToAdmin = false,
  reviewer,
  _testTxFailureHook = null,
}) {
  const validStatuses = [
    "Open",
    "Under Review",
    "Confirmed Issue",
    "False Positive",
    "Resolved",
    "Superseded",
    "Out of Scope",
  ];
  if (!validStatuses.includes(newStatus)) {
    throw new HttpError(400, "Invalid alert review status.");
  }
  if (
    expectedReviewVersion === undefined ||
    expectedReviewVersion === null ||
    expectedReviewVersion === "" ||
    typeof expectedReviewVersion === "boolean" ||
    typeof expectedReviewVersion === "object"
  ) {
    throw new HttpError(
      400,
      "Valid integer expectedReviewVersion is required for optimistic concurrency control."
    );
  }
  const parsedExpectedVersion = Number(expectedReviewVersion);
  if (!Number.isInteger(parsedExpectedVersion) || parsedExpectedVersion < 0) {
    throw new HttpError(
      400,
      "expectedReviewVersion must be a non-negative integer matching the alert version you viewed."
    );
  }
  const cleanReasonCode = String(reasonCode || "").trim();
  if (!ALLOWED_REVIEW_REASON_CODES.has(cleanReasonCode)) {
    throw new HttpError(400, "Invalid review rationale category.");
  }
  const sensitiveStatuses = [
    "Confirmed Issue",
    "False Positive",
    "Resolved",
    "Superseded",
    "Out of Scope",
  ];
  const cleanNotes = String(reviewNotes || "").trim();
  const cleanEvidence = String(evidenceSummary || "").trim();
  const wantEscalation = Boolean(escalatedToAdmin);

  const cleanChecklist = {
    identityDocsChecked: Boolean(checklist?.identityDocsChecked),
    nodalOfficerVerified: Boolean(checklist?.nodalOfficerVerified),
    dualEnrollmentOrTransferChecked: Boolean(checklist?.dualEnrollmentOrTransferChecked),
  };
  const cleanStructuredRefs = Array.isArray(evidenceRefs)
    ? evidenceRefs
        .map((item) => ({
          type: String(item?.type || "Document").trim().slice(0, 60),
          refId: String(item?.refId || "").trim().slice(0, 80),
          label: String(item?.label || "").trim().slice(0, 120),
        }))
        .filter((item) => item.refId || item.label)
        .slice(0, 10)
    : [];

  const isAdmin = reviewer.role === "admin" || reviewer.role === "aicte";
  const normalizeReviewText = (v) =>
    String(v || "")
      .trim()
      .replace(/\s+/g, " ");

  let txResult = null;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const alert = await IntelligenceAlert.findOne({ id: alertId }).session(session).lean();
      if (!alert) {
        throw new HttpError(404, "Intelligence alert not found.");
      }

      if (!isAdmin) {
        if (alert.crossInstitution || alert.instituteId !== reviewer.instituteId) {
          throw new HttpError(
            403,
            "Forbidden: cross-institution and external-campus alerts are restricted to authorized Platform Admins."
          );
        }

        if (cleanStructuredRefs.length > 0) {
          const refIds = [...new Set(cleanStructuredRefs.map((r) => r.refId).filter(Boolean))];
          if (refIds.length > 0) {
            const [refDocs, refStudents, refIntakes] = await Promise.all([
              Document.find({ id: { $in: refIds } }).select("id studentId").session(session).lean(),
              Student.find({ id: { $in: refIds } }).select("id instituteId").session(session).lean(),
              SeatIntake.find({ id: { $in: refIds } }).select("id instituteId").session(session).lean(),
            ]);

            for (const intake of refIntakes) {
              if (intake.instituteId !== reviewer.instituteId) {
                throw new HttpError(403, "Forbidden: evidence seat intake belongs to another institution.");
              }
            }
            const docStudentIds = refDocs.map((d) => d.studentId).filter(Boolean);
            const docStudents =
              docStudentIds.length > 0
                ? await Student.find({ id: { $in: docStudentIds } }).select("id instituteId").session(session).lean()
                : [];
            for (const st of [...refStudents, ...docStudents]) {
              if (st.instituteId !== reviewer.instituteId) {
                throw new HttpError(403, "Forbidden: evidence record or document belongs to an external institution.");
              }
            }
          }
        }
      }

      const currentVersion = resolveAlertReviewVersion(alert);
      if (parsedExpectedVersion !== currentVersion) {
        const conflictErr = new HttpError(
          409,
          `Concurrent review update detected: alert is now at version ${currentVersion} (status "${alert.reviewStatus}"). Your unsaved draft was preserved; reload and retry.`
        );
        conflictErr.code = "VERSION_CONFLICT";
        conflictErr.details = {
          code: "VERSION_CONFLICT",
          expectedReviewVersion: parsedExpectedVersion,
          currentReviewVersion: currentVersion,
          currentReviewStatus: alert.reviewStatus,
          lastReviewedBy: alert.lastReviewedBy || null,
          lastReviewedAt: alert.lastReviewedAt || null,
        };
        throw conflictErr;
      }

      if (expectedStatus && alert.reviewStatus !== String(expectedStatus).trim()) {
        const statusErr = new HttpError(
          409,
          `Concurrent review update detected: alert status changed from "${expectedStatus}" to "${alert.reviewStatus}". Refresh and retry.`
        );
        statusErr.code = "STATUS_CONFLICT";
        statusErr.details = {
          code: "STATUS_CONFLICT",
          currentReviewVersion: currentVersion,
          currentReviewStatus: alert.reviewStatus,
        };
        throw statusErr;
      }

      const prevStatus = alert.reviewStatus;
      const newlyEscalated = wantEscalation && !alert.escalatedToAdmin;
      if (newStatus === prevStatus && !newlyEscalated) {
        if (!cleanNotes && !cleanEvidence && !cleanReasonCode && cleanStructuredRefs.length === 0) {
          throw new HttpError(
            409,
            `No changes detected: alert is already "${prevStatus}". Provide new review notes or choose a different status.`
          );
        }
        const latestReview = await IntelligenceReview.findOne({ alertId: alert.id })
          .sort({ reviewedAt: -1 })
          .session(session)
          .lean();
        if (
          latestReview &&
          normalizeReviewText(latestReview.reviewNotes) === normalizeReviewText(cleanNotes) &&
          normalizeReviewText(latestReview.evidenceSummary) ===
            normalizeReviewText(cleanEvidence) &&
          String(latestReview.reasonCode || "") === cleanReasonCode
        ) {
          throw new HttpError(
            409,
            "Duplicate review submission blocked: status, rationale, evidence reference, and notes match the most recent review entry."
          );
        }
      }

      if (newStatus === "Under Review" && cleanNotes.length < 5) {
        throw new HttpError(
          400,
          'Meaningful reviewer notes (minimum 5 characters) are required when transitioning an alert to "Under Review".'
        );
      }

      if (sensitiveStatuses.includes(newStatus)) {
        if (cleanNotes.length < 5) {
          throw new HttpError(
            400,
            `Review notes (minimum 5 characters) are required when marking an alert as "${newStatus}".`
          );
        }
        if (cleanEvidence.length < 3 && cleanStructuredRefs.length === 0) {
          throw new HttpError(
            400,
            `Supporting evidence reference (minimum 3 characters or structured reference) is required when marking an alert as "${newStatus}".`
          );
        }
      }

      const nowIso = new Date().toISOString();
      const nextVersion = currentVersion + 1;
      const alertSet = {
        reviewStatus: newStatus,
        lastReviewedBy: reviewer.name,
        lastReviewedAt: nowIso,
        reviewVersion: nextVersion,
        ...(cleanReasonCode ? { lastReasonCode: cleanReasonCode } : {}),
      };
      if (newlyEscalated) {
        alertSet.escalatedToAdmin = true;
        alertSet.escalatedAt = nowIso;
        alertSet.escalatedBy = reviewer.name;
      }

      const versionFilter =
        currentVersion === 0
          ? {
              $or: [
                { reviewVersion: { $exists: false } },
                { reviewVersion: null },
                { reviewVersion: 0 },
              ],
            }
          : { reviewVersion: currentVersion };

      const atomicFilter = {
        id: alert.id,
        reviewStatus: prevStatus,
        ...versionFilter,
        ...(!isAdmin ? { instituteId: reviewer.instituteId, crossInstitution: false } : {}),
      };

      const updatedAlert = await IntelligenceAlert.findOneAndUpdate(
        atomicFilter,
        { $set: alertSet },
        { new: true, session }
      ).lean();

      if (!updatedAlert) {
        const raceErr = new HttpError(
          409,
          "Concurrent review update detected: another reviewer modified this alert simultaneously. Reload the latest alert version and retry."
        );
        raceErr.code = "CONCURRENT_MODIFICATION";
        throw raceErr;
      }

      const [reviewDoc] = await IntelligenceReview.create(
        [
          {
            id: createId("irv"),
            alertId: alert.id,
            alertKey: alert.alertKey,
            instituteId: alert.instituteId || null,
            previousStatus: prevStatus,
            newStatus,
            reviewerId: reviewer.id,
            reviewerName: reviewer.name,
            reviewerRole: reviewer.role,
            reasonCode: cleanReasonCode || (newlyEscalated ? "escalated_for_regulator" : ""),
            evidenceSummary: cleanEvidence,
            evidenceRefs: cleanStructuredRefs,
            checklist: cleanChecklist,
            escalatedToAdmin: Boolean(alert.escalatedToAdmin || wantEscalation),
            reviewNotes: cleanNotes,
            reviewedAt: nowIso,
            isDemo: Boolean(alert.isDemo),
          },
        ],
        { session }
      );

      if (
        typeof _testTxFailureHook === "function" &&
        ["development", "test"].includes(env.nodeEnv)
      ) {
        await _testTxFailureHook({ alert: updatedAlert, review: reviewDoc });
      }

      const auditOrigin = alert.isDemo
        ? "demo"
        : alert.dataOrigin === "synthetic_test"
          ? "synthetic_test"
          : "registered";

      await AuditLog.create(
        [
          {
            id: createId("aud"),
            timestamp: nowIso,
            actorName: reviewer.name,
            actorRole: reviewer.role.toUpperCase(),
            action: newlyEscalated
              ? "INTELLIGENCE_ALERT_ESCALATED"
              : "INTELLIGENCE_ALERT_REVIEWED",
            target: `${alert.id} (${alert.riskCategory} · ${alert.riskScore})`,
            details: `Transitioned status from "${prevStatus}" to "${newStatus}" (v${currentVersion}->v${nextVersion})${cleanReasonCode ? ` [Reason: ${cleanReasonCode}]` : ""}${newlyEscalated ? " [Escalated to Platform Admin]" : ""} — Evidence: ${cleanEvidence || cleanStructuredRefs.map((r) => r.refId || r.label).join(", ") || "None"}`,
            instituteId: alert.instituteId || null,
            studentId: null,
            isDemo: Boolean(alert.isDemo),
            auditScope: auditOrigin === "registered" ? "real" : auditOrigin,
            dataOrigin: auditOrigin,
            sortOrder: Date.now(),
          },
        ],
        { session }
      );

      txResult = {
        alert: serializeIntelligenceAlert(updatedAlert),
        review: reviewDoc.toObject(),
      };
    });
  } catch (err) {
    const isTxWriteConflict =
      err?.code === 112 ||
      err?.codeName === "WriteConflict" ||
      (err?.hasErrorLabel && err.hasErrorLabel("TransientTransactionError")) ||
      (Array.isArray(err?.errorLabels) && err.errorLabels.includes("TransientTransactionError"));
    if (isTxWriteConflict) {
      const conflictErr = new HttpError(
        409,
        "Concurrent review update detected under simultaneous transaction contention. Reload the latest alert version and retry."
      );
      conflictErr.code = "CONCURRENT_MODIFICATION";
      throw conflictErr;
    }
    throw err;
  } finally {
    await session.endSession();
  }

  return txResult;
}

export async function buildAdminIntelligenceOverview({
  scope = "all",
  academicYear = null,
  riskCategory = "All",
  reviewStatus = "All",
  category = "All",
  instituteId = "All",
  q = "",
  page = 1,
  limit = 10,
} = {}) {
  const normalizedScope = normalizeDatasetScope(scope);
  const scopeFilter = buildMongoScopeFilter(normalizedScope);

  const fullScanQuery = {
    status: "completed",
    triggerType: { $ne: "targeted" },
    scope: normalizedScope,
  };

  const [
    instDocsAll,
    studentDocsAll,
    userDocsAll,
    seatIntakes,
    allScopedAlerts,
    lastFullScan,
    lastTargetedScan,
    dupAttemptCount,
    riskTrendDocs,
  ] = await Promise.all([
    Institution.find({}).lean(),
    Student.find({})
      .select(
        "id name email mobile dob apaarId instituteId isDemo dataOrigin institutionLinkStatus recordStatus course branch admissionYear createdAt apaarVerification institutionVerification"
      )
      .lean(),
    User.find({}).select("id studentId authProviders email isDemo dataOrigin").lean(),
    SeatIntake.find(scopeFilter).lean(),
    IntelligenceAlert.find(scopeFilter).sort({ riskScore: -1, lastSeenAt: -1 }).lean(),
    IntelligenceScan.findOne(fullScanQuery).sort({ startedAt: -1 }).lean(),
    IntelligenceScan.findOne({ status: "completed", triggerType: "targeted" })
      .sort({ startedAt: -1 })
      .lean(),
    DuplicateAttempt.countDocuments(scopeFilter),
    RiskTrendSnapshot.find({ scope: normalizedScope, instituteId: null })
      .sort({ scannedAt: -1 })
      .limit(16)
      .lean(),
  ]);

  const instMapAll = new Map(instDocsAll.map((i) => [i.id, i]));
  const userByStuAll = new Map();
  for (const u of userDocsAll) {
    if (u?.studentId) userByStuAll.set(u.studentId, u);
  }
  const datasetBreakdown = summarizeDatasetBreakdown({
    students: studentDocsAll,
    institutions: instDocsAll,
    users: userDocsAll,
  });

  const instDocs =
    normalizedScope === "all"
      ? instDocsAll
      : instDocsAll.filter((i) =>
          normalizedScope === "demo"
            ? i.isDemo || i.dataOrigin === "demo"
            : normalizedScope === "synthetic_test"
              ? i.dataOrigin === "synthetic_test"
              : !i.isDemo && i.dataOrigin !== "synthetic_test"
        );
  const students = studentDocsAll.filter((s) =>
    resolveEffectiveDatasetScopeMatch(
      s,
      normalizedScope,
      instMapAll.get(s.instituteId),
      userByStuAll.get(s.id)
    )
  );
  const instMap = new Map(instDocs.map((i) => [i.id, i]));
  const overviewCampusStudents =
    scope === "synthetic_test"
      ? students
      : students.filter(
          (s) =>
            resolveStudentEffectivePartition(
              s,
              instMapAll.get(s.instituteId),
              userByStuAll.get(s.id)
            ) !== "synthetic_test" ||
            instMap.get(s.instituteId)?.dataOrigin === "synthetic_test"
        );
  const seatIntakeSummary = computeSeatIntakeAnalysis({
    students: overviewCampusStudents,
    seatIntakes,
    institutionsMap: instMap,
    academicYearFilter: academicYear ? Number(academicYear) : null,
    instituteFilter: instituteId && instituteId !== "All" ? instituteId : null,
  });
  const anomalyStats = detectHistoricalAdmissionAnomalies(overviewCampusStudents, instMap);

  const openOrActive = allScopedAlerts.filter(
    (a) =>
      !["False Positive", "Resolved", "Superseded", "Out of Scope"].includes(
        a.reviewStatus
      )
  );
  const riskDistribution = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  const instRiskMap = new Map();
  const uniqueAffectedStudentsSet = new Set();
  const uniqueDupStudentsSet = new Set();

  for (const a of openOrActive) {
    riskDistribution[a.riskCategory] = (riskDistribution[a.riskCategory] || 0) + 1;
    for (const sid of a.studentIds || []) {
      if (sid) {
        uniqueAffectedStudentsSet.add(sid);
        if (a.category === "Duplicate Identity") uniqueDupStudentsSet.add(sid);
      }
    }
    const targets =
      Array.isArray(a.relatedInstituteIds) && a.relatedInstituteIds.length > 0
        ? a.relatedInstituteIds
        : a.instituteId
          ? [a.instituteId]
          : [];
    for (const targetInst of targets) {
      if (!instRiskMap.has(targetInst)) {
        const inst = instMap.get(targetInst);
        instRiskMap.set(targetInst, {
          instituteId: targetInst,
          instituteName: inst?.name || targetInst,
          instituteCode: inst?.code || "",
          alertCount: 0,
          criticalHighCount: 0,
          maxRiskScore: 0,
          scoreSum: 0,
        });
      }
      const entry = instRiskMap.get(targetInst);
      entry.alertCount++;
      if (["Critical", "High"].includes(a.riskCategory)) entry.criticalHighCount++;
      entry.maxRiskScore = Math.max(entry.maxRiskScore, a.riskScore || 0);
      entry.scoreSum += a.riskScore || 0;
    }
  }

  // Read-only provenance classification breakdown (does not mutate records)
  const provenanceCounts = {
    registered_real: 0,
    demo: 0,
    confirmed_synthetic_test: 0,
    uncertain: 0,
  };
  for (const st of students) {
    const prov = classifyStudentProvenance(
      st,
      instMapAll.get(st.instituteId),
      userByStuAll.get(st.id)
    );
    provenanceCounts[prov.bucket] = (provenanceCounts[prov.bucket] || 0) + 1;
  }

  const duplicateMatchingPairs = openOrActive.filter(
    (a) => a.category === "Duplicate Identity"
  ).length;

  const scopedStuIds = overviewCampusStudents.map((s) => s.id);
  const scopedDocuments =
    scopedStuIds.length > 0
      ? await Document.find({ studentId: { $in: scopedStuIds } })
          .select("id studentId status")
          .lean()
      : [];

  const complianceRows = instDocs.map((inst) => {
    const instAlerts = openOrActive.filter(
      (a) =>
        a.instituteId === inst.id ||
        (Array.isArray(a.relatedInstituteIds) && a.relatedInstituteIds.includes(inst.id))
    );
    return evaluateInstitutionCompliance({
      institution: inst,
      students: overviewCampusStudents,
      documents: scopedDocuments,
      seatIntakes,
      activeAlerts: instAlerts,
    });
  });
  const complianceMap = new Map(complianceRows.map((c) => [c.instituteId, c]));
  const scoredRows = complianceRows.filter((r) => r.complianceScore !== null);
  const complianceSummary = {
    formulaVersion: COMPLIANCE_FORMULA_VERSION,
    officialApisConnected: false,
    totals: {
      institutionsCount: complianceRows.length,
      avgComplianceScore:
        scoredRows.length > 0
          ? Math.round(
              scoredRows.reduce((acc, r) => acc + r.complianceScore, 0) /
                scoredRows.length
            )
          : null,
      avgRiskScore:
        complianceRows.length > 0
          ? Math.round(
              complianceRows.reduce((acc, r) => acc + r.institutionRiskScore, 0) /
                complianceRows.length
            )
          : 0,
      strongReadinessCount: complianceRows.filter(
        (r) => r.complianceBand === "Strong Readiness"
      ).length,
      moderateGapsCount: complianceRows.filter((r) => r.complianceBand === "Moderate Gaps")
        .length,
      needsRemediationCount: complianceRows.filter(
        (r) => r.complianceBand === "Needs Remediation"
      ).length,
      missingGradingConfigCount: complianceRows.filter(
        (r) => !r.pillars.academicConfig.hasGradingScale
      ).length,
      missingDefaultCreditsCount: complianceRows.filter(
        (r) => !r.pillars.academicConfig.hasDefaultCredits
      ).length,
    },
    rows: [...complianceRows].sort(
      (a, b) => (a.complianceScore ?? -1) - (b.complianceScore ?? -1) || b.institutionRiskScore - a.institutionRiskScore
    ),
  };

  const institutionRiskBreakdown = [...instRiskMap.values()]
    .map((e) => {
      const comp = complianceMap.get(e.instituteId);
      return {
        ...e,
        avgRiskScore: e.alertCount > 0 ? Math.round(e.scoreSum / e.alertCount) : 0,
        complianceScore: comp ? comp.complianceScore : null,
        complianceBand: comp ? comp.complianceBand : "",
      };
    })
    .sort((a, b) => b.maxRiskScore - a.maxRiskScore || b.alertCount - a.alertCount);

  const cleanQ = String(q || "").trim().toLowerCase();
  const filteredAlerts = allScopedAlerts.filter((a) => {
    if (riskCategory !== "All" && a.riskCategory !== riskCategory) return false;
    if (reviewStatus !== "All" && a.reviewStatus !== reviewStatus) return false;
    if (category !== "All" && a.category !== category) return false;
    if (
      instituteId &&
      instituteId !== "All" &&
      a.instituteId !== instituteId &&
      !(a.relatedInstituteIds || []).includes(instituteId)
    ) {
      return false;
    }
    if (cleanQ) {
      const hay = `${a.id} ${a.title} ${a.category} ${a.explanation} ${(a.maskedApaars || []).join(" ")} ${(a.studentIds || []).join(" ")}`.toLowerCase();
      if (!hay.includes(cleanQ)) return false;
    }
    return true;
  });

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
  const pagedAlerts = filteredAlerts
    .slice((safePage - 1) * safeLimit, safePage * safeLimit)
    .map(serializeIntelligenceAlert);

  const availableYears = [
    ...new Set([
      ...students.map((s) => Number(s.admissionYear)).filter(Boolean),
      ...seatIntakes.map((s) => Number(s.academicYear)).filter(Boolean),
    ]),
  ].sort((a, b) => b - a);

  const suspiciousApaarSignalsCount = openOrActive.filter(
    (a) => a.category === "Suspicious APAAR"
  ).length;

  return {
    providerStatus: getIntelligenceProviderStatus(),
    thresholds: ANOMALY_THRESHOLDS,
    complianceFormulaVersion: COMPLIANCE_FORMULA_VERSION,
    disclaimer: MODEL_DISCLAIMER,
    lastScan: lastFullScan,
    lastFullScan,
    lastTargetedScan,
    provenanceCounts,
    datasetBreakdown,
    kpis: {
      totalEligibleStudents: students.length,
      lastFullScanRecords: lastFullScan ? lastFullScan.recordsScanned : null,
      lastFullScanStatus: lastFullScan ? lastFullScan.status : "Not Yet Scanned",
      lastTargetedScanRecords: lastTargetedScan ? lastTargetedScan.recordsScanned : 0,
      totalRecordsScanned: lastFullScan ? lastFullScan.recordsScanned : null,
      totalBlockedDuplicateAttempts: dupAttemptCount,
      uniqueConflictingPairs: duplicateMatchingPairs,
      duplicateMatchingPairs,
      uniqueAffectedStudents: uniqueAffectedStudentsSet.size,
      potentialDuplicateStudents: uniqueDupStudentsSet.size,
      suspiciousApaarSignals: suspiciousApaarSignalsCount,
      suspiciousApaarSubmissions: suspiciousApaarSignalsCount,
      admissionAnomalies: openOrActive.filter((a) =>
        ["Admission Anomaly", "Seat Intake Excess"].includes(a.category)
      ).length,
      criticalAndHighAlerts:
        (riskDistribution.Critical || 0) + (riskDistribution.High || 0),
      totalActiveAlerts: openOrActive.length,
    },
    riskDistribution,
    institutionRiskBreakdown,
    complianceSummary,
    riskTrends: [...riskTrendDocs].reverse(),
    admissionAnomalyTrends: anomalyStats,
    seatIntakeSummary,
    availableYears,
    institutes: instDocs.map((i) => ({ id: i.id, name: i.name, code: i.code })),
    alerts: pagedAlerts,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total: filteredAlerts.length,
      totalPages: Math.max(1, Math.ceil(filteredAlerts.length / safeLimit)),
    },
  };
}

export async function buildInstituteIntelligenceOverview({
  instituteId,
  academicYear = null,
  riskCategory = "All",
  reviewStatus = "All",
  q = "",
  page = 1,
  limit = 10,
} = {}) {
  const [
    instDoc,
    students,
    seatIntakes,
    singleInstAlerts,
    crossEscalationsCount,
    campusBlockedAttemptsCount,
    lastCampusScan,
    lastTargetedScan,
    campusRiskAssessment,
    campusTrendDocs,
  ] = await Promise.all([
    Institution.findOne({ id: instituteId }).lean(),
    Student.find({ instituteId })
      .select(
        "id instituteId isDemo dataOrigin institutionLinkStatus recordStatus course branch admissionYear createdAt apaarVerification institutionVerification"
      )
      .lean(),
    SeatIntake.find({ instituteId }).lean(),
    // STRICT isolation: institutions NEVER receive cross-institution alert details
    IntelligenceAlert.find({ instituteId, crossInstitution: false })
      .sort({ riskScore: -1, lastSeenAt: -1 })
      .lean(),
    IntelligenceAlert.countDocuments({
      crossInstitution: true,
      relatedInstituteIds: instituteId,
      reviewStatus: {
        $nin: ["False Positive", "Resolved", "Superseded", "Out of Scope"],
      },
    }),
    DuplicateAttempt.countDocuments({
      $or: [{ existingInstituteId: instituteId }, { attemptedInstituteId: instituteId }],
    }),
    IntelligenceScan.findOne({
      status: "completed",
      $or: [
        { scope: "institution", targetId: instituteId },
        { scope: { $in: ["all", "real"] }, triggerType: { $ne: "targeted" } },
      ],
    })
      .sort({ startedAt: -1 })
      .lean(),
    IntelligenceScan.findOne({
      status: "completed",
      triggerType: "targeted",
      scope: "institution",
      targetId: instituteId,
    })
      .sort({ startedAt: -1 })
      .lean(),
    RiskAssessment.findOne({ entityType: "institution", entityId: instituteId }).lean(),
    RiskTrendSnapshot.find({ scope: "institution", instituteId })
      .sort({ scannedAt: -1 })
      .limit(16)
      .lean(),
  ]);

  const instMap = instDoc ? new Map([[instDoc.id, instDoc]]) : new Map();
  const seatIntakeSummary = computeSeatIntakeAnalysis({
    students,
    seatIntakes,
    institutionsMap: instMap,
    academicYearFilter: academicYear ? Number(academicYear) : null,
    instituteFilter: instituteId,
  });
  const anomalyStats = detectHistoricalAdmissionAnomalies(students, instMap);

  const openOrActive = singleInstAlerts.filter(
    (a) =>
      !["False Positive", "Resolved", "Superseded", "Out of Scope"].includes(
        a.reviewStatus
      )
  );
  const riskDistribution = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  const uniqueCampusAffected = new Set();
  for (const a of openOrActive) {
    riskDistribution[a.riskCategory] = (riskDistribution[a.riskCategory] || 0) + 1;
    for (const sid of a.studentIds || []) {
      if (sid) uniqueCampusAffected.add(sid);
    }
  }

  const cleanQ = String(q || "").trim().toLowerCase();
  const filteredAlerts = singleInstAlerts.filter((a) => {
    if (riskCategory !== "All" && a.riskCategory !== riskCategory) return false;
    if (reviewStatus !== "All" && a.reviewStatus !== reviewStatus) return false;
    if (cleanQ) {
      const hay = `${a.id} ${a.title} ${a.category} ${a.explanation} ${(a.maskedApaars || []).join(" ")} ${(a.studentIds || []).join(" ")}`.toLowerCase();
      if (!hay.includes(cleanQ)) return false;
    }
    return true;
  });

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
  const pagedAlerts = filteredAlerts
    .slice((safePage - 1) * safeLimit, safePage * safeLimit)
    .map(serializeIntelligenceAlert);

  const availableYears = [
    ...new Set([
      ...students.map((s) => Number(s.admissionYear)).filter(Boolean),
      ...seatIntakes.map((s) => Number(s.academicYear)).filter(Boolean),
    ]),
  ].sort((a, b) => b - a);

  const campusStuIds = students.map((s) => s.id);
  const campusDocs =
    campusStuIds.length > 0
      ? await Document.find({ studentId: { $in: campusStuIds } })
          .select("id studentId status")
          .lean()
      : [];
  const campusCompliance = instDoc
    ? evaluateInstitutionCompliance({
        institution: instDoc,
        students,
        documents: campusDocs,
        seatIntakes,
        activeAlerts: openOrActive,
      })
    : null;

  return {
    providerStatus: getIntelligenceProviderStatus(),
    thresholds: ANOMALY_THRESHOLDS,
    complianceFormulaVersion: COMPLIANCE_FORMULA_VERSION,
    disclaimer: MODEL_DISCLAIMER,
    institute: instDoc ? { id: instDoc.id, name: instDoc.name, code: instDoc.code, isDemo: Boolean(instDoc.isDemo) } : null,
    lastScan: lastCampusScan,
    lastFullScan: lastCampusScan,
    lastTargetedScan,
    campusCompliance,
    campusRiskAssessment,
    riskTrends: [...campusTrendDocs].reverse(),
    kpis: {
      totalCampusEligibleStudents: students.length,
      lastCampusScanRecords: lastCampusScan ? (lastCampusScan.scope === "institution" ? lastCampusScan.recordsScanned : students.length) : null,
      lastCampusScanStatus: lastCampusScan ? lastCampusScan.status : "Not Yet Scanned",
      totalCampusStudentsScanned: lastCampusScan ? (lastCampusScan.scope === "institution" ? lastCampusScan.recordsScanned : students.length) : null,
      campusOpenAlerts: openOrActive.length,
      uniqueAffectedStudents: uniqueCampusAffected.size,
      totalBlockedDuplicateAttempts: campusBlockedAttemptsCount,
      suspiciousApaarSignals: openOrActive.filter(
        (a) => a.category === "Suspicious APAAR"
      ).length,
      criticalAndHighAlerts:
        (riskDistribution.Critical || 0) + (riskDistribution.High || 0),
      escalatedCrossInstituteCount: crossEscalationsCount,
      excessSeatPrograms: seatIntakeSummary.rows.filter(
        (r) => (r.excessAdmissions || 0) > 0
      ).length,
    },
    riskDistribution,
    admissionAnomalyTrends: anomalyStats,
    seatIntakeSummary,
    availableYears,
    alerts: pagedAlerts,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total: filteredAlerts.length,
      totalPages: Math.max(1, Math.ceil(filteredAlerts.length / safeLimit)),
    },
  };
}
