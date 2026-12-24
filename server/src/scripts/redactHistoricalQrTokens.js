import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import mongoose from "mongoose";
import { connectDatabase, connectTestDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { AuditLog } from "../models/AuditLog.js";
import { Student } from "../models/Student.js";
import { VerificationHistory } from "../models/VerificationHistory.js";
import {
  maskVerificationToken,
  sanitizeHistoricalTokenText,
} from "../utils/apaar.js";

const { EJSON } = mongoose.mongo.BSON;

const DEFAULT_BACKUP_PATH =
  "C:/Users/hp/.gemini/antigravity/brain/0729dc23-fe0e-4b31-a832-cf721a249a51/phase3_5_evidence/eduraksh_qr_token_redaction_backup.json";

const RAW_TOKEN_RE =
  /(?:er-[A-Za-z0-9_-]{12,}|er-[a-z0-9]{4,12}-[a-f0-9]{6,16}|demo-valid-token|verify-priya-2026)/;

function parseArgs(argv) {
  const args = {
    target: "test",
    apply: false,
    rollback: false,
    confirmLiveEduraksh: false,
    backupPath: DEFAULT_BACKUP_PATH,
  };
  for (const raw of argv) {
    if (raw.startsWith("--target=")) args.target = raw.slice("--target=".length);
    else if (raw === "--apply") args.apply = true;
    else if (raw === "--rollback") args.rollback = true;
    else if (raw === "--confirm-live-eduraksh") args.confirmLiveEduraksh = true;
    else if (raw.startsWith("--backup=")) args.backupPath = raw.slice("--backup=".length);
  }
  return args;
}

export async function redactHistoricalQrTokens(
  db,
  {
    apply = false,
    rollback = false,
    backupPath = DEFAULT_BACKUP_PATH,
  } = {}
) {
  if (rollback) {
    if (!fs.existsSync(backupPath)) throw new Error(`Backup not found: ${backupPath}`);
    const backup = EJSON.parse(fs.readFileSync(backupPath, "utf8"));
    if (backup.databaseName !== db.databaseName) {
      throw new Error(`Backup DB mismatch: ${backup.databaseName} !== ${db.databaseName}`);
    }
    if (!apply) {
      return {
        action: "dry_run_rollback",
        databaseName: db.databaseName,
        auditLogs: (backup.auditlogs || []).length,
        verificationHistories: (backup.verificationhistories || []).length,
        students: (backup.students || []).length,
      };
    }
    for (const a of backup.auditlogs || []) {
      await db.collection("auditlogs").updateOne(
        { _id: a._id },
        { $set: { target: a.target, details: a.details } }
      );
    }
    for (const h of backup.verificationhistories || []) {
      await db.collection("verificationhistories").updateOne(
        { _id: h._id },
        { $set: { token: h.token } }
      );
    }
    for (const s of backup.students || []) {
      await db.collection("students").updateOne(
        { _id: s._id },
        { $set: { recentActivity: s.recentActivity } }
      );
    }
    return { action: "rollback_completed", databaseName: db.databaseName };
  }

  const [auditLogs, histories, students] = await Promise.all([
    AuditLog.find({}).lean(),
    VerificationHistory.find({}).lean(),
    Student.find({}).lean(),
  ]);

  const auditBackup = [];
  const auditUpdates = [];
  for (const row of auditLogs) {
    const nextTarget = sanitizeHistoricalTokenText(row.target);
    const nextDetails = sanitizeHistoricalTokenText(row.details);
    if (nextTarget !== row.target || nextDetails !== row.details) {
      auditBackup.push({ _id: row._id, target: row.target, details: row.details });
      auditUpdates.push({ _id: row._id, target: nextTarget, details: nextDetails });
    }
  }

  const historyBackup = [];
  const historyUpdates = [];
  for (const h of histories) {
    const rawToken = String(h.token || "");
    if (RAW_TOKEN_RE.test(rawToken)) {
      const nextToken = maskVerificationToken(rawToken);
      if (nextToken !== rawToken) {
        historyBackup.push({ _id: h._id, token: h.token });
        historyUpdates.push({ _id: h._id, token: nextToken });
      }
    }
  }

  const studentBackup = [];
  const studentUpdates = [];
  let activityItemsChanged = 0;
  for (const s of students) {
    const activities = Array.isArray(s.recentActivity) ? s.recentActivity : [];
    let touched = false;
    const nextActivities = activities.map((item) => {
      if (typeof item === "string") {
        const sanitized = sanitizeHistoricalTokenText(item);
        if (sanitized !== item) {
          touched = true;
          activityItemsChanged += 1;
        }
        return sanitized;
      }
      if (item && typeof item === "object") {
        const copy = { ...item };
        for (const k of ["action", "detail", "details", "message", "token", "title"]) {
          if (typeof copy[k] === "string") {
            const sanitized = sanitizeHistoricalTokenText(copy[k]);
            if (sanitized !== copy[k]) {
              copy[k] = sanitized;
              touched = true;
              activityItemsChanged += 1;
            }
          }
        }
        return copy;
      }
      return item;
    });
    if (touched) {
      studentBackup.push({ _id: s._id, recentActivity: activities });
      studentUpdates.push({ _id: s._id, recentActivity: nextActivities });
    }
  }

  if (!apply) {
    return {
      action: "dry_run_redact_historical_qr_tokens",
      databaseName: db.databaseName,
      candidates: {
        auditLogsCount: auditUpdates.length,
        verificationHistoriesCount: historyUpdates.length,
        studentRecordsCount: studentUpdates.length,
        studentRecentActivityItemsCount: activityItemsChanged,
      },
    };
  }

  fs.mkdirSync(path.dirname(backupPath), { recursive: true });
  let targetBackup = backupPath;
  if (fs.existsSync(targetBackup)) {
    const ext = path.extname(targetBackup);
    targetBackup = `${targetBackup.slice(0, -ext.length)}.apply-${Date.now()}${ext}`;
  }
  fs.writeFileSync(
    targetBackup,
    EJSON.stringify(
      {
        databaseName: db.databaseName,
        capturedAt: new Date().toISOString(),
        auditlogs: auditBackup,
        verificationhistories: historyBackup,
        students: studentBackup,
      },
      null,
      2
    ),
    "utf8"
  );

  for (const upd of auditUpdates) {
    await db
      .collection("auditlogs")
      .updateOne({ _id: upd._id }, { $set: { target: upd.target, details: upd.details } });
  }
  for (const upd of historyUpdates) {
    await db
      .collection("verificationhistories")
      .updateOne({ _id: upd._id }, { $set: { token: upd.token } });
  }
  for (const upd of studentUpdates) {
    await db
      .collection("students")
      .updateOne({ _id: upd._id }, { $set: { recentActivity: upd.recentActivity } });
  }

  return {
    action: "redacted_historical_qr_tokens",
    databaseName: db.databaseName,
    redacted: {
      auditLogsCount: auditUpdates.length,
      verificationHistoriesCount: historyUpdates.length,
      studentRecordsCount: studentUpdates.length,
      studentRecentActivityItemsCount: activityItemsChanged,
    },
    backupWritten: targetBackup,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.target === "live" && args.apply && !args.confirmLiveEduraksh) {
    throw new Error("Refusing live token redaction without --confirm-live-eduraksh.");
  }
  const conn =
    args.target === "live"
      ? await connectDatabase(env.mongodbUri)
      : await connectTestDatabase("eduraksh_test");
  const result = await redactHistoricalQrTokens(conn.db, args);
  console.log(JSON.stringify(result, null, 2));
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
