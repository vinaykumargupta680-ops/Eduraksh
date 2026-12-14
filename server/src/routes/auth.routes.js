import bcrypt from "bcryptjs";
import { Router } from "express";
import {
  buildSafeSessionUser,
  requireAuth,
  signAuthToken,
} from "../middleware/auth.js";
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

router.post("/login", async (req, res, next) => {
  try {
    const normalized = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");

    if (!normalized || !password) {
      throw new HttpError(400, "Email and password are required");
    }

    const user = await User.findOne({ email: normalized }).lean();
    if (!user) {
      throw new HttpError(
        401,
        "Invalid email or password. Try one of the Demo credentials."
      );
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      throw new HttpError(
        401,
        "Invalid email or password. Try one of the Demo credentials."
      );
    }

    if (user.status === "Suspended") {
      throw new HttpError(
        403,
        "This account has been suspended by Platform Admin."
      );
    }

    const now = new Date().toISOString();
    await User.updateOne({ id: user.id }, { $set: { lastLogin: now } });

    await appendAuditLog({
      actorName: user.name,
      actorRole: user.role.toUpperCase(),
      action: "USER_LOGIN",
      target: user.email,
      details: `Signed into ${user.role} workspace`,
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
      user: buildSafeSessionUser(user),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/register", async (req, res, next) => {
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

    const allowedRole = ["student", "institute"].includes(requestedRole)
      ? requestedRole
      : "student";

    const now = new Date().toISOString();
    const userId = createId("usr");
    let instituteId = allowedRole === "institute" ? "inst-1" : null;
    let studentId = null;

    if (allowedRole === "student") {
      const defaultInst =
        (await Institution.findOne({ id: "inst-1" }).lean()) ||
        (await Institution.findOne({}).lean());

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
    });

    const token = signAuthToken(createdUser);
    res.status(201).json({
      token,
      user: buildSafeSessionUser(createdUser),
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
