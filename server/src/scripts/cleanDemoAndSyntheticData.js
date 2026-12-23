import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import mongoose from "mongoose";
import { connectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import {
  classifyAuditLogPartition,
  classifyInstitutionProvenance,
  classifyRecordDatasetPartition,
  classifyStudentProvenance,
} from "../services/datasetScopeService.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { Announcement } from "../models/Announcement.js";
import { AuthSession } from "../models/AuthSession.js";
import { Department } from "../models/Department.js";
import { Document } from "../models/Document.js";
import { DuplicateAttempt } from "../models/DuplicateAttempt.js";
import { Institution } from "../models/Institution.js";
import { IntelligenceAlert } from "../models/IntelligenceAlert.js";
import { IntelligenceReview } from "../models/IntelligenceReview.js";
import { IntelligenceScan } from "../models/IntelligenceScan.js";
import { Notification } from "../models/Notification.js";
import { OAuthTransaction } from "../models/OAuthTransaction.js";
import { OtpChallenge } from "../models/OtpChallenge.js";
import { ProfileCorrectionRequest } from "../models/ProfileCorrectionRequest.js";
import { RiskAssessment } from "../models/RiskAssessment.js";
import { SeatIntake } from "../models/SeatIntake.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import { VerificationHistory } from "../models/VerificationHistory.js";
import { VerificationRequest } from "../models/VerificationRequest.js";
import { VerificationToken } from "../models/VerificationToken.js";

const { EJSON } = mongoose.mongo.BSON;

const DEFAULT_BACKUP_PATH =
  "C:/Users/hp/.gemini/antigravity/brain/0729dc23-fe0e-4b31-a832-cf721a249a51/phase3_5_evidence/eduraksh_pre_cleanup_full_backup.json";
const DEFAULT_MANIFEST_PATH =
  "C:/Users/hp/.gemini/antigravity/brain/0729dc23-fe0e-4b31-a832-cf721a249a51/phase3_5_evidence/eduraksh_cleanup_manifest.json";

function parseArgs(argv) {
  const args = {
    target: "test",
    apply: false,
    rollback: false,
    confirmLiveEduraksh: false,
    backupPath: DEFAULT_BACKUP_PATH,
    manifestPath: DEFAULT_MANIFEST_PATH,
    preserveAdminId: "",
  };

  for (const raw of argv) {
    if (raw.startsWith("--target=")) args.target = raw.slice("--target=".length);
    else if (raw === "--apply") args.apply = true;
    else if (raw === "--rollback") args.rollback = true;
    else if (raw === "--confirm-live-eduraksh") args.confirmLiveEduraksh = true;
    else if (raw.startsWith("--backup=")) args.backupPath = raw.slice("--backup=".length);
    else if (raw.startsWith("--manifest=")) args.manifestPath = raw.slice("--manifest=".length);
    else if (raw.startsWith("--preserve-admin-id=")) {
      args.preserveAdminId = raw.slice("--preserve-admin-id=".length);
    }
  }
  return args;
}

function resolveTargetUri(target) {
  if (target === "live") {
    return env.mongodbUri;
  }
  const raw = String(env.mongodbUri || "").trim();
  const parsed = new URL(raw);
  parsed.pathname = "/eduraksh_test";
  return parsed.toString();
}

export async function buildCleanupPlan(db, { preserveAdminId = "" } = {}) {
  const [
    students,
    institutions,
    users,
    academicRecords,
    documents,
    departments,
    notifications,
    correctionRequests,
    verificationRequests,
    verificationTokens,
    verificationHistories,
    announcements,
    auditLogs,
    authSessions,
    oauthTransactions,
    otpChallenges,
    duplicateAttempts,
    intelligenceAlerts,
    intelligenceReviews,
    intelligenceScans,
    riskAssessments,
    seatIntakes,
  ] = await Promise.all([
    db.collection("students").find({}).toArray(),
    db.collection("institutions").find({}).toArray(),
    db.collection("users").find({}).toArray(),
    db.collection("academicrecords").find({}).toArray(),
    db.collection("documents").find({}).toArray(),
    db.collection("departments").find({}).toArray(),
    db.collection("notifications").find({}).toArray(),
    db.collection("profilecorrectionrequests").find({}).toArray(),
    db.collection("verificationrequests").find({}).toArray(),
    db.collection("verificationtokens").find({}).toArray(),
    db.collection("verificationhistories").find({}).toArray(),
    db.collection("announcements").find({}).toArray(),
    db.collection("auditlogs").find({}).toArray(),
    db.collection("authsessions").find({}).toArray(),
    db.collection("oauthtransactions").find({}).toArray(),
    db.collection("otpchallenges").find({}).toArray(),
    db.collection("duplicateattempts").find({}).toArray(),
    db.collection("intelligencealerts").find({}).toArray(),
    db.collection("intelligencereviews").find({}).toArray(),
    db.collection("intelligencescans").find({}).toArray(),
    db.collection("riskassessments").find({}).toArray(),
    db.collection("seatintakes").find({}).toArray(),
  ]);

  const instMap = new Map(institutions.map((i) => [i.id, i]));
  const userByStudentId = new Map();
  for (const u of users) {
    if (u.studentId) userByStudentId.set(u.studentId, u);
  }

  const demoStudentIds = new Set();
  const syntheticStudentIds = new Set();
  const protectedStudentIds = new Set();
  const protectedStudentDetails = { registered: 0, uncertain: 0 };

  for (const s of students) {
    const prov = classifyStudentProvenance(
      s,
      instMap.get(s.instituteId),
      userByStudentId.get(s.id)
    );
    if (prov.bucket === "demo") {
      demoStudentIds.add(s.id);
    } else if (prov.bucket === "confirmed_synthetic_test") {
      syntheticStudentIds.add(s.id);
    } else {
      protectedStudentIds.add(s.id);
      if (prov.bucket === "registered_real") protectedStudentDetails.registered += 1;
      else protectedStudentDetails.uncertain += 1;
    }
  }

  const deleteStudentIds = new Set([...demoStudentIds, ...syntheticStudentIds]);

  const demoInstIds = new Set();
  const syntheticInstIds = new Set();
  const protectedInstIds = new Set();
  const protectedInstDetails = { registered: 0, uncertain: 0 };

  for (const i of institutions) {
    const prov = classifyInstitutionProvenance(i);
    if (prov.bucket === "demo") {
      demoInstIds.add(i.id);
    } else if (prov.bucket === "confirmed_synthetic_test") {
      syntheticInstIds.add(i.id);
    } else {
      protectedInstIds.add(i.id);
      if (prov.bucket === "registered_real") protectedInstDetails.registered += 1;
      else protectedInstDetails.uncertain += 1;
    }
  }

  const deleteInstIds = new Set([...demoInstIds, ...syntheticInstIds]);

  // Identify admin users and protect non-demo + Google-linked users
  const adminUsers = users.filter((u) => u.role === "admin" || u.role === "aicte");
  const nonDemoAdmins = adminUsers.filter((u) => !u.isDemo && u.dataOrigin !== "demo");

  const deleteUserIds = new Set();
  const protectedUserIds = new Set();
  const demoUsersToDelete = [];
  const syntheticUsersToDelete = [];
  const heldAdmins = [];

  for (const u of users) {
    if (u.googleSub || (Array.isArray(u.authProviders) && u.authProviders.includes("google"))) {
      if (deleteStudentIds.has(u.studentId) || deleteInstIds.has(u.instituteId)) {
        throw new Error(`Safety abort: Google-linked user ${u.id} matched synthetic/demo link`);
      }
      protectedUserIds.add(u.id);
      continue;
    }

    if ((u.role === "admin" || u.role === "aicte") && (preserveAdminId === u.id || nonDemoAdmins.length === 0)) {
      heldAdmins.push({
        id: u.id,
        name: u.name,
        role: u.role,
        isDemo: Boolean(u.isDemo),
        emailDomain: String(u.email || "").split("@")[1] || "",
      });
      protectedUserIds.add(u.id);
      continue;
    }

    if (u.isDemo || u.dataOrigin === "demo") {
      deleteUserIds.add(u.id);
      demoUsersToDelete.push(u.id);
    } else if (
      u.dataOrigin === "synthetic_test" ||
      (u.studentId && deleteStudentIds.has(u.studentId)) ||
      (u.role === "institute" && u.instituteId && deleteInstIds.has(u.instituteId))
    ) {
      if (u.studentId && protectedStudentIds.has(u.studentId)) {
        throw new Error(`Safety abort: user ${u.id} links to protected student ${u.studentId}`);
      }
      deleteUserIds.add(u.id);
      syntheticUsersToDelete.push(u.id);
    } else {
      protectedUserIds.add(u.id);
    }
  }

  // Protected records that currently point to a demo/synthetic institute -> unlink safely instead of deleting
  const studentLinksToUnlink = [];
  for (const s of students) {
    if (!protectedStudentIds.has(s.id)) continue;
    const hitInst = s.instituteId && deleteInstIds.has(s.instituteId);
    const hitPending = s.pendingInstituteId && deleteInstIds.has(s.pendingInstituteId);
    if (hitInst || hitPending) {
      studentLinksToUnlink.push({
        id: s.id,
        name: s.name,
        before: {
          instituteId: s.instituteId ?? null,
          pendingInstituteId: s.pendingInstituteId ?? null,
          institutionLinkStatus: s.institutionLinkStatus ?? null,
        },
        after: {
          instituteId: hitInst ? null : s.instituteId ?? null,
          pendingInstituteId: hitPending ? null : s.pendingInstituteId ?? null,
          institutionLinkStatus: hitInst ? "unlinked" : s.institutionLinkStatus ?? null,
        },
      });
    }
  }

  const userLinksToUnlink = [];
  for (const u of users) {
    if (!protectedUserIds.has(u.id)) continue;
    if (u.instituteId && deleteInstIds.has(u.instituteId)) {
      userLinksToUnlink.push({
        id: u.id,
        name: u.name,
        before: { instituteId: u.instituteId },
        after: { instituteId: null },
      });
    }
  }

  const deleteEmails = new Set();
  for (const s of students) {
    if (deleteStudentIds.has(s.id) && s.email) {
      deleteEmails.add(String(s.email).toLowerCase().trim());
    }
  }
  for (const u of users) {
    if (deleteUserIds.has(u.id) && u.email) {
      deleteEmails.add(String(u.email).toLowerCase().trim());
    }
  }

  // Dependent collections
  const academicRecordsToDelete = academicRecords.filter((r) =>
    deleteStudentIds.has(r.studentId)
  );
  const documentsToDelete = documents.filter((d) => deleteStudentIds.has(d.studentId));
  const departmentsToDelete = departments.filter((d) =>
    deleteInstIds.has(d.instituteId)
  );
  const notificationsToDelete = notifications.filter((n) =>
    deleteStudentIds.has(n.studentId)
  );
  const correctionRequestsToDelete = correctionRequests.filter((c) =>
    deleteStudentIds.has(c.studentId)
  );
  const verificationRequestsToDelete = verificationRequests.filter((vr) =>
    deleteStudentIds.has(vr.studentId)
  );
  const verificationTokensToDelete = verificationTokens.filter((vt) =>
    deleteStudentIds.has(vt.studentId)
  );
  const verificationHistoriesToDelete = verificationHistories.filter((vh) =>
    deleteStudentIds.has(vh.studentId)
  );
  const announcementsToDelete = announcements.filter(
    (a) =>
      a.isDemo ||
      a.dataOrigin === "demo" ||
      a.dataOrigin === "synthetic_test" ||
      deleteInstIds.has(a.targetInstituteId)
  );
  const authSessionsToDelete = authSessions.filter((s) =>
    deleteUserIds.has(s.userId)
  );
  const oauthTransactionsToDelete = oauthTransactions.filter((t) => {
    if (t.userId && protectedUserIds.has(t.userId)) return false;
    const em = String(t.email || "").toLowerCase().trim();
    return (
      (t.userId && deleteUserIds.has(t.userId)) ||
      (em && deleteEmails.has(em)) ||
      em.endsWith("@eduraksh.test")
    );
  });
  const otpChallengesToDelete = otpChallenges.filter((o) => {
    if (o.userId && protectedUserIds.has(o.userId)) return false;
    const em = String(o.email || "").toLowerCase().trim();
    return (
      (o.userId && deleteUserIds.has(o.userId)) ||
      (em && deleteEmails.has(em)) ||
      em.endsWith("@eduraksh.test")
    );
  });
  const seatIntakesToDelete = seatIntakes.filter(
    (si) =>
      si.isDemo ||
      si.dataOrigin === "demo" ||
      si.dataOrigin === "synthetic_test" ||
      deleteInstIds.has(si.instituteId)
  );
  const duplicateAttemptsToDelete = duplicateAttempts.filter((da) => {
    const involvesProtected =
      protectedStudentIds.has(da.existingStudentId) ||
      (da.attemptedStudentId && protectedStudentIds.has(da.attemptedStudentId));
    if (involvesProtected) return false;
    return (
      deleteStudentIds.has(da.existingStudentId) ||
      deleteStudentIds.has(da.attemptedStudentId) ||
      da.isDemo ||
      da.dataOrigin === "synthetic_test"
    );
  });

  const intelligenceAlertsToDelete = [];
  const deleteAlertIdSet = new Set();
  for (const a of intelligenceAlerts) {
    const linkedStus = Array.isArray(a.studentIds) ? a.studentIds : [];
    const involvesProtectedStu = linkedStus.some((sid) => protectedStudentIds.has(sid));
    if (involvesProtectedStu) {
      throw new Error(`Safety abort: alert ${a.id} involves protected student`);
    }
    const part = classifyRecordDatasetPartition(a);
    const involvesDeleteStu = linkedStus.some((sid) => deleteStudentIds.has(sid));
    const involvesDeleteInst = [a.instituteId, ...(a.relatedInstituteIds || [])].some(
      (iid) => iid && deleteInstIds.has(iid)
    );
    if (part === "demo" || part === "synthetic_test" || involvesDeleteStu || involvesDeleteInst) {
      intelligenceAlertsToDelete.push(a);
      deleteAlertIdSet.add(a.id);
    }
  }

  const intelligenceReviewsToDelete = intelligenceReviews.filter(
    (r) =>
      deleteAlertIdSet.has(r.alertId) ||
      classifyRecordDatasetPartition(r) !== "real" ||
      (r.instituteId && deleteInstIds.has(r.instituteId))
  );

  const riskAssessmentsToDelete = riskAssessments.filter(
    (ra) =>
      (ra.entityType === "student" && deleteStudentIds.has(ra.entityId)) ||
      (ra.entityType === "institution" && deleteInstIds.has(ra.entityId))
  );
  const riskAssessmentLinksToUnlink = riskAssessments
    .filter(
      (ra) =>
        ra.entityType === "student" &&
        protectedStudentIds.has(ra.entityId) &&
        ra.instituteId &&
        deleteInstIds.has(ra.instituteId)
    )
    .map((ra) => ({
      id: ra.id,
      entityId: ra.entityId,
      before: { instituteId: ra.instituteId },
      after: { instituteId: null },
    }));

  // Remove stale demo/synthetic/full-platform scans containing deleted cohorts so post-cleanup scan refresh gives accurate 32/32 baseline
  const intelligenceScansToDelete = intelligenceScans.filter(
    (s) =>
      s.scope === "demo" ||
      s.scope === "synthetic_test" ||
      s.scope === "all" ||
      s.scope === "student"
  );

  const auditPartition = { real: 0, demo: 0, synthetic_test: 0, platform_global: 0 };
  for (const log of auditLogs) {
    const p = classifyAuditLogPartition(log, {
      syntheticStudentIds,
      syntheticInstituteIds: syntheticInstIds,
      demoStudentIds,
      demoInstituteIds: demoInstIds,
    });
    auditPartition[p] = (auditPartition[p] || 0) + 1;
  }

  // Preserved QR token counts
  const preservedTokens = verificationTokens.filter((vt) =>
    protectedStudentIds.has(vt.studentId)
  );
  const preservedActiveTokens = preservedTokens.filter((vt) => !vt.revoked).length;

  const backupCollections = {
    students: students.filter((s) => deleteStudentIds.has(s.id)),
    institutions: institutions.filter((i) => deleteInstIds.has(i.id)),
    users: users.filter((u) => deleteUserIds.has(u.id)),
    academicrecords: academicRecordsToDelete,
    documents: documentsToDelete,
    departments: departmentsToDelete,
    notifications: notificationsToDelete,
    profilecorrectionrequests: correctionRequestsToDelete,
    verificationrequests: verificationRequestsToDelete,
    verificationtokens: verificationTokensToDelete,
    verificationhistories: verificationHistoriesToDelete,
    announcements: announcementsToDelete,
    authsessions: authSessionsToDelete,
    oauthtransactions: oauthTransactionsToDelete,
    otpchallenges: otpChallengesToDelete,
    seatintakes: seatIntakesToDelete,
    duplicateattempts: duplicateAttemptsToDelete,
    intelligencealerts: intelligenceAlertsToDelete,
    intelligencereviews: intelligenceReviewsToDelete,
    intelligencescans: intelligenceScansToDelete,
    riskassessments: riskAssessmentsToDelete,
  };

  const manifest = {
    databaseName: db.databaseName,
    generatedAt: new Date().toISOString(),
    dryRun: true,
    adminRetentionNotice: {
      totalAdminUsers: adminUsers.length,
      nonDemoAdminsCount: nonDemoAdmins.length,
      heldAdminUsers: heldAdmins,
      warning:
        nonDemoAdmins.length === 0
          ? "usr-admin-1 (admin@eduraksh.edu.in, isDemo=true) is the ONLY admin account in eduraksh. Held back from deletion to avoid 0-admin lockout; provision a non-demo Admin account or specify admin replacement action during approval."
          : null,
    },
    proposedDeletions: {
      students: {
        syntheticTest: syntheticStudentIds.size,
        demo: demoStudentIds.size,
        totalDelete: backupCollections.students.length,
        preservedTotal: protectedStudentIds.size,
        preservedRegistered: protectedStudentDetails.registered,
        preservedUncertain: protectedStudentDetails.uncertain,
        ids: {
          demo: [...demoStudentIds],
          syntheticTest: [...syntheticStudentIds],
        },
      },
      institutions: {
        syntheticTest: syntheticInstIds.size,
        demo: demoInstIds.size,
        totalDelete: backupCollections.institutions.length,
        preservedTotal: protectedInstIds.size,
        preservedRegistered: protectedInstDetails.registered,
        preservedUncertain: protectedInstDetails.uncertain,
        ids: {
          demo: [...demoInstIds],
          syntheticTest: [...syntheticInstIds],
        },
      },
      users: {
        demo: demoUsersToDelete.length,
        synthetic: syntheticUsersToDelete.length,
        totalDelete: backupCollections.users.length,
        preservedTotal: protectedUserIds.size,
        heldAdminCount: heldAdmins.length,
        googleLinkedPreservedCount: users.filter((u) => Boolean(u.googleSub)).length,
      },
      dependentCollections: {
        academicrecords: {
          delete: academicRecordsToDelete.length,
          preserve: academicRecords.length - academicRecordsToDelete.length,
        },
        documents: {
          delete: documentsToDelete.length,
          preserve: documents.length - documentsToDelete.length,
          physicalUploadFilesDeleted: 0,
        },
        departments: {
          delete: departmentsToDelete.length,
          preserve: departments.length - departmentsToDelete.length,
        },
        notifications: {
          delete: notificationsToDelete.length,
          preserve: notifications.length - notificationsToDelete.length,
        },
        profilecorrectionrequests: {
          delete: correctionRequestsToDelete.length,
          preserve: correctionRequests.length - correctionRequestsToDelete.length,
        },
        verificationrequests: {
          delete: verificationRequestsToDelete.length,
          preserve: verificationRequests.length - verificationRequestsToDelete.length,
        },
        verificationtokens: {
          delete: verificationTokensToDelete.length,
          preserve: preservedTokens.length,
          preservedActiveQrTokens: preservedActiveTokens,
        },
        verificationhistories: {
          delete: verificationHistoriesToDelete.length,
          preserve: verificationHistories.length - verificationHistoriesToDelete.length,
        },
        announcements: {
          delete: announcementsToDelete.length,
          preserve: announcements.length - announcementsToDelete.length,
        },
        authsessions: {
          delete: authSessionsToDelete.length,
          preserve: authSessions.length - authSessionsToDelete.length,
        },
        oauthtransactions: {
          delete: oauthTransactionsToDelete.length,
          preserve: oauthTransactions.length - oauthTransactionsToDelete.length,
        },
        otpchallenges: {
          delete: otpChallengesToDelete.length,
          preserve: otpChallenges.length - otpChallengesToDelete.length,
        },
        seatintakes: {
          delete: seatIntakesToDelete.length,
          preserve: seatIntakes.length - seatIntakesToDelete.length,
        },
        duplicateattempts: {
          delete: duplicateAttemptsToDelete.length,
          preserve: duplicateAttempts.length - duplicateAttemptsToDelete.length,
        },
        intelligencealerts: {
          delete: intelligenceAlertsToDelete.length,
          preserve: intelligenceAlerts.length - intelligenceAlertsToDelete.length,
        },
        intelligencereviews: {
          delete: intelligenceReviewsToDelete.length,
          preserve: intelligenceReviews.length - intelligenceReviewsToDelete.length,
        },
        intelligencescans: {
          delete: intelligenceScansToDelete.length,
          preserve: intelligenceScans.length - intelligenceScansToDelete.length,
          note: "Preserves real baseline scan (32 records) and removes demo/synthetic/stale-all(84)/student scans; refreshes baseline scans after cleanup.",
        },
        riskassessments: {
          delete: riskAssessmentsToDelete.length,
          preserve: riskAssessments.length - riskAssessmentsToDelete.length,
        },
        auditlogs: {
          delete: 0,
          preserve: auditLogs.length,
          partitionBreakdown: auditPartition,
        },
      },
    },
    crossReferenceUnlinks: {
      protectedStudentsUnlinkedFromDeletedInst: studentLinksToUnlink,
      protectedUsersUnlinkedFromDeletedInst: userLinksToUnlink,
      protectedRiskAssessmentsUnlinkedFromDeletedInst: riskAssessmentLinksToUnlink,
    },
  };

  return { backupCollections, manifest, studentLinksToUnlink, userLinksToUnlink, riskAssessmentLinksToUnlink };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!["test", "live"].includes(args.target)) {
    throw new Error(`Invalid --target=${args.target}. Expected test or live.`);
  }
  if (args.target === "live" && args.apply && !args.confirmLiveEduraksh) {
    throw new Error(
      "Refusing live database mutation without --confirm-live-eduraksh."
    );
  }

  const targetUri = resolveTargetUri(args.target);
  await connectDatabase(targetUri);
  const db = mongoose.connection.db;

  if (args.target === "live" && db.databaseName !== "eduraksh") {
    throw new Error(`Expected live DB eduraksh, connected to ${db.databaseName}`);
  }
  if (args.target === "test" && db.databaseName !== "eduraksh_test") {
    throw new Error(`Expected test DB eduraksh_test, connected to ${db.databaseName}`);
  }

  if (args.rollback) {
    if (!fs.existsSync(args.backupPath)) {
      throw new Error(`Backup file not found: ${args.backupPath}`);
    }
    const backup = EJSON.parse(fs.readFileSync(args.backupPath, "utf8"));
    if (backup.databaseName !== db.databaseName) {
      throw new Error(
        `Backup database mismatch: backup=${backup.databaseName}, active=${db.databaseName}`
      );
    }

    if (!args.apply) {
      const counts = Object.fromEntries(
        Object.entries(backup.collections || {}).map(([k, arr]) => [k, arr.length])
      );
      console.log(
        JSON.stringify({ action: "dry_run_rollback", databaseName: db.databaseName, counts }, null, 2)
      );
      await mongoose.disconnect();
      return;
    }

    const restored = {};
    for (const [colName, docs] of Object.entries(backup.collections || {})) {
      if (!Array.isArray(docs) || docs.length === 0) {
        restored[colName] = 0;
        continue;
      }
      let upserts = 0;
      for (const doc of docs) {
        await db.collection(colName).replaceOne({ _id: doc._id }, doc, { upsert: true });
        upserts += 1;
      }
      restored[colName] = upserts;
    }

    for (const s of backup.unlinks?.students || []) {
      await db.collection("students").updateOne({ id: s.id }, { $set: s.before });
    }
    for (const u of backup.unlinks?.users || []) {
      await db.collection("users").updateOne({ id: u.id }, { $set: u.before });
    }
    for (const ra of backup.unlinks?.riskassessments || []) {
      await db.collection("riskassessments").updateOne({ id: ra.id }, { $set: ra.before });
    }

    console.log(
      JSON.stringify(
        { action: "rollback_completed", databaseName: db.databaseName, restored },
        null,
        2
      )
    );
    await mongoose.disconnect();
    return;
  }

  const {
    backupCollections,
    manifest,
    studentLinksToUnlink,
    userLinksToUnlink,
    riskAssessmentLinksToUnlink,
  } = await buildCleanupPlan(db, { preserveAdminId: args.preserveAdminId });

  fs.mkdirSync(path.dirname(args.backupPath), { recursive: true });
  fs.mkdirSync(path.dirname(args.manifestPath), { recursive: true });

  const backupPayload = {
    databaseName: db.databaseName,
    capturedAt: new Date().toISOString(),
    unlinks: {
      students: studentLinksToUnlink,
      users: userLinksToUnlink,
      riskassessments: riskAssessmentLinksToUnlink,
    },
    collections: backupCollections,
  };

  let targetBackupPath = args.backupPath;
  if (args.apply && fs.existsSync(targetBackupPath)) {
    const ext = path.extname(targetBackupPath);
    const stem = ext ? targetBackupPath.slice(0, -ext.length) : targetBackupPath;
    targetBackupPath = `${stem}.apply-${Date.now()}${ext || ".json"}`;
  }

  fs.writeFileSync(targetBackupPath, EJSON.stringify(backupPayload, null, 2), "utf8");
  fs.writeFileSync(
    args.manifestPath,
    JSON.stringify({ ...manifest, applied: args.apply }, null, 2),
    "utf8"
  );

  if (!args.apply) {
    console.log(
      JSON.stringify(
        {
          action: "dry_run_cleanup_manifest",
          backupWritten: args.backupPath,
          manifestWritten: args.manifestPath,
          manifest: {
            ...manifest,
            proposedDeletions: {
              ...manifest.proposedDeletions,
              students: {
                ...manifest.proposedDeletions.students,
                ids: undefined,
              },
              institutions: {
                ...manifest.proposedDeletions.institutions,
                ids: undefined,
              },
            },
          },
        },
        null,
        2
      )
    );
    await mongoose.disconnect();
    return;
  }

  const deletionResults = {};
  for (const [colName, docs] of Object.entries(backupCollections)) {
    if (!docs.length) {
      deletionResults[colName] = 0;
      continue;
    }
    const objectIds = docs.map((d) => d._id);
    const res = await db.collection(colName).deleteMany({ _id: { $in: objectIds } });
    deletionResults[colName] = res.deletedCount || 0;
  }

  for (const s of studentLinksToUnlink) {
    await Student.updateOne({ id: s.id }, { $set: s.after });
  }
  for (const u of userLinksToUnlink) {
    await User.updateOne({ id: u.id }, { $set: u.after });
  }
  for (const ra of riskAssessmentLinksToUnlink) {
    await RiskAssessment.updateOne({ id: ra.id }, { $set: ra.after });
  }

  console.log(
    JSON.stringify(
      {
        action: "cleanup_applied",
        databaseName: db.databaseName,
        backupPath: args.backupPath,
        manifestPath: args.manifestPath,
        deletionResults,
        unlinked: {
          students: studentLinksToUnlink.length,
          users: userLinksToUnlink.length,
          riskassessments: riskAssessmentLinksToUnlink.length,
        },
      },
      null,
      2
    )
  );
  await mongoose.disconnect();
}

const isEntry =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntry) {
  main().catch(async (err) => {
    console.error(err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}
