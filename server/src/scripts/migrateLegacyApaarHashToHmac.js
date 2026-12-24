import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import mongoose from "mongoose";
import { connectDatabase, connectTestDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { Student } from "../models/Student.js";
import { computeKeyedApaarHmac, normalizeFieldValue } from "../services/integrityService.js";

const { EJSON } = mongoose.mongo.BSON;

const DEFAULT_BACKUP_PATH =
  "C:/Users/hp/.gemini/antigravity/brain/0729dc23-fe0e-4b31-a832-cf721a249a51/phase3_5_evidence/eduraksh_apaar_v1_to_v2_backup.json";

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

export async function migrateStudentApaarHashesToHmac(
  db,
  {
    hmacSecret = env.apaarHmacSecret,
    keyId = env.apaarHashKeyId || "v2",
    apply = false,
    rollback = false,
    backupPath = DEFAULT_BACKUP_PATH,
  } = {}
) {
  if (rollback) {
    if (!fs.existsSync(backupPath)) {
      throw new Error(`Backup not found: ${backupPath}`);
    }
    const backup = EJSON.parse(fs.readFileSync(backupPath, "utf8"));
    if (backup.databaseName !== db.databaseName) {
      throw new Error(`Backup DB mismatch: ${backup.databaseName} !== ${db.databaseName}`);
    }
    if (!apply) {
      return {
        action: "dry_run_rollback",
        databaseName: db.databaseName,
        recordsToRestore: (backup.records || []).length,
      };
    }
    let restored = 0;
    for (const rec of backup.records || []) {
      await db.collection("students").updateOne(
        { id: rec.id },
        {
          $set: {
            apaarHash: rec.apaarHash,
            apaarHashKeyId: rec.apaarHashKeyId,
            ...(rec.hasSnapshot ? { "verifiedSnapshot.apaarHash": rec.snapshotApaarHash } : {}),
          },
        }
      );
      restored += 1;
    }
    return { action: "rollback_completed", databaseName: db.databaseName, restored };
  }

  const students = await Student.find({}).lean();
  const candidates = [];
  for (const s of students) {
    const cleanApaar = normalizeFieldValue(s.apaarId);
    if (!cleanApaar) continue;
    const needsUpgrade =
      !String(s.apaarHash || "").startsWith("hmac-v2:") ||
      (s.verifiedSnapshot &&
        !String(s.verifiedSnapshot.apaarHash || "").startsWith("hmac-v2:"));
    if (!needsUpgrade) continue;

    candidates.push({
      id: s.id,
      apaarId: cleanApaar,
      apaarHash: s.apaarHash || "",
      apaarHashKeyId: s.apaarHashKeyId || "",
      hasSnapshot: Boolean(s.verifiedSnapshot),
      snapshotApaarHash: s.verifiedSnapshot?.apaarHash || "",
    });
  }

  if (!apply) {
    return {
      action: "dry_run_migrate_apaar_v1_to_hmac_v2",
      databaseName: db.databaseName,
      totalStudents: students.length,
      candidateUpgradeCount: candidates.length,
      candidateIds: candidates.map((c) => c.id),
      hmacSecretConfigured: Boolean(String(hmacSecret || "").trim().length >= 32),
    };
  }

  if (!String(hmacSecret || "").trim() || String(hmacSecret || "").trim().length < 32) {
    throw new Error("Refusing --apply: APAAR_HMAC_SECRET must be explicitly set (>= 32 chars).");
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
        records: candidates.map(({ apaarId, ...rest }) => rest),
      },
      null,
      2
    ),
    "utf8"
  );

  let updated = 0;
  for (const c of candidates) {
    const nextHash = computeKeyedApaarHmac(c.apaarId, hmacSecret);
    await db.collection("students").updateOne(
      { id: c.id },
      {
        $set: {
          apaarHash: nextHash,
          apaarHashKeyId: keyId,
          ...(c.hasSnapshot ? { "verifiedSnapshot.apaarHash": nextHash } : {}),
        },
      }
    );
    updated += 1;
  }

  return {
    action: "migrated_apaar_v1_to_hmac_v2",
    databaseName: db.databaseName,
    updatedCount: updated,
    backupWritten: targetBackup,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.target === "live" && args.apply && !args.confirmLiveEduraksh) {
    throw new Error("Refusing live migration without --confirm-live-eduraksh.");
  }
  const conn =
    args.target === "live"
      ? await connectDatabase(env.mongodbUri)
      : await connectTestDatabase("eduraksh_test");
  const result = await migrateStudentApaarHashesToHmac(conn.db, args);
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
