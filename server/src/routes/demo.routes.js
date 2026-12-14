import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { resetDatabase } from "../services/seedService.js";

const router = Router();

router.post("/reset", requireAuth, async (_req, res, next) => {
  try {
    await resetDatabase();
    res.json({
      ok: true,
      message: "Demo data reset to initial state",
    });
  } catch (err) {
    next(err);
  }
});

export default router;
