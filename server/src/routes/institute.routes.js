import { Router } from "express";
import {
  requireAuth,
  requireInstituteScope,
  requireRole,
} from "../middleware/auth.js";
import { Announcement } from "../models/Announcement.js";
import { AuditLog } from "../models/AuditLog.js";
import { Department } from "../models/Department.js";
import { Institution } from "../models/Institution.js";
import { Notification } from "../models/Notification.js";
import { ProfileCorrectionRequest } from "../models/ProfileCorrectionRequest.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import { VerificationHistory } from "../models/VerificationHistory.js";
import { VerificationRequest } from "../models/VerificationRequest.js";
import {
  appendAuditLog,
  buildMonthlyTrendCounts,
  buildSourceType,
  findStudentOrThrow,
  hydrateStudents,
  stripMongoMeta,
} from "../services/studentService.js";
import { getIntegrationStatus } from "../integrations/index.js";
import {
  createId,
  maskApaarId,
  normalizeGradingConfig,
} from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

export const instituteDashboardRouter = Router();

instituteDashboardRouter.get(
  "/dashboard",
  requireAuth,
  requireRole("institute", "admin"),
  async (req, res, next) => {
    try {
      const queryInstituteId = String(req.query.instituteId || "").trim();
      const isAdmin = req.user.role === "admin" || req.user.role === "aicte";

      if (
        !isAdmin &&
        queryInstituteId &&
        queryInstituteId !== req.user.instituteId
      ) {
        throw new HttpError(403, "Forbidden: outside your institution scope");
      }

      let requestedId = isAdmin
        ? queryInstituteId || req.user.instituteId
        : req.user.instituteId;

      if (isAdmin && !requestedId) {
        const firstInst = await Institution.findOne({ status: "approved" })
          .sort({ sortOrder: -1 })
          .select("id")
          .lean();
        requestedId = firstInst?.id || "";
      }

      if (!requestedId) {
        throw new HttpError(403, "No institution assigned to this account");
      }

      const instDoc = await Institution.findOne({ id: requestedId }).lean();

      if (!instDoc) {
        throw new HttpError(404, "No institution found");
      }

      const institute = {
        ...stripMongoMeta(instDoc),
        gradingConfig: normalizeGradingConfig(instDoc.gradingConfig),
      };
      const instMap = new Map([[institute.id, institute]]);

      const studentDocs = await Student.find({ instituteId: institute.id })
        .sort({ sortOrder: -1 })
        .lean();

      const hydrated = await hydrateStudents(studentDocs, instMap);
      const studentsWithSource = hydrated.map((s) => ({
        ...s,
        sourceType: buildSourceType(s),
      }));
      const students = studentsWithSource.map((s) => ({
        ...s,
        apaarId: s.apaarId ? maskApaarId(s.apaarId) : "",
        instituteName: institute.name,
      }));

      const recordsCount = students.reduce(
        (acc, s) => acc + (s.records?.length || 0),
        0
      );

      const studentIds = students.map((s) => s.id);
      const vhEntries = studentIds.length
        ? await VerificationHistory.find({
            studentId: { $in: studentIds },
          })
            .select("verifiedAt")
            .lean()
        : [];
      const verificationsCount = vhEntries.length;
      const monthlyScanTrend = buildMonthlyTrendCounts(
        vhEntries,
        (v) => v.verifiedAt,
        5
      ).map((b) => ({ month: b.month, scans: b.count }));

      const verifiedStudents = students.filter(
        (s) => s.apaarVerification?.status === "Verified"
      ).length;
      const pendingVerifications = students.filter(
        (s) => s.apaarVerification?.status === "Pending"
      ).length;

      const documents = students.flatMap((s) =>
        (s.documents || []).map((doc) => ({
          ...doc,
          studentId: s.id,
          studentName: s.name,
          enrollmentNo: s.enrollmentNo,
          course: s.course,
          branch: s.branch,
        }))
      );
      const docsPending = documents.filter((d) =>
        ["Pending Review", "Correction Needed"].includes(d.status)
      ).length;

      const verificationItems = students.map((s) => ({
        id: `cav-${s.id}`,
        studentId: s.id,
        studentName: s.name,
        apaarId: s.apaarId,
        enrollmentNo: s.enrollmentNo,
        course: s.course,
        branch: s.branch,
        status:
          s.institutionVerification?.status ||
          s.apaarVerification?.status ||
          "Not Submitted",
        institutionVerification: s.institutionVerification,
        officialVerification: s.officialVerification,
        sourceType: s.sourceType || "Format Validation",
        submittedAt:
          s.apaarVerification?.submittedAt || null,
        reviewedAt: s.institutionVerification?.verifiedAt || s.apaarVerification?.reviewedAt || null,
        correctionNote: s.institutionVerification?.note || s.apaarVerification?.correctionNote || "",
      }));

      const verificationRequests = students.flatMap((s) =>
        (s.verificationRequests || []).map((vr) => ({
          ...vr,
          studentId: s.id,
          studentName: s.name,
          apaarId: s.apaarId,
          course: s.course,
        }))
      );

      const isSeededDemoInst = Boolean(institute.isDemo) || ["inst-1", "inst-2"].includes(institute.id);

      const [departmentsRaw, announcementsRaw, auditLogsRaw, pendingLinkDocs, correctionRequestsRaw] =
        await Promise.all([
          Department.find({ instituteId: institute.id })
            .sort({ sortOrder: -1 })
            .lean(),
          Announcement.find({
            targetInstituteId:
              institute.status === "approved"
                ? { $in: ["all", institute.id] }
                : institute.id,
            ...(isSeededDemoInst ? {} : { isDemo: { $ne: true } }),
          })
            .sort({ sortOrder: -1 })
            .lean(),
          AuditLog.find(
            isSeededDemoInst
              ? {
                  $or: [
                    { instituteId: institute.id },
                    { instituteId: null },
                    { instituteId: { $exists: false } },
                  ],
                }
              : { instituteId: institute.id, isDemo: { $ne: true } }
          )
            .sort({ sortOrder: -1 })
            .lean(),
          Student.find({
            pendingInstituteId: institute.id,
            institutionLinkStatus: "pending_approval",
          })
            .sort({ sortOrder: -1 })
            .lean(),
          ProfileCorrectionRequest.find({
            instituteId: institute.id,
          })
            .sort({ sortOrder: -1 })
            .lean(),
        ]);

      const departments = departmentsRaw.map(stripMongoMeta);
      const announcements = announcementsRaw.map(stripMongoMeta);
      const correctionRequests = correctionRequestsRaw.map(stripMongoMeta);
      const pendingStudentLinks = pendingLinkDocs.map((s) => ({
        ...stripMongoMeta(s),
        apaarId: s.apaarId ? maskApaarId(s.apaarId) : "",
      }));
      const studentIdSet = new Set(studentIds);
      const studentNameList = students.map((s) => s.name).filter(Boolean);
      const auditLogs = auditLogsRaw
        .filter((log) => {
          if (log.instituteId) return log.instituteId === institute.id;
          if (log.studentId && studentIdSet.has(log.studentId)) return true;
          if (!isSeededDemoInst) return false;
          return (
            log.target?.includes(institute.code) ||
            log.target?.includes(institute.name) ||
            studentNameList.some((n) => log.target?.startsWith(n))
          );
        })
        .map(stripMongoMeta);

      res.json({
        institute,
        students,
        verificationItems,
        documents,
        departments,
        verificationRequests,
        correctionRequests,
        pendingStudentLinks,
        announcements,
        auditLogs,
        integrations: getIntegrationStatus(),
        stats: {
          totalStudents: students.length,
          verifiedStudents,
          pendingVerifications,
          pendingCorrectionRequests: correctionRequests.filter(
            (r) => r.status === "Pending"
          ).length,
          recordsAdded: recordsCount,
          totalRecords: recordsCount,
          documentsTotal: documents.length,
          docsPending,
          verificationsDone: verificationsCount,
          qrScans: verificationsCount,
          departmentsCount: departments.length,
          pendingLinkRequests: pendingStudentLinks.length,
          pendingRequests: verificationRequests.filter(
            (r) => r.status === "Pending"
          ).length,
          monthlyScanTrend,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export const institutesRouter = Router();

institutesRouter.post(
  "/:instituteId/departments",
  requireAuth,
  requireRole("institute", "admin"),
  requireInstituteScope(),
  async (req, res, next) => {
    try {
      const { instituteId } = req.params;
      const inst = await Institution.findOne({ id: instituteId })
        .select("id status")
        .lean();
      if (!inst) {
        throw new HttpError(404, "Institution not found");
      }
      if (req.user.role === "institute" && inst.status !== "approved") {
        throw new HttpError(
          403,
          "Platform Admin approval is required before managing departments."
        );
      }

      const name = String(req.body?.name || "").trim();
      const code = String(req.body?.code || "")
        .trim()
        .toUpperCase();
      if (!name || !code) {
        throw new HttpError(400, "Department name and code are required");
      }

      const hod = String(req.body?.hod || "Assigned Faculty HOD").trim();
      const coordinatorEmail = String(req.body?.coordinatorEmail || "").trim();
      const facultyCount = Math.max(1, Number(req.body?.facultyCount || 8));
      const rawPrograms = req.body?.programs ?? "B.Tech";
      const programs = Array.isArray(rawPrograms)
        ? rawPrograms.map((p) => String(p).trim()).filter(Boolean)
        : String(rawPrograms)
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean);

      const parsedDeptCredits = Number(req.body?.requiredCredits);
      const requiredCredits =
        Number.isFinite(parsedDeptCredits) && parsedDeptCredits > 0
          ? parsedDeptCredits
          : null;

      const created = await Department.create({
        id: createId("dept"),
        instituteId,
        name,
        code,
        hod,
        coordinatorEmail,
        facultyCount,
        programs,
        requiredCredits,
        sortOrder: Date.now(),
      });

      const item = stripMongoMeta(created.toObject());

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "DEPARTMENT_ADDED",
        target: `${item.name} (${item.code})`,
        details: `Added department with HOD ${item.hod}`,
        instituteId,
      });

      res.status(201).json(item);
    } catch (err) {
      next(err);
    }
  }
);

institutesRouter.patch(
  "/:instituteId/profile",
  requireAuth,
  requireRole("institute", "admin"),
  requireInstituteScope(),
  async (req, res, next) => {
    try {
      const { instituteId } = req.params;
      const inst = await Institution.findOne({ id: instituteId }).lean();
      if (!inst) {
        throw new HttpError(404, "College profile not found");
      }

      const payload = req.body || {};
      const nextName = String(payload.name || inst.name).trim();
      const nextAddress = String(payload.address ?? inst.address ?? "").trim();
      const nextCity = String(payload.city || inst.city).trim();
      const nextState = String(payload.state || inst.state).trim();
      const nextUniversity = String(
        payload.university || inst.university
      ).trim();
      const nextNodal = {
        name: String(
          payload.nodalName ?? inst.nodalOfficer?.name ?? ""
        ).trim(),
        designation: String(
          payload.nodalDesignation ??
            inst.nodalOfficer?.designation ??
            "Nodal Officer"
        ).trim(),
        email: String(
          payload.nodalEmail ?? inst.nodalOfficer?.email ?? ""
        ).trim(),
        phone: String(
          payload.nodalPhone ?? inst.nodalOfficer?.phone ?? ""
        ).trim(),
      };

      const parsedDefaultCredits =
        payload.defaultProgramCredits === "" ||
        payload.defaultProgramCredits === null ||
        payload.defaultProgramCredits === undefined
          ? inst.defaultProgramCredits ?? null
          : Number(payload.defaultProgramCredits);
      const nextDefaultCredits =
        Number.isFinite(parsedDefaultCredits) && parsedDefaultCredits > 0
          ? parsedDefaultCredits
          : null;

      const nextGradingConfig = payload.gradingConfig
        ? normalizeGradingConfig({
            ...(inst.gradingConfig || {}),
            ...payload.gradingConfig,
          })
        : normalizeGradingConfig(inst.gradingConfig);

      const updatedDoc = await Institution.findOneAndUpdate(
        { id: instituteId },
        {
          $set: {
            name: nextName,
            address: nextAddress,
            city: nextCity,
            state: nextState,
            university: nextUniversity,
            defaultProgramCredits: nextDefaultCredits,
            gradingConfig: nextGradingConfig,
            nodalOfficer: nextNodal,
          },
        },
        { new: true }
      ).lean();

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "COLLEGE_PROFILE_UPDATED",
        target: `${nextName} (${inst.code})`,
        details: "Updated campus and nodal officer details",
        instituteId,
      });

      res.json(stripMongoMeta(updatedDoc));
    } catch (err) {
      next(err);
    }
  }
);

institutesRouter.post(
  "/:instituteId/notices",
  requireAuth,
  requireRole("institute", "admin"),
  requireInstituteScope(),
  async (req, res, next) => {
    try {
      const { instituteId } = req.params;
      const inst = await Institution.findOne({ id: instituteId }).lean();
      if (!inst) {
        throw new HttpError(404, "Institution not found");
      }
      if (req.user.role === "institute" && inst.status !== "approved") {
        throw new HttpError(
          403,
          "Platform Admin approval is required before broadcasting campus circulars."
        );
      }

      const title = String(req.body?.title || "").trim();
      const message = String(req.body?.message || "").trim();
      if (!title || !message) {
        throw new HttpError(400, "Notice title and message are required");
      }

      const campusStudents = await Student.find({ instituteId })
        .select("id")
        .lean();
      const now = new Date().toISOString();

      if (campusStudents.length > 0) {
        const baseSort = Date.now();
        await Notification.insertMany(
          campusStudents.map((s, idx) => ({
            id: createId("not"),
            studentId: s.id,
            category: "College",
            title,
            message,
            timestamp: now,
            read: false,
            sortOrder: baseSort + idx,
          }))
        );
      }

      const circularDoc = await Announcement.create({
        id: createId("ann-col"),
        title,
        category: "College Circular",
        targetInstituteId: instituteId,
        targetLabel: `${inst.name} Students (${campusStudents.length})`,
        message,
        sentAt: now,
        sentBy: req.user.name || "College Admin",
        readCount: 0,
        totalRecipients: campusStudents.length,
        isDemo: Boolean(inst.isDemo),
        sortOrder: Date.now(),
      });

      const circular = stripMongoMeta(circularDoc.toObject());

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "CAMPUS_NOTICE_SENT",
        target: circular.targetLabel,
        details: circular.title,
        instituteId,
        isDemo: Boolean(inst.isDemo),
      });

      res.status(201).json(circular);
    } catch (err) {
      next(err);
    }
  }
);

institutesRouter.post(
  "/:instituteId/verification-requests",
  requireAuth,
  requireRole("institute", "admin"),
  requireInstituteScope(),
  async (req, res, next) => {
    try {
      const { instituteId } = req.params;
      const studentId = String(req.body?.studentId || "").trim();
      if (!studentId) {
        throw new HttpError(400, "studentId is required");
      }

      const { student, institute } = await findStudentOrThrow(studentId);
      if (student.instituteId !== instituteId) {
        throw new HttpError(403, "Student does not belong to this institution");
      }
      if (req.user.role === "institute" && institute?.status !== "approved") {
        throw new HttpError(
          403,
          "Platform Admin approval is required before creating verification requests."
        );
      }

      const requestedAt = new Date().toISOString();
      const reqDoc = await VerificationRequest.create({
        id: createId("vr"),
        studentId: student.id,
        requesterName:
          String(req.body?.requesterName || "").trim() ||
          `${institute?.name || "College"} Placement Cell`,
        organizationType:
          String(req.body?.organizationType || "").trim() ||
          "Campus Placement / Academic Review",
        purpose:
          String(req.body?.purpose || "").trim() ||
          "Semester academic credential & APAAR identity confirmation",
        requestedFields: [
          "Student Name",
          "Masked APAAR ID",
          "Average SGPA",
          "Earned Credits",
        ],
        requestedAt,
        status: "Pending",
        decidedAt: null,
        sortOrder: Date.now(),
      });

      const reqItem = stripMongoMeta(reqDoc.toObject());

      await Notification.create({
        id: createId("not"),
        studentId: student.id,
        category: "APAAR",
        title: "New verification consent request",
        message: `${reqItem.requesterName} requested verified academic access.`,
        timestamp: requestedAt,
        read: false,
        sortOrder: Date.now(),
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action: "VERIFICATION_REQUEST_CREATED",
        target: `${student.name} -> ${reqItem.requesterName}`,
        details: reqItem.purpose,
        instituteId,
        studentId: student.id,
        isDemo: Boolean(student.isDemo),
      });

      res.status(201).json(reqItem);
    } catch (err) {
      next(err);
    }
  }
);

// Approve or reject a student's campus linkage request
institutesRouter.patch(
  "/:instituteId/student-links/:studentId",
  requireAuth,
  requireRole("institute", "admin"),
  requireInstituteScope(),
  async (req, res, next) => {
    try {
      const { instituteId, studentId } = req.params;
      const decision = String(req.body?.decision || "").trim().toLowerCase();
      if (!["approve", "reject"].includes(decision)) {
        throw new HttpError(400, "Decision must be approve or reject");
      }

      const inst = await Institution.findOne({ id: instituteId }).lean();
      if (!inst) {
        throw new HttpError(404, "Institution not found");
      }
      if (inst.status !== "approved") {
        throw new HttpError(
          403,
          "Platform Admin approval is required before approving student links."
        );
      }

      const studentDoc = await Student.findOne({ id: studentId }).lean();
      if (!studentDoc || studentDoc.pendingInstituteId !== instituteId) {
        throw new HttpError(
          404,
          "No pending link request found for this student at your institution"
        );
      }

      const now = new Date().toISOString();
      if (decision === "approve") {
        await Student.updateOne(
          { id: studentId },
          {
            $set: {
              instituteId,
              pendingInstituteId: null,
              institutionLinkStatus: "linked",
              university: studentDoc.university || inst.university || "",
            },
          }
        );
        await User.updateOne(
          { studentId },
          { $set: { instituteId } }
        );
        await Notification.create({
          id: createId("not"),
          studentId,
          category: "College",
          title: `Campus link approved by ${inst.name}`,
          message: `Your student account is now linked to ${inst.name} (${inst.code}).`,
          timestamp: now,
          read: false,
          sortOrder: Date.now(),
        });
      } else {
        await Student.updateOne(
          { id: studentId },
          {
            $set: {
              pendingInstituteId: null,
              institutionLinkStatus: studentDoc.instituteId
                ? "linked"
                : "unlinked",
            },
          }
        );
        await Notification.create({
          id: createId("not"),
          studentId,
          category: "College",
          title: `Campus link declined by ${inst.name}`,
          message:
            "Please verify your enrollment details before submitting a link request.",
          timestamp: now,
          read: false,
          sortOrder: Date.now(),
        });
      }

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: req.user.role === "admin" ? "Admin" : "Institute",
        action:
          decision === "approve"
            ? "STUDENT_LINK_APPROVED"
            : "STUDENT_LINK_REJECTED",
        target: `${studentDoc.name} (${inst.code})`,
        details: `${decision === "approve" ? "Linked" : "Rejected link for"} student ${studentDoc.name}`,
        instituteId,
        studentId,
        isDemo: Boolean(inst.isDemo),
      });

      const { student: updated } = await findStudentOrThrow(studentId);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  }
);
