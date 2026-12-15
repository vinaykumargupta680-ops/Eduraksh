import { HttpError } from "../utils/httpError.js";

const stores = new Map();

/**
 * Lightweight in-memory sliding-window rate limiter to protect auth and reset endpoints.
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

  return (req, res, next) => {
    const key = keyGenerator
      ? String(keyGenerator(req) || "anonymous")
      : String(
          req.user?.id ||
            req.ip ||
            req.headers["x-forwarded-for"] ||
            "anonymous"
        );
    const now = Date.now();
    const cutoff = now - windowMs;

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
  for (const map of stores.values()) {
    map.clear();
  }
}
