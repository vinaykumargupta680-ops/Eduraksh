import { HttpError } from "../utils/httpError.js";

const stores = new Map();
const MAX_KEYS_PER_STORE = 10_000;

function pruneStore(hits, cutoff) {
  for (const [k, timestamps] of hits.entries()) {
    const valid = timestamps.filter((ts) => ts > cutoff);
    if (valid.length === 0) hits.delete(k);
    else hits.set(k, valid);
  }
  while (hits.size > MAX_KEYS_PER_STORE) {
    const oldestKey = hits.keys().next().value;
    if (oldestKey === undefined) break;
    hits.delete(oldestKey);
  }
}

/**
 * In-memory sliding-window rate limiter with bounded bucket eviction.
 */
export function createRateLimiter({
  keyPrefix = "global",
  windowMs = 15 * 60 * 1000,
  max = 50,
  message = "Too many requests. Please wait and try again.",
  keyGenerator = null,
} = {}) {
  const hits = new Map();
  stores.set(keyPrefix, hits);
  let opCount = 0;

  return (req, res, next) => {
    const clientIp = String(
      req.ip || req.socket?.remoteAddress || "anonymous"
    ).trim();
    const key = keyGenerator
      ? String(keyGenerator(req) || clientIp || "anonymous")
      : String(req.user?.id || clientIp || "anonymous");
    const now = Date.now();
    const cutoff = now - windowMs;

    opCount += 1;
    if (hits.size > 2000 || opCount % 250 === 0) {
      pruneStore(hits, cutoff);
    }

    const recent = (hits.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length >= max) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((recent[0] + windowMs - now) / 1000)
      );
      res.setHeader("Retry-After", String(retryAfterSec));
      return next(new HttpError(429, message));
    }

    recent.push(now);
    hits.set(key, recent);
    return next();
  };
}

export function clearRateLimitStores() {
  if ((process.env.NODE_ENV || "").trim().toLowerCase() === "production") {
    throw new Error("clearRateLimitStores is disabled in production.");
  }
  for (const map of stores.values()) {
    map.clear();
  }
}
