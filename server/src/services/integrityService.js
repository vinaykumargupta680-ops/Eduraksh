import crypto from "node:crypto";
import { env } from "../config/env.js";
import { VerificationToken } from "../models/VerificationToken.js";
import { maskApaarId } from "../utils/apaar.js";

export const INSTITUTION_CONTROLLED_FIELDS = Object.freeze([
  "university",
  "enrollmentNo",
  "course",
  "branch",
  "admissionYear",
  "requiredCredits",
  "instituteId",
  "pendingInstituteId",
  "institutionLinkStatus",
  "recordStatus",
  "duplicateFlag",
]);

export const SYSTEM_MANAGED_STATUS_FIELDS = Object.freeze([
  "apaarVerification",
  "institutionVerification",
  "officialVerification",
  "verifiedSnapshot",
  "status",
  "isDemo",
]);

export const IDENTITY_VERIFIED_FIELDS = Object.freeze([
  "name",
  "dob",
  "apaarId",
]);

export const ACADEMIC_CORRECTION_ALLOWED_FIELDS = Object.freeze([
  "name",
  "dob",
  "apaarId",
  "course",
  "branch",
  "enrollmentNo",
  "admissionYear",
  "university",
  "requiredCredits",
]);

export const STUDENT_SELF_EDITABLE_FIELDS = Object.freeze([
  "name",
  "dob",
  "apaarId",
  "gender",
  "mobile",
  "email",
  "photoUrl",
]);

const LEGACY_TOKEN_RE = /^(?:demo-valid-token|verify-priya-2026|er-[a-z0-9]{4,12}-[a-f0-9]{6,16})$/;
const SECURE_TOKEN_RE = /^er-[A-Za-z0-9_-]{24,64}$/;

export function normalizeFieldValue(value) {
  if (value === undefined || value === null) return "";
  return String(value).trim();
}

export function computeLegacyApaarSha256(apaarId) {
  const clean = normalizeFieldValue(apaarId);
  if (!clean) return "";
  return crypto
    .createHash("sha256")
    .update(`eduraksh-apaar-v1:${clean}`)
    .digest("hex");
}

export function computeKeyedApaarHmac(apaarId, secret = env.apaarHmacSecret) {
  const clean = normalizeFieldValue(apaarId);
  const key = String(secret || "").trim();
  if (!clean || !key) return "";
  const mac = crypto
    .createHmac("sha256", key)
    .update(`eduraksh-apaar-v2:${clean}`)
    .digest("hex");
  return `hmac-v2:${mac}`;
}

export function hashApaarId(apaarId) {
  const clean = normalizeFieldValue(apaarId);
  if (!clean) return "";
  if (env.apaarHmacSecret) {
    return computeKeyedApaarHmac(clean, env.apaarHmacSecret);
  }
  if (!env.allowLegacyApaarV1Hash) {
    throw new Error("APAAR_HMAC_SECRET is required in strict production environments.");
  }
  return computeLegacyApaarSha256(clean);
}

export function hashApaarWithVersion(apaarId) {
  const apaarHash = hashApaarId(apaarId);
  return {
    apaarHash,
    apaarHashKeyId: apaarHash
      ? apaarHash.startsWith("hmac-v2:")
        ? env.apaarHashKeyId || "v2"
        : "v1-legacy"
      : "",
  };
}

/**
 * Dual-supports keyed HMAC-SHA256 (with optional previous rotation ring) and legacy v1 digests
 * so existing verified student snapshots keep verifying during non-destructive key rotation.
 */
export function verifyApaarHashMatch(
  storedHash,
  candidateApaarId,
  secrets = null
) {
  const cleanHash = normalizeFieldValue(storedHash);
  const cleanApaar = normalizeFieldValue(candidateApaarId);
  if (!cleanHash && !cleanApaar) return true;
  if (!cleanHash || !cleanApaar) return false;

  if (cleanHash.startsWith("hmac-v2:")) {
    const ring = Array.isArray(secrets)
      ? secrets
      : typeof secrets === "string" && secrets.trim()
        ? [secrets.trim()]
        : Array.isArray(env.apaarHmacSecrets) && env.apaarHmacSecrets.length > 0
          ? env.apaarHmacSecrets
          : env.apaarHmacSecret
            ? [env.apaarHmacSecret]
            : [];
    const a = Buffer.from(cleanHash, "utf8");
    for (const secret of ring) {
      if (!secret) continue;
      const expected = computeKeyedApaarHmac(cleanApaar, secret);
      const b = Buffer.from(expected, "utf8");
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        return true;
      }
    }
    return false;
  }

  if (!env.allowLegacyApaarV1Hash) {
    return false;
  }

  const legacy = computeLegacyApaarSha256(cleanApaar);
  const a = Buffer.from(cleanHash, "utf8");
  const b = Buffer.from(legacy, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function generateSecureVerificationToken() {
  return `er-${crypto.randomBytes(24).toString("base64url")}`;
}

export function isValidVerificationTokenFormat(token) {
  const clean = normalizeFieldValue(token);
  if (!clean) return false;
  return SECURE_TOKEN_RE.test(clean) || LEGACY_TOKEN_RE.test(clean);
}

export function buildVerifiedSnapshot(
  student,
  institute = null,
  verifiedByLabel = "Institution Nodal Officer",
  verifiedAt = new Date().toISOString()
) {
  const apaarClean = normalizeFieldValue(student?.apaarId);
  const admYearNum = Number(student?.admissionYear);
  const reqCreditsNum = Number(student?.requiredCredits);

  return {
    name: normalizeFieldValue(student?.name),
    dob: normalizeFieldValue(student?.dob),
    apaarLast4: apaarClean.length >= 4 ? apaarClean.slice(-4) : "",
    apaarMasked: apaarClean ? maskApaarId(apaarClean) : "Not Submitted",
    apaarHash: hashApaarId(apaarClean),
    course: normalizeFieldValue(student?.course),
    branch: normalizeFieldValue(student?.branch),
    enrollmentNo: normalizeFieldValue(student?.enrollmentNo),
    admissionYear: Number.isFinite(admYearNum) && admYearNum > 0 ? admYearNum : null,
    university: normalizeFieldValue(student?.university || institute?.university),
    requiredCredits:
      Number.isFinite(reqCreditsNum) && reqCreditsNum > 0 ? reqCreditsNum : null,
    instituteId: student?.instituteId || null,
    instituteName: normalizeFieldValue(institute?.name),
    verifiedAt,
    verifiedBy: normalizeFieldValue(verifiedByLabel) || "Institution Nodal Officer",
  };
}

export function sanitizeSnapshotForClient(snapshot) {
  if (!snapshot || typeof snapshot !== "object") return null;
  const copy = { ...snapshot };
  delete copy.apaarHash;
  return copy;
}

export function hasValidIdentitySnapshot(student) {
  const snap = student?.verifiedSnapshot;
  if (!snap || typeof snap !== "object") {
    return {
      valid: false,
      reason:
        "Approved identity snapshot is missing. Institution re-verification is required.",
    };
  }

  if (normalizeFieldValue(snap.name) !== normalizeFieldValue(student?.name)) {
    return {
      valid: false,
      reason:
        "Full name changed after verification. Institution re-verification is required.",
    };
  }

  if (normalizeFieldValue(snap.dob) !== normalizeFieldValue(student?.dob)) {
    return {
      valid: false,
      reason:
        "Date of birth changed after verification. Institution re-verification is required.",
    };
  }

  if (!verifyApaarHashMatch(snap.apaarHash, student?.apaarId)) {
    return {
      valid: false,
      reason:
        "APAAR ID changed after verification. Institution re-verification is required.",
    };
  }

  if (
    !student?.isDemo &&
    snap.instituteId &&
    student?.instituteId &&
    snap.instituteId !== student.instituteId
  ) {
    return {
      valid: false,
      reason:
        "Institution linkage changed after verification. Institution re-verification is required.",
    };
  }

  return { valid: true, reason: "" };
}

export function buildPublicVerifiedAcademicFields(student, institute) {
  const snap = student?.verifiedSnapshot;
  const hasSnapshot = snap && typeof snap === "object";
  return {
    name: hasSnapshot ? snap.name : normalizeFieldValue(student?.name),
    apaarMasked: hasSnapshot
      ? snap.apaarMasked || maskApaarId(student?.apaarId)
      : maskApaarId(student?.apaarId),
    course: hasSnapshot ? snap.course : normalizeFieldValue(student?.course),
    branch: hasSnapshot ? snap.branch : normalizeFieldValue(student?.branch),
    enrollmentNo: hasSnapshot
      ? snap.enrollmentNo
      : normalizeFieldValue(student?.enrollmentNo),
    admissionYear: hasSnapshot ? snap.admissionYear : student?.admissionYear || null,
    university: hasSnapshot
      ? snap.university
      : normalizeFieldValue(student?.university || institute?.university),
    instituteName: hasSnapshot
      ? snap.instituteName
      : normalizeFieldValue(institute?.name),
    verifiedAt: hasSnapshot
      ? snap.verifiedAt
      : student?.institutionVerification?.verifiedAt ||
        student?.apaarVerification?.reviewedAt ||
        null,
    verifiedBy: hasSnapshot
      ? snap.verifiedBy
      : student?.institutionVerification?.verifiedBy || "Institution Nodal Officer",
  };
}

export async function revokeActiveStudentTokens({
  studentId,
  actorName = "System",
  actorRole = "System",
  reason = "Token revoked",
  keepTokens = [],
}) {
  if (!studentId) return { modifiedCount: 0 };
  const query = { studentId, revoked: false };
  if (Array.isArray(keepTokens) && keepTokens.length > 0) {
    query.token = { $nin: keepTokens };
  }
  const result = await VerificationToken.updateMany(query, {
    $set: {
      revoked: true,
      revokedAt: new Date().toISOString(),
      revokeReason: reason,
      revokedBy: actorName || actorRole || "System",
    },
  });
  return { modifiedCount: result?.modifiedCount || 0 };
}
