import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const SERVER_ROOT = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(SERVER_ROOT, ".env") });

const rawOrigins =
  process.env.CLIENT_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173";

export const env = {
  port: Number(process.env.PORT || 5000),
  mongodbUri: (process.env.MONGODB_URI || "").trim(),
  jwtSecret:
    process.env.JWT_SECRET || "eduraksh-dev-secret-change-this-in-production",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "12h",
  clientOrigins: rawOrigins
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  uploadDir: path.join(SERVER_ROOT, "uploads"),
};
