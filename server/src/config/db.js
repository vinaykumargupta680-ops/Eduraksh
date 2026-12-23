import mongoose from "mongoose";
import { env } from "./env.js";

export function isPlaceholderMongoUri(uri) {
  return (
    !uri ||
    uri.includes("<username>") ||
    uri.includes("<password>") ||
    uri.includes("<db_password>") ||
    uri.includes("<cluster-url>")
  );
}

export async function connectDatabase(uri = env.mongodbUri, { autoIndex = false } = {}) {
  if (isPlaceholderMongoUri(uri)) {
    throw new Error(
      "MONGODB_URI is not configured yet. Open server/.env and paste your real MongoDB Atlas connection string."
    );
  }

  mongoose.set("strictQuery", true);
  mongoose.set("autoIndex", Boolean(autoIndex));

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 4500,
      family: 4,
      autoIndex: Boolean(autoIndex),
    });
  } catch (ipv4Err) {
    await mongoose.disconnect().catch(() => {});
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 8000,
        family: 6,
        autoIndex: Boolean(autoIndex),
      });
    } catch {
      throw ipv4Err;
    }
  }

  return mongoose.connection;
}

/**
 * Derives an isolated test database URI (e.g. eduraksh_test) on the same MongoDB cluster
 * so automated test suites never write or reset production/live workspace collections.
 */
export function deriveTestMongoUri(baseUri = env.mongodbUri, testDbName = "eduraksh_test") {
  const override = String(process.env.TEST_MONGODB_URI || "").trim();
  if (override) return override;
  const raw = String(baseUri || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    const currentDb = parsed.pathname.replace(/^\/+/, "");
    if (currentDb === testDbName) return raw;
    parsed.pathname = `/${testDbName}`;
    return parsed.toString();
  } catch {
    return raw.replace(/\/([^/?]+)(\?|$)/, `/${testDbName}$2`);
  }
}

export async function connectTestDatabase(testDbName = "eduraksh_test") {
  const cleanTarget = String(testDbName || "").trim();
  if (!cleanTarget || cleanTarget.toLowerCase() === "eduraksh") {
    throw new Error(
      `Safety abort: connectTestDatabase refused forbidden target "${cleanTarget}".`
    );
  }
  const testUri = deriveTestMongoUri(env.mongodbUri, cleanTarget);
  const conn = await connectDatabase(testUri);
  const actualDb = String(conn?.db?.databaseName || "").trim();
  if (!actualDb || actualDb.toLowerCase() === "eduraksh" || actualDb !== cleanTarget) {
    await mongoose.disconnect().catch(() => {});
    throw new Error(
      `Safety abort: connectTestDatabase expected "${cleanTarget}", connected to "${actualDb}".`
    );
  }
  return conn;
}
