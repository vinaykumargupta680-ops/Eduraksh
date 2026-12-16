import mongoose from "mongoose";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import {
  startIntelligenceScheduler,
  stopIntelligenceScheduler,
} from "./services/intelligenceEngine.js";
import {
  auditAndMigrateIdentityIntegrity,
  repairLeakedDemoDefaults,
  seedIfEmpty,
  tagSeededDemoRecords,
} from "./services/seedService.js";

async function startServer() {
  try {
    await connectDatabase(env.mongodbUri);
    const seeded = await seedIfEmpty();
    await tagSeededDemoRecords();
    await repairLeakedDemoDefaults();
    const migration = await auditAndMigrateIdentityIntegrity();
    if (
      migration.reverificationRequired > 0 ||
      migration.snapshotsBackfilled > 0 ||
      migration.tokensRevoked > 0
    ) {
      console.log("Security integrity migration summary:", migration);
    }
    if (seeded) {
      console.log("Database was empty — inserted fictional Eduraksh demo data.");
    }

    const app = createApp();
    startIntelligenceScheduler();
    const server = app.listen(env.port, () => {
      console.log(`Eduraksh API listening on http://localhost:${env.port}`);
    });

    const shutdown = async () => {
      stopIntelligenceScheduler();
      server.close(async () => {
        await mongoose.disconnect().catch(() => {});
        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (err) {
    console.error("Failed to start Eduraksh backend:", err.message);
    process.exit(1);
  }
}

startServer();
