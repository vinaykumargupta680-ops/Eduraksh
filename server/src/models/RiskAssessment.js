import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const riskAssessmentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    entityType: {
      type: String,
      enum: ["student", "institution"],
      required: true,
      index: true,
    },
    entityId: { type: String, required: true, index: true },
    instituteId: { type: String, default: null, index: true },
    maskedIdentifier: { type: String, default: "" },
    riskScore: { type: Number, required: true, min: 0, max: 100 },
    riskCategory: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      required: true,
      index: true,
    },
    triggeredRuleCodes: { type: [String], default: [] },
    ruleVersion: { type: String, default: "1.0.0-rules" },
    scanId: { type: String, required: true, index: true },
    assessedAt: { type: String, required: true },
    isDemo: { type: Boolean, default: false, index: true },
    dataOrigin: {
      type: String,
      enum: ["registered", "demo", "synthetic_test", "uncertain"],
      index: true,
    },
  },
  { timestamps: true }
);

riskAssessmentSchema.index(
  { entityType: 1, entityId: 1 },
  { unique: true }
);

applyCleanJson(riskAssessmentSchema, ["createdAt", "updatedAt"]);

export const RiskAssessment =
  mongoose.models.RiskAssessment ||
  mongoose.model("RiskAssessment", riskAssessmentSchema);
