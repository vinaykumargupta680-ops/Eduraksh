import mongoose from "mongoose";
import { connectDatabase } from "../config/db.js";
import { resetDatabase } from "../services/seedService.js";

async function runSeed() {
  try {
    await connectDatabase();
    await resetDatabase();
    console.log("Seeded MongoDB Atlas with fictional Eduraksh demo data.");
  } catch (err) {
    console.error("Failed to seed database:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

runSeed();
