import { Router } from "express";
import { env, isDemoResetEnabledNow } from "../config/env.js";
import { requireAuth, requireExactRole } from "../middleware/auth.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { resetDatabase } from "../services/seedService.js";
import { appendAuditLog } from "../services/studentService.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

const demoResetLimiter = createRateLimiter({
  keyPrefix: "demo-reset",
  windowMs: 5 * 60 * 1000,
  max: 15,
  message: "Demo reset rate limit reached. Try again shortly.",
});

router.post(
  "/reset",
  requireAuth,
  requireExactRole("admin"),
  demoResetLimiter,
  async (req, res, next) => {
    try {
      if (!isDemoResetEnabledNow()) {
        throw new HttpError(
          403,
          "Demo database reset is disabled in this environment."
        );
      }

      await resetDatabase();

      await appendAuditLog({
        actorName: req.user.name,
        actorRole: "Admin",
        action: "DEMO_DATABASE_RESET",
        target: "Platform Demo Dataset",
        details: "Restored fictional demo seed records in MongoDB Atlas",
      });

      res.json({
        ok: true,
        message: "Demo data reset to initial state",
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
