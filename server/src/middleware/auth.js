import jwt from "jsonwebtoken";
import { env, isDemoEnabledNow } from "../config/env.js";
import { AuthSession } from "../models/AuthSession.js";
import { Institution } from "../models/Institution.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import {
  CSRF_COOKIE_NAME,
  parseCookies,
  SESSION_COOKIE_NAME,
  timingSafeStringEqual,
} from "../utils/cookies.js";
import { HttpError } from "../utils/httpError.js";

export const buildSafeSessionUser = (user, institution = null) => {
  const emailVerified = Boolean(user.emailVerified);
  const isPrivileged = ["admin", "aicte"].includes(user.role);
  const emailVerificationRequired =
    !Boolean(user.isDemo) && !isPrivileged && !emailVerified;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    instituteId: user.instituteId || null,
    studentId: user.studentId || null,
    isDemo: Boolean(user.isDemo),
    emailVerified,
    emailVerificationRequired,
    adminRolloutEmailNotice: isPrivileged && !emailVerified,
    emailRecoveryStatus: user.emailRecoveryRequest?.status || "none",
    emailRecoveryRequestedEmail: user.emailRecoveryRequest?.requestedEmail || "",
    mobileVerified: Boolean(user.mobileVerified),
    googleLinked: Boolean(user.googleSub),
    authProviders: Array.isArray(user.authProviders)
      ? user.authProviders
      : user.googleSub
        ? ["google"]
        : ["password"],
    onboardingRequired: Boolean(user.onboardingRequired),
    ...(user.role === "institute"
      ? {
          institutionStatus: institution?.status || "pending",
          institutionName: institution?.name || "",
        }
      : {}),
  };
};

export function verifySessionJwt(rawToken) {
  const keys =
    Array.isArray(env.sessionSecrets) && env.sessionSecrets.length > 0
      ? env.sessionSecrets
      : [env.sessionSecret];
  let lastErr = null;
  for (const key of keys) {
    try {
      return jwt.verify(rawToken, key);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Invalid or expired session token");
}

export const checkAllowedOrigin = (req, _res, next) => {
  const originHeader = String(req.headers.origin || "").trim().replace(/\/+$/, "");
  const refererHeader = String(req.headers.referer || "").trim();
  let candidateOrigin = originHeader;
  if (!candidateOrigin && refererHeader) {
    try {
      candidateOrigin = new URL(refererHeader).origin.replace(/\/+$/, "");
    } catch {
      candidateOrigin = "";
    }
  }
  const allowed = env.clientOrigins.filter((o) => o && o !== "*");
  if (candidateOrigin && !allowed.includes(candidateOrigin)) {
    return next(new HttpError(403, "Blocked cross-origin authentication request"));
  }
  return next();
};

export const signAuthToken = (user, sessionMeta = {}) =>
  jwt.sign(
    {
      sub: user.id,
      ...(sessionMeta.sid ? { sid: sessionMeta.sid } : {}),
      ...(sessionMeta.tid ? { tid: sessionMeta.tid } : {}),
      role: user.role,
      instituteId: user.instituteId || null,
      studentId: user.studentId || null,
    },
    env.sessionSecret,
    { expiresIn: env.jwtExpiresIn }
  );

function createAuthMiddleware({
  allowIncompleteOnboarding = false,
  allowUnverifiedEmail = false,
} = {}) {
  return async (req, _res, next) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const cookieToken = cookies[SESSION_COOKIE_NAME] || "";
      const header = req.headers.authorization || "";
      const bearerToken = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

      const rawToken = cookieToken || bearerToken;
      const authTransport = cookieToken ? "cookie" : "bearer";

      if (!rawToken) {
        throw new HttpError(401, "Authentication required");
      }

      let payload;
      try {
        payload = verifySessionJwt(rawToken);
      } catch {
        throw new HttpError(401, "Invalid or expired session token");
      }

      if (!payload.sid || !payload.tid) {
        throw new HttpError(401, "Session expired. Please sign in again.");
      }

      const session = await AuthSession.findOne({ id: payload.sid }).lean();
      if (!session || session.revokedAt) {
        throw new HttpError(401, "Session has been revoked. Please sign in again.");
      }
      if (new Date(session.expiresAt) <= new Date()) {
        throw new HttpError(401, "Session expired. Please sign in again.");
      }
      if (!timingSafeStringEqual(session.tokenId, payload.tid)) {
        throw new HttpError(
          401,
          "Session token rotated or invalidated. Please sign in again."
        );
      }

      // Enforce CSRF protection on state-changing cookie-authenticated requests
      if (
        authTransport === "cookie" &&
        !["GET", "HEAD", "OPTIONS"].includes(req.method)
      ) {
        const origin = String(req.headers.origin || "").replace(/\/+$/, "");
        const allowedOrigins = env.clientOrigins.filter((o) => o && o !== "*");
        if (origin && !allowedOrigins.includes(origin)) {
          throw new HttpError(403, "Blocked cross-origin state-changing request");
        }

        const headerCsrf = String(req.headers["x-csrf-token"] || "").trim();
        const cookieCsrf = String(cookies[CSRF_COOKIE_NAME] || "").trim();
        if (
          !headerCsrf ||
          !timingSafeStringEqual(headerCsrf, session.csrfToken) ||
          (cookieCsrf && !timingSafeStringEqual(cookieCsrf, headerCsrf))
        ) {
          throw new HttpError(403, "Invalid or missing CSRF protection token");
        }
      }

      const user = await User.findOne({ id: payload.sub }).lean();
      if (!user) {
        throw new HttpError(401, "Session account no longer exists");
      }
      if (user.status === "Suspended") {
        throw new HttpError(
          403,
          "This account has been suspended by Platform Admin."
        );
      }
      if (user.isDemo && !isDemoEnabledNow()) {
        const err = new HttpError(
          403,
          "Demo accounts and demo authentication are disabled in production."
        );
        err.code = "DEMO_DISABLED";
        throw err;
      }

      const requiresLegacyVerify =
        !user.isDemo &&
        !["admin", "aicte"].includes(user.role) &&
        !user.emailVerified;
      if (requiresLegacyVerify && !allowUnverifiedEmail) {
        const err = new HttpError(
          403,
          "One-time email verification is required before accessing dashboards."
        );
        err.code = "EMAIL_VERIFICATION_REQUIRED";
        throw err;
      }

      if (user.onboardingRequired && !allowIncompleteOnboarding) {
        const err = new HttpError(
          403,
          "Complete your student registration and onboarding before accessing dashboards."
        );
        err.code = "ONBOARDING_REQUIRED";
        throw err;
      }

      let institution = null;
      if (user.role === "institute" && user.instituteId) {
        institution = await Institution.findOne({ id: user.instituteId })
          .select("id name status")
          .lean();
      }

      req.session = session;
      req.authTransport = authTransport;
      req.user = buildSafeSessionUser(user, institution);
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export const requireAuth = createAuthMiddleware({
  allowIncompleteOnboarding: false,
  allowUnverifiedEmail: false,
});

export const requireAuthAllowIncomplete = createAuthMiddleware({
  allowIncompleteOnboarding: true,
  allowUnverifiedEmail: true,
});

export const requireAuthAllowRestricted = requireAuthAllowIncomplete;

export const requireRole = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new HttpError(401, "Authentication required"));
  }
  const effectiveRoles = new Set(allowedRoles);
  if (effectiveRoles.has("admin")) {
    effectiveRoles.add("aicte");
  }
  if (!effectiveRoles.has(req.user.role)) {
    return next(new HttpError(403, "Forbidden: insufficient role permissions"));
  }
  return next();
};

export const requireExactRole = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new HttpError(401, "Authentication required"));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(new HttpError(403, "Forbidden: strict role permission required"));
  }
  return next();
};

export const requireStudentAccess = ({
  allowInstitute = true,
  allowAdmin = true,
} = {}) => async (req, _res, next) => {
  try {
    const studentId = req.params.id || req.params.studentId;
    const user = req.user;
    if (!user) {
      throw new HttpError(401, "Authentication required");
    }

    if ((user.role === "admin" || user.role === "aicte") && allowAdmin) {
      return next();
    }

    if (user.role === "student") {
      if (user.studentId === studentId) {
        return next();
      }
      throw new HttpError(
        403,
        "Forbidden: you can only access your own student record"
      );
    }

    if (user.role === "institute" && allowInstitute) {
      if (!user.instituteId) {
        throw new HttpError(403, "No institution assigned to this account");
      }
      const inst = await Institution.findOne({ id: user.instituteId })
        .select("status")
        .lean();
      if (!inst || inst.status !== "approved") {
        throw new HttpError(
          403,
          `Institution access restricted while approval status is "${inst?.status || "pending"}".`
        );
      }
      const student = await Student.findOne({ id: studentId })
        .select("instituteId")
        .lean();
      if (!student) {
        throw new HttpError(404, "Student not found");
      }
      if (student.instituteId === user.instituteId) {
        return next();
      }
      throw new HttpError(
        403,
        "Forbidden: student does not belong to your institution"
      );
    }

    throw new HttpError(403, "Forbidden: insufficient role permissions");
  } catch (err) {
    return next(err);
  }
};

export const requireInstituteScope = () => (req, _res, next) => {
  const { instituteId } = req.params;
  const user = req.user;
  if (!user) {
    return next(new HttpError(401, "Authentication required"));
  }
  if (user.role === "admin" || user.role === "aicte") {
    return next();
  }
  if (user.role === "institute" && user.instituteId === instituteId) {
    return next();
  }
  return next(new HttpError(403, "Forbidden: outside your institution scope"));
};
