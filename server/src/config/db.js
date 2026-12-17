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

export async function connectDatabase(uri = env.mongodbUri) {
  if (isPlaceholderMongoUri(uri)) {
    throw new Error(
      "MONGODB_URI is not configured yet. Open server/.env and paste your real MongoDB Atlas connection string."
    );
  }

  mongoose.set("strictQuery", true);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 4500,
      family: 4,
    });
  } catch (ipv4Err) {
    await mongoose.disconnect().catch(() => {});
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 8000,
        family: 6,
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
  const testUri = deriveTestMongoUri(env.mongodbUri, testDbName);
  return connectDatabase(testUri);
}
