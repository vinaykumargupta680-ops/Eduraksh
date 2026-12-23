import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

/**
 * Immutable per-scan historical snapshot enabling risk-score trend analytics,
 * severity trajectories, and compliance progress reporting over time.
 */
const riskTrendSnapshotSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    scanId: { type: String, required: true, unique: true, index: true },
    triggerType: {
      type: String,
      enum: ["manual", "scheduled", "targeted"],
      default: "manual",
    },
    scope: {
      type: String,
      enum: ["all", "real", "demo", "synthetic_test", "institution"],
      required: true,
      index: true,
    },
    instituteId: { type: String, default: null, index: true },
    ruleVersion: { type: String, default: "2.0.0-rules" },
    scannedAt: { type: String, required: true, index: true },
    recordsScanned: { type: Number, default: 0 },
    activeAlertsCount: { type: Number, default: 0 },
    criticalCount: { type: Number, default: 0 },
    highCount: { type: Number, default: 0 },
    mediumCount: { type: Number, default: 0 },
    lowCount: { type: Number, default: 0 },
    duplicateAlertsCount: { type: Number, default: 0 },
    suspiciousApaarCount: { type: Number, default: 0 },
    admissionAnomalyCount: { type: Number, default: 0 },
    seatExcessCount: { type: Number, default: 0 },
    academicInconsistencyCount: { type: Number, default: 0 },
    avgInstitutionComplianceScore: { type: Number, default: null },
    avgInstitutionRiskScore: { type: Number, default: 0 },
    configuredSeatPrograms: { type: Number, default: 0 },
    unconfiguredSeatPrograms: { type: Number, default: 0 },
    isDemo: { type: Boolean, default: false, index: true },
    dataOrigin: {
      type: String,
      enum: ["registered", "demo", "synthetic_test", "uncertain", "mixed"],
      index: true,
    },
    retentionExpiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      index: { expires: 0 },
    },
  },
  { timestamps: true, autoIndex: false }
);

riskTrendSnapshotSchema.index({ scope: 1, instituteId: 1, scannedAt: -1 });

applyCleanJson(riskTrendSnapshotSchema, ["createdAt", "updatedAt"]);

export const RiskTrendSnapshot =
  mongoose.models.RiskTrendSnapshot ||
  mongoose.model("RiskTrendSnapshot", riskTrendSnapshotSchema);
