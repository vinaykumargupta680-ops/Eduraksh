import assert from "node:assert/strict";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { connectTestDatabase } from "../src/config/db.js";
import { clearRateLimitStores } from "../src/middleware/rateLimit.js";
import { setMailTransportOverride } from "../src/integrations/emailProvider.js";
import { AcademicRecord } from "../src/models/AcademicRecord.js";
import { AuditLog } from "../src/models/AuditLog.js";
import { AuthSession } from "../src/models/AuthSession.js";
import { Institution } from "../src/models/Institution.js";
import { IntelligenceAlert } from "../src/models/IntelligenceAlert.js";
import { IntelligenceScan } from "../src/models/IntelligenceScan.js";
import { OtpChallenge } from "../src/models/OtpChallenge.js";
import { ProfileCorrectionRequest } from "../src/models/ProfileCorrectionRequest.js";
import { RiskAssessment } from "../src/models/RiskAssessment.js";
import { Student } from "../src/models/Student.js";
import { User } from "../src/models/User.js";
import { VerificationHistory } from "../src/models/VerificationHistory.js";
import { VerificationToken } from "../src/models/VerificationToken.js";
import { auditAndMigrateIdentityIntegrity, seedIfEmpty } from "../src/services/seedService.js";
import { hasValidIdentitySnapshot } from "../src/services/integrityService.js";

let API_BASE = "";

async function req(route, { method = "GET", token, body, baseUrl = API_BASE } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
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
  return { status: res.status, headers: res.headers, data };
}

async function registerViaVerifiedOtp(otpAppUrl, sentEmails, payload) {
  const reqOtp = await req("/auth/otp/request", {
    baseUrl: otpAppUrl,
    method: "POST",
    body: { purpose: "register", ...payload },
  });
  assert.equal(reqOtp.status, 200, "OTP request must succeed");
  const lastMail = sentEmails.at(-1);
  const otpMatch = String(lastMail?.text || "").match(/\b(\d{6})\b/);
  assert.ok(otpMatch, "OTP email must contain 6-digit code");
  const ver = await req("/auth/otp/verify", {
    baseUrl: otpAppUrl,
    method: "POST",
    body: {
      purpose: "register",
      email: payload.email,
      challengeId: reqOtp.data.challengeId,
      otp: otpMatch[1],
    },
  });
  return ver;
}

function uniqueDigits12(seedNum) {
  return String(seedNum).replace(/\D/g, "").padStart(12, "8").slice(-12);
}

async function main() {
  await connectTestDatabase();
  await seedIfEmpty();
  await auditAndMigrateIdentityIntegrity();
  clearRateLimitStores();

  const sentEmails = [];
  setMailTransportOverride({
    async sendMail(msg) {
      sentEmails.push(msg);
      return { messageId: `sec-mail-${Date.now()}` };
    },
  });
  const app = createApp({ clientOrigins: ["*"] });
  const testServer = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  API_BASE = `http://127.0.0.1:${testServer.address().port}`;
  const otpAppUrl = API_BASE;

  const runTag = String(Date.now());
  const apaarInitial = uniqueDigits12(`91${runTag.slice(-10)}`);
  const apaarChanged = uniqueDigits12(`92${runTag.slice(-10)}`);

  const health = await req("/health");
  assert.equal(health.status, 200, "Backend /health must return 200");
  assert.equal(health.data?.database, "connected", "Isolated test DB must be connected");

  // Login seeded Platform Admin
  const adminLogin = await req("/auth/login", {
    method: "POST",
    body: { email: "admin@eduraksh.edu.in", password: "demo123" },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;

  // Login seeded demo student to verify strict verification simulation block even for demo users
  const demoStuLogin = await req("/auth/login", {
    method: "POST",
    body: { email: "aarav.sharma@eduraksh.edu.in", password: "demo123" },
  });
  assert.equal(demoStuLogin.status, 200);
  const demoStudentForbiddenSim = await req("/students/stu-1/apaar-verify", {
    method: "PATCH",
    token: demoStuLogin.data.token,
    body: { status: "Action Required" },
  });
  assert.equal(
    demoStudentForbiddenSim.status,
    403,
    "Demo student must NOT manipulate verification status via PATCH /apaar-verify"
  );

  try {

  // 1. Register isolated College A & College B via verified Email OTP (pending initially), approve both
  const regCollegeA = await registerViaVerifiedOtp(otpAppUrl, sentEmails, {
    name: `Dean SecA ${runTag.slice(-4)}`,
    email: `sec.collegeA.${runTag}@eduraksh.test`,
    password: "Password123!",
    role: "institute",
    institutionName: `Apex Sec College A ${runTag.slice(-4)}`,
    university: "National Sec University",
  });
  assert.equal(regCollegeA.status, 201);
  const instAId = regCollegeA.data.user.instituteId;

  const regCollegeB = await registerViaVerifiedOtp(otpAppUrl, sentEmails, {
    name: `Dean SecB ${runTag.slice(-4)}`,
    email: `sec.collegeB.${runTag}@eduraksh.test`,
    password: "Password123!",
    role: "institute",
    institutionName: `Other Sec College B ${runTag.slice(-4)}`,
    university: "State Sec University",
  });
  assert.equal(regCollegeB.status, 201);
  const instBId = regCollegeB.data.user.instituteId;
  const instBToken = regCollegeB.data.token;

  // Register Student 1 & Student 2 via verified Email OTP
  const regStu1 = await registerViaVerifiedOtp(otpAppUrl, sentEmails, {
    name: "Aditi Kulkarni",
    email: `sec.stu1.${runTag}@eduraksh.test`,
    password: "Password123!",
    role: "student",
  });
  assert.equal(regStu1.status, 201);
  const stu1Id = regStu1.data.user.studentId;
  const stu1Token = regStu1.data.token;

  const regStu2 = await registerViaVerifiedOtp(otpAppUrl, sentEmails, {
    name: "Kabir Malhotra",
    email: `sec.stu2.${runTag}@eduraksh.test`,
    password: "Password123!",
    role: "student",
  });
  assert.equal(regStu2.status, 201);
  const stu2Id = regStu2.data.user.studentId;
  const stu2Token = regStu2.data.token;

  // Unauthenticated access blocked
  const unauthDossier = await req(`/students/${stu1Id}`);
  assert.equal(unauthDossier.status, 401);
  const unauthAdmin = await req("/admin/dashboard");
  assert.equal(unauthAdmin.status, 401);

  // Admin approves College A and College B (non-admin rejected cleanly)
  const stuApproveAttempt = await req(`/admin/institutions/${instAId}`, {
    method: "PATCH",
    token: stu1Token,
    body: { status: "approved" },
  });
  assert.equal(stuApproveAttempt.status, 403);

  const approveA = await req(`/admin/institutions/${instAId}`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "approved" },
  });
  assert.equal(approveA.status, 200);
  const approveB = await req(`/admin/institutions/${instBId}`, {
    method: "PATCH",
    token: adminToken,
    body: { status: "approved" },
  });
  assert.equal(approveB.status, 200);

  // Also ensure re-login/fresh token reflects approved institution status cleanly
  const instALogin = await req("/auth/login", {
    method: "POST",
    body: {
      email: `sec.collegeA.${runTag}@eduraksh.test`,
      password: "Password123!",
    },
  });
  assert.equal(instALogin.status, 200);
  const instAFreshToken = instALogin.data.token;

  // Link Student 1 -> College A
  const linkReq1 = await req(`/students/${stu1Id}/link-institution`, {
    method: "POST",
    token: stu1Token,
    body: {
      instituteId: instAId,
      enrollmentNo: `APX/${runTag.slice(-4)}/01`,
      apaarId: apaarInitial,
    },
  });
  assert.equal(linkReq1.status, 200);

  const approveLink1 = await req(
    `/institutes/${instAId}/student-links/${stu1Id}`,
    {
      method: "PATCH",
      token: instAFreshToken,
      body: { decision: "approve" },
    }
  );
  assert.equal(approveLink1.status, 200);
  assert.equal(approveLink1.data.institutionLinkStatus, "linked");

  // College A sets academic fields on Student 1
  const officerSetAcademic = await req(`/students/${stu1Id}/profile`, {
    method: "PATCH",
    token: instAFreshToken,
    body: {
      course: "B.Tech",
      branch: "Computer Engineering",
      admissionYear: 2025,
      requiredCredits: 160,
    },
  });
  assert.equal(officerSetAcademic.status, 200);
  assert.equal(officerSetAcademic.data.course, "B.Tech");
  assert.equal(officerSetAcademic.data.branch, "Computer Engineering");

  // Student submits initial DOB + APAAR
  const stuInitialSelfUpdate = await req(`/students/${stu1Id}/profile`, {
    method: "PATCH",
    token: stu1Token,
    body: {
      name: "Aditi Kulkarni",
      dob: "2005-03-14",
      mobile: "+91 9810012345",
      gender: "Female",
    },
  });
  assert.equal(stuInitialSelfUpdate.status, 200);

  const submitApaar = await req(`/students/${stu1Id}/apaar-verify`, {
    method: "POST",
    token: stu1Token,
    body: { apaarId: apaarInitial },
  });
  assert.equal(submitApaar.status, 200);

  // TEST 1: Unauthorized academic field modification by Student
  for (const forbiddenBody of [
    { course: "Fake PhD" },
    { branch: "Hacked Department" },
    { enrollmentNo: "FAKE-9999" },
    { admissionYear: 2019 },
    { university: "Spoof University" },
    { requiredCredits: 10 },
    { apaarVerification: { status: "Verified" } },
    { institutionVerification: { status: "Verified" } },
  ]) {
    const blocked = await req(`/students/${stu1Id}/profile`, {
      method: "PATCH",
      token: stu1Token,
      body: forbiddenBody,
    });
    assert.equal(
      blocked.status,
      403,
      `Expected 403 for student modifying ${Object.keys(forbiddenBody).join(",")}`
    );
  }

  // Student cannot directly add or edit academic marks/records
  const stuBlockedAddRec = await req(`/students/${stu1Id}/records`, {
    method: "POST",
    token: stu1Token,
    body: {
      semester: "Semester 1",
      subjects: ["Math"],
      marks: 99,
      credits: 20,
    },
  });
  assert.equal(stuBlockedAddRec.status, 403);

  // TEST 2: Verification status manipulation by Student
  const stuFakeVerify1 = await req(`/students/${stu1Id}/apaar-verify`, {
    method: "PATCH",
    token: stu1Token,
    body: { status: "Verified" },
  });
  assert.equal(stuFakeVerify1.status, 403);

  const stuFakeVerify2 = await req(`/admin/verification/${stu1Id}`, {
    method: "PATCH",
    token: stu1Token,
    body: { status: "Verified", track: "institution" },
  });
  assert.equal(stuFakeVerify2.status, 403);

  // Non-admin cannot access admin endpoints
  const stuAdminBlocked = await req("/admin/dashboard", { token: stu1Token });
  assert.equal(stuAdminBlocked.status, 403);
  const instAdminBlocked = await req("/admin/dashboard", { token: instAFreshToken });
  assert.equal(instAdminBlocked.status, 403);

  // TEST 3: Cross-institution isolation
  const crossGet = await req(`/students/${stu1Id}`, { token: instBToken });
  assert.equal(crossGet.status, 403);
  const crossProfile = await req(`/students/${stu1Id}/profile`, {
    method: "PATCH",
    token: instBToken,
    body: { course: "Unauthorized Course" },
  });
  assert.equal(crossProfile.status, 403);
  const crossRecord = await req(`/students/${stu1Id}/records`, {
    method: "POST",
    token: instBToken,
    body: { semester: "Semester 1", marks: 80, credits: 20, subjects: ["CS"] },
  });
  assert.equal(crossRecord.status, 403);
  const crossVerify = await req(`/admin/verification/${stu1Id}`, {
    method: "PATCH",
    token: instBToken,
    body: { status: "Verified" },
  });
  assert.equal(crossVerify.status, 403);
  const crossQr = await req("/verify/generate", {
    method: "POST",
    token: instBToken,
    body: { studentId: stu1Id },
  });
  assert.equal(crossQr.status, 403);

  // Cross-student isolation
  const stu2AccessStu1 = await req(`/students/${stu1Id}`, { token: stu2Token });
  assert.equal(stu2AccessStu1.status, 403);
  const stu2GenerateForStu1 = await req("/verify/generate", {
    method: "POST",
    token: stu2Token,
    body: { studentId: stu1Id },
  });
  assert.equal(stu2GenerateForStu1.status, 403);

  // TEST 4: College A approves Student 1 verification + adds synced AcademicRecord
  const instVerify = await req(`/admin/verification/${stu1Id}`, {
    method: "PATCH",
    token: instAFreshToken,
    body: { status: "Verified", track: "institution" },
  });
  assert.equal(instVerify.status, 200);
  assert.equal(instVerify.data.institutionVerification.status, "Verified");

  const addRecord = await req(`/students/${stu1Id}/records`, {
    method: "POST",
    token: instAFreshToken,
    body: {
      semester: "Semester 1",
      subjects: ["Data Structures", "Discrete Math"],
      marks: 88,
      credits: 22,
    },
  });
  assert.equal(addRecord.status, 201);

  // Enable student consent ON & generate Token 1
  const consentOn1 = await req(`/students/${stu1Id}/consent`, {
    method: "PATCH",
    token: stu1Token,
    body: { consentGiven: true },
  });
  assert.equal(consentOn1.status, 200);
  assert.equal(consentOn1.data.consentGiven, true);

  const genQr1 = await req("/verify/generate", {
    method: "POST",
    token: stu1Token,
    body: { studentId: stu1Id },
  });
  assert.equal(genQr1.status, 201);
  const token1 = genQr1.data.token;
  assert.match(token1, /^er-[A-Za-z0-9_-]{32}$/);

  // Public verify succeeds with Token 1 & strips private PII
  const pub1 = await req(`/verify/${token1}`);
  assert.equal(pub1.status, 200);
  assert.equal(pub1.data.valid, true);
  assert.equal(pub1.data.name, "Aditi Kulkarni");
  assert.equal(pub1.data.course, "B.Tech");
  assert.equal(pub1.data.semestersCompleted, 1);
  assert.equal(pub1.data.totalCredits, 22);
  assert.equal(pub1.data.officialApaarStatus, "Not Connected (Simulation Only)");
  assert.equal(pub1.data.officialAicteStatus, "Not Connected (Simulation Only)");
  assert.equal("email" in pub1.data, false);
  assert.equal("dob" in pub1.data, false);
  assert.equal("mobile" in pub1.data, false);
  assert.equal("documents" in pub1.data, false);
  assert.ok(String(pub1.data.apaarId).startsWith("XXXX-XXXX-"));
  assert.ok(
    String(pub1.headers.get("cache-control") || "").includes("no-store"),
    "Public /verify response must include Cache-Control: no-store"
  );

  // TEST 5: Old QR token MUST be revoked when QR is regenerated
  const genQr2 = await req("/verify/generate", {
    method: "POST",
    token: stu1Token,
    body: { studentId: stu1Id },
  });
  assert.equal(genQr2.status, 201);
  assert.equal(genQr2.data.revokedPreviousCount, 1);
  const token2 = genQr2.data.token;
  assert.notEqual(token2, token1);

  const verifyOldToken1 = await req(`/verify/${token1}`);
  assert.equal(verifyOldToken1.status, 410, "Revoked old QR token must return 410");

  const verifyToken2 = await req(`/verify/${token2}`);
  assert.equal(verifyToken2.status, 200);

  // TEST 6: Consent withdrawal immediately blocks public verification + logs scan history + no-store
  const consentOff = await req(`/students/${stu1Id}/consent`, {
    method: "PATCH",
    token: stu1Token,
    body: { consentGiven: false },
  });
  assert.equal(consentOff.status, 200);

  const blockedByConsent = await req(`/verify/${token2}`);
  assert.equal(blockedByConsent.status, 403);
  assert.ok(
    String(blockedByConsent.headers.get("cache-control") || "").includes("no-store"),
    "Consent-blocked 403 response must also set Cache-Control: no-store"
  );

  // Toggle Consent back ON -> existing unrevoked token2 works again
  const consentBackOn = await req(`/students/${stu1Id}/consent`, {
    method: "PATCH",
    token: stu1Token,
    body: { consentGiven: true },
  });
  assert.equal(consentBackOn.status, 200);
  const verifiedAgain = await req(`/verify/${token2}`);
  assert.equal(verifiedAgain.status, 200);

  // TEST 7: Tampered tokens rejected
  const tamperedSuffix = await req(`/verify/${token2}tampered`);
  assert.equal(tamperedSuffix.status, 404);
  const malformedToken = await req("/verify/invalid$token!");
  assert.equal(malformedToken.status, 404);

  // TEST 8: Correction Request workflow (Student requests course/branch change -> College approves -> syncs snapshot)
  const corrSubmit = await req(`/students/${stu1Id}/correction-requests`, {
    method: "POST",
    token: stu1Token,
    body: {
      requestedValues: {
        course: "B.Tech (Honors)",
        branch: "Artificial Intelligence & Data Science",
      },
      reason: "Approved interdisciplinary honors track by academic senate",
    },
  });
  assert.equal(corrSubmit.status, 201);
  const corrReqId = corrSubmit.data.id;

  // Cross-college officer cannot approve Student 1's correction request
  const crossApproveCorr = await req(
    `/students/${stu1Id}/correction-requests/${corrReqId}`,
    {
      method: "PATCH",
      token: instBToken,
      body: { decision: "Approved" },
    }
  );
  assert.equal(crossApproveCorr.status, 403);

  // Student cannot self-approve their own correction request
  const stuApproveCorr = await req(
    `/students/${stu1Id}/correction-requests/${corrReqId}`,
    {
      method: "PATCH",
      token: stu1Token,
      body: { decision: "Approved" },
    }
  );
  assert.equal(stuApproveCorr.status, 403);

  // Linked College A officer approves correction request
  const approveCorr = await req(
    `/students/${stu1Id}/correction-requests/${corrReqId}`,
    {
      method: "PATCH",
      token: instAFreshToken,
      body: { decision: "Approved", reviewNote: "Senate approval verified" },
    }
  );
  assert.equal(approveCorr.status, 200);
  assert.equal(approveCorr.data.request.status, "Approved");
  assert.equal(approveCorr.data.student.course, "B.Tech (Honors)");

  // Public QR immediately reflects institution-approved course update cleanly
  const pubAfterCorr = await req(`/verify/${token2}`);
  assert.equal(pubAfterCorr.status, 200);
  assert.equal(pubAfterCorr.data.course, "B.Tech (Honors)");
  assert.equal(pubAfterCorr.data.branch, "Artificial Intelligence & Data Science");

  // TEST 9: Name, DOB, and APAAR ID changes after verification MUST reset status & revoke active QR tokens
  // 9a: Name change
  const changeName = await req(`/students/${stu1Id}/profile`, {
    method: "PATCH",
    token: stu1Token,
    body: { name: "Aditi Kulkarni-Changed" },
  });
  assert.equal(changeName.status, 200);
  assert.equal(changeName.data.apaarVerification.status, "Pending");
  assert.equal(changeName.data.institutionVerification.status, "Pending");
  assert.equal(changeName.data.consentGiven, false);
  assert.equal(changeName.data.qrEligible, false);

  const verifyAfterNameChange = await req(`/verify/${token2}`);
  assert.equal(
    verifyAfterNameChange.status,
    410,
    "Active token MUST be revoked immediately after verified name change"
  );

  // Cannot turn consent ON before re-verification
  const blockedConsentBeforeReverify = await req(`/students/${stu1Id}/consent`, {
    method: "PATCH",
    token: stu1Token,
    body: { consentGiven: true },
  });
  assert.equal(blockedConsentBeforeReverify.status, 403);

  // Re-verify -> enable consent -> Token 3 -> DOB change resets verification + revokes Token 3
  assert.equal(
    (
      await req(`/admin/verification/${stu1Id}`, {
        method: "PATCH",
        token: instAFreshToken,
        body: { status: "Verified", track: "institution" },
      })
    ).status,
    200
  );
  assert.equal(
    (
      await req(`/students/${stu1Id}/consent`, {
        method: "PATCH",
        token: stu1Token,
        body: { consentGiven: true },
      })
    ).status,
    200
  );
  const token3 = (
    await req("/verify/generate", {
      method: "POST",
      token: stu1Token,
      body: { studentId: stu1Id },
    })
  ).data.token;
  assert.equal((await req(`/verify/${token3}`)).status, 200);

  const changeDob = await req(`/students/${stu1Id}/profile`, {
    method: "PATCH",
    token: stu1Token,
    body: { dob: "2004-01-20" },
  });
  assert.equal(changeDob.status, 200);
  assert.equal(changeDob.data.institutionVerification.status, "Pending");
  assert.equal(changeDob.data.consentGiven, false);
  assert.equal((await req(`/verify/${token3}`)).status, 410);

  // Re-verify -> enable consent -> Token 4 -> APAAR change resets verification + revokes Token 4
  assert.equal(
    (
      await req(`/admin/verification/${stu1Id}`, {
        method: "PATCH",
        token: instAFreshToken,
        body: { status: "Verified", track: "institution" },
      })
    ).status,
    200
  );
  assert.equal(
    (
      await req(`/students/${stu1Id}/consent`, {
        method: "PATCH",
        token: stu1Token,
        body: { consentGiven: true },
      })
    ).status,
    200
  );
  const token4 = (
    await req("/verify/generate", {
      method: "POST",
      token: stu1Token,
      body: { studentId: stu1Id },
    })
  ).data.token;
  assert.equal((await req(`/verify/${token4}`)).status, 200);

  const changeApaar = await req(`/students/${stu1Id}/profile`, {
    method: "PATCH",
    token: stu1Token,
    body: { apaarId: apaarChanged },
  });
  assert.equal(changeApaar.status, 200);
  assert.equal(changeApaar.data.apaarVerification.status, "Pending");
  assert.equal(changeApaar.data.institutionVerification.status, "Pending");
  assert.equal(changeApaar.data.consentGiven, false);
  assert.equal((await req(`/verify/${token4}`)).status, 410);

  // Re-verify Student 1 for final DB check + expired token test
  assert.equal(
    (
      await req(`/admin/verification/${stu1Id}`, {
        method: "PATCH",
        token: instAFreshToken,
        body: { status: "Verified", track: "institution" },
      })
    ).status,
    200
  );
  assert.equal(
    (
      await req(`/students/${stu1Id}/consent`, {
        method: "PATCH",
        token: stu1Token,
        body: { consentGiven: true },
      })
    ).status,
    200
  );
  const token5 = (
    await req("/verify/generate", {
      method: "POST",
      token: stu1Token,
      body: { studentId: stu1Id },
    })
  ).data.token;

  // TEST 10: Expired token check + Audit Trail + Anshi Verma existing migration check (Read & scoped expiry check via Mongoose)

  // Expire ONLY our synthetic test token5 and verify endpoint returns 410 + records Blocked (Expired Token)
  await VerificationToken.updateOne(
    { token: token5 },
    { $set: { expiresAt: new Date(Date.now() - 60_000).toISOString() } }
  );
  const verifyExpired = await req(`/verify/${token5}`);
  assert.equal(verifyExpired.status, 410, "Expired QR token must return 410");

  // Confirm seeded verified baseline (stu-1) & migration integrity inside isolated test DB
  const baselineStu = await Student.findOne({ id: "stu-1" }).lean();
  assert.ok(baselineStu, "Baseline seeded demo student stu-1 must exist");
  assert.equal(baselineStu.institutionVerification?.status, "Verified");
  assert.equal(
    hasValidIdentitySnapshot(baselineStu).valid,
    true,
    "Baseline verified student must carry valid verifiedSnapshot"
  );

  // Confirm all expected security AuditLogs were written for stu1Id
  const stu1Logs = await AuditLog.find({ studentId: stu1Id }).lean();
  const actions = new Set(stu1Logs.map((l) => l.action));
  for (const expectedAction of [
    "UNAUTHORIZED_MODIFICATION_BLOCKED",
    "CORRECTION_REQUEST_SUBMITTED",
    "CORRECTION_REQUEST_APPROVED",
    "IDENTITY_MODIFIED_RESET",
    "QR_GENERATED",
    "QR_REVOKED",
    "CONSENT_UPDATED",
    "VERIFY_SUCCESS",
    "VERIFY_BLOCKED",
  ]) {
    assert.ok(
      actions.has(expectedAction),
      `Expected AuditLog action ${expectedAction} to be recorded`
    );
  }

  // Confirm startup migration is idempotent (0 changes on repeat)
  const secondMigrationRun = await auditAndMigrateIdentityIntegrity();
  assert.equal(secondMigrationRun.reverificationRequired, 0);
  assert.equal(secondMigrationRun.tokensRevoked, 0);

  // Confirm VerificationHistory contains accurate scan outcomes
  const finalStu1Res = await req(`/students/${stu1Id}`, { token: stu1Token });
  const historyOutcomes = new Set(
    (finalStu1Res.data.verificationHistory || []).map((h) => h.outcome)
  );
  assert.ok(historyOutcomes.has("Verified"));
  assert.ok(historyOutcomes.has("Blocked (Consent Off)"));
  assert.ok(historyOutcomes.has("Blocked (Revoked Token)"));
  assert.ok(historyOutcomes.has("Blocked (Expired Token)"));

  console.log("SECURITY_AND_DATA_INTEGRITY_REGRESSION_PASS", {
    runTag,
    testedDb: mongoose.connection.name,
    testedStudentId: stu1Id,
    baselineSnapshotValid: true,
    auditActionsVerified: Array.from(actions).sort(),
    historyOutcomesVerified: Array.from(historyOutcomes).sort(),
  });
  } finally {
    // Cleanup synthetic fixtures created by this test run
    await Promise.all([
      Student.deleteMany({ email: { $in: [`aditi1.${runTag}@eduraksh.test`, `aditi2.${runTag}@eduraksh.test`] } }).catch(() => {}),
      User.deleteMany({ email: { $in: [`sec.collegeA.${runTag}@eduraksh.test`, `sec.collegeB.${runTag}@eduraksh.test`, `aditi1.${runTag}@eduraksh.test`, `aditi2.${runTag}@eduraksh.test`] } }).catch(() => {}),
      Institution.deleteMany({ name: { $in: [`Apex Sec College A ${runTag.slice(-4)}`, `Apex Sec College B ${runTag.slice(-4)}`] } }).catch(() => {}),
      OtpChallenge.deleteMany({ email: { $regex: runTag } }).catch(() => {}),
      AuthSession.deleteMany({ createdAt: { $gte: new Date(Number(runTag) - 5000) } }).catch(() => {}),
      VerificationToken.deleteMany({ studentId: { $regex: /^stu-/ }, createdAt: { $gte: new Date(Number(runTag) - 5000) } }).catch(() => {}),
      VerificationHistory.deleteMany({ createdAt: { $gte: new Date(Number(runTag) - 5000) } }).catch(() => {}),
      ProfileCorrectionRequest.deleteMany({ createdAt: { $gte: new Date(Number(runTag) - 5000) } }).catch(() => {}),
      IntelligenceAlert.deleteMany({ createdAt: { $gte: new Date(Number(runTag) - 5000) } }).catch(() => {}),
      IntelligenceScan.deleteMany({ createdAt: { $gte: new Date(Number(runTag) - 5000) } }).catch(() => {}),
      RiskAssessment.deleteMany({ createdAt: { $gte: new Date(Number(runTag) - 5000) } }).catch(() => {}),
      AuditLog.deleteMany({ createdAt: { $gte: new Date(Number(runTag) - 5000) } }).catch(() => {}),
    ]);
    setMailTransportOverride(null);
    await new Promise((resolve) => testServer.close(resolve));
    await mongoose.disconnect().catch(() => {});
  }
}

main().catch(async (err) => {
  console.error("SECURITY_REGRESSION_FAIL:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
