import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { connectTestDatabase } from "../src/config/db.js";
import { clearRateLimitStores } from "../src/middleware/rateLimit.js";
import { AuditLog } from "../src/models/AuditLog.js";
import { AuthSession } from "../src/models/AuthSession.js";
import { Institution } from "../src/models/Institution.js";
import { IntelligenceAlert } from "../src/models/IntelligenceAlert.js";
import { IntelligenceReview } from "../src/models/IntelligenceReview.js";
import { IntelligenceScan } from "../src/models/IntelligenceScan.js";
import { RiskAssessment } from "../src/models/RiskAssessment.js";
import { RiskTrendSnapshot } from "../src/models/RiskTrendSnapshot.js";
import { SeatIntake } from "../src/models/SeatIntake.js";
import { Student } from "../src/models/Student.js";
import { User } from "../src/models/User.js";
import {
  calculateRiskScore,
  evaluatePairSignals,
  runIntelligenceScan,
} from "../src/services/intelligenceEngine.js";
import { buildPhoneticYearBucketKey } from "../src/utils/identityMatcher.js";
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

function runInMemoryBlockingBenchmark(count) {
  const startMem = process.memoryUsage().heapUsed;
  const t0 = performance.now();
  const students = [];
  for (let i = 0; i < count; i++) {
    const mod = i % 25;
    students.push({
      id: `bench-${count}-${i}`,
      name: mod === 0 ? "Karan Verma" : mod === 1 ? "Caran Verma" : `Benchmark Student ${i}`,
      dob: mod < 2 ? "2004-06-15" : `2004-0${(i % 9) + 1}-${String((i % 20) + 10).padStart(2, "0")}`,
      email: mod < 2 ? "bench.dup@eduraksh.test" : `bench.${i}@eduraksh.test`,
      apaarId: String(700000000000 + i),
      instituteId: `inst-bench-${i % 8}`,
      institutionLinkStatus: "linked",
      course: "B.Tech",
      admissionYear: 2025,
    });
  }

  const buckets = new Map();
  for (const s of students) {
    const key = buildPhoneticYearBucketKey(s.name, s.dob);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(s);
  }

  const pairKeys = new Set();
  let alertsTriggered = 0;
  for (const group of buckets.values()) {
    if (group.length < 2) continue;
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const pairKey = [group[i].id, group[j].id].sort().join(":");
        if (pairKeys.has(pairKey)) continue;
        pairKeys.add(pairKey);
        const evalRes = evaluatePairSignals(group[i], group[j]);
        if (evalRes.signals.length > 0) {
          const scored = calculateRiskScore(evalRes.signals);
          if (scored.riskScore > 0) alertsTriggered++;
        }
      }
    }
  }
  const elapsedMs = Number((performance.now() - t0).toFixed(2));
  const heapDeltaMb = Number(
    ((process.memoryUsage().heapUsed - startMem) / (1024 * 1024)).toFixed(2)
  );
  return {
    count,
    bruteForcePairs: (count * (count - 1)) / 2,
    evaluatedCandidatePairs: pairKeys.size,
    alertsTriggered,
    elapsedMs,
    heapDeltaMb,
  };
}

async function main() {
  await connectTestDatabase();
  assert.equal(
    mongoose.connection.db.databaseName,
    "eduraksh_test",
    "ABORT: Phase 3.5 live integration suite must run strictly on eduraksh_test"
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
  const createdIntakeIds = [];
  const createdScanIds = [];
  const createdAlertIds = [];
  const createdAuditIds = [];

  try {
    const pwHash = await bcrypt.hash("Phase35Test!23", 10);
    const adminId = createId("usr");
    const instZeroId = createId("inst");
    const instExtId = createId("inst");
    const offZeroId = createId("usr");
    const offExtId = createId("usr");
    createdUserIds.push(adminId, offZeroId, offExtId);
    createdInstIds.push(instZeroId, instExtId);

    // Institution 1: zero linked students, unconfigured seat intake, approved portal
    // Institution 2: external campus with linked student & invalid APAAR
    await Institution.create([
      {
        id: instZeroId,
        name: `P35 Zero Campus ${tag}`,
        code: `P35Z${tag.slice(-4)}`,
        aisheCode: `C-P35Z-${tag.slice(-4)}`,
        status: "approved",
        defaultProgramCredits: 160,
        gradingConfig: { scale: 10, passMarks: 40 },
        submittedAt: runStart.toISOString(),
        dataOrigin: "synthetic_test",
        isDemo: false,
      },
      {
        id: instExtId,
        name: `P35 External Campus ${tag}`,
        code: `P35E${tag.slice(-4)}`,
        aisheCode: `C-P35E-${tag.slice(-4)}`,
        status: "approved",
        submittedAt: runStart.toISOString(),
        dataOrigin: "synthetic_test",
        isDemo: false,
      },
    ]);

    await User.create([
      {
        id: adminId,
        name: "P35 Admin",
        email: `p35.admin.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "admin",
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
      {
        id: offZeroId,
        name: "P35 Officer Zero",
        email: `p35.offz.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "institute",
        instituteId: instZeroId,
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
      {
        id: offExtId,
        name: "P35 Officer Ext",
        email: `p35.offe.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "institute",
        instituteId: instExtId,
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
    ]);

    const extStudentId = createId("stu");
    const zeroCampusStudentOwnedByExt = extStudentId;
    const formulaTestStuId = createId("stu");
    createdStudentIds.push(extStudentId, formulaTestStuId);

    const extApaar = String(740000000000 + (Number(tag.slice(-7)) % 9000000));
    await Student.create([
      {
        id: extStudentId,
        name: `=HYPERLINK("http://evil.invalid","Click") ${tag}`,
        dob: "2004-04-12",
        email: `p35.extstu.${tag}@eduraksh.test`,
        apaarId: extApaar,
        instituteId: instExtId,
        institutionLinkStatus: "linked",
        course: "B.Tech",
        branch: "CSE",
        admissionYear: 2026,
        recordStatus: "Active",
        dataOrigin: "synthetic_test",
        isDemo: false,
      },
      {
        id: formulaTestStuId,
        name: `P35 Alert Holder ${tag}`,
        dob: "2004-05-18",
        email: `p35.bad.${tag}@eduraksh.test`,
        apaarId: "BAD-FORMAT-9",
        instituteId: instZeroId,
        institutionLinkStatus: "linked",
        course: "BCA",
        branch: "General",
        admissionYear: 2026,
        recordStatus: "Active",
        dataOrigin: "synthetic_test",
        isDemo: false,
      },
    ]);

    // Overlapping SeatIntakes on instZeroId
    const si1 = createId("intake");
    const si2 = createId("intake");
    createdIntakeIds.push(si1, si2);
    await SeatIntake.create([
      {
        id: si1,
        instituteId: instZeroId,
        course: "BCA",
        branch: "General",
        academicYear: 2026,
        approvedSeats: 40,
        verificationStatus: "Verified",
        effectiveFrom: "2026-01-01",
        effectiveTo: "2027-06-30",
        dataOrigin: "synthetic_test",
        isDemo: false,
      },
      {
        id: si2,
        instituteId: instZeroId,
        course: "BCA",
        branch: "",
        academicYear: 2026,
        approvedSeats: 50,
        verificationStatus: "Unverified",
        effectiveFrom: "2026-03-01",
        effectiveTo: "2026-12-31",
        dataOrigin: "synthetic_test",
        isDemo: false,
      },
    ]);

    const adminLogin = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `p35.admin.${tag}@eduraksh.test`, password: "Phase35Test!23", role: "admin" },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;
    const adminCsrf = adminLogin.data.csrfToken;

    const offZeroLogin = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `p35.offz.${tag}@eduraksh.test`, password: "Phase35Test!23", role: "institute" },
    });
    assert.equal(offZeroLogin.status, 200);
    const offZeroToken = offZeroLogin.data.token;
    const offZeroCsrf = offZeroLogin.data.csrfToken;

    // 1. Check Governance Compliance Summary v2.0 + Overlapping seat config status
    const compRes = await httpReq(
      baseUrl,
      `/intelligence/compliance?scope=synthetic_test`,
      { token: adminToken }
    );
    assert.equal(compRes.status, 200);
    assert.equal(compRes.data.formulaVersion, "compliance-v2.0");
    assert.equal(compRes.data.officialApisConnected, false);
    const zRow = compRes.data.rows.find((r) => r.instituteId === instZeroId);
    assert.ok(zRow, "Zero campus row present");
    assert.equal(zRow.disclaimers.isOfficialGovernmentCertification, false);
    assert.equal(zRow.seatConfigStatus, "Conflicting or Overlapping Sanctions");
    assert.ok(Array.isArray(zRow.pillarDetails) && zRow.pillarDetails.length === 5);

    // 2. Run two sequential synthetic_test scans -> create 2 distinct RiskTrendSnapshots + test RiskTrendSnapshot unique scanId + targeted non-overwrite
    const scan1 = await runIntelligenceScan({
      triggerType: "manual",
      scope: "synthetic_test",
      startedBy: `p35-suite-${tag}`,
    });
    createdScanIds.push(scan1.id);
    const scan2 = await runIntelligenceScan({
      triggerType: "manual",
      scope: "synthetic_test",
      startedBy: `p35-suite-${tag}`,
    });
    createdScanIds.push(scan2.id);

    const targeted = await runIntelligenceScan({
      triggerType: "targeted",
      scope: "student",
      targetId: formulaTestStuId,
      startedBy: `p35-suite-${tag}`,
    });
    createdScanIds.push(targeted.id);

    // Duplicate RiskTrendSnapshot with same scanId must be rejected by DB unique constraint
    await assert.rejects(
      RiskTrendSnapshot.create({
        id: createId("rts"),
        scanId: scan1.id,
        datasetScope: "synthetic_test",
        ruleVersion: "2.0.0-rules",
        recordsScanned: 1,
      })
    );

    const ovSyn = await httpReq(
      baseUrl,
      `/intelligence/admin/overview?scope=synthetic_test`,
      { token: adminToken }
    );
    assert.equal(ovSyn.status, 200);
    assert.equal(ovSyn.data.complianceFormulaVersion, "compliance-v2.0");
    assert.equal(ovSyn.data.thresholds.minCohorts, 4);
    assert.equal(ovSyn.data.thresholds.minAdmissions, 15);
    assert.equal(ovSyn.data.lastFullScan.id, scan2.id, "Targeted scan must NOT overwrite lastFullScan");
    assert.ok(
      ovSyn.data.riskTrends.some((t) => t.scanId === scan1.id) &&
        ovSyn.data.riskTrends.some((t) => t.scanId === scan2.id),
      "Sequential completed scans must preserve chronological RiskTrendSnapshot history"
    );

    // 3. Cross-campus structured evidence ownership enforcement (403) + optimistic concurrency (409)
    const zeroAlert = await IntelligenceAlert.findOne({
      instituteId: instZeroId,
      studentIds: formulaTestStuId,
    }).lean();
    assert.ok(zeroAlert, "Invalid APAAR syntax alert created for campus review testing");
    createdAlertIds.push(zeroAlert.id);

    const crossEvidenceAttempt = await httpReq(
      baseUrl,
      `/intelligence/alerts/${zeroAlert.id}/review`,
      {
        method: "PATCH",
        token: offZeroToken,
        csrf: offZeroCsrf,
        body: {
          status: "Under Review",
          expectedReviewVersion: zeroAlert.reviewVersion ?? 1,
          expectedStatus: "Open",
          reviewNotes: "Attempting to attach foreign student reference",
          evidenceRefs: [{ type: "StudentRecord", refId: zeroCampusStudentOwnedByExt }],
        },
      }
    );
    assert.equal(
      crossEvidenceAttempt.status,
      403,
      "Foreign-campus evidenceRef MUST return 403 Forbidden"
    );

    // Stale expectedStatus MUST return 409 Conflict
    const staleConcurrencyAttempt = await httpReq(
      baseUrl,
      `/intelligence/alerts/${zeroAlert.id}/review`,
      {
        method: "PATCH",
        token: adminToken,
        csrf: adminCsrf,
        body: {
          status: "Under Review",
          expectedReviewVersion: zeroAlert.reviewVersion ?? 1,
          expectedStatus: "Resolved",
          reviewNotes: "Stale optimistic lock test",
        },
      }
    );
    assert.equal(
      staleConcurrencyAttempt.status,
      409,
      "Stale expectedStatus review update MUST return 409 Conflict"
    );

    // Valid optimistic update works cleanly
    const validReview = await httpReq(
      baseUrl,
      `/intelligence/alerts/${zeroAlert.id}/review`,
      {
        method: "PATCH",
        token: offZeroToken,
        csrf: offZeroCsrf,
        body: {
          status: "Under Review",
          expectedReviewVersion: zeroAlert.reviewVersion ?? 1,
          expectedStatus: zeroAlert.reviewStatus,
          reasonCode: "data_entry_typo",
          reviewNotes: `Phase 3.5 valid campus review (${tag})`,
        },
      }
    );
    assert.equal(validReview.status, 200);
    assert.equal(validReview.data.alert.reviewStatus, "Under Review");

    // 4. Audit log scope separation: Registered Monitoring ("real") must NOT include synthetic_test scan logs
    const realDash = await httpReq(baseUrl, `/admin/dashboard?scope=real`, {
      token: adminToken,
    });
    assert.equal(realDash.status, 200);
    assert.ok(
      !realDash.data.auditLogs.some(
        (l) => l.auditScope === "synthetic_test" || l.dataOrigin === "synthetic_test" || /^synthetic_test$/i.test(l.target || "")
      ),
      "Registered Monitoring auditLogs must never include synthetic_test scan or fixture entries"
    );
    assert.ok(
      !realDash.data.auditLogs.some(
        (l) => l.action === "INTELLIGENCE_SCAN_COMPLETED" && /^all$/i.test(l.target || "")
      ),
      "Registered Monitoring auditLogs must separate all-scope scans into globalAuditLogs"
    );

    // 5. Export RBAC & Zero-PII verification
    const exportDenied = await httpReq(
      baseUrl,
      `/intelligence/compliance/export?scope=all&instituteId=${instExtId}`,
      { token: offZeroToken }
    );
    assert.equal(exportDenied.status, 403, "Cross-campus compliance export must fail with 403");

    const exportAdmin = await httpReq(
      baseUrl,
      `/intelligence/compliance/export?scope=synthetic_test`,
      { token: adminToken }
    );
    assert.equal(exportAdmin.status, 200);
    assert.equal(exportAdmin.data.officialApisConnected, false);
    assert.equal(exportAdmin.data.piiExposed, false);
    const rawJsonStr = JSON.stringify(exportAdmin.data);
    assert.equal(rawJsonStr.includes(extApaar), false, "Raw 12-digit APAAR must NEVER appear in exported bundle");

    // 6. Scalability Benchmark (100 and 500 synthetic records)
    const bench100 = runInMemoryBlockingBenchmark(100);
    const bench500 = runInMemoryBlockingBenchmark(500);
    assert.ok(bench500.evaluatedCandidatePairs < bench500.bruteForcePairs);
    assert.ok(bench500.alertsTriggered >= 1);

    console.log(
      "PHASE_3_5_BENCHMARK_JSON=" +
        JSON.stringify({
          inMemory100: bench100,
          inMemory500: bench500,
          atlasScan1Ms: scan1.durationMs,
          atlasScan1Records: scan1.recordsScanned,
          atlasScan2Ms: scan2.durationMs,
          atlasScan2Records: scan2.recordsScanned,
        })
    );
    console.log("PHASE_3_5_LIVE_INTEGRATION_ALL_PASSED");
  } finally {
    await Promise.all([
      IntelligenceReview.deleteMany({ alertId: { $in: createdAlertIds } }),
      RiskAssessment.deleteMany({ studentId: { $in: createdStudentIds } }),
      IntelligenceAlert.deleteMany({
        $or: [
          { id: { $in: createdAlertIds } },
          { studentIds: { $in: createdStudentIds } },
          { instituteId: { $in: createdInstIds } },
        ],
      }),
      RiskTrendSnapshot.deleteMany({ scanId: { $in: createdScanIds } }),
      IntelligenceScan.deleteMany({ id: { $in: createdScanIds } }),
      SeatIntake.deleteMany({ id: { $in: createdIntakeIds } }),
      Student.deleteMany({ id: { $in: createdStudentIds } }),
      Institution.deleteMany({ id: { $in: createdInstIds } }),
      AuthSession.deleteMany({ userId: { $in: createdUserIds } }),
      User.deleteMany({ id: { $in: createdUserIds } }),
      AuditLog.deleteMany({
        $or: [
          { id: { $in: createdAuditIds } },
          { instituteId: { $in: createdInstIds } },
          { studentId: { $in: createdStudentIds } },
          { details: { $regex: tag } },
          { timestamp: { $gte: runStart.toISOString() }, actorName: { $in: ["P35 Admin", "P35 Officer Zero", "P35 Officer Ext"] } },
        ],
      }),
    ]);
    await new Promise((resolve) => srv.close(resolve));
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("PHASE_3_5_LIVE_TEST_FAILED:", err);
  process.exit(1);
});
