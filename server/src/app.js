import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { getIntegrationStatus } from "./integrations/index.js";
import adminRouter from "./routes/admin.routes.js";
import authRouter from "./routes/auth.routes.js";
import demoRouter from "./routes/demo.routes.js";
import intelligenceRouter from "./routes/intelligence.routes.js";
import {
  instituteDashboardRouter,
  institutesRouter,
} from "./routes/institute.routes.js";
import studentRouter from "./routes/student.routes.js";
import verifyRouter from "./routes/verify.routes.js";

export function createApp({ clientOrigins = env.clientOrigins } = {}) {
  const app = express();

  const normalizedAllowed = clientOrigins.map((o) => o.replace(/\/+$/, ""));
  app.use(
    cors({
      origin(origin, callback) {
        const cleanOrigin = origin ? origin.replace(/\/+$/, "") : origin;
        if (
          !cleanOrigin ||
          normalizedAllowed.includes(cleanOrigin) ||
          normalizedAllowed.includes("*")
        ) {
          return callback(null, cleanOrigin || true);
        }
        return callback(null, false);
      },
      credentials: true,
      exposedHeaders: ["X-CSRF-Token"],
    })
  );

  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.get("/health", (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      ok: dbReady,
      service: "eduraksh-api",
      database: dbReady ? "connected" : "disconnected",
      integrations: getIntegrationStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/auth", authRouter);
  app.use("/institute", instituteDashboardRouter);
  app.use("/institutes", institutesRouter);
  app.use("/students", studentRouter);
  app.use("/verify", verifyRouter);
  app.use("/admin", adminRouter);
  app.use("/demo", demoRouter);
  app.use("/intelligence", intelligenceRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
