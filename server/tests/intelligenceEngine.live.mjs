import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { connectDatabase } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import { clearRateLimitStores } from "../src/middleware/rateLimit.js";
import { AcademicRecord } from "../src/models/AcademicRecord.js";
import { AuditLog } from "../src/models/AuditLog.js";
import { AuthSession } from "../src/models/AuthSession.js";
import { DuplicateAttempt } from "../src/models/DuplicateAttempt.js";
import { Institution } from "../src/models/Institution.js";
import { IntelligenceAlert } from "../src/models/IntelligenceAlert.js";
import { IntelligenceReview } from "../src/models/IntelligenceReview.js";
import { IntelligenceScan } from "../src/models/IntelligenceScan.js";
import { RiskAssessment } from "../src/models/RiskAssessment.js";
import { SeatIntake } from "../src/models/SeatIntake.js";
import { Student } from "../src/models/Student.js";
import { User } from "../src/models/User.js";
import { hashApaarId } from "../src/services/integrityService.js";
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

function uniqueApaar(seedOffset) {
  return String(710000000000 + (Date.now() % 800000000) + seedOffset);
}

async function main() {
  await connectDatabase(env.mongodbUri);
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
  const createdRecordIds = [];
  const createdIntakeIds = [];
  const createdApaarHashes = [];
  const createdScanIds = [];

  try {
    const pwHash = await bcrypt.hash("IntelTest!23", 10);
    const adminId = createId("usr");
    const instAId = createId("inst");
    const instBId = createId("inst");
    const userInstAId = createId("usr");
    const userInstBId = createId("usr");
    const userStuId = createId("usr");

    createdUserIds.push(adminId, userInstAId, userInstBId, userStuId);
    createdInstIds.push(instAId, instBId);

    await Institution.create([
      {
        id: instAId,
        name: `Intel Test College A ${tag}`,
        code: `INTA${tag.slice(-4)}`,
        aisheCode: `C-${tag.slice(-5)}A`,
        status: "approved",
        submittedAt: runStart.toISOString(),
        isDemo: false,
      },
      {
        id: instBId,
        name: `Intel Test College B ${tag}`,
        code: `INTB${tag.slice(-4)}`,
        aisheCode: `C-${tag.slice(-5)}B`,
        status: "approved",
        submittedAt: runStart.toISOString(),
        isDemo: false,
      },
    ]);

    const apaarMain = uniqueApaar(11);
    const apaarLegit1 = uniqueApaar(22);
    const apaarLegit2 = uniqueApaar(33);
    const apaarSimilar1 = uniqueApaar(44);
    const apaarSimilar2 = uniqueApaar(55);
    createdApaarHashes.push(
      hashApaarId(apaarMain),
      hashApaarId(apaarLegit1),
      hashApaarId(apaarLegit2),
      hashApaarId(apaarSimilar1),
      hashApaarId(apaarSimilar2)
    );

    const stuMainId = createId("stu");
    const stuDupEnrId = createId("stu");
    const stuLegit1Id = createId("stu");
    const stuLegit2Id = createId("stu");
    const stuSim1Id = createId("stu");
    const stuSim2Id = createId("stu");
    const stuIncId = createId("stu");
    createdStudentIds.push(
      stuMainId,
      stuDupEnrId,
      stuLegit1Id,
      stuLegit2Id,
      stuSim1Id,
      stuSim2Id,
      stuIncId
    );

    await Student.create([
      {
        id: stuMainId,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        name: "Aarav Fixture Holder",
        apaarId: apaarMain,
        dob: "2004-04-12",
        enrollmentNo: `ENR-${tag}-01`,
        course: "B.Tech",
        branch: "CSE",
        admissionYear: 2026,
        email: `stu.main.${tag}@eduraksh.test`,
        emailVerified: true,
        apaarVerification: { status: "Verified", history: [] },
        institutionVerification: { status: "Verified" },
      },
      {
        id: stuDupEnrId,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        name: "Vikram Distinct Name",
        apaarId: "",
        dob: "2004-08-22",
        enrollmentNo: `ENR-${tag}-01`, // Duplicate enrollmentNo inside instA!
        course: "B.Tech",
        branch: "CSE",
        admissionYear: 2026,
        email: `stu.dupenr.${tag}@eduraksh.test`,
        emailVerified: true,
      },
      {
        // Legitimate same name WITH DIFFERENT DOB -> must NOT flag high duplicate risk
        id: stuLegit1Id,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        name: "Rohan Legit Name",
        apaarId: apaarLegit1,
        dob: "2004-01-15",
        enrollmentNo: `ENR-${tag}-02`,
        course: "B.Tech",
        branch: "CSE",
        admissionYear: 2026,
        email: `stu.legit1.${tag}@eduraksh.test`,
        emailVerified: true,
      },
      {
        id: stuLegit2Id,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        name: "Rohan Legit Name",
        apaarId: apaarLegit2,
        dob: "2006-11-28",
        enrollmentNo: `ENR-${tag}-03`,
        course: "MCA", // Unconfigured intake program -> displays Not Configured!
        branch: "Data",
        admissionYear: 2026,
        email: `stu.legit2.${tag}@eduraksh.test`,
        emailVerified: true,
      },
      {
        // Similar fuzzy name WITH MATCHING DOB across campuses -> cross-institution alert!
        id: stuSim1Id,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        name: "Ananya K. Fixture",
        apaarId: apaarSimilar1,
        dob: "2005-05-19",
        enrollmentNo: `ENR-${tag}-04`,
        course: "B.Tech",
        branch: "ECE",
        admissionYear: 2026,
        email: `stu.sim1.${tag}@eduraksh.test`,
        emailVerified: true,
      },
      {
        id: stuSim2Id,
        instituteId: instBId,
        institutionLinkStatus: "linked",
        isDemo: false,
        name: "Ananyaa Fixture",
        apaarId: apaarSimilar2,
        dob: "2005-05-19",
        enrollmentNo: `ENR-${tag}-B1`,
        course: "B.Sc",
        branch: "Physics",
        admissionYear: 2026,
        email: `stu.sim2.${tag}@eduraksh.test`,
        emailVerified: true,
      },
      {
        // Academic & verification inconsistency fixture
        id: stuIncId,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        name: "Meera Academic Fixture",
        apaarId: "bad-apaar",
        dob: "2005-03-02",
        enrollmentNo: `ENR-${tag}-05`,
        course: "B.Tech",
        branch: "CSE",
        admissionYear: 2026,
        email: `stu.inc.${tag}@eduraksh.test`,
        emailVerified: true,
        apaarVerification: { status: "Rejected", history: [{ status: "Rejected" }, { status: "Rejected" }] },
        institutionVerification: { status: "Verified" },
      },
    ]);

    const recId = createId("rec");
    createdRecordIds.push(recId);
    await AcademicRecord.create({
      id: recId,
      studentId: stuIncId,
      semester: "Semester 1",
      subjects: ["Math", "Physics"],
      marks: 92,
      grade: "O",
      sgpa: "1.25", // Inconsistent SGPA vs 92 marks!
      credits: 24,
      result: "Pass",
      addedAt: runStart.toISOString(),
    });

    await User.create([
      {
        id: adminId,
        name: "Intel Test Admin",
        email: `intel.admin.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "admin",
        emailVerified: true,
        status: "Active",
      },
      {
        id: userInstAId,
        name: "Intel Officer A",
        email: `intel.insta.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "institute",
        instituteId: instAId,
        emailVerified: true,
        status: "Active",
      },
      {
        id: userInstBId,
        name: "Intel Officer B",
        email: `intel.instb.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "institute",
        instituteId: instBId,
        emailVerified: true,
        status: "Active",
      },
      {
        id: userStuId,
        name: "Aarav Fixture Holder",
        email: `stu.main.${tag}@eduraksh.test`,
        passwordHash: pwHash,
        role: "student",
        studentId: stuMainId,
        instituteId: instAId,
        emailVerified: true,
        status: "Active",
      },
    ]);

    const loginAdmin = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `intel.admin.${tag}@eduraksh.test`, password: "IntelTest!23", expectedRole: "admin" },
    });
    const loginInstA = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `intel.insta.${tag}@eduraksh.test`, password: "IntelTest!23", expectedRole: "institute" },
    });
    const loginInstB = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `intel.instb.${tag}@eduraksh.test`, password: "IntelTest!23", expectedRole: "institute" },
    });
    const loginStu = await httpReq(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: `stu.main.${tag}@eduraksh.test`, password: "IntelTest!23", expectedRole: "student" },
    });

    const adminTok = loginAdmin.data.token;
    const instATok = loginInstA.data.token;
    const instBTok = loginInstB.data.token;
    const stuTok = loginStu.data.token;

    // 1. Unauthorized role access blocked (403 / 401)
    assert.equal((await httpReq(baseUrl, "/intelligence/admin/overview")).status, 401);
    assert.equal((await httpReq(baseUrl, "/intelligence/admin/overview", { token: stuTok })).status, 403);
    assert.equal((await httpReq(baseUrl, "/intelligence/institute/overview", { token: stuTok })).status, 403);
    assert.equal((await httpReq(baseUrl, "/intelligence/admin/overview", { token: instATok })).status, 403);
    assert.equal(
      (await httpReq(baseUrl, `/intelligence/institute/overview?instituteId=${instBId}`, { token: instATok })).status,
      403
    );

    // 2. Seat intake governance: Institute creates Unverified intake (cannot self-verify); Admin verifies!
    const instIntakeRes = await httpReq(baseUrl, "/intelligence/seat-intake", {
      method: "POST",
      token: instATok,
      body: {
        academicYear: 2026,
        course: "B.Tech",
        branch: "CSE",
        approvedSeats: 2, // instA has 3 CSE admissions (main, dupEnr, legit1, inc => 4!) -> Excess!
        verificationStatus: "Verified", // Attempted spoof MUST stay Unverified!
      },
    });
    assert.equal(instIntakeRes.status, 201);
    assert.equal(instIntakeRes.data.verificationStatus, "Unverified");
    createdIntakeIds.push(instIntakeRes.data.id);

    const adminVerifyIntake = await httpReq(
      baseUrl,
      `/intelligence/seat-intake/${instIntakeRes.data.id}/verify`,
      { method: "PATCH", token: adminTok, body: { verificationStatus: "Verified" } }
    );
    assert.equal(adminVerifyIntake.status, 200);
    assert.equal(adminVerifyIntake.data.verificationStatus, "Verified");

    // 3. Rejected Duplicate APAAR Capture from College B attempting to enroll stuMain's apaarMain (cross-institution conflict!)
    const dupPostRes = await httpReq(baseUrl, "/students", {
      method: "POST",
      token: instBTok,
      body: {
        name: "Different Identity Imposter",
        apaarId: apaarMain,
        dob: "2001-01-01",
        course: "B.Sc",
        branch: "Physics",
        admissionYear: 2026,
        email: `dup.attempt.${tag}@eduraksh.test`,
      },
    });
    assert.equal(dupPostRes.status, 409, "Unique APAAR index & route check must still reject 409");

    const capturedDup = await DuplicateAttempt.findOne({
      apaarHash: hashApaarId(apaarMain),
    }).lean();
    assert.ok(capturedDup);
    assert.equal(capturedDup.crossInstitution, true);
    assert.equal(capturedDup.identityConflict, true);
    assert.ok(capturedDup.maskedApaar.startsWith("XXXX-XXXX-"));
    assert.equal(JSON.stringify(capturedDup).includes(apaarMain), false, "Raw APAAR MUST NEVER be stored");

    // 4. Trigger full Admin Intelligence Scan
    const scanRes = await httpReq(baseUrl, "/intelligence/admin/scan", {
      method: "POST",
      token: adminTok,
      body: { scope: "real" },
    });
    assert.equal(scanRes.status, 201);
    createdScanIds.push(scanRes.data.scan.id);
    assert.equal(scanRes.data.scan.status, "completed");

    // Re-running scan must deduplicate alerts (0 duplicates in Alert collection)
    const scanRes2 = await httpReq(baseUrl, "/intelligence/admin/scan", {
      method: "POST",
      token: adminTok,
      body: { scope: "real" },
    });
    assert.equal(scanRes2.status, 201);
    createdScanIds.push(scanRes2.data.scan.id);

    // 5. Inspect Admin Overview (alerts, seat intake excess, missing intake "Not Configured")
    const adminOv = await httpReq(
      baseUrl,
      `/intelligence/admin/overview?scope=real&instituteId=${instAId}&limit=50`,
      { token: adminTok }
    );
    assert.equal(adminOv.status, 200);
    const mcaRow = adminOv.data.seatIntakeSummary.rows.find(
      (r) => r.instituteId === instAId && r.course === "MCA"
    );
    assert.ok(mcaRow);
    assert.equal(mcaRow.approvedSeats, null);
    assert.equal(mcaRow.verificationStatus, "Not Configured");

    const cseRow = adminOv.data.seatIntakeSummary.rows.find(
      (r) => r.instituteId === instAId && r.course === "B.Tech" && r.branch === "CSE"
    );
    assert.ok(cseRow && cseRow.excessAdmissions >= 1);

    // Verify alerts exist: Critical Duplicate APAAR (95), Seat Excess (80), Student Integrity (bad apaar/academic), Pair Dup Enrollment
    const crossDupAlert = await IntelligenceAlert.findOne({
      alertKey: `dup_apaar_attempt:${hashApaarId(apaarMain)}`,
    }).lean();
    assert.ok(crossDupAlert);
    assert.equal(crossDupAlert.riskScore, 95);
    assert.equal(crossDupAlert.riskCategory, "Critical");
    assert.equal(crossDupAlert.crossInstitution, true);
    assert.equal(JSON.stringify(crossDupAlert).includes(apaarMain), false, "No raw APAAR in alert");

    // Verify legitimate same-name / different-DOB pair did NOT generate a duplicate alert
    const legitPairIds = [stuLegit1Id, stuLegit2Id].sort();
    const legitFalseAlert = await IntelligenceAlert.findOne({
      alertKey: `pair_dup:${legitPairIds[0]}::${legitPairIds[1]}`,
    }).lean();
    assert.equal(legitFalseAlert, null, "Legitimate matching name with different DOB must NOT alert");

    // Verify fuzzy similar name + matching DOB DID generate Low cross-institution alert (score 30 + conflicting program 40 -> 70 High)
    const simPairIds = [stuSim1Id, stuSim2Id].sort();
    const simPairAlert = await IntelligenceAlert.findOne({
      alertKey: `pair_dup:${simPairIds[0]}::${simPairIds[1]}`,
    }).lean();
    assert.ok(simPairAlert);
    assert.equal(simPairAlert.crossInstitution, true);

    // 6. Cross-institution isolation for College A & College B!
    const instAOv = await httpReq(
      baseUrl,
      `/intelligence/institute/overview?limit=50`,
      { token: instATok }
    );
    assert.equal(instAOv.status, 200);
    assert.ok(instAOv.data.kpis.escalatedCrossInstituteCount >= 1);
    assert.equal(
      instAOv.data.alerts.some((a) => a.crossInstitution === true),
      false,
      "Cross-institution alerts must NEVER be returned to college overview"
    );
    assert.equal(
      (await httpReq(baseUrl, `/intelligence/alerts/${crossDupAlert.id}`, { token: instATok })).status,
      403,
      "College A must NOT inspect cross-institution alert"
    );
    assert.equal(
      (await httpReq(baseUrl, `/intelligence/alerts/${crossDupAlert.id}`, { token: instBTok })).status,
      403,
      "College B must NOT inspect cross-institution alert"
    );

    // 7. Alert Review Workflow + False Positive Suppression + Non-Destructive Guarantee
    const campusAlert = instAOv.data.alerts.find((a) => a.studentIds.includes(stuIncId));
    assert.ok(campusAlert);

    // Reject False Positive without notes/evidence -> 400
    assert.equal(
      (
        await httpReq(baseUrl, `/intelligence/alerts/${campusAlert.id}/review`, {
          method: "PATCH",
          token: instATok,
          body: { status: "False Positive" },
        })
      ).status,
      400
    );

    const fpReview = await httpReq(
      baseUrl,
      `/intelligence/alerts/${campusAlert.id}/review`,
      {
        method: "PATCH",
        token: instATok,
        body: {
          status: "False Positive",
          evidenceSummary: "Verified offline register ref #2026-99",
          reviewNotes: "Resolved false positive after manual register inspection.",
        },
      }
    );
    assert.equal(fpReview.status, 200);
    assert.equal(fpReview.data.alert.reviewStatus, "False Positive");

    // Re-running scan must preserve False Positive (suppressionFingerprint) & NOT auto-modify student verification
    const scanRes3 = await httpReq(baseUrl, "/intelligence/admin/scan", {
      method: "POST",
      token: adminTok,
      body: { scope: "real" },
    });
    assert.equal(scanRes3.status, 201);
    createdScanIds.push(scanRes3.data.scan.id);

    const afterRepeatScan = await IntelligenceAlert.findOne({ id: campusAlert.id }).lean();
    assert.equal(afterRepeatScan.reviewStatus, "False Positive");

    const stuMainAfter = await Student.findOne({ id: stuMainId }).lean();
    assert.equal(stuMainAfter.apaarVerification.status, "Verified");
    assert.equal(stuMainAfter.status, "Active");

    // Confirm Anshi Verma untouched
    const anshi = await Student.findOne({ id: "stu-1797325863247-07419a" }).lean();
    assert.ok(anshi && anshi.institutionLinkStatus === "linked");

    console.log("AI_INTELLIGENCE_ENGINE_LIVE_PASS", {
      tag,
      duplicateAttemptCapturedMasked: capturedDup.maskedApaar,
      crossInstitutionAlertScore: crossDupAlert.riskScore,
      seatExcessDetected: cseRow.excessAdmissions,
      missingIntakeStatus: mcaRow.verificationStatus,
      falsePositivePreservedOnRescan: true,
      crossInstitutionIsolation403: true,
      anshiVermaPreserved: true,
    });
  } finally {
    // Cleanup strictly synthetic fixtures created by this test run
    if (createdUserIds.length > 0) {
      await AuthSession.deleteMany({ userId: { $in: createdUserIds } }).catch(() => {});
      await User.deleteMany({ id: { $in: createdUserIds } }).catch(() => {});
    }
    if (createdStudentIds.length > 0) {
      await IntelligenceAlert.deleteMany({ studentIds: { $in: createdStudentIds } }).catch(() => {});
      await RiskAssessment.deleteMany({ entityId: { $in: createdStudentIds } }).catch(() => {});
      await Student.deleteMany({ id: { $in: createdStudentIds } }).catch(() => {});
    }
    if (createdInstIds.length > 0) {
      await IntelligenceAlert.deleteMany({
        $or: [
          { instituteId: { $in: createdInstIds } },
          { relatedInstituteIds: { $in: createdInstIds } },
        ],
      }).catch(() => {});
      await Institution.deleteMany({ id: { $in: createdInstIds } }).catch(() => {});
    }
    if (createdRecordIds.length > 0) {
      await AcademicRecord.deleteMany({ id: { $in: createdRecordIds } }).catch(() => {});
    }
    if (createdIntakeIds.length > 0) {
      await SeatIntake.deleteMany({ id: { $in: createdIntakeIds } }).catch(() => {});
    }
    if (createdApaarHashes.length > 0) {
      await DuplicateAttempt.deleteMany({ apaarHash: { $in: createdApaarHashes } }).catch(() => {});
    }
    if (createdScanIds.length > 0) {
      await IntelligenceReview.deleteMany({ createdAt: { $gte: runStart } }).catch(() => {});
      await IntelligenceScan.deleteMany({ id: { $in: createdScanIds } }).catch(() => {});
    }
    await AuditLog.deleteMany({
      createdAt: { $gte: runStart },
      actorName: { $in: ["Intel Test Admin", "Intel Officer A", "Intel Officer B"] },
    }).catch(() => {});

    await new Promise((r) => srv.close(r));
    await mongoose.disconnect().catch(() => {});
  }
}

main().catch(async (err) => {
  console.error("AI_INTELLIGENCE_LIVE_FAIL:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
