import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const SERVER_ROOT = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(SERVER_ROOT, ".env") });

const rawOrigins =
  process.env.CLIENT_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173";

const nodeEnv = (process.env.NODE_ENV || "development").trim().toLowerCase();

const parsedOrigins = rawOrigins
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

if (nodeEnv !== "production") {
  for (const origin of [...parsedOrigins]) {
    if (origin.includes("localhost")) {
      parsedOrigins.push(origin.replace("localhost", "127.0.0.1"));
    } else if (origin.includes("127.0.0.1")) {
      parsedOrigins.push(origin.replace("127.0.0.1", "localhost"));
    }
  }
}

export const env = {
  nodeEnv,
  port: Number(process.env.PORT || 5000),
  mongodbUri: (process.env.MONGODB_URI || "").trim(),
  jwtSecret:
    process.env.JWT_SECRET || "eduraksh-dev-secret-change-this-in-production",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "12h",
  enableDemoReset:
    process.env.ALLOW_DEMO_RESET !== "false" && nodeEnv !== "production",
  clientOrigins: [...new Set(parsedOrigins)],
  uploadDir: path.join(SERVER_ROOT, "uploads"),
  apaarGateway: {
    enabled: process.env.APAAR_GATEWAY_ENABLED === "true",
    baseUrl: (process.env.APAAR_GATEWAY_BASE_URL || "").trim().replace(/\/+$/, ""),
    clientId: (process.env.APAAR_CLIENT_ID || "").trim(),
    clientSecret: (process.env.APAAR_CLIENT_SECRET || "").trim(),
    timeoutMs: Math.max(2000, Number(process.env.APAAR_TIMEOUT_MS || 8000)),
  },
  aicteRegistry: {
    enabled: process.env.AICTE_API_ENABLED === "true",
    baseUrl: (process.env.AICTE_REGISTRY_BASE_URL || "").trim().replace(/\/+$/, ""),
    apiKey: (process.env.AICTE_API_KEY || "").trim(),
    timeoutMs: Math.max(2000, Number(process.env.AICTE_TIMEOUT_MS || 8000)),
  },
};
