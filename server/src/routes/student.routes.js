import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import { env, isDemoEnabledNow } from "../config/env.js";
import {
  requireAuth,
  requireRole,
  requireStudentAccess,
} from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import {
  handleDocumentUpload,
  handleSpreadsheetUpload,
  validateAndDecodeDataUrl,
} from "../middleware/upload.js";
import { apaarGateway } from "../integrations/index.js";
import {
  buildBulkTemplateXlsxBuffer,
  parseSpreadsheetBuffer,
} from "../utils/bulkImportParser.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { Document } from "../models/Document.js";
import { Institution } from "../models/Institution.js";
import { Notification } from "../models/Notification.js";
import { ProfileCorrectionRequest } from "../models/ProfileCorrectionRequest.js";
import { Student } from "../models/Student.js";
import {
  ACADEMIC_CORRECTION_ALLOWED_FIELDS,
  buildVerifiedSnapshot,
  hashApaarWithVersion,
  INSTITUTION_CONTROLLED_FIELDS,
  normalizeFieldValue,
  revokeActiveStudentTokens,
  STUDENT_SELF_EDITABLE_FIELDS,
  SYSTEM_MANAGED_STATUS_FIELDS,
} from "../services/integrityService.js";
import { User } from "../models/User.js";
import { VerificationHistory } from "../models/VerificationHistory.js";
import { VerificationRequest } from "../models/VerificationRequest.js";
import { VerificationToken } from "../models/VerificationToken.js";
import {
  captureDuplicateApaarAttempt,
  scheduleTargetedScan,
} from "../services/intelligenceEngine.js";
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
  calculateCgpa,
  calculateSgpa,
  createId,
  deriveGrade,
  deriveResult,
  formatBytesLabel,
  isValidApaar,
  isValidEmail,
  maskApaarId,
  maskVerificationToken,
  normalizeGradingConfig,
  normalizeSemesterKey,
  parseSubjectsInput,
  sanitizeDownloadFilename,
  sanitizeHistoricalTokenText,
} from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

const apaarSubmitLimiter = createRateLimiter({
  keyPrefix: "student-apaar-verify",
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many APAAR submission attempts. Please wait and try again.",
});

async function handleConcurrentApaarConflict(
  err,
  {
    apaarId,
    attemptedName = "",
    attemptedDob = "",
    attemptedInstituteId = null,
    attemptedStudentId = null,
    sourceRoute = "API",
    actorRole = "user",
    isDemo = false,
  }
) {
  if (err?.code !== 11000) throw err;
  const kp = err?.keyPattern || {};
  const isApaarConflict =
    Boolean(kp.apaarId || kp.apaarHash) ||
    /apaar(Id|Hash)/i.test(String(err?.message || ""));
  if (!isApaarConflict || !apaarId) throw err;

  const { apaarHash } = hashApaarWithVersion(apaarId);
  const existing = await Student.findOne({
    $or: [{ apaarId }, ...(apaarHash ? [{ apaarHash }] : [])],
    ...(attemptedStudentId ? { id: { $ne: attemptedStudentId } } : {}),
  })
    .select("id")
    .lean();

  if (existing) {
    await captureDuplicateApaarAttempt({
      apaarId,
      attemptedName,
      attemptedDob,
      attemptedInstituteId,
      existingStudentId: existing.id,
      attemptedStudentId,
      sourceRoute,
      actorRole,
      isDemo,
    }).catch(() => {});
  }
  throw new HttpError(409, "This 12-digit APAAR ID is already registered");
}

function safeRemoveDiskFile(storagePath) {
  if (!storagePath) return;
  const resolved = path.resolve(storagePath);
  const uploadRoot = path.resolve(env.uploadDir);
  if (!resolved.startsWith(uploadRoot + path.sep)) return;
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
      const email = String(payload.email || "")
        .trim()
        .toLowerCase();
      const requestedEnrollment = String(payload.enrollmentNo || "").trim();
      const course = String(payload.course || "").trim();
      const branch = String(payload.branch || "").trim();
      const admissionYear = Number(
        payload.admissionYear || new Date().getFullYear()
      );
      const parsedReqCredits = Number(payload.requiredCredits);
      const requiredCredits =
        Number.isFinite(parsedReqCredits) && parsedReqCredits > 0
          ? parsedReqCredits
          : null;

      if (!name || !course || !branch) {
        throw new HttpError(400, "Student name, course, and branch are required");
      }

      if (!isValidApaar(apaar)) {
        throw new HttpError(400, "APAAR ID must be exactly 12 digits");
      }

      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new HttpError(400, "Invalid student email format");
      }

      const targetInstituteId =
        req.user.role === "institute"
          ? req.user.instituteId
          : String(payload.instituteId || req.user.instituteId || "").trim();

      if (!targetInstituteId) {
        throw new HttpError(403, "No institution assigned to this account");
      }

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
        await captureDuplicateApaarAttempt({
          apaarId: apaar,
          attemptedName: name,
          attemptedDob: dob,
          attemptedInstituteId: targetInstituteId,
          existingStudentId: existing.id,
          sourceRoute: "POST /students",
          actorRole: req.user.role,
          isDemo: Boolean(institute.isDemo),
        }).catch(() => {});
        throw new HttpError(409, "This 12-digit APAAR ID is already registered");
      }

      if (email) {
        const dupEmail = await Student.findOne({ email }).select("id").lean();
        if (dupEmail) {
          throw new HttpError(
            409,
            "A student record with this email already exists"
          );
        }
      }

      const gatewayCheck = await apaarGateway.verifyApaarRecord({
        apaarId: apaar,
        name,
        dob,
      });

      const studentId = createId("stu");
      const enrollmentNo =
        requestedEnrollment ||
        `${institute.code || "ER"}/${admissionYear}/${studentId.slice(-6).toUpperCase()}`;
      const nowIso = new Date().toISOString();

      const { apaarHash, apaarHashKeyId } = hashApaarWithVersion(apaar);

      let createdDoc;
      try {
        createdDoc = await Student.create({
          id: studentId,
          instituteId: targetInstituteId,
          pendingInstituteId: null,
          institutionLinkStatus: "linked",
          isDemo: Boolean(institute.isDemo),
          name,
          apaarId: apaar,
          apaarHash,
          apaarHashKeyId,
          dob,
          gender: "",
          mobile: "",
          email,
          university: institute.university || "",
          enrollmentNo,
          course,
          branch,
          admissionYear,
          requiredCredits,
          photoUrl: "",
          status: "Active",
          recordStatus: "Active",
          duplicateFlag: false,
          consentGiven: Boolean(institute.isDemo),
          apaarVerification: {
            status: "Pending",
            submittedAt: nowIso,
            reviewedAt: null,
            correctionNote: "",
            history: [],
          },
          institutionVerification: {
            status: "Pending",
            verifiedBy: null,
            verifiedAt: null,
            note: "Enrolled by approved institution; awaiting nodal APAAR verification.",
          },
          officialVerification: {
            status: gatewayCheck.officialStatus,
            mode: gatewayCheck.simulated ? "SIMULATED" : "CONFIGURED_SANDBOX",
            provider: "APAAR / NAD Official API (Not Connected)",
            gatewayConfigured: Boolean(gatewayCheck.gatewayConfigured),
            checkedAt: gatewayCheck.checkedAt,
            note: gatewayCheck.note,
          },
          sortOrder: Date.now(),
        });
      } catch (createErr) {
        await handleConcurrentApaarConflict(createErr, {
          apaarId: apaar,
          attemptedName: name,
          attemptedDob: dob,
          attemptedInstituteId: targetInstituteId,
          attemptedStudentId: studentId,
          sourceRoute: "POST /students",
          actorRole: req.user.role,
          isDemo: Boolean(institute.isDemo),
        });
      }

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "STUDENT_ADDED",
        target: `${name} (${maskApaarId(apaar)})`,
        details: `Enrolled in ${course} - ${branch}`,
        instituteId: institute.id,
        studentId,
        isDemo: Boolean(institute.isDemo),
      });

      const instMap = new Map([[institute.id, institute]]);
      const [hydrated] = await hydrateStudents([createdDoc.toObject()], instMap);

      scheduleTargetedScan({
        scope: "student",
        targetId: studentId,
        startedBy: req.user.name,
      });

      res.status(201).json({
        ...hydrated,
        instituteName: institute.name,
      });
    } catch (err) {
      next(err);
    }
  }
);

async function importBulkStudentRows({
  rows,
  targetInstituteId,
  user,
  sourceLabel = "Bulk Upload",
}) {
  if (!targetInstituteId) {
    throw new HttpError(403, "No institution assigned to this account");
  }
  const instDoc = await Institution.findOne({ id: targetInstituteId }).lean();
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

  const [existingApaars, existingEmails] = await Promise.all([
    Student.find({ apaarId: { $ne: "" } }).select("id apaarId").lean(),
    Student.find({ email: { $ne: "" } }).select("email").lean(),
  ]);
  const seenApaarMap = new Map(existingApaars.map((s) => [s.apaarId, s.id]));
  const seenEmail = new Set(existingEmails.map((s) => String(s.email).toLowerCase()));

  const toInsert = [];
  const skipped = [];
  const nowIso = new Date().toISOString();
  const baseSort = Date.now();
  const officialStatus = apaarGateway.isConfigured()
    ? "Pending Official Gateway"
    : "Not Connected (Simulation Only)";

  rows.forEach((row, idx) => {
    const apaar = String(row.apaarId || "").trim();
    const name = String(row.name || "").trim();
    const email = String(row.email || "")
      .trim()
      .toLowerCase();
    const rowEnrollment = String(row.enrollmentNo || "").trim();

    if (!name || !isValidApaar(apaar)) {
      skipped.push({ ...row, reason: "Invalid name or 12-digit APAAR ID" });
      return;
    }
    if (seenApaarMap.has(apaar)) {
      skipped.push({ ...row, reason: "Duplicate 12-digit APAAR ID already exists" });
      const existingHolderId = seenApaarMap.get(apaar);
      if (existingHolderId && existingHolderId !== "batch-pending") {
        captureDuplicateApaarAttempt({
          apaarId: apaar,
          attemptedName: name,
          attemptedDob: String(row.dob || "").trim(),
          attemptedInstituteId: targetInstituteId,
          existingStudentId: existingHolderId,
          sourceRoute: "BULK_UPLOAD",
          actorRole: user.role,
          isDemo: Boolean(institute.isDemo),
        }).catch(() => {});
      }
      return;
    }
    if (email && seenEmail.has(email)) {
      skipped.push({ ...row, reason: "Student email already registered" });
      return;
    }

    seenApaarMap.set(apaar, "batch-pending");
    if (email) seenEmail.add(email);

    const studentId = createId("stu");
    const admissionYear = Number(row.admissionYear) || new Date().getFullYear();
    const course = String(
      row.course || (institute.isDemo ? "B.Tech" : "")
    ).trim();
    const branch = String(
      row.branch || (institute.isDemo ? "Computer Science" : "")
    ).trim();
    const parsedRowCredits = Number(row.requiredCredits);
    const requiredCredits =
      Number.isFinite(parsedRowCredits) && parsedRowCredits > 0
        ? parsedRowCredits
        : null;
    const dob = String(row.dob || "").trim();
    const enrollmentNo =
      rowEnrollment ||
      `${institute.code || "ER"}/${admissionYear}/${studentId.slice(-6).toUpperCase()}`;

    const { apaarHash: rowApaarHash, apaarHashKeyId: rowApaarHashKeyId } =
      hashApaarWithVersion(apaar);

    toInsert.push({
      id: studentId,
      instituteId: targetInstituteId,
      pendingInstituteId: null,
      institutionLinkStatus: "linked",
      isDemo: Boolean(institute.isDemo),
      name,
      apaarId: apaar,
      apaarHash: rowApaarHash,
      apaarHashKeyId: rowApaarHashKeyId,
      dob,
      gender: "",
      mobile: "",
      email,
      university: institute.university || "",
      enrollmentNo,
      course,
      branch,
      admissionYear,
      requiredCredits,
      photoUrl: "",
      status: "Active",
      recordStatus: "Active",
      duplicateFlag: false,
      consentGiven: Boolean(institute.isDemo),
      apaarVerification: {
        status: "Pending",
        submittedAt: nowIso,
        reviewedAt: null,
        correctionNote: "",
        history: [],
      },
      institutionVerification: {
        status: "Pending",
        verifiedBy: null,
        verifiedAt: null,
        note: "Bulk-imported by approved institution; awaiting nodal verification.",
      },
      officialVerification: {
        status: officialStatus,
        mode: apaarGateway.isConfigured() ? "CONFIGURED_SANDBOX" : "SIMULATED",
        provider: "APAAR / NAD Official API (Not Connected)",
        gatewayConfigured: apaarGateway.isConfigured(),
        checkedAt: nowIso,
        note: "Simulated format verification during batch import; official APAAR API not connected.",
      },
      sortOrder: baseSort + (rows.length - idx),
    });
  });

  let added = [];
  if (toInsert.length > 0) {
    let insertedDocs = [];
    try {
      insertedDocs = await Student.insertMany(toInsert, { ordered: false });
    } catch (bulkErr) {
      if (bulkErr?.writeErrors && Array.isArray(bulkErr.insertedDocs)) {
        insertedDocs = bulkErr.insertedDocs;
        for (const we of bulkErr.writeErrors) {
          const failedDoc = toInsert[we.index];
          if (failedDoc && we.code === 11000) {
            skipped.push({
              name: failedDoc.name,
              apaarId: failedDoc.apaarId,
              reason: "Concurrent duplicate 12-digit APAAR ID conflict",
            });
            const existingHolder = await Student.findOne({
              apaarId: failedDoc.apaarId,
            })
              .select("id")
              .lean();
            if (existingHolder) {
              captureDuplicateApaarAttempt({
                apaarId: failedDoc.apaarId,
                attemptedName: failedDoc.name,
                attemptedDob: failedDoc.dob,
                attemptedInstituteId: targetInstituteId,
                existingStudentId: existingHolder.id,
                sourceRoute: "BULK_UPLOAD_RACE",
                actorRole: user.role,
                isDemo: Boolean(institute.isDemo),
              }).catch(() => {});
            }
          } else if (failedDoc) {
            skipped.push({
              name: failedDoc.name,
              apaarId: failedDoc.apaarId,
              reason: we.errmsg || "Insert failed",
            });
          }
        }
      } else {
        throw bulkErr;
      }
    }
    const instMap = new Map([[institute.id, institute]]);
    added = await hydrateStudents(
      insertedDocs.map((d) => d.toObject()),
      instMap
    );

    await appendAuditLog({
      actorName: user.name,
      actorRole: user.role === "admin" ? "Admin" : "Institute",
      action: "BULK_UPLOAD",
      target: `${added.length} students imported`,
      details: `${sourceLabel} at ${institute.code || targetInstituteId} (${skipped.length} skipped)`,
      instituteId: targetInstituteId,
      isDemo: Boolean(institute.isDemo),
    });

    scheduleTargetedScan({
      scope: "institution",
      targetId: targetInstituteId,
      startedBy: user.name,
    });
  }

  return { added, skipped };
}

// Download bulk student CSV or Excel (.xlsx) template
router.get(
  "/bulk-template",
  requireAuth,
  requireRole("institute", "admin"),
  async (req, res, next) => {
    try {
      const format = String(req.query.format || "xlsx").toLowerCase();
      if (format === "csv") {
        const csv =
          "name,apaarId,email,enrollmentNo,dob,course,branch,admissionYear\n" +
          "Nandini Kulkarni,901234560101,nandini.k@college.edu.in,INST/2025/001,2004-06-14,B.Tech,Computer Science & Engineering,2025\n" +
          "Karthik Nair,901234560102,karthik.n@college.edu.in,INST/2025/002,2004-11-03,B.Tech,Electronics & Communication,2025\n";
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="eduraksh-bulk-students-template.csv"'
        );
        return res.send(csv);
      }

      const xlsxBuffer = await buildBulkTemplateXlsxBuffer();
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="eduraksh-bulk-students-template.xlsx"'
      );
      return res.send(Buffer.from(xlsxBuffer));
    } catch (err) {
      return next(err);
    }
  }
);

// Bulk CSV/Excel multipart file upload (must precede /:id)
router.post(
  "/bulk-upload",
  requireAuth,
  requireRole("institute", "admin"),
  handleSpreadsheetUpload,
  async (req, res, next) => {
    try {
      if (!req.file?.buffer) {
        throw new HttpError(400, "Please upload a .csv or .xlsx spreadsheet file");
      }
      const rows = await parseSpreadsheetBuffer(
        req.file.buffer,
        req.file.originalname
      );
      if (!rows.length) {
        throw new HttpError(
          400,
          "No student rows found in uploaded spreadsheet"
        );
      }

      const targetInstituteId =
        req.user.role === "institute"
          ? req.user.instituteId
          : String(req.body?.instituteId || req.user.instituteId || "").trim();

      const result = await importBulkStudentRows({
        rows,
        targetInstituteId,
        user: req.user,
        sourceLabel: `Spreadsheet (${req.file.originalname})`,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

// Bulk JSON student import (must precede /:id)
router.post(
  "/bulk",
  requireAuth,
  requireRole("institute", "admin"),
  async (req, res, next) => {
    try {
      const rows = Array.isArray(req.body?.students) ? req.body.students : [];
      const targetInstituteId =
        req.user.role === "institute"
          ? req.user.instituteId
          : String(req.body?.instituteId || req.user.instituteId || "").trim();

      const result = await importBulkStudentRows({
        rows,
        targetInstituteId,
        user: req.user,
        sourceLabel: "CSV/Excel upload",
      });
      res.status(201).json(result);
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
    const verificationHistory = historyRaw.map((h) => {
      const clean = stripMongoMeta(h);
      if (clean?.token) {
        clean.token = maskVerificationToken(clean.token);
      }
      return clean;
    });
    const pendingInstDoc = student.pendingInstituteId
      ? await Institution.findOne({ id: student.pendingInstituteId })
          .select("id name code status")
          .lean()
      : null;
    const exposedApaar =
      req.user.role === "student"
        ? student.apaarId
        : student.apaarId
          ? maskApaarId(student.apaarId)
          : "";

    res.json({
      ...student,
      apaarId: exposedApaar,
      instituteName:
        institute?.name ||
        (pendingInstDoc
          ? `Link Pending: ${pendingInstDoc.name}`
          : "Institution Not Linked"),
      instituteStatus:
        institute?.status ||
        (student.instituteId ? "approved" : "unlinked"),
      pendingInstituteName: pendingInstDoc?.name || "",
      pendingInstituteCode: pendingInstDoc?.code || "",
      activeToken: activeTokenDoc?.token || null,
      verificationHistory,
    });
  } catch (err) {
    next(err);
  }
});

// Request secure link between a student account and an approved institution
router.post(
  "/:id/link-institution",
  requireAuth,
  requireStudentAccess({ allowInstitute: false, allowAdmin: true }),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      const instituteIdInput = String(req.body?.instituteId || "").trim();
      const instituteCodeInput = String(req.body?.instituteCode || "")
        .trim()
        .toUpperCase();
      const enrollmentNo = String(
        req.body?.enrollmentNo ?? student.enrollmentNo ?? ""
      ).trim();
      const apaarId = String(req.body?.apaarId ?? student.apaarId ?? "").trim();

      if (!instituteIdInput && !instituteCodeInput) {
        throw new HttpError(400, "Select an institution or enter its Campus Code");
      }

      if (apaarId && !isValidApaar(apaarId)) {
        throw new HttpError(400, "APAAR ID must be exactly 12 numeric digits");
      }

      const instDoc = await Institution.findOne(
        instituteIdInput ? { id: instituteIdInput } : { code: instituteCodeInput }
      ).lean();
      if (!instDoc) {
        throw new HttpError(404, "Target institution was not found");
      }
      if (instDoc.status !== "approved") {
        throw new HttpError(
          403,
          `Institution "${instDoc.name}" is ${instDoc.status} and cannot accept student link requests yet.`
        );
      }

      if (
        student.instituteId === instDoc.id &&
        student.institutionLinkStatus === "linked"
      ) {
        throw new HttpError(400, "Your account is already linked to this institution");
      }

      if (
        student.instituteId &&
        student.instituteId !== instDoc.id &&
        student.institutionLinkStatus === "linked" &&
        req.user.role === "student"
      ) {
        throw new HttpError(
          403,
          "Your account is already linked to an institution. Contact Platform Admin to transfer."
        );
      }

      if (apaarId) {
        const dup = await Student.findOne({
          id: { $ne: student.id },
          apaarId,
        })
          .select("id")
          .lean();
        if (dup) {
          await captureDuplicateApaarAttempt({
            apaarId,
            attemptedName: student.name,
            attemptedDob: student.dob,
            attemptedInstituteId: instDoc.id,
            existingStudentId: dup.id,
            attemptedStudentId: student.id,
            sourceRoute: "POST /students/:id/link-institution",
            actorRole: req.user.role,
            isDemo: Boolean(student.isDemo),
          }).catch(() => {});
          throw new HttpError(
            409,
            "This 12-digit APAAR ID is already registered to another student."
          );
        }
      }

      const now = new Date().toISOString();
      const apaarChanged =
        Boolean(apaarId) &&
        normalizeFieldValue(apaarId) !== normalizeFieldValue(student.apaarId);
      const linkApaarHash = apaarId ? hashApaarWithVersion(apaarId) : null;
      const linkUpdate = {
        pendingInstituteId: instDoc.id,
        institutionLinkStatus: "pending_approval",
        ...(enrollmentNo && !student.enrollmentNo ? { enrollmentNo } : {}),
        ...(apaarId
          ? {
              apaarId,
              apaarHash: linkApaarHash.apaarHash,
              apaarHashKeyId: linkApaarHash.apaarHashKeyId,
            }
          : {}),
      };

      if (apaarChanged) {
        linkUpdate.consentGiven = false;
        linkUpdate.verifiedSnapshot = null;
        linkUpdate.status = "Active";
        linkUpdate.apaarVerification = {
          status: "Pending",
          submittedAt: now,
          reviewedAt: null,
          correctionNote:
            "APAAR ID changed during institution link; verification reset to Pending.",
          history: [
            {
              id: createId("avh"),
              timestamp: now,
              status: "Pending",
              note: "Verification reset due to APAAR ID change on link request.",
            },
            ...(student.apaarVerification?.history || []),
          ],
        };
        linkUpdate.institutionVerification = {
          status: "Pending",
          verifiedBy: null,
          verifiedAt: null,
          note: "APAAR ID changed during link request; awaiting institution verification.",
        };
      }

      try {
        await Student.updateOne(
          { id: student.id },
          {
            $set: linkUpdate,
          }
        );
      } catch (linkErr) {
        await handleConcurrentApaarConflict(linkErr, {
          apaarId,
          attemptedName: student.name,
          attemptedDob: student.dob,
          attemptedInstituteId: instDoc.id,
          attemptedStudentId: student.id,
          sourceRoute: "POST /students/:id/link-institution",
          actorRole: req.user.role,
          isDemo: Boolean(student.isDemo),
        });
      }

      if (apaarChanged) {
        const rev = await revokeActiveStudentTokens({
          studentId: student.id,
          actorName: req.user.name,
          actorRole: req.user.role === "admin" ? "Admin" : "Student",
          reason: "APAAR ID changed during institution link request",
        });
        if (rev.modifiedCount > 0) {
          await appendAuditLog({
            actorName: req.user.name,
            actorRole: req.user.role === "admin" ? "Admin" : "Student",
            action: "QR_REVOKED",
            target: `${student.name} (${maskApaarId(apaarId)})`,
            details: `Revoked ${rev.modifiedCount} active QR token(s) due to APAAR ID change during link request`,
            instituteId: student.instituteId,
            studentId: student.id,
            isDemo: Boolean(student.isDemo),
          });
        }
      }

      await pushStudentActivity(student.id, {
        title: `Requested link to ${instDoc.name}`,
        detail: `Enrollment: ${enrollmentNo || "Pending"} · Awaiting college approval`,
        type: "profile",
      });

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "College",
        title: "Institution link request submitted",
        message: `Your request to link with ${instDoc.name} (${instDoc.code}) is awaiting campus review.`,
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Student",
        action: "STUDENT_LINK_REQUESTED",
        target: `${student.name} -> ${instDoc.code}`,
        details: `Requested secure linkage with ${instDoc.name}`,
        instituteId: instDoc.id,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
      });

      const { student: updated } = await findStudentOrThrow(student.id);
      res.json({
        ...updated,
        pendingInstituteName: instDoc.name,
        pendingInstituteCode: instDoc.code,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Add academic semester record
router.post(
  "/:id/records",
  requireAuth,
  requireRole("institute", "admin"),
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const { student, institute } = await findStudentOrThrow(req.params.id);
      if (
        !student.isDemo &&
        (!student.instituteId || student.institutionLinkStatus !== "linked")
      ) {
        throw new HttpError(
          403,
          "Student must be actively linked to this institution before adding academic records."
        );
      }
      if (student.isDemo && !isDemoEnabledNow()) {
        throw new HttpError(
          403,
          "Demo record actions are disabled in production."
        );
      }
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

      if (!semester || semester.length < 2 || semester.length > 80) {
        throw new HttpError(
          400,
          "Semester name must be between 2 and 80 characters"
        );
      }
      if (req.body?.marks === "" || req.body?.marks === undefined || Number.isNaN(marksNum) || marksNum < 0 || marksNum > 100) {
        throw new HttpError(400, "Marks must be between 0 and 100");
      }
      if (req.body?.credits === "" || req.body?.credits === undefined || Number.isNaN(creditsNum) || creditsNum < 1 || creditsNum > 40) {
        throw new HttpError(400, "Credits must be between 1 and 40");
      }

      const existingRecords = await AcademicRecord.find({ studentId: student.id })
        .select("id semester sgpa credits")
        .lean();
      const targetSemesterKey = normalizeSemesterKey(semester);
      if (
        existingRecords.some(
          (r) => normalizeSemesterKey(r.semester) === targetSemesterKey
        )
      ) {
        throw new HttpError(
          409,
          `A record for "${semester}" already exists for this student. Edit the existing record instead.`
        );
      }

      const gradingConfig = normalizeGradingConfig(institute?.gradingConfig);
      const rawGrade = req.body?.grade
        ? String(req.body.grade).trim().toUpperCase()
        : deriveGrade(marksNum, gradingConfig);
      if (!VALID_GRADES.includes(rawGrade)) {
        throw new HttpError(400, "Grade must be one of O, A+, A, B+, B, C, D, P, F");
      }

      let sgpa = calculateSgpa(marksNum, gradingConfig, rawGrade);
      if (req.body?.sgpa !== undefined && req.body?.sgpa !== "") {
        const sgpaNum = Number(req.body.sgpa);
        if (Number.isNaN(sgpaNum) || sgpaNum < 0 || sgpaNum > gradingConfig.scale) {
          throw new HttpError(
            400,
            `SGPA must be between 0 and ${gradingConfig.scale}`
          );
        }
        sgpa = sgpaNum.toFixed(2);
      }

      const nowIso = new Date().toISOString();
      const recordDoc = await AcademicRecord.create({
        id: createId("rec"),
        studentId: student.id,
        semester,
        subjects,
        marks: marksNum,
        grade: rawGrade,
        sgpa,
        credits: creditsNum,
        result: deriveResult(marksNum, rawGrade, gradingConfig),
        addedAt: nowIso,
        sortOrder: Date.now(),
      });

      const newRecord = stripMongoMeta(recordDoc.toObject());
      const cgpa = calculateCgpa([...existingRecords, newRecord], gradingConfig);

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "Academics",
        title: `New Academic Record: ${newRecord.semester}`,
        message: `Published by ${req.user.name} (${institute?.name || "College"}): ${newRecord.marks}% (Grade ${newRecord.grade}, SGPA ${newRecord.sgpa}, ${newRecord.credits} credits, ${newRecord.result}). Cumulative CGPA: ${cgpa}.`,
        timestamp: nowIso,
        read: false,
        sortOrder: Date.now(),
      });

      await pushStudentActivity(student.id, {
        title: `Academic record published (${newRecord.semester})`,
        detail: `Grade ${newRecord.grade} · SGPA ${newRecord.sgpa} · ${newRecord.credits} credits (${newRecord.result})`,
        type: "academics",
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "RECORD_ADDED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: `Added ${newRecord.semester}: ${newRecord.marks}% (Grade ${newRecord.grade}, SGPA ${newRecord.sgpa}, ${newRecord.credits} credits, CGPA ${cgpa})`,
        instituteId: student.instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
      });

      res.status(201).json({ ...newRecord, cgpa });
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
      if (student.isDemo && !isDemoEnabledNow()) {
        throw new HttpError(
          403,
          "Demo record actions are disabled in production."
        );
      }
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

      if (!semester || semester.length < 2 || semester.length > 80) {
        throw new HttpError(400, "Semester is required (2-80 characters)");
      }
      if (Number.isNaN(marksNum) || marksNum < 0 || marksNum > 100) {
        throw new HttpError(400, "Marks must be between 0 and 100");
      }
      if (Number.isNaN(creditsNum) || creditsNum < 1 || creditsNum > 40) {
        throw new HttpError(400, "Credits must be between 1 and 40");
      }

      const otherRecords = await AcademicRecord.find({
        studentId: student.id,
        id: { $ne: existing.id },
      })
        .select("id semester")
        .lean();
      const targetSemesterKey = normalizeSemesterKey(semester);
      if (
        otherRecords.some(
          (r) => normalizeSemesterKey(r.semester) === targetSemesterKey
        )
      ) {
        throw new HttpError(
          409,
          `Another record for "${semester}" already exists for this student.`
        );
      }

      const gradingConfig = normalizeGradingConfig(institute?.gradingConfig);
      const grade =
        req.body?.grade !== undefined && String(req.body.grade).trim()
          ? String(req.body.grade).trim().toUpperCase()
          : deriveGrade(marksNum, gradingConfig);
      if (!VALID_GRADES.includes(grade)) {
        throw new HttpError(400, "Grade must be one of O, A+, A, B+, B, C, D, P, F");
      }

      let sgpa;
      if (req.body?.sgpa !== undefined && req.body?.sgpa !== "") {
        const sgpaNum = Number(req.body.sgpa);
        if (Number.isNaN(sgpaNum) || sgpaNum < 0 || sgpaNum > gradingConfig.scale) {
          throw new HttpError(
            400,
            `SGPA must be between 0 and ${gradingConfig.scale}`
          );
        }
        sgpa = sgpaNum.toFixed(2);
      } else {
        sgpa = calculateSgpa(marksNum, gradingConfig, grade);
      }

      const result = deriveResult(marksNum, grade, gradingConfig);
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
        isDemo: Boolean(student.isDemo),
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
      if (consentGiven && !student.isDemo) {
        if (!student.qrEligible) {
          throw new HttpError(
            403,
            student.qrEligibilityReason ||
              "Identity and APAAR verification must be approved by your institution before enabling QR sharing."
          );
        }
      }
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
        isDemo: Boolean(student.isDemo),
      });

      res.json({ consentGiven, status: nextStatus });
    } catch (err) {
      next(err);
    }
  }
);

// Update student profile (strictly splits self-editable identity vs institution-controlled academic fields)
router.patch(
  "/:id/profile",
  requireAuth,
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const { student, institute } = await findStudentOrThrow(req.params.id);
      const patch = req.body || {};

      if (student.isDemo && !isDemoEnabledNow()) {
        throw new HttpError(
          403,
          "Demo record actions are disabled in production."
        );
      }
      if (req.user.role === "institute" && institute?.status !== "approved") {
        throw new HttpError(
          403,
          "Platform Admin approval is required before modifying student records."
        );
      }

      if (req.user.role === "student") {
        const forbiddenAttempt = [
          ...INSTITUTION_CONTROLLED_FIELDS,
          ...SYSTEM_MANAGED_STATUS_FIELDS,
          "records",
          "documents",
          "correctionRequests",
          "verificationRequests",
          "consentGiven",
          "emailVerified",
          "mobileVerified",
        ].filter((key) => Object.prototype.hasOwnProperty.call(patch, key));

        if (
          Object.prototype.hasOwnProperty.call(patch, "email") &&
          normalizeFieldValue(patch.email).toLowerCase() !==
            normalizeFieldValue(student.email).toLowerCase()
        ) {
          forbiddenAttempt.push("email");
        }

        if (forbiddenAttempt.length > 0) {
          await appendAuditLog({
            actorName: req.user.name,
            actorRole: "Student",
            action: "UNAUTHORIZED_MODIFICATION_BLOCKED",
            target: `${student.name} (${maskApaarId(student.apaarId)})`,
            details: `Blocked student attempt to directly modify restricted field(s): ${forbiddenAttempt.join(", ")}`,
            instituteId: student.instituteId,
            studentId: student.id,
            isDemo: Boolean(student.isDemo),
          });
          throw new HttpError(
            403,
            forbiddenAttempt.includes("email") && forbiddenAttempt.length === 1
              ? "Changing your verified email address requires Email OTP confirmation in Security Settings."
              : `Students cannot directly modify institution-controlled or verification fields (${forbiddenAttempt.join(", ")}). Submit a Profile Correction Request to your institution instead.`
          );
        }
      }

      const nextApaar =
        patch.apaarId !== undefined
          ? String(patch.apaarId || "").trim()
          : normalizeFieldValue(student.apaarId);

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
          await captureDuplicateApaarAttempt({
            apaarId: nextApaar,
            attemptedName: String(patch.name || student.name || ""),
            attemptedDob: String(patch.dob || student.dob || ""),
            attemptedInstituteId: student.instituteId,
            existingStudentId: dup.id,
            attemptedStudentId: student.id,
            sourceRoute: "PATCH /students/:id/profile",
            actorRole: req.user.role,
            isDemo: Boolean(student.isDemo),
          }).catch(() => {});
          throw new HttpError(409, "This 12-digit APAAR ID is already registered");
        }
      }

      const isOfficerOrAdmin =
        req.user.role === "institute" || req.user.role === "admin";
      const allowedKeys = isOfficerOrAdmin
        ? [
            ...STUDENT_SELF_EDITABLE_FIELDS,
            "university",
            "course",
            "branch",
            "enrollmentNo",
          ]
        : STUDENT_SELF_EDITABLE_FIELDS;

      const updates = {};
      if (patch.apaarId !== undefined) {
        updates.apaarId = nextApaar;
        const { apaarHash, apaarHashKeyId } = hashApaarWithVersion(nextApaar);
        updates.apaarHash = apaarHash;
        updates.apaarHashKeyId = apaarHashKeyId;
      }

      for (const key of allowedKeys) {
        if (key === "apaarId") continue;
        if (patch[key] !== undefined) {
          updates[key] =
            typeof patch[key] === "string" ? patch[key].trim() : patch[key];
        }
      }

      if (updates.name !== undefined && updates.name.length < 2) {
        throw new HttpError(400, "Full name must be at least 2 characters");
      }
      if (updates.email) {
        updates.email = updates.email.toLowerCase();
        if (!isValidEmail(updates.email)) {
          throw new HttpError(400, "Please enter a valid email address");
        }
        if (updates.email !== normalizeFieldValue(student.email).toLowerCase()) {
          updates.emailVerified = Boolean(isOfficerOrAdmin);
          updates.emailVerifiedAt = isOfficerOrAdmin ? new Date().toISOString() : null;
        }
      }
      if (
        updates.mobile !== undefined &&
        updates.mobile !== normalizeFieldValue(student.mobile)
      ) {
        updates.mobileVerified = false;
        updates.mobileVerifiedAt = null;
        await User.updateOne(
          { studentId: student.id },
          {
            $set: {
              mobile: updates.mobile,
              mobileVerified: false,
              mobileVerifiedAt: null,
            },
          }
        );
      }

      if (isOfficerOrAdmin) {
        if (patch.admissionYear !== undefined && patch.admissionYear !== "") {
          const parsedYear = Number(patch.admissionYear);
          const maxYear = new Date().getFullYear() + 2;
          if (
            !Number.isInteger(parsedYear) ||
            parsedYear < 1950 ||
            parsedYear > maxYear
          ) {
            throw new HttpError(
              400,
              `Admission year must be an integer between 1950 and ${maxYear}`
            );
          }
          updates.admissionYear = parsedYear;
        }
        if (patch.requiredCredits !== undefined) {
          const parsedCredits =
            patch.requiredCredits === "" || patch.requiredCredits === null
              ? null
              : Number(patch.requiredCredits);
          if (
            parsedCredits !== null &&
            (!Number.isFinite(parsedCredits) ||
              parsedCredits < 1 ||
              parsedCredits > 500)
          ) {
            throw new HttpError(
              400,
              "Required program credits must be between 1 and 500"
            );
          }
          updates.requiredCredits = parsedCredits;
        }
      }

      const now = new Date().toISOString();
      const changedIdentityFields = [];
      if (
        updates.name !== undefined &&
        normalizeFieldValue(updates.name) !== normalizeFieldValue(student.name)
      ) {
        changedIdentityFields.push("name");
      }
      if (
        updates.dob !== undefined &&
        normalizeFieldValue(updates.dob) !== normalizeFieldValue(student.dob)
      ) {
        changedIdentityFields.push("dob");
      }
      if (
        updates.apaarId !== undefined &&
        nextApaar !== normalizeFieldValue(student.apaarId)
      ) {
        changedIdentityFields.push("apaarId");
      }

      const wasVerifiedOrSubmitted =
        Boolean(student.verifiedSnapshot) ||
        ["Verified", "Pending", "Action Required", "Rejected"].includes(
          student.apaarVerification?.status
        ) ||
        ["Verified", "Pending", "Action Required", "Rejected"].includes(
          student.institutionVerification?.status
        );

      let identityResetTriggered = false;
      let revokedCount = 0;

      if (
        !isOfficerOrAdmin &&
        changedIdentityFields.length > 0 &&
        (wasVerifiedOrSubmitted || !nextApaar)
      ) {
        identityResetTriggered = true;
        const resetStatus = nextApaar ? "Pending" : "Not Submitted";
        updates.consentGiven = false;
        updates.verifiedSnapshot = null;
        updates.status = "Active";
        updates.apaarVerification = {
          ...(student.apaarVerification || {}),
          status: resetStatus,
          submittedAt: nextApaar ? now : null,
          reviewedAt: null,
          correctionNote:
            nextApaar
              ? `Identity details changed (${changedIdentityFields.join(", ")}). Fresh institutional verification is required before QR sharing.`
              : "APAAR ID removed; fresh institutional verification is required.",
          history: [
            {
              id: createId("avh"),
              timestamp: now,
              status: resetStatus,
              note: `Verification automatically reset after student modified: ${changedIdentityFields.join(", ")}`,
            },
            ...(student.apaarVerification?.history || []),
          ],
        };
        updates.institutionVerification = {
          status: resetStatus,
          verifiedBy: null,
          verifiedAt: null,
          note: `Re-verification required after identity modification (${changedIdentityFields.join(", ")}).`,
        };
        updates.officialVerification = {
          status: "Not Connected (Simulation Only)",
          mode: "SIMULATED",
          provider: "APAAR / NAD Official API (Not Connected)",
          gatewayConfigured: false,
          checkedAt: null,
          note: "Identity updated by student; official APAAR API is not connected.",
        };

        const rev = await revokeActiveStudentTokens({
          studentId: student.id,
          actorName: req.user.name,
          actorRole: "Student",
          reason: `Identity field(s) modified (${changedIdentityFields.join(", ")})`,
        });
        revokedCount = rev.modifiedCount;
      } else if (isOfficerOrAdmin) {
        if (patch.apaarId !== undefined && !nextApaar) {
          updates.consentGiven = false;
          updates.verifiedSnapshot = null;
          updates.status = "Active";
          updates.apaarVerification = {
            ...(student.apaarVerification || {}),
            status: "Not Submitted",
            submittedAt: null,
            reviewedAt: null,
            correctionNote: "APAAR ID cleared by institution/admin.",
            history: [
              {
                id: createId("avh"),
                timestamp: now,
                status: "Not Submitted",
                note: `APAAR ID cleared by ${req.user.name}`,
              },
              ...(student.apaarVerification?.history || []),
            ],
          };
          updates.institutionVerification = {
            status: "Not Submitted",
            verifiedBy: null,
            verifiedAt: null,
            note: "APAAR ID cleared by authorized officer.",
          };
          const rev = await revokeActiveStudentTokens({
            studentId: student.id,
            actorName: req.user.name,
            actorRole: req.user.role === "admin" ? "Admin" : "Institute",
            reason: "APAAR ID cleared by authorized officer",
          });
          revokedCount = rev.modifiedCount;
        } else if (
          student.institutionVerification?.status === "Verified" &&
          student.apaarVerification?.status === "Verified"
        ) {
          updates.verifiedSnapshot = buildVerifiedSnapshot(
            { ...student, ...updates },
            institute,
            `${req.user.name} (${req.user.role === "admin" ? "Platform Admin" : institute?.name || "Institution"})`,
            now
          );
        }
      }

      if (Object.keys(updates).length > 0) {
        if (updates.dob || updates.apaarId) {
          updates.onboardingCompleted = true;
        }
        await Student.updateOne({ id: student.id }, { $set: updates });
      }
      if (updates.name || updates.dob || updates.apaarId) {
        const userPatch = {};
        if (updates.name) userPatch.name = updates.name;
        if (updates.dob || updates.apaarId) userPatch.onboardingRequired = false;
        if (Object.keys(userPatch).length > 0) {
          await User.updateOne({ studentId: student.id }, { $set: userPatch });
        }
      }

      if (identityResetTriggered) {
        await Notification.create({
          id: createId("not"),
          studentId: student.id,
          category: "Security",
          title: "Verification Reset — Re-verification Required",
          message: `You updated identity fields (${changedIdentityFields.join(", ")}). Your institutional verification status has been reset to ${updates.apaarVerification.status}, sharing consent was turned OFF, and ${revokedCount > 0 ? `${revokedCount} active QR pass(es) were revoked` : "public QR verification is locked"} until fresh approval.`,
          timestamp: now,
          read: false,
          sortOrder: Date.now(),
        });

        await pushStudentActivity(student.id, {
          title: "Identity updated — verification reset",
          detail: `Modified ${changedIdentityFields.join(", ")} · QR tokens revoked pending fresh institution approval`,
          type: "security",
        });

        await appendAuditLog({
          actorName: req.user.name,
          actorRole: "Student",
          action: "IDENTITY_MODIFIED_RESET",
          target: `${updates.name || student.name} (${maskApaarId(nextApaar)})`,
          details: `Student modified verified identity fields (${changedIdentityFields.join(", ")}); verification reset to ${updates.apaarVerification.status}, consent OFF, revoked ${revokedCount} QR token(s)`,
          instituteId: student.instituteId,
          studentId: student.id,
          isDemo: Boolean(student.isDemo),
        });

        if (revokedCount > 0) {
          await appendAuditLog({
            actorName: req.user.name,
            actorRole: "Student",
            action: "QR_REVOKED",
            target: `${updates.name || student.name} (${maskApaarId(nextApaar)})`,
            details: `Revoked ${revokedCount} active QR token(s) after post-verification identity modification`,
            instituteId: student.instituteId,
            studentId: student.id,
            isDemo: Boolean(student.isDemo),
          });
        }
      } else {
        const changedKeys = Object.keys(updates).filter(
          (k) =>
            !["verifiedSnapshot", "consentGiven", "status"].includes(k) &&
            normalizeFieldValue(updates[k]) !== normalizeFieldValue(student[k])
        );
        await pushStudentActivity(student.id, {
          title: isOfficerOrAdmin
            ? "Institution updated academic profile"
            : "Profile details updated",
          detail: `Updated ${changedKeys.length ? changedKeys.join(", ") : "profile"}`,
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
          action: isOfficerOrAdmin ? "ACADEMIC_PROFILE_UPDATED" : "PROFILE_UPDATED",
          target: updates.name || student.name,
          details: `${isOfficerOrAdmin ? "Authorized officer" : "Student"} updated fields: ${changedKeys.length ? changedKeys.join(", ") : "none"}`,
          instituteId: student.instituteId,
          studentId: student.id,
          isDemo: Boolean(student.isDemo),
        });
      }

      const { student: updated } = await findStudentOrThrow(student.id);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  }
);

// List profile/academic correction requests for a student
router.get(
  "/:id/correction-requests",
  requireAuth,
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.id);
      const list = await ProfileCorrectionRequest.find({
        studentId: student.id,
      })
        .sort({ sortOrder: -1 })
        .lean();
      res.json(list.map(stripMongoMeta));
    } catch (err) {
      next(err);
    }
  }
);

// Student submits a profile / academic correction request for institutional review
router.post(
  "/:id/correction-requests",
  requireAuth,
  requireStudentAccess({ allowInstitute: false, allowAdmin: true }),
  async (req, res, next) => {
    try {
      const { student, institute } = await findStudentOrThrow(req.params.id);
      if (
        !student.instituteId ||
        student.institutionLinkStatus !== "linked" ||
        !institute ||
        institute.status !== "approved"
      ) {
        throw new HttpError(
          400,
          "Link your account to an approved institution before submitting academic correction requests."
        );
      }

      const body = req.body || {};
      const reason = String(body.reason || "").trim();
      if (reason.length < 5) {
        throw new HttpError(
          400,
          "Please provide a clear reason (at least 5 characters) for your correction request."
        );
      }

      let rawRequested = {};
      if (
        body.requestedValues &&
        typeof body.requestedValues === "object" &&
        !Array.isArray(body.requestedValues)
      ) {
        rawRequested = body.requestedValues;
      } else if (body.field) {
        rawRequested = { [String(body.field).trim()]: body.requestedValue };
      }

      const keys = Object.keys(rawRequested);
      if (keys.length === 0) {
        throw new HttpError(
          400,
          "Specify at least one field value to request correction."
        );
      }

      const invalidKeys = keys.filter(
        (k) => !ACADEMIC_CORRECTION_ALLOWED_FIELDS.includes(k)
      );
      if (invalidKeys.length > 0) {
        throw new HttpError(
          400,
          `Invalid correction field(s): ${invalidKeys.join(", ")}`
        );
      }

      const requestedValues = {};
      const currentValues = {};
      const requestedFields = [];

      for (const field of keys) {
        const rawVal = rawRequested[field];
        if (rawVal === undefined || rawVal === null || String(rawVal).trim() === "") {
          continue;
        }
        let nextVal;
        if (field === "admissionYear") {
          const yearNum = Number(rawVal);
          const maxYear = new Date().getFullYear() + 2;
          if (!Number.isInteger(yearNum) || yearNum < 1950 || yearNum > maxYear) {
            throw new HttpError(
              400,
              `Admission year must be an integer between 1950 and ${maxYear}`
            );
          }
          nextVal = yearNum;
        } else if (field === "requiredCredits") {
          const creditsNum = Number(rawVal);
          if (!Number.isFinite(creditsNum) || creditsNum < 1 || creditsNum > 500) {
            throw new HttpError(
              400,
              "Required credits must be between 1 and 500"
            );
          }
          nextVal = creditsNum;
        } else if (field === "apaarId") {
          const cleaned = String(rawVal).trim();
          if (!isValidApaar(cleaned)) {
            throw new HttpError(
              400,
              "Requested APAAR ID must be exactly 12 numeric digits"
            );
          }
          const dup = await Student.findOne({
            id: { $ne: student.id },
            apaarId: cleaned,
          })
            .select("id")
            .lean();
          if (dup) {
            await captureDuplicateApaarAttempt({
              apaarId: cleaned,
              attemptedName: String(rawRequested.name || student.name || ""),
              attemptedDob: String(rawRequested.dob || student.dob || ""),
              attemptedInstituteId: student.instituteId,
              existingStudentId: dup.id,
              attemptedStudentId: student.id,
              sourceRoute: "POST /students/:id/correction-requests",
              actorRole: req.user.role,
              isDemo: Boolean(student.isDemo),
            }).catch(() => {});
            throw new HttpError(
              409,
              "This 12-digit APAAR ID is already registered to another student."
            );
          }
          nextVal = cleaned;
        } else {
          nextVal = String(rawVal).trim();
          if (nextVal.length < 2 && field === "name") {
            throw new HttpError(400, "Full name must be at least 2 characters");
          }
        }

        const currentVal = student[field] ?? "";
        if (normalizeFieldValue(nextVal) !== normalizeFieldValue(currentVal)) {
          requestedFields.push(field);
          requestedValues[field] = nextVal;
          currentValues[field] = currentVal;
        }
      }

      if (requestedFields.length === 0) {
        throw new HttpError(
          400,
          "Requested values match your current record. Change at least one field."
        );
      }

      const now = new Date().toISOString();
      const doc = await ProfileCorrectionRequest.create({
        id: createId("pcr"),
        studentId: student.id,
        instituteId: institute.id,
        studentName: student.name,
        requestedFields,
        requestedValues,
        currentValues,
        reason,
        status: "Pending",
        requestedAt: now,
        sortOrder: Date.now(),
      });

      await pushStudentActivity(student.id, {
        title: "Submitted academic/profile correction request",
        detail: `Fields: ${requestedFields.join(", ")} · Sent to ${institute.name}`,
        type: "profile",
      });

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "Profile",
        title: "Correction request submitted",
        message: `Your correction request for ${requestedFields.join(", ")} was sent to ${institute.name} for authorized review.`,
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Student",
        action: "CORRECTION_REQUEST_SUBMITTED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: `Student requested correction on [${requestedFields.join(", ")}] — Reason: ${reason}`,
        instituteId: institute.id,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
      });

      res.status(201).json(stripMongoMeta(doc.toObject()));
    } catch (err) {
      next(err);
    }
  }
);

// Institution Officer or Admin approves/rejects a student correction request
router.patch(
  "/:id/correction-requests/:requestId",
  requireAuth,
  requireRole("institute", "admin"),
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const { student, institute } = await findStudentOrThrow(req.params.id);
      if (student.isDemo && !isDemoEnabledNow()) {
        throw new HttpError(
          403,
          "Demo record actions are disabled in production."
        );
      }
      if (req.user.role === "institute" && institute?.status !== "approved") {
        throw new HttpError(
          403,
          "Platform Admin approval is required before reviewing correction requests."
        );
      }

      const requestDoc = await ProfileCorrectionRequest.findOne({
        id: req.params.requestId,
        studentId: student.id,
      }).lean();
      if (!requestDoc) {
        throw new HttpError(404, "Correction request not found");
      }
      if (requestDoc.status !== "Pending") {
        throw new HttpError(
          409,
          `This correction request has already been ${requestDoc.status.toLowerCase()}.`
        );
      }

      const rawDecision = String(
        req.body?.decision || req.body?.status || ""
      ).trim();
      if (!["Approved", "Rejected"].includes(rawDecision)) {
        throw new HttpError(400, "Decision must be Approved or Rejected");
      }
      const reviewNote = String(req.body?.reviewNote || req.body?.note || "").trim();
      const now = new Date().toISOString();

      if (rawDecision === "Approved") {
        const appliedValues = requestDoc.requestedValues || {};
        if (appliedValues.apaarId) {
          const dup = await Student.findOne({
            id: { $ne: student.id },
            apaarId: appliedValues.apaarId,
          })
            .select("id")
            .lean();
          if (dup) {
            throw new HttpError(
              409,
              "Requested 12-digit APAAR ID is now registered to another student."
            );
          }
        }

        const studentUpdates = { ...appliedValues };
        if (appliedValues.apaarId !== undefined) {
          const { apaarHash, apaarHashKeyId } = hashApaarWithVersion(
            appliedValues.apaarId
          );
          studentUpdates.apaarHash = apaarHash;
          studentUpdates.apaarHashKeyId = apaarHashKeyId;
        }
        if (
          student.institutionVerification?.status === "Verified" &&
          student.apaarVerification?.status === "Verified"
        ) {
          studentUpdates.verifiedSnapshot = buildVerifiedSnapshot(
            { ...student, ...studentUpdates },
            institute,
            `${req.user.name} (${req.user.role === "admin" ? "Platform Admin" : institute?.name || "Institution"})`,
            now
          );
        }

        try {
          await Student.updateOne({ id: student.id }, { $set: studentUpdates });
        } catch (corrErr) {
          await handleConcurrentApaarConflict(corrErr, {
            apaarId: appliedValues.apaarId,
            attemptedName: appliedValues.name || student.name,
            attemptedDob: appliedValues.dob || student.dob,
            attemptedInstituteId: student.instituteId,
            attemptedStudentId: student.id,
            sourceRoute: "PATCH /students/:id/correction-requests/:requestId",
            actorRole: req.user.role,
            isDemo: Boolean(student.isDemo),
          });
        }
        const identityEditedInCorrection = ["name", "dob", "apaarId"].some(
          (f) => appliedValues[f] !== undefined
        );
        if (identityEditedInCorrection) {
          await revokeActiveStudentTokens({
            studentId: student.id,
            actorName: req.user.name,
            actorRole: req.user.role === "admin" ? "Admin" : "Institute",
            reason: "Revoked active QR token after approved identity correction; re-generate QR for updated snapshot",
          });
        }
        if (appliedValues.name) {
          await User.updateOne(
            { studentId: student.id },
            { $set: { name: appliedValues.name } }
          );
        }
      }

      await ProfileCorrectionRequest.updateOne(
        { id: requestDoc.id },
        {
          $set: {
            status: rawDecision,
            decidedAt: now,
            reviewedBy: req.user.name,
            reviewedByRole: req.user.role === "admin" ? "Admin" : "Institute",
            reviewNote,
          },
        }
      );

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "Profile",
        title: `Correction request ${rawDecision}`,
        message:
          rawDecision === "Approved"
            ? `${req.user.name} approved your correction request for ${requestDoc.requestedFields.join(", ")}.`
            : `${req.user.name} rejected your correction request for ${requestDoc.requestedFields.join(", ")}${reviewNote ? `: ${reviewNote}` : "."}`,
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });

      await pushStudentActivity(student.id, {
        title: `Correction request ${rawDecision.toLowerCase()}`,
        detail: `${requestDoc.requestedFields.join(", ")}${reviewNote ? ` · ${reviewNote}` : ""}`,
        type: "profile",
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action:
          rawDecision === "Approved"
            ? "CORRECTION_REQUEST_APPROVED"
            : "CORRECTION_REQUEST_REJECTED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: `${rawDecision} correction for [${requestDoc.requestedFields.join(", ")}]${reviewNote ? ` | Note: ${reviewNote}` : ""}`,
        instituteId: student.instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
      });

      const updatedReq = await ProfileCorrectionRequest.findOne({
        id: requestDoc.id,
      }).lean();
      const { student: updatedStudent } = await findStudentOrThrow(student.id);

      res.json({
        request: stripMongoMeta(updatedReq),
        student: updatedStudent,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Submit 12-digit APAAR ID for simulated verification
router.post(
  "/:id/apaar-verify",
  requireAuth,
  apaarSubmitLimiter,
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
        await captureDuplicateApaarAttempt({
          apaarId: cleaned,
          attemptedName: student.name,
          attemptedDob: student.dob,
          attemptedInstituteId: student.instituteId,
          existingStudentId: dup.id,
          attemptedStudentId: student.id,
          sourceRoute: "POST /students/:id/apaar-verify",
          actorRole: req.user.role,
          isDemo: Boolean(student.isDemo),
        }).catch(() => {});
        throw new HttpError(409, "This 12-digit APAAR ID is already registered");
      }

      const now = new Date().toISOString();
      const gatewayCheck = await apaarGateway.verifyApaarRecord({
        apaarId: cleaned,
        name: student.name,
        dob: student.dob,
      });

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
            note: `APAAR ID submitted for ${maskApaarId(cleaned)} (${gatewayCheck.officialStatus})`,
          },
          ...(student.apaarVerification?.history || []),
        ],
      };

      const nextInstitutionVerification = {
        status: "Pending",
        verifiedBy: null,
        verifiedAt: null,
        note: "Submitted by student for campus verification.",
      };

      const nextOfficialVerification = {
        status: gatewayCheck.officialStatus,
        mode: gatewayCheck.simulated ? "SIMULATED" : "CONFIGURED_SANDBOX",
        provider: "APAAR / NAD Official API (Not Connected)",
        gatewayConfigured: Boolean(gatewayCheck.gatewayConfigured),
        checkedAt: gatewayCheck.checkedAt,
        note: gatewayCheck.note,
      };

      const { apaarHash: nextApaarHash, apaarHashKeyId: nextApaarHashKeyId } =
        hashApaarWithVersion(cleaned);

      try {
        await Student.updateOne(
          { id: student.id },
          {
            $set: {
              apaarId: cleaned,
              apaarHash: nextApaarHash,
              apaarHashKeyId: nextApaarHashKeyId,
              apaarVerification: nextVerification,
              institutionVerification: nextInstitutionVerification,
              officialVerification: nextOfficialVerification,
              verifiedSnapshot: null,
              consentGiven: false,
              status: "Active",
            },
          }
        );
      } catch (apaarErr) {
        await handleConcurrentApaarConflict(apaarErr, {
          apaarId: cleaned,
          attemptedName: student.name,
          attemptedDob: student.dob,
          attemptedInstituteId: student.instituteId,
          attemptedStudentId: student.id,
          sourceRoute: "POST /students/:id/apaar-verify",
          actorRole: req.user.role,
          isDemo: Boolean(student.isDemo),
        });
      }

      const rev = await revokeActiveStudentTokens({
        studentId: student.id,
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Student",
        reason: "New APAAR verification submission requires fresh institutional approval",
      });
      if (rev.modifiedCount > 0) {
        await appendAuditLog({
          actorName: req.user.name,
          actorRole: req.user.role === "admin" ? "Admin" : "Student",
          action: "QR_REVOKED",
          target: `${student.name} (${maskApaarId(cleaned)})`,
          details: `Revoked ${rev.modifiedCount} active QR token(s) on fresh APAAR submission`,
          instituteId: student.instituteId,
          studentId: student.id,
          isDemo: Boolean(student.isDemo),
        });
      }

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "APAAR",
        title: "APAAR verification request submitted",
        message: `Your 12-digit APAAR ID ${maskApaarId(cleaned)} is queued for institution review (Official API: ${gatewayCheck.officialStatus}).`,
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });

      await pushStudentActivity(student.id, {
        title: "Submitted APAAR verification request",
        detail: `Institution: Pending · Official API: ${gatewayCheck.officialStatus}`,
        type: "apaar",
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Student",
        action: "APAAR_VERIFY_SUBMITTED",
        target: `${student.name} (${maskApaarId(cleaned)})`,
        details: `Submitted APAAR verification request (${gatewayCheck.officialStatus})`,
        instituteId: student.instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
      });

      scheduleTargetedScan({
        scope: "student",
        targetId: student.id,
        startedBy: req.user.name,
      });

      res.json({
        ...nextVerification,
        institutionVerification: nextInstitutionVerification,
        officialVerification: nextOfficialVerification,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Simulate APAAR verification status (strictly forbidden for student role)
router.patch(
  "/:id/apaar-verify",
  requireAuth,
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const { student, institute } = await findStudentOrThrow(req.params.id);
      if (req.user.role === "student") {
        await appendAuditLog({
          actorName: req.user.name,
          actorRole: "Student",
          action: "UNAUTHORIZED_MODIFICATION_BLOCKED",
          target: `${student.name} (${maskApaarId(student.apaarId)})`,
          details: "Blocked student attempt to directly modify verification status",
          instituteId: student.instituteId,
          studentId: student.id,
          isDemo: Boolean(student.isDemo),
        });
        throw new HttpError(
          403,
          "Students cannot directly modify verification status. Institutional verification must be completed by an authorized institution officer or Platform Admin."
        );
      }
      if (student.isDemo && !isDemoEnabledNow()) {
        throw new HttpError(
          403,
          "Demo record actions are disabled in production."
        );
      }
      if (req.user.role === "institute" && institute?.status !== "approved") {
        throw new HttpError(
          403,
          "Platform Admin approval is required before updating verification simulation."
        );
      }
      const status = String(req.body?.status || "").trim();
      const correctionNote = String(req.body?.correctionNote || "").trim();

      if (
        !["Pending", "Verified", "Action Required", "Rejected"].includes(status)
      ) {
        throw new HttpError(400, "Invalid verification status");
      }

      const now = new Date().toISOString();
      const gatewayCheck = await apaarGateway.verifyApaarRecord({
        apaarId: student.apaarId,
        name: student.name,
        dob: student.dob,
      });
      const computedNote =
        status === "Action Required" || status === "Rejected"
          ? correctionNote ||
            "Verify name spelling matches Class 12 certificate & re-submit."
          : "";

      const officialStatus =
        status === "Verified"
          ? gatewayCheck.gatewayConfigured
            ? "Officially Verified"
            : "Simulated Verified"
          : status === "Pending"
            ? gatewayCheck.officialStatus
            : status;

      const nextOfficialVerification = {
        status: officialStatus,
        mode: gatewayCheck.simulated ? "SIMULATED" : "CONFIGURED_SANDBOX",
        provider: "APAAR / NAD Official API (Not Connected)",
        gatewayConfigured: Boolean(gatewayCheck.gatewayConfigured),
        checkedAt: now,
        note:
          computedNote ||
          `Official APAAR API check (${gatewayCheck.simulated ? "Demo / Simulated" : "Gateway"}): ${officialStatus}`,
      };

      const nextVerification = {
        ...student.apaarVerification,
        status:
          student.institutionVerification?.status === "Verified"
            ? "Verified"
            : status === "Verified"
              ? student.apaarVerification?.status || "Pending"
              : status,
        reviewedAt: now,
        correctionNote: computedNote,
        history: [
          {
            id: createId("avh"),
            timestamp: now,
            status,
            note:
              correctionNote ||
              `Official API Simulation status updated to ${officialStatus} (Institution check remains independent)`,
          },
          ...(student.apaarVerification?.history || []),
        ],
      };

      await Student.updateOne(
        { id: student.id },
        {
          $set: {
            apaarVerification: nextVerification,
            officialVerification: nextOfficialVerification,
          },
        }
      );

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "APAAR",
        title: `Official APAAR Simulation: ${officialStatus}`,
        message:
          computedNote ||
          `Simulated official APAAR check updated to ${officialStatus}. Institution verification status stays separate.`,
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });

      await pushStudentActivity(student.id, {
        title: `Official APAAR simulation marked ${officialStatus}`,
        detail: "Simulated APAAR API check only — does not replace official API",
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
        details: `Simulated Official APAAR status: ${officialStatus}`,
        instituteId: student.instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
      });

      res.json({
        ...nextVerification,
        officialVerification: nextOfficialVerification,
      });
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

      const fileName = sanitizeDownloadFilename(
        file ? file.originalname : body.fileName || ""
      );
      const mimeType = String(
        file ? file.mimetype : body.mimeType || ""
      ).trim();
      let validatedDataUrl = "";
      let sizeLabel = String(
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

      if (!file && body.dataUrl) {
        const checked = validateAndDecodeDataUrl(body.dataUrl, mimeType);
        validatedDataUrl = String(body.dataUrl).trim();
        sizeLabel = formatBytesLabel(checked.sizeBytes);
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
          body.previewText ||
          (student.isDemo
            ? `${type} — ${fileName} (Fictional Demo Upload)`
            : `${type} — ${fileName}`),
        dataUrl: validatedDataUrl,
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
        instituteId: student.instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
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

      const fileName = sanitizeDownloadFilename(
        file ? file.originalname : body.fileName || ""
      );
      const mimeType = String(
        file ? file.mimetype : body.mimeType || ""
      ).trim();
      let validatedDataUrl = "";
      let sizeLabel = String(
        file
          ? formatBytesLabel(file.size)
          : body.sizeLabel || existing.sizeLabel
      ).trim();

      if (!fileName || !ALLOWED_DOC_MIME_TYPES.has(mimeType)) {
        safeRemoveDiskFile(file?.path);
        throw new HttpError(400, "Only PDF, JPG, or PNG files are allowed");
      }

      if (!file && body.dataUrl) {
        const checked = validateAndDecodeDataUrl(body.dataUrl, mimeType);
        validatedDataUrl = String(body.dataUrl).trim();
        sizeLabel = formatBytesLabel(checked.sizeBytes);
      }

      const oldStoragePath = existing.storagePath;
      const updatedDoc = await Document.findOneAndUpdate(
        { id: existing.id, studentId: student.id },
        {
          $set: {
            fileName,
            mimeType,
            sizeLabel,
            dataUrl: validatedDataUrl,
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
        instituteId: student.instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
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

      const safeName = sanitizeDownloadFilename(doc.fileName);
      const isPdf = String(doc.mimeType || "").toLowerCase() === "application/pdf";
      const disposition = isPdf ? "attachment" : "inline";
      const setSafeFileHeaders = () => {
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader(
          "Content-Security-Policy",
          "sandbox; default-src 'none'; img-src 'self' data:; style-src 'none'; script-src 'none'"
        );
        res.setHeader("Content-Type", doc.mimeType);
        res.setHeader("Content-Disposition", `${disposition}; filename="${safeName}"`);
      };

      if (doc.storagePath) {
        const resolved = path.resolve(doc.storagePath);
        const uploadRoot = path.resolve(env.uploadDir);
        if (resolved.startsWith(uploadRoot + path.sep) && fs.existsSync(resolved)) {
          setSafeFileHeaders();
          return res.sendFile(resolved);
        }
      }

      if (doc.dataUrl && doc.dataUrl.includes(";base64,")) {
        const base64Part = doc.dataUrl.split(";base64,")[1];
        const buffer = Buffer.from(base64Part, "base64");
        setSafeFileHeaders();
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
        instituteId: student.instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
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
        instituteId: student.instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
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
        instituteId: student.instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
      });

      res.json(security);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
