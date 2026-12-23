import assert from "node:assert/strict";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { connectTestDatabase } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import { clearRateLimitStores } from "../src/middleware/rateLimit.js";
import { setMailTransportOverride } from "../src/integrations/emailProvider.js";
import {
  backfillStudentApaarHashes,
  reconcileStudentApaarIndexes,
} from "../src/migrations/reconcileApaarIndexes.js";
import { setGoogleTestOverrides } from "../src/services/googleAuthService.js";
import { AuditLog } from "../src/models/AuditLog.js";
import { DuplicateAttempt } from "../src/models/DuplicateAttempt.js";
import { Institution } from "../src/models/Institution.js";
import { IntelligenceAlert } from "../src/models/IntelligenceAlert.js";
import { Student } from "../src/models/Student.js";
import { User } from "../src/models/User.js";
import { VerificationHistory } from "../src/models/VerificationHistory.js";
import {
  computeKeyedApaarHmac,
  verifyApaarHashMatch,
} from "../src/services/integrityService.js";
import { resetDatabase } from "../src/services/seedService.js";
import bcrypt from "bcryptjs";

function createCookieJar() {
  return {};
}

async function req(baseUrl, path, { method = "GET", token = "", body = null, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== null ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  return { status: res.status, headers: res.headers, data, rawText: text };
}

async function main() {
  const conn = await connectTestDatabase("eduraksh_test");
  assert.equal(conn.db.databaseName, "eduraksh_test");

  clearRateLimitStores();
  setMailTransportOverride({
    verify: async () => true,
    sendMail: async () => ({ messageId: "mvp-test-msg" }),
  });

  await resetDatabase();

  // Ensure APAAR partial unique indexes (`apaarId_1` and `apaarHash_1`) work cleanly on eduraksh_test
  const idRec1 = await reconcileStudentApaarIndexes(conn.db, { apply: true });
  assert.ok(idRec1.compliant);
  const idRb = await reconcileStudentApaarIndexes(conn.db, { apply: true, rollback: true });
  assert.equal(idRb.action, "rolled_back_student_apaar_indexes");
  const idRec2 = await reconcileStudentApaarIndexes(conn.db, { apply: true });
  assert.equal(idRec2.compliant, true);

  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Login Admin & Student Demo Accounts
    const adminLogin = await req(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: "admin@eduraksh.edu.in", password: "demo123" },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    const instLogin = await req(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: "institute@eduraksh.edu.in", password: "demo123" },
    });
    assert.equal(instLogin.status, 200);
    const instToken = instLogin.data.token;

    // 1. Security Headers + CORS Wildcard Rejection + Login CSRF Origin Check
    const healthRes = await req(baseUrl, "/health");
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get("x-powered-by"), null);
    assert.equal(healthRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(healthRes.headers.get("x-frame-options"), "SAMEORIGIN");
    assert.equal(healthRes.headers.get("referrer-policy"), "no-referrer");

    const evilCors = await req(baseUrl, "/health", {
      headers: { Origin: "https://evil-attacker.example" },
    });
    assert.equal(evilCors.headers.get("access-control-allow-origin"), null);

    const loginCsrfRes = await req(baseUrl, "/auth/login", {
      method: "POST",
      headers: { Origin: "https://evil-attacker.example" },
      body: { email: "admin@eduraksh.edu.in", password: "demo123" },
    });
    assert.equal(loginCsrfRes.status, 403);

    // 2. AICTE Role Blocked on Strict Admin Routes (/demo/reset, /admin/roles/assign) & Weak Password Rejected
    const aictePassHash = await bcrypt.hash("StrongAicte#123", 10);
    await User.create({
      id: "usr-mvp-aicte",
      name: "AICTE Reviewer",
      email: "aicte.mvp@eduraksh.test",
      passwordHash: aictePassHash,
      role: "aicte",
      emailVerified: true,
      isDemo: false,
      status: "Active",
    });
    const aicteLogin = await req(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: "aicte.mvp@eduraksh.test", password: "StrongAicte#123" },
    });
    assert.equal(aicteLogin.status, 200);
    const aicteToken = aicteLogin.data.token;

    const aicteReset = await req(baseUrl, "/demo/reset", {
      method: "POST",
      token: aicteToken,
    });
    assert.equal(aicteReset.status, 403);

    const aicteAssign = await req(baseUrl, "/admin/roles/assign", {
      method: "POST",
      token: aicteToken,
      body: { name: "Blocked", email: "blk@eduraksh.test", role: "admin", password: "StrongPassword1" },
    });
    assert.equal(aicteAssign.status, 403);

    const weakAssign = await req(baseUrl, "/admin/roles/assign", {
      method: "POST",
      token: adminToken,
      body: { name: "Weak", email: "weak@eduraksh.test", role: "institute", instituteId: "inst-1", password: "123" },
    });
    assert.equal(weakAssign.status, 400);

    // 3. PII & googleSub Removal on Admin Dashboard + QR Token Masking & No ?recordHistory=false Bypass
    await User.updateOne({ id: "usr-stu-1" }, { $set: { googleSub: "sub-secret-12345" } });
    const stuDashSetup = await req(baseUrl, "/students/stu-1", { token: adminToken });
    assert.equal(stuDashSetup.status, 200);

    const qrGen = await req(baseUrl, "/verify/generate", {
      method: "POST",
      token: adminToken,
      body: { studentId: "stu-1" },
    });
    assert.equal(qrGen.status, 201);
    const generatedToken = qrGen.data.token;

    // Attempt ?recordHistory=false bypass — MUST still audit and log masked token
    const verifyBypassAttempt = await req(baseUrl, `/verify/${generatedToken}?recordHistory=false`);
    assert.equal(verifyBypassAttempt.status, 200);

    const vhRows = await VerificationHistory.find({ studentId: "stu-1" }).sort({ createdAt: -1 }).lean();
    assert.ok(vhRows.length >= 1);
    assert.ok(!vhRows[0].token.includes(generatedToken), "Full QR token must never persist in VerificationHistory");

    const auditLogs = await AuditLog.find({ studentId: "stu-1", action: { $in: ["QR_GENERATED", "VERIFY_SUCCESS"] } }).lean();
    assert.ok(auditLogs.length >= 2);
    for (const log of auditLogs) {
      assert.equal(log.details.includes(generatedToken), false, "Full QR token leaked in AuditLog");
    }

    // Admin Dashboard strips googleSub, dob, mobile, dataUrl
    const spoofPngDoc = await req(baseUrl, "/students/stu-1/documents", {
      method: "POST",
      token: adminToken,
      body: {
        title: "Legit PNG",
        type: "Marksheet",
        fileName: "marksheet.png",
        mimeType: "image/png",
        dataUrl: `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]).toString("base64")}`,
      },
    });
    assert.equal(spoofPngDoc.status, 201);

    const adminDash = await req(baseUrl, "/admin/dashboard", { token: adminToken });
    assert.equal(adminDash.status, 200);
    for (const u of adminDash.data.users) {
      assert.equal(u.googleSub, undefined);
      assert.equal(u.passwordHash, undefined);
      assert.equal(u.emailRecoveryRequest, undefined);
    }
    for (const s of adminDash.data.students) {
      assert.equal(s.dob, undefined);
      assert.equal(s.mobile, undefined);
      assert.equal(s.security, undefined);
      for (const d of s.documents || []) {
        assert.equal(d.dataUrl, undefined);
      }
    }
    for (const d of adminDash.data.documents) {
      assert.equal(d.dataUrl, undefined);
    }

    // 4. Upload Spoofing Blocked + Safe Inline/Download Security Headers
    const htmlAsPdfJson = await req(baseUrl, "/students/stu-1/documents", {
      method: "POST",
      token: adminToken,
      body: {
        title: "Spoofed XSS PDF",
        type: "Transcript",
        fileName: 'evil";name="x.pdf',
        mimeType: "application/pdf",
        dataUrl: `data:application/pdf;base64,${Buffer.from("<script>alert(1)</script>").toString("base64")}`,
      },
    });
    assert.equal(htmlAsPdfJson.status, 400);

    const validPdfBytes = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n");
    const form = new FormData();
    form.append("title", "Clean Transcript");
    form.append("type", "Semester Transcript");
    form.append("file", new Blob([validPdfBytes], { type: "application/pdf" }), "clean.pdf");
    const pdfUp = await fetch(`${baseUrl}/students/stu-1/documents`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: form,
    });
    assert.equal(pdfUp.status, 201);
    const pdfJson = await pdfUp.json();

    const dlRes = await req(baseUrl, `/students/stu-1/documents/${pdfJson.id}/file`, { token: adminToken });
    assert.equal(dlRes.status, 200);
    assert.equal(dlRes.headers.get("x-content-type-options"), "nosniff");
    assert.match(dlRes.headers.get("content-security-policy") || "", /sandbox/i);
    assert.match(dlRes.headers.get("content-disposition") || "", /^attachment;/i);

    const htmlForm = new FormData();
    htmlForm.append("title", "HTML Spoof");
    htmlForm.append("file", new Blob([Buffer.from("<html><script>alert(1)</script></html>")], { type: "application/pdf" }), "bad.pdf");
    const badPdfMultipart = await fetch(`${baseUrl}/students/stu-1/documents`, {
      method: "POST",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: htmlForm,
    });
    assert.equal(badPdfMultipart.status, 400);

    // 5. Concurrent Dual-Student APAAR Race + DuplicateAttempt Capture + Dual-Key Hash Rotation Check
    const s1 = await Student.create({
      id: "stu-mvp-race-1",
      instituteId: "inst-1",
      institutionLinkStatus: "linked",
      isDemo: false,
      name: "Race Candidate One",
      dob: "2003-04-12",
      email: "race1@eduraksh.test",
      apaarId: "",
      apaarHash: "",
      sortOrder: Date.now(),
    });
    const s2 = await Student.create({
      id: "stu-mvp-race-2",
      instituteId: "inst-1",
      institutionLinkStatus: "linked",
      isDemo: false,
      name: "Race Candidate Two",
      dob: "2004-08-22",
      email: "race2@eduraksh.test",
      apaarId: "",
      apaarHash: "",
      sortOrder: Date.now() - 1,
    });
    const raceApaar = "888877776666";
    const [r1, r2] = await Promise.all([
      req(baseUrl, `/students/${s1.id}/apaar-verify`, {
        method: "POST",
        token: adminToken,
        body: { apaarId: raceApaar },
      }),
      req(baseUrl, `/students/${s2.id}/apaar-verify`, {
        method: "POST",
        token: adminToken,
        body: { apaarId: raceApaar },
      }),
    ]);
    assert.deepEqual([r1.status, r2.status].sort(), [200, 409], `Expected [200, 409], got [${r1.status}, ${r2.status}]`);

    const dupAttempts = await DuplicateAttempt.find({ sourceRoute: { $regex: /apaar-verify/ } }).lean();
    assert.ok(dupAttempts.length >= 1, "Concurrent duplicate race MUST record DuplicateAttempt");
    const dupAlerts = await IntelligenceAlert.find({ category: "Duplicate Identity", riskCategory: "Critical" }).lean();
    assert.ok(dupAlerts.length >= 1, "Concurrent duplicate race MUST generate Critical IntelligenceAlert");

    // 6. Dual-Key APAAR Hash Ring Compatibility (Existing Verified Snapshots Remain Valid Across Future Rotation)
    const oldKey = "old-apaar-hmac-key-at-least-32-chars!!";
    const newKey = "new-apaar-hmac-key-at-least-32-chars!!";
    const legacyDigest = computeKeyedApaarHmac("901234567890", oldKey);
    assert.equal(verifyApaarHashMatch(legacyDigest, "901234567890", [newKey, oldKey]), true);
    assert.equal(verifyApaarHashMatch(legacyDigest, "901234567890", [newKey]), false);

    // 7. Historical QR Token Redaction on Read (AuditLog, VerificationHistory, Student.recentActivity)
    const historicalRaw = "er-LEGACYTESTTOKEN1234567890ABCDEF";
    await AuditLog.create({
      id: "log-mvp-hist-raw",
      timestamp: new Date().toISOString(),
      actorName: "Legacy Actor",
      actorRole: "Admin",
      action: "VERIFY_SUCCESS",
      target: "Demo Aarav",
      details: `Historical raw token ${historicalRaw}`,
      instituteId: "inst-1",
      studentId: "stu-1",
      isDemo: true,
    });
    await VerificationHistory.create({
      id: "vh-mvp-hist-raw",
      studentId: "stu-1",
      token: historicalRaw,
      verifiedAt: new Date().toISOString(),
      verifierLabel: "Legacy Public Scan",
      outcome: "Verified",
    });
    await Student.updateOne(
      { id: "stu-1" },
      { $push: { recentActivity: { title: "Verified", detail: `Via ${historicalRaw}`, type: "verify" } } }
    );
    const adminDashHist = await req(baseUrl, "/admin/dashboard", { token: adminToken });
    const stuDetailHist = await req(baseUrl, "/students/stu-1", { token: adminToken });
    assert.equal(JSON.stringify(adminDashHist.data.auditLogs).includes(historicalRaw), false);
    assert.equal(JSON.stringify(stuDetailHist.data.verificationHistory).includes(historicalRaw), false);
    assert.equal(JSON.stringify(stuDetailHist.data.recentActivity).includes(historicalRaw), false);

    // 8. Concurrent Atomic OTP Cooldown Race ([200, 429])
    const raceEmail = `otp-race-${Date.now()}@eduraksh.test`;
    await User.create({
      id: "usr-otp-race",
      name: "Race OTP Student",
      email: raceEmail,
      role: "student",
      status: "Active",
      emailVerified: true,
      isDemo: false,
    });
    const [otpA, otpB] = await Promise.all([
      req(baseUrl, "/auth/otp/request", {
        method: "POST",
        body: { purpose: "login", email: raceEmail },
      }),
      req(baseUrl, "/auth/otp/request", {
        method: "POST",
        body: { purpose: "login", email: raceEmail },
      }),
    ]);
    assert.deepEqual([otpA.status, otpB.status].sort(), [200, 429], `Expected [200, 429], got [${otpA.status}, ${otpB.status}]`);

    // 9. OAuth ID Token Replay Protection (Single-use jti consumption)
    const runJti = `jti-single-use-${Date.now()}`;
    setGoogleTestOverrides({
      tokenVerifier: async () => ({
        iss: "https://accounts.google.com",
        aud: env.google.clientId || "test-google-aud",
        sub: "google-sub-replay-1",
        email: "replay.test@gmail.com",
        name: "Replay Guard Student",
        email_verified: true,
        nonce: "nonce-replay-1",
        jti: runJti,
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });
    const tok1 = await req(baseUrl, "/auth/google/verify-token", {
      method: "POST",
      body: { idToken: "mock-id-tok-1", nonce: "nonce-replay-1" },
    });
    assert.equal(tok1.status, 200);
    const tok2Replay = await req(baseUrl, "/auth/google/verify-token", {
      method: "POST",
      body: { idToken: "mock-id-tok-1", nonce: "nonce-replay-1" },
    });
    assert.equal(tok2Replay.status, 401);
    setGoogleTestOverrides({});

    // 10. APAAR Backfill + Snapshot Preservation + Cross-Key Duplicate Rejection
    const winnerId = r1.status === 200 ? s1.id : s2.id;
    const loserId = r1.status === 200 ? s2.id : s1.id;
    await Student.updateOne(
      { id: winnerId },
      { $set: { apaarHash: "old-key-hash-mismatch", apaarHashKeyId: "v0" } }
    );
    // Cross-key duplicate APAAR must still be rejected by apaarId_1 even when stored apaarHash came from a different key
    const crossKeyDup = await req(baseUrl, `/students/${loserId}/apaar-verify`, {
      method: "POST",
      token: adminToken,
      body: { apaarId: raceApaar },
    });
    assert.equal(crossKeyDup.status, 409);

    const bfRes = await backfillStudentApaarHashes(conn.db, { apply: true });
    assert.equal(bfRes.applied, true);
    assert.ok(bfRes.updatedCount >= 1);
    const verCheck = await req(baseUrl, `/verify/${generatedToken}`);
    assert.equal(verCheck.status, 200, "Existing verified student QR must stay valid after apaarHash backfill");

    console.log("MVP_SECURITY_LIVE_ALL_PASSED");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    setMailTransportOverride(null);
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("MVP_SECURITY_LIVE_FAILED:", err);
  process.exit(1);
});
