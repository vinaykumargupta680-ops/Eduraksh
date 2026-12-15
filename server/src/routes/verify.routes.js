import crypto from "node:crypto";
import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { Institution } from "../models/Institution.js";
import { Student } from "../models/Student.js";
import { VerificationHistory } from "../models/VerificationHistory.js";
import { VerificationToken } from "../models/VerificationToken.js";
import {
  appendAuditLog,
  isStudentQrEligible,
  pushStudentAccessActivity,
  pushStudentActivity,
  stripMongoMeta,
} from "../services/studentService.js";
import { createId, maskApaarId } from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

router.post(
  "/generate",
  requireAuth,
  requireRole("student", "institute", "admin"),
  async (req, res, next) => {
    try {
      const studentId = String(req.body?.studentId || "").trim();
      if (!studentId) {
        throw new HttpError(400, "studentId is required");
      }

      const student = await Student.findOne({ id: studentId }).lean();
      if (!student) {
        throw new HttpError(404, "Student not found");
      }

      if (req.user.role === "student" && req.user.studentId !== student.id) {
        throw new HttpError(
          403,
          "Forbidden: cannot generate token for another student"
        );
      }
      if (
        req.user.role === "institute" &&
        student.instituteId !== req.user.instituteId
      ) {
        throw new HttpError(
          403,
          "Forbidden: student belongs to a different institution"
        );
      }

      const instDoc = student.instituteId
        ? await Institution.findOne({ id: student.instituteId }).lean()
        : null;
      const institute = stripMongoMeta(instDoc);
      const eligibility = isStudentQrEligible(student, institute);
      if (!eligibility.eligible) {
        throw new HttpError(403, eligibility.reason);
      }

      const shortId = student.id.replace(/^stu-/, "").slice(0, 8);
      const token = `er-${shortId}-${crypto.randomBytes(3).toString("hex")}`;
      const createdAt = new Date().toISOString();
      const expiresAt = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
      ).toISOString();

      await VerificationToken.create({
        token,
        studentId: student.id,
        createdAt,
        expiresAt,
        revoked: false,
        sortOrder: Date.now(),
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole:
          req.user.role === "institute"
            ? "Institute"
            : req.user.role.toUpperCase(),
        action: "QR_GENERATED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: `Generated verification token ${token}`,
        instituteId: student.instituteId,
        studentId: student.id,
      });

      res.status(201).json({
        token,
        studentId: student.id,
        createdAt,
        expiresAt,
        revoked: false,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Public verification endpoint (consent-first, no auth required)
router.get("/:token", async (req, res, next) => {
  try {
    const token = String(req.params.token || "").trim();
    const recordHistory = req.query.recordHistory !== "false";

    const tokenRecord = await VerificationToken.findOne({ token }).lean();
    if (!tokenRecord) {
      throw new HttpError(404, "Verification Failed: Invalid or expired link");
    }

    if (tokenRecord.revoked || new Date(tokenRecord.expiresAt) < new Date()) {
      throw new HttpError(410, "Verification Failed: Invalid or expired link");
    }

    const student = await Student.findOne({ id: tokenRecord.studentId }).lean();
    if (!student) {
      throw new HttpError(404, "Verification Failed: Invalid or expired link");
    }

    const instDoc = await Institution.findOne({ id: student.instituteId }).lean();
    const institute = stripMongoMeta(instDoc);

    if (institute && institute.status !== "approved") {
      throw new HttpError(
        403,
        "Verification Failed: Institute accreditation is not active"
      );
    }

    const eligibility = isStudentQrEligible(student, institute);
    if (!eligibility.eligible) {
      throw new HttpError(403, `Verification Failed: ${eligibility.reason}`);
    }

    if (!student.consentGiven) {
      if (recordHistory) {
        const now = new Date().toISOString();
        await VerificationHistory.create({
          id: createId("vh"),
          studentId: student.id,
          token,
          verifiedAt: now,
          verifierLabel: "Public QR Verification",
          outcome: "Blocked (Consent Off)",
          sortOrder: Date.now(),
        });
        await appendAuditLog({
          actorName: "Public Verifier",
          actorRole: "Verifier",
          action: "VERIFY_BLOCKED",
          target: `${student.name} (${maskApaarId(student.apaarId)})`,
          details: "Verification blocked because student consent is turned OFF",
          instituteId: student.instituteId,
          studentId: student.id,
          isDemo: Boolean(student.isDemo),
        });
      }
      throw new HttpError(
        403,
        "Verification Failed: Student consent has been withdrawn"
      );
    }

    const verifiedAt = new Date().toISOString();
    const records = await AcademicRecord.find({ studentId: student.id })
      .sort({ sortOrder: 1 })
      .lean();

    if (recordHistory) {
      await VerificationHistory.create({
        id: createId("vh"),
        studentId: student.id,
        token,
        verifiedAt,
        verifierLabel: "Public QR Verification",
        outcome: "Verified",
        sortOrder: Date.now(),
      });
      await appendAuditLog({
        actorName: "Public Verifier",
        actorRole: "Verifier",
        action: "VERIFY_SUCCESS",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: `Verified via token ${token}`,
        instituteId: student.instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
      });
      await pushStudentActivity(student.id, {
        title: "Public QR verification completed",
        detail: `Credential verified via ${token}`,
        type: "verify",
      });
      await pushStudentAccessActivity(student.id, {
        device: "Public QR Verify Scan",
        location: "External Verifier",
        status: "Consent Verified",
      });
    }

    const totalCredits = records.reduce(
      (acc, r) => acc + Number(r.credits || 0),
      0
    );
    const avgSgpa =
      records.length > 0
        ? (
            records.reduce((acc, r) => acc + Number(r.sgpa || 0), 0) /
            records.length
          ).toFixed(2)
        : "N/A";
    const failedSemesters = records.filter((r) => r.result === "Fail").length;
    const amendedRecords = records
      .filter((r) => Boolean(r.lastEditedAt))
      .sort((a, b) =>
        String(b.lastEditedAt).localeCompare(String(a.lastEditedAt))
      );
    const latestAmended = amendedRecords[0] || null;

    res.json({
      valid: true,
      isDemo: Boolean(student.isDemo),
      verificationMode:
        student.officialVerification?.mode === "CONFIGURED_SANDBOX"
          ? "SANDBOX"
          : student.isDemo
            ? "DEMO_SIMULATED"
            : "INSTITUTION_ONLY",
      name: student.name,
      apaarId: maskApaarId(student.apaarId),
      course: student.course || "Not Provided",
      branch: student.branch || "Not Provided",
      admissionYear: Number(student.admissionYear),
      institute:
        institute?.name ||
        (student.institutionLinkStatus === "pending_approval"
          ? "Institution Link Pending"
          : "Institution Not Linked"),
      instituteCode: institute?.code || "UNLINKED",
      verifiedAt,
      semestersCompleted: records.length,
      totalCredits,
      cgpa: avgSgpa,
      failedSemesters,
      apaarVerificationStatus:
        student.institutionVerification?.status ||
        student.apaarVerification?.status ||
        "Not Submitted",
      institutionVerificationStatus:
        student.institutionVerification?.status ||
        student.apaarVerification?.status ||
        "Not Submitted",
      officialApaarStatus:
        student.officialVerification?.status || "Not Connected (Simulation Only)",
      officialApaarMode: student.officialVerification?.mode || "SIMULATED",
      aicteStatus: institute
        ? institute.status === "approved"
          ? "Platform Admin Approved"
          : institute.status
        : "Institution Not Linked",
      officialAicteStatus:
        institute?.aicteVerification?.status || "Not Connected (Simulation Only)",
      hasAmendedRecords: amendedRecords.length > 0,
      lastRecordAmendedAt: latestAmended?.lastEditedAt || null,
      recordAmendmentSummary: latestAmended
        ? `${latestAmended.semester} updated (${latestAmended.correctionReason || "Academic revision"})`
        : "",
      consentNote: student.isDemo
        ? "Data shared with student's consent · Demo / Simulated Official APAAR Verification"
        : "Data shared with student's consent · Institution Verified Record (Official APAAR & AICTE APIs Not Connected)",
    });
  } catch (err) {
    next(err);
  }
});

export default router;
