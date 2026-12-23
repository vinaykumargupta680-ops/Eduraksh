import { HttpError } from "../utils/httpError.js";

const DATABASE_ERROR_NAMES = new Set([
  "MongoServerSelectionError",
  "MongooseServerSelectionError",
  "MongoNetworkError",
  "MongoNetworkTimeoutError",
  "MongoTopologyClosedError",
  "MongoNotConnectedError",
  "MongoWaitQueueTimeoutError",
]);

const RAW_TLS_OR_NETWORK_PATTERN =
  /(SSL routines:|ssl3_read_bytes|tlsv1 alert|SSL alert number|ERR_SSL_|ERR_TLS_|ERR_OSSL_|0A000|openssl[\\/]|ReplicaSetNoPrimary|MongoServerSelectionError|MongoNetworkError|server selection timed out|buffering timed out|topology was destroyed|whitelist|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EAI_AGAIN)/i;

const FRIENDLY_DB_UNAVAILABLE_MSG =
  "Authentication and database service is temporarily unavailable. Please verify network connectivity or MongoDB Atlas access, then try again.";

function collectErrorTextAndCodes(err) {
  const parts = [];
  const codes = [];
  let cur = err;
  for (let i = 0; i < 4 && cur; i += 1) {
    if (cur.name) parts.push(String(cur.name));
    if (cur.message) parts.push(String(cur.message));
    if (cur.reason?.type) parts.push(String(cur.reason.type));
    if (cur.code) codes.push(String(cur.code));
    if (cur.errorLabelSet && typeof cur.errorLabelSet.has === "function") {
      if (cur.errorLabelSet.has("ResetPool")) codes.push("ResetPool");
    }
    cur = cur.cause;
  }
  return {
    text: parts.join(" | "),
    codes,
    names: [err?.name, err?.cause?.name].filter(Boolean).map(String),
  };
}

export function sanitizePublicError(err) {
  const explicitStatus = Number(err?.status) || 500;
  const { text, codes, names } = collectErrorTextAndCodes(err);

  const isDbOrTlsFailure =
    names.some((n) => DATABASE_ERROR_NAMES.has(n)) ||
    codes.some(
      (c) =>
        c.startsWith("ERR_SSL_") ||
        c.startsWith("ERR_TLS_") ||
        c.startsWith("ERR_OSSL_") ||
        c === "ResetPool" ||
        ["ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT", "ECONNRESET", "EAI_AGAIN"].includes(c)
    ) ||
    RAW_TLS_OR_NETWORK_PATTERN.test(text);

  if (isDbOrTlsFailure) {
    return {
      status: explicitStatus === 502 ? 502 : 503,
      code: "SERVICE_UNAVAILABLE",
      message: FRIENDLY_DB_UNAVAILABLE_MSG,
    };
  }

  if (explicitStatus >= 500 && process.env.NODE_ENV === "production") {
    return {
      status: explicitStatus,
      code: err?.code,
      message: "Internal server error",
    };
  }

  if (explicitStatus >= 500 && /([A-Za-z]:\\|\/node_modules\/|\.c:\d+|at\s+\S+\s+\()/.test(text)) {
    return {
      status: explicitStatus,
      code: "SERVICE_UNAVAILABLE",
      message: "Service encountered an unexpected connection error. Please try again shortly.",
    };
  }

  return {
    status: explicitStatus,
    code: err?.code,
    message: err?.message || "Unexpected server error",
  };
}

export const notFoundHandler = (req, _res, next) => {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorHandler = (err, _req, res, _next) => {
  if (err?.name === "ValidationError") {
    const firstMsg = Object.values(err.errors || {})[0]?.message;
    return res.status(400).json({
      message: firstMsg || "Validation failed",
      status: 400,
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      message: "A record with this unique identifier already exists",
      status: 409,
    });
  }

  const rawStatus = Number(err?.status) || 500;
  const safe = sanitizePublicError(err);

  if (rawStatus >= 500 || safe.status >= 500) {
    const safeMsg = String(err?.message || "Unexpected error")
      .replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, "mongodb$1://***@")
      .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer ***");
    console.error("[Eduraksh API Error]", {
      status: safe.status,
      name: err?.name || "Error",
      code: err?.code || null,
      message: safeMsg,
    });
  }

  return res.status(safe.status).json({
    message: safe.message,
    status: safe.status,
    ...(safe.code ? { code: safe.code } : {}),
    ...(err?.details && typeof err.details === "object" ? { details: err.details } : {}),
  });
};
