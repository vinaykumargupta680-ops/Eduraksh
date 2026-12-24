import crypto from "node:crypto";
import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const SERVER_ROOT = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(SERVER_ROOT, ".env") });

const rawOrigins =
  process.env.CLIENT_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173";

const nodeEnv = (process.env.NODE_ENV || "development").trim().toLowerCase();
const isDevOrTestEnv = ["development", "test"].includes(nodeEnv);

const parsedOrigins = rawOrigins
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

if (isDevOrTestEnv) {
  for (const origin of [...parsedOrigins]) {
    if (origin.includes("localhost")) {
      parsedOrigins.push(origin.replace("localhost", "127.0.0.1"));
    } else if (origin.includes("127.0.0.1")) {
      parsedOrigins.push(origin.replace("127.0.0.1", "localhost"));
    }
  }
}

function parseSecretRing(activeSecret, rawPrevious = "") {
  const list = [];
  const cleanActive = String(activeSecret || "").trim();
  if (cleanActive) list.push(cleanActive);
  for (const item of String(rawPrevious || "").split(",")) {
    const clean = item.trim();
    if (clean && !list.includes(clean)) list.push(clean);
  }
  return list;
}

function resolveTrustProxy(rawValue) {
  const raw = String(rawValue ?? "").trim().toLowerCase();
  if (!raw || raw === "false" || raw === "0") return false;
  if (raw === "true") return 1;
  const num = Number(raw);
  return Number.isInteger(num) && num >= 0 ? num : false;
}

const DEFAULT_DEV_JWT_SECRET =
  "eduraksh-dev-secret-change-this-in-production";

const port = Number(process.env.PORT || 5000);
const rawJwtSecret = (process.env.JWT_SECRET || "").trim();
const jwtSecret = rawJwtSecret || DEFAULT_DEV_JWT_SECRET;

const rawSessionSecret = (process.env.SESSION_SECRET || "").trim();
const sessionSecret = rawSessionSecret || jwtSecret;
const sessionSecrets = parseSecretRing(
  sessionSecret,
  process.env.SESSION_SECRET_PREVIOUS
);

const rawOtpHmacSecret = (process.env.OTP_HMAC_SECRET || "").trim();
const otpHmacSecret = (
  rawOtpHmacSecret ||
  crypto.createHash("sha256").update(`eduraksh-otp:${jwtSecret}`).digest("hex")
).trim();
const otpHmacSecrets = parseSecretRing(
  otpHmacSecret,
  process.env.OTP_HMAC_SECRET_PREVIOUS
);

const rawApaarHmacSecret = (process.env.APAAR_HMAC_SECRET || "").trim();
const apaarHmacSecret = rawApaarHmacSecret || "";
const apaarHmacSecrets = parseSecretRing(
  apaarHmacSecret,
  process.env.APAAR_HMAC_SECRET_PREVIOUS
);
const apaarHashKeyId = (process.env.APAAR_HMAC_KEY_ID || "v2").trim();

const rawCookieSecret = (process.env.COOKIE_SECRET || "").trim();
const cookieSecret = rawCookieSecret || rawSessionSecret || otpHmacSecret;
const cookieSecrets = parseSecretRing(
  cookieSecret,
  process.env.COOKIE_SECRET_PREVIOUS
);

const demoMode =
  isDevOrTestEnv &&
  String(process.env.DEMO_MODE || "true").trim().toLowerCase() !== "false";

const allowLegacyApaarV1Hash =
  (isDevOrTestEnv &&
    String(process.env.ALLOW_LEGACY_APAAR_V1 || "true")
      .trim()
      .toLowerCase() !== "false") ||
  String(process.env.ALLOW_LEGACY_APAAR_V1 || "").trim().toLowerCase() === "true";

const trustProxy = resolveTrustProxy(process.env.TRUST_PROXY);

function hasInsecurePlaceholder(secret) {
  const s = String(secret || "").trim();
  if (!s) return true;
  if (s === DEFAULT_DEV_JWT_SECRET) return true;
  return /^(replace|change[-_]?(this|me)|your[-_]|example[-_]|dev[-_]secret)/i.test(s);
}

export function assessSecretPolicy({
  nodeEnv: targetEnv = "development",
  jwtSecret: candidateJwt = "",
  sessionSecret: candidateSession = "",
  sessionSecretExplicit = false,
  cookieSecret: candidateCookie = "",
  cookieSecretExplicit = undefined,
  otpHmacSecret: candidateOtp = "",
  otpHmacExplicit = false,
  apaarHmacSecret: candidateApaar = "",
  apaarHmacExplicit = false,
  clientOrigins: candidateOrigins = undefined,
} = {}) {
  const cleanTargetEnv = String(targetEnv || "development").trim().toLowerCase();
  const isStrictEnv = !["development", "test"].includes(cleanTargetEnv);
  const cleanJwt = String(candidateJwt || "").trim();
  const cleanSession = String(candidateSession || "").trim();
  const cleanCookie = String(candidateCookie || "").trim();
  const cleanOtp = String(candidateOtp || "").trim();
  const cleanApaar = String(candidateApaar || "").trim();
  const enforceCookieCheck = cookieSecretExplicit !== undefined;

  const jwtStrong = Boolean(
    cleanJwt && !hasInsecurePlaceholder(cleanJwt) && cleanJwt.length >= 32
  );
  const sessionStrong = Boolean(
    cleanSession &&
      !hasInsecurePlaceholder(cleanSession) &&
      cleanSession.length >= 32
  );
  const sessionIndependent = Boolean(
    sessionSecretExplicit && cleanSession !== cleanJwt
  );
  const cookieStrong = !enforceCookieCheck
    ? true
    : Boolean(
        cleanCookie &&
          !hasInsecurePlaceholder(cleanCookie) &&
          cleanCookie.length >= 32
      );
  const cookieIndependent = !enforceCookieCheck
    ? true
    : Boolean(
        cookieSecretExplicit &&
          cleanCookie !== cleanJwt &&
          (!sessionSecretExplicit || cleanCookie !== cleanSession) &&
          (!otpHmacExplicit || cleanCookie !== cleanOtp) &&
          (!apaarHmacExplicit || cleanCookie !== cleanApaar)
      );
  const otpStrong = Boolean(
    cleanOtp && !hasInsecurePlaceholder(cleanOtp) && cleanOtp.length >= 32
  );
  const otpIndependent = Boolean(
    otpHmacExplicit &&
      cleanOtp !== cleanJwt &&
      (!sessionSecretExplicit || cleanOtp !== cleanSession)
  );
  const apaarStrong = Boolean(
    cleanApaar && !hasInsecurePlaceholder(cleanApaar) && cleanApaar.length >= 32
  );
  const apaarIndependent = Boolean(
    apaarHmacExplicit &&
      cleanApaar !== cleanJwt &&
      cleanApaar !== cleanOtp &&
      (!sessionSecretExplicit || cleanApaar !== cleanSession)
  );
  const wildcardCorsDetected =
    Array.isArray(candidateOrigins) && candidateOrigins.includes("*");

  const productionReady =
    jwtStrong &&
    sessionStrong &&
    sessionIndependent &&
    cookieStrong &&
    cookieIndependent &&
    otpStrong &&
    otpIndependent &&
    apaarStrong &&
    apaarIndependent &&
    !wildcardCorsDetected;

  const issues = [];
  if (!jwtStrong) {
    issues.push("JWT_SECRET must be set to a non-default secret of at least 32 characters.");
  }
  if (!sessionSecretExplicit) {
    issues.push("SESSION_SECRET must be explicitly configured (not reusing JWT_SECRET).");
  }
  if (!sessionStrong) {
    issues.push("SESSION_SECRET must be a non-default secret of at least 32 characters.");
  }
  if (sessionSecretExplicit && cleanSession === cleanJwt) {
    issues.push("SESSION_SECRET must be distinct from JWT_SECRET.");
  }
  if (enforceCookieCheck) {
    if (!cookieSecretExplicit) {
      issues.push("COOKIE_SECRET must be explicitly configured (not reusing SESSION_SECRET).");
    }
    if (!cookieStrong) {
      issues.push("COOKIE_SECRET must be a non-default secret of at least 32 characters.");
    }
    if (
      cookieSecretExplicit &&
      (cleanCookie === cleanJwt ||
        (sessionSecretExplicit && cleanCookie === cleanSession) ||
        (otpHmacExplicit && cleanCookie === cleanOtp) ||
        (apaarHmacExplicit && cleanCookie === cleanApaar))
    ) {
      issues.push(
        "COOKIE_SECRET must be independent from JWT_SECRET, SESSION_SECRET, OTP_HMAC_SECRET, and APAAR_HMAC_SECRET."
      );
    }
  }
  if (!otpHmacExplicit) {
    issues.push("OTP_HMAC_SECRET must be explicitly configured (not derived from JWT_SECRET).");
  }
  if (!otpStrong) {
    issues.push("OTP_HMAC_SECRET must be a non-default secret of at least 32 characters.");
  }
  if (
    otpHmacExplicit &&
    (cleanOtp === cleanJwt || (sessionSecretExplicit && cleanOtp === cleanSession))
  ) {
    issues.push("OTP_HMAC_SECRET must be distinct from JWT_SECRET and SESSION_SECRET.");
  }
  if (!apaarHmacExplicit) {
    issues.push("APAAR_HMAC_SECRET must be explicitly configured for keyed APAAR fingerprinting.");
  }
  if (!apaarStrong) {
    issues.push("APAAR_HMAC_SECRET must be a non-default secret of at least 32 characters.");
  }
  if (
    apaarHmacExplicit &&
    (cleanApaar === cleanJwt ||
      cleanApaar === cleanOtp ||
      (sessionSecretExplicit && cleanApaar === cleanSession))
  ) {
    issues.push(
      "APAAR_HMAC_SECRET must be independent from JWT_SECRET, SESSION_SECRET, and OTP_HMAC_SECRET."
    );
  }
  if (wildcardCorsDetected) {
    issues.push("CLIENT_ORIGIN must not contain wildcard '*' when credentialed CORS is active.");
  }

  if (isStrictEnv && !productionReady) {
    throw new Error(
      `Security policy failure in ${cleanTargetEnv} environment: ${issues.join(" ")}`
    );
  }
  return {
    jwtConfigured: jwtStrong,
    sessionSecretExplicit: Boolean(sessionSecretExplicit),
    sessionSecretIndependent: sessionIndependent,
    sessionSecretStrong: sessionStrong,
    cookieSecretExplicit: Boolean(cookieSecretExplicit),
    cookieSecretIndependent: cookieIndependent,
    cookieSecretStrong: cookieStrong,
    otpHmacExplicit: Boolean(otpHmacExplicit),
    otpHmacIndependent: otpIndependent,
    otpHmacStrong: otpStrong,
    apaarHmacExplicit: Boolean(apaarHmacExplicit),
    apaarHmacIndependent: apaarIndependent,
    apaarHmacStrong: apaarStrong,
    qrTokenStrategy: "OPAQUE_CSPRNG_192BIT_DB_REVOCABLE",
    productionReadySecrets: productionReady,
    issues,
  };
}

export function validateProductionRuntimeConfig({
  nodeEnv: targetEnv = nodeEnv,
  clientOrigins: targetOrigins = parsedOrigins,
  googleEnabled = false,
  googleRedirectUri: targetRedirectUri = "",
  cookieSameSite: targetSameSite = "lax",
} = {}) {
  const cleanEnv = String(targetEnv || "development").trim().toLowerCase();
  const warnings = [];
  const errors = [];
  if (!["development", "test"].includes(cleanEnv)) {
    if (!Array.isArray(targetOrigins) || targetOrigins.length === 0) {
      errors.push("CLIENT_ORIGIN must list at least one explicit HTTPS origin in production.");
    } else {
      for (const origin of targetOrigins) {
        if (origin === "*" || /^http:\/\/(localhost|127\.0\.0\.1)/i.test(origin) || !origin.startsWith("https://")) {
          warnings.push(`Production CLIENT_ORIGIN entry should be HTTPS and non-local: ${origin}`);
        }
      }
    }
    if (googleEnabled && (!targetRedirectUri || !targetRedirectUri.startsWith("https://") || /localhost|127\.0\.0\.1/i.test(targetRedirectUri))) {
      errors.push("GOOGLE_REDIRECT_URI must be an HTTPS public callback URL in production.");
    }
    if (
      Array.isArray(targetOrigins) &&
      targetOrigins.some((o) => o.startsWith("https://")) &&
      targetSameSite !== "none" &&
      !String(process.env.COOKIE_DOMAIN || "").trim()
    ) {
      warnings.push("Cross-origin HTTPS deployments (e.g., Vercel -> Render) generally require COOKIE_SAMESITE=none.");
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

const secretAudit = assessSecretPolicy({
  nodeEnv,
  jwtSecret,
  sessionSecret,
  sessionSecretExplicit: Boolean(rawSessionSecret),
  cookieSecret,
  cookieSecretExplicit: Boolean(rawCookieSecret),
  otpHmacSecret,
  otpHmacExplicit: Boolean(rawOtpHmacSecret),
  apaarHmacSecret,
  apaarHmacExplicit: Boolean(rawApaarHmacSecret),
  clientOrigins: parsedOrigins,
});

if (isDevOrTestEnv && !secretAudit.productionReadySecrets) {
  const missingDevHints = [];
  if (!secretAudit.cookieSecretExplicit) missingDevHints.push("COOKIE_SECRET");
  if (!secretAudit.otpHmacExplicit) missingDevHints.push("OTP_HMAC_SECRET");
  if (!secretAudit.apaarHmacExplicit) missingDevHints.push("APAAR_HMAC_SECRET");
  if (!secretAudit.sessionSecretExplicit) missingDevHints.push("SESSION_SECRET");
  if (missingDevHints.length > 0) {
    console.warn(
      `[Security Config] ${missingDevHints.join(", ")} not explicitly set in .env; dev-only compatibility fallbacks active. Configure independent >=32-char secrets before production.`
    );
  }
}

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
  sessionSecret,
  sessionSecrets,
  sessionSecretExplicit: Boolean(rawSessionSecret),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "12h",
  otpHmacSecret,
  otpHmacSecrets,
  apaarHmacSecret,
  apaarHmacSecrets,
  apaarHashKeyId,
  apaarHmacExplicit: Boolean(rawApaarHmacSecret),
  allowLegacyApaarV1Hash,
  cookieSecret,
  cookieSecrets,
  trustProxy,
  sessionTtlMs: Math.max(
    15 * 60 * 1000,
    Number(process.env.SESSION_TTL_MS || 12 * 60 * 60 * 1000)
  ),
  sessionRotateIntervalMs: Math.max(
    60 * 1000,
    Number(process.env.SESSION_ROTATE_INTERVAL_MS || 15 * 60 * 1000)
  ),
  cookieSameSite: (
    process.env.COOKIE_SAMESITE ||
    (!isDevOrTestEnv && parsedOrigins.some((o) => o.startsWith("https://"))
      ? "none"
      : "lax")
  )
    .trim()
    .toLowerCase(),
  cookieDomain: (process.env.COOKIE_DOMAIN || "").trim() || undefined,
  demoMode,
  enableDemoReset:
    demoMode && process.env.ALLOW_DEMO_RESET !== "false",
  secretAudit,
  runtimeDeploymentAudit: validateProductionRuntimeConfig({
    nodeEnv,
    clientOrigins: parsedOrigins,
    googleEnabled: Boolean(googleClientId && googleClientSecret),
    googleRedirectUri,
    cookieSameSite: (
      process.env.COOKIE_SAMESITE ||
      (!isDevOrTestEnv && parsedOrigins.some((o) => o.startsWith("https://"))
        ? "none"
        : "lax")
    )
      .trim()
      .toLowerCase(),
  }),
  clientOrigins: [...new Set(parsedOrigins)],
  primaryClientOrigin: parsedOrigins[0] || "http://localhost:5173",
  uploadDir: (process.env.UPLOAD_DIR || "").trim() || path.join(SERVER_ROOT, "uploads"),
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
  intelligenceProvider: {
    enabled: process.env.INTELLIGENCE_PROVIDER_ENABLED === "true",
    baseUrl: (process.env.INTELLIGENCE_PROVIDER_URL || "")
      .trim()
      .replace(/\/+$/, ""),
    apiKey: (process.env.INTELLIGENCE_PROVIDER_KEY || "").trim(),
  },
  intelligenceScanIntervalMs: Math.max(
    0,
    Number(process.env.INTELLIGENCE_SCAN_INTERVAL_MS || 0)
  ),
};

export function parseDatabaseNameFromUri(uri = "") {
  const raw = String(uri || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    return parsed.pathname.replace(/^\/+/, "").split("/")[0].toLowerCase();
  } catch {
    const match = raw.match(/\/([^/?]+)(?:\?|$)/);
    return match ? match[1].toLowerCase() : "";
  }
}

export function isDemoEnabledNow() {
  if (!env.demoMode || !["development", "test"].includes(env.nodeEnv)) {
    return false;
  }
  const connectedDb = String(mongoose.connection?.db?.databaseName || "")
    .trim()
    .toLowerCase();
  const targetDb = connectedDb || parseDatabaseNameFromUri(env.mongodbUri);
  if (
    targetDb === "eduraksh" &&
    String(process.env.ALLOW_MAIN_DEMO_MODE || "").trim().toLowerCase() !== "true"
  ) {
    return false;
  }
  return true;
}

export function isDemoResetEnabledNow() {
  return (
    isDemoEnabledNow() &&
    Boolean(env.enableDemoReset) &&
    process.env.ALLOW_DEMO_RESET !== "false"
  );
}
