/**
 * Scoped, idempotent APAAR index reconciler for Student (`students`) on isolated test/target DBs.
 * Reconciles `apaarId_1` partial unique index and `apaarHash_1` partial unique index cleanly.
 * Never call `dropDatabase`, `dropCollection`, `dropIndexes()`, or `syncIndexes()`.
 */

const COLLECTION_NAME = "students";
const APAAR_ID_INDEX = "apaarId_1";
const APAAR_HASH_INDEX = "apaarHash_1";
const PARTIAL_ID_EXPR = { apaarId: { $type: "string", $gt: "" } };
const PARTIAL_HASH_EXPR = { apaarHash: { $type: "string", $gt: "" } };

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
