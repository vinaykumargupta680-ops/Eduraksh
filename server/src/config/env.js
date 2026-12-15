import crypto from "node:crypto";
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

const port = Number(process.env.PORT || 5000);
const jwtSecret =
  process.env.JWT_SECRET || "eduraksh-dev-secret-change-this-in-production";

const otpHmacSecret = (
  process.env.OTP_HMAC_SECRET ||
  crypto.createHash("sha256").update(`eduraksh-otp:${jwtSecret}`).digest("hex")
).trim();

const googleClientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
const googleClientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
const googleRedirectUri = (
  process.env.GOOGLE_REDIRECT_URI ||
  `http://localhost:${port}/auth/google/callback`
).trim();

const smtpHost = (process.env.SMTP_HOST || "").trim();
const smtpPort = Number(process.env.SMTP_PORT || 587);
const smtpSecure =
  process.env.SMTP_SECURE !== undefined
    ? process.env.SMTP_SECURE === "true"
    : smtpPort === 465;
const smtpUser = (process.env.SMTP_USER || "").trim();
const smtpPass = (process.env.SMTP_PASS || "").trim();
const smtpFrom = (
  process.env.SMTP_FROM ||
  smtpUser ||
  "Eduraksh Security <no-reply@eduraksh.edu.in>"
).trim();

const smsProvider = (process.env.SMS_PROVIDER || "").trim().toLowerCase();
const smsEnabled = process.env.SMS_ENABLED === "true";

export const env = {
  nodeEnv,
  port,
  mongodbUri: (process.env.MONGODB_URI || "").trim(),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "12h",
  otpHmacSecret,
  sessionTtlMs: Math.max(
    15 * 60 * 1000,
    Number(process.env.SESSION_TTL_MS || 12 * 60 * 60 * 1000)
  ),
  sessionRotateIntervalMs: Math.max(
    60 * 1000,
    Number(process.env.SESSION_ROTATE_INTERVAL_MS || 15 * 60 * 1000)
  ),
  cookieSameSite: (process.env.COOKIE_SAMESITE || "lax").trim().toLowerCase(),
  cookieDomain: (process.env.COOKIE_DOMAIN || "").trim() || undefined,
  enableDemoReset:
    process.env.ALLOW_DEMO_RESET !== "false" && nodeEnv !== "production",
  clientOrigins: [...new Set(parsedOrigins)],
  primaryClientOrigin: parsedOrigins[0] || "http://localhost:5173",
  uploadDir: path.join(SERVER_ROOT, "uploads"),
  google: {
    clientId: googleClientId,
    clientSecret: googleClientSecret,
    redirectUri: googleRedirectUri,
    enabled: Boolean(googleClientId && googleClientSecret),
    idTokenEnabled: Boolean(googleClientId),
  },
  smtp: {
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    user: smtpUser,
    pass: smtpPass,
    from: smtpFrom,
    allowUnauth: process.env.SMTP_ALLOW_UNAUTH === "true",
    enabled: Boolean(
      smtpHost &&
        ((smtpUser && smtpPass) || process.env.SMTP_ALLOW_UNAUTH === "true")
    ),
  },
  sms: {
    enabled: smsEnabled,
    provider: smsProvider,
    twilioAccountSid: (process.env.TWILIO_ACCOUNT_SID || "").trim(),
    twilioAuthToken: (process.env.TWILIO_AUTH_TOKEN || "").trim(),
    twilioFromNumber: (process.env.TWILIO_FROM_NUMBER || "").trim(),
    twilioVerifyServiceSid: (
      process.env.TWILIO_VERIFY_SERVICE_SID || ""
    ).trim(),
    msg91AuthKey: (process.env.MSG91_AUTH_KEY || "").trim(),
    msg91TemplateId: (process.env.MSG91_TEMPLATE_ID || "").trim(),
    msg91SenderId: (process.env.MSG91_SENDER_ID || "EDURAK").trim(),
  },
  apaarGateway: {
    enabled: process.env.APAAR_GATEWAY_ENABLED === "true",
    baseUrl: (process.env.APAAR_GATEWAY_BASE_URL || "")
      .trim()
      .replace(/\/+$/, ""),
    clientId: (process.env.APAAR_CLIENT_ID || "").trim(),
    clientSecret: (process.env.APAAR_CLIENT_SECRET || "").trim(),
    timeoutMs: Math.max(2000, Number(process.env.APAAR_TIMEOUT_MS || 8000)),
  },
  aicteRegistry: {
    enabled: process.env.AICTE_API_ENABLED === "true",
    baseUrl: (process.env.AICTE_REGISTRY_BASE_URL || "")
      .trim()
      .replace(/\/+$/, ""),
    apiKey: (process.env.AICTE_API_KEY || "").trim(),
    timeoutMs: Math.max(2000, Number(process.env.AICTE_TIMEOUT_MS || 8000)),
  },
};
