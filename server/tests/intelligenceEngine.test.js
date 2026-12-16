import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getIntelligenceProviderStatus } from "../src/integrations/intelligenceProvider.js";
import {
  calculateRiskScore,
  computeNameSimilarity,
  computeSeatIntakeAnalysis,
  deriveRiskCategory,
  detectHistoricalAdmissionAnomalies,
  normalizeStudentName,
  validateApaarSyntax,
} from "../src/services/intelligenceEngine.js";

describe("EduRaksh AI Intelligence Engine — Explainable Rules & Statistical Units", () => {
  it("normalizes student names cleanly and distinguishes fuzzy matches from distinct names", () => {
    assert.equal(normalizeStudentName("Dr. Aarav K. Sharma"), "aarav k sharma");
    const highSim = computeNameSimilarity("Ananya K. Verma", "Ananya Verma");
    const typoSim = computeNameSimilarity("Rohan Kulkarni", "Rohaan Kulkarni");
    const lowSim = computeNameSimilarity("Ananya Verma", "Vikramaditya Singh");

    assert.ok(highSim >= 0.85, `Expected high similarity >=0.85, got ${highSim}`);
    assert.ok(typoSim >= 0.88, `Expected typo similarity >=0.88, got ${typoSim}`);
    assert.ok(lowSim < 0.65, `Expected unrelated similarity <0.65, got ${lowSim}`);
  });

  it("distinguishes APAAR format validation from official government verification", () => {
    const valid = validateApaarSyntax("918273645512");
    assert.equal(valid.formatValid, true);
    assert.equal(valid.suspiciousPattern, false);

    const badLen = validateApaarSyntax("12345");
    assert.equal(badLen.formatValid, false);

    const repeated = validateApaarSyntax("111111111111");
    assert.equal(repeated.formatValid, false);
    assert.equal(repeated.suspiciousPattern, true);

    const provider = getIntelligenceProviderStatus();
    assert.equal(provider.mode, "RULE_BASED_STATISTICAL");
    assert.equal(provider.trainedMlActive, false);
    assert.equal(provider.externalAiSendingPii, false);
    assert.equal(provider.officialGovernmentApaarConnected, false);
  });

  it("applies exact risk weights, avoids double-counting correlated signals, and caps at 100", () => {
    assert.equal(deriveRiskCategory(0), "Low");
    assert.equal(deriveRiskCategory(39), "Low");
    assert.equal(deriveRiskCategory(40), "Medium");
    assert.equal(deriveRiskCategory(69), "Medium");
    assert.equal(deriveRiskCategory(70), "High");
    assert.equal(deriveRiskCategory(89), "High");
    assert.equal(deriveRiskCategory(90), "Critical");
    assert.equal(deriveRiskCategory(100), "Critical");

    // Correlated signals in duplicate_identity_core MUST NOT double count (95 + 30 -> 95)
    const correlated = calculateRiskScore([
      { code: "CONFLICTING_DUPLICATE_APAAR" },
      { code: "SIMILAR_NAME_MATCHING_DOB" },
    ]);
    assert.equal(correlated.riskScore, 95);
    assert.equal(correlated.riskCategory, "Critical");
    assert.equal(
      correlated.triggeredRules.find((r) => r.code === "SIMILAR_NAME_MATCHING_DOB")?.counted,
      false
    );

    // Independent groups sum & cap cleanly at 100
    const capped = calculateRiskScore([
      { code: "EXCESS_APPROVED_SEAT_INTAKE" }, // 80
      { code: "INVALID_APAAR_FORMAT" }, // 40
      { code: "ACADEMIC_RECORD_INCONSISTENCY" }, // 25
    ]);
    assert.equal(capped.riskScore, 100);
    assert.equal(capped.riskCategory, "Critical");
  });

  it("evaluates seat intake comparisons and refuses to invent missing approved limits", () => {
    const instMap = new Map([
      ["inst-1", { id: "inst-1", name: "Test Tech", code: "TT01", isDemo: false }],
    ]);
    const students = [
      { id: "s1", instituteId: "inst-1", institutionLinkStatus: "linked", recordStatus: "Active", admissionYear: 2026, course: "B.Tech", branch: "CSE" },
      { id: "s2", instituteId: "inst-1", institutionLinkStatus: "linked", recordStatus: "Active", admissionYear: 2026, course: "B.Tech", branch: "CSE" },
      { id: "s3", instituteId: "inst-1", institutionLinkStatus: "linked", recordStatus: "Active", admissionYear: 2026, course: "B.Tech", branch: "CSE" },
      { id: "s4", instituteId: "inst-1", institutionLinkStatus: "linked", recordStatus: "Active", admissionYear: 2026, course: "M.Tech", branch: "AI" },
    ];
    const seatIntakes = [
      {
        id: "intk-1",
        instituteId: "inst-1",
        academicYear: 2026,
        course: "B.Tech",
        branch: "CSE",
        approvedSeats: 2,
        source: "AICTE Approval Letter",
        verificationStatus: "Verified",
      },
    ];

    const analysis = computeSeatIntakeAnalysis({
      students,
      seatIntakes,
      institutionsMap: instMap,
    });

    const cse = analysis.rows.find((r) => r.course === "B.Tech");
    assert.equal(cse.approvedSeats, 2);
    assert.equal(cse.actualAdmissions, 3);
    assert.equal(cse.availableSeats, 0);
    assert.equal(cse.excessAdmissions, 1);
    assert.equal(cse.occupancyPct, 150);

    const mtech = analysis.rows.find((r) => r.course === "M.Tech");
    assert.equal(mtech.approvedSeats, null);
    assert.equal(mtech.verificationStatus, "Not Configured");
    assert.equal(mtech.excessAdmissions, null);
    assert.equal(mtech.actualAdmissions, 1);
  });

  it("reports insufficient historical baseline when <3 cohorts or <10 admissions and detects statistical spikes cleanly", () => {
    const instMap = new Map([["inst-a", { id: "inst-a", name: "Alpha Inst" }]]);
    const smallCohort = [
      { id: "1", instituteId: "inst-a", institutionLinkStatus: "linked", createdAt: "2026-01-10T00:00:00Z" },
      { id: "2", instituteId: "inst-a", institutionLinkStatus: "linked", createdAt: "2026-02-10T00:00:00Z" },
    ];
    const smallResult = detectHistoricalAdmissionAnomalies(smallCohort, instMap);
    assert.equal(smallResult.insufficientData, true);
    assert.equal(smallResult.spikeAnomalies.length, 0);

    // 11 normal baseline months of ~2 admissions/mo + sudden spike of 25 admissions -> Z >= 2.5
    const richCohort = [];
    let seq = 1;
    for (let m = 1; m <= 11; m++) {
      const mm = String(m).padStart(2, "0");
      for (let k = 0; k < 2; k++) {
        richCohort.push({
          id: `b-${seq++}`,
          instituteId: "inst-a",
          institutionLinkStatus: "linked",
          createdAt: `2025-${mm}-15T00:00:00Z`,
        });
      }
    }
    for (let k = 0; k < 25; k++) {
      richCohort.push({
        id: `sp-${seq++}`,
        instituteId: "inst-a",
        institutionLinkStatus: "linked",
        createdAt: "2025-12-10T00:00:00Z",
      });
    }
    const spikeResult = detectHistoricalAdmissionAnomalies(richCohort, instMap);
    assert.equal(spikeResult.insufficientData, false);
    assert.equal(spikeResult.spikeAnomalies.length, 1);
    assert.equal(spikeResult.spikeAnomalies[0].monthKey, "2025-12");
    assert.ok(spikeResult.spikeAnomalies[0].zScore >= 2.5);
  });
});
