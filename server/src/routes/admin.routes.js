import bcrypt from "bcryptjs";
import { Router } from "express";
import {
  requireAuth,
  requireRole,
  requireStudentAccess,
} from "../middleware/auth.js";
import { Announcement } from "../models/Announcement.js";
import { AuditLog } from "../models/AuditLog.js";
import { Document } from "../models/Document.js";
import { Institution } from "../models/Institution.js";
import { Notification } from "../models/Notification.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import { VerificationHistory } from "../models/VerificationHistory.js";
import {
  appendAuditLog,
  buildSourceType,
  findStudentOrThrow,
  hydrateStudents,
  stripMongoMeta,
} from "../services/studentService.js";
import { createId, isValidApaar, isValidEmail, maskApaarId } from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

router.get(
  "/dashboard",
  requireAuth,
  requireRole("admin"),
  async (_req, res, next) => {
    try {
      const [
        usersRaw,
        instRaw,
        studentDocs,
        vhRaw,
        announcementsRaw,
        auditLogsRaw,
      ] = await Promise.all([
        User.find({}).sort({ createdAt: -1 }).lean(),
        Institution.find({}).sort({ sortOrder: -1 }).lean(),
        Student.find({}).sort({ sortOrder: -1 }).lean(),
        VerificationHistory.find({}).select("studentId").lean(),
        Announcement.find({}).sort({ sortOrder: -1 }).lean(),
        AuditLog.find({}).sort({ sortOrder: -1 }).lean(),
      ]);

      const users = usersRaw.map(stripMongoMeta);
      const rawInstitutes = instRaw.map(stripMongoMeta);
      const instMap = new Map(rawInstitutes.map((i) => [i.id, i]));

      const hydratedStudents = await hydrateStudents(studentDocs, instMap);

      const apaarCounts = new Map();
      for (const s of hydratedStudents) {
        if (s.apaarId) {
          apaarCounts.set(s.apaarId, (apaarCounts.get(s.apaarId) || 0) + 1);
        }
      }

      const students = hydratedStudents.map((s) => {
        const inst = instMap.get(s.instituteId);
        return {
          ...s,
          sourceType: buildSourceType(s),
          apaarId: s.apaarId ? maskApaarId(s.apaarId) : "",
          instituteName: inst?.name || "Unknown Institute",
          instituteCode: inst?.code || "—",
          potentialDuplicate:
            Boolean(s.duplicateFlag) ||
            (s.apaarId ? (apaarCounts.get(s.apaarId) || 0) > 1 : false),
        };
      });

      const vhCountByStudent = new Map();
      for (const v of vhRaw) {
        vhCountByStudent.set(
          v.studentId,
          (vhCountByStudent.get(v.studentId) || 0) + 1
        );
      }

      const institutes = rawInstitutes.map((inst) => {
        const instStudents = students.filter((s) => s.instituteId === inst.id);
        const verificationsCount = instStudents.reduce(
          (sum, s) => sum + (vhCountByStudent.get(s.id) || 0),
          0
        );
        const docsCount = instStudents.reduce(
          (sum, s) => sum + (s.documents?.length || 0),
          0
        );
        const verifiedStudentsCount = instStudents.filter(
          (s) => s.apaarVerification?.status === "Verified"
        ).length;
        return {
          ...inst,
          studentsCount: instStudents.length,
          verifiedStudentsCount,
          verificationsCount,
          docsCount,
        };
      });

      const allDocuments = [];
      for (const s of students) {
        for (const doc of s.documents || []) {
          allDocuments.push({
            ...doc,
            studentId: s.id,
            studentName: s.name,
            enrollmentNo: s.enrollmentNo,
            course: s.course,
            branch: s.branch,
            instituteId: s.instituteId,
            instituteName: s.instituteName,
          });
        }
      }

      const verificationItems = students.map((s) => ({
        id: `av-${s.id}`,
        studentId: s.id,
        studentName: s.name,
        apaarId: s.apaarId,
        enrollmentNo: s.enrollmentNo,
        course: s.course,
        branch: s.branch,
        instituteId: s.instituteId,
        instituteName: s.instituteName,
        status: s.apaarVerification?.status || "Not Submitted",
        sourceType: s.sourceType || "Format Validation",
        submittedAt:
          s.apaarVerification?.submittedAt || "2026-12-01T10:00:00.000Z",
        reviewedAt: s.apaarVerification?.reviewedAt || null,
        correctionNote: s.apaarVerification?.correctionNote || "",
        potentialDuplicate: s.potentialDuplicate,
        history: s.apaarVerification?.history || [],
      }));

      const verifiedStudents = students.filter(
        (s) => s.apaarVerification?.status === "Verified"
      ).length;
      const pendingStudentRequests = students.filter(
        (s) => s.apaarVerification?.status === "Pending"
      ).length;
      const pendingConsentReqs = students.reduce(
        (sum, s) =>
          sum +
          (s.verificationRequests || []).filter((r) => r.status === "Pending")
            .length,
        0
      );
      const rejectedOrAction = students.filter((s) =>
        ["Rejected", "Action Required"].includes(s.apaarVerification?.status)
      ).length;
      const activeInstitutions = institutes.filter(
        (i) => i.status === "approved"
      ).length;

      const docsVerified = allDocuments.filter(
        (d) => d.status === "Verified"
      ).length;
      const docsPending = allDocuments.filter(
        (d) => d.status === "Pending Review"
      ).length;
      const docsCorrection = allDocuments.filter(
        (d) => d.status === "Correction Needed"
      ).length;

      const consentEvents = students.flatMap((s) =>
        (s.consentHistory || []).map((c) => ({
          ...c,
          studentName: s.name,
          instituteName: s.instituteName,
        }))
      );

      res.json({
        users,
        institutes,
        students,
        documents: allDocuments,
        verificationItems,
        announcements: announcementsRaw.map(stripMongoMeta),
        auditLogs: auditLogsRaw.map(stripMongoMeta),
        consentEvents,
        stats: {
          totalInstitutions: institutes.length,
          activeInstitutions,
          totalStudents: students.length,
          verifiedStudents,
          pendingRequests: pendingStudentRequests + pendingConsentReqs,
          rejectedOrActionRequired: rejectedOrAction,
          academicDocuments: allDocuments.length,
          docsVerified,
          docsPending,
          docsCorrection,
          totalUsers: users.length,
          totalInstitutes: institutes.length,
          totalVerifications: vhRaw.length,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  "/users/:userId/toggle",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const user = await User.findOne({ id: req.params.userId }).lean();
      if (!user) {
        throw new HttpError(404, "User not found");
      }
      if (user.id === req.user.id) {
        throw new HttpError(
          400,
          "You cannot suspend your own active admin account"
        );
      }

      const nextStatus = user.status === "Active" ? "Suspended" : "Active";
      const updated = await User.findOneAndUpdate(
        { id: user.id },
        { $set: { status: nextStatus } },
        { new: true }
      ).lean();

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "Admin",
        action: "USER_STATUS_CHANGED",
        target: user.email,
        details: `Set account status to ${nextStatus}`,
      });

      res.json(stripMongoMeta(updated));
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/institutions",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const payload = req.body || {};
      const name = String(payload.name || "").trim();
      const code = String(payload.code || "")
        .trim()
        .toUpperCase();
      if (!name || !code) {
        throw new HttpError(400, "Institution name and code are required");
      }

      const dup = await Institution.findOne({ code }).select("id").lean();
      if (dup) {
        throw new HttpError(409, `Institution code ${code} already exists`);
      }

      const status = ["approved", "pending", "rejected", "inactive"].includes(
        payload.status
      )
        ? payload.status
        : "pending";
      const today = new Date().toISOString().slice(0, 10);

      const createdDoc = await Institution.create({
        id: createId("inst"),
        name,
        code,
        aisheCode: String(
          payload.aisheCode ||
            `C-${Math.floor(91000 + Math.random() * 8000)}`
        ).trim(),
        address: String(payload.address || "").trim(),
        city: String(payload.city || "").trim(),
        state: String(payload.state || "").trim(),
        university: String(payload.university || "").trim(),
        affiliation: String(
          payload.affiliation || "AICTE Demo Onboarding"
        ).trim(),
        nodalOfficer: {
          name: String(payload.nodalName || "").trim(),
          designation: String(
            payload.nodalDesignation || "Nodal Officer"
          ).trim(),
          email: String(payload.nodalEmail || "").trim(),
          phone: String(payload.nodalPhone || "").trim(),
        },
        status,
        submittedAt: today,
        approvedAt: status === "approved" ? today : null,
        rejectionReason: null,
        sortOrder: Date.now(),
      });

      const newInst = stripMongoMeta(createdDoc.toObject());

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "Admin",
        action: "INSTITUTION_ONBOARDED",
        target: `${newInst.name} (${newInst.code})`,
        details: `Registered institution in ${newInst.city}, ${newInst.state} (${newInst.status})`,
      });

      res.status(201).json(newInst);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  "/institutions/:instituteId",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const inst = await Institution.findOne({
        id: req.params.instituteId,
      }).lean();
      if (!inst) {
        throw new HttpError(404, "Institution not found");
      }

      const status = String(req.body?.status || "").trim();
      const note = String(req.body?.note || "").trim();
      if (
        !["approved", "pending", "rejected", "inactive"].includes(status)
      ) {
        throw new HttpError(400, "Invalid institution status");
      }

      const approvedAt =
        status === "approved" ? new Date().toISOString().slice(0, 10) : null;
      const rejectionReason =
        note || (status === "approved" ? null : inst.rejectionReason || null);

      const updatedDoc = await Institution.findOneAndUpdate(
        { id: inst.id },
        { $set: { status, approvedAt, rejectionReason } },
        { new: true }
      ).lean();

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "Admin",
        action: "INSTITUTION_STATUS_UPDATED",
        target: `${inst.name} (${inst.code})`,
        details: `Updated institution status to ${status}${note ? ` — ${note}` : ""}`,
        instituteId: inst.id,
      });

      res.json(stripMongoMeta(updatedDoc));
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/students/:studentId/access-log",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.studentId);
      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "Admin",
        action: "STUDENT_RECORD_ACCESSED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: "Admin viewed permitted academic profile details",
      });
      res.json({ logged: true });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  "/students/:studentId/duplicate",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.studentId);
      const flagged = Boolean(req.body?.flagged);

      await Student.updateOne(
        { id: student.id },
        { $set: { duplicateFlag: flagged } }
      );

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "Admin",
        action: flagged ? "DUPLICATE_FLAGGED" : "DUPLICATE_CLEARED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: flagged
          ? "Flagged potential duplicate identifier for authorized review"
          : "Cleared duplicate flag after review",
      });

      const { student: updated } = await findStudentOrThrow(student.id);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  "/students/:studentId/status",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.studentId);
      const nextStatus = String(req.body?.status || "").trim();
      const note = String(req.body?.note || "").trim();

      if (!["Active", "Restricted", "Inactive"].includes(nextStatus)) {
        throw new HttpError(400, "Invalid record status");
      }

      await Student.updateOne(
        { id: student.id },
        { $set: { recordStatus: nextStatus } }
      );

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "Admin",
        action: "STUDENT_STATUS_UPDATED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: `Record status set to ${nextStatus}${note ? `: ${note}` : ""}`,
      });

      const { student: updated } = await findStudentOrThrow(student.id);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  }
);

// Shared by both Platform Admin & College Verification Queue
router.patch(
  "/verification/:studentId",
  requireAuth,
  requireRole("admin", "institute"),
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.studentId);
      const status = String(req.body?.status || "").trim();
      const note = String(req.body?.note || "").trim();

      if (
        !["Pending", "Verified", "Action Required", "Rejected"].includes(status)
      ) {
        throw new HttpError(400, "Invalid verification status");
      }

      if (status === "Verified" && !isValidApaar(student.apaarId)) {
        throw new HttpError(
          400,
          "Cannot verify APAAR status until a valid 12-digit APAAR ID is submitted."
        );
      }

      const now = new Date().toISOString();
      const correctionNote =
        status === "Action Required" || status === "Rejected"
          ? note || "Please verify submitted documents and APAAR details."
          : "";

      const nextVerification = {
        ...student.apaarVerification,
        status,
        reviewedAt: now,
        correctionNote,
        history: [
          {
            id: createId("avh"),
            timestamp: now,
            status,
            note:
              note ||
              `Demo / Simulated review completed by ${req.user.name || "Authorized Reviewer"}`,
          },
          ...(student.apaarVerification?.history || []),
        ],
      };

      const nextStudentStatus =
        status === "Verified"
          ? student.consentGiven
            ? "Verified"
            : "Consent Off"
          : student.status;

      await Student.updateOne(
        { id: student.id },
        {
          $set: {
            apaarVerification: nextVerification,
            status: nextStudentStatus,
          },
        }
      );

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "APAAR",
        title: `APAAR Verification: ${status} (Demo / Simulated)`,
        message:
          correctionNote ||
          `Your verification status was updated to ${status} by an authorized reviewer.`,
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "VERIFICATION_REVIEWED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: `Marked Demo / Simulated APAAR status as ${status}`,
        instituteId: student.instituteId,
        studentId: student.id,
      });

      res.json(nextVerification);
    } catch (err) {
      next(err);
    }
  }
);

// Shared by both Platform Admin & College Document Verification Queue
router.patch(
  "/documents/:studentId/:docId",
  requireAuth,
  requireRole("admin", "institute"),
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const { student } = await findStudentOrThrow(req.params.studentId);
      const doc = await Document.findOne({
        id: req.params.docId,
        studentId: student.id,
      }).lean();

      if (!doc) {
        throw new HttpError(404, "Document not found");
      }

      const status = String(req.body?.status || "").trim();
      const note = String(req.body?.note || "").trim();
      if (
        !["Verified", "Correction Needed", "Pending Review", "Rejected"].includes(
          status
        )
      ) {
        throw new HttpError(400, "Invalid document review status");
      }

      const resolvedNote =
        note ||
        (status === "Verified"
          ? "Verified by authorized reviewer"
          : status === "Rejected"
            ? "Document rejected during verification review; please upload a valid record."
            : "Document unreadable or incomplete; please re-upload.");
      const lockedByCollege = status === "Verified";

      const updatedDoc = await Document.findOneAndUpdate(
        { id: doc.id, studentId: student.id },
        { $set: { status, note: resolvedNote, lockedByCollege } },
        { new: true }
      ).lean();

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "Document",
        title: `Document ${status}: ${doc.title}`,
        message: resolvedNote,
        timestamp: new Date().toISOString(),
        read: false,
        sortOrder: Date.now(),
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "DOCUMENT_REVIEWED",
        target: `${student.name} — ${doc.title}`,
        details: `Document status set to ${status}`,
        instituteId: student.instituteId,
        studentId: student.id,
      });

      res.json(stripMongoMeta(updatedDoc));
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/announcements",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const payload = req.body || {};
      const title = String(payload.title || "").trim();
      const message = String(payload.message || "").trim();
      if (!title || !message) {
        throw new HttpError(
          400,
          "Announcement title and message are required"
        );
      }

      const targetId = payload.targetInstituteId || "all";
      const targetInst =
        targetId !== "all"
          ? await Institution.findOne({ id: targetId }).lean()
          : null;

      const totalInstitutes = await Institution.countDocuments();

      const createdDoc = await Announcement.create({
        id: createId("ann"),
        title,
        category: String(payload.category || "Guideline").trim(),
        targetInstituteId: targetInst ? targetInst.id : "all",
        targetLabel: targetInst
          ? targetInst.name
          : "All Participating Institutions",
        message,
        sentAt: new Date().toISOString(),
        sentBy: req.user.name || "Platform Admin",
        readCount: 0,
        totalRecipients: targetInst ? 1 : totalInstitutes,
        sortOrder: Date.now(),
      });

      const item = stripMongoMeta(createdDoc.toObject());

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "Admin",
        action: "ANNOUNCEMENT_SENT",
        target: item.targetLabel,
        details: `[${item.category}] ${item.title}`,
      });

      res.status(201).json(item);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/roles/assign",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const payload = req.body || {};
      const name = String(payload.name || "").trim();
      const email = String(payload.email || "")
        .trim()
        .toLowerCase();
      const role = ["institute", "admin", "aicte"].includes(payload.role)
        ? payload.role
        : "institute";
      const password = String(payload.password || "demo123");

      if (!name || !isValidEmail(email)) {
        throw new HttpError(
          400,
          "Administrator name and valid email are required"
        );
      }
      if (password.length < 4) {
        throw new HttpError(
          400,
          "Temporary passcode must be at least 4 characters"
        );
      }

      const existing = await User.findOne({ email }).select("id").lean();
      if (existing) {
        throw new HttpError(409, "A user account with this email already exists");
      }

      const instituteId =
        role === "institute" ? payload.instituteId || "inst-1" : null;
      if (instituteId) {
        const instExists = await Institution.findOne({ id: instituteId })
          .select("id")
          .lean();
        if (!instExists) {
          throw new HttpError(404, "Assigned institution not found");
        }
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const createdDoc = await User.create({
        id: createId("usr"),
        name,
        email,
        passwordHash,
        role,
        instituteId,
        studentId: null,
        status: "Active",
        lastLogin: null,
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "Admin",
        action: "ROLE_USER_ASSIGNED",
        target: `${name} (${role})`,
        details: `Assigned ${role} account ${email}`,
      });

      res.status(201).json(stripMongoMeta(createdDoc.toObject()));
    } catch (err) {
      next(err);
    }
  }
);

// Shared by both Platform Admin & College Analytics CSV/PDF exports
router.post(
  "/exports/log",
  requireAuth,
  requireRole("admin", "institute"),
  async (req, res, next) => {
    try {
      const format = String(req.body?.format || "CSV").trim();
      const reportTitle = String(
        req.body?.reportTitle || "Summary Report"
      ).trim();

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "REPORT_EXPORTED",
        target: reportTitle,
        details: `Exported permitted summary report (${format})`,
      });

      res.json({ logged: true });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
