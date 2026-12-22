import mongoose from "mongoose";
import { connectDatabase, connectTestDatabase } from "../config/db.js";
import { reconcileRiskTrendSnapshotIndexes } from "../migrations/reconcileRiskTrendSnapshotIndex.js";

function parseArgs(argv = []) {
  const args = new Set(argv);
  const targetArg = argv.find((a) => a.startsWith("--target="));
  const target = targetArg ? targetArg.split("=")[1].trim() : "test";
  return {
    target,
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
      "Safety abort: modifying live eduraksh indexes requires explicit --confirm-live-eduraksh approval flag."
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

  const report = await reconcileRiskTrendSnapshotIndexes(db, {
    apply: opts.apply,
    rollback: opts.rollback,
  });

  console.log(JSON.stringify(report, null, 2));
}

main()
  .catch((err) => {
    console.error("RECONCILE_RISK_TREND_INDEX_FAILED:", err.message || err);
    process.exit(1);
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
