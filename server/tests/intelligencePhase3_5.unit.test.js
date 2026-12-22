import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import {
  classifySeatIntakeStatus,
  COMPLIANCE_FORMULA_VERSION,
  detectOverlappingSeatIntakes,
  evaluateInstitutionCompliance,
} from "../src/services/complianceService.js";
import {
  classifyAuditLogPartition,
  resolveEffectiveDatasetScopeMatch,
  resolveStudentEffectivePartition,
} from "../src/services/datasetScopeService.js";
import {
  ANOMALY_THRESHOLDS,
  calculateRiskScore,
  classifyDobRelation,
  computeSeatIntakeAnalysis,
  detectHistoricalAdmissionAnomalies,
  evaluateAdvancedNameMatch,
  evaluatePairSignals,
  normalizeDob,
  normalizePhoneticName,
  resolveAlertReviewVersion,
  serializeIntelligenceAlert,
} from "../src/services/intelligenceEngine.js";

const clientApaarUrl = pathToFileURL("d:/Eduraksh/client/src/utils/apaar.js").href;
const { escapeCsvCell } = await import(clientApaarUrl);

describe("EduRaksh Phase 3.5 Comprehensive QA Unit Invariants", () => {
  it("handles zero-student institutions cleanly in Governance Readiness (compliance-v2.0) without misleading 0%", () => {
    const res = evaluateInstitutionCompliance({
      institution: {
        id: "inst-zero",
        name: "Zero Student Campus",
        code: "ZSC-01",
        status: "approved",
        defaultProgramCredits: 160,
        gradingConfig: { scale: 10 },
      },
      students: [],
      documents: [],
      seatIntakes: [],
      activeAlerts: [],
    });

    assert.equal(res.formulaVersion, COMPLIANCE_FORMULA_VERSION);
    assert.equal(res.disclaimers.isOfficialGovernmentCertification, false);
    assert.equal(res.pillars.studentIdentityReadiness.applicable, false);
    assert.equal(res.pillars.studentIdentityReadiness.verificationRatePct, null);
    assert.equal(res.pillars.seatIntakeGovernance.applicable, false);
    assert.equal(res.seatConfigStatus, "Not Configured");

    // 3 applicable pillars (20 each = 60 max), all 60 earned -> 100/100 rather than penalized by N/A 0%
    assert.equal(res.earnedPoints, 60);
    assert.equal(res.applicableMaxPoints, 60);
    assert.equal(res.complianceScore, 100);

    const pillarSum = res.pillarDetails
      .filter((p) => p.applicable)
      .reduce((acc, p) => acc + p.earned, 0);
    const maxSum = res.pillarDetails
      .filter((p) => p.applicable)
      .reduce((acc, p) => acc + p.max, 0);
    assert.equal(pillarSum, res.earnedPoints);
    assert.equal(maxSum, res.applicableMaxPoints);
  });

  it("distinguishes all 6 seat intake states, detects overlapping sanctions, and never triggers excess alerts when unconfigured/expired/future", () => {
    const refDate = "2026-12-22";
    const rows = [
      {
        id: "si-ver",
        instituteId: "inst-1",
        course: "B.Tech",
        branch: "CSE",
        academicYear: 2025,
        approvedSeats: 60,
        verificationStatus: "Verified",
        effectiveFrom: "2025-07-01",
        effectiveTo: "2028-06-30",
      },
      {
        id: "si-exp",
        instituteId: "inst-1",
        course: "B.Tech",
        branch: "ME",
        academicYear: 2024,
        approvedSeats: 30,
        verificationStatus: "Verified",
        effectiveFrom: "2024-07-01",
        effectiveTo: "2025-06-30",
      },
      {
        id: "si-fut",
        instituteId: "inst-1",
        course: "M.Tech",
        branch: "AI",
        academicYear: 2027,
        approvedSeats: 20,
        verificationStatus: "Verified",
        effectiveFrom: "2027-07-01",
        effectiveTo: "2030-06-30",
      },
      {
        id: "si-ov1",
        instituteId: "inst-1",
        course: "BCA",
        branch: "General",
        academicYear: 2026,
        approvedSeats: 50,
        verificationStatus: "Verified",
        effectiveFrom: "2026-01-01",
        effectiveTo: "2027-12-31",
      },
      {
        id: "si-ov2",
        instituteId: "inst-1",
        course: "BCA",
        branch: "General",
        academicYear: 2026,
        approvedSeats: 60,
        verificationStatus: "Unverified",
        effectiveFrom: "2026-06-01",
        effectiveTo: "2027-06-30",
      },
      {
        id: "si-self",
        instituteId: "inst-1",
        course: "MBA",
        branch: "Finance",
        academicYear: 2026,
        approvedSeats: 40,
        verificationStatus: "Unverified",
      },
    ];

    const conflicts = detectOverlappingSeatIntakes(rows);
    assert.equal(conflicts.has("si-ov1"), true);
    assert.equal(conflicts.has("si-ov2"), true);
    assert.equal(conflicts.has("si-ver"), false);

    assert.equal(classifySeatIntakeStatus(null, refDate, conflicts).configStatus, "Not Configured");
    assert.equal(classifySeatIntakeStatus(rows[0], refDate, conflicts).configStatus, "Verified and Active");
    assert.equal(classifySeatIntakeStatus(rows[1], refDate, conflicts).configStatus, "Expired");
    assert.equal(classifySeatIntakeStatus(rows[2], refDate, conflicts).configStatus, "Future Effective Date");
    assert.equal(classifySeatIntakeStatus(rows[3], refDate, conflicts).configStatus, "Conflicting or Overlapping Sanctions");
    assert.equal(classifySeatIntakeStatus(rows[5], refDate, conflicts).configStatus, "Self-Declared / Unverified");

    const students = [
      { id: "s1", instituteId: "inst-1", institutionLinkStatus: "linked", recordStatus: "Active", course: "B.Des", branch: "UI", admissionYear: 2026 },
      { id: "s2", instituteId: "inst-1", institutionLinkStatus: "linked", recordStatus: "Active", course: "B.Des", branch: "UI", admissionYear: 2026 },
    ];
    const summary = computeSeatIntakeAnalysis({
      students,
      seatIntakes: rows,
      institutionsMap: new Map([["inst-1", { id: "inst-1", name: "Campus", code: "C1" }]]),
      referenceDate: refDate,
    });
    const unconfRow = summary.rows.find((r) => r.course === "B.Des");
    assert.ok(unconfRow);
    assert.equal(unconfRow.configStatus, "Not Configured");
    assert.equal(unconfRow.excessAdmissions, null);
    assert.equal(unconfRow.approvedSeats, null);
    assert.equal(summary.totals.overlappingPrograms, 2);
    assert.equal(summary.totals.unknownExcessPrograms, 1);
  });

  it("enforces leave-one-out anomaly baselines, zero-MAD/stdDev safety, minimum 4 cohorts & 15 admissions, and date provenance", () => {
    assert.equal(ANOMALY_THRESHOLDS.minCohorts, 4);
    assert.equal(ANOMALY_THRESHOLDS.minAdmissions, 15);

    // Zero-MAD / zero-stdDev flat baseline: 4 earlier cohorts each with exactly 3 admissions + spike of 15 in Nov (non-peak month)
    const students = [];
    const instMap = new Map([["inst-flat", { id: "inst-flat", name: "Flat Baseline Campus" }]]);
    const months = ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03"];
    for (const m of months.slice(0, 4)) {
      for (let i = 0; i < 3; i++) {
        students.push({
          id: `f-${m}-${i}`,
          instituteId: "inst-flat",
          institutionLinkStatus: "linked",
          admissionDate: `${m}-15`,
        });
      }
    }
    for (let i = 0; i < 15; i++) {
      students.push({
        id: `spike-${i}`,
        instituteId: "inst-flat",
        institutionLinkStatus: "linked",
        admissionDate: "2026-03-10",
      });
    }

    const anomaly = detectHistoricalAdmissionAnomalies(students, instMap);
    assert.equal(anomaly.insufficientData, false);
    assert.equal(anomaly.spikeAnomalies.length, 1);
    assert.equal(anomaly.spikeAnomalies[0].monthKey, "2026-03");
    assert.ok(Number.isFinite(anomaly.spikeAnomalies[0].zScore));
    assert.equal(anomaly.dateProvenance.explicitAdmissionDateCount, 27);
    assert.equal(anomaly.dateProvenance.usesOnboardingFallback, false);

    // Below threshold (3 cohorts, 12 admissions) stays insufficientData
    const smallAnomaly = detectHistoricalAdmissionAnomalies(students.slice(0, 9), instMap);
    assert.equal(smallAnomaly.insufficientData, true);
    assert.equal(smallAnomaly.spikeAnomalies.length, 0);
  });

  it("isolates AuditLog partitions cleanly so synthetic/demo/all-scope scans never leak into Registered Monitoring", () => {
    const ctx = {
      syntheticStudentIds: new Set(["stu-syn"]),
      syntheticInstituteIds: new Set(["inst-syn"]),
      demoStudentIds: new Set(["stu-demo"]),
      demoInstituteIds: new Set(["inst-demo"]),
    };

    assert.equal(
      classifyAuditLogPartition({ action: "INTELLIGENCE_SCAN_COMPLETED", target: "synthetic_test" }, ctx),
      "synthetic_test"
    );
    assert.equal(
      classifyAuditLogPartition({ action: "INTELLIGENCE_SCAN_COMPLETED", target: "all" }, ctx),
      "platform_global"
    );
    assert.equal(
      classifyAuditLogPartition({ action: "INTELLIGENCE_SCAN_COMPLETED", auditScope: "real", dataOrigin: "registered", target: "real" }, ctx),
      "real"
    );
    assert.equal(
      classifyAuditLogPartition({ action: "VERIFICATION_REVIEWED", studentId: "stu-real", instituteId: "inst-real" }, ctx),
      "real"
    );
    assert.equal(
      classifyAuditLogPartition({ action: "STUDENT_RECORD_ACCESSED", details: "Actor test@eduraksh.test" }, ctx),
      "synthetic_test"
    );
    assert.equal(
      classifyAuditLogPartition({ action: "DEMO_DATABASE_RESET" }, ctx),
      "demo"
    );
  });

  it("neutralizes spreadsheet CSV formula injection payloads and handles invalid/missing/leap dates safely", () => {
    assert.equal(escapeCsvCell("=CMD|' /C calc'!A0"), '"\'=CMD|\' /C calc\'!A0"');
    assert.equal(escapeCsvCell("+1+1"), '"\'+1+1"');
    assert.equal(escapeCsvCell("-2+3"), '"\'-2+3"');
    assert.equal(escapeCsvCell("@SUM(A1:A2)"), '"\'@SUM(A1:A2)"');
    assert.equal(escapeCsvCell("\t=1+1"), '"\'\t=1+1"');
    assert.equal(escapeCsvCell('Normal "Campus"'), '"Normal ""Campus"""');

    // Invalid date / leap year / missing DOB / Unicode normalization
    assert.equal(normalizeDob("1999-02-29"), ""); // 1999 is not a leap year
    assert.equal(normalizeDob("2004-02-29"), "2004-02-29"); // 2004 is valid leap year
    assert.equal(classifyDobRelation("", "2004-06-14").relation, "missing");
    assert.equal(classifyDobRelation("not-a-date", "2004-06-14").relation, "missing");
    assert.equal(normalizePhoneticName("Åarav  Sharmā"), normalizePhoneticName("Aarav Sharma"));

    // Similar name + same DOB alone never escalates past Low non-punitive score
    const evalLow = evaluatePairSignals(
      { id: "a", name: "Rohan Sharma", dob: "2004-05-05", apaarId: "900000000001", instituteId: "i1" },
      { id: "b", name: "Rohan Shrama", dob: "2004-05-05", apaarId: "900000000002", instituteId: "i2" }
    );
    const scored = calculateRiskScore(evalLow.signals);
    assert.equal(scored.riskCategory, "Low");
    assert.ok(scored.riskScore <= 35);
    assert.ok(evaluateAdvancedNameMatch("Rohan Sharma", "Rohan Shrama").compositeSimilarity >= 0.88);
  });

  it("handles legacy alert reviewVersion (missing/null -> 0) and unifies legacy untagged synthetic vs uncertain scope partitioning", () => {
    assert.equal(resolveAlertReviewVersion({ id: "a1" }), 0);
    assert.equal(resolveAlertReviewVersion({ id: "a2", reviewVersion: null }), 0);
    assert.equal(resolveAlertReviewVersion({ id: "a3", reviewVersion: 3 }), 3);
    assert.equal(serializeIntelligenceAlert({ id: "a1", riskScore: 70 }).reviewVersion, 0);

    const legacyUntaggedFixture = {
      id: "s-untagged",
      name: "Aditi Kulkarni",
      dob: "2004-01-20",
      email: "sec.stu1.99999@eduraksh.test",
      isDemo: false,
    };
    const ambiguousStu = {
      id: "s-ambig",
      name: "Harshvardhan Rao",
      dob: "2004-08-09",
      email: "rao@regional.edu.in",
      isDemo: false,
    };
    const gmailRealStu = {
      id: "s-gmail",
      name: "Nisha Kapoor",
      dob: "2004-04-05",
      email: "nisha@gmail.com",
      isDemo: false,
    };

    assert.equal(resolveStudentEffectivePartition(legacyUntaggedFixture), "synthetic_test");
    assert.equal(resolveEffectiveDatasetScopeMatch(legacyUntaggedFixture, "real"), false);
    assert.equal(resolveEffectiveDatasetScopeMatch(legacyUntaggedFixture, "synthetic_test"), true);

    assert.equal(resolveStudentEffectivePartition(ambiguousStu), "real");
    assert.equal(resolveEffectiveDatasetScopeMatch(ambiguousStu, "real"), true);

    assert.equal(resolveStudentEffectivePartition(gmailRealStu), "real");
    assert.equal(resolveEffectiveDatasetScopeMatch(gmailRealStu, "real"), true);
  });
});
