import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { Institution } from "../models/Institution.js";
import { Student } from "../models/Student.js";
import { VerificationHistory } from "../models/VerificationHistory.js";
import { VerificationToken } from "../models/VerificationToken.js";
import {
  buildPublicVerifiedAcademicFields,
  generateSecureVerificationToken,
  isValidVerificationTokenFormat,
  revokeActiveStudentTokens,
} from "../services/integrityService.js";
import {
  appendAuditLog,
  isStudentQrEligible,
  pushStudentAccessActivity,
  pushStudentActivity,
  stripMongoMeta,
} from "../services/studentService.js";
import {
  calculateCgpa,
  createId,
  maskApaarId,
  maskVerificationToken,
} from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

const verifyPublicLimiter = createRateLimiter({
  keyPrefix: "verify-public-qr",
  windowMs: 15 * 60 * 1000,
  max: 120,
  message: "Too many QR verification attempts. Please wait and try again.",
});

function setNoCacheHeaders(res) {
  res.set({
    "Cache-Control":
      "no-store, no-cache, must-revalidate, proxy-revalidate, private",
    Pragma: "no-cache",
    Expires: "0",
    "Surrogate-Control": "no-store",
  });
}

async function recordBlockedVerificationAttempt({
  student,
  token,
  outcome,
  auditDetails,
}) {
  const now = new Date().toISOString();
  const maskedToken = maskVerificationToken(token);
  if (student?.id) {
    await VerificationHistory.create({
      id: createId("vh"),
      studentId: student.id,
      token: maskedToken,
      verifiedAt: now,
      verifierLabel: "Public QR Verification",
      outcome,
      sortOrder: Date.now(),
    });
  }
  await appendAuditLog({
    actorName: "Public Verifier",
    actorRole: "Verifier",
    action: "VERIFY_BLOCKED",
    target: student
      ? `${student.name} (${maskApaarId(student.apaarId)})`
      : `Token ${maskedToken}`,
    details: auditDetails,
    instituteId: student?.instituteId || null,
    studentId: student?.id || null,
    isDemo: Boolean(student?.isDemo),
  });
}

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
      if (req.user.role === "institute" && institute?.status !== "approved") {
        throw new HttpError(
          403,
          "Platform Admin approval is required before generating student QR passes."
        );
      }

      const eligibility = isStudentQrEligible(student, institute);
      if (!eligibility.eligible) {
        throw new HttpError(403, eligibility.reason);
      }

      const actorRoleLabel =
        req.user.role === "institute"
          ? "Institute"
          : req.user.role.toUpperCase();
      const revokedPrev = await revokeActiveStudentTokens({
        studentId: student.id,
        actorName: req.user.name,
        actorRole: actorRoleLabel,
        reason: "Superseded by regenerated QR verification pass",
      });
      if (revokedPrev.modifiedCount > 0) {
        await appendAuditLog({
          actorName: req.user.name,
          actorRole: actorRoleLabel,
          action: "QR_REVOKED",
          target: `${student.name} (${maskApaarId(student.apaarId)})`,
          details: `Revoked ${revokedPrev.modifiedCount} previous active QR token(s) on QR regeneration`,
          instituteId: student.instituteId,
          studentId: student.id,
          isDemo: Boolean(student.isDemo),
        });
      }

      const token = generateSecureVerificationToken();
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
        actorRole: actorRoleLabel,
        action: "QR_GENERATED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: `Generated high-entropy verification token (${maskVerificationToken(token)})`,
        instituteId: student.instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
      });

      res.status(201).json({
        token,
        studentId: student.id,
        createdAt,
        expiresAt,
        revoked: false,
        revokedPreviousCount: revokedPrev.modifiedCount,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Public verification endpoint (consent-first, anti-cache, rate-limited, always audited)
router.get("/:token", verifyPublicLimiter, async (req, res, next) => {
  try {
    setNoCacheHeaders(res);

    const token = String(req.params.token || "").trim();
    const maskedToken = maskVerificationToken(token);

    if (!isValidVerificationTokenFormat(token)) {
      await recordBlockedVerificationAttempt({
        student: null,
        token: token ? maskedToken : "malformed",
        outcome: "Blocked (Invalid Token Format)",
        auditDetails: "Verification rejected due to malformed or tampered token format",
      });
      throw new HttpError(404, "Verification Failed: Invalid or tampered link");
    }

    const tokenRecord = await VerificationToken.findOne({ token }).lean();
    if (!tokenRecord) {
      await recordBlockedVerificationAttempt({
        student: null,
        token: maskedToken,
        outcome: "Blocked (Unknown Token)",
        auditDetails: `Verification rejected: unrecognized token (${maskedToken})`,
      });
      throw new HttpError(404, "Verification Failed: Invalid or expired link");
    }

    const student = await Student.findOne({ id: tokenRecord.studentId }).lean();
    const instDoc = student?.instituteId
      ? await Institution.findOne({ id: student.instituteId }).lean()
      : null;
    const institute = stripMongoMeta(instDoc);

    if (tokenRecord.revoked) {
      await recordBlockedVerificationAttempt({
        student,
        token: maskedToken,
        outcome: "Blocked (Revoked Token)",
        auditDetails: `Verification blocked: QR token (${maskedToken}) is revoked (${tokenRecord.revokeReason || "superseded or reset"})`,
      });
      throw new HttpError(
        410,
        "Verification Failed: This QR token has been revoked"
      );
    }

    if (new Date(tokenRecord.expiresAt) < new Date()) {
      await recordBlockedVerificationAttempt({
        student,
        token: maskedToken,
        outcome: "Blocked (Expired Token)",
        auditDetails: `Verification blocked: QR token (${maskedToken}) expired at ${tokenRecord.expiresAt}`,
      });
      throw new HttpError(410, "Verification Failed: QR token has expired");
    }

    if (!student) {
      throw new HttpError(404, "Verification Failed: Invalid or expired link");
    }

    if (institute && institute.status !== "approved") {
      await recordBlockedVerificationAttempt({
        student,
        token: maskedToken,
        outcome: "Blocked (Institute Unapproved)",
        auditDetails: `Verification blocked: institution status is ${institute.status}`,
      });
      throw new HttpError(
        403,
        "Verification Failed: Institute accreditation is not active"
      );
    }

    const eligibility = isStudentQrEligible(student, institute);
    if (!eligibility.eligible) {
      const isIdentityMismatch =
        eligibility.reason.toLowerCase().includes("changed") ||
        eligibility.reason.toLowerCase().includes("snapshot") ||
        eligibility.reason.toLowerCase().includes("re-verification");
      await recordBlockedVerificationAttempt({
        student,
        token: maskedToken,
        outcome: isIdentityMismatch
          ? "Blocked (Re-verification Required)"
          : "Blocked (Verification Required)",
        auditDetails: `Verification blocked: ${eligibility.reason}`,
      });
      throw new HttpError(403, `Verification Failed: ${eligibility.reason}`);
    }

    if (!student.consentGiven) {
      await recordBlockedVerificationAttempt({
        student,
        token: maskedToken,
        outcome: "Blocked (Consent Off)",
        auditDetails: "Verification blocked because student consent is turned OFF",
      });
      throw new HttpError(
        403,
        "Verification Failed: Student consent has been withdrawn"
      );
    }

    const verifiedAt = new Date().toISOString();
    const records = await AcademicRecord.find({ studentId: student.id })
      .sort({ sortOrder: 1 })
      .lean();

    await VerificationHistory.create({
      id: createId("vh"),
      studentId: student.id,
      token: maskedToken,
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
      details: `Verified via token (${maskedToken})`,
      instituteId: student.instituteId,
      studentId: student.id,
      isDemo: Boolean(student.isDemo),
    });
    await pushStudentActivity(student.id, {
      title: "Public QR verification completed",
      detail: `Credential verified via (${maskedToken})`,
      type: "verify",
    });
    await pushStudentAccessActivity(student.id, {
      device: "Public QR Verify Scan",
      location: "External Verifier",
      status: "Consent Verified",
    });

    const totalCredits = records.reduce(
      (acc, r) => acc + Number(r.credits || 0),
      0
    );
    const avgSgpa =
      records.length > 0
        ? calculateCgpa(records, institute?.gradingConfig)
        : "N/A";
    const failedSemesters = records.filter((r) => r.result === "Fail").length;
    const amendedRecords = records
      .filter((r) => Boolean(r.lastEditedAt))
      .sort((a, b) =>
        String(b.lastEditedAt).localeCompare(String(a.lastEditedAt))
      );
    const latestAmended = amendedRecords[0] || null;

    const verifiedPublic = buildPublicVerifiedAcademicFields(student, institute);

    res.json({
      valid: true,
      isDemo: Boolean(student.isDemo),
      verificationMode:
        student.officialVerification?.mode === "CONFIGURED_SANDBOX"
          ? "SANDBOX"
          : student.isDemo
            ? "DEMO_SIMULATED"
            : "INSTITUTION_ONLY",
      name: verifiedPublic.name,
      apaarId: verifiedPublic.apaarMasked,
      course: verifiedPublic.course || "Not Provided",
      branch: verifiedPublic.branch || "Not Provided",
      enrollmentNo: verifiedPublic.enrollmentNo || "",
      admissionYear: verifiedPublic.admissionYear || Number(student.admissionYear),
      university: verifiedPublic.university || "",
      institute:
        verifiedPublic.instituteName ||
        institute?.name ||
        (student.institutionLinkStatus === "pending_approval"
          ? "Institution Link Pending"
          : "Institution Not Linked"),
      instituteCode: institute?.code || "UNLINKED",
      institutionVerifiedAt: verifiedPublic.verifiedAt,
      institutionVerifiedBy: verifiedPublic.verifiedBy,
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
      officialNadStatus: "Not Connected (Simulation Only)",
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
        ? "Data shared with student's consent · Demo / Simulated Official APAAR Verification (Official APAAR, NAD & AICTE APIs Not Connected)"
        : "Data shared with student's consent · Approved Institutional Record Only (Official APAAR, NAD & AICTE APIs Not Connected)",
    });
  } catch (err) {
    next(err);
  }
});

export default router;
