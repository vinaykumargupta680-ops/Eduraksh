import crypto from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { env } from "../config/env.js";
import { OAuthTransaction } from "../models/OAuthTransaction.js";
import { createId } from "../utils/apaar.js";
import { timingSafeStringEqual } from "../utils/cookies.js";
import { HttpError } from "../utils/httpError.js";

const VALID_GOOGLE_ISSUERS = new Set([
  "https://accounts.google.com",
  "accounts.google.com",
]);

let customTokenVerifier = null;
let customCodeExchanger = null;

export function setGoogleTestOverrides({ tokenVerifier, codeExchanger } = {}) {
  if (!["development", "test"].includes(env.nodeEnv)) {
    throw new Error("Google test overrides are disabled outside development/test.");
  }
  customTokenVerifier = tokenVerifier || null;
  customCodeExchanger = codeExchanger || null;
}

export function createPkceChallenge(verifier) {
  return crypto
    .createHash("sha256")
    .update(verifier)
    .digest("base64url");
}

export async function createGoogleAuthTransaction({
  mode = "signin",
  userId = null,
} = {}) {
  if (!env.google.enabled && !customCodeExchanger) {
    throw new HttpError(
      503,
      "Google authentication is not configured yet (missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET)."
    );
  }

  const state = crypto.randomBytes(24).toString("base64url");
  const nonce = crypto.randomBytes(24).toString("base64url");
  const codeVerifier = crypto.randomBytes(48).toString("base64url");
  const codeChallenge = createPkceChallenge(codeVerifier);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await OAuthTransaction.create({
    id: state,
    kind: "oauth_state",
    nonce,
    codeVerifier,
    mode: ["signin", "signup", "link"].includes(mode) ? mode : "signin",
    userId,
    expiresAt,
    usedAt: null,
  });

  const params = new URLSearchParams({
    client_id: env.google.clientId,
    redirect_uri: env.google.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });

  return {
    state,
    nonce,
    url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
  };
}

export async function exchangeGoogleCodeForTokens({ code, codeVerifier }) {
  if (customCodeExchanger) {
    return customCodeExchanger({ code, codeVerifier });
  }
  if (!env.google.enabled) {
    throw new HttpError(
      503,
      "Google OAuth credentials are not configured on the server."
    );
  }

  const body = new URLSearchParams({
    code,
    client_id: env.google.clientId,
    client_secret: env.google.clientSecret,
    redirect_uri: env.google.redirectUri,
    grant_type: "authorization_code",
    code_verifier: codeVerifier,
  });

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const data = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !data?.id_token) {
    throw new HttpError(
      401,
      data?.error_description || "Failed to exchange Google authorization code"
    );
  }
  return data;
}

export async function verifyGoogleIdToken({
  idToken,
  expectedNonce = null,
  expectedAudience = env.google.clientId,
  enforceReplayGuard = false,
} = {}) {
  if (!idToken || typeof idToken !== "string") {
    throw new HttpError(400, "Missing Google ID token");
  }

  if (!expectedAudience && !customTokenVerifier) {
    throw new HttpError(
      503,
      "Google authentication is not configured (missing GOOGLE_CLIENT_ID)."
    );
  }

  let payload;
  if (customTokenVerifier) {
    payload = await customTokenVerifier(idToken, { expectedAudience });
  } else {
    try {
      const client = new OAuth2Client(expectedAudience);
      const ticket = await client.verifyIdToken({
        idToken,
        audience: expectedAudience,
      });
      payload = ticket.getPayload();
    } catch {
      throw new HttpError(401, "Invalid or unverifiable Google identity token");
    }
  }

  if (!payload || typeof payload !== "object") {
    throw new HttpError(401, "Malformed Google identity token payload");
  }

  if (!VALID_GOOGLE_ISSUERS.has(String(payload.iss || ""))) {
    throw new HttpError(401, "Untrusted Google token issuer");
  }

  if (expectedAudience && payload.aud !== expectedAudience) {
    throw new HttpError(401, "Google token audience mismatch");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(Number(payload.exp)) || Number(payload.exp) <= nowSec) {
    throw new HttpError(401, "Google identity token has expired");
  }

  if (!["development", "test"].includes(env.nodeEnv) && !expectedNonce) {
    throw new HttpError(400, "Google identity token nonce is required.");
  }
  if (expectedNonce && payload.nonce !== expectedNonce) {
    throw new HttpError(401, "Google identity token nonce validation failed");
  }

  if (payload.email_verified !== true) {
    throw new HttpError(
      403,
      "A verified Google email address is required to continue."
    );
  }

  const sub = String(payload.sub || "").trim();
  const email = String(payload.email || "").trim().toLowerCase();
  const name = String(payload.name || email.split("@")[0] || "Student").trim();
  const picture = String(payload.picture || "").trim();

  if (!sub || !email) {
    throw new HttpError(401, "Google token missing subject or email claim");
  }

  if (enforceReplayGuard && (!customTokenVerifier || payload.jti)) {
    const replayKeyRaw = payload.jti ? `jti:${payload.jti}` : `tok:${idToken}`;
    const replayId = `gid-${crypto
      .createHash("sha256")
      .update(replayKeyRaw)
      .digest("hex")
      .slice(0, 32)}`;
    try {
      await OAuthTransaction.create({
        id: replayId,
        kind: "google_id_token_replay",
        googleSub: sub,
        email,
        expiresAt: new Date(Number(payload.exp) * 1000),
        usedAt: new Date(),
      });
    } catch (replayErr) {
      if (replayErr?.code === 11000) {
        throw new HttpError(
          401,
          "Google identity token has already been used. Please sign in again."
        );
      }
      throw replayErr;
    }
  }

  return {
    sub,
    email,
    name,
    picture,
    emailVerified: true,
  };
}

export async function consumeOAuthStateTransaction(state) {
  const cleanState = String(state || "").trim();
  if (!cleanState) {
    throw new HttpError(400, "Missing OAuth state parameter");
  }
  const now = new Date();
  const tx = await OAuthTransaction.findOneAndUpdate(
    {
      id: cleanState,
      kind: "oauth_state",
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
    { new: true }
  ).lean();

  if (!tx) {
    throw new HttpError(
      401,
      "OAuth state is invalid, expired, or already used."
    );
  }
  return tx;
}

export async function createGoogleLinkChallenge({ userId, googleSub, email, name }) {
  const linkToken = createId("glk");
  await OAuthTransaction.create({
    id: linkToken,
    kind: "google_link_challenge",
    userId,
    googleSub,
    email: String(email || "").toLowerCase(),
    name: String(name || ""),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    usedAt: null,
  });
  return linkToken;
}

export async function consumeGoogleLinkChallenge(linkToken) {
  const clean = String(linkToken || "").trim();
  if (!clean) {
    throw new HttpError(400, "Missing Google account-link verification token");
  }
  const now = new Date();
  const challenge = await OAuthTransaction.findOneAndUpdate(
    {
      id: clean,
      kind: "google_link_challenge",
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
    { new: true }
  ).lean();

  if (!challenge) {
    throw new HttpError(
      401,
      "Google link challenge expired or already used. Please restart Continue with Google."
    );
  }
  return challenge;
}

export async function createPendingGoogleRegistration({
  googleProfile,
  clientBindHash = "",
}) {
  const now = new Date();
  const pendingId = `grp-${crypto.randomBytes(18).toString("base64url")}`;
  const csrfToken = crypto.randomBytes(24).toString("base64url");
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);

  // Invalidate any older uncompleted pending registrations for this same Google subject or email
  await OAuthTransaction.updateMany(
    {
      kind: "google_pending_registration",
      usedAt: null,
      $or: [
        { googleSub: googleProfile.sub },
        { email: String(googleProfile.email || "").toLowerCase() },
      ],
    },
    { $set: { usedAt: now } }
  );

  const doc = await OAuthTransaction.create({
    id: pendingId,
    kind: "google_pending_registration",
    csrfToken,
    clientBindHash,
    googleSub: googleProfile.sub,
    email: String(googleProfile.email || "").toLowerCase(),
    name: String(googleProfile.name || "").trim(),
    picture: String(googleProfile.picture || ""),
    expiresAt,
    usedAt: null,
  });

  return doc.toObject();
}

export async function getPendingGoogleRegistration(
  pendingId,
  { clientBindHash = "" } = {}
) {
  const cleanId = String(pendingId || "").trim();
  if (!cleanId) return null;

  const doc = await OAuthTransaction.findOne({
    id: cleanId,
    kind: "google_pending_registration",
    usedAt: null,
    expiresAt: { $gt: new Date() },
  }).lean();

  if (!doc) return null;
  if (
    doc.clientBindHash &&
    clientBindHash &&
    !timingSafeStringEqual(doc.clientBindHash, clientBindHash)
  ) {
    return null;
  }
  return doc;
}

export async function consumePendingGoogleRegistration(pendingId) {
  const cleanId = String(pendingId || "").trim();
  if (!cleanId) {
    throw new HttpError(
      401,
      "Pending Google registration session is missing or expired."
    );
  }
  const now = new Date();
  const doc = await OAuthTransaction.findOneAndUpdate(
    {
      id: cleanId,
      kind: "google_pending_registration",
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
    { new: true }
  ).lean();

  if (!doc) {
    throw new HttpError(
      401,
      "Pending Google registration session expired or was already completed. Please click Continue with Google again."
    );
  }
  return doc;
}

export async function cancelPendingGoogleRegistration(pendingId) {
  const cleanId = String(pendingId || "").trim();
  if (!cleanId) return { modifiedCount: 0 };
  const res = await OAuthTransaction.updateOne(
    {
      id: cleanId,
      kind: "google_pending_registration",
      usedAt: null,
    },
    { $set: { usedAt: new Date() } }
  );
  return { modifiedCount: res?.modifiedCount || 0 };
}

const ALLOWED_GENDERS = new Map([
  ["male", "Male"],
  ["female", "Female"],
  ["other", "Other"],
  ["prefer not to say", "Prefer not to say"],
]);

/**
 * Validates mandatory onboarding inputs submitted on /complete-registration.
 */
export function validateGoogleOnboardingInput(body = {}) {
  const name = String(body?.name || "").trim();
  if (name.length < 2 || name.length > 120) {
    throw new HttpError(400, "Full name must be between 2 and 120 characters.");
  }

  const rawDob = String(body?.dob || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDob)) {
    throw new HttpError(400, "Valid date of birth (YYYY-MM-DD) is required.");
  }
  const parsedDob = new Date(`${rawDob}T00:00:00.000Z`);
  if (
    Number.isNaN(parsedDob.getTime()) ||
    parsedDob.toISOString().slice(0, 10) !== rawDob
  ) {
    throw new HttpError(400, "Date of birth is not a valid calendar date.");
  }
  const now = new Date();
  const minYear = 1920;
  if (parsedDob.getUTCFullYear() < minYear || parsedDob > now) {
    throw new HttpError(
      400,
      "Date of birth cannot be in the future or before 1920."
    );
  }

  const rawGender = String(body?.gender || "").trim();
  let gender = "";
  if (rawGender) {
    const normalizedGender = ALLOWED_GENDERS.get(rawGender.toLowerCase());
    if (!normalizedGender) {
      throw new HttpError(400, "Invalid gender selection provided.");
    }
    gender = normalizedGender;
  }

  const rawMobile = String(body?.mobile || "").trim();
  if (!rawMobile) {
    throw new HttpError(400, "Mobile number is required to complete registration.");
  }
  if (!/^[+\d\s\-()]+$/.test(rawMobile)) {
    throw new HttpError(400, "Mobile number contains invalid characters.");
  }
  const mobileDigits = rawMobile.replace(/\D/g, "");
  if (mobileDigits.length < 10 || mobileDigits.length > 15) {
    throw new HttpError(
      400,
      "Mobile number must contain between 10 and 15 digits."
    );
  }
  const mobile = rawMobile.startsWith("+") ? `+${mobileDigits}` : mobileDigits;

  if (body?.acceptedTerms !== true) {
    throw new HttpError(
      400,
      "You must accept the Terms and Conditions to create your account."
    );
  }
  if (body?.acceptedPrivacy !== true) {
    throw new HttpError(
      400,
      "You must accept the Privacy Policy to create your account."
    );
  }

  return {
    name,
    dob: rawDob,
    gender,
    mobile,
    acceptedTerms: true,
    acceptedPrivacy: true,
  };
}
