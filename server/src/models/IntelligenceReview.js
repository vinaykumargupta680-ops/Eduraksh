import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const intelligenceReviewSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    alertId: { type: String, required: true, index: true },
    alertKey: { type: String, required: true, index: true },
    instituteId: { type: String, default: null, index: true },
    previousStatus: { type: String, required: true },
    newStatus: {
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
      required: true,
    },
    reviewerId: { type: String, required: true },
    reviewerName: { type: String, required: true },
    reviewerRole: { type: String, required: true },
    evidenceSummary: { type: String, default: "" },
    reviewNotes: { type: String, default: "" },
    reviewedAt: { type: String, required: true, index: true },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

applyCleanJson(intelligenceReviewSchema, ["createdAt", "updatedAt"]);

export const IntelligenceReview =
  mongoose.models.IntelligenceReview ||
  mongoose.model("IntelligenceReview", intelligenceReviewSchema);
