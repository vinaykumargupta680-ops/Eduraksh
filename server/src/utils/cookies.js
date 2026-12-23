import crypto from "node:crypto";
import { env } from "../config/env.js";

export const SESSION_COOKIE_NAME = "eduraksh_sid";
export const CSRF_COOKIE_NAME = "eduraksh_csrf";
export const OAUTH_COOKIE_NAME = "eduraksh_oauth";
export const PENDING_REG_COOKIE_NAME = "eduraksh_pending_reg";
export const GOOGLE_LINK_COOKIE_NAME = "eduraksh_glink";

export function parseCookies(cookieHeader = "") {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== "string") return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function buildCookieOptions({
  httpOnly = true,
  maxAgeMs = env.sessionTtlMs,
} = {}) {
  const isStrictProd = !["development", "test"].includes(env.nodeEnv);
  const sameSite = ["strict", "lax", "none"].includes(env.cookieSameSite)
    ? env.cookieSameSite
    : "lax";
  return {
    httpOnly,
    sameSite,
    secure: isStrictProd || sameSite === "none",
    path: "/",
    maxAge: maxAgeMs,
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
  };
}

export function setSessionCookies(res, { sessionJwt, csrfToken, maxAgeMs }) {
  const ttl = maxAgeMs || env.sessionTtlMs;
  res.cookie(
    SESSION_COOKIE_NAME,
    sessionJwt,
    buildCookieOptions({ httpOnly: true, maxAgeMs: ttl })
  );
  res.cookie(
    CSRF_COOKIE_NAME,
    csrfToken,
    buildCookieOptions({ httpOnly: false, maxAgeMs: ttl })
  );
  res.setHeader("X-CSRF-Token", csrfToken);
}

export function clearSessionCookies(res) {
  const httpOnlyOpts = buildCookieOptions({ httpOnly: true });
  delete httpOnlyOpts.maxAge;
  res.clearCookie(SESSION_COOKIE_NAME, httpOnlyOpts);

  const csrfOpts = buildCookieOptions({ httpOnly: false });
  delete csrfOpts.maxAge;
  res.clearCookie(CSRF_COOKIE_NAME, csrfOpts);
}

export function signCookieToken(prefix, value) {
  const sig = crypto
    .createHmac("sha256", env.cookieSecret)
    .update(`${prefix}:${value}`)
    .digest("hex");
  return `${value}.${sig}`;
}

export function verifySignedCookieToken(raw, prefix) {
  const dotIdx = String(raw || "").lastIndexOf(".");
  if (dotIdx <= 0) return "";
  const val = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  const a = Buffer.from(sig, "utf8");
  const keys =
    Array.isArray(env.cookieSecrets) && env.cookieSecrets.length > 0
      ? env.cookieSecrets
      : [env.cookieSecret];
  for (const key of keys) {
    const expectedSig = crypto
      .createHmac("sha256", key)
      .update(`${prefix}:${val}`)
      .digest("hex");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return val;
    }
  }
  return "";
}

export function setGoogleLinkCookie(res, { linkToken, email }) {
  const payload = JSON.stringify({
    linkToken: String(linkToken || ""),
    email: String(email || ""),
  });
  res.cookie(
    GOOGLE_LINK_COOKIE_NAME,
    signCookieToken("google-link", Buffer.from(payload, "utf8").toString("base64url")),
    buildCookieOptions({ httpOnly: true, maxAgeMs: 10 * 60 * 1000 })
  );
}

export function readGoogleLinkCookie(req) {
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[GOOGLE_LINK_COOKIE_NAME] || "";
  const val = verifySignedCookieToken(raw, "google-link");
  if (!val) return null;
  try {
    const parsed = JSON.parse(Buffer.from(val, "base64url").toString("utf8"));
    return parsed?.linkToken ? parsed : null;
  } catch {
    return null;
  }
}

export function clearGoogleLinkCookie(res) {
  const clearOpts = buildCookieOptions({ httpOnly: true });
  delete clearOpts.maxAge;
  res.clearCookie(GOOGLE_LINK_COOKIE_NAME, clearOpts);
}

export function setPendingRegistrationCookies(
  res,
  { pendingId, csrfToken, maxAgeMs = 15 * 60 * 1000 }
) {
  res.cookie(
    PENDING_REG_COOKIE_NAME,
    signCookieToken("pending-google", pendingId),
    buildCookieOptions({ httpOnly: true, maxAgeMs })
  );
  res.cookie(
    CSRF_COOKIE_NAME,
    csrfToken,
    buildCookieOptions({ httpOnly: false, maxAgeMs })
  );
  res.setHeader("X-CSRF-Token", csrfToken);
}

export function readPendingRegistrationCookie(req) {
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[PENDING_REG_COOKIE_NAME] || "";
  return verifySignedCookieToken(raw, "pending-google");
}

export function clearPendingRegistrationCookies(res) {
  const httpOnlyOpts = buildCookieOptions({ httpOnly: true });
  delete httpOnlyOpts.maxAge;
  res.clearCookie(PENDING_REG_COOKIE_NAME, httpOnlyOpts);
}

export function setOAuthStateCookie(res, stateValue) {
  res.cookie(
    OAUTH_COOKIE_NAME,
    signCookieToken("oauth", stateValue),
    buildCookieOptions({ httpOnly: true, maxAgeMs: 10 * 60 * 1000 })
  );
}

export function verifyAndClearOAuthStateCookie(req, res, expectedState) {
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[OAUTH_COOKIE_NAME] || "";
  const clearOpts = buildCookieOptions({ httpOnly: true });
  delete clearOpts.maxAge;
  res.clearCookie(OAUTH_COOKIE_NAME, clearOpts);

  const val = verifySignedCookieToken(raw, "oauth");
  return Boolean(val && val === expectedState);
}

export function timingSafeStringEqual(a, b) {
  const left = String(a || "");
  const right = String(b || "");
  if (!left || !right) return false;
  const bufA = Buffer.from(left, "utf8");
  const bufB = Buffer.from(right, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
