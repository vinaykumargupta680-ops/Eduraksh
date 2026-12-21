import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getIntelligenceProviderStatus } from "../src/integrations/intelligenceProvider.js";
import { evaluateInstitutionCompliance } from "../src/services/complianceService.js";
import {
  calculateRiskScore,
  classifyDobRelation,
  computeNameSimilarity,
  computeSeatIntakeAnalysis,
  detectHistoricalAdmissionAnomalies,
  evaluateAdvancedNameMatch,
  evaluatePairSignals,
  INTELLIGENCE_RULE_VERSION,
  MIN_ANOMALY_ADMISSIONS,
  MIN_ANOMALY_COHORTS,
  normalizePhoneticName,
} from "../src/services/intelligenceEngine.js";

describe("EduRaksh Phase 3.0 Intelligence & Compliance Engine Units", () => {
  it("normalizes Indic transliterations and middle-initial expansions while rejecting distinct first names", () => {
    assert.equal(normalizePhoneticName("Phalguni Wikram"), normalizePhoneticName("Falguni Vikram"));
    assert.ok(
      computeNameSimilarity("Caran Sharma", "Karan Sharma") >= 0.9,
      "Expected phonetic transliteration match >= 0.90"
    );

    const expanded = evaluateAdvancedNameMatch("R K Sharma", "Rohan Kumar Sharma");
    assert.equal(expanded.initialAligned, true);
    assert.ok(expanded.compositeSimilarity >= 0.92);

    const wrongGiven = evaluateAdvancedNameMatch("Aarav K Sharma", "Rohan K Sharma");
    assert.equal(wrongGiven.initialAligned, false);
    assert.ok(wrongGiven.compositeSimilarity < 0.84);
  });

  it("classifies DOB transpositions and single-digit typos accurately", () => {
    assert.deepEqual(
      classifyDobRelation("2004-03-07", "2004-07-03").relation,
      "swapped_day_month"
    );
    assert.equal(classifyDobRelation("2004-03-07", "2004-07-03").matched, true);

    assert.equal(
      classifyDobRelation("2004-06-14", "2004-06-15").relation,
      "single_digit_typo"
    );
    assert.equal(classifyDobRelation("2004-06-14", "2005-11-22").relation, "conflict");
  });

  it("applies false-positive controls for common names and twin/household shared mobile numbers", () => {
    const freqMap = new Map([["ananya sharma", 6]]);
    const commonMatch = evaluateAdvancedNameMatch("Ananya Sharma", "Ananya Sharma", {
      cohortNameFreqMap: freqMap,
      cohortSize: 40,
    });
    assert.equal(commonMatch.commonNameGuard, true);

    // Twins sharing parent mobile & DOB with distinct first names must NOT escalate to conflicting program enrollment
    const twins = evaluatePairSignals(
      {
        id: "twin-1",
        name: "Aarav Verma",
        dob: "2004-06-14",
        mobile: "9811112222",
        apaarId: "911111111118",
        instituteId: "inst-1",
        course: "B.Tech",
        admissionYear: 2025,
      },
      {
        id: "twin-2",
        name: "Karan Verma",
        dob: "2004-06-14",
        mobile: "9811112222",
        apaarId: "922222222229",
        instituteId: "inst-2",
        course: "BBA",
        admissionYear: 2025,
      }
    );
    const twinScored = calculateRiskScore(twins.signals);
    assert.equal(twinScored.riskScore, 20);
    assert.equal(twinScored.riskCategory, "Low");
    assert.ok(
      !twinScored.triggeredRules.some((r) => r.code === "CONFLICTING_PROGRAM_ENROLLMENT")
    );

    // Swapped DOB day/month + phonetic name variation with corroborating email catches genuine collision
    const swappedCollision = evaluatePairSignals(
      {
        id: "dup-1",
        name: "Karan Verma",
        dob: "2004-03-07",
        email: "kverma.real@example.edu",
        instituteId: "inst-1",
        course: "B.Tech",
        admissionYear: 2025,
      },
      {
        id: "dup-2",
        name: "Caran Verma",
        dob: "2004-07-03",
        email: "kverma.real@example.edu",
        instituteId: "inst-2",
        course: "BCA",
        admissionYear: 2025,
      }
    );
    const dupScored = calculateRiskScore(swappedCollision.signals);
    assert.equal(dupScored.riskScore, 70);
    assert.equal(dupScored.riskCategory, "High");
    assert.ok(swappedCollision.matchBreakdown.dobRelation === "swapped_day_month");
  });

  it("enforces Phase 3 anomaly sample baselines (4 cohorts, 15 admissions) & Median/MAD spike guards", () => {
    assert.equal(MIN_ANOMALY_COHORTS, 4);
    assert.equal(MIN_ANOMALY_ADMISSIONS, 15);

    const instMap = new Map([["inst-b", { id: "inst-b", name: "Beta Campus" }]]);
    // 3 cohorts with 12 admissions -> insufficient under Phase 3 tightened baseline
    const borderline = [];
    for (let m = 1; m <= 3; m++) {
      for (let i = 0; i < 4; i++) {
        borderline.push({
          id: `b-${m}-${i}`,
          instituteId: "inst-b",
          institutionLinkStatus: "linked",
          createdAt: `2026-0${m}-10T00:00:00Z`,
        });
      }
    }
    const res = detectHistoricalAdmissionAnomalies(borderline, instMap);
    assert.equal(res.insufficientData, true);
    assert.equal(res.minCohortsRequired, 4);
    assert.equal(res.minAdmissionsRequired, 15);
    assert.equal(res.spikeAnomalies.length, 0);
  });

  it("tracks SeatIntake effective date windows (Active vs Scheduled vs Expired)", () => {
    const instMap = new Map([["inst-w", { id: "inst-w", name: "Window Campus", code: "WC1" }]]);
    const analysis = computeSeatIntakeAnalysis({
      students: [
        {
          id: "s1",
          instituteId: "inst-w",
          institutionLinkStatus: "linked",
          recordStatus: "Active",
          admissionYear: 2026,
          course: "B.Tech",
          branch: "CSE",
        },
      ],
      seatIntakes: [
        {
          id: "in-exp",
          instituteId: "inst-w",
          academicYear: 2026,
          course: "B.Tech",
          branch: "CSE",
          approvedSeats: 60,
          effectiveFrom: "2024-01-01",
          effectiveTo: "2025-12-31",
          verificationStatus: "Verified",
        },
        {
          id: "in-act",
          instituteId: "inst-w",
          academicYear: 2027,
          course: "MBA",
          branch: "Finance",
          approvedSeats: 60,
          effectiveFrom: "2026-01-01",
          effectiveTo: "2027-12-31",
          verificationStatus: "Verified",
        },
      ],
      institutionsMap: instMap,
      referenceDate: "2026-12-21",
    });

    assert.equal(analysis.rows.find((r) => r.id === "in-exp")?.effectiveWindowStatus, "Expired");
    assert.equal(analysis.rows.find((r) => r.id === "in-act")?.effectiveWindowStatus, "Active");
    assert.equal(analysis.totals.expiredPrograms, 1);
  });

  it("evaluates 5-pillar Institution Compliance & preserves truthful rule-based ML status", () => {
    const strong = evaluateInstitutionCompliance({
      institution: {
        id: "inst-ok",
        name: "Compliant Univ",
        code: "COMP1",
        status: "approved",
        gradingConfig: { scale: 10 },
        defaultProgramCredits: 160,
      },
      students: [
        {
          id: "stu-1",
          instituteId: "inst-ok",
          institutionLinkStatus: "linked",
          recordStatus: "Active",
          admissionYear: 2026,
          course: "B.Tech",
          branch: "CSE",
          institutionVerification: { status: "Verified" },
        },
      ],
      documents: [{ id: "d1", studentId: "stu-1", status: "Verified" }],
      seatIntakes: [
        {
          id: "in-1",
          instituteId: "inst-ok",
          academicYear: 2026,
          course: "B.Tech",
          branch: "CSE",
          approvedSeats: 60,
          verificationStatus: "Verified",
          effectiveFrom: "2026-01-01",
          effectiveTo: "2027-01-01",
        },
      ],
      activeAlerts: [],
      referenceDate: "2026-12-21",
    });

    assert.equal(strong.complianceScore, 100);
    assert.equal(strong.complianceBand, "Strong Readiness");
    assert.equal(strong.institutionRiskScore, 0);
    assert.equal(strong.remediationChecklist.length, 0);

    const provider = getIntelligenceProviderStatus();
    assert.equal(INTELLIGENCE_RULE_VERSION, "2.0.0-rules");
    assert.equal(provider.ruleVersion, "2.0.0-rules");
    assert.equal(provider.trainedMlActive, false);
    assert.equal(provider.externalAiSendingPii, false);
    assert.equal(provider.officialGovernmentApaarConnected, false);
    assert.equal(provider.officialAicteConnected, false);
  });
});
