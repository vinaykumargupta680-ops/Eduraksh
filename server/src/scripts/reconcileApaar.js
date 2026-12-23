import mongoose from "mongoose";
import { connectDatabase, connectTestDatabase } from "../config/db.js";
import {
  backfillStudentApaarHashes,
  inspectStudentApaarMigration,
  reconcileStudentApaarIndexes,
} from "../migrations/reconcileApaarIndexes.js";

function parseArgs(argv = []) {
  const args = new Set(argv);
  const targetArg = argv.find((a) => a.startsWith("--target="));
  const backupArg = argv.find((a) => a.startsWith("--backup="));
  return {
    target: targetArg ? targetArg.split("=")[1].trim() : "test",
    backupPath: backupArg ? backupArg.slice("--backup=".length).trim() : null,
    apply: args.has("--apply"),
    rollback: args.has("--rollback"),
    confirmLive: args.has("--confirm-live-eduraksh"),
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!["test", "live"].includes(opts.target)) {
    throw new Error('Invalid --target. Expected "test" or "live".');
  }
  if (opts.target === "live" && opts.apply && !opts.confirmLive) {
    throw new Error(
      "Safety abort: modifying live eduraksh records/indexes requires explicit --confirm-live-eduraksh."
    );
  }

  if (opts.target === "test") {
    await connectTestDatabase("eduraksh_test");
  } else {
    await connectDatabase();
  }

  const db = mongoose.connection.db;
  const expectedDb = opts.target === "test" ? "eduraksh_test" : "eduraksh";
  if (db.databaseName !== expectedDb) {
    throw new Error(
      `Database mismatch safety abort: connected to "${db.databaseName}", expected "${expectedDb}".`
    );
  }

  const before = await inspectStudentApaarMigration(db);
  let backfillResult;
  let indexResult;

  if (opts.rollback) {
    indexResult = await reconcileStudentApaarIndexes(db, {
      apply: opts.apply,
      rollback: true,
    });
    backfillResult = opts.backupPath
      ? await backfillStudentApaarHashes(db, {
          apply: opts.apply,
          rollback: true,
          backupPath: opts.backupPath,
        })
      : { action: "skipped_backfill_rollback_no_backup_path" };
  } else {
    backfillResult = await backfillStudentApaarHashes(db, {
      apply: opts.apply,
      backupPath: opts.backupPath,
    });
    indexResult = await reconcileStudentApaarIndexes(db, {
      apply: opts.apply,
    });
  }

  const after = await inspectStudentApaarMigration(db);

  console.log(
    JSON.stringify(
      {
        target: opts.target,
        databaseName: db.databaseName,
        applied: opts.apply,
        rollback: opts.rollback,
        before,
        backfillResult,
        indexResult,
        after,
      },
      null,
      2
    )
  );
}

main()
  .catch((err) => {
    console.error("RECONCILE_APAAR_FAILED:", err.message || err);
    process.exit(1);
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
