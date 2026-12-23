/**
 * Scoped, idempotent APAAR index reconciler and HMAC backfill utility for Student (`students`).
 *
 * Safety rules:
 * - Never calls `dropDatabase`, `dropCollection`, broad `dropIndexes()`, or `syncIndexes()`.
 * - Backfill modifies ONLY top-level `apaarHash` and `apaarHashKeyId`.
 * - Never modifies `apaarId`, `verifiedSnapshot`, `VerificationToken`, or verification statuses.
 */

import fs from "node:fs";
import path from "node:path";
import { hashApaarWithVersion } from "../services/integrityService.js";

const COLLECTION_NAME = "students";
const APAAR_ID_INDEX = "apaarId_1";
const APAAR_HASH_INDEX = "apaarHash_1";
const PARTIAL_ID_EXPR = { apaarId: { $type: "string", $gt: "" } };
const PARTIAL_HASH_EXPR = { apaarHash: { $type: "string", $gt: "" } };

export async function inspectStudentApaarMigration(db) {
  if (!db) throw new Error("Connected MongoDB Db instance is required.");
  const col = db.collection(COLLECTION_NAME);
  const exists =
    (await db.listCollections({ name: COLLECTION_NAME }).toArray()).length > 0;
  if (!exists) {
    return {
      databaseName: db.databaseName,
      collectionExists: false,
      totalStudents: 0,
      nonEmptyApaarCount: 0,
      needsBackfillCount: 0,
      duplicateIdGroups: [],
      duplicateHashGroups: [],
      indexesCompliant: false,
    };
  }

  const [students, indexes, dupsId] = await Promise.all([
    col
      .find({})
      .project({
        id: 1,
        apaarId: 1,
        apaarHash: 1,
        apaarHashKeyId: 1,
        verifiedSnapshot: 1,
      })
      .toArray(),
    col.indexes(),
    col
      .aggregate([
        { $match: PARTIAL_ID_EXPR },
        { $group: { _id: "$apaarId", c: { $sum: 1 } } },
        { $match: { c: { $gt: 1 } } },
      ])
      .toArray(),
  ]);

  let nonEmptyApaarCount = 0;
  let needsBackfillCount = 0;
  const simHashes = new Map();
  for (const s of students) {
    const clean = String(s.apaarId || "").trim();
    if (!clean) continue;
    nonEmptyApaarCount += 1;
    const { apaarHash, apaarHashKeyId } = hashApaarWithVersion(clean);
    simHashes.set(apaarHash, (simHashes.get(apaarHash) || 0) + 1);
    if (s.apaarHash !== apaarHash || s.apaarHashKeyId !== apaarHashKeyId) {
      needsBackfillCount += 1;
    }
  }
  const duplicateHashCount = [...simHashes.values()].filter((c) => c > 1).length;

  const idIdx = indexes.find((i) => i.name === APAAR_ID_INDEX);
  const hashIdx = indexes.find((i) => i.name === APAAR_HASH_INDEX);

  const idOk =
    Boolean(idIdx?.unique) &&
    JSON.stringify(idIdx?.partialFilterExpression || {}) ===
      JSON.stringify(PARTIAL_ID_EXPR);
  const hashOk =
    Boolean(hashIdx?.unique) &&
    JSON.stringify(hashIdx?.partialFilterExpression || {}) ===
      JSON.stringify(PARTIAL_HASH_EXPR);

  return {
    databaseName: db.databaseName,
    collectionExists: true,
    totalStudents: students.length,
    nonEmptyApaarCount,
    needsBackfillCount,
    duplicateIdGroupCount: dupsId.length,
    duplicateHashGroupCount: duplicateHashCount,
    idIndexCurrent: idIdx
      ? {
          name: idIdx.name,
          unique: Boolean(idIdx.unique),
          partialFilterExpression: idIdx.partialFilterExpression || null,
        }
      : null,
    hashIndexCurrent: hashIdx
      ? {
          name: hashIdx.name,
          unique: Boolean(hashIdx.unique),
          partialFilterExpression: hashIdx.partialFilterExpression || null,
        }
      : null,
    indexesCompliant: idOk && hashOk,
  };
}

export async function backfillStudentApaarHashes(
  db,
  { apply = false, rollback = false, backupPath = null } = {}
) {
  if (!db) throw new Error("Connected MongoDB Db instance is required.");
  const col = db.collection(COLLECTION_NAME);

  if (rollback) {
    if (!backupPath || !fs.existsSync(backupPath)) {
      throw new Error("Rollback requires an existing backupPath JSON file.");
    }
    const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
    if (backup.databaseName !== db.databaseName) {
      throw new Error(
        `Backup database mismatch: expected ${backup.databaseName}, got ${db.databaseName}`
      );
    }
    if (!apply) {
      return {
        action: "dry_run_rollback_backfill",
        databaseName: db.databaseName,
        applied: false,
        recordsToRestore: (backup.records || []).length,
      };
    }
    const ops = (backup.records || []).map((rec) => ({
      updateOne: {
        filter: { id: rec.id },
        update: {
          $set: {
            apaarHash: rec.previousApaarHash ?? "",
            apaarHashKeyId: rec.previousApaarHashKeyId ?? "",
          },
        },
      },
    }));
    if (ops.length > 0) {
      await col.bulkWrite(ops, { ordered: false });
    }
    return {
      action: "rolled_back_apaar_hash_backfill",
      databaseName: db.databaseName,
      applied: true,
      restoredCount: ops.length,
    };
  }

  const inspection = await inspectStudentApaarMigration(db);
  if (inspection.duplicateIdGroupCount > 0 || inspection.duplicateHashGroupCount > 0) {
    throw new Error(
      `ABORT: Duplicate active APAAR values detected in ${db.databaseName}.${COLLECTION_NAME}`
    );
  }

  const students = await col
    .find({})
    .project({ _id: 0, id: 1, apaarId: 1, apaarHash: 1, apaarHashKeyId: 1 })
    .toArray();

  const updates = [];
  const backupRecords = [];
  for (const s of students) {
    const clean = String(s.apaarId || "").trim();
    if (!clean) continue;
    const { apaarHash, apaarHashKeyId } = hashApaarWithVersion(clean);
    if (s.apaarHash !== apaarHash || s.apaarHashKeyId !== apaarHashKeyId) {
      backupRecords.push({
        id: s.id,
        previousApaarHash: s.apaarHash ?? "",
        previousApaarHashKeyId: s.apaarHashKeyId ?? "",
      });
      updates.push({
        updateOne: {
          filter: { id: s.id },
          update: {
            $set: {
              apaarHash,
              apaarHashKeyId,
            },
          },
        },
      });
    }
  }

  if (!apply) {
    return {
      action: "dry_run_backfill_apaar_hash",
      databaseName: db.databaseName,
      applied: false,
      affectedRecords: updates.length,
      totalStudents: students.length,
    };
  }

  if (backupPath) {
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.writeFileSync(
      backupPath,
      JSON.stringify(
        {
          databaseName: db.databaseName,
          capturedAt: new Date().toISOString(),
          affectedCount: backupRecords.length,
          records: backupRecords,
        },
        null,
        2
      ),
      "utf8"
    );
  }

  if (updates.length > 0) {
    await col.bulkWrite(updates, { ordered: false });
  }

  return {
    action: "backfilled_apaar_hash",
    databaseName: db.databaseName,
    applied: true,
    updatedCount: updates.length,
    backupWritten: Boolean(backupPath),
  };
}

export async function reconcileStudentApaarIndexes(
  db,
  { apply = false, rollback = false } = {}
) {
  if (!db) throw new Error("Connected MongoDB Db instance is required.");
  const col = db.collection(COLLECTION_NAME);
  const exists =
    (await db.listCollections({ name: COLLECTION_NAME }).toArray()).length > 0;
  if (!exists) {
    return { action: "missing_collection", applied: false, compliant: false };
  }

  const indexes = await col.indexes();
  const idIdx = indexes.find((i) => i.name === APAAR_ID_INDEX);
  const hashIdx = indexes.find((i) => i.name === APAAR_HASH_INDEX);

  if (rollback) {
    if (!apply) {
      return {
        action: "dry_run_rollback",
        databaseName: db.databaseName,
        applied: false,
      };
    }
    if (hashIdx) await col.dropIndex(APAAR_HASH_INDEX);
    if (idIdx && idIdx.unique) {
      await col.dropIndex(APAAR_ID_INDEX);
      await col.createIndex(
        { apaarId: 1 },
        { name: APAAR_ID_INDEX, unique: false, background: true }
      );
    }
    return {
      action: "rolled_back_student_apaar_indexes",
      databaseName: db.databaseName,
      applied: true,
    };
  }

  const dupsId = await col
    .aggregate([
      { $match: PARTIAL_ID_EXPR },
      { $group: { _id: "$apaarId", c: { $sum: 1 } } },
      { $match: { c: { $gt: 1 } } },
    ])
    .toArray();
  if (dupsId.length > 0) {
    throw new Error(
      `ABORT: Duplicate active apaarId keys detected in ${db.databaseName}.${COLLECTION_NAME}`
    );
  }

  const dupsHash = await col
    .aggregate([
      { $match: PARTIAL_HASH_EXPR },
      { $group: { _id: "$apaarHash", c: { $sum: 1 } } },
      { $match: { c: { $gt: 1 } } },
    ])
    .toArray();
  if (dupsHash.length > 0) {
    throw new Error(
      `ABORT: Duplicate active apaarHash keys detected in ${db.databaseName}.${COLLECTION_NAME}`
    );
  }

  const idOk =
    Boolean(idIdx?.unique) &&
    JSON.stringify(idIdx?.partialFilterExpression || {}) ===
      JSON.stringify(PARTIAL_ID_EXPR);
  const hashOk =
    Boolean(hashIdx?.unique) &&
    JSON.stringify(hashIdx?.partialFilterExpression || {}) ===
      JSON.stringify(PARTIAL_HASH_EXPR);

  if (idOk && hashOk) {
    return {
      action: "already_compliant",
      databaseName: db.databaseName,
      applied: false,
      compliant: true,
    };
  }

  if (!apply) {
    return {
      action: "dry_run_reconcile_apaar",
      databaseName: db.databaseName,
      applied: false,
      idNeedsUpdate: !idOk,
      hashNeedsCreate: !hashOk,
    };
  }

  if (!idOk) {
    if (idIdx) await col.dropIndex(APAAR_ID_INDEX);
    await col.createIndex(
      { apaarId: 1 },
      {
        name: APAAR_ID_INDEX,
        unique: true,
        partialFilterExpression: PARTIAL_ID_EXPR,
        background: true,
      }
    );
  }

  if (!hashOk) {
    if (hashIdx) await col.dropIndex(APAAR_HASH_INDEX);
    await col.createIndex(
      { apaarHash: 1 },
      {
        name: APAAR_HASH_INDEX,
        unique: true,
        partialFilterExpression: PARTIAL_HASH_EXPR,
        background: true,
      }
    );
  }

  return {
    action: "reconciled_student_apaar_indexes",
    databaseName: db.databaseName,
    applied: true,
    compliant: true,
  };
}
