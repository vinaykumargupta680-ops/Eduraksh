import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { connectTestDatabase } from "../src/config/db.js";
import { clearRateLimitStores } from "../src/middleware/rateLimit.js";
import { AuditLog } from "../src/models/AuditLog.js";
import { AuthSession } from "../src/models/AuthSession.js";
import { Document } from "../src/models/Document.js";
import { Institution } from "../src/models/Institution.js";
import { IntelligenceAlert } from "../src/models/IntelligenceAlert.js";
import { IntelligenceReview } from "../src/models/IntelligenceReview.js";
import { IntelligenceScan } from "../src/models/IntelligenceScan.js";
import { RiskAssessment } from "../src/models/RiskAssessment.js";
import { RiskTrendSnapshot } from "../src/models/RiskTrendSnapshot.js";
import { SeatIntake } from "../src/models/SeatIntake.js";
import { Student } from "../src/models/Student.js";
import { User } from "../src/models/User.js";
import { seedIfEmpty } from "../src/services/seedService.js";
import { runIntelligenceScan } from "../src/services/intelligenceEngine.js";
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
  await connectTestDatabase();
  assert.equal(
    mongoose.connection.db.databaseName,
    "eduraksh_test",
    "Safety abort: Phase 3 live test MUST connect exclusively to eduraksh_test"
  );
  await seedIfEmpty();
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
  const createdDocIds = [];
  const createdIntakeIds = [];

  try {
    const pwHash = await bcrypt.hash("Phase3Test!23", 10);
    const adminId = createId("usr");
    const instAId = createId("inst");
    const instBId = createId("inst");
    const userAId = createId("usr");
    const userBId = createId("usr");

    createdUserIds.push(adminId, userAId, userBId);
    createdInstIds.push(instAId, instBId);

    await Institution.create([
      {
        id: instAId,
        name: `Phase3 Campus A ${tag}`,
        code: `P3A${tag.slice(-4)}`,
        aisheCode: `C-P3A-${tag.slice(-4)}`,
        status: "approved",
        defaultProgramCredits: 160,
        gradingConfig: { scale: 10, method: "percentage_direct", cgpaMethod: "credit_weighted", passMarks: 40 },
        submittedAt: runStart.toISOString(),
        isDemo: false,
      },
      {
        id: instBId,
        name: `Phase3 Campus B ${tag}`,
        code: `P3B${tag.slice(-4)}`,
        aisheCode: `C-P3B-${tag.slice(-4)}`,
        status: "approved",
        submittedAt: runStart.toISOString(),
        isDemo: false,
      },
    ]);

    await User.create([
      {
        id: adminId,
        name: "Phase3 Admin",
        email: `p3.admin.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "admin",
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
      {
        id: userAId,
        name: "Officer Campus A",
        email: `p3.offa.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "institute",
        instituteId: instAId,
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
      {
        id: userBId,
        name: "Officer Campus B",
        email: `p3.offb.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "institute",
        instituteId: instBId,
        status: "Active",
        emailVerified: true,
        onboardingCompleted: true,
        isDemo: false,
      },
    ]);

    // Seed two synthetic students in eduraksh_test with phonetic name + swapped day/month DOB + shared email across campuses,
    // plus one single-campus invalid APAAR syntax alert for campus structured review & escalation testing
    const stu1Id = createId("stu");
    const stu2Id = createId("stu");
    const stu3Id = createId("stu");
    createdStudentIds.push(stu1Id, stu2Id, stu3Id);

    const rawApaar1 = String(610000000000 + (Number(tag.slice(-8)) % 100000000));
    const rawApaar2 = String(620000000000 + (Number(tag.slice(-8)) % 100000000));

    await Student.create([
      {
        id: stu1Id,
        name: "Karan Sharma",
        dob: "2004-03-07",
        email: `p3.shared.${tag}@eduraksh.test`,
        apaarId: rawApaar1,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        course: "B.Tech",
        branch: "CSE",
        admissionYear: 2026,
        recordStatus: "Active",
        apaarVerification: { status: "Verified" },
        institutionVerification: { status: "Verified" },
        consentGiven: true,
        isDemo: false,
      },
      {
        id: stu2Id,
        name: "Caran Sharma",
        dob: "2004-07-03",
        email: `p3.shared.${tag}@eduraksh.test`,
        apaarId: rawApaar2,
        instituteId: instBId,
        institutionLinkStatus: "linked",
        course: "BCA",
        branch: "IT",
        admissionYear: 2026,
        recordStatus: "Active",
        isDemo: false,
      },
      {
        id: stu3Id,
        name: "Campus Anomaly Student",
        dob: "2004-09-12",
        email: `p3.bad.${tag}@eduraksh.test`,
        apaarId: "BAD-APAAR-001",
        instituteId: instAId,
        institutionLinkStatus: "linked",
        course: "B.Tech",
        branch: "CSE",
        admissionYear: 2026,
        recordStatus: "Active",
        isDemo: false,
      },
    ]);

    const doc1Id = createId("doc");
    createdDocIds.push(doc1Id);
    await Document.create({
      id: doc1Id,
      studentId: stu1Id,
      title: "APAAR Consent Receipt",
      type: "Identity",
      fileName: "receipt.pdf",
      mimeType: "application/pdf",
      sizeLabel: "20 KB",
      uploadedAt: runStart.toISOString(),
      status: "Verified",
    });

    const intakeId = createId("intk");
    createdIntakeIds.push(intakeId);
    await SeatIntake.create({
      id: intakeId,
      instituteId: instAId,
      academicYear: 2026,
      course: "B.Tech",
      branch: "CSE",
      approvedSeats: 60,
      source: "AICTE Approval",
      verificationStatus: "Verified",
      effectiveFrom: "2026-01-01",
      effectiveTo: "2027-01-01",
      isDemo: false,
    });

    // Authenticate Admin + Campus Officer A
    const adminLogin = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `p3.admin.${tag}@eduraksh.test`, password: "Phase3Test!23", role: "admin" },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;
    const adminCsrf = adminLogin.data.csrfToken;

    const instALogin = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `p3.offa.${tag}@eduraksh.test`, password: "Phase3Test!23", role: "institute" },
    });
    assert.equal(instALogin.status, 200);
    const instAToken = instALogin.data.token;
    const instACsrf = instALogin.data.csrfToken;

    // 1. Trigger Campus A Scan & Admin Full Real Scan
    const campusScan = await httpReq(baseUrl, "/intelligence/institute/scan", {
      method: "POST",
      token: instAToken,
      csrf: instACsrf,
      body: { instituteId: instAId },
    });
    assert.equal(campusScan.status, 201);
    assert.equal(campusScan.data.scan.status, "completed");

    const adminScan = await httpReq(baseUrl, "/intelligence/admin/scan", {
      method: "POST",
      token: adminToken,
      csrf: adminCsrf,
      body: { scope: "real" },
    });
    assert.equal(adminScan.status, 201);
    assert.equal(adminScan.data.scan.statisticsSnapshot.ruleVersion, "2.0.0-rules");

    // Verify phonetic + swapped DOB cross-institution alert detected!
    const pairAlert = await IntelligenceAlert.findOne({
      studentIds: { $all: [stu1Id, stu2Id] },
    }).lean();
    assert.ok(pairAlert, "Expected phonetic + swapped DOB cross-institution pair alert");
    assert.equal(pairAlert.crossInstitution, true);
    assert.equal(pairAlert.riskScore, 70);
    assert.equal(pairAlert.ruleVersion, "2.0.0-rules");

    // Verify institution RiskAssessment + RiskTrendSnapshot persisted
    const instARisk = await RiskAssessment.findOne({
      entityType: "institution",
      entityId: instAId,
    }).lean();
    assert.ok(instARisk, "Expected entityType: 'institution' RiskAssessment upserted");

    // 2. Targeted Student Scan must NOT append a RiskTrendSnapshot
    const trendCountBefore = await RiskTrendSnapshot.countDocuments({
      scope: "real",
      instituteId: null,
    });
    const targetedStuScan = await runIntelligenceScan({
      triggerType: "targeted",
      scope: "student",
      targetId: stu1Id,
      startedBy: "test-hook",
      throwOnConcurrent: false,
    });
    assert.equal(targetedStuScan.status, "completed");
    const trendCountAfter = await RiskTrendSnapshot.countDocuments({
      scope: "real",
      instituteId: null,
    });
    assert.equal(
      trendCountAfter,
      trendCountBefore,
      "Targeted student scan must not create macro RiskTrendSnapshot entries"
    );
    const instATrendRes = await httpReq(baseUrl, "/intelligence/trends", { token: instAToken });
    assert.equal(instATrendRes.status, 200);
    assert.ok(instATrendRes.data.trends.length >= 1, "Expected Campus A trend snapshot recorded");
    assert.ok(trendCountBefore >= 1, "Expected Real Admin trend snapshot recorded");

    // 3. Compliance API & Strict Isolation Checks
    const forbiddenComp = await httpReq(
      baseUrl,
      `/intelligence/compliance?instituteId=${instBId}`,
      { token: instAToken }
    );
    assert.equal(forbiddenComp.status, 403);

    const campusComp = await httpReq(baseUrl, "/intelligence/compliance", { token: instAToken });
    assert.equal(campusComp.status, 200);
    assert.equal(campusComp.data.rows.length, 1);
    assert.equal(campusComp.data.rows[0].instituteId, instAId);

    const exportRes = await httpReq(
      baseUrl,
      `/intelligence/compliance/export?scope=real&instituteId=${instAId}`,
      { token: adminToken }
    );
    assert.equal(exportRes.status, 200);
    const exportedJsonText = JSON.stringify(exportRes.data);
    assert.equal(exportedJsonText.includes(rawApaar1), false, "Must never expose raw APAAR ID 1");
    assert.equal(exportedJsonText.includes(rawApaar2), false, "Must never expose raw APAAR ID 2");

    // 4. Campus Officer Structured Review & Escalation on Single-Campus Alert
    const campusAlert = await IntelligenceAlert.findOne({
      instituteId: instAId,
      crossInstitution: false,
      studentIds: stu3Id,
    }).lean();
    assert.ok(campusAlert, "Expected Campus A invalid APAAR alert");

    const escRes = await httpReq(
      baseUrl,
      `/intelligence/alerts/${campusAlert.id}/review`,
      {
        method: "PATCH",
        token: instAToken,
        csrf: instACsrf,
        body: {
          status: "Under Review",
          expectedReviewVersion: campusAlert.reviewVersion ?? 1,
          reasonCode: "data_entry_typo",
          evidenceSummary: "Admission Ledger #P3-102",
          reviewNotes: "Campus clerk verifying student 12-digit APAAR printout.",
          checklist: { identityDocsChecked: true, nodalOfficerVerified: false, dualEnrollmentOrTransferChecked: false },
          escalatedToAdmin: true,
        },
      }
    );
    assert.equal(escRes.status, 200);
    assert.equal(escRes.data.alert.escalatedToAdmin, true);
    assert.equal(escRes.data.review.reasonCode, "data_entry_typo");
    assert.equal(escRes.data.review.checklist.identityDocsChecked, true);

    // Ensure duplicate identical submission is blocked with 409
    const dupReviewRes = await httpReq(
      baseUrl,
      `/intelligence/alerts/${campusAlert.id}/review`,
      {
        method: "PATCH",
        token: instAToken,
        csrf: instACsrf,
        body: {
          status: "Under Review",
          expectedReviewVersion: escRes.data.alert.reviewVersion,
          reasonCode: "data_entry_typo",
          evidenceSummary: "Admission Ledger #P3-102",
          reviewNotes: "Campus clerk verifying student 12-digit APAAR printout.",
        },
      }
    );
    assert.equal(dupReviewRes.status, 409);

    // Verify audit logs persisted INTELLIGENCE_ALERT_ESCALATED and COMPLIANCE_EVIDENCE_EXPORTED
    const [escAudit, expAudit] = await Promise.all([
      AuditLog.findOne({ action: "INTELLIGENCE_ALERT_ESCALATED", instituteId: instAId }).lean(),
      AuditLog.findOne({ action: "COMPLIANCE_EVIDENCE_EXPORTED", createdAt: { $gte: runStart } }).lean(),
    ]);
    assert.ok(escAudit, "Expected INTELLIGENCE_ALERT_ESCALATED audit entry");
    assert.ok(expAudit, "Expected COMPLIANCE_EVIDENCE_EXPORTED audit entry");

    // Verify no automated punitive suspension or QR revocation happened to stu1
    const stu1Check = await Student.findOne({ id: stu1Id }).lean();
    assert.equal(stu1Check.recordStatus, "Active");
    assert.equal(stu1Check.consentGiven, true);
    assert.equal(stu1Check.apaarVerification.status, "Verified");

    console.log("PASS: EduRaksh Phase 3.0 live isolated E2E tests verified cleanly in eduraksh_test.");
  } finally {
    await Promise.all([
      IntelligenceReview.deleteMany({
        $or: [
          { reviewerId: { $in: createdUserIds } },
          { instituteId: { $in: createdInstIds } },
        ],
      }),
      IntelligenceAlert.deleteMany({
        $or: [
          { studentIds: { $in: createdStudentIds } },
          { instituteId: { $in: createdInstIds } },
        ],
      }),
      RiskAssessment.deleteMany({
        entityId: { $in: [...createdStudentIds, ...createdInstIds] },
      }),
      RiskTrendSnapshot.deleteMany({ createdAt: { $gte: runStart } }),
      IntelligenceScan.deleteMany({ createdAt: { $gte: runStart } }),
      SeatIntake.deleteMany({ id: { $in: createdIntakeIds } }),
      Document.deleteMany({ id: { $in: createdDocIds } }),
      Student.deleteMany({ id: { $in: createdStudentIds } }),
      AuthSession.deleteMany({ userId: { $in: createdUserIds } }),
      AuditLog.deleteMany({ createdAt: { $gte: runStart } }),
      User.deleteMany({ id: { $in: createdUserIds } }),
      Institution.deleteMany({ id: { $in: createdInstIds } }),
    ]).catch(() => {});

    await new Promise((resolve) => srv.close(resolve));
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("PHASE3_LIVE_TEST_FAILED:", err);
  process.exit(1);
});
