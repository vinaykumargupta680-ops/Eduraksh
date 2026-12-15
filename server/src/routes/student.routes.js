import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import { env } from "../config/env.js";
import {
  requireAuth,
  requireRole,
  requireStudentAccess,
} from "../middleware/auth.js";
import { handleDocumentUpload } from "../middleware/upload.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { Document } from "../models/Document.js";
import { Institution } from "../models/Institution.js";
import { Notification } from "../models/Notification.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import { VerificationHistory } from "../models/VerificationHistory.js";
import { VerificationRequest } from "../models/VerificationRequest.js";
import { VerificationToken } from "../models/VerificationToken.js";
import {
  appendAuditLog,
  findStudentOrThrow,
  hydrateStudents,
  pushStudentActivity,
  stripMongoMeta,
} from "../services/studentService.js";
import {
  ALLOWED_DOC_MIME_TYPES,
  VALID_GRADES,
  calculateSgpa,
  createId,
  deriveGrade,
  deriveResult,
  formatBytesLabel,
  isValidApaar,
  maskApaarId,
  parseSubjectsInput,
} from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

function safeRemoveDiskFile(storagePath) {
  if (!storagePath) return;
  const resolved = path.resolve(storagePath);
  const uploadRoot = path.resolve(env.uploadDir);
  if (!resolved.startsWith(uploadRoot)) return;
  try {
    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch {
    // Ignore cleanup errors
  }
}

// Add single student
router.post(
  "/",
  requireAuth,
  requireRole("institute", "admin"),
  async (req, res, next) => {
    try {
      const payload = req.body || {};
      const name = String(payload.name || "").trim();
      const apaar = String(payload.apaarId || "").trim();
      const dob = String(payload.dob || "").trim();
      const course = String(payload.course || "").trim();
      const branch = String(payload.branch || "").trim();
      const admissionYear = Number(
        payload.admissionYear || new Date().getFullYear()
      );

      if (!name || !course || !branch) {
        throw new HttpError(400, "Student name, course, and branch are required");
      }

      if (!isValidApaar(apaar)) {
        throw new HttpError(400, "APAAR ID must be exactly 12 digits");
      }

      const targetInstituteId =
        req.user.role === "institute"
          ? req.user.instituteId || "inst-1"
          : payload.instituteId || "inst-1";

      const instDoc = await Institution.findOne({
        id: targetInstituteId,
      }).lean();
      if (!instDoc) {
        throw new HttpError(404, "Target institute not found");
      }
      const institute = stripMongoMeta(instDoc);

      if (institute.status !== "approved") {
        throw new HttpError(
          403,
          `Institute "${institute.name}" is ${institute.status}. Platform Admin approval is required before enrolling students.`
        );
      }

      const existing = await Student.findOne({ apaarId: apaar })
        .select("id")
        .lean();
      if (existing) {
        throw new HttpError(409, "Ye APAAR ID pehle se registered hai");
      }

      const studentId = createId("stu");
      const enrollmentNo = `${institute.code || "ER"}/${admissionYear}/${studentId.slice(-6).toUpperCase()}`;
      const email = `${name.toLowerCase().replace(/[^a-z0-9]+/g, ".")}.${studentId.slice(-4)}@eduraksh.edu.in`;

      const createdDoc = await Student.create({
        id: studentId,
        instituteId: targetInstituteId,
        name,
        apaarId: apaar,
        dob,
        gender: "",
        mobile: "",
        email,
        university: institute.university || "Affiliated University",
        enrollmentNo,
        course,
        branch,
        admissionYear,
        photoUrl: "",
        status: "Active",
        recordStatus: "Active",
        duplicateFlag: false,
        consentGiven: true,
        apaarVerification: {
          status: "Pending",
          submittedAt: new Date().toISOString(),
          reviewedAt: null,
          correctionNote: "",
          history: [],
        },
        sortOrder: Date.now(),
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "STUDENT_ADDED",
        target: `${name} (${maskApaarId(apaar)})`,
        details: `Enrolled in ${course} - ${branch}`,
        instituteId: institute.id,
        studentId,
      });

      const instMap = new Map([[institute.id, institute]]);
      const [hydrated] = await hydrateStudents([createdDoc.toObject()], instMap);

      res.status(201).json({
        ...hydrated,
        instituteName: institute.name,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Bulk CSV student import (must precede /:id)
router.post(
  "/bulk",
  requireAuth,
  requireRole("institute", "admin"),
  async (req, res, next) => {
    try {
      const rows = Array.isArray(req.body?.students) ? req.body.students : [];
      const targetInstituteId =
        req.user.role === "institute"
          ? req.user.instituteId || "inst-1"
          : req.body?.instituteId || "inst-1";

      const instDoc = await Institution.findOne({
        id: targetInstituteId,
      }).lean();
      if (!instDoc) {
        throw new HttpError(404, "Target institute not found");
      }
      const institute = stripMongoMeta(instDoc);

      if (institute.status !== "approved") {
        throw new HttpError(
          403,
          `Institute "${institute.name}" is ${institute.status}. Platform Admin approval is required for bulk upload.`
        );
      }

      const existingApaars = await Student.find({ apaarId: { $ne: "" } })
        .select("apaarId")
        .lean();
      const seenApaar = new Set(existingApaars.map((s) => s.apaarId));

      const toInsert = [];
      const skipped = [];
      const nowIso = new Date().toISOString();
      const baseSort = Date.now();

      rows.forEach((row, idx) => {
        const apaar = String(row.apaarId || "").trim();
        const name = String(row.name || "").trim();
        if (!name || !isValidApaar(apaar)) {
          skipped.push({ ...row, reason: "Invalid name or 12-digit APAAR ID" });
          return;
        }
        if (seenApaar.has(apaar)) {
          skipped.push({ ...row, reason: "Ye APAAR ID pehle se registered hai" });
          return;
        }
        seenApaar.add(apaar);

        const studentId = createId("stu");
        const admissionYear = Number(row.admissionYear) || 2024;
        const course = String(row.course || "B.Tech").trim();
        const branch = String(row.branch || "Computer Science").trim();
        const dob = String(row.dob || "2004-01-01").trim();
        const enrollmentNo = `${institute.code || "ER"}/${admissionYear}/${studentId.slice(-6).toUpperCase()}`;
        const email = `${name.toLowerCase().replace(/[^a-z0-9]+/g, ".")}.${studentId.slice(-4)}@eduraksh.edu.in`;

        toInsert.push({
          id: studentId,
          instituteId: targetInstituteId,
          name,
          apaarId: apaar,
          dob,
          gender: "",
          mobile: "",
          email,
          university: institute.university || "Affiliated University",
          enrollmentNo,
          course,
          branch,
          admissionYear,
          photoUrl: "",
          status: "Active",
          recordStatus: "Active",
          duplicateFlag: false,
          consentGiven: true,
          apaarVerification: {
            status: "Pending",
            submittedAt: nowIso,
            reviewedAt: null,
            correctionNote: "",
            history: [],
          },
          sortOrder: baseSort + (rows.length - idx),
        });
      });

      let added = [];
      if (toInsert.length > 0) {
        const insertedDocs = await Student.insertMany(toInsert);
        const instMap = new Map([[institute.id, institute]]);
        added = await hydrateStudents(
          insertedDocs.map((d) => d.toObject()),
          instMap
        );

        await appendAuditLog({
          actorName: req.user.name,
          actorRole: req.user.role === "admin" ? "Admin" : "Institute",
          action: "BULK_UPLOAD",
          target: `${added.length} students imported`,
          details: `CSV upload at ${institute.code || targetInstituteId} (${skipped.length} skipped)`,
          instituteId: targetInstituteId,
        });
      }

      res.status(201).json({ added, skipped });
    } catch (err) {
      next(err);
    }
  }
);

// Get student dossier
router.get("/:id", requireAuth, requireStudentAccess(), async (req, res, next) => {
  try {
    const { student, institute } = await findStudentOrThrow(req.params.id);

    const [tokens, historyRaw] = await Promise.all([
      VerificationToken.find({ studentId: student.id, revoked: false })
        .sort({ sortOrder: -1 })
        .lean(),
      VerificationHistory.find({ studentId: student.id })
        .sort({ sortOrder: -1 })
        .lean(),
    ]);

    const activeTokenDoc = tokens.find((t) => new Date(t.expiresAt) > new Date());
    const verificationHistory = historyRaw.map(stripMongoMeta);
    const exposedApaar =
      req.user.role === "student"
        ? student.apaarId
        : student.apaarId
          ? maskApaarId(student.apaarId)
          : "";

    res.json({
      ...student,
      apaarId: exposedApaar,
      instituteName: institute?.name || "Unknown Institute",
      instituteStatus: institute?.status || "approved",
      activeToken: activeTokenDoc?.token || null,
      verificationHistory,
    });
  } catch (err) {
    next(err);
  }
});

// Add academic semester record
router.post(
  "/:id/records",
  requireAuth,
  requireRole("institute", "admin"),
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const { student, institute } = await findStudentOrThrow(req.params.id);
      if (req.user.role === "institute" && institute?.status !== "approved") {
        throw new HttpError(
          403,
          "Platform Admin approval is required before adding academic records."
        );
      }
      const semester = String(req.body?.semester || "").trim();
      const marksNum = Number(req.body?.marks);
      const creditsNum = Number(req.body?.credits);
      const subjects = parseSubjectsInput(req.body?.subjects);

      if (!semester || semester.length > 80) {
        throw new HttpError(400, "Semester is required (max 80 characters)");
      }
      if (Number.isNaN(marksNum) || marksNum < 0 || marksNum > 100) {
        throw new HttpError(400, "Marks must be between 0 and 100");
      }
      if (Number.isNaN(creditsNum) || creditsNum <= 0 || creditsNum > 40) {
        throw new HttpError(400, "Credits must be between 1 and 40");
      }

      let sgpa = calculateSgpa(marksNum);
      if (req.body?.sgpa !== undefined && req.body?.sgpa !== "") {
        const sgpaNum = Number(req.body.sgpa);
        if (Number.isNaN(sgpaNum) || sgpaNum < 0 || sgpaNum > 10) {
          throw new HttpError(400, "SGPA must be between 0 and 10");
        }
        sgpa = sgpaNum.toFixed(2);
      }

      const rawGrade = req.body?.grade
        ? String(req.body.grade).trim().toUpperCase()
        : deriveGrade(marksNum);
      if (!VALID_GRADES.includes(rawGrade)) {
        throw new HttpError(400, "Grade must be one of O, A+, A, B+, B, C, D, P, F");
      }

      const recordDoc = await AcademicRecord.create({
        id: createId("rec"),
        studentId: student.id,
        semester,
        subjects,
        marks: marksNum,
        grade: rawGrade,
        sgpa,
        credits: creditsNum,
        result: deriveResult(marksNum, rawGrade),
        addedAt: new Date().toISOString(),
        sortOrder: Date.now(),
      });

      const newRecord = stripMongoMeta(recordDoc.toObject());

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "RECORD_ADDED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: `Added ${newRecord.semester}: ${newRecord.marks}% (Grade ${newRecord.grade}, SGPA ${newRecord.sgpa}, ${newRecord.credits} credits)`,
        instituteId: student.instituteId,
        studentId: student.id,
      });

      res.status(201).json(newRecord);
    } catch (err) {
      next(err);
    }
  }
);

// Update academic semester record (requires Institute/Admin + correction reason)
router.patch(
  "/:id/records/:recordId",
  requireAuth,
  requireRole("institute", "admin"),
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const { student, institute } = await findStudentOrThrow(req.params.id);
      if (req.user.role === "institute" && institute?.status !== "approved") {
        throw new HttpError(
          403,
          "Platform Admin approval is required before updating academic records."
        );
      }

      const existing = await AcademicRecord.findOne({
        id: req.params.recordId,
        studentId: student.id,
      }).lean();

      if (!existing) {
        throw new HttpError(404, "Academic record not found");
      }

      const correctionReason = String(
        req.body?.correctionReason ?? req.body?.reason ?? ""
      ).trim();
      if (correctionReason.length < 5) {
        throw new HttpError(
          400,
          "A correction reason (min 5 characters) is required when modifying a published academic record."
        );
      }

      const semester =
        req.body?.semester !== undefined
          ? String(req.body.semester || "").trim()
          : existing.semester;
      const marksNum =
        req.body?.marks !== undefined ? Number(req.body.marks) : existing.marks;
      const creditsNum =
        req.body?.credits !== undefined
          ? Number(req.body.credits)
          : existing.credits;
      const subjects =
        req.body?.subjects !== undefined
          ? parseSubjectsInput(req.body.subjects)
          : existing.subjects || [];

      if (!semester || semester.length > 80) {
        throw new HttpError(400, "Semester is required (max 80 characters)");
      }
      if (Number.isNaN(marksNum) || marksNum < 0 || marksNum > 100) {
        throw new HttpError(400, "Marks must be between 0 and 100");
      }
      if (Number.isNaN(creditsNum) || creditsNum <= 0 || creditsNum > 40) {
        throw new HttpError(400, "Credits must be between 1 and 40");
      }

      let sgpa;
      if (req.body?.sgpa !== undefined && req.body?.sgpa !== "") {
        const sgpaNum = Number(req.body.sgpa);
        if (Number.isNaN(sgpaNum) || sgpaNum < 0 || sgpaNum > 10) {
          throw new HttpError(400, "SGPA must be between 0 and 10");
        }
        sgpa = sgpaNum.toFixed(2);
      } else {
        sgpa = calculateSgpa(marksNum);
      }

      const grade =
        req.body?.grade !== undefined && String(req.body.grade).trim()
          ? String(req.body.grade).trim().toUpperCase()
          : deriveGrade(marksNum);
      if (!VALID_GRADES.includes(grade)) {
        throw new HttpError(400, "Grade must be one of O, A+, A, B+, B, C, D, P, F");
      }

      const result = deriveResult(marksNum, grade);
      const now = new Date().toISOString();

      const updatedDoc = await AcademicRecord.findOneAndUpdate(
        { id: existing.id, studentId: student.id },
        {
          $set: {
            semester,
            subjects,
            marks: marksNum,
            grade,
            sgpa,
            credits: creditsNum,
            result,
            correctionReason,
            lastEditedAt: now,
            lastEditedBy: req.user.name,
            revisionCount: Number(existing.revisionCount || 0) + 1,
          },
        },
        { new: true }
      ).lean();

      const updatedRecord = stripMongoMeta(updatedDoc);

      const prevGrade = existing.grade || deriveGrade(existing.marks);
      const prevSubjects = (existing.subjects || []).join(", ") || "—";
      const nextSubjects = (updatedRecord.subjects || []).join(", ") || "—";
      const prevSummary = `${existing.semester} | ${existing.marks}% | Grade ${prevGrade} | SGPA ${existing.sgpa} | ${existing.credits} cr | ${existing.result} | Subjects: ${prevSubjects}`;
      const nextSummary = `${updatedRecord.semester} | ${updatedRecord.marks}% | Grade ${updatedRecord.grade} | SGPA ${updatedRecord.sgpa} | ${updatedRecord.credits} cr | ${updatedRecord.result} | Subjects: ${nextSubjects}`;

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "Academics",
        title: `Academic Record Updated: ${updatedRecord.semester}`,
        message: `Modified by ${req.user.name} (${institute?.name || "College"}): ${updatedRecord.marks}% (Grade ${updatedRecord.grade}, SGPA ${updatedRecord.sgpa}, ${updatedRecord.credits} credits, ${updatedRecord.result}). Reason: ${correctionReason}`,
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });

      await pushStudentActivity(student.id, {
        title: `Academic record corrected (${updatedRecord.semester})`,
        detail: `SGPA ${existing.sgpa} -> ${updatedRecord.sgpa} (${existing.result} -> ${updatedRecord.result}) · Reason: ${correctionReason}`,
        type: "academics",
      });

      // Keep student verification history synchronized with academic record revisions
      const verificationEntry = {
        id: createId("avh"),
        timestamp: now,
        status: student.apaarVerification?.status || "Not Submitted",
        note: `Academic record updated (${updatedRecord.semester}: SGPA ${existing.sgpa} -> ${updatedRecord.sgpa}, Result ${existing.result} -> ${updatedRecord.result}). Reason: ${correctionReason}`,
      };
      await Student.updateOne(
        { id: student.id },
        {
          $set: {
            "apaarVerification.history": [
              verificationEntry,
              ...(student.apaarVerification?.history || []),
            ],
          },
        }
      );

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "RECORD_UPDATED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: `Reason: ${correctionReason} | Previous: [${prevSummary}] -> Updated: [${nextSummary}]`,
        instituteId: student.instituteId,
        studentId: student.id,
      });

      res.json(updatedRecord);
    } catch (err) {
      next(err);
    }
  }
);

// Toggle global QR consent
router.patch(
  "/:id/consent",
  requireAuth,
  requireStudentAccess({ allowInstitute: false, allowAdmin: true }),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      const consentGiven = Boolean(req.body?.consentGiven);
      const nextStatus = consentGiven ? "Verified" : "Consent Off";
      const now = new Date().toISOString();

      await Student.updateOne(
        { id: student.id },
        {
          $set: { consentGiven, status: nextStatus },
          $push: {
            consentHistory: {
              $each: [
                {
                  id: createId("ch"),
                  timestamp: now,
                  target: "Public QR Verification Pass",
                  decision: consentGiven ? "Enabled" : "Revoked",
                  fieldsShared: consentGiven
                    ? "Name, Masked APAAR ID, Course, Institute, CGPA"
                    : "None (Blocked)",
                  note: `Student switched global QR sharing ${consentGiven ? "ON" : "OFF"}`,
                },
              ],
              $position: 0,
            },
          },
        }
      );

      await pushStudentActivity(student.id, {
        title: `QR sharing consent ${consentGiven ? "enabled" : "revoked"}`,
        detail: "Updated data-sharing permission for public QR verification",
        type: "consent",
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Student",
        action: "CONSENT_UPDATED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: `Student set verification sharing consent to ${consentGiven ? "ON" : "OFF"}`,
        instituteId: student.instituteId,
        studentId: student.id,
      });

      res.json({ consentGiven, status: nextStatus });
    } catch (err) {
      next(err);
    }
  }
);

// Update student profile
router.patch(
  "/:id/profile",
  requireAuth,
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      const patch = req.body || {};

      const nextApaar =
        patch.apaarId !== undefined
          ? String(patch.apaarId || "").trim()
          : student.apaarId;

      if (nextApaar && !isValidApaar(nextApaar)) {
        throw new HttpError(400, "APAAR ID must be exactly 12 digits");
      }

      if (nextApaar) {
        const dup = await Student.findOne({
          id: { $ne: student.id },
          apaarId: nextApaar,
        })
          .select("id")
          .lean();
        if (dup) {
          throw new HttpError(409, "Ye APAAR ID pehle se registered hai");
        }
      }

      const allowedKeys = [
        "name",
        "dob",
        "gender",
        "mobile",
        "email",
        "university",
        "course",
        "branch",
        "enrollmentNo",
        "photoUrl",
      ];
      const updates = { apaarId: nextApaar };
      for (const key of allowedKeys) {
        if (patch[key] !== undefined) {
          updates[key] =
            typeof patch[key] === "string" ? patch[key].trim() : patch[key];
        }
      }

      await Student.updateOne({ id: student.id }, { $set: updates });
      if (updates.name) {
        await User.updateOne(
          { studentId: student.id },
          { $set: { name: updates.name } }
        );
      }

      await pushStudentActivity(student.id, {
        title: "Profile details updated",
        detail: `Updated contact & academic identity profile (${updates.course || student.course})`,
        type: "profile",
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole:
          req.user.role === "admin"
            ? "Admin"
            : req.user.role === "institute"
              ? "Institute"
              : "Student",
        action: "PROFILE_UPDATED",
        target: updates.name || student.name,
        details: "Student updated profile information",
        instituteId: student.instituteId,
        studentId: student.id,
      });

      const { student: updated } = await findStudentOrThrow(student.id);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  }
);

// Submit 12-digit APAAR ID for simulated verification
router.post(
  "/:id/apaar-verify",
  requireAuth,
  requireStudentAccess({ allowInstitute: false, allowAdmin: true }),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      const cleaned = String(req.body?.apaarId || "").trim();

      if (!isValidApaar(cleaned)) {
        throw new HttpError(400, "APAAR ID must be exactly 12 numeric digits");
      }

      const dup = await Student.findOne({
        id: { $ne: student.id },
        apaarId: cleaned,
      })
        .select("id")
        .lean();
      if (dup) {
        throw new HttpError(409, "Ye APAAR ID pehle se registered hai");
      }

      const now = new Date().toISOString();
      const nextVerification = {
        status: "Pending",
        submittedAt: now,
        reviewedAt: null,
        correctionNote: "",
        history: [
          {
            id: createId("avh"),
            timestamp: now,
            status: "Pending",
            note: `Demo / Simulated verification request submitted for ${maskApaarId(cleaned)}`,
          },
          ...(student.apaarVerification?.history || []),
        ],
      };

      await Student.updateOne(
        { id: student.id },
        { $set: { apaarId: cleaned, apaarVerification: nextVerification } }
      );

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "APAAR",
        title: "APAAR verification request submitted (Demo / Simulated)",
        message: `Your 12-digit APAAR ID ${maskApaarId(cleaned)} is queued for institute review.`,
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });

      await pushStudentActivity(student.id, {
        title: "Submitted APAAR verification request",
        detail: "Status: Pending (Demo / Simulated)",
        type: "apaar",
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Student",
        action: "APAAR_VERIFY_SUBMITTED",
        target: `${student.name} (${maskApaarId(cleaned)})`,
        details: "Submitted simulated APAAR verification request",
      });

      res.json(nextVerification);
    } catch (err) {
      next(err);
    }
  }
);

// Simulate APAAR verification status
router.patch(
  "/:id/apaar-verify",
  requireAuth,
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      const status = String(req.body?.status || "").trim();
      const correctionNote = String(req.body?.correctionNote || "").trim();

      if (
        !["Pending", "Verified", "Action Required", "Rejected"].includes(status)
      ) {
        throw new HttpError(400, "Invalid verification status");
      }

      const now = new Date().toISOString();
      const computedNote =
        status === "Action Required" || status === "Rejected"
          ? correctionNote ||
            "Verify name spelling matches Class 12 certificate & re-submit."
          : "";

      const nextVerification = {
        ...student.apaarVerification,
        status,
        reviewedAt: now,
        correctionNote: computedNote,
        history: [
          {
            id: createId("avh"),
            timestamp: now,
            status,
            note:
              correctionNote ||
              `Demo / Simulated review status updated to ${status}`,
          },
          ...(student.apaarVerification?.history || []),
        ],
      };

      await Student.updateOne(
        { id: student.id },
        { $set: { apaarVerification: nextVerification } }
      );

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "APAAR",
        title: `APAAR status updated: ${status} (Demo)`,
        message:
          computedNote || `Simulated verification status changed to ${status}.`,
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });

      await pushStudentActivity(student.id, {
        title: `APAAR verification marked ${status}`,
        detail: "Demo / Simulated status update",
        type: "apaar",
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole:
          req.user.role === "admin"
            ? "Admin"
            : req.user.role === "institute"
              ? "Institute"
              : "Student",
        action: "APAAR_STATUS_SIMULATED",
        target: student.name,
        details: `Simulated APAAR status: ${status}`,
      });

      res.json(nextVerification);
    } catch (err) {
      next(err);
    }
  }
);

// Upload document (supports Multer multipart/form-data AND JSON dataUrl)
router.post(
  "/:id/documents",
  requireAuth,
  requireStudentAccess({ allowInstitute: false, allowAdmin: true }),
  handleDocumentUpload,
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      const body = req.body || {};
      const file = req.file;

      const fileName = String(
        file ? file.originalname : body.fileName || ""
      ).trim();
      const mimeType = String(
        file ? file.mimetype : body.mimeType || ""
      ).trim();
      const sizeLabel = String(
        file ? formatBytesLabel(file.size) : body.sizeLabel || "—"
      ).trim();
      const title = String(body.title || fileName).trim();
      const type = String(body.type || "Semester Transcript").trim();

      if (!title || !fileName || !mimeType) {
        safeRemoveDiskFile(file?.path);
        throw new HttpError(
          400,
          "Document title, fileName, and mimeType are required"
        );
      }

      if (!ALLOWED_DOC_MIME_TYPES.has(mimeType)) {
        safeRemoveDiskFile(file?.path);
        throw new HttpError(400, "Only PDF, JPG, or PNG files are allowed");
      }

      const now = new Date().toISOString();
      const docCreated = await Document.create({
        id: createId("doc"),
        studentId: student.id,
        title,
        type,
        fileName,
        mimeType,
        sizeLabel,
        uploadedAt: now,
        status: "Pending Review",
        note: "Uploaded by student; awaiting college review",
        lockedByCollege: false,
        previewText:
          body.previewText || `${type} — ${fileName} (Fictional Demo Upload)`,
        dataUrl: body.dataUrl || "",
        storagePath: file ? file.path : "",
        sortOrder: Date.now(),
      });

      const newDoc = stripMongoMeta(docCreated.toObject());

      await pushStudentActivity(student.id, {
        title: `Uploaded ${newDoc.type}`,
        detail: `${newDoc.fileName} (${newDoc.sizeLabel})`,
        type: "document",
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Student",
        action: "DOCUMENT_UPLOADED",
        target: newDoc.title,
        details: `${newDoc.fileName} (${newDoc.mimeType})`,
      });

      res.status(201).json(newDoc);
    } catch (err) {
      safeRemoveDiskFile(req.file?.path);
      next(err);
    }
  }
);

// Replace document (supports Multer multipart/form-data AND JSON dataUrl)
router.put(
  "/:id/documents/:docId",
  requireAuth,
  requireStudentAccess({ allowInstitute: false, allowAdmin: true }),
  handleDocumentUpload,
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      const existing = await Document.findOne({
        id: req.params.docId,
        studentId: student.id,
      }).lean();

      if (!existing) {
        safeRemoveDiskFile(req.file?.path);
        throw new HttpError(404, "Document not found");
      }

      if (existing.lockedByCollege || existing.status === "Verified") {
        safeRemoveDiskFile(req.file?.path);
        throw new HttpError(
          403,
          "Verified college-locked records cannot be replaced directly."
        );
      }

      const body = req.body || {};
      const file = req.file;

      const fileName = String(
        file ? file.originalname : body.fileName || ""
      ).trim();
      const mimeType = String(
        file ? file.mimetype : body.mimeType || ""
      ).trim();
      const sizeLabel = String(
        file
          ? formatBytesLabel(file.size)
          : body.sizeLabel || existing.sizeLabel
      ).trim();

      if (!fileName || !ALLOWED_DOC_MIME_TYPES.has(mimeType)) {
        safeRemoveDiskFile(file?.path);
        throw new HttpError(400, "Only PDF, JPG, or PNG files are allowed");
      }

      const oldStoragePath = existing.storagePath;
      const updatedDoc = await Document.findOneAndUpdate(
        { id: existing.id, studentId: student.id },
        {
          $set: {
            fileName,
            mimeType,
            sizeLabel,
            dataUrl: body.dataUrl || "",
            storagePath: file ? file.path : "",
            uploadedAt: new Date().toISOString(),
            status: "Pending Review",
            note: "Replacement uploaded; awaiting review",
          },
        },
        { new: true }
      ).lean();

      if (oldStoragePath && oldStoragePath !== file?.path) {
        safeRemoveDiskFile(oldStoragePath);
      }

      await pushStudentActivity(student.id, {
        title: `Replaced ${existing.title}`,
        detail: `New file: ${fileName}`,
        type: "document",
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Student",
        action: "DOCUMENT_REPLACED",
        target: existing.title,
        details: `Replaced with ${fileName}`,
      });

      res.json(stripMongoMeta(updatedDoc));
    } catch (err) {
      safeRemoveDiskFile(req.file?.path);
      next(err);
    }
  }
);

// Securely download/stream a Multer-uploaded document file
router.get(
  "/:id/documents/:docId/file",
  requireAuth,
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const doc = await Document.findOne({
        id: req.params.docId,
        studentId: req.params.id,
      }).lean();

      if (!doc) {
        throw new HttpError(404, "Document not found");
      }

      if (doc.storagePath) {
        const resolved = path.resolve(doc.storagePath);
        const uploadRoot = path.resolve(env.uploadDir);
        if (resolved.startsWith(uploadRoot) && fs.existsSync(resolved)) {
          res.setHeader("Content-Type", doc.mimeType);
          res.setHeader(
            "Content-Disposition",
            `inline; filename="${path.basename(doc.fileName)}"`
          );
          return res.sendFile(resolved);
        }
      }

      if (doc.dataUrl && doc.dataUrl.includes(";base64,")) {
        const base64Part = doc.dataUrl.split(";base64,")[1];
        const buffer = Buffer.from(base64Part, "base64");
        res.setHeader("Content-Type", doc.mimeType);
        res.setHeader(
          "Content-Disposition",
          `inline; filename="${path.basename(doc.fileName)}"`
        );
        return res.send(buffer);
      }

      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      return res.send(doc.previewText || `${doc.title}\nFile: ${doc.fileName}`);
    } catch (err) {
      return next(err);
    }
  }
);

// Delete document
router.delete(
  "/:id/documents/:docId",
  requireAuth,
  requireStudentAccess({ allowInstitute: false, allowAdmin: true }),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      const existing = await Document.findOne({
        id: req.params.docId,
        studentId: student.id,
      }).lean();

      if (!existing) {
        throw new HttpError(404, "Document not found");
      }

      if (existing.lockedByCollege || existing.status === "Verified") {
        throw new HttpError(
          403,
          "College rule: Verified documents cannot be deleted."
        );
      }

      await Document.deleteOne({ id: existing.id, studentId: student.id });
      safeRemoveDiskFile(existing.storagePath);

      await pushStudentActivity(student.id, {
        title: `Deleted ${existing.title}`,
        detail: existing.fileName,
        type: "document",
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Student",
        action: "DOCUMENT_DELETED",
        target: existing.title,
        details: `Deleted ${existing.fileName}`,
      });

      res.json({ deletedId: existing.id });
    } catch (err) {
      next(err);
    }
  }
);

// Respond to verification consent request
router.patch(
  "/:id/requests/:requestId",
  requireAuth,
  requireStudentAccess({ allowInstitute: false, allowAdmin: true }),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      const decision = String(req.body?.decision || "").trim();
      if (!["Approved", "Rejected"].includes(decision)) {
        throw new HttpError(400, "Decision must be Approved or Rejected");
      }

      const existing = await VerificationRequest.findOne({
        id: req.params.requestId,
        studentId: student.id,
      }).lean();

      if (!existing) {
        throw new HttpError(404, "Verification request not found");
      }

      const now = new Date().toISOString();
      const updatedDoc = await VerificationRequest.findOneAndUpdate(
        { id: existing.id, studentId: student.id },
        { $set: { status: decision, decidedAt: now } },
        { new: true }
      ).lean();

      await Student.updateOne(
        { id: student.id },
        {
          $push: {
            consentHistory: {
              $each: [
                {
                  id: createId("ch"),
                  timestamp: now,
                  target: existing.requesterName,
                  decision,
                  fieldsShared:
                    decision === "Approved"
                      ? (existing.requestedFields || []).join(", ")
                      : "None (Denied)",
                  note: existing.purpose,
                },
              ],
              $position: 0,
            },
          },
        }
      );

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "APAAR",
        title: `Consent request ${decision.toLowerCase()}`,
        message: `${existing.requesterName} request was ${decision.toLowerCase()} by you.`,
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });

      await pushStudentActivity(student.id, {
        title: `${decision} request from ${existing.requesterName}`,
        detail: existing.purpose,
        type: "consent",
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Student",
        action: `REQUEST_${decision.toUpperCase()}`,
        target: existing.requesterName,
        details: `Consent ${decision} for fields: ${(existing.requestedFields || []).join(", ")}`,
      });

      res.json(stripMongoMeta(updatedDoc));
    } catch (err) {
      next(err);
    }
  }
);

// Mark all notifications read (MUST precede /:notificationId)
router.patch(
  "/:id/notifications/read-all",
  requireAuth,
  requireStudentAccess({ allowInstitute: false, allowAdmin: true }),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      await Notification.updateMany(
        { studentId: student.id },
        { $set: { read: true } }
      );
      const list = await Notification.find({ studentId: student.id })
        .sort({ sortOrder: -1 })
        .lean();
      res.json(list.map(stripMongoMeta));
    } catch (err) {
      next(err);
    }
  }
);

// Mark single notification read
router.patch(
  "/:id/notifications/:notificationId",
  requireAuth,
  requireStudentAccess({ allowInstitute: false, allowAdmin: true }),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      await Notification.updateOne(
        { id: req.params.notificationId, studentId: student.id },
        { $set: { read: true } }
      );
      const list = await Notification.find({ studentId: student.id })
        .sort({ sortOrder: -1 })
        .lean();
      res.json(list.map(stripMongoMeta));
    } catch (err) {
      next(err);
    }
  }
);

// Toggle 2FA
router.patch(
  "/:id/2fa",
  requireAuth,
  requireStudentAccess({ allowInstitute: false, allowAdmin: true }),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      const enabled = Boolean(req.body?.enabled);

      const security = {
        twoFactorEnabled: enabled,
        accessActivity: [
          {
            id: createId("act"),
            device: "Security Settings",
            location: `2FA ${enabled ? "Enabled" : "Disabled"}`,
            timestamp: new Date().toISOString(),
            status: "Updated",
          },
          ...(student.security?.accessActivity || []),
        ].slice(0, 50),
      };

      await Student.updateOne({ id: student.id }, { $set: { security } });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Student",
        action: "TWO_FACTOR_UPDATED",
        target: student.name,
        details: `Optional 2FA set to ${enabled ? "ON" : "OFF"}`,
      });

      res.json(security);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
