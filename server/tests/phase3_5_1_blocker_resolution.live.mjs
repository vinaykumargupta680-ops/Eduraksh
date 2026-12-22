import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { connectTestDatabase } from "../src/config/db.js";
import { clearRateLimitStores } from "../src/middleware/rateLimit.js";
import {
  inspectRiskTrendSnapshotIndexes,
  reconcileRiskTrendSnapshotIndexes,
} from "../src/migrations/reconcileRiskTrendSnapshotIndex.js";
import { AuditLog } from "../src/models/AuditLog.js";
import { AuthSession } from "../src/models/AuthSession.js";
import { Institution } from "../src/models/Institution.js";
import { IntelligenceAlert } from "../src/models/IntelligenceAlert.js";
import { IntelligenceReview } from "../src/models/IntelligenceReview.js";
import { IntelligenceScan } from "../src/models/IntelligenceScan.js";
import { RiskAssessment } from "../src/models/RiskAssessment.js";
import { RiskTrendSnapshot } from "../src/models/RiskTrendSnapshot.js";
import { Student } from "../src/models/Student.js";
import { User } from "../src/models/User.js";
import {
  reviewIntelligenceAlert,
  runIntelligenceScan,
} from "../src/services/intelligenceEngine.js";
import { createId } from "../src/utils/apaar.js";

async function httpReq(baseUrl, route, { method = "GET", token, csrf, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (csrf) headers["X-CSRF-Token"] = csrf;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data };
}

async function main() {
  await connectTestDatabase("eduraksh_test");
  const db = mongoose.connection.db;
  assert.equal(
    db.databaseName,
    "eduraksh_test",
    "ABORT: Phase 3.5.1 blocker resolution tests MUST run exclusively on eduraksh_test"
  );
  clearRateLimitStores();

  const app = createApp({ clientOrigins: ["*"] });
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;

  const tag = String(Date.now());
  const runStart = new Date();
  const createdUserIds = [];
  const createdInstIds = [];
  const createdStudentIds = [];
  const createdAlertIds = [];
  const createdScanIds = [];
  const tempSnapshotIds = [];

  try {
    // =========================================================================
    // BLOCKER 1: RiskTrendSnapshot Index Reconciliation on eduraksh_test
    // =========================================================================
    const dryRun = await reconcileRiskTrendSnapshotIndexes(db, { apply: false });
    const initialUnrelatedNames = dryRun.before.unrelatedIndexes.map((i) => i.name).sort();
    const initialDocCount = dryRun.before.documentCount;

    // If non-unique, test failure recovery cleanly first before forward apply
    if (dryRun.before.needsReconciliation) {
      await assert.rejects(
        reconcileRiskTrendSnapshotIndexes(db, { apply: true, _testForceCreateFailure: true }),
        /Simulated createIndex failure/
      );
      const afterSimulatedFailure = await inspectRiskTrendSnapshotIndexes(db);
      assert.ok(
        afterSimulatedFailure.scanIdIndexes.length === 1,
        "Failure recovery must restore fallback scanId index when createIndex fails"
      );
    }

    // Apply forward reconciliation
    const applied = await reconcileRiskTrendSnapshotIndexes(db, { apply: true });
    assert.equal(applied.after.compliant, true);
    assert.equal(applied.after.scanIdIndexes[0].unique, true);
    assert.equal(applied.after.documentCount, initialDocCount);
    assert.deepEqual(
      applied.after.unrelatedIndexes.map((i) => i.name).sort(),
      initialUnrelatedNames,
      "All unrelated RiskTrendSnapshot indexes must remain preserved"
    );

    // Idempotent repeat execution
    const repeatRun = await reconcileRiskTrendSnapshotIndexes(db, { apply: true });
    assert.equal(repeatRun.action, "already_compliant_noop");
    assert.equal(repeatRun.applied, false);

    // Verify duplicate scanId DB rejection
    const dupScanId = `dup-scan-check-${tag}`;
    const rts1Id = createId("rts");
    const rts2Id = createId("rts");
    tempSnapshotIds.push(rts1Id, rts2Id);
    await RiskTrendSnapshot.create({
      id: rts1Id,
      scanId: dupScanId,
      scope: "synthetic_test",
      scannedAt: new Date().toISOString(),
    });
    await assert.rejects(
      RiskTrendSnapshot.create({
        id: rts2Id,
        scanId: dupScanId,
        scope: "synthetic_test",
        scannedAt: new Date().toISOString(),
      }),
      (err) => err?.code === 11000
    );

    // Test rollback and clean re-apply
    await RiskTrendSnapshot.deleteMany({ id: { $in: [rts1Id, rts2Id] } });
    const rolledBack = await reconcileRiskTrendSnapshotIndexes(db, { apply: true, rollback: true });
    assert.equal(rolledBack.action, "rolled_back_to_non_unique");
    assert.equal(rolledBack.after.scanIdIndexes[0].unique, false);
    assert.equal(rolledBack.after.documentCount, initialDocCount);

    const reApplied = await reconcileRiskTrendSnapshotIndexes(db, { apply: true });
    assert.equal(reApplied.after.compliant, true);

    // =========================================================================
    // SETUP USERS, INSTITUTIONS, ALERTS & PROVENANCE FIXTURES
    // =========================================================================
    const pwHash = await bcrypt.hash("BlockerFix!23", 10);
    const adminAId = createId("usr");
    const adminBId = createId("usr");
    const offAId = createId("usr");
    const offBId = createId("usr");
    const stuUserId = createId("usr");
    const regUserId = createId("usr");
    const ambigUserId = createId("usr");
    const instAId = createId("inst");
    const instBId = createId("inst");
    createdUserIds.push(adminAId, adminBId, offAId, offBId, stuUserId, regUserId, ambigUserId);
    createdInstIds.push(instAId, instBId);

    await Institution.create([
      {
        id: instAId,
        name: `P351 Campus A ${tag}`,
        code: `PA${tag.slice(-5)}`,
        aisheCode: `C-PA-${tag.slice(-5)}`,
        status: "approved",
        defaultProgramCredits: 160,
        gradingConfig: { scale: 10, passMarks: 40 },
        submittedAt: runStart.toISOString(),
        isDemo: false,
      },
      {
        id: instBId,
        name: `P351 Campus B ${tag}`,
        code: `PB${tag.slice(-5)}`,
        aisheCode: `C-PB-${tag.slice(-5)}`,
        status: "approved",
        defaultProgramCredits: 160,
        gradingConfig: { scale: 10, passMarks: 40 },
        submittedAt: runStart.toISOString(),
        isDemo: false,
      },
    ]);

    const stuPlainId = createId("stu");
    const stuUntaggedSynId = createId("stu");
    const stuRegGmailId = createId("stu");
    const stuAmbigId = createId("stu");
    const stuForeignId = createId("stu");
    createdStudentIds.push(stuPlainId, stuUntaggedSynId, stuRegGmailId, stuAmbigId, stuForeignId);

    await User.create([
      {
        id: adminAId,
        name: "P351 Admin A",
        email: `p351.admina.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "admin",
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
      {
        id: adminBId,
        name: "P351 Admin B",
        email: `p351.adminb.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "admin",
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
      {
        id: offAId,
        name: "P351 Officer A",
        email: `p351.offa.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "institute",
        instituteId: instAId,
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
      {
        id: offBId,
        name: "P351 Officer B",
        email: `p351.offb.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "institute",
        instituteId: instBId,
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
      {
        id: stuUserId,
        name: "P351 Student RBAC",
        email: `p351.sturba.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "student",
        studentId: stuPlainId,
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
      {
        id: regUserId,
        name: "Real Registered Student",
        email: `real.student.${tag}@gmail.com`,
        passwordHash: pwHash,
        role: "student",
        studentId: stuRegGmailId,
        authProviders: ["google"],
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
      {
        id: ambigUserId,
        name: "Ambiguous Campus Student",
        email: `ambig.student.${tag}@regional.edu.in`,
        passwordHash: pwHash,
        role: "student",
        studentId: stuAmbigId,
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
    ]);

    // Legacy untagged synthetic fixture vs Real Registered (unset dataOrigin) vs Ambiguous Uncertain (unset dataOrigin)
    await Student.create([
      {
        id: stuPlainId,
        name: `RBAC Target ${tag}`,
        dob: "2004-01-11",
        email: `p351.sturba.${tag}@eduraksh.test`,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        course: "B.Tech",
        branch: "CSE",
        admissionYear: 2026,
        isDemo: false,
      },
      {
        id: stuUntaggedSynId,
        name: "Aditi Kulkarni",
        dob: "2004-01-20",
        email: `sec.stu1.${tag}@eduraksh.test`,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        course: "B.Tech (Honors)",
        branch: "CSE",
        admissionYear: 2026,
        isDemo: false,
        // Intentionally NO dataOrigin field (legacy untagged fixture)
      },
      {
        id: stuRegGmailId,
        name: `Nisha Kapoor ${tag}`,
        dob: "2004-04-05",
        email: `real.student.${tag}@gmail.com`,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        course: "B.Tech",
        branch: "CSE",
        admissionYear: 2026,
        isDemo: false,
        // Intentionally NO dataOrigin field (classified registered_real via Gmail + Google provider)
      },
      {
        id: stuAmbigId,
        name: `Harshvardhan Rao ${tag}`,
        dob: "2004-08-09",
        email: `ambig.student.${tag}@regional.edu.in`,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        course: "B.Tech",
        branch: "CSE",
        admissionYear: 2026,
        isDemo: false,
        // Intentionally NO dataOrigin field (classified uncertain, must remain inside real monitoring)
      },
      {
        id: stuForeignId,
        name: `Foreign Evidence ${tag}`,
        dob: "2004-03-14",
        email: `foreign.${tag}@regional.edu.in`,
        instituteId: instBId,
        institutionLinkStatus: "linked",
        course: "BBA",
        branch: "Finance",
        admissionYear: 2026,
        isDemo: false,
      },
    ]);

    const loginAdminA = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `p351.admina.${tag}@eduraksh.test`, password: "BlockerFix!23", role: "admin" },
    });
    const loginAdminB = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `p351.adminb.${tag}@eduraksh.test`, password: "BlockerFix!23", role: "admin" },
    });
    const loginOffA = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `p351.offa.${tag}@eduraksh.test`, password: "BlockerFix!23", role: "institute" },
    });
    const loginOffB = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `p351.offb.${tag}@eduraksh.test`, password: "BlockerFix!23", role: "institute" },
    });
    const loginStu = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `p351.sturba.${tag}@eduraksh.test`, password: "BlockerFix!23", role: "student" },
    });

    const tokAdminA = loginAdminA.data.token;
    const tokAdminB = loginAdminB.data.token;
    const tokOffA = loginOffA.data.token;
    const tokOffB = loginOffB.data.token;
    const tokStu = loginStu.data.token;

    // Helper creating isolated test alerts directly in eduraksh_test
    const createAlert = async ({ reviewVersion = 1, reviewStatus = "Open", instituteId = instAId } = {}) => {
      const id = createId("alt");
      createdAlertIds.push(id);
      const doc = {
        id,
        alertKey: `p351:${id}`,
        scope: "institution",
        crossInstitution: false,
        category: "Suspicious APAAR",
        title: `P351 Alert ${id}`,
        instituteId,
        relatedInstituteIds: [instituteId],
        studentIds: [stuPlainId],
        maskedApaars: ["XXXX-XXXX-0000"],
        riskScore: 40,
        riskCategory: "Medium",
        triggeredRules: [{ code: "INVALID_APAAR_FORMAT", label: "Test", weight: 40 }],
        explanation: "P351 test alert",
        recommendedAction: "Review",
        reviewStatus,
        detectedAt: new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
        isDemo: false,
        dataOrigin: "synthetic_test",
      };
      if (reviewVersion !== null) doc.reviewVersion = reviewVersion;
      await IntelligenceAlert.create(doc);
      if (reviewVersion === null) {
        await db.collection("intelligencealerts").updateOne({ id }, { $unset: { reviewVersion: "" } });
      }
      return id;
    };

    // =========================================================================
    // BLOCKER 2: ALL 12 MANDATORY CONCURRENCY & TRANSACTION TESTS
    // =========================================================================

    // Test 1: Two concurrent Under Review submissions from same initial expectedReviewVersion=1
    const alt1 = await createAlert({ reviewVersion: 1, reviewStatus: "Open" });
    const [t1a, t1b] = await Promise.all([
      httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
        method: "PATCH",
        token: tokAdminA,
        body: { status: "Under Review", expectedReviewVersion: 1, reviewNotes: "Reviewer A Under Review" },
      }),
      httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
        method: "PATCH",
        token: tokAdminB,
        body: { status: "Under Review", expectedReviewVersion: 1, reviewNotes: "Reviewer B Under Review" },
      }),
    ]);
    const t1Statuses = [t1a.status, t1b.status].sort();
    assert.deepEqual(t1Statuses, [200, 409], `Test 1 failed: got ${t1Statuses}`);
    assert.equal(await IntelligenceReview.countDocuments({ alertId: alt1 }), 1);
    assert.equal((await IntelligenceAlert.findOne({ id: alt1 }).lean()).reviewVersion, 2);

    // Test 2: Concurrent edits RETAINING THE SAME STATUS ("Under Review" -> "Under Review") changing notes
    const [t2a, t2b] = await Promise.all([
      httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
        method: "PATCH",
        token: tokAdminA,
        body: {
          status: "Under Review",
          expectedReviewVersion: 2,
          reviewNotes: "Reviewer A updated notes while keeping Under Review",
        },
      }),
      httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
        method: "PATCH",
        token: tokAdminB,
        body: {
          status: "Under Review",
          expectedReviewVersion: 2,
          reviewNotes: "Reviewer B conflicting notes while keeping Under Review",
        },
      }),
    ]);
    assert.deepEqual([t2a.status, t2b.status].sort(), [200, 409], "Test 2 same-status concurrent notes failed");
    assert.equal(await IntelligenceReview.countDocuments({ alertId: alt1 }), 2);
    assert.equal((await IntelligenceAlert.findOne({ id: alt1 }).lean()).reviewVersion, 3);

    // Test 3: Concurrent evidence updates retaining same status
    const [t3a, t3b] = await Promise.all([
      httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
        method: "PATCH",
        token: tokAdminA,
        body: {
          status: "Under Review",
          expectedReviewVersion: 3,
          evidenceSummary: "Ledger-A-101",
          reviewNotes: "Attaching evidence ledger A",
        },
      }),
      httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
        method: "PATCH",
        token: tokAdminB,
        body: {
          status: "Under Review",
          expectedReviewVersion: 3,
          evidenceSummary: "Ledger-B-202",
          reviewNotes: "Attaching evidence ledger B",
        },
      }),
    ]);
    assert.deepEqual([t3a.status, t3b.status].sort(), [200, 409], "Test 3 concurrent evidence failed");
    assert.equal((await IntelligenceAlert.findOne({ id: alt1 }).lean()).reviewVersion, 4);

    // Test 4: Concurrent escalation updates
    const [t4a, t4b] = await Promise.all([
      httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
        method: "PATCH",
        token: tokOffA,
        body: {
          status: "Under Review",
          expectedReviewVersion: 4,
          escalatedToAdmin: true,
          reviewNotes: "Officer A escalating to Admin",
        },
      }),
      httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
        method: "PATCH",
        token: tokAdminB,
        body: {
          status: "Under Review",
          expectedReviewVersion: 4,
          escalatedToAdmin: true,
          reviewNotes: "Admin B simultaneous escalation note",
        },
      }),
    ]);
    assert.deepEqual([t4a.status, t4b.status].sort(), [200, 409], "Test 4 concurrent escalation failed");
    assert.equal((await IntelligenceAlert.findOne({ id: alt1 }).lean()).reviewVersion, 5);

    // Test 5: Concurrent status-changing updates (Confirmed Issue vs False Positive from same v5)
    const [t5a, t5b] = await Promise.all([
      httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
        method: "PATCH",
        token: tokAdminA,
        body: {
          status: "Confirmed Issue",
          expectedReviewVersion: 5,
          evidenceSummary: "Verified Transcript #501",
          reviewNotes: "Confirmed by Admin A",
        },
      }),
      httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
        method: "PATCH",
        token: tokAdminB,
        body: {
          status: "False Positive",
          expectedReviewVersion: 5,
          evidenceSummary: "Typo Affidavit #502",
          reviewNotes: "Dismissed by Admin B",
        },
      }),
    ]);
    assert.deepEqual([t5a.status, t5b.status].sort(), [200, 409], "Test 5 concurrent status change failed");
    assert.equal((await IntelligenceAlert.findOne({ id: alt1 }).lean()).reviewVersion, 6);

    // Test 6 & 12: Stale browser tab -> 409, followed by fresh detail fetch & retry -> 200 (v6 -> v7)
    const tabBStale = await httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
      method: "PATCH",
      token: tokAdminB,
      body: {
        status: "Resolved",
        expectedReviewVersion: 5, // stale version from earlier tab load
        evidenceSummary: "Register #509",
        reviewNotes: "Tab B stale submission after Tab A closed alert",
      },
    });
    assert.equal(tabBStale.status, 409);
    assert.equal(tabBStale.data?.details?.currentReviewVersion, 6);

    const freshDetail = await httpReq(baseUrl, `/intelligence/alerts/${alt1}`, { token: tokAdminB });
    assert.equal(freshDetail.status, 200);
    assert.equal(freshDetail.data.alert.reviewVersion, 6);

    const tabBRetry = await httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
      method: "PATCH",
      token: tokAdminB,
      body: {
        status: "Resolved",
        expectedReviewVersion: freshDetail.data.alert.reviewVersion,
        evidenceSummary: "Register #509",
        reviewNotes: "Tab B stale submission retried cleanly with fresh version",
      },
    });
    assert.equal(tabBRetry.status, 200);
    assert.equal(tabBRetry.data.alert.reviewVersion, 7);

    // Test 7: Legacy alert WITHOUT reviewVersion field -> returns reviewVersion=0 -> atomic bump 0 -> 1 without bulk migration
    const legacyAlertId = await createAlert({ reviewVersion: null, reviewStatus: "Open" });
    const legacyGet = await httpReq(baseUrl, `/intelligence/alerts/${legacyAlertId}`, { token: tokAdminA });
    assert.equal(legacyGet.status, 200);
    assert.equal(legacyGet.data.alert.reviewVersion, 0);

    const [legA, legB] = await Promise.all([
      httpReq(baseUrl, `/intelligence/alerts/${legacyAlertId}/review`, {
        method: "PATCH",
        token: tokAdminA,
        body: { status: "Under Review", expectedReviewVersion: 0, reviewNotes: "Legacy alert check A" },
      }),
      httpReq(baseUrl, `/intelligence/alerts/${legacyAlertId}/review`, {
        method: "PATCH",
        token: tokAdminB,
        body: { status: "Under Review", expectedReviewVersion: 0, reviewNotes: "Legacy alert check B" },
      }),
    ]);
    assert.deepEqual([legA.status, legB.status].sort(), [200, 409], "Test 7 legacy concurrent review failed");
    assert.equal((await IntelligenceAlert.findOne({ id: legacyAlertId }).lean()).reviewVersion, 1);
    assert.equal(await IntelligenceReview.countDocuments({ alertId: legacyAlertId }), 1);

    // Test 8: Transaction rollback after injected failure between review insert and AuditLog insert
    const txRollbackAlertId = await createAlert({ reviewVersion: 1, reviewStatus: "Open" });
    const preTxReviews = await IntelligenceReview.countDocuments({ alertId: txRollbackAlertId });
    const preTxAudits = await AuditLog.countDocuments({ target: { $regex: txRollbackAlertId } });
    await assert.rejects(
      reviewIntelligenceAlert({
        alertId: txRollbackAlertId,
        newStatus: "Under Review",
        expectedReviewVersion: 1,
        reviewNotes: "Transaction fault injection test",
        reviewer: { id: adminAId, name: "P351 Admin A", role: "admin" },
        _testTxFailureHook: async () => {
          throw new Error("Simulated DB crash before AuditLog write");
        },
      }),
      /Simulated DB crash/
    );
    const rolledAlert = await IntelligenceAlert.findOne({ id: txRollbackAlertId }).lean();
    assert.equal(rolledAlert.reviewVersion, 1, "Transaction rollback must revert alert.reviewVersion");
    assert.equal(rolledAlert.reviewStatus, "Open", "Transaction rollback must revert alert.reviewStatus");
    assert.equal(
      await IntelligenceReview.countDocuments({ alertId: txRollbackAlertId }),
      preTxReviews,
      "Transaction rollback must prevent orphan IntelligenceReview"
    );
    assert.equal(
      await AuditLog.countDocuments({ target: { $regex: txRollbackAlertId } }),
      preTxAudits,
      "Transaction rollback must prevent orphan AuditLog"
    );

    // Test 9: Duplicate consecutive review prevention even with current version
    const dupConsec = await httpReq(baseUrl, `/intelligence/alerts/${legacyAlertId}/review`, {
      method: "PATCH",
      token: tokAdminA,
      body: {
        status: "Under Review",
        expectedReviewVersion: 1,
        reviewNotes: legA.status === 200 ? "Legacy alert check A" : "Legacy alert check B",
      },
    });
    assert.equal(dupConsec.status, 409);

    // Test 10: Unauthorized student role (403) + external-campus alert (403) + foreign evidenceRef (403)
    const stuReview = await httpReq(baseUrl, `/intelligence/alerts/${alt1}/review`, {
      method: "PATCH",
      token: tokStu,
      body: { status: "Under Review", expectedReviewVersion: 7, reviewNotes: "Student attempt" },
    });
    assert.equal(stuReview.status, 403);

    const extCampReview = await httpReq(baseUrl, `/intelligence/alerts/${legacyAlertId}/review`, {
      method: "PATCH",
      token: tokOffB,
      body: { status: "Under Review", expectedReviewVersion: 1, reviewNotes: "Cross campus attempt" },
    });
    assert.equal(extCampReview.status, 403);

    const foreignRefAttempt = await httpReq(baseUrl, `/intelligence/alerts/${legacyAlertId}/review`, {
      method: "PATCH",
      token: tokOffA,
      body: {
        status: "Under Review",
        expectedReviewVersion: 1,
        reviewNotes: "Foreign evidence attempt",
        evidenceRefs: [{ type: "StudentRecord", refId: stuForeignId }],
      },
    });
    assert.equal(foreignRefAttempt.status, 403);

    // Test 11: Missing or invalid expectedReviewVersion -> 400
    for (const badVer of [undefined, null, "", -1, 1.5, "abc", true]) {
      const resBad = await httpReq(baseUrl, `/intelligence/alerts/${legacyAlertId}/review`, {
        method: "PATCH",
        token: tokAdminA,
        body: {
          status: "Under Review",
          ...(badVer !== undefined ? { expectedReviewVersion: badVer } : {}),
          reviewNotes: "Invalid version payload check",
        },
      });
      assert.equal(
        resBad.status,
        400,
        `expectedReviewVersion=${JSON.stringify(badVer)} must return 400, got ${resBad.status}`
      );
    }

    // =========================================================================
    // DATASET PROVENANCE CONSISTENCY TESTS (untagged synthetic + ambiguous real)
    // =========================================================================
    const scanReal = await runIntelligenceScan({
      triggerType: "manual",
      scope: "real",
      startedBy: `p351-prov-${tag}`,
    });
    createdScanIds.push(scanReal.id);

    const [dashReal, intelReal, compReal, dashSyn, intelSyn] = await Promise.all([
      httpReq(baseUrl, "/admin/dashboard?scope=real", { token: tokAdminA }),
      httpReq(baseUrl, "/intelligence/admin/overview?scope=real", { token: tokAdminA }),
      httpReq(baseUrl, "/intelligence/compliance?scope=real", { token: tokAdminA }),
      httpReq(baseUrl, "/admin/dashboard?scope=synthetic_test", { token: tokAdminA }),
      httpReq(baseUrl, "/intelligence/admin/overview?scope=synthetic_test", { token: tokAdminA }),
    ]);

    // 1. Legacy untagged synthetic student (`stuUntaggedSynId`) MUST appear in synthetic_test, NOT in real!
    assert.equal(
      dashReal.data.students.some((s) => s.id === stuUntaggedSynId),
      false,
      "Legacy untagged synthetic student must be excluded from scope=real dashboard"
    );
    assert.equal(
      dashSyn.data.students.some((s) => s.id === stuUntaggedSynId),
      true,
      "Legacy untagged synthetic student must appear in scope=synthetic_test dashboard"
    );

    // 2. Ambiguous (uncertain) & Gmail (registered_real) with unset dataOrigin MUST stay inside real monitoring
    assert.equal(
      dashReal.data.students.some((s) => s.id === stuAmbigId),
      true,
      "Ambiguous uncertain student must remain included in scope=real"
    );
    assert.equal(
      dashReal.data.students.some((s) => s.id === stuRegGmailId),
      true,
      "Gmail real student with unset dataOrigin must remain included in scope=real"
    );

    // 3. Exact consistency across dashboard metrics, scans, and intelligence overview
    assert.equal(dashReal.data.stats.totalStudents, dashReal.data.stats.realStudents);
    assert.equal(dashReal.data.stats.realStudents, intelReal.data.kpis.totalEligibleStudents);
    assert.equal(scanReal.recordsScanned, intelReal.data.kpis.totalEligibleStudents);
    assert.equal(dashSyn.data.stats.totalStudents, intelSyn.data.kpis.totalEligibleStudents);
    assert.equal(compReal.status, 200);

    console.log("PHASE_3_5_1_BLOCKER_SUITE_ALL_PASSED", {
      database: db.databaseName,
      reconciledScanIdUnique: true,
      concurrencyTestsPassed: 12,
      provenanceConsistencyVerified: true,
      realMonitoredStudentsCount: dashReal.data.stats.realStudents,
      syntheticStudentsCount: dashSyn.data.stats.totalStudents,
    });
  } finally {
    await Promise.all([
      IntelligenceReview.deleteMany({ alertId: { $in: createdAlertIds } }),
      IntelligenceAlert.deleteMany({
        $or: [
          { id: { $in: createdAlertIds } },
          { studentIds: { $in: createdStudentIds } },
          { instituteId: { $in: createdInstIds } },
          { lastScanId: { $in: createdScanIds } },
        ],
      }),
      RiskTrendSnapshot.deleteMany({
        $or: [{ id: { $in: tempSnapshotIds } }, { scanId: { $in: createdScanIds } }],
      }),
      IntelligenceScan.deleteMany({ id: { $in: createdScanIds } }),
      RiskAssessment.deleteMany({
        entityId: { $in: [...createdStudentIds, ...createdInstIds] },
      }),
      Student.deleteMany({ id: { $in: createdStudentIds } }),
      Institution.deleteMany({ id: { $in: createdInstIds } }),
      AuthSession.deleteMany({ userId: { $in: createdUserIds } }),
      User.deleteMany({ id: { $in: createdUserIds } }),
      AuditLog.deleteMany({
        $or: [
          { instituteId: { $in: createdInstIds } },
          { studentId: { $in: createdStudentIds } },
          { actorName: { $in: ["P351 Admin A", "P351 Admin B", "P351 Officer A", "P351 Officer B", "P351 Student RBAC", `p351-prov-${tag}`] } },
          { details: { $regex: tag } },
          { target: { $in: createdScanIds } },
        ],
      }),
    ]);
    await new Promise((resolve) => srv.close(resolve));
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("PHASE_3_5_1_BLOCKER_SUITE_FAILED:", err);
  process.exit(1);
});
