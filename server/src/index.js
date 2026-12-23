import mongoose from "mongoose";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { env, isDemoEnabledNow } from "./config/env.js";
import { sanitizePublicError } from "./middleware/errorHandler.js";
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

let startupInitialized = false;
let reconnectInFlight = false;
let reconnectTimer = null;

async function runDatabaseBootstrap() {
  if (startupInitialized) return;
  const seeded = isDemoEnabledNow() ? await seedIfEmpty() : false;
  if (isDemoEnabledNow()) {
    await tagSeededDemoRecords();
  }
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
  startIntelligenceScheduler();
  startupInitialized = true;
}

function startReconnectMonitor() {
  if (reconnectTimer) return;
  reconnectTimer = setInterval(async () => {
    if (mongoose.connection.readyState === 1) {
      if (!startupInitialized && !reconnectInFlight) {
        reconnectInFlight = true;
        try {
          await runDatabaseBootstrap();
        } catch (err) {
          console.error("Deferred DB bootstrap retry failed:", sanitizePublicError(err).message);
        } finally {
          reconnectInFlight = false;
        }
      }
      return;
    }
    if (reconnectInFlight) return;
    reconnectInFlight = true;
    try {
      await connectDatabase(env.mongodbUri);
      await runDatabaseBootstrap();
      console.log("[Eduraksh Backend] MongoDB Atlas connection restored cleanly.");
    } catch {
      // Remain in safe degraded mode until network/IP allowlist access is restored
    } finally {
      reconnectInFlight = false;
    }
  }, 15_000);
  if (typeof reconnectTimer.unref === "function") reconnectTimer.unref();
}

async function startServer() {
  try {
    await connectDatabase(env.mongodbUri);
    await runDatabaseBootstrap();
  } catch (err) {
    const safe = sanitizePublicError(err);
    console.error(
      `[Eduraksh Backend] Initial MongoDB connection unavailable (${err?.code || err?.name || "error"}): ${safe.message} Retrying in background while keeping HTTP health/error endpoints active.`
    );
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`Eduraksh API listening on http://localhost:${env.port}`);
  });
  startReconnectMonitor();

  const shutdown = async () => {
    if (reconnectTimer) {
      clearInterval(reconnectTimer);
      reconnectTimer = null;
    }
    stopIntelligenceScheduler();
    server.close(async () => {
      await mongoose.disconnect().catch(() => {});
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startServer();
