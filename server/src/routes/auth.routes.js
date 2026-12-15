import bcrypt from "bcryptjs";
import { Router } from "express";
import {
  buildSafeSessionUser,
  requireAuth,
  signAuthToken,
} from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { Institution } from "../models/Institution.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import {
  appendAuditLog,
  pushStudentAccessActivity,
  pushStudentActivity,
  stripMongoMeta,
} from "../services/studentService.js";
import { createId, isValidApaar, isValidEmail } from "../utils/apaar.js";
import { aicteRegistry } from "../integrations/index.js";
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

router.get("/institutions", async (_req, res, next) => {
  try {
    const docs = await Institution.find({ status: "approved" })
      .select("id name code city state university isDemo")
      .sort({ isDemo: 1, sortOrder: -1 })
      .lean();
    res.json({
      institutions: docs.map((inst) => ({
        id: inst.id,
        name: inst.name,
        code: inst.code,
        city: inst.city || "",
        state: inst.state || "",
        university: inst.university || "",
        isDemo: Boolean(inst.isDemo),
      })),
    });
  } catch (err) {
    next(err);
  }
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
      isDemo: Boolean(user.isDemo),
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
    let newInstitutionId = null;
    let newStudentId = null;

    try {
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

      const aicteCheck = await aicteRegistry.verifyInstitutionAffiliation({
        name: instName,
        code: uniqueCode,
        aisheCode: String(req.body?.aisheCode || `AISHE-${uniqueCode}`).trim(),
      });

      createdInstitution = await Institution.create({
        id: instituteId,
        name: instName,
        code: uniqueCode,
        aisheCode: String(req.body?.aisheCode || `AISHE-${uniqueCode}`).trim(),
        address: String(req.body?.address || "Campus Address Pending").trim(),
        city: String(req.body?.city || "").trim(),
        state: String(req.body?.state || "").trim(),
        university: String(req.body?.university || "").trim(),
        affiliation: "Pending Platform Admin & AICTE Verification",
        nodalOfficer: {
          name,
          designation: "College Nodal Officer",
          email: normalized,
          phone: String(req.body?.phone || "").trim(),
        },
        status: "pending",
        isDemo: false,
        aicteVerification: {
          status: aicteCheck.officialAicteStatus,
          mode: aicteCheck.simulated ? "SIMULATED" : "CONFIGURED_SANDBOX",
          aisheVerified: Boolean(aicteCheck.aisheVerified),
          checkedAt: aicteCheck.checkedAt,
          note: aicteCheck.note,
        },
        submittedAt: now,
        approvedAt: null,
        note: "Self-registered via Login portal; awaiting Platform Admin approval.",
        sortOrder: Date.now(),
      });
      newInstitutionId = instituteId;

      await appendAuditLog({
        actorName: name,
        actorRole: "Institute",
        action: "INSTITUTION_REGISTERED",
        target: `${instName} (${uniqueCode})`,
        details: "Submitted new college onboarding request via portal signup",
        instituteId,
        isDemo: false,
      });
    }

    if (allowedRole === "student") {
      let targetInst = null;
      const requestedInstId = String(req.body?.instituteId || "").trim();
      const requestedInstCode = String(req.body?.instituteCode || "")
        .trim()
        .toUpperCase();
      const requestedApaar = String(req.body?.apaarId || "").trim();
      const requestedEnrollment = String(req.body?.enrollmentNo || "").trim();
      const requestedCourse = String(req.body?.course || "").trim();
      const requestedBranch = String(req.body?.branch || "").trim();
      const requestedDob = String(req.body?.dob || "").trim();
      const parsedReqCredits = Number(req.body?.requiredCredits);
      const requiredCredits =
        Number.isFinite(parsedReqCredits) && parsedReqCredits > 0
          ? parsedReqCredits
          : null;

      if (requestedApaar && !isValidApaar(requestedApaar)) {
        throw new HttpError(400, "APAAR ID must be exactly 12 numeric digits");
      }

      if (requestedInstId || requestedInstCode) {
        targetInst = await Institution.findOne(
          requestedInstId ? { id: requestedInstId } : { code: requestedInstCode }
        ).lean();
        if (!targetInst) {
          throw new HttpError(404, "Selected institution was not found");
        }
        if (targetInst.status !== "approved") {
          throw new HttpError(
            403,
            `Institution "${targetInst.name}" is ${targetInst.status} and cannot accept student links yet.`
          );
        }
      }

      // Check if an approved college pre-enrolled this student (by APAAR, email, or enrollmentNo within target campus)
      let matchedPreEnrolled = null;
      if (requestedApaar) {
        matchedPreEnrolled = await Student.findOne({ apaarId: requestedApaar }).lean();
        if (matchedPreEnrolled) {
          const alreadyClaimed = await User.findOne({
            studentId: matchedPreEnrolled.id,
          })
            .select("id")
            .lean();
          if (alreadyClaimed) {
            throw new HttpError(
              409,
              "This 12-digit APAAR ID is already registered to another student account."
            );
          }
          if (
            targetInst &&
            matchedPreEnrolled.instituteId &&
            matchedPreEnrolled.instituteId !== targetInst.id
          ) {
            throw new HttpError(
              403,
              "This APAAR ID is enrolled under a different institution."
            );
          }
        }
      }

      if (!matchedPreEnrolled && targetInst && requestedEnrollment) {
        matchedPreEnrolled = await Student.findOne({
          instituteId: targetInst.id,
          enrollmentNo: requestedEnrollment,
          isDemo: { $ne: true },
        }).lean();
      }

      if (!matchedPreEnrolled) {
        const byEmail = await Student.findOne({
          email: normalized,
          isDemo: { $ne: true },
          ...(targetInst ? { instituteId: targetInst.id } : {}),
        }).lean();
        if (byEmail) {
          matchedPreEnrolled = byEmail;
        }
      }

      if (matchedPreEnrolled) {
        const existingOwner = await User.findOne({
          studentId: matchedPreEnrolled.id,
        })
          .select("id")
          .lean();
        if (existingOwner) {
          throw new HttpError(
            409,
            "An account is already linked to this institution enrollment record."
          );
        }
        if (
          requestedApaar &&
          matchedPreEnrolled.apaarId &&
          matchedPreEnrolled.apaarId !== requestedApaar
        ) {
          throw new HttpError(
            403,
            "Provided APAAR ID does not match the college-issued student record."
          );
        }
        studentId = matchedPreEnrolled.id;
        instituteId = matchedPreEnrolled.instituteId || targetInst?.id || null;
        await Student.updateOne(
          { id: studentId },
          {
            $set: {
              email: matchedPreEnrolled.email || normalized,
              institutionLinkStatus: instituteId ? "linked" : "unlinked",
              isDemo: false,
            },
          }
        );
      } else {
        instituteId = targetInst?.id || null;
        studentId = createId("stu");
        const initialVerifyStatus = requestedApaar ? "Pending" : "Not Submitted";

        await Student.create({
          id: studentId,
          instituteId,
          pendingInstituteId: null,
          institutionLinkStatus: instituteId ? "linked" : "unlinked",
          isDemo: false,
          name,
          apaarId: requestedApaar,
          dob: requestedDob,
          gender: "",
          mobile: "",
          email: normalized,
          university: targetInst?.university || "",
          enrollmentNo: requestedEnrollment,
          course: requestedCourse,
          branch: requestedBranch,
          admissionYear: new Date().getFullYear(),
          requiredCredits,
          photoUrl: "",
          status: "Active",
          recordStatus: "Active",
          duplicateFlag: false,
          consentGiven: false,
          apaarVerification: {
            status: initialVerifyStatus,
            submittedAt: requestedApaar ? now : null,
            reviewedAt: null,
            correctionNote: "",
            history: [],
          },
          institutionVerification: {
            status: initialVerifyStatus,
            verifiedBy: null,
            verifiedAt: null,
            note: "",
          },
          officialVerification: {
            status: "Not Connected (Simulation Only)",
            mode: "SIMULATED",
            provider: "APAAR / NAD Official API (Not Connected)",
            gatewayConfigured: false,
            checkedAt: null,
            note: "Simulated validation only; official APAAR API is not connected.",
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
          recentActivity: [],
          sortOrder: Date.now(),
        });
        newStudentId = studentId;
      }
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
      isDemo: false,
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
      isDemo: false,
    });

    const token = signAuthToken(createdUser);
    res.status(201).json({
      token,
      user: buildSafeSessionUser(createdUser, createdInstitution),
    });
    } catch (innerErr) {
      if (newStudentId) {
        await Student.deleteOne({ id: newStudentId }).catch(() => {});
      }
      if (newInstitutionId) {
        await Institution.deleteOne({ id: newInstitutionId }).catch(() => {});
      }
      throw innerErr;
    }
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
