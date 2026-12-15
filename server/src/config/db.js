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
