/**
 * Narrowly scoped, idempotent index reconciliation for RiskTrendSnapshot (`risktrendsnapshots`).
 *
 * Safety rules:
 * - Never calls dropDatabase, dropCollection, broad dropIndexes(), or unrestricted syncIndexes().
 * - Inspects connected db.databaseName, MongoDB version, document count, and duplicate/null scanId keys.
 * - Replaces ONLY the single-field non-unique `scanId` index by exact name with `scanId_1` (`unique: true`),
 *   restoring prior non-unique index automatically on creation failure.
 */

const COLLECTION_NAME = "risktrendsnapshots";
const TARGET_INDEX_NAME = "scanId_1";

export async function inspectRiskTrendSnapshotIndexes(db) {
  if (!db) throw new Error("Connected MongoDB Db instance is required.");
  const databaseName = db.databaseName;
  let serverVersion = "unknown";
  try {
    const buildInfo = await db.admin().command({ buildInfo: 1 });
    serverVersion = buildInfo?.version || "unknown";
  } catch {
    serverVersion = "atlas-managed-restricted";
  }

  const colExists = (await db.listCollections({ name: COLLECTION_NAME }).toArray()).length > 0;
  if (!colExists) {
    return {
      databaseName,
      serverVersion,
      collectionExists: false,
      documentCount: 0,
      duplicateOrNullScanIds: [],
      scanIdIndexes: [],
      unrelatedIndexes: [],
      needsReconciliation: false,
      compliant: true,
    };
  }

  const col = db.collection(COLLECTION_NAME);
  const [documentCount, indexes, duplicateOrNullScanIds] = await Promise.all([
    col.countDocuments({}),
    col.indexes(),
    col
      .aggregate([
        {
          $group: {
            _id: "$scanId",
            count: { $sum: 1 },
          },
        },
        {
          $match: {
            $or: [{ _id: null }, { _id: "" }, { count: { $gt: 1 } }],
          },
        },
      ])
      .toArray(),
  ]);

  const scanIdIndexes = indexes.filter(
    (idx) =>
      idx.key &&
      Object.keys(idx.key).length === 1 &&
      idx.key.scanId === 1
  );
  const unrelatedIndexes = indexes.filter((idx) => !scanIdIndexes.includes(idx));
  const compliant =
    scanIdIndexes.length === 1 &&
    scanIdIndexes[0].name === TARGET_INDEX_NAME &&
    scanIdIndexes[0].unique === true;

  return {
    databaseName,
    serverVersion,
    collectionExists: true,
    documentCount,
    duplicateOrNullScanIds,
    scanIdIndexes: scanIdIndexes.map((i) => ({
      name: i.name,
      key: i.key,
      unique: Boolean(i.unique),
    })),
    unrelatedIndexes: unrelatedIndexes.map((i) => ({
      name: i.name,
      key: i.key,
      unique: Boolean(i.unique),
      expireAfterSeconds: i.expireAfterSeconds ?? null,
    })),
    needsReconciliation: !compliant,
    compliant,
  };
}

export async function reconcileRiskTrendSnapshotIndexes(
  db,
  { apply = false, rollback = false, _testForceCreateFailure = false } = {}
) {
  const before = await inspectRiskTrendSnapshotIndexes(db);
  if (!before.collectionExists) {
    if (!apply || rollback) {
      return {
        action: rollback ? "noop_missing_collection" : "dry_run_missing_collection",
        databaseName: before.databaseName,
        applied: false,
        before,
        after: before,
      };
    }
    await db.createCollection(COLLECTION_NAME);
  }

  const col = db.collection(COLLECTION_NAME);

  if (rollback) {
    const uniqueScanIndexes = before.scanIdIndexes.filter((i) => i.unique);
    if (!apply) {
      return {
        action: uniqueScanIndexes.length > 0 ? "dry_run_rollback" : "dry_run_already_non_unique",
        databaseName: before.databaseName,
        applied: false,
        proposedDrops: uniqueScanIndexes.map((i) => i.name),
        proposedCreates: uniqueScanIndexes.length > 0 ? [{ key: { scanId: 1 }, name: TARGET_INDEX_NAME, unique: false }] : [],
        before,
      };
    }
    for (const idx of uniqueScanIndexes) {
      await col.dropIndex(idx.name);
    }
    if (uniqueScanIndexes.length > 0 || before.scanIdIndexes.length === 0) {
      await col.createIndex(
        { scanId: 1 },
        { name: TARGET_INDEX_NAME, unique: false, background: true }
      );
    }
    const after = await inspectRiskTrendSnapshotIndexes(db);
    return {
      action: "rolled_back_to_non_unique",
      databaseName: before.databaseName,
      applied: true,
      before,
      after,
    };
  }

  if (before.duplicateOrNullScanIds.length > 0) {
    throw new Error(
      `ABORT: Duplicate or null scanId values detected in ${before.databaseName}.${COLLECTION_NAME}: ${JSON.stringify(
        before.duplicateOrNullScanIds
      )}`
    );
  }

  if (before.compliant && !apply) {
    return {
      action: "already_compliant",
      databaseName: before.databaseName,
      applied: false,
      before,
      after: before,
    };
  }

  if (before.compliant && apply) {
    return {
      action: "already_compliant_noop",
      databaseName: before.databaseName,
      applied: false,
      before,
      after: before,
    };
  }

  const staleNonUniqueOrMismatched = before.scanIdIndexes.filter(
    (i) => !(i.name === TARGET_INDEX_NAME && i.unique === true)
  );

  if (!apply) {
    return {
      action: "dry_run_reconcile",
      databaseName: before.databaseName,
      applied: false,
      proposedDrops: staleNonUniqueOrMismatched.map((i) => i.name),
      proposedCreates: [
        { key: { scanId: 1 }, name: TARGET_INDEX_NAME, unique: true },
      ],
      before,
    };
  }

  for (const idx of staleNonUniqueOrMismatched) {
    await col.dropIndex(idx.name);
  }

  try {
    if (
      _testForceCreateFailure &&
      ["development", "test"].includes((process.env.NODE_ENV || "development").trim().toLowerCase())
    ) {
      throw new Error("Simulated createIndex failure for rollback recovery verification");
    }
    await col.createIndex(
      { scanId: 1 },
      { name: TARGET_INDEX_NAME, unique: true, background: true }
    );
  } catch (createErr) {
    // Attempt automatic recovery back to prior non-unique index on create failure
    try {
      const priorName = staleNonUniqueOrMismatched[0]?.name || TARGET_INDEX_NAME;
      await col.createIndex(
        { scanId: 1 },
        { name: priorName, unique: false, background: true }
      );
    } catch {
      // ignore secondary restore error
    }
    throw createErr;
  }

  const after = await inspectRiskTrendSnapshotIndexes(db);
  return {
    action: "reconciled_unique_scanId",
    databaseName: before.databaseName,
    applied: true,
    before,
    after,
  };
}
