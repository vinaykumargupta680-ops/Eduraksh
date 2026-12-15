import bcrypt from "bcryptjs";
import { Router } from "express";
import {
  buildSafeSessionUser,
  requireAuth,
  signAuthToken,
} from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { Notification } from "../models/Notification.js";
import { Institution } from "../models/Institution.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import {
  appendAuditLog,
  pushStudentAccessActivity,
  pushStudentActivity,
  stripMongoMeta,
} from "../services/studentService.js";
import { createId, isValidEmail } from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

const loginLimiter = createRateLimiter({
  keyPrefix: "auth-login",
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: "Too many login attempts. Please wait a few minutes and try again.",
});

const registerLimiter = createRateLimiter({
  keyPrefix: "auth-register",
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many registration attempts. Please try again later.",
});

router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const normalized = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");

    if (!normalized || !password) {
      throw new HttpError(400, "Email and password are required");
    }

    const user = await User.findOne({ email: normalized }).lean();
    if (!user || !user.passwordHash) {
      throw new HttpError(401, "Invalid email or password");
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      throw new HttpError(401, "Invalid email or password");
    }

    if (user.status === "Suspended") {
      throw new HttpError(
        403,
        "This account has been suspended by Platform Admin."
      );
    }

    if (!["student", "institute", "admin", "aicte"].includes(user.role)) {
      throw new HttpError(
        403,
        "Account role is invalid. Contact Platform Admin."
      );
    }

    let institution = null;
    if (user.role === "institute" && user.instituteId) {
      institution = await Institution.findOne({ id: user.instituteId })
        .select("id name code status")
        .lean();
    }

    const now = new Date().toISOString();
    await User.updateOne({ id: user.id }, { $set: { lastLogin: now } });

    await appendAuditLog({
      actorName: user.name,
      actorRole: user.role.toUpperCase(),
      action: "USER_LOGIN",
      target: user.email,
      details: `Signed into ${user.role} workspace`,
      instituteId: user.instituteId || null,
      studentId: user.studentId || null,
    });

    if (user.studentId) {
      await pushStudentAccessActivity(user.studentId, {
        device: "Web Portal Session",
        location: "Authenticated Login",
        status: "Success",
      });
    }

    const token = signAuthToken(user);
    res.json({
      token,
      user: buildSafeSessionUser(user, institution),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/register", registerLimiter, async (req, res, next) => {
  try {
    const name = String(req.body?.name || "").trim();
    const normalized = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");
    const requestedRole = String(req.body?.role || "student")
      .trim()
      .toLowerCase();

    if (!name || !isValidEmail(normalized) || password.length < 4) {
      throw new HttpError(
        400,
        "Please enter full name, valid email, and password (min 4 chars)"
      );
    }

    const existing = await User.findOne({ email: normalized })
      .select("id")
      .lean();
    if (existing) {
      throw new HttpError(409, "An account with this email already exists");
    }

    const roleAlias = requestedRole === "college" ? "institute" : requestedRole;
    if (!["student", "institute"].includes(roleAlias)) {
      throw new HttpError(
        403,
        "Self-registration is only available for Student or College accounts."
      );
    }
    const allowedRole = roleAlias;

    const now = new Date().toISOString();
    const userId = createId("usr");
    let instituteId = null;
    let studentId = null;
    let createdInstitution = null;

    if (allowedRole === "institute") {
      // Every newly registered college gets its own isolated pending institution record
      instituteId = createId("inst");
      const rawCode = String(req.body?.instituteCode || "")
        .trim()
        .toUpperCase();
      const generatedCode =
        rawCode ||
        `INST-${instituteId.slice(-6).toUpperCase()}`;

      const codeConflict = await Institution.findOne({ code: generatedCode })
        .select("id")
        .lean();
      const uniqueCode = codeConflict
        ? `INST-${createId("c").slice(-6).toUpperCase()}`
        : generatedCode;

      const instName =
        String(req.body?.instituteName || "").trim() ||
        `${name} Institute of Technology`;

      createdInstitution = await Institution.create({
        id: instituteId,
        name: instName,
        code: uniqueCode,
        aisheCode: `DEMO-${uniqueCode}`,
        address: String(req.body?.address || "Campus Address Pending").trim(),
        city: String(req.body?.city || "Demo City").trim(),
        state: String(req.body?.state || "Demo State").trim(),
        university: String(
          req.body?.university || "Affiliated Technical University"
        ).trim(),
        affiliation: "AICTE Demo Registry",
        nodalOfficer: {
          name,
          designation: "College Nodal Officer",
          email: normalized,
          phone: String(req.body?.phone || "").trim(),
        },
        status: "pending",
        submittedAt: now,
        approvedAt: null,
        note: "Self-registered via Login portal; awaiting Platform Admin approval.",
        sortOrder: Date.now(),
      });

      await appendAuditLog({
        actorName: name,
        actorRole: "Institute",
        action: "INSTITUTION_REGISTERED",
        target: `${instName} (${uniqueCode})`,
        details: "Submitted new college onboarding request via portal signup",
        instituteId,
      });
    }

    if (allowedRole === "student") {
      let targetInst = null;
      if (req.body?.instituteId) {
        targetInst = await Institution.findOne({
          id: String(req.body.instituteId).trim(),
        }).lean();
        if (!targetInst) {
          throw new HttpError(404, "Selected institution was not found");
        }
      }
      const defaultInst =
        targetInst ||
        (await Institution.findOne({ id: "inst-1" }).lean()) ||
        (await Institution.findOne({ status: "approved" }).lean());

      instituteId = defaultInst?.id || "inst-1";
      studentId = createId("stu");
      const enrollmentNo = `${defaultInst?.code || "ER"}/${new Date().getFullYear()}/${studentId.slice(-6).toUpperCase()}`;

      await Student.create({
        id: studentId,
        instituteId,
        name,
        apaarId: "",
        dob: "",
        gender: "",
        mobile: "",
        email: normalized,
        university: defaultInst?.university || "Delhi Technical University",
        enrollmentNo,
        course: "B.Tech",
        branch: "Computer Science & Engineering",
        admissionYear: new Date().getFullYear(),
        photoUrl: "",
        status: "Active",
        recordStatus: "Active",
        duplicateFlag: false,
        consentGiven: true,
        apaarVerification: {
          status: "Not Submitted",
          submittedAt: null,
          reviewedAt: null,
          correctionNote: "",
          history: [],
        },
        security: {
          twoFactorEnabled: false,
          accessActivity: [
            {
              id: createId("act"),
              device: "Account Registration",
              location: "Web Portal",
              timestamp: now,
              status: "Success",
            },
          ],
        },
        recentActivity: [
          {
            id: createId("ra"),
            timestamp: now,
            title: "Student workspace created",
            detail: "Submit your 12-digit APAAR ID to start verification",
            type: "profile",
          },
        ],
        sortOrder: Date.now(),
      });

      await Notification.create({
        id: createId("not"),
        studentId,
        category: "APAAR",
        title: "Welcome to Eduraksh APAAR Portal",
        message:
          "Complete your profile and submit your 12-digit APAAR ID for campus verification.",
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const createdUserDoc = await User.create({
      id: userId,
      name,
      email: normalized,
      passwordHash,
      role: allowedRole,
      instituteId,
      studentId,
      status: "Active",
      lastLogin: now,
    });

    const createdUser = stripMongoMeta(createdUserDoc.toObject());

    await appendAuditLog({
      actorName: createdUser.name,
      actorRole: allowedRole.toUpperCase(),
      action: "USER_REGISTERED",
      target: createdUser.email,
      details: `Created new ${allowedRole} account via Login portal`,
      instituteId,
      studentId,
    });

    const token = signAuthToken(createdUser);
    res.status(201).json({
      token,
      user: buildSafeSessionUser(createdUser, createdInstitution),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.post("/change-password", requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");

    const user = await User.findOne({ id: req.user.id }).lean();
    if (!user) {
      throw new HttpError(404, "Account not found");
    }

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw new HttpError(400, "Current password is incorrect");
    }

    if (newPassword.length < 4) {
      throw new HttpError(400, "New password must be at least 4 characters");
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await User.updateOne({ id: user.id }, { $set: { passwordHash: nextHash } });

    if (user.studentId) {
      await pushStudentAccessActivity(user.studentId, {
        device: "Account Settings",
        location: "Password Updated",
        status: "Success",
      });
      await pushStudentActivity(user.studentId, {
        title: "Account password updated",
        detail: "Security credentials rotated via Student Settings",
        type: "security",
      });
    }

    await appendAuditLog({
      actorName: user.name,
      actorRole: user.role.toUpperCase(),
      action: "PASSWORD_CHANGED",
      target: user.email,
      details: "User updated account password",
    });

    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

export default router;
