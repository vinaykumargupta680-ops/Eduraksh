import crypto from "node:crypto";
import { env } from "../config/env.js";

export const SESSION_COOKIE_NAME = "eduraksh_sid";
export const CSRF_COOKIE_NAME = "eduraksh_csrf";
export const OAUTH_COOKIE_NAME = "eduraksh_oauth";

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
  const isProd = env.nodeEnv === "production";
  const sameSite = ["strict", "lax", "none"].includes(env.cookieSameSite)
    ? env.cookieSameSite
    : "lax";
  return {
    httpOnly,
    sameSite,
    secure: isProd || sameSite === "none",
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

export function setOAuthStateCookie(res, stateValue) {
  const sig = crypto
    .createHmac("sha256", env.otpHmacSecret)
    .update(`oauth:${stateValue}`)
    .digest("hex");
  res.cookie(
    OAUTH_COOKIE_NAME,
    `${stateValue}.${sig}`,
    buildCookieOptions({ httpOnly: true, maxAgeMs: 10 * 60 * 1000 })
  );
}

export function verifyAndClearOAuthStateCookie(req, res, expectedState) {
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[OAUTH_COOKIE_NAME] || "";
  const clearOpts = buildCookieOptions({ httpOnly: true });
  delete clearOpts.maxAge;
  res.clearCookie(OAUTH_COOKIE_NAME, clearOpts);

  const dotIdx = raw.lastIndexOf(".");
  if (dotIdx <= 0) return false;
  const val = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (val !== expectedState) return false;

  const expectedSig = crypto
    .createHmac("sha256", env.otpHmacSecret)
    .update(`oauth:${val}`)
    .digest("hex");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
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
