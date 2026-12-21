import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getIntelligenceProviderStatus } from "../src/integrations/intelligenceProvider.js";
import {
  computeKeyedApaarHmac,
  computeLegacyApaarSha256,
  verifyApaarHashMatch,
} from "../src/services/integrityService.js";
import {
  buildMongoScopeFilter,
  classifyRecordDatasetPartition,
  matchesRecordDatasetScope,
  summarizeDatasetBreakdown,
} from "../src/services/datasetScopeService.js";
import {
  calculateRiskScore,
  classifyStudentProvenance,
  computeNameSimilarity,
  computeSeatIntakeAnalysis,
  deriveRiskCategory,
  detectHistoricalAdmissionAnomalies,
  evaluateAcademicRecordIntegrity,
  evaluatePairSignals,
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

  it("Phase 2 duplicate detection: similar name+DOB stays Low (30), corroboration escalates, transfers respected", () => {
    // 1. Similar name + same DOB alone with distinct valid APAARs & distinct contacts -> 30 Low ONLY
    const similarAlone = evaluatePairSignals(
      {
        id: "s1",
        name: "Rohan Mehta",
        dob: "2004-06-14",
        apaarId: "912345678901",
        email: "rohan.m1@example.edu",
        mobile: "9811111111",
        instituteId: "inst-1",
        institutionLinkStatus: "linked",
        course: "B.Tech",
        admissionYear: 2024,
        recordStatus: "Active",
      },
      {
        id: "s2",
        name: "Rohaan Mehta",
        dob: "2004-06-14",
        apaarId: "923456789012",
        email: "rohaan.m2@example.edu",
        mobile: "9822222222",
        instituteId: "inst-2",
        institutionLinkStatus: "linked",
        course: "B.Tech",
        admissionYear: 2024,
        recordStatus: "Active",
      }
    );
    const similarScore = calculateRiskScore(similarAlone.signals);
    assert.equal(similarScore.riskScore, 30);
    assert.equal(similarScore.riskCategory, "Low");
    assert.ok(!similarScore.triggeredRules.some((r) => r.code === "CONFLICTING_PROGRAM_ENROLLMENT"));

    // 2. Same name + different DOB -> 0 alerts
    const diffDob = evaluatePairSignals(
      { id: "s1", name: "Ananya Verma", dob: "2004-03-10", apaarId: "912345678901" },
      { id: "s2", name: "Ananya Verma", dob: "2005-11-22", apaarId: "923456789012" }
    );
    assert.equal(diffDob.signals.length, 0);

    // 3. Shared email alone -> supporting signal 20 Low (never conclusive fraud alone)
    const sharedContactAlone = evaluatePairSignals(
      { id: "s1", name: "Karan Johar", dob: "2003-01-01", email: "shared@family.org", apaarId: "911111111112" },
      { id: "s2", name: "Priya Kapoor", dob: "2005-07-19", email: "shared@family.org", apaarId: "922222222223" }
    );
    const contactScore = calculateRiskScore(sharedContactAlone.signals);
    assert.equal(contactScore.riskScore, 20);
    assert.equal(contactScore.riskCategory, "Low");

    // 4. Corroborated identity (matching name+DOB + shared email + conflicting enrollment, EVEN with distinct valid APAARs) -> 70 High
    const corroborated = evaluatePairSignals(
      {
        id: "s1",
        name: "Diya Menon",
        dob: "2004-02-18",
        email: "diya.m@portal.edu",
        apaarId: "933333333334",
        instituteId: "inst-1",
        institutionLinkStatus: "linked",
        course: "BCA",
        admissionYear: 2024,
        recordStatus: "Active",
      },
      {
        id: "s2",
        name: "Diya Menon",
        dob: "2004-02-18",
        email: "diya.m@portal.edu",
        apaarId: "944444444445",
        instituteId: "inst-2",
        institutionLinkStatus: "linked",
        course: "B.Tech",
        admissionYear: 2024,
        recordStatus: "Active",
      }
    );
    const corroboratedScore = calculateRiskScore(corroborated.signals);
    assert.equal(corroboratedScore.riskScore, 70);
    assert.equal(corroboratedScore.riskCategory, "High");

    // 5. Legitimate transfer or permitted dual enrollment suppresses CONFLICTING_PROGRAM_ENROLLMENT
    const transferredPair = evaluatePairSignals(
      {
        id: "s1",
        name: "Diya Menon",
        dob: "2004-02-18",
        email: "diya.m@portal.edu",
        instituteId: "inst-1",
        institutionLinkStatus: "linked",
        course: "BCA",
        admissionYear: 2024,
        transferStatus: "Transferred",
      },
      {
        id: "s2",
        name: "Diya Menon",
        dob: "2004-02-18",
        email: "diya.m@portal.edu",
        instituteId: "inst-2",
        institutionLinkStatus: "linked",
        course: "B.Tech",
        admissionYear: 2024,
        recordStatus: "Active",
      }
    );
    assert.ok(
      !transferredPair.signals.some((s) => s.code === "CONFLICTING_PROGRAM_ENROLLMENT"),
      "Transferred records must not trigger conflicting program enrollment"
    );

    // 6. Exact duplicate APAAR remains 95 Critical
    const dupApaar = evaluatePairSignals(
      { id: "s1", name: "Rohan Sharma", dob: "2004-01-01", apaarId: "955555555556" },
      { id: "s2", name: "Vikram Patel", dob: "2003-05-05", apaarId: "955555555556" }
    );
    const dupApaarScore = calculateRiskScore(dupApaar.signals);
    assert.equal(dupApaarScore.riskScore, 95);
    assert.equal(dupApaarScore.riskCategory, "Critical");
  });

  it("Phase 2 academic grading: respects missing config, 10-pt historical scale, rounding, and catches true anomalies", () => {
    // Missing grading configuration -> insufficient_configuration, zero false alerts
    const noConfig = evaluateAcademicRecordIntegrity(
      [{ semester: "1", marks: 85, grade: "A+", sgpa: 8.5, credits: 20 }],
      null,
      { studentId: "s1", instituteId: "inst-1" }
    );
    assert.equal(noConfig.gradingCheckStatus, "insufficient_configuration");
    assert.equal(noConfig.signals.length, 0);

    // Legitimate 10-point record on a 4-point configured campus (matches historical false positive pattern)
    const tenPtHistorical = evaluateAcademicRecordIntegrity(
      [{ semester: "1", marks: 85.25, grade: "A+", sgpa: "8.53", credits: 22 }],
      { scale: 4, method: "grade_points", cgpaMethod: "credit_weighted", passMarks: 40 },
      { studentId: "s1", instituteId: "inst-1" }
    );
    assert.equal(tenPtHistorical.gradingCheckStatus, "mixed_configured_and_10pt");
    assert.equal(tenPtHistorical.signals.length, 0);

    // Genuine out-of-range SGPA & pass grade on failing marks -> flagged
    const anomaly = evaluateAcademicRecordIntegrity(
      [{ semester: "2", marks: 24, grade: "O", sgpa: 13.8, credits: 20 }],
      { scale: 10, method: "percentage_direct", cgpaMethod: "credit_weighted", passMarks: 40 },
      { studentId: "s2", instituteId: "inst-1", declaredCgpa: 9.2 }
    );
    assert.equal(anomaly.gradingCheckStatus, "verified_against_config");
    assert.ok(anomaly.signals.some((s) => s.code === "ACADEMIC_RECORD_INCONSISTENCY"));
  });

  it("Phase 2 provenance & keyed APAAR HMAC privacy: preserves backwards SHA-256 verification and classifies without email-only guesses", () => {
    const sampleApaar = "918273645512";
    const testKey = "eduraksh-test-apaar-hmac-key-2026-min32";
    const legacyHash = computeLegacyApaarSha256(sampleApaar);
    const hmacHash = computeKeyedApaarHmac(sampleApaar, testKey);
    assert.ok(hmacHash.startsWith("hmac-v2:"));
    assert.equal(verifyApaarHashMatch(legacyHash, sampleApaar, testKey), true);
    assert.equal(verifyApaarHashMatch(hmacHash, sampleApaar, testKey), true);
    assert.equal(verifyApaarHashMatch(hmacHash, "999988887777", testKey), false);

    assert.equal(
      classifyStudentProvenance({ id: "stu-1", isDemo: true, name: "Aarav" }).bucket,
      "demo"
    );
    assert.equal(
      classifyStudentProvenance(
        { id: "stu-x", name: "Aditi Kulkarni", dob: "2004-01-20", course: "B.Tech (Honors)" },
        { id: "inst-x", name: "Apex Sec College A 9999" }
      ).bucket,
      "confirmed_synthetic_test"
    );
    // Do NOT classify uncertain records out simply for using a custom domain
    assert.equal(
      classifyStudentProvenance(
        {
          id: "stu-real",
          name: "Meera Nair",
          email: "meera@custommail.test",
          institutionLinkStatus: "pending",
        },
        null,
        { id: "usr-real", authProviders: ["google"], profileCompleted: true }
      ).bucket,
      "registered_real"
    );
  });

  it("Phase 2.3 shared dataset scope classification accurately separates Registered, Uncertain, Synthetic Test, and Demo", () => {
    const sampleStudents = [
      { id: "s-reg", name: "Anshi", email: "anshi@gmail.com", isDemo: false, dataOrigin: "registered" },
      { id: "s-unc1", name: "Asha", email: "asha@college.ac.in", isDemo: false },
      { id: "s-unc2", name: "Ravi", email: "ravi@custom.org", isDemo: false },
      { id: "s-syn", name: "Fixture Stu", email: "e2e@eduraksh.test", isDemo: false, dataOrigin: "synthetic_test" },
      { id: "s-demo", name: "Aarav", isDemo: true, dataOrigin: "demo" },
    ];
    const sampleInsts = [
      { id: "i-real", name: "Real Inst", isDemo: false, dataOrigin: "registered" },
      { id: "i-unc", name: "Legacy Inst", isDemo: false },
      { id: "i-syn", name: "Synth Inst", isDemo: false, dataOrigin: "synthetic_test" },
      { id: "i-demo", name: "Demo Inst", isDemo: true },
    ];

    const summary = summarizeDatasetBreakdown({
      students: sampleStudents,
      institutions: sampleInsts,
    });

    assert.equal(summary.students.total, 5);
    assert.equal(summary.students.registered, 1);
    assert.equal(summary.students.uncertain, 2);
    assert.equal(summary.students.monitoredReal, 3);
    assert.equal(summary.students.syntheticTest, 1);
    assert.equal(summary.students.demo, 1);

    assert.equal(summary.institutions.total, 4);
    assert.equal(summary.institutions.monitoredReal, 2);
    assert.equal(summary.institutions.syntheticTest, 1);
    assert.equal(summary.institutions.demo, 1);

    assert.equal(classifyRecordDatasetPartition(sampleStudents[3]), "synthetic_test");
    assert.equal(classifyRecordDatasetPartition(sampleStudents[4]), "demo");
    assert.equal(classifyRecordDatasetPartition(sampleStudents[1]), "real");
    assert.equal(matchesRecordDatasetScope(sampleStudents[3], "real"), false);
    assert.equal(matchesRecordDatasetScope(sampleStudents[1], "real"), true);
    assert.deepEqual(buildMongoScopeFilter("real"), {
      isDemo: { $ne: true },
      dataOrigin: { $ne: "synthetic_test" },
    });
  });
});
