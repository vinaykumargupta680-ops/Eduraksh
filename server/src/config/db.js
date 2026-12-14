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

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  return mongoose.connection;
}
