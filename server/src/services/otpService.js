import crypto from "node:crypto";
import { env } from "../config/env.js";
import {
  isEmailOtpConfigured,
  sendOtpEmail,
} from "../integrations/emailProvider.js";
import { OtpChallenge } from "../models/OtpChallenge.js";
import { createId } from "../utils/apaar.js";
import { timingSafeStringEqual } from "../utils/cookies.js";
import { HttpError } from "../utils/httpError.js";

export const OTP_EXPIRY_MS = 5 * 60 * 1000;
export const OTP_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export function generateSixDigitOtp() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashOtpValue({
  challengeId,
  email,
  purpose,
  otp,
  secret = env.otpHmacSecret,
}) {
  return crypto
    .createHmac("sha256", secret)
    .update(`${challengeId}:${String(email).trim().toLowerCase()}:${purpose}:${String(otp).trim()}`)
    .digest("hex");
}

function verifyOtpHmacMatches({ challengeId, email, purpose, otp, storedHash }) {
  const ring =
    Array.isArray(env.otpHmacSecrets) && env.otpHmacSecrets.length > 0
      ? env.otpHmacSecrets
      : [env.otpHmacSecret];
  for (const secret of ring) {
    if (!secret) continue;
    const candidateHash = hashOtpValue({
      challengeId,
      email,
      purpose,
      otp,
      secret,
    });
    if (timingSafeStringEqual(candidateHash, storedHash)) return true;
  }
  return false;
}

export function buildClientBindHash(req, sessionId = null) {
  const ip = String(req?.ip || req?.headers?.["x-forwarded-for"] || "")
    .trim()
    .slice(0, 64);
  const ua = String(req?.headers?.["user-agent"] || "")
    .trim()
    .toLowerCase()
    .slice(0, 160);
  const parts = sessionId ? `${sessionId}:${ua}` : `${ip}:${ua}`;
  return crypto.createHash("sha256").update(parts).digest("hex");
}

export async function createOtpChallenge({
  req,
  email,
  purpose,
  userId = null,
  sessionId = null,
  recipientName = "User",
  pendingData = null,
  isSynthetic = false,
}) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!isEmailOtpConfigured()) {
    throw new HttpError(
      503,
      "Email OTP verification is unavailable: SMTP credentials are not configured on the server."
    );
  }

  const now = new Date();
  const sentinelId = `cd:${purpose}:${normalizedEmail}`;
  const lockExpiry = new Date(now.getTime() + 10_000);
  let acquiredSentinel = false;

  try {
    try {
      await OtpChallenge.findOneAndUpdate(
        {
          id: sentinelId,
          $or: [
            { invalidatedAt: { $lte: now } },
            { invalidatedAt: null },
            { invalidatedAt: { $exists: false } },
          ],
        },
        {
          $set: {
            email: normalizedEmail,
            purpose,
            otpHash: "cooldown-lock",
            attempts: OTP_MAX_ATTEMPTS,
            maxAttempts: OTP_MAX_ATTEMPTS,
            expiresAt: now,
            cooldownUntil: now,
            invalidatedAt: lockExpiry,
            isSynthetic: true,
          },
          $setOnInsert: { id: sentinelId },
        },
        { upsert: true }
      );
      acquiredSentinel = true;
    } catch (lockErr) {
      if (lockErr?.code === 11000) {
        const latestLocked = await OtpChallenge.findOne({
          email: normalizedEmail,
          purpose,
          id: { $not: /^cd:/ },
        })
          .sort({ createdAt: -1 })
          .lean();
        const remainingSec =
          latestLocked && new Date(latestLocked.cooldownUntil) > now
            ? Math.max(
                1,
                Math.ceil(
                  (new Date(latestLocked.cooldownUntil).getTime() -
                    now.getTime()) /
                    1000
                )
              )
            : 60;
        const rateErr = new HttpError(
          429,
          `Please wait ${remainingSec}s before requesting another OTP.`
        );
        rateErr.retryAfterSeconds = remainingSec;
        throw rateErr;
      }
      throw lockErr;
    }

    const latestChallenge = await OtpChallenge.findOne({
      email: normalizedEmail,
      purpose,
      id: { $not: /^cd:/ },
    })
      .sort({ createdAt: -1 })
      .lean();

    if (latestChallenge && new Date(latestChallenge.cooldownUntil) > now) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil(
          (new Date(latestChallenge.cooldownUntil).getTime() - now.getTime()) /
            1000
        )
      );
      const err = new HttpError(
        429,
        `Please wait ${retryAfterSeconds}s before requesting another OTP.`
      );
      err.retryAfterSeconds = retryAfterSeconds;
      throw err;
    }

    // Invalidate any previous unused OTP challenges for the same email + purpose
    await OtpChallenge.updateMany(
      {
        email: normalizedEmail,
        purpose,
        id: { $not: /^cd:/ },
        usedAt: null,
        invalidatedAt: null,
      },
      { $set: { invalidatedAt: now } }
    );

    const challengeId = createId("otp");
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);
    const cooldownUntil = new Date(now.getTime() + OTP_COOLDOWN_MS);
    const clientBindHash = buildClientBindHash(req, sessionId);

    if (isSynthetic) {
      await OtpChallenge.create({
        id: challengeId,
        email: normalizedEmail,
        purpose,
        userId: null,
        sessionId: null,
        otpHash: crypto.randomBytes(32).toString("hex"),
        attempts: 0,
        maxAttempts: OTP_MAX_ATTEMPTS,
        expiresAt,
        cooldownUntil,
        clientBindHash,
        pendingData: null,
        isSynthetic: true,
      });

      return {
        challengeId,
        expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
        cooldownSeconds: Math.floor(OTP_COOLDOWN_MS / 1000),
      };
    }

    const otp = generateSixDigitOtp();
    const otpHash = hashOtpValue({
      challengeId,
      email: normalizedEmail,
      purpose,
      otp,
    });

    await OtpChallenge.create({
      id: challengeId,
      email: normalizedEmail,
      purpose,
      userId,
      sessionId,
      otpHash,
      attempts: 0,
      maxAttempts: OTP_MAX_ATTEMPTS,
      expiresAt,
      cooldownUntil,
      clientBindHash,
      pendingData,
      isSynthetic: false,
    });

    try {
      await sendOtpEmail({
        to: normalizedEmail,
        otp,
        purpose,
        recipientName,
        expiryMinutes: Math.floor(OTP_EXPIRY_MS / 60000),
      });
    } catch (err) {
      // Allow immediate retry if SMTP delivery itself fails
      await OtpChallenge.updateOne(
        { id: challengeId },
        { $set: { invalidatedAt: new Date(), cooldownUntil: now } }
      );
      throw err;
    }

    return {
      challengeId,
      expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
      cooldownSeconds: Math.floor(OTP_COOLDOWN_MS / 1000),
    };
  } finally {
    if (acquiredSentinel) {
      await OtpChallenge.updateOne(
        { id: sentinelId },
        { $set: { invalidatedAt: new Date(0) } }
      ).catch(() => {});
    }
  }
}

export async function consumeOtpChallenge({
  req,
  challengeId,
  email,
  purpose,
  otp,
  sessionId = null,
  expectedUserId = null,
}) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanOtp = String(otp || "").trim();
  const cleanId = String(challengeId || "").trim();

  if (!cleanId) {
    throw new HttpError(400, "OTP challenge identifier is required");
  }
  if (!/^\d{6}$/.test(cleanOtp)) {
    throw new HttpError(400, "Enter the 6-digit numeric verification code");
  }

  const challenge = await OtpChallenge.findOne({
    id: cleanId,
    email: cleanEmail,
    purpose,
  }).lean();

  if (!challenge) {
    throw new HttpError(400, "Invalid or expired verification code");
  }
  if (challenge.usedAt) {
    throw new HttpError(400, "Verification code has already been used");
  }
  if (challenge.invalidatedAt) {
    throw new HttpError(
      400,
      "Verification code has been superseded or locked. Request a new code."
    );
  }
  const now = new Date();
  if (new Date(challenge.expiresAt) <= now) {
    throw new HttpError(
      400,
      "Verification code has expired. Please request a new code."
    );
  }
  if (challenge.attempts >= challenge.maxAttempts) {
    throw new HttpError(
      429,
      "Maximum verification attempts reached. Request a new verification code."
    );
  }

  if (expectedUserId && challenge.userId !== expectedUserId) {
    throw new HttpError(403, "OTP challenge does not belong to this account");
  }
  if (sessionId && challenge.sessionId !== sessionId) {
    throw new HttpError(403, "OTP challenge does not match the active session");
  }

  const expectedBindHash = buildClientBindHash(req, sessionId);
  if (
    challenge.clientBindHash &&
    !timingSafeStringEqual(challenge.clientBindHash, expectedBindHash)
  ) {
    throw new HttpError(
      403,
      "Verification session mismatch. Request a new OTP from the same device."
    );
  }

  const otpMatched =
    !challenge.isSynthetic &&
    verifyOtpHmacMatches({
      challengeId: challenge.id,
      email: cleanEmail,
      purpose,
      otp: cleanOtp,
      storedHash: challenge.otpHash,
    });

  if (!otpMatched) {
    const bumped = await OtpChallenge.findOneAndUpdate(
      {
        id: challenge.id,
        usedAt: null,
        invalidatedAt: null,
        attempts: { $lt: challenge.maxAttempts },
      },
      { $inc: { attempts: 1 } },
      { new: true }
    ).lean();

    if (bumped && bumped.attempts >= bumped.maxAttempts) {
      await OtpChallenge.updateOne(
        { id: challenge.id },
        { $set: { invalidatedAt: new Date() } }
      );
      throw new HttpError(
        429,
        "Maximum verification attempts (5) exceeded. Please request a new code."
      );
    }

    const remaining = Math.max(
      0,
      (challenge.maxAttempts || OTP_MAX_ATTEMPTS) - (bumped?.attempts || 1)
    );
    throw new HttpError(
      400,
      `Invalid verification code. ${remaining} attempt(s) remaining.`
    );
  }

  // Single-use atomic consumption (prevents parallel replay race conditions)
  const consumed = await OtpChallenge.findOneAndUpdate(
    {
      id: challenge.id,
      email: cleanEmail,
      purpose,
      usedAt: null,
      invalidatedAt: null,
      expiresAt: { $gt: now },
      attempts: { $lt: challenge.maxAttempts },
    },
    { $set: { usedAt: now } },
    { new: true }
  ).lean();

  if (!consumed) {
    throw new HttpError(
      400,
      "Verification code was already used or expired. Request a new code."
    );
  }

  return consumed;
}
