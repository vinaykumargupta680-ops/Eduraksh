import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AuthSession } from "../models/AuthSession.js";
import { createId } from "../utils/apaar.js";
import { setSessionCookies } from "../utils/cookies.js";

export function signSessionJwt(user, { sid, tid, maxAgeMs = env.sessionTtlMs } = {}) {
  const expiresInSeconds = Math.max(60, Math.floor(maxAgeMs / 1000));
  return jwt.sign(
    {
      sub: user.id,
      sid,
      tid,
      role: user.role,
      instituteId: user.instituteId || null,
      studentId: user.studentId || null,
    },
    env.sessionSecret,
    { expiresIn: expiresInSeconds }
  );
}

export async function createSessionForUser(
  user,
  req,
  { authMethod = "password", res = null } = {}
) {
  const now = new Date();
  const sessionId = createId("ses");
  const tokenId = crypto.randomBytes(20).toString("base64url");
  const csrfToken = crypto.randomBytes(24).toString("base64url");
  const expiresAt = new Date(now.getTime() + env.sessionTtlMs);

  const session = await AuthSession.create({
    id: sessionId,
    userId: user.id,
    tokenId,
    csrfToken,
    authMethod,
    userAgent: String(req?.headers?.["user-agent"] || "").slice(0, 220),
    ipAddress: String(req?.ip || req?.headers?.["x-forwarded-for"] || "").slice(
      0,
      80
    ),
    expiresAt,
    rotatedAt: now,
    lastSeenAt: now,
    revokedAt: null,
    revokeReason: "",
  });

  const sessionJwt = signSessionJwt(user, {
    sid: sessionId,
    tid: tokenId,
    maxAgeMs: env.sessionTtlMs,
  });

  if (res) {
    setSessionCookies(res, {
      sessionJwt,
      csrfToken,
      maxAgeMs: env.sessionTtlMs,
    });
  }

  return {
    session: session.toObject(),
    sessionJwt,
    csrfToken,
  };
}

export async function rotateSession(session, user, res) {
  if (!session || session.revokedAt) return null;
  const now = new Date();
  const nextTokenId = crypto.randomBytes(20).toString("base64url");
  const nextCsrfToken = crypto.randomBytes(24).toString("base64url");
  const remainingMs = Math.max(
    60_000,
    new Date(session.expiresAt).getTime() - now.getTime()
  );

  const updated = await AuthSession.findOneAndUpdate(
    { id: session.id, revokedAt: null },
    {
      $set: {
        tokenId: nextTokenId,
        csrfToken: nextCsrfToken,
        rotatedAt: now,
        lastSeenAt: now,
      },
    },
    { new: true }
  ).lean();

  if (!updated) return null;

  const sessionJwt = signSessionJwt(user, {
    sid: updated.id,
    tid: nextTokenId,
    maxAgeMs: remainingMs,
  });

  if (res) {
    setSessionCookies(res, {
      sessionJwt,
      csrfToken: nextCsrfToken,
      maxAgeMs: remainingMs,
    });
  }

  return {
    session: updated,
    sessionJwt,
    csrfToken: nextCsrfToken,
  };
}

export async function revokeSessionById(sessionId, reason = "User logged out") {
  if (!sessionId) return { modifiedCount: 0 };
  const result = await AuthSession.updateOne(
    { id: sessionId, revokedAt: null },
    {
      $set: {
        revokedAt: new Date(),
        revokeReason: reason,
      },
    }
  );
  return { modifiedCount: result?.modifiedCount || 0 };
}

export async function revokeAllUserSessions(
  userId,
  { reason = "Security credential reset", excludeSessionId = null } = {}
) {
  if (!userId) return { modifiedCount: 0 };
  const query = { userId, revokedAt: null };
  if (excludeSessionId) {
    query.id = { $ne: excludeSessionId };
  }
  const result = await AuthSession.updateMany(query, {
    $set: {
      revokedAt: new Date(),
      revokeReason: reason,
    },
  });
  return { modifiedCount: result?.modifiedCount || 0 };
}

export async function listUserSessions(userId, currentSessionId = null) {
  const docs = await AuthSession.find({
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  return docs.map((s) => ({
    id: s.id,
    authMethod: s.authMethod || "password",
    userAgent: s.userAgent || "Browser session",
    createdAt: s.createdAt,
    rotatedAt: s.rotatedAt,
    expiresAt: s.expiresAt,
    lastSeenAt: s.lastSeenAt,
    current: Boolean(currentSessionId && s.id === currentSessionId),
  }));
}
