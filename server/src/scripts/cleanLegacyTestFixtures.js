import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import mongoose from "mongoose";
import { connectDatabase } from "../config/db.js";
import { env } from "../config/env.js";

const { EJSON } = mongoose.mongo.BSON;

const DEFAULT_BACKUP_PATH =
  "C:/Users/hp/.gemini/antigravity/brain/0729dc23-fe0e-4b31-a832-cf721a249a51/phase3_5_evidence/eduraksh_pre_legacy_cleanup_full_backup.json";
const DEFAULT_MANIFEST_PATH =
  "C:/Users/hp/.gemini/antigravity/brain/0729dc23-fe0e-4b31-a832-cf721a249a51/phase3_5_evidence/eduraksh_legacy_cleanup_manifest.json";

const LEGACY_TEST_INST_RULES = [
  {
    tag: "auth_e2e_phase1_2",
    test: (inst) =>
      String(inst.aisheCode || "").startsWith("DEMO-INST-") &&
      inst.city === "Demo City" &&
      /^dean\.navodaya\.\d+@eduraksh\.edu\.in$/i.test(inst.nodalOfficer?.email || ""),
  },
  {
    tag: "dashboard_full_e2e",
    test: (inst) =>
      String(inst.aisheCode || "").startsWith("DEMO-INST-") &&
      /^dean\.(alpha|beta)\.\d+@eduraksh\.edu\.in$/i.test(inst.nodalOfficer?.email || ""),
  },
  {
    tag: "turn13_qa_suite",
    test: (inst) =>
      String(inst.aisheCode || "").startsWith("DEMO-INST-") &&
      inst.city === "Demo City" &&
      /^(pending\.dean|dean\.qa|doc\.dean)\.\d+@eduraksh\.edu\.in$/i.test(
        inst.nodalOfficer?.email || ""
      ),
  },
  {
    tag: "record_edit_e2e",
    test: (inst) =>
      /^Dean Record[AB] Institute of Technology$/.test(inst.name || "") &&
      /^dean\.rec[ab]\.\d+@eduraksh\.edu\.in$/i.test(inst.nodalOfficer?.email || ""),
  },
  {
    tag: "real_data_e2e",
    test: (inst) =>
      /^Horizon Technical University \d{6}$/.test(inst.name || "") &&
      /^real\.dean\.\d+@example-univ\.edu$/i.test(inst.nodalOfficer?.email || ""),
  },
  {
    tag: "restart_persistence_test",
    test: (inst) =>
      /^Deccan Robotics Institute \d+$/.test(inst.name || "") &&
      /^persist\.col\.\d+@college-portal\.edu$/i.test(inst.nodalOfficer?.email || ""),
  },
  {
    tag: "verify_real_isolation_e2e",
    test: (inst) =>
      /^Deccan School of Sciences \d{6}$/.test(inst.name || "") &&
      /^dean\.credits\.\d+@example-tech\.edu$/i.test(inst.nodalOfficer?.email || ""),
  },
  {
    tag: "add_record_e2e",
    test: (inst) =>
      /^Cross Isolation Campus \d{6}$/.test(inst.name || "") &&
      /^addrec\.cross\.\d+@example\.edu$/i.test(inst.nodalOfficer?.email || ""),
  },
];

const LEGACY_TEST_STU_RULES = [
  {
    tag: "auth_e2e_phase1_tara",
    test: (s) =>
      s.name === "Tara Desai" &&
      /^tara\.desai\.\d+@eduraksh\.edu\.in$/i.test(s.email || ""),
  },
  {
    tag: "auth_e2e_phase2_nikhil",
    test: (s, deleteInstIds) =>
      s.name === "Nikhil Patwardhan" &&
      /^nikhil\.patwardhan\.[0-9a-f]+@eduraksh\.edu\.in$/i.test(s.email || "") &&
      deleteInstIds.has(s.instituteId),
  },
  {
    tag: "dashboard_full_e2e_ananya",
    test: (s) =>
      /^Ananya Roy(-Updated)?$/.test(s.name || "") &&
      /^ananya\.roy\.\d+@eduraksh\.edu\.in$/i.test(s.email || ""),
  },
  {
    tag: "dashboard_full_e2e_alpha_beta",
    test: (s, deleteInstIds) =>
      ["Vikram Alpha", "Priya Beta"].includes(s.name || "") &&
      /^(vikram\.alpha|priya\.beta)\.[0-9a-f]+@eduraksh\.edu\.in$/i.test(s.email || "") &&
      deleteInstIds.has(s.instituteId),
  },
  {
    tag: "turn13_qa_suite",
    test: (s, deleteInstIds) =>
      ["Riya Verma", "Doc QA Stu"].includes(s.name || "") &&
      /^(fresh\.stu|doc\.stu)\.\d+@eduraksh\.edu\.in$/i.test(s.email || "") &&
      deleteInstIds.has(s.instituteId),
  },
  {
    tag: "record_edit_e2e",
    test: (s, deleteInstIds) =>
      s.name === "Ishaan Chatterjee" &&
      /^stu\.edit\.\d+@eduraksh\.edu\.in$/i.test(s.email || "") &&
      deleteInstIds.has(s.instituteId),
  },
  {
    tag: "real_data_e2e",
    test: (s, deleteInstIds) =>
      s.name === "Kiran Kulkarni" &&
      /^real\.unlinked\.\d+@student\.edu$/i.test(s.email || "") &&
      deleteInstIds.has(s.instituteId),
  },
  {
    tag: "restart_persistence_test",
    test: (s) =>
      s.name === "Kabir Sengupta" &&
      /^persist\.stu\.\d+@student-portal\.edu$/i.test(s.email || ""),
  },
  {
    tag: "verify_real_isolation_e2e",
    test: (s) =>
      s.name === "Meera Subramanian" &&
      /^real\.isolation\.\d+@student\.edu$/i.test(s.email || ""),
  },
];

function parseArgs(argv) {
  const args = {
    target: "test",
    apply: false,
    rollback: false,
    confirmLiveEduraksh: false,
    backupPath: DEFAULT_BACKUP_PATH,
    manifestPath: DEFAULT_MANIFEST_PATH,
  };
  for (const raw of argv) {
    if (raw.startsWith("--target=")) args.target = raw.slice("--target=".length);
    else if (raw === "--apply") args.apply = true;
    else if (raw === "--rollback") args.rollback = true;
    else if (raw === "--confirm-live-eduraksh") args.confirmLiveEduraksh = true;
    else if (raw.startsWith("--backup=")) args.backupPath = raw.slice("--backup=".length);
    else if (raw.startsWith("--manifest=")) args.manifestPath = raw.slice("--manifest=".length);
  }
  return args;
}

function resolveTargetUri(target) {
  if (target === "live") return env.mongodbUri;
  const raw = String(env.mongodbUri || "").trim();
  const parsed = new URL(raw);
  parsed.pathname = "/eduraksh_test";
  return parsed.toString();
}

export async function buildLegacyCleanupPlan(db) {
  const [
    institutions,
    students,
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
    authSessions,
    oauthTransactions,
    otpChallenges,
    riskAssessments,
    intelligenceScans,
    riskTrendSnapshots,
    auditLogsCount,
  ] = await Promise.all([
    db.collection("institutions").find({}).toArray(),
    db.collection("students").find({}).toArray(),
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
    db.collection("authsessions").find({}).toArray(),
    db.collection("oauthtransactions").find({}).toArray(),
    db.collection("otpchallenges").find({}).toArray(),
    db.collection("riskassessments").find({}).toArray(),
    db.collection("intelligencescans").find({}).toArray(),
    db.collection("risktrendsnapshots").find({}).toArray(),
    db.collection("auditlogs").countDocuments({}),
  ]);

  const instToDelete = [];
  const instPreserved = [];
  const instBreakdownByScript = {};

  for (const inst of institutions) {
    const rule = LEGACY_TEST_INST_RULES.find((r) => r.test(inst));
    if (rule) {
      instToDelete.push(inst);
      instBreakdownByScript[rule.tag] = (instBreakdownByScript[rule.tag] || 0) + 1;
    } else {
      instPreserved.push(inst);
    }
  }
  const deleteInstIds = new Set(instToDelete.map((i) => i.id));
  const preservedInstIds = new Set(instPreserved.map((i) => i.id));

  const studentsToDelete = [];
  const studentsPreserved = [];
  const stuBreakdownByScript = {};

  for (const s of students) {
    const rule = LEGACY_TEST_STU_RULES.find((r) => r.test(s, deleteInstIds));
    if (rule) {
      if ((s.instituteId && preservedInstIds.has(s.instituteId)) || /@gmail\.com$/i.test(s.email || "")) {
        throw new Error(`Safety abort: matched student ${s.id} overlaps preserved institute/personal email`);
      }
      studentsToDelete.push(s);
      stuBreakdownByScript[rule.tag] = (stuBreakdownByScript[rule.tag] || 0) + 1;
    } else {
      studentsPreserved.push(s);
    }
  }
  const deleteStuIds = new Set(studentsToDelete.map((s) => s.id));
  const preservedStuIds = new Set(studentsPreserved.map((s) => s.id));

  // Verify no preserved student references any deleted institution
  for (const s of studentsPreserved) {
    if ((s.instituteId && deleteInstIds.has(s.instituteId)) || (s.pendingInstituteId && deleteInstIds.has(s.pendingInstituteId))) {
      throw new Error(`Safety abort: preserved student ${s.id} links to candidate deleted institution ${s.instituteId || s.pendingInstituteId}`);
    }
  }

  const usersToDelete = [];
  const usersPreserved = [];
  for (const u of users) {
    if (
      u.role === "admin" ||
      u.role === "aicte" ||
      Boolean(u.googleSub) ||
      (Array.isArray(u.authProviders) && u.authProviders.includes("google")) ||
      /@gmail\.com$/i.test(u.email || "")
    ) {
      usersPreserved.push(u);
      continue;
    }
    const ownedByDelStu = u.studentId && deleteStuIds.has(u.studentId);
    const ownedByDelInst = u.instituteId && deleteInstIds.has(u.instituteId);
    if (ownedByDelStu || ownedByDelInst) {
      if ((u.studentId && preservedStuIds.has(u.studentId)) || (u.instituteId && preservedInstIds.has(u.instituteId))) {
        throw new Error(`Safety abort: candidate user ${u.id} overlaps preserved entity`);
      }
      usersToDelete.push(u);
    } else {
      usersPreserved.push(u);
    }
  }

  const deleteUserIds = new Set(usersToDelete.map((u) => u.id));
  const preservedUserIds = new Set(usersPreserved.map((u) => u.id));
  const deleteEmails = new Set([
    ...studentsToDelete.map((s) => String(s.email || "").toLowerCase().trim()).filter(Boolean),
    ...usersToDelete.map((u) => String(u.email || "").toLowerCase().trim()).filter(Boolean),
  ]);

  // Dependent records belonging strictly to deleted entities
  const academicRecordsToDelete = academicRecords.filter((r) => deleteStuIds.has(r.studentId));
  const documentsToDelete = documents.filter((d) => deleteStuIds.has(d.studentId));
  const departmentsToDelete = departments.filter((d) => deleteInstIds.has(d.instituteId));
  const notificationsToDelete = notifications.filter((n) => deleteStuIds.has(n.studentId));
  const correctionRequestsToDelete = correctionRequests.filter(
    (c) => deleteStuIds.has(c.studentId) || deleteInstIds.has(c.instituteId)
  );
  const verificationRequestsToDelete = verificationRequests.filter((vr) =>
    deleteStuIds.has(vr.studentId)
  );
  const verificationTokensToDelete = verificationTokens.filter((vt) =>
    deleteStuIds.has(vt.studentId)
  );
  const verificationHistoriesToDelete = verificationHistories.filter((vh) =>
    deleteStuIds.has(vh.studentId)
  );
  const announcementsToDelete = announcements.filter((a) =>
    deleteInstIds.has(a.targetInstituteId)
  );
  const authSessionsToDelete = authSessions.filter((s) => deleteUserIds.has(s.userId));
  const oauthTransactionsToDelete = oauthTransactions.filter((t) => {
    if (t.userId && preservedUserIds.has(t.userId)) return false;
    const em = String(t.email || "").toLowerCase().trim();
    return (t.userId && deleteUserIds.has(t.userId)) || (em && deleteEmails.has(em));
  });
  const otpChallengesToDelete = otpChallenges.filter((o) => {
    if (o.userId && preservedUserIds.has(o.userId)) return false;
    const em = String(o.email || "").toLowerCase().trim();
    return (o.userId && deleteUserIds.has(o.userId)) || (em && deleteEmails.has(em));
  });
  const riskAssessmentsToDelete = riskAssessments.filter(
    (ra) =>
      (ra.entityType === "student" && deleteStuIds.has(ra.entityId)) ||
      (ra.entityType === "institution" && deleteInstIds.has(ra.entityId))
  );
  // Stale scans & snapshots from pre-cleanup 32-student/38-inst cohort will be deleted & regenerated post-cleanup
  const scansToDelete = intelligenceScans;
  const snapshotsToDelete = riskTrendSnapshots;

  const backupCollections = {
    institutions: instToDelete,
    students: studentsToDelete,
    users: usersToDelete,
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
    riskassessments: riskAssessmentsToDelete,
    intelligencescans: scansToDelete,
    risktrendsnapshots: snapshotsToDelete,
  };

  const manifest = {
    databaseName: db.databaseName,
    generatedAt: new Date().toISOString(),
    dryRun: true,
    proposedDeletions: {
      institutions: {
        delete: instToDelete.length,
        preserve: instPreserved.length,
        byScript: instBreakdownByScript,
        preservedSummary: instPreserved.map((i) => ({
          id: i.id,
          name: i.name,
          code: i.code,
          status: i.status,
        })),
      },
      students: {
        delete: studentsToDelete.length,
        preserve: studentsPreserved.length,
        byScript: stuBreakdownByScript,
        preservedSummary: studentsPreserved.map((s) => ({
          id: s.id,
          name: s.name,
          apaarStatus: s.apaarVerification?.status || "Not Submitted",
          consentGiven: Boolean(s.consentGiven),
        })),
      },
      users: {
        delete: usersToDelete.length,
        preserve: usersPreserved.length,
        preservedSummary: usersPreserved.map((u) => ({
          id: u.id,
          name: u.name,
          role: u.role,
          googleLinked: Boolean(u.googleSub),
          isDemo: Boolean(u.isDemo),
        })),
      },
      dependentCollections: {
        academicrecords: {
          delete: academicRecordsToDelete.length,
          preserve: academicRecords.length - academicRecordsToDelete.length,
        },
        documents: {
          delete: documentsToDelete.length,
          preserve: documents.length - documentsToDelete.length,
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
          preserve: verificationTokens.length - verificationTokensToDelete.length,
          preservedActiveQrTokens: verificationTokens.filter(
            (vt) => preservedStuIds.has(vt.studentId) && !vt.revoked
          ).length,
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
        riskassessments: {
          delete: riskAssessmentsToDelete.length,
          preserve: riskAssessments.length - riskAssessmentsToDelete.length,
        },
        intelligencescans: {
          delete: scansToDelete.length,
          preserve: 0,
          note: "Cleared pre-cleanup 32/38 scans and regenerated cleanly after deletion.",
        },
        risktrendsnapshots: {
          delete: snapshotsToDelete.length,
          preserve: 0,
          note: "Cleared pre-cleanup snapshots and regenerated cleanly after deletion.",
        },
        auditlogs: {
          delete: 0,
          preserve: auditLogsCount,
        },
      },
    },
  };

  return { backupCollections, manifest };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!["test", "live"].includes(args.target)) {
    throw new Error(`Invalid --target=${args.target}`);
  }
  if (args.target === "live" && args.apply && !args.confirmLiveEduraksh) {
    throw new Error("Refusing live deletion without --confirm-live-eduraksh.");
  }

  await connectDatabase(resolveTargetUri(args.target));
  const db = mongoose.connection.db;
  if (args.target === "live" && db.databaseName !== "eduraksh") {
    throw new Error(`Expected live DB eduraksh, connected to ${db.databaseName}`);
  }
  if (args.target === "test" && db.databaseName !== "eduraksh_test") {
    throw new Error(`Expected test DB eduraksh_test, connected to ${db.databaseName}`);
  }

  if (args.rollback) {
    if (!fs.existsSync(args.backupPath)) {
      throw new Error(`Backup not found: ${args.backupPath}`);
    }
    const backup = EJSON.parse(fs.readFileSync(args.backupPath, "utf8"));
    if (backup.databaseName !== db.databaseName) {
      throw new Error(`Backup DB mismatch: ${backup.databaseName} !== ${db.databaseName}`);
    }
    if (!args.apply) {
      const counts = Object.fromEntries(
        Object.entries(backup.collections || {}).map(([k, v]) => [k, v.length])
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
      for (const doc of docs) {
        await db.collection(colName).replaceOne({ _id: doc._id }, doc, { upsert: true });
      }
      restored[colName] = docs.length;
    }
    console.log(
      JSON.stringify({ action: "rollback_completed", databaseName: db.databaseName, restored }, null, 2)
    );
    await mongoose.disconnect();
    return;
  }

  const { backupCollections, manifest } = await buildLegacyCleanupPlan(db);

  fs.mkdirSync(path.dirname(args.backupPath), { recursive: true });
  fs.mkdirSync(path.dirname(args.manifestPath), { recursive: true });

  let targetBackupPath = args.backupPath;
  if (args.apply && fs.existsSync(targetBackupPath)) {
    const ext = path.extname(targetBackupPath);
    const stem = ext ? targetBackupPath.slice(0, -ext.length) : targetBackupPath;
    targetBackupPath = `${stem}.apply-${Date.now()}${ext || ".json"}`;
  }

  fs.writeFileSync(
    targetBackupPath,
    EJSON.stringify(
      {
        databaseName: db.databaseName,
        capturedAt: new Date().toISOString(),
        collections: backupCollections,
      },
      null,
      2
    ),
    "utf8"
  );
  fs.writeFileSync(
    args.manifestPath,
    JSON.stringify({ ...manifest, dryRun: !args.apply, applied: args.apply }, null, 2),
    "utf8"
  );

  if (!args.apply) {
    console.log(
      JSON.stringify(
        {
          action: "dry_run_legacy_cleanup_manifest",
          backupWritten: targetBackupPath,
          manifestWritten: args.manifestPath,
          manifest,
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
    const res = await db
      .collection(colName)
      .deleteMany({ _id: { $in: docs.map((d) => d._id) } });
    deletionResults[colName] = res.deletedCount || 0;
  }

  console.log(
    JSON.stringify(
      {
        action: "legacy_cleanup_applied",
        databaseName: db.databaseName,
        backupPath: targetBackupPath,
        manifestPath: args.manifestPath,
        deletionResults,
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
