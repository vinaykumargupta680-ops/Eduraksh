import mongoose from "mongoose";
import { connectDatabase, connectTestDatabase } from "../config/db.js";
import { resetDatabase } from "../services/seedService.js";

async function runSeed() {
  const useTestDb = process.argv.includes("--target=test");
  try {
    const conn = useTestDb
      ? await connectTestDatabase("eduraksh_test")
      : await connectDatabase();
    const dbName = String(conn?.db?.databaseName || "").trim().toLowerCase();
    if (
      dbName === "eduraksh" &&
      (process.env.ALLOW_MAIN_AUTO_SEED !== "true" ||
        process.env.ALLOW_LIVE_DEMO_RESET !== "true")
    ) {
      throw new Error(
        "Safety abort: Demo seeding against main eduraksh database is disabled. Pass --target=test for isolated eduraksh_test."
      );
    }
    await resetDatabase();
    console.log(`Seeded ${dbName} with fictional Eduraksh demo data.`);
  } catch (err) {
    console.error("Failed to seed database:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

runSeed();
