import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { env, isDemoEnabledNow, isDemoResetEnabledNow } from "../config/env.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { Announcement } from "../models/Announcement.js";
import { AuditLog } from "../models/AuditLog.js";
import { Department } from "../models/Department.js";
import { Document } from "../models/Document.js";
import { Institution } from "../models/Institution.js";
import { Notification } from "../models/Notification.js";
import { ProfileCorrectionRequest } from "../models/ProfileCorrectionRequest.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import { VerificationHistory } from "../models/VerificationHistory.js";
import { VerificationRequest } from "../models/VerificationRequest.js";
import { VerificationToken } from "../models/VerificationToken.js";
import {
  buildVerifiedSnapshot,
  hasValidIdentitySnapshot,
  revokeActiveStudentTokens,
} from "./integrityService.js";
import { appendAuditLog } from "./studentService.js";
import { createId, isValidApaar, maskApaarId } from "../utils/apaar.js";
import { createInitialSeedData } from "./seedData.js";

function withDescendingOrder(items) {
  const base = Date.now() - items.length * 10;
  return items.map((item, idx) => ({
    ...item,
    sortOrder: base + (items.length - idx),
  }));
}

function withAscendingOrder(items) {
  const base = Date.now() - items.length * 10;
  return items.map((item, idx) => ({
    ...item,
    sortOrder: base + idx,
  }));
}

export async function insertSeedData() {
  const seed = createInitialSeedData();
  const demoPasswordHash = await bcrypt.hash("demo123", 10);

  await Institution.insertMany(
    withDescendingOrder(seed.institutes).map((i) => ({
      ...i,
      isDemo: true,
      defaultProgramCredits: i.defaultProgramCredits ?? 160,
    }))
  );

  await User.insertMany(
    seed.users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email.toLowerCase(),
      passwordHash: demoPasswordHash,
      role: u.role,
      instituteId: u.instituteId || null,
      studentId: u.studentId || null,
      status: u.status || "Active",
      isDemo: true,
      lastLogin: u.lastLogin || null,
    }))
  );

  await Department.insertMany(withDescendingOrder(seed.departments));

  const studentDocs = [];
  const recordDocs = [];
  const documentDocs = [];
  const requestDocs = [];
  const notificationDocs = [];

  const totalStudents = seed.students.length;
  seed.students.forEach((s, idx) => {
    const {
      records = [],
      documents = [],
      verificationRequests = [],
      notifications = [],
      ...studentCore
    } = s;

    studentDocs.push({
      ...studentCore,
      isDemo: true,
      requiredCredits: studentCore.requiredCredits ?? 160,
      consentGiven: studentCore.consentGiven ?? true,
      institutionLinkStatus: "linked",
      institutionVerification: {
        status: studentCore.apaarVerification?.status || "Pending",
        verifiedBy:
          studentCore.apaarVerification?.status === "Verified"
            ? "Demo Institute Review"
            : null,
        verifiedAt: studentCore.apaarVerification?.reviewedAt || null,
        note: studentCore.apaarVerification?.correctionNote || "",
      },
      officialVerification: {
        status: "Not Connected (Simulation Only)",
        mode: "SIMULATED",
        provider: "APAAR / NAD Official API (Not Connected)",
        gatewayConfigured: false,
        checkedAt: null,
        note: "Demo seed record — official APAAR gateway is not connected.",
      },
      sortOrder: Date.now() - idx,
    });

    recordDocs.push(
      ...withAscendingOrder(records).map((r) => ({
        ...r,
        studentId: s.id,
      }))
    );

    documentDocs.push(
      ...withDescendingOrder(documents).map((d) => ({
        ...d,
        studentId: s.id,
      }))
    );

    requestDocs.push(
      ...withDescendingOrder(verificationRequests).map((vr) => ({
        ...vr,
        studentId: s.id,
      }))
    );

    notificationDocs.push(
      ...withDescendingOrder(notifications).map((n) => ({
        ...n,
        studentId: s.id,
      }))
    );
  });

  if (studentDocs.length) {
    // Preserve exact order where stu-1 is first (highest sortOrder)
    const now = Date.now();
    await Student.insertMany(
      studentDocs.map((s, i) => ({
        ...s,
        sortOrder: now + (totalStudents - i),
      }))
    );
  }
  if (recordDocs.length) await AcademicRecord.insertMany(recordDocs);
  if (documentDocs.length) await Document.insertMany(documentDocs);
  if (requestDocs.length) await VerificationRequest.insertMany(requestDocs);
  if (notificationDocs.length) await Notification.insertMany(notificationDocs);

  await VerificationToken.insertMany(
    withDescendingOrder(seed.verificationTokens)
  );
  await VerificationHistory.insertMany(
    withDescendingOrder(seed.verificationHistory)
  );
  await AuditLog.insertMany(
    withDescendingOrder(seed.auditLogs).map((l) => ({ ...l, isDemo: true }))
  );
  await Announcement.insertMany(
    withDescendingOrder(seed.announcements).map((a) => ({ ...a, isDemo: true }))
  );
}

/**
 * Safely marks seeded fictional demo IDs with `isDemo: true` without deleting or
 * overwriting any real registered accounts or records.
 */
export async function tagSeededDemoRecords() {
  if (!isDemoEnabledNow()) return;
  const seed = createInitialSeedData();
  const userIds = seed.users.map((u) => u.id);
  const instIds = seed.institutes.map((i) => i.id);
  const stuIds = seed.students.map((s) => s.id);
  const logIds = seed.auditLogs.map((l) => l.id);
  const annIds = seed.announcements.map((a) => a.id);

  await Promise.all([
    User.updateMany({ id: { $in: userIds }, isDemo: { $ne: true } }, { $set: { isDemo: true } }),
    Institution.updateMany({ id: { $in: instIds }, isDemo: { $ne: true } }, { $set: { isDemo: true } }),
    Institution.updateMany(
      { id: { $in: instIds }, $or: [{ defaultProgramCredits: null }, { defaultProgramCredits: { $exists: false } }] },
      { $set: { defaultProgramCredits: 160 } }
    ),
    Student.updateMany({ id: { $in: stuIds }, isDemo: { $ne: true } }, { $set: { isDemo: true } }),
    Student.updateMany(
      { id: { $in: stuIds }, $or: [{ requiredCredits: null }, { requiredCredits: { $exists: false } }] },
      { $set: { requiredCredits: 160 } }
    ),
    AuditLog.updateMany({ id: { $in: logIds }, isDemo: { $ne: true } }, { $set: { isDemo: true } }),
    Announcement.updateMany({ id: { $in: annIds }, isDemo: { $ne: true } }, { $set: { isDemo: true } }),
  ]);

  await Promise.all([
    User.updateMany({ id: { $nin: userIds }, isDemo: { $exists: false } }, { $set: { isDemo: false } }),
    Institution.updateMany({ id: { $nin: instIds }, isDemo: { $exists: false } }, { $set: { isDemo: false } }),
    Student.updateMany({ id: { $nin: stuIds }, isDemo: { $exists: false } }, { $set: { isDemo: false } }),
    AuditLog.updateMany({ id: { $nin: logIds }, isDemo: { $exists: false } }, { $set: { isDemo: false } }),
    Announcement.updateMany({ id: { $nin: annIds }, isDemo: { $exists: false } }, { $set: { isDemo: false } }),
  ]);
}

/**
 * Cleans auto-populated demo defaults (inst-1 / Delhi Technical University / B.Tech /
 * BITS-DEL enrollment / automatic consent) from pre-fix real self-registered students
 * who still have zero records, zero documents, and no submitted APAAR verification.
 */
export async function repairLeakedDemoDefaults() {
  const candidates = await Student.find({
    isDemo: false,
    instituteId: "inst-1",
    enrollmentNo: /^BITS-DEL\//,
    $or: [{ apaarId: "" }, { apaarId: { $exists: false } }, { apaarId: null }],
  }).lean();

  for (const s of candidates) {
    const apaarStatus = s.apaarVerification?.status || "Not Submitted";
    if (apaarStatus !== "Not Submitted") continue;
    const [recCount, docCount] = await Promise.all([
      AcademicRecord.countDocuments({ studentId: s.id }),
      Document.countDocuments({ studentId: s.id }),
    ]);
    if (recCount > 0 || docCount > 0) continue;

    const patch = {
      instituteId: null,
      pendingInstituteId: null,
      institutionLinkStatus: "unlinked",
      enrollmentNo: "",
      consentGiven: false,
    };
    if (s.university === "Delhi Technical University") patch.university = "";
    if (s.course === "B.Tech") patch.course = "";
    if (s.branch === "Computer Science & Engineering") patch.branch = "";

    await Promise.all([
      Student.updateOne({ id: s.id }, { $set: patch }),
      User.updateMany({ studentId: s.id, isDemo: false }, { $set: { instituteId: null } }),
    ]);
  }

  // Ensure non-demo students without active institute linking + verification cannot retain consentGiven=true
  await Student.updateMany(
    {
      isDemo: false,
      consentGiven: true,
      $or: [
        { instituteId: null },
        { instituteId: "" },
        { institutionLinkStatus: { $ne: "linked" } },
        { "institutionVerification.status": { $ne: "Verified" } },
        { "apaarVerification.status": { $ne: "Verified" } },
      ],
    },
    { $set: { consentGiven: false } }
  );
}

/**
 * Audits all existing verified records and QR tokens on startup (idempotent).
 * - Preserves legitimate academic records, user accounts, and institution links.
 * - Flags/resets verified non-demo records that experienced post-verification student edits
 *   or lack clean two-party (Institution + APAAR) integrity, revoking their tokens.
 * - Backfills verifiedSnapshot onto cleanly verified accounts and deduplicates active tokens.
 */
export async function auditAndMigrateIdentityIntegrity() {
  const [institutes, students, allActiveTokens, studentProfileEditLogs] =
    await Promise.all([
      Institution.find({}).lean(),
      Student.find({}).lean(),
      VerificationToken.find({ revoked: false })
        .sort({ sortOrder: -1, createdAt: -1 })
        .lean(),
      AuditLog.find({
        action: "PROFILE_UPDATED",
        actorRole: "Student",
      })
        .select("studentId target timestamp details")
        .lean(),
    ]);

  const instMap = new Map(institutes.map((inst) => [inst.id, inst]));
  const activeTokensByStudent = new Map();
  for (const t of allActiveTokens) {
    if (!activeTokensByStudent.has(t.studentId)) {
      activeTokensByStudent.set(t.studentId, []);
    }
    activeTokensByStudent.get(t.studentId).push(t);
  }

  const summary = {
    reverificationRequired: 0,
    snapshotsBackfilled: 0,
    tokensRevoked: 0,
  };
  const now = new Date().toISOString();

  for (const s of students) {
    const inst = s.instituteId ? instMap.get(s.instituteId) : null;
    const activeTokens = activeTokensByStudent.get(s.id) || [];

    if (s.isDemo) {
      const demoVerified =
        s.apaarVerification?.status === "Verified" ||
        s.institutionVerification?.status === "Verified";
      if (demoVerified && !s.verifiedSnapshot) {
        const verifiedAt =
          s.institutionVerification?.verifiedAt ||
          s.apaarVerification?.reviewedAt ||
          now;
        const verifiedBy =
          s.institutionVerification?.verifiedBy ||
          `${inst?.name || "Demo Nodal Cell"}`;
        await Student.updateOne(
          { id: s.id },
          {
            $set: {
              institutionVerification: {
                status: "Verified",
                verifiedBy,
                verifiedAt,
                note: "Verified demo institution record.",
              },
              verifiedSnapshot: buildVerifiedSnapshot(
                s,
                inst,
                verifiedBy,
                verifiedAt
              ),
            },
          }
        );
        summary.snapshotsBackfilled += 1;
      }

      if (activeTokens.length > 1) {
        const canonicalDemoToken =
          s.id === "stu-1"
            ? "demo-valid-token"
            : s.id === "stu-2"
              ? "verify-priya-2026"
              : activeTokens[0]?.token;
        const keepTokens = activeTokens.some((t) => t.token === canonicalDemoToken)
          ? [canonicalDemoToken]
          : [activeTokens[0].token];
        const rev = await revokeActiveStudentTokens({
          studentId: s.id,
          actorName: "System Integrity Migration",
          actorRole: "System",
          reason: "Revoked superseded demo duplicate QR tokens",
          keepTokens,
        });
        summary.tokensRevoked += rev.modifiedCount;
      }
      continue;
    }

    const apaarVerified = s.apaarVerification?.status === "Verified";
    const instVerified = s.institutionVerification?.status === "Verified";
    const hasValidApaarId = isValidApaar(s.apaarId);
    const isLinkedApproved =
      Boolean(s.instituteId) &&
      s.institutionLinkStatus === "linked" &&
      inst?.status === "approved";

    if (!apaarVerified && !instVerified) {
      if (activeTokens.length > 0) {
        const rev = await revokeActiveStudentTokens({
          studentId: s.id,
          actorName: "System Integrity Migration",
          actorRole: "System",
          reason: "Revoked stale QR token on unverified student record",
        });
        summary.tokensRevoked += rev.modifiedCount;
      }
      if (s.consentGiven || s.verifiedSnapshot) {
        await Student.updateOne(
          { id: s.id },
          { $set: { consentGiven: false, verifiedSnapshot: null } }
        );
      }
      continue;
    }

    if (s.verifiedSnapshot) {
      const snapCheck = hasValidIdentitySnapshot(s);
      if (
        snapCheck.valid &&
        apaarVerified &&
        instVerified &&
        isLinkedApproved &&
        hasValidApaarId &&
        s.recordStatus === "Active"
      ) {
        if (activeTokens.length > 1) {
          const rev = await revokeActiveStudentTokens({
            studentId: s.id,
            actorName: "System Integrity Migration",
            actorRole: "System",
            reason: "Revoked duplicate older active QR token(s)",
            keepTokens: [activeTokens[0].token],
          });
          summary.tokensRevoked += rev.modifiedCount;
        }
        continue;
      }
    }

    // Legacy verified student without snapshot OR invalidated snapshot: verify audit trail
    const verifiedAt =
      s.institutionVerification?.verifiedAt ||
      s.apaarVerification?.reviewedAt ||
      s.apaarVerification?.submittedAt ||
      "9999";

    const postVerifyEdits = studentProfileEditLogs.filter(
      (log) =>
        (log.studentId === s.id || log.target === s.name) &&
        String(log.timestamp || "") >= String(verifiedAt)
    );

    let reverifyReason = "";
    if (s.verifiedSnapshot) {
      const snapCheck = hasValidIdentitySnapshot(s);
      if (!snapCheck.valid) reverifyReason = snapCheck.reason;
    }
    if (!reverifyReason && (!apaarVerified || !instVerified)) {
      reverifyReason =
        "Verification lacks complete two-step institution confirmation; re-verification required.";
    }
    if (!reverifyReason && !isLinkedApproved) {
      reverifyReason =
        "Student institution link or institute approval is inactive; re-verification required.";
    }
    if (!reverifyReason && !hasValidApaarId) {
      reverifyReason =
        "Valid 12-digit APAAR ID missing on verified record; re-verification required.";
    }
    if (!reverifyReason && postVerifyEdits.length > 0) {
      reverifyReason = `Detected ${postVerifyEdits.length} unapproved post-verification student profile modification(s); fresh institutional verification required.`;
    }
    if (!reverifyReason && s.recordStatus !== "Active") {
      reverifyReason = `Record status is ${s.recordStatus}; active verification cannot remain enabled.`;
    }

    if (reverifyReason) {
      const resetStatus = hasValidApaarId ? "Pending" : "Not Submitted";
      await Student.updateOne(
        { id: s.id },
        {
          $set: {
            consentGiven: false,
            verifiedSnapshot: null,
            status: "Active",
            apaarVerification: {
              ...(s.apaarVerification || {}),
              status: resetStatus,
              reviewedAt: null,
              correctionNote: reverifyReason,
              history: [
                {
                  id: createId("avh"),
                  timestamp: now,
                  status: resetStatus,
                  note: reverifyReason,
                },
                ...(s.apaarVerification?.history || []),
              ],
            },
            institutionVerification: {
              status: resetStatus,
              verifiedBy: null,
              verifiedAt: null,
              note: reverifyReason,
            },
            officialVerification: {
              status: "Not Connected (Simulation Only)",
              mode: "SIMULATED",
              provider: "APAAR / NAD Official API (Not Connected)",
              gatewayConfigured: false,
              checkedAt: null,
              note: "Reset during security integrity migration; official APAAR API not connected.",
            },
          },
        }
      );

      const rev = await revokeActiveStudentTokens({
        studentId: s.id,
        actorName: "System Integrity Migration",
        actorRole: "System",
        reason: reverifyReason,
      });
      summary.tokensRevoked += rev.modifiedCount;
      summary.reverificationRequired += 1;

      await Notification.create({
        id: createId("not"),
        studentId: s.id,
        category: "Security",
        title: "Security Review: Re-verification Required",
        message: `${reverifyReason} Existing academic records and institution links remain intact.`,
        timestamp: now,
        read: false,
        sortOrder: Date.now(),
      });

      await appendAuditLog({
        actorName: "System Integrity Migration",
        actorRole: "System",
        action: "SECURITY_MIGRATION_REVERIFY",
        target: `${s.name} (${maskApaarId(s.apaarId)})`,
        details: `${reverifyReason} Revoked ${rev.modifiedCount} active QR token(s).`,
        instituteId: s.instituteId || null,
        studentId: s.id,
        isDemo: false,
      });
    } else {
      const verifiedBy =
        s.institutionVerification?.verifiedBy ||
        `${inst?.name || "Institution"} Nodal Officer`;
      const effectiveVerifiedAt =
        s.institutionVerification?.verifiedAt ||
        s.apaarVerification?.reviewedAt ||
        now;
      await Student.updateOne(
        { id: s.id },
        {
          $set: {
            verifiedSnapshot: buildVerifiedSnapshot(
              s,
              inst,
              verifiedBy,
              effectiveVerifiedAt
            ),
          },
        }
      );
      summary.snapshotsBackfilled += 1;

      if (activeTokens.length > 1) {
        const rev = await revokeActiveStudentTokens({
          studentId: s.id,
          actorName: "System Integrity Migration",
          actorRole: "System",
          reason: "Revoked superseded older active QR token(s)",
          keepTokens: [activeTokens[0].token],
        });
        summary.tokensRevoked += rev.modifiedCount;
      }
    }
  }

  return summary;
}

export async function seedIfEmpty() {
  const dbName = String(mongoose.connection?.db?.databaseName || "")
    .trim()
    .toLowerCase();
  if (
    !["development", "test"].includes(env.nodeEnv) ||
    !isDemoEnabledNow() ||
    process.env.DISABLE_AUTO_SEED === "true" ||
    (dbName === "eduraksh" && process.env.ALLOW_MAIN_AUTO_SEED !== "true")
  ) {
    return false;
  }
  const existingUsers = await User.countDocuments();
  if (existingUsers === 0) {
    await insertSeedData();
    return true;
  }
  return false;
}

export async function resetDatabase() {
  const dbName = mongoose.connection?.db?.databaseName || "";
  if (!["development", "test"].includes(env.nodeEnv) || !isDemoResetEnabledNow()) {
    throw new Error("Demo database reset is forbidden in this environment.");
  }
  if (
    dbName === "eduraksh" &&
    process.env.ALLOW_LIVE_DEMO_RESET !== "true"
  ) {
    throw new Error(
      "Refusing destructive demo reset against live eduraksh database without explicit ALLOW_LIVE_DEMO_RESET=true."
    );
  }
  await Promise.all([
    Announcement.deleteMany({}),
    AuditLog.deleteMany({}),
    VerificationHistory.deleteMany({}),
    VerificationToken.deleteMany({}),
    Notification.deleteMany({}),
    ProfileCorrectionRequest.deleteMany({}),
    VerificationRequest.deleteMany({}),
    Document.deleteMany({}),
    AcademicRecord.deleteMany({}),
    Student.deleteMany({}),
    Department.deleteMany({}),
    User.deleteMany({}),
    Institution.deleteMany({}),
  ]);
  await insertSeedData();
}
