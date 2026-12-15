import crypto from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { env } from "../config/env.js";
import { OAuthTransaction } from "../models/OAuthTransaction.js";
import { createId } from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

const VALID_GOOGLE_ISSUERS = new Set([
  "https://accounts.google.com",
  "accounts.google.com",
]);

let customTokenVerifier = null;
let customCodeExchanger = null;

export function setGoogleTestOverrides({ tokenVerifier, codeExchanger } = {}) {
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
}) {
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
