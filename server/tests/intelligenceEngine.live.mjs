import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { connectTestDatabase } from "../src/config/db.js";
import { seedIfEmpty } from "../src/services/seedService.js";
import { runIntelligenceScan } from "../src/services/intelligenceEngine.js";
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
  await connectTestDatabase();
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
  const createdRecordIds = [];
  const createdIntakeIds = [];
  const createdApaarHashes = [];
  const createdScanIds = [];

  try {
    // Ensure a clean pre-test scan baseline in eduraksh_test so KPI tests are deterministic
    await IntelligenceScan.deleteMany({ isFullScan: true });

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
        gradingConfig: {
          scale: 4,
          method: "grade_points",
          cgpaMethod: "credit_weighted",
          passMarks: 40,
        },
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
    const apaarCor1 = uniqueApaar(66);
    const apaarCor2 = uniqueApaar(77);
    const apaarHistOk = uniqueApaar(88);
    createdApaarHashes.push(
      hashApaarId(apaarMain),
      hashApaarId(apaarLegit1),
      hashApaarId(apaarLegit2),
      hashApaarId(apaarSimilar1),
      hashApaarId(apaarSimilar2),
      hashApaarId(apaarCor1),
      hashApaarId(apaarCor2),
      hashApaarId(apaarHistOk)
    );

    const stuMainId = createId("stu");
    const stuDupEnrId = createId("stu");
    const stuLegit1Id = createId("stu");
    const stuLegit2Id = createId("stu");
    const stuSim1Id = createId("stu");
    const stuSim2Id = createId("stu");
    const stuCor1Id = createId("stu");
    const stuCor2Id = createId("stu");
    const stuHistOkId = createId("stu");
    const stuSynthId = createId("stu");
    const stuIncId = createId("stu");
    createdStudentIds.push(
      stuMainId,
      stuDupEnrId,
      stuLegit1Id,
      stuLegit2Id,
      stuSim1Id,
      stuSim2Id,
      stuCor1Id,
      stuCor2Id,
      stuHistOkId,
      stuSynthId,
      stuIncId
    );

    // Build historical spike cohort for Institution B (11 baseline months @ 1/mo + 15 admissions in 2025-12)
    const spikeCohortDocs = [];
    for (let m = 1; m <= 11; m++) {
      const mm = String(m).padStart(2, "0");
      const id = createId("stu");
      createdStudentIds.push(id);
      spikeCohortDocs.push({
        id,
        instituteId: instBId,
        institutionLinkStatus: "linked",
        isDemo: false,
        dataOrigin: "registered",
        name: `Baseline Cohort B${m} ${tag.slice(-3)}`,
        dob: "2004-02-10",
        enrollmentNo: `BSL-${tag}-${m}`,
        course: "B.Sc",
        branch: "Mathematics",
        admissionYear: 2025,
        email: `bsl.${m}.${tag}@eduraksh.test`,
        createdAt: new Date(`2025-${mm}-15T10:00:00.000Z`),
      });
    }
    for (let k = 1; k <= 15; k++) {
      const id = createId("stu");
      createdStudentIds.push(id);
      spikeCohortDocs.push({
        id,
        instituteId: instBId,
        institutionLinkStatus: "linked",
        isDemo: false,
        dataOrigin: "registered",
        name: `Spike Admit ${k} ${tag.slice(-3)}`,
        dob: `2004-03-${String((k % 20) + 1).padStart(2, "0")}`,
        enrollmentNo: `SPK-${tag}-${k}`,
        course: "B.Sc",
        branch: "Mathematics",
        admissionYear: 2025,
        email: `spk.${k}.${tag}@eduraksh.test`,
        createdAt: new Date(`2025-12-10T10:${String(k).padStart(2, "0")}:00.000Z`),
      });
    }

    await Student.create([
      ...spikeCohortDocs,
      {
        id: stuMainId,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        dataOrigin: "registered",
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
        dataOrigin: "registered",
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
        // Legitimate same name WITH DIFFERENT DOB -> must NOT flag duplicate alert
        id: stuLegit1Id,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        dataOrigin: "registered",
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
        dataOrigin: "registered",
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
        // Uncorroborated similar fuzzy name WITH MATCHING DOB across campuses -> Phase 2 stays 30 Low ONLY!
        id: stuSim1Id,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        dataOrigin: "registered",
        name: "Ananya K. Fixture",
        apaarId: apaarSimilar1,
        dob: "2005-05-19",
        enrollmentNo: `ENR-${tag}-04`,
        course: "B.Tech",
        branch: "ECE",
        admissionYear: 2026,
        email: `stu.sim1.${tag}@eduraksh.test`,
        mobile: "9810000101",
        emailVerified: true,
      },
      {
        id: stuSim2Id,
        instituteId: instBId,
        institutionLinkStatus: "linked",
        isDemo: false,
        dataOrigin: "registered",
        name: "Ananyaa Fixture",
        apaarId: apaarSimilar2,
        dob: "2005-05-19",
        enrollmentNo: `ENR-${tag}-B1`,
        course: "B.Sc",
        branch: "Physics",
        admissionYear: 2026,
        email: `stu.sim2.${tag}@eduraksh.test`,
        mobile: "9810000102",
        emailVerified: true,
      },
      {
        // Corroborated potential duplicate identity: distinct valid APAARs + shared contact + same DOB + active conflict -> 70 High!
        id: stuCor1Id,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        dataOrigin: "registered",
        name: "Diya Menon Fixture",
        apaarId: apaarCor1,
        dob: "2004-07-11",
        enrollmentNo: `ENR-${tag}-COR1`,
        course: "B.Tech",
        branch: "ECE",
        admissionYear: 2026,
        email: `shared.cor.${tag}@eduraksh.test`,
        emailVerified: true,
      },
      {
        id: stuCor2Id,
        instituteId: instBId,
        institutionLinkStatus: "linked",
        isDemo: false,
        dataOrigin: "registered",
        name: "Diya Menon Fixture",
        apaarId: apaarCor2,
        dob: "2004-07-11",
        enrollmentNo: `ENR-${tag}-COR2`,
        course: "B.Com",
        branch: "Finance",
        admissionYear: 2026,
        email: `shared.cor.${tag}@eduraksh.test`,
        emailVerified: true,
      },
      {
        // Historical legitimate 10-point academic record on 4-point campus -> 0 false-positive inconsistency alerts
        id: stuHistOkId,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        dataOrigin: "registered",
        name: "Kabir Legit Grading",
        apaarId: apaarHistOk,
        dob: "2004-12-09",
        enrollmentNo: `ENR-${tag}-GR1`,
        course: "B.Tech",
        branch: "CSE",
        admissionYear: 2026,
        email: `stu.histok.${tag}@eduraksh.test`,
        emailVerified: true,
      },
      {
        // Explicitly marked synthetic_test fixture -> MUST be excluded from scope=real metrics/alerts!
        id: stuSynthId,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        dataOrigin: "synthetic_test",
        name: "Synthetic Fixture Student",
        apaarId: "111111111111", // deliberate repeated APAAR that should NOT contaminate real scope!
        dob: "2004-09-09",
        enrollmentNo: `ENR-${tag}-SYN`,
        course: "B.Tech",
        branch: "CSE",
        admissionYear: 2026,
        email: `stu.synth.${tag}@eduraksh.test`,
        emailVerified: true,
      },
      {
        // Academic & verification inconsistency fixture in real cohort
        id: stuIncId,
        instituteId: instAId,
        institutionLinkStatus: "linked",
        isDemo: false,
        dataOrigin: "registered",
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

    const recBadId = createId("rec");
    const recGoodId = createId("rec");
    createdRecordIds.push(recBadId, recGoodId);
    await AcademicRecord.create([
      {
        id: recBadId,
        studentId: stuIncId,
        semester: "Semester 1",
        subjects: ["Math", "Physics"],
        marks: 92,
        grade: "O",
        sgpa: "1.25", // Inconsistent SGPA vs 92 marks!
        credits: 24,
        result: "Pass",
        addedAt: runStart.toISOString(),
      },
      {
        id: recGoodId,
        studentId: stuHistOkId,
        semester: "Semester 1",
        subjects: ["Discrete Math", "C Programming"],
        marks: 85.25,
        grade: "A+",
        sgpa: "8.53", // Legitimate historical 10-point record on 4-point campus -> 0 false alerts!
        credits: 22,
        result: "Pass",
        addedAt: runStart.toISOString(),
      },
    ]);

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

    // Repeated conflicting duplicate APAAR submission -> increments attempt & occurrenceCount WITHOUT multiplying alerts or inflating score
    const dupPostResRepeat = await httpReq(baseUrl, "/students", {
      method: "POST",
      token: instBTok,
      body: {
        name: "Different Identity Imposter",
        apaarId: apaarMain,
        dob: "2001-01-01",
        course: "B.Sc",
        branch: "Physics",
        admissionYear: 2026,
        email: `dup.attempt.repeat.${tag}@eduraksh.test`,
      },
    });
    assert.equal(dupPostResRepeat.status, 409);

    const dupAttemptsList = await DuplicateAttempt.find({
      apaarHash: hashApaarId(apaarMain),
    }).lean();
    assert.equal(dupAttemptsList.length, 2, "Both blocked submissions must be recorded");
    const capturedDup = dupAttemptsList[0];
    assert.ok(capturedDup);
    assert.equal(capturedDup.crossInstitution, true);
    assert.equal(capturedDup.identityConflict, true);
    assert.ok(capturedDup.maskedApaar.startsWith("XXXX-XXXX-"));
    assert.equal(JSON.stringify(capturedDup).includes(apaarMain), false, "Raw APAAR MUST NEVER be stored");

    const dupAlertsForMain = await IntelligenceAlert.find({
      alertKey: `dup_apaar_attempt:${hashApaarId(apaarMain)}`,
    }).lean();
    assert.equal(dupAlertsForMain.length, 1, "Repeated attempts must deduplicate into 1 alert");
    assert.equal(dupAlertsForMain[0].occurrenceCount, 2, "Alert occurrenceCount must track repeated attempts");
    assert.equal(dupAlertsForMain[0].riskScore, 95, "Risk score must NOT inflate above 95 on repeats");

    // Verify pre-scan overview reports Not Yet Scanned cleanly instead of raw DB count
    const preScanOv = await httpReq(
      baseUrl,
      `/intelligence/admin/overview?scope=real`,
      { token: adminTok }
    );
    assert.equal(preScanOv.status, 200);
    assert.equal(preScanOv.data.kpis.lastFullScanRecords, null);
    assert.equal(preScanOv.data.kpis.lastFullScanStatus, "Not Yet Scanned");

    // Trigger targeted single-student scan first -> full-platform metric MUST remain Not Yet Scanned!
    const targetedScan1 = await runIntelligenceScan({
      scope: "student",
      targetId: stuMainId,
      triggerType: "targeted",
      startedBy: "Intel Test Admin",
    });
    createdScanIds.push(targetedScan1.id);
    const afterTargetedBeforeFull = await httpReq(
      baseUrl,
      `/intelligence/admin/overview?scope=real`,
      { token: adminTok }
    );
    assert.equal(afterTargetedBeforeFull.data.kpis.lastFullScanRecords, null);
    assert.equal(afterTargetedBeforeFull.data.kpis.lastTargetedScanRecords, 1);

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

    // Follow-up targeted scan MUST NOT overwrite full scan record count!
    const targetedScan2 = await runIntelligenceScan({
      scope: "student",
      targetId: stuMainId,
      triggerType: "targeted",
      startedBy: "Intel Test Admin",
    });
    createdScanIds.push(targetedScan2.id);

    // 5. Inspect Admin Overview (KPI separation, synthetic isolation, seat intake, missing intake)
    const adminOv = await httpReq(
      baseUrl,
      `/intelligence/admin/overview?scope=real&instituteId=${instAId}&limit=100`,
      { token: adminTok }
    );
    assert.equal(adminOv.status, 200);
    assert.equal(
      adminOv.data.kpis.lastFullScanRecords,
      scanRes2.data.scan.recordsScanned,
      "Targeted single-student scan must NEVER overwrite full scan count"
    );
    assert.equal(adminOv.data.kpis.lastTargetedScanRecords, 1);

    // Synthetic fixture alert MUST NOT appear in scope=real overview
    assert.equal(
      adminOv.data.alerts.some((a) => (a.studentIds || []).includes(stuSynthId)),
      false,
      "Synthetic test student must be excluded from scope=real"
    );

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

    // Verify uncorroborated similar name + matching DOB stays Low (30) ONLY (no false escalation to 70)
    const simPairIds = [stuSim1Id, stuSim2Id].sort();
    const simPairAlert = await IntelligenceAlert.findOne({
      alertKey: `pair_dup:${simPairIds[0]}::${simPairIds[1]}`,
    }).lean();
    assert.ok(simPairAlert);
    assert.equal(simPairAlert.riskScore, 30);
    assert.equal(simPairAlert.riskCategory, "Low");
    assert.equal(simPairAlert.crossInstitution, true);

    // Verify corroborated potential duplicate (shared email + DOB + active conflict despite distinct valid APAARs) hits 70 High!
    const corPairIds = [stuCor1Id, stuCor2Id].sort();
    const corPairAlert = await IntelligenceAlert.findOne({
      alertKey: `pair_dup:${corPairIds[0]}::${corPairIds[1]}`,
    }).lean();
    assert.ok(corPairAlert);
    assert.equal(corPairAlert.riskScore, 70);
    assert.equal(corPairAlert.riskCategory, "High");

    // Verify historical legitimate 10-point academic record generated ZERO Academic Inconsistency alerts
    const histFalseAlert = await IntelligenceAlert.findOne({
      alertKey: `student_integrity:${stuHistOkId}`,
    }).lean();
    assert.equal(histFalseAlert, null, "Legitimate 10-pt historical record must NOT trigger academic alert");

    // Verify admission spike anomaly detected cleanly in instB
    const spikeAlert = await IntelligenceAlert.findOne({
      category: "Admission Anomaly",
      instituteId: instBId,
    }).lean();
    assert.ok(spikeAlert, "Statistical admission spike anomaly must be detected for Inst B");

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

    // 7. Alert Review Workflow + Validation + Duplicate Review Guard + False Positive Suppression
    const campusAlert = instAOv.data.alerts.find((a) => a.studentIds.includes(stuIncId));
    assert.ok(campusAlert);

    // Phase 2.3: Dataset scope consistency check between Admin Dashboard stats & Intelligence KPIs
    const [adminDashReal, adminIntelReal] = await Promise.all([
      httpReq(baseUrl, "/admin/dashboard?scope=real", { token: adminTok }),
      httpReq(baseUrl, "/intelligence/admin/overview?scope=real", { token: adminTok }),
    ]);
    assert.equal(adminDashReal.status, 200);
    assert.equal(adminIntelReal.status, 200);
    assert.equal(
      adminDashReal.data.stats.realStudents,
      adminIntelReal.data.kpis.totalEligibleStudents,
      "Admin dashboard realStudents must match Registered Monitoring cohort exactly"
    );
    assert.equal(
      adminIntelReal.data.kpis.totalBlockedDuplicateAttempts >= 2,
      true,
      "Separated blocked duplicate attempts count must be exposed"
    );
    assert.equal(
      adminIntelReal.data.kpis.uniqueConflictingPairs >= 1,
      true,
      "Unique conflicting submission pairs must stay deduplicated"
    );

    // Transitioning to "Under Review" without meaningful notes MUST fail 400
    assert.equal(
      (
        await httpReq(baseUrl, `/intelligence/alerts/${campusAlert.id}/review`, {
          method: "PATCH",
          token: instATok,
          body: {
            status: "Under Review",
            expectedReviewVersion: campusAlert.reviewVersion ?? 1,
            reviewNotes: "ok",
          },
        })
      ).status,
      400
    );

    // Transitioning to "Under Review" with meaningful notes succeeds 200 & logs 1 review + 1 audit
    const underReviewRes = await httpReq(
      baseUrl,
      `/intelligence/alerts/${campusAlert.id}/review`,
      {
        method: "PATCH",
        token: instATok,
        body: {
          status: "Under Review",
          expectedReviewVersion: campusAlert.reviewVersion ?? 1,
          reviewNotes: "Checking original semester marksheets and register records.",
        },
      }
    );
    assert.equal(underReviewRes.status, 200);
    assert.equal(underReviewRes.data.alert.reviewStatus, "Under Review");

    const reviewCountBeforeDup = await IntelligenceReview.countDocuments({ alertId: campusAlert.id });
    // Re-submitting identical "Under Review" or empty status/notes MUST fail 409 without duplicate logs
    assert.equal(
      (
        await httpReq(baseUrl, `/intelligence/alerts/${campusAlert.id}/review`, {
          method: "PATCH",
          token: instATok,
          body: {
            status: "Under Review",
            expectedReviewVersion: underReviewRes.data.alert.reviewVersion,
            reviewNotes: "Checking original semester marksheets and register records.",
          },
        })
      ).status,
      409
    );
    assert.equal(
      (
        await httpReq(baseUrl, `/intelligence/alerts/${campusAlert.id}/review`, {
          method: "PATCH",
          token: instATok,
          body: {
            status: "Under Review",
            expectedReviewVersion: underReviewRes.data.alert.reviewVersion,
            reviewNotes: "",
            evidenceSummary: "",
          },
        })
      ).status,
      409
    );
    assert.equal(
      await IntelligenceReview.countDocuments({ alertId: campusAlert.id }),
      reviewCountBeforeDup,
      "Redundant identical reviews must NOT write extra IntelligenceReview records"
    );

    // Reject False Positive without notes/evidence -> 400
    assert.equal(
      (
        await httpReq(baseUrl, `/intelligence/alerts/${campusAlert.id}/review`, {
          method: "PATCH",
          token: instATok,
          body: {
            status: "False Positive",
            expectedReviewVersion: underReviewRes.data.alert.reviewVersion,
          },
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
          expectedReviewVersion: underReviewRes.data.alert.reviewVersion,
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

    // Confirm baseline seeded stu-1 in isolated test DB untouched
    const baselineStu = await Student.findOne({ id: "stu-1" }).lean();
    assert.ok(baselineStu && baselineStu.isDemo === true);

    console.log("AI_INTELLIGENCE_ENGINE_LIVE_PASS", {
      tag,
      testedDb: mongoose.connection.name,
      duplicateAttemptCapturedMasked: capturedDup.maskedApaar,
      crossInstitutionCorroboratedScore: corPairAlert.riskScore,
      uncorroboratedSimilarScore: simPairAlert.riskScore,
      historical10PtFalsePositives: 0,
      spikeAnomalyDetected: true,
      fullVsTargetedIsolationVerified: true,
      seatExcessDetected: cseRow.excessAdmissions,
      missingIntakeStatus: mcaRow.verificationStatus,
      falsePositivePreservedOnRescan: true,
      crossInstitutionIsolation403: true,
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
      await RiskAssessment.deleteMany({ entityId: { $in: createdInstIds } }).catch(() => {});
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
