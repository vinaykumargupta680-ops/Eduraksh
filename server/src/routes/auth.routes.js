import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { Router } from "express";
import { env } from "../config/env.js";
import {
  isEmailOtpConfigured,
} from "../integrations/emailProvider.js";
import { getSmsProviderStatus, sendSmsOtp } from "../integrations/smsProvider.js";
import { buildSafeSessionUser, requireAuth } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { AuthSession } from "../models/AuthSession.js";
import { Institution } from "../models/Institution.js";
import { Notification } from "../models/Notification.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import {
  finalizeAccountCreation,
  prepareRegistrationPayload,
} from "../services/accountService.js";
import {
  consumeGoogleLinkChallenge,
  consumeOAuthStateTransaction,
  createGoogleAuthTransaction,
  createGoogleLinkChallenge,
  exchangeGoogleCodeForTokens,
  verifyGoogleIdToken,
} from "../services/googleAuthService.js";
import { createOtpChallenge, consumeOtpChallenge } from "../services/otpService.js";
import {
  createSessionForUser,
  listUserSessions,
  revokeAllUserSessions,
  revokeSessionById,
  rotateSession,
} from "../services/sessionService.js";
import {
  appendAuditLog,
  pushStudentAccessActivity,
  pushStudentActivity,
  stripMongoMeta,
} from "../services/studentService.js";
import { createId, isValidEmail } from "../utils/apaar.js";
import {
  clearSessionCookies,
  parseCookies,
  SESSION_COOKIE_NAME,
  setOAuthStateCookie,
  verifyAndClearOAuthStateCookie,
} from "../utils/cookies.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

const loginLimiter = createRateLimiter({
  keyPrefix: "auth-login",
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: "Too many login attempts. Please wait a few minutes and try again.",
});

const loginEmailLimiter = createRateLimiter({
  keyPrefix: "auth-login-email",
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many sign-in attempts for this account. Please wait a few minutes.",
  keyGenerator: (req) =>
    `${String(req.body?.email || "").trim().toLowerCase()}:${req.ip}`,
});

const registerLimiter = createRateLimiter({
  keyPrefix: "auth-register",
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many registration attempts. Please try again later.",
});

const otpRequestIpLimiter = createRateLimiter({
  keyPrefix: "auth-otp-req-ip",
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: "Too many verification code requests from this IP. Wait a few minutes.",
});

const otpRequestEmailLimiter = createRateLimiter({
  keyPrefix: "auth-otp-req-email",
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many OTP requests for this email. Please wait before trying again.",
  keyGenerator: (req) =>
    `${String(req.body?.email || req.body?.newEmail || req.user?.id || "").trim().toLowerCase()}:${String(req.body?.purpose || "otp")}`,
});

const otpVerifyIpLimiter = createRateLimiter({
  keyPrefix: "auth-otp-ver-ip",
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: "Too many OTP verification attempts from this IP. Please try later.",
});

const otpVerifyEmailLimiter = createRateLimiter({
  keyPrefix: "auth-otp-ver-email",
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: "Too many OTP verification attempts for this email. Request a new code later.",
  keyGenerator: (req) =>
    `${String(req.body?.email || req.body?.newEmail || req.user?.id || "").trim().toLowerCase()}:${String(req.body?.purpose || "otp")}`,
});

async function loadUserInstitution(user) {
  if (user.role !== "institute" || !user.instituteId) return null;
  return Institution.findOne({ id: user.instituteId })
    .select("id name code status")
    .lean();
}

function redirectToClientLogin(res, params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      qs.set(k, String(v));
    }
  }
  const base = env.primaryClientOrigin.replace(/\/+$/, "");
  return res.redirect(302, `${base}/login?${qs.toString()}`);
}

async function resolveGoogleIdentity({ googleProfile, req, res }) {
  const now = new Date().toISOString();

  // 1. Match existing account by Google Subject ID (sub)
  let user = await User.findOne({ googleSub: googleProfile.sub }).lean();
  if (user) {
    if (user.status === "Suspended") {
      throw new HttpError(403, "This account has been suspended by Platform Admin.");
    }
    const inst = await loadUserInstitution(user);
    await User.updateOne(
      { id: user.id },
      {
        $set: {
          lastLogin: now,
          emailVerified: true,
          ...(user.emailVerifiedAt ? {} : { emailVerifiedAt: now }),
        },
      }
    );
    const { sessionJwt, csrfToken } = await createSessionForUser(user, req, {
      authMethod: "google",
      res,
    });
    await appendAuditLog({
      actorName: user.name,
      actorRole: user.role.toUpperCase(),
      action: "USER_LOGIN_GOOGLE",
      target: user.email,
      details: "Signed in via verified Google OAuth identity",
      instituteId: user.instituteId || null,
      studentId: user.studentId || null,
      isDemo: Boolean(user.isDemo),
    });
    if (user.studentId) {
      await pushStudentAccessActivity(user.studentId, {
        device: "Google OAuth 2.0",
        location: "Verified Google Account",
        status: "Success",
      });
    }
    return {
      outcome: "authenticated",
      user: buildSafeSessionUser({ ...user, emailVerified: true }, inst),
      csrfToken,
      token: sessionJwt,
      onboardingRequired: Boolean(user.onboardingRequired),
    };
  }

  // 2. Check existing account by verified email -> NEVER auto-link without existing-account auth
  const existingByEmail = await User.findOne({
    email: googleProfile.email,
  }).lean();
  if (existingByEmail) {
    if (
      existingByEmail.googleSub &&
      existingByEmail.googleSub !== googleProfile.sub
    ) {
      throw new HttpError(
        409,
        "This email is already linked to a different Google account."
      );
    }
    if (existingByEmail.status === "Suspended") {
      throw new HttpError(403, "This account has been suspended by Platform Admin.");
    }

    const linkToken = await createGoogleLinkChallenge({
      userId: existingByEmail.id,
      googleSub: googleProfile.sub,
      email: googleProfile.email,
      name: googleProfile.name,
    });

    await appendAuditLog({
      actorName: existingByEmail.name,
      actorRole: existingByEmail.role.toUpperCase(),
      action: "GOOGLE_LINK_CHALLENGE_CREATED",
      target: existingByEmail.email,
      details: "Blocked auto-link on email match; required existing account password confirmation",
      instituteId: existingByEmail.instituteId || null,
      studentId: existingByEmail.studentId || null,
      isDemo: Boolean(existingByEmail.isDemo),
    });

    return {
      outcome: "link_required",
      linkToken,
      email: existingByEmail.email,
      role: existingByEmail.role,
      message:
        "An Eduraksh account already exists for this email. Verify your existing account password to link Google Sign-In.",
    };
  }

  // 3. Register brand-new Student account (NEVER auto-assigns institute/admin privileges)
  const { user: createdUser } = await finalizeAccountCreation({
    name: googleProfile.name,
    email: googleProfile.email,
    passwordHash: "",
    role: "student",
    googleSub: googleProfile.sub,
    authProviders: ["google"],
    emailVerified: true,
    onboardingRequired: true,
    sourceAction: "USER_REGISTERED_GOOGLE",
  });

  const { sessionJwt, csrfToken } = await createSessionForUser(
    createdUser,
    req,
    { authMethod: "google", res }
  );

  return {
    outcome: "registered",
    user: buildSafeSessionUser(createdUser, null),
    csrfToken,
    token: sessionJwt,
    onboardingRequired: true,
  };
}

router.get("/providers", (_req, res) => {
  res.json({
    googleEnabled: env.google.enabled,
    googleIdTokenEnabled: env.google.idTokenEnabled,
    emailOtpEnabled: isEmailOtpConfigured(),
    mobileOtpEnabled: getSmsProviderStatus().enabled,
    mobileProviderStatus: getSmsProviderStatus(),
    csrfHeaderName: "X-CSRF-Token",
  });
});

router.get("/csrf", async (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const rawSidToken = cookies[SESSION_COOKIE_NAME] || "";
  if (rawSidToken) {
    try {
      const payload = jwt.verify(rawSidToken, env.jwtSecret);
      if (payload?.sid) {
        const session = await AuthSession.findOne({
          id: payload.sid,
          revokedAt: null,
        })
          .select("csrfToken expiresAt")
          .lean();
        if (session && new Date(session.expiresAt) > new Date()) {
          return res.json({ csrfToken: session.csrfToken });
        }
      }
    } catch {
      // Fall through to ephemeral pre-auth CSRF token
    }
  }
  const csrfToken = crypto.randomBytes(24).toString("base64url");
  res.json({ csrfToken });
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

router.post("/login", loginLimiter, loginEmailLimiter, async (req, res, next) => {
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
      throw new HttpError(401, "Invalid email or password");
    }
    if (!user.passwordHash) {
      throw new HttpError(
        401,
        "Invalid email or password. If you signed up with Google, continue with Google or use Forgot Password."
      );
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

    const institution = await loadUserInstitution(user);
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
        location: "Password Login",
        status: "Success",
      });
    }

    const { sessionJwt, csrfToken } = await createSessionForUser(user, req, {
      authMethod: "password",
      res,
    });

    res.json({
      token: sessionJwt,
      csrfToken,
      user: buildSafeSessionUser(user, institution),
    });
  } catch (err) {
    next(err);
  }
});

// Request 6-digit Email OTP for registration, passwordless student login, or password reset
router.post(
  "/otp/request",
  otpRequestIpLimiter,
  otpRequestEmailLimiter,
  async (req, res, next) => {
    try {
      const purpose = String(req.body?.purpose || "").trim();
      const normalized = String(req.body?.email || "")
        .trim()
        .toLowerCase();

      if (!["register", "login", "reset_password"].includes(purpose)) {
        throw new HttpError(400, "Unsupported OTP verification purpose");
      }
      if (!isValidEmail(normalized)) {
        throw new HttpError(400, "Please enter a valid email address");
      }

      if (purpose === "register") {
        const prepared = await prepareRegistrationPayload(req.body);
        const challenge = await createOtpChallenge({
          req,
          email: prepared.email,
          purpose: "register",
          recipientName: prepared.name,
          pendingData: prepared,
          isSynthetic: false,
        });

        return res.json({
          ok: true,
          purpose: "register",
          ...challenge,
          message: "6-digit verification code sent to your email address.",
        });
      }

      const existingUser = await User.findOne({ email: normalized }).lean();
      if (purpose === "login") {
        // Passwordless OTP login is reserved for active student accounts; synthetic response prevents enumeration
        const eligible = Boolean(
          existingUser &&
            existingUser.role === "student" &&
            existingUser.status !== "Suspended"
        );
        const challenge = await createOtpChallenge({
          req,
          email: normalized,
          purpose: "login",
          userId: eligible ? existingUser.id : null,
          recipientName: eligible ? existingUser.name : "Student",
          isSynthetic: !eligible,
        });

        return res.json({
          ok: true,
          purpose: "login",
          ...challenge,
          message:
            "If an eligible student account is registered with this email, a 6-digit login code has been sent.",
        });
      }

      // purpose === "reset_password" (anti-enumeration response)
      const resetEligible = Boolean(
        existingUser && existingUser.status !== "Suspended"
      );
      const challenge = await createOtpChallenge({
        req,
        email: normalized,
        purpose: "reset_password",
        userId: resetEligible ? existingUser.id : null,
        recipientName: resetEligible ? existingUser.name : "User",
        isSynthetic: !resetEligible,
      });

      return res.json({
        ok: true,
        purpose: "reset_password",
        ...challenge,
        message:
          "If an active account exists for that email address, a 6-digit password reset code has been sent.",
      });
    } catch (err) {
      if (err?.retryAfterSeconds) {
        res.setHeader("Retry-After", String(err.retryAfterSeconds));
      }
      next(err);
    }
  }
);

// Verify 6-digit Email OTP and complete action atomically
router.post(
  "/otp/verify",
  otpVerifyIpLimiter,
  otpVerifyEmailLimiter,
  async (req, res, next) => {
    try {
      const purpose = String(req.body?.purpose || "").trim();
      const email = String(req.body?.email || "")
        .trim()
        .toLowerCase();
      const challengeId = String(req.body?.challengeId || "").trim();
      const otp = String(req.body?.otp || "").trim();

      if (!["register", "login", "reset_password"].includes(purpose)) {
        throw new HttpError(400, "Unsupported OTP verification purpose");
      }
      if (!isValidEmail(email)) {
        throw new HttpError(400, "Valid email address is required");
      }

      if (purpose === "reset_password") {
        const newPassword = String(req.body?.newPassword || "");
        if (newPassword.length < 6) {
          throw new HttpError(
            400,
            "New password must be at least 6 characters"
          );
        }
      }

      const consumed = await consumeOtpChallenge({
        req,
        challengeId,
        email,
        purpose,
        otp,
      });

      if (purpose === "register") {
        const pending = consumed.pendingData || {};
        const { user: createdUser, institution } = await finalizeAccountCreation({
          ...pending,
          emailVerified: true,
          authProviders: ["password"],
          onboardingRequired: false,
          sourceAction: "USER_REGISTERED",
        });

        const { sessionJwt, csrfToken } = await createSessionForUser(
          createdUser,
          req,
          { authMethod: "password", res }
        );

        return res.status(201).json({
          token: sessionJwt,
          csrfToken,
          user: buildSafeSessionUser(createdUser, institution),
        });
      }

      if (purpose === "login") {
        const user = await User.findOne({ id: consumed.userId }).lean();
        if (!user || user.role !== "student" || user.status === "Suspended") {
          throw new HttpError(403, "Account is not eligible for student OTP sign-in");
        }

        const now = new Date().toISOString();
        await User.updateOne(
          { id: user.id },
          {
            $set: {
              lastLogin: now,
              emailVerified: true,
              ...(user.emailVerifiedAt ? {} : { emailVerifiedAt: now }),
            },
          }
        );
        if (user.studentId) {
          await Student.updateOne(
            { id: user.studentId },
            {
              $set: {
                emailVerified: true,
                emailVerifiedAt: user.emailVerifiedAt || now,
              },
            }
          );
          await pushStudentAccessActivity(user.studentId, {
            device: "Email OTP Session",
            location: "Passwordless Login",
            status: "Success",
          });
        }

        await appendAuditLog({
          actorName: user.name,
          actorRole: "STUDENT",
          action: "USER_LOGIN_OTP",
          target: user.email,
          details: "Signed into student workspace via Email OTP verification",
          instituteId: user.instituteId || null,
          studentId: user.studentId || null,
          isDemo: Boolean(user.isDemo),
        });

        const { sessionJwt, csrfToken } = await createSessionForUser(user, req, {
          authMethod: "otp",
          res,
        });

        return res.json({
          token: sessionJwt,
          csrfToken,
          user: buildSafeSessionUser({ ...user, emailVerified: true }, null),
        });
      }

      // purpose === "reset_password"
      const newPassword = String(req.body?.newPassword || "");
      const user = await User.findOne({ id: consumed.userId }).lean();
      if (!user || user.status === "Suspended") {
        throw new HttpError(404, "Target account unavailable");
      }

      const nextHash = await bcrypt.hash(newPassword, 10);
      const nextProviders = Array.isArray(user.authProviders)
        ? [...new Set([...user.authProviders, "password"])]
        : user.googleSub
          ? ["google", "password"]
          : ["password"];
      const nowIso = new Date().toISOString();

      await User.updateOne(
        { id: user.id },
        {
          $set: {
            passwordHash: nextHash,
            authProviders: nextProviders,
            emailVerified: true,
            emailVerifiedAt: user.emailVerifiedAt || nowIso,
          },
        }
      );

      // Revoke ALL active sessions for this user after password reset
      const revoked = await revokeAllUserSessions(user.id, {
        reason: "Password reset via Email OTP",
      });
      clearSessionCookies(res);

      if (user.studentId) {
        await Student.updateOne(
          { id: user.studentId },
          {
            $set: {
              emailVerified: true,
              emailVerifiedAt: user.emailVerifiedAt || nowIso,
            },
          }
        );
        await pushStudentAccessActivity(user.studentId, {
          device: "Security Recovery",
          location: "Password Reset (OTP)",
          status: "Sessions Revoked",
        });
        await pushStudentActivity(user.studentId, {
          title: "Password reset completed",
          detail: "All previous web sessions were revoked after Email OTP password reset",
          type: "security",
        });
      }

      await appendAuditLog({
        actorName: user.name,
        actorRole: user.role.toUpperCase(),
        action: "PASSWORD_RESET",
        target: user.email,
        details: `Reset password via Email OTP and revoked ${revoked.modifiedCount} active session(s)`,
        instituteId: user.instituteId || null,
        studentId: user.studentId || null,
        isDemo: Boolean(user.isDemo),
      });

      return res.json({
        ok: true,
        reset: true,
        sessionsRevoked: revoked.modifiedCount,
        message: "Password reset successfully. Sign in with your new password.",
      });
    } catch (err) {
      next(err);
    }
  }
);

// Registration endpoint strictly requires verified Email OTP challenge
router.post("/register", registerLimiter, async (req, res, next) => {
  try {
    const challengeId = String(req.body?.otpChallengeId || "").trim();
    const otp = String(req.body?.otp || "").trim();
    const normalized = String(req.body?.email || "")
      .trim()
      .toLowerCase();

    if (!challengeId || !otp) {
      throw new HttpError(
        400,
        "Email OTP verification is required before creating an account."
      );
    }

    const consumed = await consumeOtpChallenge({
      req,
      challengeId,
      email: normalized,
      purpose: "register",
      otp,
    });

    const pending =
      consumed.pendingData || (await prepareRegistrationPayload(req.body));

    const { user: createdUser, institution } = await finalizeAccountCreation({
      ...pending,
      emailVerified: true,
      authProviders: ["password"],
      sourceAction: "USER_REGISTERED",
    });

    const { sessionJwt, csrfToken } = await createSessionForUser(
      createdUser,
      req,
      { authMethod: "password", res }
    );

    res.status(201).json({
      token: sessionJwt,
      csrfToken,
      user: buildSafeSessionUser(createdUser, institution),
    });
  } catch (err) {
    next(err);
  }
});

// Authenticated Email Address Change with Email OTP
router.post(
  "/email-change/request-otp",
  requireAuth,
  otpRequestIpLimiter,
  otpRequestEmailLimiter,
  async (req, res, next) => {
    try {
      const newEmail = String(req.body?.newEmail || "")
        .trim()
        .toLowerCase();
      const currentPassword = String(req.body?.currentPassword || "");

      if (!isValidEmail(newEmail)) {
        throw new HttpError(400, "Enter a valid new email address");
      }

      const user = await User.findOne({ id: req.user.id }).lean();
      if (!user) {
        throw new HttpError(404, "Account not found");
      }
      if (newEmail === user.email) {
        throw new HttpError(400, "New email matches your current email address");
      }

      if (user.passwordHash) {
        if (!currentPassword) {
          throw new HttpError(
            400,
            "Current password is required to initiate an email address change"
          );
        }
        const okPw = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!okPw) {
          throw new HttpError(401, "Current password is incorrect");
        }
      }

      const conflict = await User.findOne({ email: newEmail })
        .select("id")
        .lean();
      if (conflict) {
        throw new HttpError(409, "This email address is already registered");
      }

      const challenge = await createOtpChallenge({
        req,
        email: newEmail,
        purpose: "change_email",
        userId: user.id,
        sessionId: req.session.id,
        recipientName: user.name,
        pendingData: { newEmail, previousEmail: user.email },
        isSynthetic: false,
      });

      res.json({
        ok: true,
        purpose: "change_email",
        newEmail,
        ...challenge,
        message: `Verification code sent to ${newEmail}.`,
      });
    } catch (err) {
      if (err?.retryAfterSeconds) {
        res.setHeader("Retry-After", String(err.retryAfterSeconds));
      }
      next(err);
    }
  }
);

router.post(
  "/email-change/verify-otp",
  requireAuth,
  otpVerifyIpLimiter,
  otpVerifyEmailLimiter,
  async (req, res, next) => {
    try {
      const newEmail = String(req.body?.newEmail || "")
        .trim()
        .toLowerCase();
      const challengeId = String(req.body?.challengeId || "").trim();
      const otp = String(req.body?.otp || "").trim();

      if (!isValidEmail(newEmail)) {
        throw new HttpError(400, "Valid email address is required");
      }

      const consumed = await consumeOtpChallenge({
        req,
        challengeId,
        email: newEmail,
        purpose: "change_email",
        otp,
        sessionId: req.session.id,
        expectedUserId: req.user.id,
      });

      const targetEmail = String(
        consumed.pendingData?.newEmail || newEmail
      ).toLowerCase();

      const conflict = await User.findOne({
        email: targetEmail,
        id: { $ne: req.user.id },
      })
        .select("id")
        .lean();
      if (conflict) {
        throw new HttpError(409, "This email address is already in use");
      }

      const user = await User.findOne({ id: req.user.id }).lean();
      if (!user) {
        throw new HttpError(404, "Account not found");
      }

      const nowIso = new Date().toISOString();
      await User.updateOne(
        { id: user.id },
        {
          $set: {
            email: targetEmail,
            emailVerified: true,
            emailVerifiedAt: nowIso,
          },
        }
      );

      if (user.studentId) {
        await Student.updateOne(
          { id: user.studentId },
          {
            $set: {
              email: targetEmail,
              emailVerified: true,
              emailVerifiedAt: nowIso,
            },
          }
        );
        await Notification.create({
          id: createId("not"),
          studentId: user.studentId,
          category: "Security",
          title: "Verified email address updated",
          message: `Your verified account email was updated to ${targetEmail} via Email OTP.`,
          timestamp: nowIso,
          read: false,
          sortOrder: Date.now(),
        });
      }

      if (user.role === "institute" && user.instituteId) {
        await Institution.updateOne(
          { id: user.instituteId },
          { $set: { "nodalOfficer.email": targetEmail } }
        );
      }

      // Revoke all other sessions and rotate active session cookie
      await revokeAllUserSessions(user.id, {
        reason: "Account email address updated",
        excludeSessionId: req.session.id,
      });

      const updatedUser = await User.findOne({ id: user.id }).lean();
      const rotated = await rotateSession(
        req.session,
        updatedUser,
        req.authTransport === "cookie" ? res : null
      );

      await appendAuditLog({
        actorName: user.name,
        actorRole: user.role.toUpperCase(),
        action: "EMAIL_CHANGED",
        target: `${user.email} -> ${targetEmail}`,
        details: "Updated verified account email via Email OTP and rotated sessions",
        instituteId: user.instituteId || null,
        studentId: user.studentId || null,
        isDemo: Boolean(user.isDemo),
      });

      const inst = await loadUserInstitution(updatedUser);
      res.json({
        ok: true,
        user: buildSafeSessionUser(updatedUser, inst),
        csrfToken: rotated?.csrfToken || req.session.csrfToken,
        ...(req.authTransport !== "cookie" && rotated?.sessionJwt
          ? { token: rotated.sessionJwt }
          : {}),
      });
    } catch (err) {
      next(err);
    }
  }
);

// Mobile SMS OTP endpoint (explicitly blocked unless valid SMS provider + testing configured)
router.post(
  "/mobile-otp/request",
  requireAuth,
  otpRequestIpLimiter,
  async (req, res, next) => {
    try {
      await sendSmsOtp({
        mobile: String(req.body?.mobile || ""),
        otp: "000000",
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// Google OAuth 2.0 Authorization Code + PKCE + State + Nonce Start
router.get("/google/start", loginLimiter, async (req, res) => {
  try {
    const mode = String(req.query.mode || "signin").trim().toLowerCase();
    const { state, url } = await createGoogleAuthTransaction({ mode });
    setOAuthStateCookie(res, state);
    return res.redirect(302, url);
  } catch (err) {
    return redirectToClientLogin(res, {
      googleError:
        err?.message || "Google authentication is not configured yet.",
    });
  }
});

// Google OAuth 2.0 Callback
router.get("/google/callback", loginLimiter, async (req, res) => {
  try {
    if (req.query.error) {
      return redirectToClientLogin(res, {
        googleError: `Google authentication declined: ${String(req.query.error)}`,
      });
    }

    const code = String(req.query.code || "").trim();
    const state = String(req.query.state || "").trim();
    if (!code || !state) {
      return redirectToClientLogin(res, {
        googleError: "Incomplete Google OAuth callback parameters.",
      });
    }

    const cookieValid = verifyAndClearOAuthStateCookie(req, res, state);
    if (!cookieValid) {
      return redirectToClientLogin(res, {
        googleError:
          "Invalid or missing OAuth security cookie. Please try signing in with Google again.",
      });
    }

    const tx = await consumeOAuthStateTransaction(state);
    const tokenPayload = await exchangeGoogleCodeForTokens({
      code,
      codeVerifier: tx.codeVerifier,
    });
    const googleProfile = await verifyGoogleIdToken({
      idToken: tokenPayload.id_token,
      expectedNonce: tx.nonce,
    });

    const outcome = await resolveGoogleIdentity({
      googleProfile,
      req,
      res,
    });

    if (outcome.outcome === "link_required") {
      return redirectToClientLogin(res, {
        google: "link_required",
        linkToken: outcome.linkToken,
        email: outcome.email,
      });
    }

    return redirectToClientLogin(res, {
      google: "success",
      ...(outcome.onboardingRequired ? { onboarding: "1" } : {}),
    });
  } catch (err) {
    return redirectToClientLogin(res, {
      googleError:
        err?.message || "Google sign-in could not be verified safely.",
    });
  }
});

// Direct Google OIDC ID Token verification (used cleanly by Google One Tap / verified SDK clients)
router.post("/google/verify-token", loginLimiter, async (req, res, next) => {
  try {
    const idToken = String(req.body?.idToken || "").trim();
    const expectedNonce = req.body?.nonce
      ? String(req.body.nonce).trim()
      : null;

    const googleProfile = await verifyGoogleIdToken({
      idToken,
      expectedNonce,
    });

    const outcome = await resolveGoogleIdentity({
      googleProfile,
      req,
      res,
    });

    if (outcome.outcome === "link_required") {
      return res.status(409).json({
        code: "GOOGLE_LINK_AUTH_REQUIRED",
        linkToken: outcome.linkToken,
        email: outcome.email,
        role: outcome.role,
        message: outcome.message,
      });
    }

    const status = outcome.outcome === "registered" ? 201 : 200;
    return res.status(status).json({
      user: outcome.user,
      csrfToken: outcome.csrfToken,
      token: outcome.token,
      onboardingRequired: outcome.onboardingRequired,
    });
  } catch (err) {
    next(err);
  }
});

// Secure Google Account Linking (requires authenticating the existing account first)
router.post("/google/link", loginLimiter, async (req, res, next) => {
  try {
    const linkToken = String(req.body?.linkToken || "").trim();
    const password = String(req.body?.password || "");

    const challenge = await consumeGoogleLinkChallenge(linkToken);
    const user = await User.findOne({ id: challenge.userId }).lean();
    if (!user) {
      throw new HttpError(404, "Target account no longer exists");
    }
    if (user.status === "Suspended") {
      throw new HttpError(403, "This account has been suspended");
    }
    if (user.email !== challenge.email) {
      throw new HttpError(403, "Account email mismatch during Google linking");
    }
    if (user.googleSub && user.googleSub !== challenge.googleSub) {
      throw new HttpError(
        409,
        "A different Google account is already linked to this user"
      );
    }
    if (!user.passwordHash || !password) {
      throw new HttpError(
        400,
        "Enter your existing Eduraksh account password to link Google Sign-In."
      );
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      throw new HttpError(
        401,
        "Incorrect password. Google account linking aborted."
      );
    }

    const duplicateSub = await User.findOne({
      googleSub: challenge.googleSub,
      id: { $ne: user.id },
    })
      .select("id")
      .lean();
    if (duplicateSub) {
      throw new HttpError(
        409,
        "This Google account is already linked to a different Eduraksh user."
      );
    }

    const nowIso = new Date().toISOString();
    const nextProviders = Array.isArray(user.authProviders)
      ? [...new Set([...user.authProviders, "google"])]
      : ["password", "google"];

    await User.updateOne(
      { id: user.id },
      {
        $set: {
          googleSub: challenge.googleSub,
          authProviders: nextProviders,
          emailVerified: true,
          emailVerifiedAt: user.emailVerifiedAt || nowIso,
          lastLogin: nowIso,
        },
      }
    );

    if (user.studentId) {
      await Student.updateOne(
        { id: user.studentId },
        {
          $set: {
            emailVerified: true,
            emailVerifiedAt: user.emailVerifiedAt || nowIso,
          },
        }
      );
      await pushStudentAccessActivity(user.studentId, {
        device: "Account Security",
        location: "Google Account Linked",
        status: "Verified",
      });
    }

    await appendAuditLog({
      actorName: user.name,
      actorRole: user.role.toUpperCase(),
      action: "GOOGLE_ACCOUNT_LINKED",
      target: user.email,
      details: "Linked Google identity after verifying existing account password",
      instituteId: user.instituteId || null,
      studentId: user.studentId || null,
      isDemo: Boolean(user.isDemo),
    });

    const updatedUser = await User.findOne({ id: user.id }).lean();
    const inst = await loadUserInstitution(updatedUser);
    const { sessionJwt, csrfToken } = await createSessionForUser(
      updatedUser,
      req,
      { authMethod: "google", res }
    );

    res.json({
      user: buildSafeSessionUser(updatedUser, inst),
      csrfToken,
      token: sessionJwt,
    });
  } catch (err) {
    next(err);
  }
});

// Active session verification + automatic periodic rotation
router.get("/me", requireAuth, async (req, res, next) => {
  try {
    let csrfToken = req.session.csrfToken;
    let activeSession = req.session;

    const ageSinceRotate =
      Date.now() - new Date(req.session.rotatedAt || 0).getTime();
    if (ageSinceRotate >= env.sessionRotateIntervalMs) {
      const userDoc = await User.findOne({ id: req.user.id }).lean();
      if (userDoc) {
        const rotated = await rotateSession(
          req.session,
          userDoc,
          req.authTransport === "cookie" ? res : null
        );
        if (rotated) {
          csrfToken = rotated.csrfToken;
          activeSession = rotated.session;
        }
      }
    } else {
      await AuthSession.updateOne(
        { id: req.session.id },
        { $set: { lastSeenAt: new Date() } }
      );
    }

    res.json({
      user: req.user,
      csrfToken,
      session: {
        id: activeSession.id,
        authMethod: activeSession.authMethod,
        expiresAt: activeSession.expiresAt,
        rotatedAt: activeSession.rotatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post("/session/rotate", requireAuth, async (req, res, next) => {
  try {
    const userDoc = await User.findOne({ id: req.user.id }).lean();
    if (!userDoc) {
      throw new HttpError(404, "Account not found");
    }
    const rotated = await rotateSession(
      req.session,
      userDoc,
      req.authTransport === "cookie" ? res : null
    );
    if (!rotated) {
      throw new HttpError(401, "Session could not be rotated");
    }
    res.json({
      ok: true,
      csrfToken: rotated.csrfToken,
      ...(req.authTransport !== "cookie" ? { token: rotated.sessionJwt } : {}),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/sessions", requireAuth, async (req, res, next) => {
  try {
    const sessions = await listUserSessions(req.user.id, req.session.id);
    res.json({ sessions });
  } catch (err) {
    next(err);
  }
});

router.delete("/sessions/:sessionId", requireAuth, async (req, res, next) => {
  try {
    const target = await AuthSession.findOne({
      id: req.params.sessionId,
      userId: req.user.id,
    }).lean();
    if (!target) {
      throw new HttpError(404, "Session not found");
    }
    await revokeSessionById(target.id, "Revoked manually by user");
    if (target.id === req.session.id) {
      clearSessionCookies(res);
    }
    res.json({ ok: true, revokedCurrent: target.id === req.session.id });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", async (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME] || "";
  const header = req.headers.authorization || "";
  const bearerToken = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const rawToken = cookieToken || bearerToken;

  if (rawToken) {
    try {
      const payload = jwt.verify(rawToken, env.jwtSecret);
      if (payload?.sid) {
        await revokeSessionById(payload.sid, "User logged out");
        await appendAuditLog({
          actorName: "Portal User",
          actorRole: String(payload.role || "USER").toUpperCase(),
          action: "USER_LOGOUT",
          target: String(payload.sub || "session"),
          details: `Signed out and revoked session ${payload.sid}`,
          instituteId: payload.instituteId || null,
          studentId: payload.studentId || null,
        }).catch(() => {});
      }
    } catch {
      // Even expired/tampered logout clears cookies cleanly
    }
  }

  clearSessionCookies(res);
  res.json({ ok: true });
});

router.post("/logout-all", requireAuth, async (req, res, next) => {
  try {
    const result = await revokeAllUserSessions(req.user.id, {
      reason: "User signed out of all devices",
    });
    clearSessionCookies(res);
    await appendAuditLog({
      actorName: req.user.name,
      actorRole: req.user.role.toUpperCase(),
      action: "USER_LOGOUT_ALL",
      target: req.user.email,
      details: `Revoked all ${result.modifiedCount} active sessions`,
      instituteId: req.user.instituteId || null,
      studentId: req.user.studentId || null,
      isDemo: Boolean(req.user.isDemo),
    });
    res.json({ ok: true, revokedCount: result.modifiedCount });
  } catch (err) {
    next(err);
  }
});

router.post("/change-password", requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");

    const user = await User.findOne({ id: req.user.id }).lean();
    if (!user) {
      throw new HttpError(404, "Account not found");
    }

    if (user.passwordHash) {
      const matches = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!matches) {
        throw new HttpError(400, "Current password is incorrect");
      }
    }

    if (newPassword.length < 6) {
      throw new HttpError(400, "New password must be at least 6 characters");
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    const nextProviders = Array.isArray(user.authProviders)
      ? [...new Set([...user.authProviders, "password"])]
      : ["password"];

    await User.updateOne(
      { id: user.id },
      { $set: { passwordHash: nextHash, authProviders: nextProviders } }
    );

    await revokeAllUserSessions(user.id, {
      reason: "Password updated in Security Settings",
      excludeSessionId: req.session.id,
    });
    const rotated = await rotateSession(
      req.session,
      user,
      req.authTransport === "cookie" ? res : null
    );

    if (user.studentId) {
      await pushStudentAccessActivity(user.studentId, {
        device: "Account Settings",
        location: "Password Updated",
        status: "Success",
      });
      await pushStudentActivity(user.studentId, {
        title: "Account password updated",
        detail: "Security credentials rotated via Portal Settings",
        type: "security",
      });
    }

    await appendAuditLog({
      actorName: user.name,
      actorRole: user.role.toUpperCase(),
      action: "PASSWORD_CHANGED",
      target: user.email,
      details: "User updated account password and rotated session credentials",
      instituteId: user.instituteId || null,
      studentId: user.studentId || null,
      isDemo: Boolean(user.isDemo),
    });

    res.json({
      updated: true,
      csrfToken: rotated?.csrfToken || req.session.csrfToken,
      ...(req.authTransport !== "cookie" && rotated?.sessionJwt
        ? { token: rotated.sessionJwt }
        : {}),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
