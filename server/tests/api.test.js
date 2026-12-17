import assert from "node:assert/strict";
import fs from "node:fs";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import express from "express";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { connectTestDatabase, isPlaceholderMongoUri } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import {
  requireInstituteScope,
  requireRole,
  signAuthToken,
} from "../src/middleware/auth.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import {
  clearRateLimitStores,
  createRateLimiter,
} from "../src/middleware/rateLimit.js";
import { handleDocumentUpload } from "../src/middleware/upload.js";
import { setMailTransportOverride } from "../src/integrations/emailProvider.js";
import {
  auditAndMigrateIdentityIntegrity,
  resetDatabase,
} from "../src/services/seedService.js";
import {
  calculateSgpa,
  deriveResult,
  formatBytesLabel,
  isValidApaar,
  maskApaarId,
} from "../src/utils/apaar.js";

describe("Eduraksh Backend Core Utilities, Security, Rate Limiter & Multer Upload", () => {
  let uploadServer;
  let uploadUrl;
  const createdFiles = [];

  before(async () => {
    const testApp = express();
    testApp.use(express.json());
    const burstLimiter = createRateLimiter({
      keyPrefix: "unit-test-burst",
      windowMs: 60_000,
      max: 2,
      message: "Unit rate limit exceeded",
    });
    testApp.get("/test-limit", burstLimiter, (_req, res) =>
      res.json({ ok: true })
    );
    testApp.post("/test-upload", handleDocumentUpload, (req, res) => {
      if (req.file?.path) createdFiles.push(req.file.path);
      res.status(201).json({
        fileName: req.file?.originalname || req.body?.fileName,
        mimeType: req.file?.mimetype || req.body?.mimeType,
        size: req.file?.size || 0,
        stored: Boolean(req.file),
      });
    });
    testApp.use(errorHandler);

    await new Promise((resolve) => {
      uploadServer = testApp.listen(0, "127.0.0.1", () => {
        const { port } = uploadServer.address();
        uploadUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => uploadServer.close(resolve));
    for (const filePath of createdFiles) {
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch {
        // Ignore cleanup errors
      }
    }
  });

  it("validates and masks 12-digit APAAR IDs and computes SGPA/Result", () => {
    assert.equal(isValidApaar("901234567890"), true);
    assert.equal(isValidApaar("12345"), false);
    assert.equal(isValidApaar("90123456789A"), false);
    assert.equal(maskApaarId("901234567890"), "XXXX-XXXX-7890");
    assert.equal(maskApaarId("XXXX-XXXX-7890"), "XXXX-XXXX-7890");
    assert.equal(maskApaarId("bad"), "XXXX-XXXX-XXXX");
    assert.equal(calculateSgpa(89), "8.90");
    assert.equal(deriveResult(40), "Pass");
    assert.equal(deriveResult(39), "Fail");
    assert.equal(formatBytesLabel(2048), "2 KB");
  });

  it("hashes passwords with bcryptjs and enforces role/scope middleware", async () => {
    const hash = await bcrypt.hash("demo123", 10);
    assert.ok(hash.startsWith("$2"));
    assert.equal(await bcrypt.compare("demo123", hash), true);
    assert.equal(await bcrypt.compare("wrong", hash), false);

    const token = signAuthToken({
      id: "usr-1",
      role: "institute",
      instituteId: "inst-1",
      studentId: null,
    });
    assert.ok(token.split(".").length === 3);

    let calledErr = null;
    requireRole("admin")({ user: { role: "aicte" } }, {}, (err) => {
      calledErr = err || null;
    });
    assert.equal(calledErr, null);

    requireRole("admin")({ user: { role: "student" } }, {}, (err) => {
      calledErr = err;
    });
    assert.equal(calledErr?.status, 403);

    let scopeErr = null;
    requireInstituteScope()(
      {
        user: { role: "institute", instituteId: "inst-1" },
        params: { instituteId: "inst-2" },
      },
      {},
      (err) => {
        scopeErr = err;
      }
    );
    assert.equal(scopeErr?.status, 403);
  });

  it("enforces sliding-window rate limiting with 429 status", async () => {
    const r1 = await fetch(`${uploadUrl}/test-limit`);
    const r2 = await fetch(`${uploadUrl}/test-limit`);
    const r3 = await fetch(`${uploadUrl}/test-limit`);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
    const body = await r3.json();
    assert.match(body.message, /rate limit/i);
  });

  it("handles Multer PDF/PNG uploads and rejects unsupported file types", async () => {
    const form = new FormData();
    form.append(
      "file",
      new Blob(["%PDF-1.4 demo"], { type: "application/pdf" }),
      "transcript.pdf"
    );
    const okRes = await fetch(`${uploadUrl}/test-upload`, {
      method: "POST",
      body: form,
    });
    const okData = await okRes.json();
    assert.equal(okRes.status, 201);
    assert.equal(okData.stored, true);
    assert.equal(okData.fileName, "transcript.pdf");

    const badForm = new FormData();
    badForm.append(
      "file",
      new Blob(["plain text"], { type: "text/plain" }),
      "notes.txt"
    );
    const badRes = await fetch(`${uploadUrl}/test-upload`, {
      method: "POST",
      body: badForm,
    });
    const badData = await badRes.json();
    assert.equal(badRes.status, 400);
    assert.match(badData.message, /PDF, JPG, or PNG/i);

    const jsonRes = await fetch(`${uploadUrl}/test-upload`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName: "id.png", mimeType: "image/png" }),
    });
    const jsonData = await jsonRes.json();
    assert.equal(jsonRes.status, 201);
    assert.equal(jsonData.stored, false);
    assert.equal(jsonData.fileName, "id.png");
  });

  it("boots Express app with /health, 401 guard, and 404 handler", async () => {
    const app = createApp({ clientOrigins: ["*"] });
    const srv = await new Promise((resolve) => {
      const s = app.listen(0, "127.0.0.1", () => resolve(s));
    });
    try {
      const { port } = srv.address();
      const base = `http://127.0.0.1:${port}`;

      const healthRes = await fetch(`${base}/health`);
      const healthData = await healthRes.json();
      assert.equal(healthData.service, "eduraksh-api");

      const unauthRes = await fetch(`${base}/admin/dashboard`);
      assert.equal(unauthRes.status, 401);

      const missingRes = await fetch(`${base}/does-not-exist`);
      assert.equal(missingRes.status, 404);
    } finally {
      await new Promise((resolve) => srv.close(resolve));
    }
  });
});

const hasLiveAtlasUri = !isPlaceholderMongoUri(env.mongodbUri);

describe(
  "Live MongoDB Atlas Comprehensive End-to-End Functional Verification",
  { skip: !hasLiveAtlasUri },
  () => {
    let server;
    let baseUrl;

    async function apiReq(route, { method = "GET", token, body } = {}) {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const res = await fetch(`${baseUrl}${route}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      return {
        status: res.status,
        data: text ? JSON.parse(text) : null,
      };
    }

    async function uploadMultipart(route, token, fields, fileName, mimeType, bytes = "%PDF-1.4 sample") {
      const form = new FormData();
      for (const [k, v] of Object.entries(fields)) {
        form.append(k, v);
      }
      form.append("file", new Blob([bytes], { type: mimeType }), fileName);
      const res = await fetch(`${baseUrl}${route}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const text = await res.text();
      return {
        status: res.status,
        data: text ? JSON.parse(text) : null,
      };
    }

    const sentTestEmails = [];
    let activeRegisterHelper;

    before(async () => {
      clearRateLimitStores();
      setMailTransportOverride({
        async sendMail(msg) {
          sentTestEmails.push(msg);
          return { messageId: `api-test-${Date.now()}` };
        },
      });
      await connectTestDatabase();
      await resetDatabase();
      await auditAndMigrateIdentityIntegrity();
      const app = createApp({ clientOrigins: ["*"] });
      await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
          baseUrl = `http://127.0.0.1:${server.address().port}`;
          resolve();
        });
      });

      activeRegisterHelper = async (payload) => {
        const otpReq = await apiReq("/auth/otp/request", {
          method: "POST",
          body: { purpose: "register", ...payload },
        });
        assert.equal(otpReq.status, 200, "OTP request must succeed");
        const lastMail = sentTestEmails.at(-1);
        const m = String(lastMail?.text || "").match(/\b(\d{6})\b/);
        assert.ok(m, "OTP email must contain 6-digit code");
        return apiReq("/auth/otp/verify", {
          method: "POST",
          body: {
            purpose: "register",
            email: payload.email,
            challengeId: otpReq.data.challengeId,
            otp: m[1],
          },
        });
      };
    });

    after(async () => {
      setMailTransportOverride(null);
      if (server) await new Promise((resolve) => server.close(resolve));
      await mongoose.disconnect().catch(() => {});
    });

    it("verifies login, registration, cross-institution isolation, RBAC, records, docs, APAAR, QR & MongoDB persistence", async () => {
      // 1. Health check
      const health = await apiReq("/health");
      assert.equal(health.status, 200);
      assert.equal(health.data.database, "connected");

      // 2. Logins & error handling
      const badLogin = await apiReq("/auth/login", {
        method: "POST",
        body: { email: "aarav.sharma@eduraksh.edu.in", password: "wrong" },
      });
      assert.equal(badLogin.status, 401);
      assert.equal(badLogin.data.message, "Invalid email or password");

      const stuLogin = await apiReq("/auth/login", {
        method: "POST",
        body: { email: "aarav.sharma@eduraksh.edu.in", password: "demo123" },
      });
      assert.equal(stuLogin.status, 200);
      assert.equal(stuLogin.data.user.studentId, "stu-1");
      assert.equal(stuLogin.data.user.passwordHash, undefined);

      const instLogin = await apiReq("/auth/login", {
        method: "POST",
        body: { email: "institute@eduraksh.edu.in", password: "demo123" },
      });
      assert.equal(instLogin.status, 200);

      const adminLogin = await apiReq("/auth/login", {
        method: "POST",
        body: { email: "admin@eduraksh.edu.in", password: "demo123" },
      });
      assert.equal(adminLogin.status, 200);

      const meRes = await apiReq("/auth/me", { token: stuLogin.data.token });
      assert.equal(meRes.status, 200);
      assert.equal(meRes.data.user.id, stuLogin.data.user.id);

      // Student & Institute access to own student dossier (masked for college/admin, raw for owning student)
      const stuSelfDossier = await apiReq("/students/stu-1", {
        token: stuLogin.data.token,
      });
      assert.equal(stuSelfDossier.status, 200);
      assert.equal(stuSelfDossier.data.apaarId, "901234567890");

      const instStuDossier = await apiReq("/students/stu-1", {
        token: instLogin.data.token,
      });
      assert.equal(instStuDossier.status, 200);
      assert.equal(instStuDossier.data.apaarId, "XXXX-XXXX-7890");

      // 3. New Student Registration -> direct /auth/register requires OTP (400), mandatory Email OTP creates User & Student in isolated DB
      const unverifiedReg = await apiReq("/auth/register", {
        method: "POST",
        body: {
          name: "Diya Nair",
          email: "diya.nair@eduraksh.edu.in",
          password: "Password123!",
          role: "student",
        },
      });
      assert.equal(unverifiedReg.status, 400);

      const regStudent = await activeRegisterHelper({
        name: "Diya Nair",
        email: "diya.nair@eduraksh.edu.in",
        password: "Password123!",
        role: "student",
      });
      assert.equal(regStudent.status, 201);
      assert.equal(regStudent.data.user.role, "student");
      assert.ok(regStudent.data.user.studentId);

      // Self-registered student updates profile & submits simulated APAAR ID
      const updProfile = await apiReq(
        `/students/${regStudent.data.user.studentId}/profile`,
        {
          method: "PATCH",
          token: regStudent.data.token,
          body: { mobile: "+91 9811100222", city: "Kochi" },
        }
      );
      assert.equal(updProfile.status, 200);
      assert.equal(updProfile.data.mobile, "+91 9811100222");

      const dupApaarAttempt = await apiReq(
        `/students/${regStudent.data.user.studentId}/apaar-verify`,
        {
          method: "POST",
          token: regStudent.data.token,
          body: { apaarId: "901234567890" }, // belongs to stu-1
        }
      );
      assert.equal(dupApaarAttempt.status, 409);

      const submitApaar = await apiReq(
        `/students/${regStudent.data.user.studentId}/apaar-verify`,
        {
          method: "POST",
          token: regStudent.data.token,
          body: { apaarId: "445566778899" },
        }
      );
      assert.equal(submitApaar.status, 200);
      assert.equal(submitApaar.data.status, "Pending");

      // Students are security-blocked (403) from self-modifying verification status
      const simStatus = await apiReq(
        `/students/${regStudent.data.user.studentId}/apaar-verify`,
        {
          method: "PATCH",
          token: regStudent.data.token,
          body: {
            status: "Action Required",
            correctionNote: "Demo check: confirm date of birth",
          },
        }
      );
      assert.equal(simStatus.status, 403);

      // 4. New College Registration via mandatory Email OTP -> MUST create isolated pending institution (NOT inst-1)
      const regCollege = await activeRegisterHelper({
        name: "Dr. Sunita Deshpande",
        email: "dean@kaveritech.edu.in",
        password: "Password123!",
        role: "institute",
        institutionName: "Kaveri Technical Institute",
      });
      assert.equal(regCollege.status, 201);
      const newCollegeInstId = regCollege.data.user.instituteId;
      assert.ok(newCollegeInstId);
      assert.notEqual(newCollegeInstId, "inst-1");

      // Isolated college sees its OWN pending dashboard with 0 students
      const ownDash = await apiReq("/institute/dashboard", {
        token: regCollege.data.token,
      });
      assert.equal(ownDash.status, 200);
      assert.equal(ownDash.data.institute.id, newCollegeInstId);
      assert.equal(ownDash.data.institute.status, "pending");
      assert.equal(ownDash.data.students.length, 0);

      // Cannot spoof ?instituteId=inst-1
      const spoofDash = await apiReq("/institute/dashboard?instituteId=inst-1", {
        token: regCollege.data.token,
      });
      assert.equal(spoofDash.status, 403);

      // Pending college cannot enroll students until Admin approves
      const blockedAddStu = await apiReq("/students", {
        method: "POST",
        token: regCollege.data.token,
        body: {
          name: "Blocked Student",
          apaarId: "776655443322",
          course: "B.Tech",
          branch: "ECE",
        },
      });
      assert.equal(blockedAddStu.status, 403);

      // Admin approves the newly registered college
      const approveNewCol = await apiReq(
        `/admin/institutions/${newCollegeInstId}`,
        {
          method: "PATCH",
          token: adminLogin.data.token,
          body: { status: "approved", note: "Verified by Admin in test" },
        }
      );
      assert.equal(approveNewCol.status, 200);
      assert.equal(approveNewCol.data.status, "approved");

      // Now approved new college CAN enroll its own student & remains isolated from inst-1
      const allowedAddStu = await apiReq("/students", {
        method: "POST",
        token: regCollege.data.token,
        body: {
          name: "Rohan Joshi",
          apaarId: "776655443322",
          dob: "2005-03-11",
          course: "B.Tech",
          branch: "ECE",
          admissionYear: 2025,
        },
      });
      assert.equal(allowedAddStu.status, 201);
      assert.equal(allowedAddStu.data.instituteId, newCollegeInstId);

      // 5. Cross-institution isolation & RBAC enforcement
      assert.equal(
        (await apiReq("/students/stu-5", { token: instLogin.data.token })).status,
        403
      );
      assert.equal(
        (await apiReq("/students/stu-1", { token: regCollege.data.token })).status,
        403
      );
      assert.equal(
        (
          await apiReq("/students/stu-5/records", {
            method: "POST",
            token: instLogin.data.token,
            body: { semester: "Semester 3", marks: 80, credits: 20 },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await apiReq("/institutes/inst-2/verification-requests", {
            method: "POST",
            token: instLogin.data.token,
            body: { studentId: "stu-5", requesterName: "Bad Actor" },
          })
        ).status,
        403
      );
      assert.equal(
        (
          await apiReq("/admin/dashboard", { token: stuLogin.data.token })
        ).status,
        403
      );
      assert.equal(
        (
          await apiReq("/admin/dashboard", { token: instLogin.data.token })
        ).status,
        403
      );

      // Student cannot view another student
      assert.equal(
        (await apiReq("/students/stu-2", { token: stuLogin.data.token })).status,
        403
      );

      // 6. Demo Reset Endpoint Security (Admin only!)
      assert.equal(
        (await apiReq("/demo/reset", { method: "POST" })).status,
        401
      );
      assert.equal(
        (
          await apiReq("/demo/reset", {
            method: "POST",
            token: stuLogin.data.token,
          })
        ).status,
        403
      );
      assert.equal(
        (
          await apiReq("/demo/reset", {
            method: "POST",
            token: instLogin.data.token,
          })
        ).status,
        403
      );

      // 7. Masked APAAR IDs on dashboard responses + Academic Record Creation & Updates
      const instDash = await apiReq("/institute/dashboard", {
        token: instLogin.data.token,
      });
      assert.equal(instDash.status, 200);
      assert.ok(instDash.data.students.length >= 4);
      for (const s of instDash.data.students) {
        if (s.apaarId) assert.match(s.apaarId, /^XXXX-XXXX-\d{4}$/);
      }

      const adminDash = await apiReq("/admin/dashboard", {
        token: adminLogin.data.token,
      });
      assert.equal(adminDash.status, 200);
      for (const u of adminDash.data.users) {
        assert.equal(u.passwordHash, undefined);
      }
      for (const s of adminDash.data.students) {
        if (s.apaarId) assert.match(s.apaarId, /^XXXX-XXXX-\d{4}$/);
      }

      const createdStu = await apiReq("/students", {
        method: "POST",
        token: instLogin.data.token,
        body: {
          name: "Atlas Test Student",
          apaarId: "998877665544",
          dob: "2004-06-15",
          course: "B.Tech",
          branch: "Computer Science & Engineering",
          admissionYear: 2025,
        },
      });
      assert.equal(createdStu.status, 201);

      const addedRec = await apiReq(`/students/${createdStu.data.id}/records`, {
        method: "POST",
        token: instLogin.data.token,
        body: { semester: "Semester 1", marks: 88, credits: 22 },
      });
      assert.equal(addedRec.status, 201);
      assert.equal(addedRec.data.sgpa, "8.80");

      const updatedRec = await apiReq(
        `/students/${createdStu.data.id}/records/${addedRec.data.id}`,
        {
          method: "PATCH",
          token: instLogin.data.token,
          body: {
            semester: "Semester 1 (Revised)",
            marks: 93,
            credits: 24,
            correctionReason: "Updated practical marks after re-evaluation",
          },
        }
      );
      assert.equal(updatedRec.status, 200);
      assert.equal(updatedRec.data.sgpa, "9.30");
      assert.equal(updatedRec.data.credits, 24);
      assert.equal(updatedRec.data.result, "Pass");

      // Bulk CSV student import (1 valid, 1 duplicate/invalid skipped)
      const bulkRes = await apiReq("/students/bulk", {
        method: "POST",
        token: instLogin.data.token,
        body: {
          students: [
            {
              name: "CSV Valid Student",
              apaarId: "334455667788",
              course: "MCA",
              branch: "Data Science",
              admissionYear: 2025,
            },
            {
              name: "CSV Bad Student",
              apaarId: "1234",
              course: "MCA",
            },
          ],
        },
      });
      assert.equal(bulkRes.status, 201);
      assert.equal(bulkRes.data.added.length, 1);
      assert.equal(bulkRes.data.skipped.length, 1);

      // 8. Document Upload (Multer & JSON), Approval, Rejection, Lock, Replace, Delete
      const mulDoc = await uploadMultipart(
        "/students/stu-1/documents",
        stuLogin.data.token,
        { title: "Sem 4 Provisional", type: "Semester Transcript" },
        "sem4-provisional.pdf",
        "application/pdf"
      );
      assert.equal(mulDoc.status, 201);
      assert.equal(mulDoc.data.status, "Pending Review");

      // Stream file back
      const fileRes = await fetch(
        `${baseUrl}/students/stu-1/documents/${mulDoc.data.id}/file`,
        { headers: { Authorization: `Bearer ${stuLogin.data.token}` } }
      );
      assert.equal(fileRes.status, 200);
      const fileBody = await fileRes.text();
      assert.match(fileBody, /%PDF-1\.4 sample/);

      // Reject document via reviewer endpoint
      const rejectedDoc = await apiReq(
        `/admin/documents/stu-1/${mulDoc.data.id}`,
        {
          method: "PATCH",
          token: instLogin.data.token,
          body: { status: "Rejected", note: "Watermark missing" },
        }
      );
      assert.equal(rejectedDoc.status, 200);
      assert.equal(rejectedDoc.data.status, "Rejected");
      assert.equal(rejectedDoc.data.lockedByCollege, false);

      // Replace rejected document with JSON metadata upload
      const replacedDoc = await apiReq(
        `/students/stu-1/documents/${mulDoc.data.id}`,
        {
          method: "PUT",
          token: stuLogin.data.token,
          body: {
            fileName: "sem4-signed.png",
            mimeType: "image/png",
            sizeLabel: "180 KB",
            dataUrl: "data:image/png;base64,iVBORw0KGgo=",
          },
        }
      );
      assert.equal(replacedDoc.status, 200);
      assert.equal(replacedDoc.data.status, "Pending Review");

      // Approve document -> locks by college -> student delete & replace blocked with 403
      const approvedDoc = await apiReq(
        `/admin/documents/stu-1/${mulDoc.data.id}`,
        {
          method: "PATCH",
          token: instLogin.data.token,
          body: { status: "Verified" },
        }
      );
      assert.equal(approvedDoc.status, 200);
      assert.equal(approvedDoc.data.lockedByCollege, true);

      assert.equal(
        (
          await apiReq(`/students/stu-1/documents/${mulDoc.data.id}`, {
            method: "DELETE",
            token: stuLogin.data.token,
          })
        ).status,
        403
      );
      assert.equal(
        (
          await apiReq(`/students/stu-1/documents/${mulDoc.data.id}`, {
            method: "PUT",
            token: stuLogin.data.token,
            body: {
              fileName: "hack.pdf",
              mimeType: "application/pdf",
            },
          })
        ).status,
        403
      );

      // Upload & delete unlocked document cleanly
      const jsonDoc = await apiReq("/students/stu-1/documents", {
        method: "POST",
        token: stuLogin.data.token,
        body: {
          title: "Temp Certificate",
          type: "Course Certificate",
          fileName: "cert.pdf",
          mimeType: "application/pdf",
          sizeLabel: "90 KB",
        },
      });
      assert.equal(jsonDoc.status, 201);
      const delRes = await apiReq(
        `/students/stu-1/documents/${jsonDoc.data.id}`,
        {
          method: "DELETE",
          token: stuLogin.data.token,
        }
      );
      assert.equal(delRes.status, 200);

      // 9. Verification Requests, Notifications, 2FA & Department/College Management
      const createdVr = await apiReq("/institutes/inst-1/verification-requests", {
        method: "POST",
        token: instLogin.data.token,
        body: {
          studentId: "stu-1",
          requesterName: "Bharat Robotics Labs",
          organizationType: "Employer",
          purpose: "Internship Background Check",
        },
      });
      assert.equal(createdVr.status, 201);

      const decidedVr = await apiReq(
        `/students/stu-1/requests/${createdVr.data.id}`,
        {
          method: "PATCH",
          token: stuLogin.data.token,
          body: { decision: "Approved" },
        }
      );
      assert.equal(decidedVr.status, 200);
      assert.equal(decidedVr.data.status, "Approved");

      const tfaRes = await apiReq("/students/stu-1/2fa", {
        method: "PATCH",
        token: stuLogin.data.token,
        body: { enabled: true },
      });
      assert.equal(tfaRes.status, 200);
      assert.equal(tfaRes.data.twoFactorEnabled, true);

      // Mark single notification read before read-all
      const firstNotId = stuSelfDossier.data.notifications?.[0]?.id;
      if (firstNotId) {
        const readOneRes = await apiReq(
          `/students/stu-1/notifications/${firstNotId}`,
          { method: "PATCH", token: stuLogin.data.token }
        );
        assert.equal(readOneRes.status, 200);
      }

      const readAllRes = await apiReq("/students/stu-1/notifications/read-all", {
        method: "PATCH",
        token: stuLogin.data.token,
      });
      assert.equal(readAllRes.status, 200);
      assert.ok(readAllRes.data.every((n) => n.read === true));

      const updColProfile = await apiReq("/institutes/inst-1/profile", {
        method: "PATCH",
        token: instLogin.data.token,
        body: { city: "New Delhi", nodalPhone: "+91 11-2659-1001" },
      });
      assert.equal(updColProfile.status, 200);

      const sentColNotice = await apiReq("/institutes/inst-1/notices", {
        method: "POST",
        token: instLogin.data.token,
        body: {
          title: "Semester Review Notice",
          message: "Upload transcripts before Friday (Demo).",
        },
      });
      assert.equal(sentColNotice.status, 201);

      const addedDept = await apiReq("/institutes/inst-1/departments", {
        method: "POST",
        token: instLogin.data.token,
        body: {
          name: "Cloud Engineering",
          code: "CLD",
          hod: "Dr. Atlas Tester",
          facultyCount: 9,
          programs: "B.Tech",
        },
      });
      assert.equal(addedDept.status, 201);

      // 10. QR Generation, Public Verification, Expiration, Consent Revocation & Demo Labeling
      const genQr = await apiReq("/verify/generate", {
        method: "POST",
        token: stuLogin.data.token,
        body: { studentId: "stu-1" },
      });
      assert.equal(genQr.status, 201);
      assert.match(genQr.data.token, /^er-[A-Za-z0-9_-]{24,64}$/);

      const qrOk = await apiReq(`/verify/${genQr.data.token}`);
      assert.equal(qrOk.status, 200);
      assert.equal(qrOk.data.valid, true);
      assert.equal(qrOk.data.verificationMode, "DEMO_SIMULATED");
      assert.equal(qrOk.data.apaarId, "XXXX-XXXX-7890");
      assert.equal(qrOk.data.dob, undefined);
      assert.match(qrOk.data.consentNote, /Demo \/ Simulated/i);
      assert.notEqual(qrOk.data.instituteCode, "AICTE-VERIFIED");

      // Revoke consent -> QR fails with 403
      await apiReq("/students/stu-1/consent", {
        method: "PATCH",
        token: stuLogin.data.token,
        body: { consentGiven: false },
      });
      const qrBlocked = await apiReq(`/verify/${genQr.data.token}`);
      assert.equal(qrBlocked.status, 403);

      // Restore consent
      await apiReq("/students/stu-1/consent", {
        method: "PATCH",
        token: stuLogin.data.token,
        body: { consentGiven: true },
      });
      assert.equal((await apiReq(`/verify/${genQr.data.token}`)).status, 200);

      // Expired QR token -> returns 410
      await mongoose.connection.db.collection("verificationtokens").updateOne(
        { token: genQr.data.token },
        { $set: { expiresAt: "2020-01-01T00:00:00.000Z" } }
      );
      const qrExpired = await apiReq(`/verify/${genQr.data.token}`);
      assert.equal(qrExpired.status, 410);

      // Missing QR token -> returns 404
      assert.equal((await apiReq("/verify/no-such-token")).status, 404);

      // 11. Admin Actions (Institution Onboard, Verification Review, Duplicate Flag, Status, Access Log, Notice, Export, Role Assign, Suspend User)
      const adminNewInst = await apiReq("/admin/institutions", {
        method: "POST",
        token: adminLogin.data.token,
        body: {
          name: "Atlas Tech University",
          code: "ATU-DEMO",
          city: "Pune",
          state: "Maharashtra",
          university: "SPPU",
          nodalName: "Prof. K. Kulkarni",
          nodalEmail: "nodal@atu-demo.edu.in",
          status: "approved",
        },
      });
      assert.equal(adminNewInst.status, 201);

      // Unlinked student cannot be marked Verified (400); linked student with valid APAAR succeeds (200)
      const unlinkedReviewBlocked = await apiReq(
        `/admin/verification/${regStudent.data.user.studentId}`,
        {
          method: "PATCH",
          token: adminLogin.data.token,
          body: { status: "Verified", note: "Should fail without institution link" },
        }
      );
      assert.equal(unlinkedReviewBlocked.status, 400);

      const adminReviewStu = await apiReq(
        `/admin/verification/${allowedAddStu.data.id}`,
        {
          method: "PATCH",
          token: adminLogin.data.token,
          body: { status: "Verified", note: "Approved linked student in admin E2E test" },
        }
      );
      assert.equal(adminReviewStu.status, 200);
      assert.equal(adminReviewStu.data.status, "Verified");

      const accessLogRes = await apiReq("/admin/students/stu-1/access-log", {
        method: "POST",
        token: adminLogin.data.token,
      });
      assert.equal(accessLogRes.status, 200);

      const recStatusRes = await apiReq("/admin/students/stu-1/status", {
        method: "PATCH",
        token: adminLogin.data.token,
        body: { status: "Restricted", note: "Verification audit hold" },
      });
      assert.equal(recStatusRes.status, 200);
      assert.equal(recStatusRes.data.recordStatus, "Restricted");

      const annRes = await apiReq("/admin/announcements", {
        method: "POST",
        token: adminLogin.data.token,
        body: {
          title: "Prototype Audit Window",
          category: "Compliance",
          targetInstituteId: "all",
          message: "Annual demo compliance check notice.",
        },
      });
      assert.equal(annRes.status, 201);

      const expLogRes = await apiReq("/admin/exports/log", {
        method: "POST",
        token: adminLogin.data.token,
        body: { format: "CSV", reportTitle: "APAAR Governance Summary" },
      });
      assert.equal(expLogRes.status, 200);

      const dupFlag = await apiReq("/admin/students/stu-1/duplicate", {
        method: "PATCH",
        token: adminLogin.data.token,
        body: { flagged: true },
      });
      assert.equal(dupFlag.status, 200);
      assert.equal(dupFlag.data.duplicateFlag, true);

      const assignRole = await apiReq("/admin/roles/assign", {
        method: "POST",
        token: adminLogin.data.token,
        body: {
          name: "Dr. Meera Iyer",
          email: "meera.iyer@eduraksh.edu.in",
          role: "institute",
          instituteId: "inst-1",
          password: "temp1234",
        },
      });
      assert.equal(assignRole.status, 201);
      assert.equal(assignRole.data.passwordHash, undefined);

      // Suspend assigned user -> login blocked with 403
      const suspendRes = await apiReq(
        `/admin/users/${assignRole.data.id}/toggle`,
        {
          method: "PATCH",
          token: adminLogin.data.token,
        }
      );
      assert.equal(suspendRes.status, 200);
      assert.equal(suspendRes.data.status, "Suspended");

      const suspendedLogin = await apiReq("/auth/login", {
        method: "POST",
        body: { email: "meera.iyer@eduraksh.edu.in", password: "temp1234" },
      });
      assert.equal(suspendedLogin.status, 403);

      // Password change (requires strong password >= 8 chars matching OTP account)
      const pwChange = await apiReq("/auth/change-password", {
        method: "POST",
        token: regStudent.data.token,
        body: { currentPassword: "Password123!", newPassword: "NewPassword99!" },
      });
      assert.equal(pwChange.status, 200);
      const reLogin = await apiReq("/auth/login", {
        method: "POST",
        body: { email: "diya.nair@eduraksh.edu.in", password: "NewPassword99!" },
      });
      assert.equal(reLogin.status, 200);

      // 12. Direct MongoDB Atlas persistence check before reset
      const dbUpdatedRecord = await mongoose.connection.db
        .collection("academicrecords")
        .findOne({ id: addedRec.data.id });
      const dbNewInst = await mongoose.connection.db
        .collection("institutions")
        .findOne({ id: newCollegeInstId });
      const dbAuditReview = await mongoose.connection.db
        .collection("auditlogs")
        .findOne({ action: "VERIFICATION_REVIEWED" });
      const dbAuditRecUpdate = await mongoose.connection.db
        .collection("auditlogs")
        .findOne({ action: "RECORD_UPDATED" });

      assert.equal(dbUpdatedRecord?.sgpa, "9.30");
      assert.equal(dbNewInst?.status, "approved");
      assert.ok(dbAuditReview);
      assert.ok(dbAuditRecUpdate);

      // 13. Admin /demo/reset restores clean Atlas seed state & logs DEMO_DATABASE_RESET
      const resetRes = await apiReq("/demo/reset", {
        method: "POST",
        token: adminLogin.data.token,
      });
      assert.equal(resetRes.status, 200);

      const stuCount = await mongoose.connection.db
        .collection("students")
        .countDocuments();
      const institutionsCount = await mongoose.connection.db
        .collection("institutions")
        .countDocuments();
      const recCount = await mongoose.connection.db
        .collection("academicrecords")
        .countDocuments();
      const resetLog = await mongoose.connection.db
        .collection("auditlogs")
        .findOne({ action: "DEMO_DATABASE_RESET" });

      assert.equal(stuCount, 7);
      assert.equal(institutionsCount, 5);
      assert.ok(recCount >= 11);
      assert.ok(resetLog);

      // Remove test upload artifact created during Multer E2E test
      for (const file of fs.readdirSync(env.uploadDir)) {
        if (file !== ".gitkeep") {
          fs.unlinkSync(`${env.uploadDir}/${file}`);
        }
      }
    });
  }
);
