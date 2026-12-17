import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const intelligenceScanSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    triggerType: {
      type: String,
      enum: ["manual", "targeted", "scheduled"],
      default: "manual",
    },
    scope: {
      type: String,
      enum: ["all", "real", "demo", "synthetic_test", "institution", "student"],
      default: "all",
      index: true,
    },
    targetId: { type: String, default: null, index: true },
    isFullScan: { type: Boolean, default: false, index: true },
    status: {
      type: String,
      enum: ["running", "completed", "failed", "skipped_concurrent"],
      default: "running",
      index: true,
    },
    progressPct: { type: Number, default: 0, min: 0, max: 100 },
    recordsScanned: { type: Number, default: 0 },
    academicRecordsScanned: { type: Number, default: 0 },
    alertsGenerated: { type: Number, default: 0 },
    alertsUpdated: { type: Number, default: 0 },
    startedBy: { type: String, default: "system" },
    startedAt: { type: String, required: true, index: true },
    completedAt: { type: String, default: null },
    durationMs: { type: Number, default: 0 },
    statisticsSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    errorMessage: { type: String, default: "" },
    retentionExpiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
      index: { expires: 0 },
    },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

applyCleanJson(intelligenceScanSchema, ["createdAt", "updatedAt"]);

export const IntelligenceScan =
  mongoose.models.IntelligenceScan ||
  mongoose.model("IntelligenceScan", intelligenceScanSchema);
