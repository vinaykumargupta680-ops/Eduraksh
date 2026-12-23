import bcrypt from "bcryptjs";
import { Router } from "express";
import {
  requireAuth,
  requireExactRole,
  requireRole,
  requireStudentAccess,
} from "../middleware/auth.js";
import { Announcement } from "../models/Announcement.js";
import { AuditLog } from "../models/AuditLog.js";
import { Document } from "../models/Document.js";
import { Institution } from "../models/Institution.js";
import { Notification } from "../models/Notification.js";
import { ProfileCorrectionRequest } from "../models/ProfileCorrectionRequest.js";
import { Student } from "../models/Student.js";
import {
  buildVerifiedSnapshot,
  revokeActiveStudentTokens,
} from "../services/integrityService.js";
import { User } from "../models/User.js";
import { VerificationHistory } from "../models/VerificationHistory.js";
import {
  appendAuditLog,
  buildMonthlyTrendCounts,
  buildSourceType,
  findStudentOrThrow,
  hydrateStudents,
  stripMongoMeta,
} from "../services/studentService.js";
import {
  classifyAuditLogPartition,
  matchesRecordDatasetScope,
  normalizeDatasetScope,
  resolveEffectiveDatasetScopeMatch,
  summarizeDatasetBreakdown,
} from "../services/datasetScopeService.js";
import {
  aicteRegistry,
  apaarGateway,
  getIntegrationStatus,
} from "../integrations/index.js";
import { createId, isValidApaar, isValidEmail, maskApaarId } from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

router.get(
  "/dashboard",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const scope = normalizeDatasetScope(req.query.scope);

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
        VerificationHistory.find({}).select("studentId verifiedAt").lean(),
        Announcement.find({}).sort({ sortOrder: -1 }).lean(),
        AuditLog.find({}).sort({ sortOrder: -1 }).lean(),
      ]);

      const datasetBreakdown = summarizeDatasetBreakdown({
        students: studentDocs,
        institutions: instRaw,
        users: usersRaw,
      });

      const demoStudentIds = new Set(
        studentDocs.filter((s) => s.isDemo || s.dataOrigin === "demo").map((s) => s.id)
      );
      const demoInstituteIds = new Set(
        instRaw.filter((i) => i.isDemo || i.dataOrigin === "demo").map((i) => i.id)
      );

      const matchesScope = (item) => matchesRecordDatasetScope(item, scope);
      const userByStudentId = new Map();
      for (const u of usersRaw) {
        if (u?.studentId) userByStudentId.set(u.studentId, u);
      }
      const getUserOrLogPartition = (item) => {
        if (item?.isDemo || item?.dataOrigin === "demo") return "demo";
        const linkedSynthetic =
          item?.dataOrigin === "synthetic_test" ||
          (item?.studentId &&
            datasetBreakdown.syntheticStudentIds.has(item.studentId)) ||
          (item?.instituteId &&
            datasetBreakdown.syntheticInstituteIds.has(item.instituteId));
        return linkedSynthetic ? "synthetic_test" : "real";
      };
      const getAuditPartition = (log) =>
        classifyAuditLogPartition(log, {
          syntheticStudentIds: datasetBreakdown.syntheticStudentIds,
          syntheticInstituteIds: datasetBreakdown.syntheticInstituteIds,
          demoStudentIds,
          demoInstituteIds,
        });
      const matchesUserScope = (item) =>
        scope === "all" || getUserOrLogPartition(item) === scope;
      const matchesAuditScope = (log) => {
        const part = getAuditPartition(log);
        if (scope === "all") return true;
        return part === scope;
      };

      const allUsers = usersRaw.map((u) => ({
        ...stripMongoMeta(u),
        isDemo: Boolean(u.isDemo),
      }));
      const allInstitutesRaw = instRaw.map((i) => ({
        ...stripMongoMeta(i),
        isDemo: Boolean(i.isDemo),
      }));
      const instMap = new Map(allInstitutesRaw.map((i) => [i.id, i]));

      const allHydratedStudents = await hydrateStudents(studentDocs, instMap);

      const apaarCounts = new Map();
      for (const s of allHydratedStudents) {
        if (s.apaarId) {
          apaarCounts.set(s.apaarId, (apaarCounts.get(s.apaarId) || 0) + 1);
        }
      }

      const allStudents = allHydratedStudents.map((s) => {
        const inst = instMap.get(s.instituteId);
        const sanitizedDocs = (s.documents || []).map((doc) => {
          const d = { ...doc };
          delete d.dataUrl;
          delete d.storagePath;
          return d;
        });
        const cleanStudent = {
          ...s,
          documents: sanitizedDocs,
          sourceType: buildSourceType(s),
          apaarId: s.apaarId ? maskApaarId(s.apaarId) : "",
          instituteName:
            inst?.name ||
            (s.institutionLinkStatus === "pending_approval"
              ? "Institution Link Pending"
              : "Institution Not Linked"),
          instituteCode: inst?.code || "—",
          potentialDuplicate:
            Boolean(s.duplicateFlag) ||
            (s.apaarId ? (apaarCounts.get(s.apaarId) || 0) > 1 : false),
        };
        delete cleanStudent.dob;
        delete cleanStudent.mobile;
        delete cleanStudent.photoUrl;
        delete cleanStudent.security;
        return cleanStudent;
      });

      const users = allUsers.filter(matchesUserScope);
      const students = allStudents.filter((s) =>
        resolveEffectiveDatasetScopeMatch(
          s,
          scope,
          instMap.get(s.instituteId),
          userByStudentId.get(s.id)
        )
      );
      const scopedStudentIds = new Set(students.map((s) => s.id));
      const scopedVh = vhRaw.filter((v) => scopedStudentIds.has(v.studentId));

      const vhCountByStudent = new Map();
      for (const v of scopedVh) {
        vhCountByStudent.set(
          v.studentId,
          (vhCountByStudent.get(v.studentId) || 0) + 1
        );
      }

      const institutes = allInstitutesRaw
        .filter(matchesScope)
        .map((inst) => {
          const instStudents = allStudents.filter(
            (s) => s.instituteId === inst.id
          );
          const verificationsCount = instStudents.reduce(
            (sum, s) => sum + (vhCountByStudent.get(s.id) || 0),
            0
          );
          const docsCount = instStudents.reduce(
            (sum, s) => sum + (s.documents?.length || 0),
            0
          );
          const verifiedStudentsCount = instStudents.filter(
            (s) =>
              (s.institutionVerification?.status ||
                s.apaarVerification?.status) === "Verified"
          ).length;
          return {
            ...inst,
            isDemo: Boolean(inst.isDemo),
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
            isDemo: Boolean(s.isDemo),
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
        isDemo: Boolean(s.isDemo),
        status:
          s.institutionVerification?.status ||
          s.apaarVerification?.status ||
          "Not Submitted",
        institutionVerification: s.institutionVerification,
        officialVerification: s.officialVerification,
        sourceType: s.sourceType || "Format Validation",
        submittedAt: s.apaarVerification?.submittedAt || null,
        reviewedAt:
          s.institutionVerification?.verifiedAt ||
          s.apaarVerification?.reviewedAt ||
          null,
        correctionNote:
          s.institutionVerification?.note ||
          s.apaarVerification?.correctionNote ||
          "",
        potentialDuplicate: s.potentialDuplicate,
        history: s.apaarVerification?.history || [],
      }));

      const verifiedStudents = students.filter(
        (s) =>
          (s.institutionVerification?.status ||
            s.apaarVerification?.status) === "Verified"
      ).length;
      const pendingStudentRequests = students.filter(
        (s) =>
          (s.institutionVerification?.status ||
            s.apaarVerification?.status) === "Pending"
      ).length;
      const pendingConsentReqs = students.reduce(
        (sum, s) =>
          sum +
          (s.verificationRequests || []).filter((r) => r.status === "Pending")
            .length,
        0
      );
      const rejectedOrAction = students.filter((s) =>
        ["Rejected", "Action Required"].includes(
          s.institutionVerification?.status || s.apaarVerification?.status
        )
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

      const announcements = announcementsRaw
        .map((a) => ({ ...stripMongoMeta(a), isDemo: Boolean(a.isDemo) }))
        .filter(matchesScope);
      const auditLogs = auditLogsRaw
        .map((l) => ({
          ...stripMongoMeta(l),
          isDemo: Boolean(l.isDemo),
          resolvedAuditScope: getAuditPartition(l),
        }))
        .filter(matchesAuditScope);
      const globalAuditLogs = auditLogsRaw
        .map((l) => ({
          ...stripMongoMeta(l),
          isDemo: Boolean(l.isDemo),
          resolvedAuditScope: getAuditPartition(l),
        }))
        .filter((l) => l.resolvedAuditScope === "platform_global");
      const monthlyVerificationTrend = buildMonthlyTrendCounts(
        scopedVh,
        (v) => v.verifiedAt,
        5
      ).map((b) => ({ month: b.month, verifications: b.count }));

      const correctionReqsRaw = await ProfileCorrectionRequest.find({
        studentId: { $in: Array.from(scopedStudentIds) },
      })
        .sort({ sortOrder: -1 })
        .lean();
      const correctionRequests = correctionReqsRaw.map(stripMongoMeta);

      res.json({
        scope,
        users,
        institutes,
        students,
        documents: allDocuments,
        verificationItems,
        correctionRequests,
        announcements,
        auditLogs,
        globalAuditLogs,
        consentEvents,
        integrations: getIntegrationStatus(),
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
          totalVerifications: scopedVh.length,
          monthlyVerificationTrend,
          realUsers: allUsers.filter((u) => getUserOrLogPartition(u) === "real")
            .length,
          syntheticTestUsers: allUsers.filter(
            (u) => getUserOrLogPartition(u) === "synthetic_test"
          ).length,
          demoUsers: allUsers.filter((u) => getUserOrLogPartition(u) === "demo")
            .length,
          realInstitutions: datasetBreakdown.institutions.monitoredReal,
          registeredInstitutions: datasetBreakdown.institutions.registered,
          uncertainInstitutions: datasetBreakdown.institutions.uncertain,
          syntheticTestInstitutions:
            datasetBreakdown.institutions.syntheticTest,
          demoInstitutions: datasetBreakdown.institutions.demo,
          realStudents: datasetBreakdown.students.monitoredReal,
          registeredStudents: datasetBreakdown.students.registered,
          uncertainStudents: datasetBreakdown.students.uncertain,
          syntheticTestStudents: datasetBreakdown.students.syntheticTest,
          demoStudents: datasetBreakdown.students.demo,
          datasetBreakdown: {
            students: datasetBreakdown.students,
            institutions: datasetBreakdown.institutions,
          },
          realAuditLogs: auditLogsRaw.filter(
            (l) => getAuditPartition(l) === "real"
          ).length,
          globalAuditLogs: globalAuditLogs.length,
          demoAuditLogs: auditLogsRaw.filter(
            (l) => getAuditPartition(l) === "demo"
          ).length,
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

      const aisheCode = String(
        payload.aisheCode ||
          `C-${Math.floor(91000 + Math.random() * 8000)}`
      ).trim();
      const aicteCheck = await aicteRegistry.verifyInstitutionAffiliation({
        name,
        code,
        aisheCode,
      });

      const createdDoc = await Institution.create({
        id: createId("inst"),
        name,
        code,
        aisheCode,
        address: String(payload.address || "").trim(),
        city: String(payload.city || "").trim(),
        state: String(payload.state || "").trim(),
        university: String(payload.university || "").trim(),
        affiliation: String(
          payload.affiliation || "AICTE Local Onboarding Registry"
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
        isDemo: false,
        aicteVerification: {
          status: aicteCheck.officialAicteStatus,
          mode: aicteCheck.simulated ? "SIMULATED" : "CONFIGURED_SANDBOX",
          aisheVerified: Boolean(aicteCheck.aisheVerified),
          checkedAt: aicteCheck.checkedAt,
          note: aicteCheck.note,
        },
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
        isDemo: Boolean(inst.isDemo),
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

      const isRestricted = nextStatus === "Restricted" || nextStatus === "Inactive";
      await Student.updateOne(
        { id: student.id },
        {
          $set: {
            recordStatus: nextStatus,
            ...(isRestricted ? { consentGiven: false } : {}),
          },
        }
      );

      if (isRestricted) {
        const rev = await revokeActiveStudentTokens({
          studentId: student.id,
          actorName: req.user.name,
          actorRole: "Admin",
          reason: `Academic record status set to ${nextStatus}`,
        });
        if (rev.modifiedCount > 0) {
          await appendAuditLog({
            actorName: req.user.name,
            actorRole: "Admin",
            action: "QR_REVOKED",
            target: `${student.name} (${maskApaarId(student.apaarId)})`,
            details: `Revoked ${rev.modifiedCount} active QR token(s) because recordStatus set to ${nextStatus}`,
            instituteId: student.instituteId,
            studentId: student.id,
            isDemo: Boolean(student.isDemo),
          });
        }
      }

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
      const { student, institute } = await findStudentOrThrow(req.params.studentId);
      if (req.user.role === "institute" && institute?.status !== "approved") {
        throw new HttpError(
          403,
          "Platform Admin approval is required before verifying student records."
        );
      }
      const status = String(req.body?.status || "").trim();
      const note = String(req.body?.note || "").trim();
      const track = String(req.body?.track || "institution")
        .trim()
        .toLowerCase();

      if (
        !["Pending", "Verified", "Action Required", "Rejected"].includes(status)
      ) {
        throw new HttpError(400, "Invalid verification status");
      }

      const isInstitutionTrack = track === "institution" || track === "both";
      if (
        isInstitutionTrack &&
        status === "Verified" &&
        !student.isDemo &&
        (!student.instituteId ||
          student.institutionLinkStatus !== "linked" ||
          !institute ||
          institute.status !== "approved")
      ) {
        throw new HttpError(
          400,
          "Student must be actively linked to an approved institution before verification can be marked Verified."
        );
      }

      if (isInstitutionTrack && status === "Verified" && !isValidApaar(student.apaarId)) {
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

      let nextInstitutionVerification = student.institutionVerification || {
        status: student.apaarVerification?.status || "Not Submitted",
        verifiedBy: null,
        verifiedAt: null,
        note: "",
      };
      let nextOfficialVerification = student.officialVerification || {
        status: "Not Connected (Simulation Only)",
        mode: "SIMULATED",
        provider: "APAAR / NAD Official API (Not Connected)",
        gatewayConfigured: false,
        checkedAt: null,
        note: "",
      };

      if (track === "institution" || track === "both") {
        nextInstitutionVerification = {
          status,
          verifiedBy:
            status === "Verified"
              ? `${req.user.name} (${req.user.role === "admin" ? "Platform Admin" : institute?.name || "Institution"})`
              : null,
          verifiedAt: now,
          note:
            correctionNote ||
            note ||
            (status === "Verified"
              ? "Verified at institution level."
              : `Institution verification status set to ${status}`),
        };
      }

      if (track === "official_simulated" || track === "both") {
        const gatewayCheck = await apaarGateway.verifyApaarRecord({
          apaarId: student.apaarId,
          name: student.name,
          dob: student.dob,
        });
        const officialStatus =
          status === "Verified"
            ? gatewayCheck.gatewayConfigured
              ? "Officially Verified"
              : "Simulated Verified"
            : status === "Pending"
              ? gatewayCheck.officialStatus
              : status;
        nextOfficialVerification = {
          status: officialStatus,
          mode: gatewayCheck.simulated ? "SIMULATED" : "CONFIGURED_SANDBOX",
          provider: "APAAR / NAD Official API (Not Connected)",
          gatewayConfigured: Boolean(gatewayCheck.gatewayConfigured),
          checkedAt: now,
          note:
            note ||
            `Official APAAR API check (${gatewayCheck.simulated ? "Simulated" : "Gateway"}): ${officialStatus}`,
        };
      }

      const nextVerification = {
        ...student.apaarVerification,
        status: nextInstitutionVerification.status || status,
        reviewedAt: now,
        correctionNote,
        history: [
          {
            id: createId("avh"),
            timestamp: now,
            status,
            note:
              note ||
              `${track === "official_simulated" ? "Official APAAR Simulation" : "Institution Review"} updated to ${status} by ${req.user.name || "Authorized Reviewer"}`,
          },
          ...(student.apaarVerification?.history || []),
        ],
      };

      const nextStudentStatus =
        nextInstitutionVerification.status === "Verified"
          ? student.consentGiven
            ? "Verified"
            : "Consent Off"
          : "Active";

      let nextSnapshot = student.verifiedSnapshot || null;
      const updatePayload = {
        apaarVerification: nextVerification,
        institutionVerification: nextInstitutionVerification,
        officialVerification: nextOfficialVerification,
        status: nextStudentStatus,
      };

      if (isInstitutionTrack) {
        if (nextInstitutionVerification.status === "Verified") {
          nextSnapshot = buildVerifiedSnapshot(
            student,
            institute,
            nextInstitutionVerification.verifiedBy,
            now
          );
          updatePayload.verifiedSnapshot = nextSnapshot;
        } else {
          nextSnapshot = null;
          updatePayload.verifiedSnapshot = null;
          updatePayload.consentGiven = false;
        }
      }

      await Student.updateOne(
        { id: student.id },
        {
          $set: updatePayload,
        }
      );

      if (isInstitutionTrack && nextInstitutionVerification.status !== "Verified") {
        const rev = await revokeActiveStudentTokens({
          studentId: student.id,
          actorName: req.user.name,
          actorRole: req.user.role === "admin" ? "Admin" : "Institute",
          reason: `Institution verification status set to ${nextInstitutionVerification.status}`,
        });
        if (rev.modifiedCount > 0) {
          await appendAuditLog({
            actorName: req.user.name,
            actorRole: req.user.role === "admin" ? "Admin" : "Institute",
            action: "QR_REVOKED",
            target: `${student.name} (${maskApaarId(student.apaarId)})`,
            details: `Revoked ${rev.modifiedCount} active QR token(s) when verification became ${nextInstitutionVerification.status}`,
            instituteId: student.instituteId,
            studentId: student.id,
            isDemo: Boolean(student.isDemo),
          });
        }
      }

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "APAAR",
        title:
          track === "official_simulated"
            ? `Official APAAR Simulation: ${nextOfficialVerification.status}`
            : `Institution Verification: ${status}`,
        message:
          correctionNote ||
          (track === "official_simulated"
            ? `Simulated official APAAR API status set to ${nextOfficialVerification.status}.`
            : `Your institutional APAAR verification status was updated to ${status}.`),
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "VERIFICATION_REVIEWED",
        target: `${student.name} (${maskApaarId(student.apaarId)})`,
        details: `${track === "official_simulated" ? "Official APAAR Simulation" : "Institution Verification"} marked as ${track === "official_simulated" ? nextOfficialVerification.status : status}`,
        instituteId: student.instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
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

// Shared by both Platform Admin & College Document Verification Queue
router.patch(
  "/documents/:studentId/:docId",
  requireAuth,
  requireRole("admin", "institute"),
  requireStudentAccess(),
  async (req, res, next) => {
    try {
      const { student, institute } = await findStudentOrThrow(req.params.studentId);
      if (req.user.role === "institute" && institute?.status !== "approved") {
        throw new HttpError(
          403,
          "Platform Admin approval is required before reviewing uploaded documents."
        );
      }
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
        isDemo: Boolean(student.isDemo),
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
        isDemo: false,
        sortOrder: Date.now(),
      });

      const item = stripMongoMeta(createdDoc.toObject());

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "Admin",
        action: "ANNOUNCEMENT_SENT",
        target: item.targetLabel,
        details: `[${item.category}] ${item.title}`,
        instituteId: targetInst ? targetInst.id : null,
        isDemo: false,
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
  requireExactRole("admin"),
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
      const password = String(payload.password || "");

      if (!name || !isValidEmail(email)) {
        throw new HttpError(
          400,
          "Administrator name and valid email are required"
        );
      }
      if (password.length < 8) {
        throw new HttpError(
          400,
          "Temporary passcode must be at least 8 characters"
        );
      }

      const existing = await User.findOne({ email }).select("id").lean();
      if (existing) {
        throw new HttpError(409, "A user account with this email already exists");
      }

      const instituteId =
        role === "institute" ? String(payload.instituteId || "").trim() : null;
      if (role === "institute" && !instituteId) {
        throw new HttpError(400, "Assigned institution is required for institute admins");
      }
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
        isDemo: false,
        lastLogin: null,
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "Admin",
        action: "ROLE_USER_ASSIGNED",
        target: `${name} (${role})`,
        details: `Assigned ${role} account ${email}`,
        instituteId,
        isDemo: false,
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
      const reqScope = req.body?.scope ? normalizeDatasetScope(req.body.scope) : null;

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "REPORT_EXPORTED",
        target: reportTitle,
        details: `Exported permitted summary report (${format})`,
        instituteId: req.user.instituteId || null,
        isDemo: reqScope === "demo" || Boolean(req.user.isDemo),
        auditScope: reqScope || (req.user.role === "institute" ? "institution" : "platform"),
        dataOrigin:
          reqScope === "demo" || req.user.isDemo
            ? "demo"
            : reqScope === "synthetic_test"
              ? "synthetic_test"
              : reqScope === "all"
                ? "mixed"
                : "registered",
      });

      res.json({ logged: true });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
