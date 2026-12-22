import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const triggeredRuleSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    label: { type: String, required: true },
    weight: { type: Number, required: true, min: 0, max: 100 },
    correlationGroup: { type: String, default: "independent" },
    counted: { type: Boolean, default: true },
    detail: { type: String, default: "" },
  },
  { _id: false }
);

const evidenceRefSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    refId: { type: String, default: "" },
    instituteId: { type: String, default: null },
    maskedApaar: { type: String, default: "" },
    detail: { type: String, default: "" },
  },
  { _id: false }
);

const intelligenceAlertSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    alertKey: { type: String, required: true, unique: true, index: true },
    scope: {
      type: String,
      enum: ["institution", "cross_institution"],
      default: "institution",
      index: true,
    },
    crossInstitution: { type: Boolean, default: false, index: true },
    category: {
      type: String,
      enum: [
        "Duplicate Identity",
        "Suspicious APAAR",
        "Admission Anomaly",
        "Seat Intake Excess",
        "Academic Inconsistency",
      ],
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    instituteId: { type: String, default: null, index: true },
    relatedInstituteIds: { type: [String], default: [] },
    studentIds: { type: [String], default: [] },
    maskedApaars: { type: [String], default: [] },
    subjectLabels: { type: [String], default: [] },
    riskScore: { type: Number, required: true, min: 0, max: 100, index: true },
    riskCategory: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      required: true,
      index: true,
    },
    triggeredRules: { type: [triggeredRuleSchema], default: [] },
    explanation: { type: String, required: true },
    evidenceRefs: { type: [evidenceRefSchema], default: [] },
    recommendedAction: { type: String, required: true },
    ruleVersion: { type: String, default: "1.1.0-rules" },
    modelDisclaimer: {
      type: String,
      default:
        "Explainable rule-based and statistical risk indicator (0-100 prioritization score, not a trained ML probability or official government verification).",
    },
    reviewStatus: {
      type: String,
      enum: [
        "Open",
        "Under Review",
        "Confirmed Issue",
        "False Positive",
        "Resolved",
        "Superseded",
        "Out of Scope",
      ],
      default: "Open",
      index: true,
    },
    reconciliationReason: { type: String, default: "" },
    reconciledByMigrationId: { type: String, default: "" },
    reconciledAt: { type: String, default: null },
    supersededByRuleVersion: { type: String, default: null },
    suppressionFingerprint: { type: String, default: "" },
    lastReasonCode: { type: String, default: "" },
    escalatedToAdmin: { type: Boolean, default: false, index: true },
    escalatedAt: { type: String, default: null },
    escalatedBy: { type: String, default: null },
    slaDueAt: { type: String, default: null },
    lastScanId: { type: String, default: null },
    detectedAt: { type: String, required: true, index: true },
    lastSeenAt: { type: String, required: true },
    occurrenceCount: { type: Number, default: 1, min: 1 },
    lastReviewedBy: { type: String, default: null },
    lastReviewedAt: { type: String, default: null },
    reviewVersion: { type: Number, default: 1, min: 1 },
    retentionExpiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      index: true,
    },
    isDemo: { type: Boolean, default: false, index: true },
    dataOrigin: {
      type: String,
      enum: ["registered", "demo", "synthetic_test", "uncertain"],
      index: true,
    },
  },
  { timestamps: true }
);

intelligenceAlertSchema.index({ instituteId: 1, reviewStatus: 1, riskCategory: 1 });
intelligenceAlertSchema.index({ isDemo: 1, riskScore: -1, lastSeenAt: -1 });
intelligenceAlertSchema.index({ studentIds: 1 });

applyCleanJson(intelligenceAlertSchema, [
  "suppressionFingerprint",
  "createdAt",
  "updatedAt",
]);

export const IntelligenceAlert =
  mongoose.models.IntelligenceAlert ||
  mongoose.model("IntelligenceAlert", intelligenceAlertSchema);
