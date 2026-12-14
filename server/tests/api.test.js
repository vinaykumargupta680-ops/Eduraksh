import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import express from "express";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { connectDatabase, isPlaceholderMongoUri } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import {
  requireInstituteScope,
  requireRole,
  signAuthToken,
} from "../src/middleware/auth.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { handleDocumentUpload } from "../src/middleware/upload.js";
import { resetDatabase } from "../src/services/seedService.js";
import {
  calculateSgpa,
  deriveResult,
  formatBytesLabel,
  isValidApaar,
  maskApaarId,
} from "../src/utils/apaar.js";

describe("Eduraksh Backend Core Utilities, Security & Multer Upload", () => {
  let uploadServer;
  let uploadUrl;
  const createdFiles = [];

  before(async () => {
    const testApp = express();
    testApp.use(express.json());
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

    // Role check allows aicte when admin is permitted
    let calledErr = null;
    requireRole("admin")(
      { user: { role: "aicte" } },
      {},
      (err) => {
        calledErr = err || null;
      }
    );
    assert.equal(calledErr, null);

    // Role check blocks student from admin
    requireRole("admin")(
      { user: { role: "student" } },
      {},
      (err) => {
        calledErr = err;
      }
    );
    assert.equal(calledErr?.status, 403);

    // Institute scope blocks cross-institute access
    let scopeErr = null;
    requireInstituteScope()(
      { user: { role: "institute", instituteId: "inst-1" }, params: { instituteId: "inst-2" } },
      {},
      (err) => {
        scopeErr = err;
      }
    );
    assert.equal(scopeErr?.status, 403);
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

    // Also verifies JSON fallback passes through handleDocumentUpload cleanly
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
  "Live MongoDB Atlas End-to-End Integration",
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

    before(async () => {
      await connectDatabase(env.mongodbUri);
      await resetDatabase();
      const app = createApp({ clientOrigins: ["*"] });
      await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
          baseUrl = `http://127.0.0.1:${server.address().port}`;
          resolve();
        });
      });
    });

    after(async () => {
      if (server) await new Promise((resolve) => server.close(resolve));
      await mongoose.disconnect().catch(() => {});
    });

    it("authenticates demo accounts, enforces RBAC, and verifies QR consent flow against MongoDB Atlas", async () => {
      const health = await apiReq("/health");
      assert.equal(health.status, 200);
      assert.equal(health.data.database, "connected");

      const stuLogin = await apiReq("/auth/login", {
        method: "POST",
        body: { email: "aarav.sharma@eduraksh.edu.in", password: "demo123" },
      });
      assert.equal(stuLogin.status, 200);
      assert.equal(stuLogin.data.user.studentId, "stu-1");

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

      const instDash = await apiReq("/institute/dashboard", {
        token: instLogin.data.token,
      });
      assert.equal(instDash.status, 200);
      assert.ok(instDash.data.students.length >= 5);

      const adminDash = await apiReq("/admin/dashboard", {
        token: adminLogin.data.token,
      });
      assert.equal(adminDash.status, 200);
      assert.equal(adminDash.data.institutes.length, 5);

      // Cross-institute access blocked
      const cross = await apiReq("/students/stu-5", {
        token: instLogin.data.token,
      });
      assert.equal(cross.status, 403);

      // Persist new student + academic record + department + document in MongoDB Atlas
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

      // Verify persisted directly in MongoDB Atlas collections via Mongoose
      const dbStudent = await mongoose.connection.db
        .collection("students")
        .findOne({ id: createdStu.data.id });
      const dbRecord = await mongoose.connection.db
        .collection("academicrecords")
        .findOne({ id: addedRec.data.id });
      const dbDept = await mongoose.connection.db
        .collection("departments")
        .findOne({ id: addedDept.data.id });
      assert.equal(dbStudent?.apaarId, "998877665544");
      assert.equal(dbRecord?.sgpa, "8.80");
      assert.equal(dbDept?.code, "CLD");

      // Public QR verify returns masked APAAR ID
      const qrOk = await apiReq("/verify/demo-valid-token?recordHistory=false");
      assert.equal(qrOk.status, 200);
      assert.equal(qrOk.data.apaarId, "XXXX-XXXX-7890");
      assert.equal(qrOk.data.dob, undefined);

      // Consent toggle OFF blocks QR verify
      await apiReq("/students/stu-1/consent", {
        method: "PATCH",
        token: stuLogin.data.token,
        body: { consentGiven: false },
      });
      const qrBlocked = await apiReq(
        "/verify/demo-valid-token?recordHistory=false"
      );
      assert.equal(qrBlocked.status, 403);

      // Admin institution onboarding + status update
      const newInst = await apiReq("/admin/institutions", {
        method: "POST",
        token: adminLogin.data.token,
        body: {
          name: "Atlas Demo University",
          code: "ADU-IN",
          city: "Jaipur",
          state: "Rajasthan",
          university: "RTU",
          nodalName: "Dr. N. Sharma",
          nodalEmail: "nodal@adu.edu.in",
        },
      });
      assert.equal(newInst.status, 201);

      const approvedInst = await apiReq(
        `/admin/institutions/${newInst.data.id}`,
        {
          method: "PATCH",
          token: adminLogin.data.token,
          body: { status: "approved" },
        }
      );
      assert.equal(approvedInst.status, 200);
      assert.equal(approvedInst.data.status, "approved");

      // Reset demo data restores clean Atlas state
      const resetRes = await apiReq("/demo/reset", {
        method: "POST",
        token: adminLogin.data.token,
      });
      assert.equal(resetRes.status, 200);

      // Verify clean seeded counts in MongoDB after reset
      const stuCount = await mongoose.connection.db
        .collection("students")
        .countDocuments();
      const instCount = await mongoose.connection.db
        .collection("institutes")
        .countDocuments();
      const recCount = await mongoose.connection.db
        .collection("academicrecords")
        .countDocuments();
      // Mongoose pluralizes Institution -> "institutions"
      const institutionsCount = await mongoose.connection.db
        .collection("institutions")
        .countDocuments();
      assert.equal(stuCount, 7);
      assert.equal(institutionsCount, 5);
      assert.ok(recCount >= 11);
      assert.equal(instCount, 0);
    });
  }
);
