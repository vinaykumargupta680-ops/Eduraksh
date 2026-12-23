import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { Router } from "express";
import { env, isDemoEnabledNow } from "../config/env.js";
import {
  isEmailOtpConfigured,
} from "../integrations/emailProvider.js";
import { getSmsProviderStatus, sendSmsOtp } from "../integrations/smsProvider.js";
import {
  buildSafeSessionUser,
  checkAllowedOrigin,
  requireAuth,
  requireAuthAllowIncomplete,
  requireRole,
  verifySessionJwt,
} from "../middleware/auth.js";
import { sanitizePublicError } from "../middleware/errorHandler.js";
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
  cancelPendingGoogleRegistration,
  consumeGoogleLinkChallenge,
  consumeOAuthStateTransaction,
  consumePendingGoogleRegistration,
  createGoogleAuthTransaction,
  createGoogleLinkChallenge,
  createPendingGoogleRegistration,
  exchangeGoogleCodeForTokens,
  getPendingGoogleRegistration,
  validateGoogleOnboardingInput,
  verifyGoogleIdToken,
} from "../services/googleAuthService.js";
import {
  buildClientBindHash,
  createOtpChallenge,
  consumeOtpChallenge,
} from "../services/otpService.js";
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
  clearGoogleLinkCookie,
  clearPendingRegistrationCookies,
  clearSessionCookies,
  CSRF_COOKIE_NAME,
  parseCookies,
  readGoogleLinkCookie,
  readPendingRegistrationCookie,
  SESSION_COOKIE_NAME,
  setGoogleLinkCookie,
  setOAuthStateCookie,
  setPendingRegistrationCookies,
  timingSafeStringEqual,
  verifyAndClearOAuthStateCookie,
} from "../utils/cookies.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

const changePasswordLimiter = createRateLimiter({
  keyPrefix: "auth-change-password",
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many password change attempts. Wait a few minutes and try again.",
});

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

function redirectToClientRoute(res, routePath = "/login", params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      qs.set(k, String(v));
    }
  }
  const base = env.primaryClientOrigin.replace(/\/+$/, "");
  const cleanRoute = routePath.startsWith("/") ? routePath : `/${routePath}`;
  const query = qs.toString();
  return res.redirect(302, `${base}${cleanRoute}${query ? `?${query}` : ""}`);
}

function redirectToClientLogin(res, params = {}) {
  return redirectToClientRoute(res, "/login", params);
}

function assertPendingRegistrationCsrf(req, expectedCsrfToken) {
  const origin = String(req.headers.origin || "").replace(/\/+$/, "");
  const allowedOrigins = env.clientOrigins.filter((o) => o && o !== "*");
  if (origin && !allowedOrigins.includes(origin)) {
    throw new HttpError(403, "Blocked cross-origin registration request.");
  }
  const cookies = parseCookies(req.headers.cookie);
  const headerCsrf = String(req.headers["x-csrf-token"] || "").trim();
  const cookieCsrf = String(cookies[CSRF_COOKIE_NAME] || "").trim();
  if (
    !headerCsrf ||
    !timingSafeStringEqual(headerCsrf, expectedCsrfToken) ||
    (cookieCsrf && !timingSafeStringEqual(cookieCsrf, headerCsrf))
  ) {
    throw new HttpError(403, "Invalid or missing registration CSRF token.");
  }
}

async function resolveActiveOnboardingContext(req) {
  const pendingId = readPendingRegistrationCookie(req);
  if (pendingId) {
    const pending = await getPendingGoogleRegistration(pendingId, {
      clientBindHash: buildClientBindHash(req, "google-pending"),
    });
    if (pending) {
      return { mode: "pending_google", pending };
    }
  }

  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME] || "";
  const header = req.headers.authorization || "";
  const bearerToken = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const rawToken = cookieToken || bearerToken;
  const authTransport = cookieToken ? "cookie" : "bearer";

  if (!rawToken) return null;

  let payload;
  try {
    payload = verifySessionJwt(rawToken);
  } catch {
    return null;
  }
  if (!payload?.sid || !payload?.tid) return null;

  const session = await AuthSession.findOne({ id: payload.sid }).lean();
  if (!session || session.revokedAt || new Date(session.expiresAt) <= new Date()) {
    return null;
  }
  if (!timingSafeStringEqual(session.tokenId, payload.tid)) {
    return null;
  }

  const user = await User.findOne({ id: payload.sub }).lean();
  if (!user || user.status === "Suspended" || !user.onboardingRequired) {
    return null;
  }
  if (user.isDemo && !isDemoEnabledNow()) {
    return null;
  }

  return { mode: "incomplete_account", user, session, authTransport };
}

async function resolveGoogleIdentity({ googleProfile, req, res }) {
  const now = new Date().toISOString();

  // 1. Match existing account by Google Subject ID (sub)
  let user = await User.findOne({ googleSub: googleProfile.sub }).lean();
  if (user) {
    if (user.status === "Suspended") {
      throw new HttpError(403, "This account has been suspended by Platform Admin.");
    }
    if (user.isDemo && !isDemoEnabledNow()) {
      const err = new HttpError(403, "Demo accounts are disabled in this environment.");
      err.code = "DEMO_DISABLED";
      throw err;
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
    if (existingByEmail.isDemo && !isDemoEnabledNow()) {
      const err = new HttpError(403, "Demo accounts are disabled in this environment.");
      err.code = "DEMO_DISABLED";
      throw err;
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

  // 3. Do NOT auto-create a permanent account; establish a short-lived pending registration session
  const pendingTx = await createPendingGoogleRegistration({
    googleProfile,
    clientBindHash: buildClientBindHash(req, "google-pending"),
  });

  clearSessionCookies(res);
  setPendingRegistrationCookies(res, {
    pendingId: pendingTx.id,
    csrfToken: pendingTx.csrfToken,
  });

  await appendAuditLog({
    actorName: googleProfile.name || googleProfile.email,
    actorRole: "GUEST",
    action: "GOOGLE_PENDING_REGISTRATION",
    target: googleProfile.email,
    details:
      "Established short-lived Google pending registration session; awaiting explicit student onboarding completion",
  });

  return {
    outcome: "pending_registration",
    pendingRegistration: {
      name: pendingTx.name,
      email: pendingTx.email,
      picture: pendingTx.picture || "",
      emailVerified: true,
      expiresAt: pendingTx.expiresAt,
    },
    csrfToken: pendingTx.csrfToken,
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
    demoEnabled: isDemoEnabledNow(),
    secretsConfigured: Boolean(env.secretAudit?.productionReadySecrets),
    csrfHeaderName: "X-CSRF-Token",
  });
});

router.get("/csrf", async (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const rawSidToken = cookies[SESSION_COOKIE_NAME] || "";
  if (rawSidToken) {
    try {
      const payload = verifySessionJwt(rawSidToken);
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
    const docs = await Institution.find({
      status: "approved",
      ...(isDemoEnabledNow() ? {} : { isDemo: { $ne: true } }),
    })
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

router.post("/login", checkAllowedOrigin, loginLimiter, loginEmailLimiter, async (req, res, next) => {
  try {
    const normalized = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");
    const rawExpectedRole = String(
      req.body?.expectedRole || req.body?.portalRole || req.body?.role || ""
    )
      .trim()
      .toLowerCase();
    const expectedRole =
      rawExpectedRole === "college" ? "institute" : rawExpectedRole;

    if (
      expectedRole &&
      !["student", "institute", "admin", "aicte"].includes(expectedRole)
    ) {
      throw new HttpError(400, "Invalid workspace role specified.");
    }

    if (!normalized || !password) {
      throw new HttpError(400, "Email and password are required");
    }

    const user = await User.findOne({ email: normalized }).lean();
    if (!user) {
      throw new HttpError(401, "Invalid email or password");
    }
    if (user.isDemo && !isDemoEnabledNow()) {
      const demoErr = new HttpError(
        403,
        "Demo authentication and demo accounts are disabled in production."
      );
      demoErr.code = "DEMO_DISABLED";
      throw demoErr;
    }
    if (!user.passwordHash) {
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

    const roleMatches =
      !expectedRole ||
      (expectedRole === "student" && user.role === "student") ||
      (expectedRole === "institute" && user.role === "institute") ||
      (["admin", "aicte"].includes(expectedRole) &&
        ["admin", "aicte"].includes(user.role));
    if (!roleMatches) {
      await appendAuditLog({
        actorName: user.name,
        actorRole: user.role.toUpperCase(),
        action: "LOGIN_ROLE_MISMATCH_BLOCKED",
        target: user.email,
        details: `Blocked ${user.role} credential sign-in attempt on ${expectedRole} portal flow`,
        instituteId: user.instituteId || null,
        studentId: user.studentId || null,
        isDemo: Boolean(user.isDemo),
      });
      const mismatchErr = new HttpError(
        403,
        `These credentials belong to a ${user.role === "institute" ? "College" : user.role} account. Please use the matching login tab.`
      );
      mismatchErr.code = "ROLE_MISMATCH";
      throw mismatchErr;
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
        const requestedRole = String(
          req.body?.role || req.body?.portalRole || ""
        )
          .trim()
          .toLowerCase();
        if (requestedRole && requestedRole !== "student") {
          throw new HttpError(
            403,
            "Passwordless Email OTP login is permitted only for Student accounts."
          );
        }

        // Passwordless OTP login is reserved for active student accounts; synthetic response prevents enumeration
        const eligible = Boolean(
          existingUser &&
            existingUser.role === "student" &&
            existingUser.status !== "Suspended" &&
            (!existingUser.isDemo || isDemoEnabledNow())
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
        existingUser &&
          existingUser.status !== "Suspended" &&
          (!existingUser.isDemo || isDemoEnabledNow())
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
  checkAllowedOrigin,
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
        if (user.isDemo && !isDemoEnabledNow()) {
          const demoErr = new HttpError(403, "Demo accounts are disabled in this environment.");
          demoErr.code = "DEMO_DISABLED";
          throw demoErr;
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
      if (user.isDemo && !isDemoEnabledNow()) {
        const demoErr = new HttpError(403, "Demo accounts are disabled in this environment.");
        demoErr.code = "DEMO_DISABLED";
        throw demoErr;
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
router.post("/register", checkAllowedOrigin, registerLimiter, async (req, res, next) => {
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
    const requestedRole = String(req.query.role || "")
      .trim()
      .toLowerCase();
    if (requestedRole && requestedRole !== "student") {
      return redirectToClientLogin(res, {
        googleError:
          "Google authentication is supported only for Student onboarding.",
      });
    }
    const mode = String(req.query.mode || "signin").trim().toLowerCase();
    const { state, url } = await createGoogleAuthTransaction({ mode });
    setOAuthStateCookie(res, state);
    return res.redirect(302, url);
  } catch (err) {
    const safe = sanitizePublicError(err);
    return redirectToClientLogin(res, {
      googleError:
        safe.message || "Google authentication is not configured yet.",
    });
  }
});

// Google OAuth 2.0 Callback
router.get("/google/callback", loginLimiter, async (req, res) => {
  try {
    if (req.query.error) {
      const errCode = String(req.query.error || "").trim().toLowerCase();
      return redirectToClientLogin(res, {
        googleError:
          errCode === "access_denied"
            ? "Google sign-in was cancelled."
            : "Google authentication was declined or could not complete.",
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
      setGoogleLinkCookie(res, {
        linkToken: outcome.linkToken,
        email: outcome.email,
      });
      return redirectToClientLogin(res, {
        google: "link_required",
      });
    }

    if (
      outcome.outcome === "pending_registration" ||
      outcome.onboardingRequired
    ) {
      return redirectToClientRoute(res, "/complete-registration", {
        source: "google",
      });
    }

    return redirectToClientLogin(res, {
      google: "success",
    });
  } catch (err) {
    const safe = sanitizePublicError(err);
    return redirectToClientLogin(res, {
      googleError:
        safe.message || "Google sign-in could not be verified safely.",
    });
  }
});

// Direct Google OIDC ID Token verification (used cleanly by Google One Tap / verified SDK clients)
router.post("/google/verify-token", checkAllowedOrigin, loginLimiter, async (req, res, next) => {
  try {
    const requestedRole = String(req.body?.role || "")
      .trim()
      .toLowerCase();
    if (requestedRole && requestedRole !== "student") {
      throw new HttpError(
        403,
        "Google authentication is supported only for Student onboarding."
      );
    }
    const idToken = String(req.body?.idToken || "").trim();
    const expectedNonce = req.body?.nonce
      ? String(req.body.nonce).trim()
      : null;

    const googleProfile = await verifyGoogleIdToken({
      idToken,
      expectedNonce,
      enforceReplayGuard: true,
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

    if (outcome.outcome === "pending_registration") {
      return res.status(200).json({
        outcome: "pending_registration",
        pendingRegistration: outcome.pendingRegistration,
        csrfToken: outcome.csrfToken,
        onboardingRequired: true,
      });
    }

    return res.status(200).json({
      outcome: "authenticated",
      user: outcome.user,
      csrfToken: outcome.csrfToken,
      token: outcome.token,
      onboardingRequired: outcome.onboardingRequired,
    });
  } catch (err) {
    next(err);
  }
});

// Inspect active Google pending registration OR incomplete Google account onboarding state
router.get("/google/pending", async (req, res, next) => {
  try {
    const context = await resolveActiveOnboardingContext(req);
    if (!context) {
      throw new HttpError(
        401,
        "Your Google registration session is missing or expired. Please click Continue with Google again."
      );
    }

    if (context.mode === "pending_google") {
      res.setHeader("X-CSRF-Token", context.pending.csrfToken);
      return res.json({
        mode: "pending_google",
        pendingRegistration: {
          name: context.pending.name,
          email: context.pending.email,
          picture: context.pending.picture || "",
          emailVerified: true,
          dob: "",
          gender: "",
          mobile: "",
          mobileVerified: false,
          expiresAt: context.pending.expiresAt,
        },
        csrfToken: context.pending.csrfToken,
      });
    }

    const student = context.user.studentId
      ? await Student.findOne({ id: context.user.studentId }).lean()
      : null;
    res.setHeader("X-CSRF-Token", context.session.csrfToken);
    return res.json({
      mode: "incomplete_account",
      pendingRegistration: {
        name: context.user.name || "",
        email: context.user.email,
        picture: "",
        emailVerified: Boolean(context.user.emailVerified),
        dob: student?.dob || "",
        gender: student?.gender || "",
        mobile: context.user.mobile || student?.mobile || "",
        mobileVerified: Boolean(context.user.mobileVerified),
        expiresAt: context.session.expiresAt,
      },
      csrfToken: context.session.csrfToken,
    });
  } catch (err) {
    next(err);
  }
});

// Complete mandatory Google student onboarding & create/activate the Student account
router.post(
  "/google/complete-registration",
  loginLimiter,
  async (req, res, next) => {
    try {
      const context = await resolveActiveOnboardingContext(req);
      if (!context) {
        throw new HttpError(
          401,
          "Your Google registration session expired or was cancelled. Please click Continue with Google again."
        );
      }

      if (context.mode === "pending_google") {
        assertPendingRegistrationCsrf(req, context.pending.csrfToken);
        const validated = validateGoogleOnboardingInput(req.body);

        const consumed = await consumePendingGoogleRegistration(context.pending.id);
        const { user: createdUser } = await finalizeAccountCreation({
          name: validated.name,
          email: consumed.email,
          passwordHash: "",
          role: "student",
          googleSub: consumed.googleSub,
          authProviders: ["google"],
          emailVerified: true,
          onboardingRequired: false,
          dob: validated.dob,
          gender: validated.gender,
          mobile: validated.mobile,
          termsAcceptedAt: new Date().toISOString(),
          privacyAcceptedAt: new Date().toISOString(),
          sourceAction: "USER_REGISTERED_GOOGLE",
        });

        const { sessionJwt, csrfToken } = await createSessionForUser(
          createdUser,
          req,
          { authMethod: "google", res }
        );
        clearPendingRegistrationCookies(res);

        return res.status(201).json({
          user: buildSafeSessionUser(createdUser, null),
          csrfToken,
          token: sessionJwt,
          onboardingCompleted: true,
        });
      }

      // Incomplete existing Google student account finishing mandatory onboarding
      if (context.authTransport === "cookie") {
        assertPendingRegistrationCsrf(req, context.session.csrfToken);
      }
      const validated = validateGoogleOnboardingInput(req.body);
      const nowIso = new Date().toISOString();

      await User.updateOne(
        { id: context.user.id },
        {
          $set: {
            name: validated.name,
            mobile: validated.mobile,
            mobileVerified: false,
            mobileVerifiedAt: null,
            onboardingRequired: false,
            termsAcceptedAt: nowIso,
            privacyAcceptedAt: nowIso,
            lastLogin: nowIso,
          },
        }
      );

      if (context.user.studentId) {
        await Student.updateOne(
          { id: context.user.studentId },
          {
            $set: {
              name: validated.name,
              dob: validated.dob,
              gender: validated.gender,
              mobile: validated.mobile,
              mobileVerified: false,
              mobileVerifiedAt: null,
              emailVerified: true,
              emailVerifiedAt: context.user.emailVerifiedAt || nowIso,
              onboardingCompleted: true,
              termsAcceptedAt: nowIso,
              privacyAcceptedAt: nowIso,
            },
          }
        );
        await pushStudentAccessActivity(context.user.studentId, {
          device: "Google Onboarding",
          location: "Registration Completed",
          status: "Success",
        });
      }

      const updatedUser = await User.findOne({ id: context.user.id }).lean();
      const inst = await loadUserInstitution(updatedUser);

      await appendAuditLog({
        actorName: updatedUser.name,
        actorRole: updatedUser.role.toUpperCase(),
        action: "GOOGLE_ONBOARDING_COMPLETED",
        target: updatedUser.email,
        details:
          "Completed mandatory onboarding details and policy consent for existing Google account",
        instituteId: updatedUser.instituteId || null,
        studentId: updatedUser.studentId || null,
        isDemo: Boolean(updatedUser.isDemo),
      });

      const rotated = await rotateSession(
        context.session,
        updatedUser,
        context.authTransport === "cookie" ? res : null
      );

      return res.json({
        user: buildSafeSessionUser(updatedUser, inst),
        csrfToken: rotated?.csrfToken || context.session.csrfToken,
        ...(context.authTransport !== "cookie" && rotated?.sessionJwt
          ? { token: rotated.sessionJwt }
          : {}),
        onboardingCompleted: true,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get("/google/link-context", loginLimiter, (req, res) => {
  const ctx = readGoogleLinkCookie(req);
  if (!ctx?.linkToken) {
    return res.status(401).json({ message: "Google link session expired." });
  }
  return res.json({ email: ctx.email || "" });
});

// Cancel pending registration safely without leaving or deleting permanent accounts
router.post("/google/cancel-registration", checkAllowedOrigin, loginLimiter, async (req, res, next) => {
  try {
    const context = await resolveActiveOnboardingContext(req);
    if (!context) {
      clearPendingRegistrationCookies(res);
      return res.json({ ok: true, cancelled: true });
    }

    if (context.mode === "pending_google") {
      assertPendingRegistrationCsrf(req, context.pending.csrfToken);
      await cancelPendingGoogleRegistration(context.pending.id);
      clearPendingRegistrationCookies(res);

      await appendAuditLog({
        actorName: context.pending.name || context.pending.email,
        actorRole: "GUEST",
        action: "GOOGLE_REGISTRATION_CANCELLED",
        target: context.pending.email,
        details:
          "User cancelled Google registration before account creation; no permanent student record created",
      });

      return res.json({ ok: true, cancelled: true });
    }

    if (context.authTransport === "cookie") {
      assertPendingRegistrationCsrf(req, context.session.csrfToken);
    }
    await revokeSessionById(
      context.session.id,
      "User cancelled incomplete onboarding session"
    );
    clearSessionCookies(res);

    await appendAuditLog({
      actorName: context.user.name,
      actorRole: context.user.role.toUpperCase(),
      action: "GOOGLE_ONBOARDING_CANCELLED",
      target: context.user.email,
      details:
        "Signed out incomplete Google onboarding session while preserving existing account",
      instituteId: context.user.instituteId || null,
      studentId: context.user.studentId || null,
      isDemo: Boolean(context.user.isDemo),
    });

    return res.json({ ok: true, cancelled: true, accountPreserved: true });
  } catch (err) {
    next(err);
  }
});

// Secure Google Account Linking (requires authenticating the existing account first)
router.post("/google/link", checkAllowedOrigin, loginLimiter, async (req, res, next) => {
  try {
    const cookieCtx = readGoogleLinkCookie(req);
    const linkToken = String(
      req.body?.linkToken || cookieCtx?.linkToken || ""
    ).trim();
    const password = String(req.body?.password || "");

    const challenge = await consumeGoogleLinkChallenge(linkToken);
    clearGoogleLinkCookie(res);
    const user = await User.findOne({ id: challenge.userId }).lean();
    if (!user) {
      throw new HttpError(404, "Target account no longer exists");
    }
    if (user.status === "Suspended") {
      throw new HttpError(403, "This account has been suspended");
    }
    if (user.isDemo && !isDemoEnabledNow()) {
      const demoErr = new HttpError(403, "Demo accounts are disabled in this environment.");
      demoErr.code = "DEMO_DISABLED";
      throw demoErr;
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
      await appendAuditLog({
        actorName: user.name,
        actorRole: user.role.toUpperCase(),
        action: "GOOGLE_LINK_AUTH_FAILED",
        target: user.email,
        details: "Blocked Google linking attempt due to incorrect existing account password",
        instituteId: user.instituteId || null,
        studentId: user.studentId || null,
        isDemo: Boolean(user.isDemo),
      }).catch(() => {});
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
router.get("/me", requireAuthAllowIncomplete, async (req, res, next) => {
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

router.post("/session/rotate", requireAuthAllowIncomplete, async (req, res, next) => {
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

router.get("/sessions", requireAuthAllowIncomplete, async (req, res, next) => {
  try {
    const sessions = await listUserSessions(req.user.id, req.session.id);
    res.json({ sessions });
  } catch (err) {
    next(err);
  }
});

router.delete("/sessions/:sessionId", requireAuthAllowIncomplete, async (req, res, next) => {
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

router.post("/logout", async (req, res, next) => {
  try {
    const origin = String(req.headers.origin || "").replace(/\/+$/, "");
    const allowedOrigins = env.clientOrigins.filter((o) => o && o !== "*");
    if (origin && !allowedOrigins.includes(origin)) {
      throw new HttpError(403, "Blocked cross-origin logout request");
    }

    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[SESSION_COOKIE_NAME] || "";
    const header = req.headers.authorization || "";
    const bearerToken = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    const rawToken = cookieToken || bearerToken;
    const authTransport = cookieToken ? "cookie" : "bearer";

    if (rawToken) {
      let payload = null;
      try {
        payload = verifySessionJwt(rawToken);
      } catch {
        payload = null;
      }

      if (payload?.sid) {
        if (authTransport === "cookie") {
          const activeSess = await AuthSession.findOne({
            id: payload.sid,
            revokedAt: null,
          })
            .select("csrfToken expiresAt")
            .lean();
          if (activeSess && new Date(activeSess.expiresAt) > new Date()) {
            const headerCsrf = String(req.headers["x-csrf-token"] || "").trim();
            const cookieCsrf = String(cookies[CSRF_COOKIE_NAME] || "").trim();
            if (
              !headerCsrf ||
              !timingSafeStringEqual(headerCsrf, activeSess.csrfToken) ||
              (cookieCsrf && !timingSafeStringEqual(cookieCsrf, headerCsrf))
            ) {
              throw new HttpError(403, "Invalid or missing CSRF protection token");
            }
          }
        }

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
    }

    clearSessionCookies(res);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.post("/logout-all", requireAuthAllowIncomplete, async (req, res, next) => {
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

router.post("/change-password", requireAuth, changePasswordLimiter, async (req, res, next) => {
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

// Phase 2: One-time mandatory Email OTP verification for eligible legacy unverified accounts
router.post(
  "/legacy-email/request-otp",
  requireAuthAllowIncomplete,
  otpRequestIpLimiter,
  otpRequestEmailLimiter,
  async (req, res, next) => {
    try {
      const user = await User.findOne({ id: req.user.id }).lean();
      if (!user || user.status === "Suspended") {
        throw new HttpError(404, "Account not found");
      }
      if (user.isDemo) {
        throw new HttpError(400, "Demo accounts do not require legacy email verification.");
      }
      if (user.emailVerified) {
        throw new HttpError(400, "Your email address is already verified.");
      }

      const challenge = await createOtpChallenge({
        req,
        email: user.email,
        purpose: "verify_legacy_email",
        userId: user.id,
        sessionId: req.session.id,
        recipientName: user.name,
        isSynthetic: false,
      });

      res.json({
        ok: true,
        purpose: "verify_legacy_email",
        ...challenge,
        message: `6-digit verification code sent to ${user.email}.`,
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
  "/legacy-email/verify-otp",
  requireAuthAllowIncomplete,
  otpVerifyIpLimiter,
  otpVerifyEmailLimiter,
  async (req, res, next) => {
    try {
      const challengeId = String(req.body?.challengeId || "").trim();
      const otp = String(req.body?.otp || "").trim();

      const user = await User.findOne({ id: req.user.id }).lean();
      if (!user || user.status === "Suspended") {
        throw new HttpError(404, "Account not found");
      }
      if (user.emailVerified) {
        throw new HttpError(400, "Your email address is already verified.");
      }

      await consumeOtpChallenge({
        req,
        challengeId,
        email: user.email,
        purpose: "verify_legacy_email",
        otp,
        sessionId: req.session.id,
        expectedUserId: user.id,
      });

      const nowIso = new Date().toISOString();
      await User.updateOne(
        { id: user.id },
        {
          $set: {
            emailVerified: true,
            emailVerifiedAt: nowIso,
            ...(user.emailRecoveryRequest?.status === "pending_admin_review"
              ? {
                  "emailRecoveryRequest.status": "approved",
                  "emailRecoveryRequest.reviewedAt": nowIso,
                  "emailRecoveryRequest.reviewNote":
                    "Resolved via direct OTP confirmation of registered email",
                }
              : {}),
          },
        }
      );

      if (user.studentId) {
        await Student.updateOne(
          { id: user.studentId },
          { $set: { emailVerified: true, emailVerifiedAt: nowIso } }
        );
        await pushStudentAccessActivity(user.studentId, {
          device: "Legacy Security Audit",
          location: "Verified Email via OTP",
          status: "Verified",
        });
      }

      await appendAuditLog({
        actorName: user.name,
        actorRole: user.role.toUpperCase(),
        action: "LEGACY_EMAIL_VERIFIED",
        target: user.email,
        details: "Completed mandatory one-time legacy account email verification via OTP",
        instituteId: user.instituteId || null,
        studentId: user.studentId || null,
        isDemo: false,
      });

      const updatedUser = await User.findOne({ id: user.id }).lean();
      const inst = await loadUserInstitution(updatedUser);
      const rotated = await rotateSession(
        req.session,
        updatedUser,
        req.authTransport === "cookie" ? res : null
      );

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

// Account recovery submission for unverified legacy accounts whose registered email is inaccessible
router.post(
  "/legacy-email/recovery-request",
  requireAuthAllowIncomplete,
  loginLimiter,
  async (req, res, next) => {
    try {
      const requestedEmail = String(req.body?.newEmail || "")
        .trim()
        .toLowerCase();
      const currentPassword = String(req.body?.currentPassword || "");
      const reason = String(req.body?.reason || "").trim();

      if (!isValidEmail(requestedEmail)) {
        throw new HttpError(400, "Please enter a valid accessible recovery email address.");
      }
      if (reason.length < 5 || reason.length > 500) {
        throw new HttpError(
          400,
          "Provide a clear recovery reason (5 to 500 characters) for verification review."
        );
      }

      const user = await User.findOne({ id: req.user.id }).lean();
      if (!user || user.status === "Suspended") {
        throw new HttpError(404, "Account not found");
      }
      if (user.isDemo) {
        throw new HttpError(400, "Demo accounts cannot submit legacy email recovery requests.");
      }
      if (requestedEmail === user.email) {
        throw new HttpError(
          400,
          "Recovery email must differ from your inaccessible registered email."
        );
      }

      if (user.passwordHash) {
        if (!currentPassword) {
          throw new HttpError(
            400,
            "Enter your current account password to authenticate the recovery request."
          );
        }
        const matches = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!matches) {
          throw new HttpError(401, "Current password is incorrect.");
        }
      }

      const conflict = await User.findOne({
        email: requestedEmail,
        id: { $ne: user.id },
      })
        .select("id")
        .lean();
      if (conflict) {
        throw new HttpError(
          409,
          "This recovery email is already associated with another Eduraksh account."
        );
      }

      const nowIso = new Date().toISOString();
      const recoveryDoc = {
        requestedEmail,
        reason,
        status: "pending_admin_review",
        requestedAt: nowIso,
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: "",
      };

      await User.updateOne(
        { id: user.id },
        { $set: { emailRecoveryRequest: recoveryDoc } }
      );

      await appendAuditLog({
        actorName: user.name,
        actorRole: user.role.toUpperCase(),
        action: "LEGACY_EMAIL_RECOVERY_REQUESTED",
        target: `${user.email} -> ${requestedEmail}`,
        details: `Submitted inaccessible legacy email recovery request: ${reason}`,
        instituteId: user.instituteId || null,
        studentId: user.studentId || null,
        isDemo: false,
      });

      const updatedUser = await User.findOne({ id: user.id }).lean();
      const inst = await loadUserInstitution(updatedUser);

      res.json({
        ok: true,
        user: buildSafeSessionUser(updatedUser, inst),
        recoveryRequest: recoveryDoc,
        message:
          "Recovery request recorded for Platform Admin review. Your account remains protected until reviewed and OTP-verified.",
      });
    } catch (err) {
      next(err);
    }
  }
);

// Admin recovery review endpoints (never auto-marks emailVerified: true)
router.get(
  "/admin/recovery-requests",
  requireAuth,
  requireRole("admin"),
  async (_req, res, next) => {
    try {
      const users = await User.find({
        "emailRecoveryRequest.status": "pending_admin_review",
      })
        .select(
          "id name email role instituteId studentId emailVerified emailRecoveryRequest"
        )
        .lean();

      res.json({ recoveryRequests: users });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/admin/recovery-requests/:userId/resolve",
  requireAuth,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const decision = String(req.body?.decision || "").trim().toLowerCase();
      const reviewNote = String(req.body?.note || "").trim();
      if (!["approve", "reject"].includes(decision)) {
        throw new HttpError(400, "Decision must be approve or reject.");
      }

      const targetUser = await User.findOne({ id: req.params.userId }).lean();
      if (!targetUser) {
        throw new HttpError(404, "Target user account not found.");
      }
      const reqDoc = targetUser.emailRecoveryRequest;
      if (!reqDoc || reqDoc.status !== "pending_admin_review" || !reqDoc.requestedEmail) {
        throw new HttpError(400, "No pending email recovery request found for this user.");
      }

      const nowIso = new Date().toISOString();
      if (decision === "reject") {
        await User.updateOne(
          { id: targetUser.id },
          {
            $set: {
              "emailRecoveryRequest.status": "rejected",
              "emailRecoveryRequest.reviewedBy": req.user.id,
              "emailRecoveryRequest.reviewedAt": nowIso,
              "emailRecoveryRequest.reviewNote": reviewNote || "Rejected by Admin",
            },
          }
        );

        await appendAuditLog({
          actorName: req.user.name,
          actorRole: "ADMIN",
          action: "LEGACY_EMAIL_RECOVERY_REJECTED",
          target: targetUser.email,
          details: `Rejected legacy recovery request to ${reqDoc.requestedEmail}`,
          instituteId: targetUser.instituteId || null,
          studentId: targetUser.studentId || null,
        });

        return res.json({ ok: true, status: "rejected" });
      }

      const conflict = await User.findOne({
        email: reqDoc.requestedEmail,
        id: { $ne: targetUser.id },
      })
        .select("id")
        .lean();
      if (conflict) {
        throw new HttpError(
          409,
          "Requested recovery email is now claimed by another account."
        );
      }

      // Transfer email cleanly while keeping emailVerified: false until user verifies new inbox via OTP
      await User.updateOne(
        { id: targetUser.id },
        {
          $set: {
            email: reqDoc.requestedEmail,
            emailVerified: false,
            emailVerifiedAt: null,
            "emailRecoveryRequest.status": "approved",
            "emailRecoveryRequest.reviewedBy": req.user.id,
            "emailRecoveryRequest.reviewedAt": nowIso,
            "emailRecoveryRequest.reviewNote":
              reviewNote || "Approved by Admin; user must confirm new email via OTP.",
          },
        }
      );

      if (targetUser.studentId) {
        await Student.updateOne(
          { id: targetUser.studentId },
          {
            $set: {
              email: reqDoc.requestedEmail,
              emailVerified: false,
              emailVerifiedAt: null,
            },
          }
        );
      }
      if (targetUser.role === "institute" && targetUser.instituteId) {
        await Institution.updateOne(
          { id: targetUser.instituteId },
          { $set: { "nodalOfficer.email": reqDoc.requestedEmail } }
        );
      }

      await revokeAllUserSessions(targetUser.id, {
        reason: "Admin updated account recovery email; OTP re-verification required",
      });

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "ADMIN",
        action: "LEGACY_EMAIL_RECOVERY_APPROVED",
        target: `${targetUser.email} -> ${reqDoc.requestedEmail}`,
        details:
          "Approved recovery email update; user must sign in and verify new email with 6-digit OTP",
        instituteId: targetUser.instituteId || null,
        studentId: targetUser.studentId || null,
      });

      return res.json({
        ok: true,
        status: "approved",
        updatedEmail: reqDoc.requestedEmail,
        emailVerified: false,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
