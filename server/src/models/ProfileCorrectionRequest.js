import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const profileCorrectionRequestSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    studentId: { type: String, required: true, index: true },
    instituteId: { type: String, required: true, index: true },
    studentName: { type: String, required: true, trim: true },
    requestedFields: { type: [String], default: [] },
    requestedValues: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    currentValues: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
      index: true,
    },
    requestedAt: { type: String, required: true },
    decidedAt: { type: String, default: null },
    reviewedBy: { type: String, default: null },
    reviewedByRole: { type: String, default: null },
    reviewNote: { type: String, default: "" },
    sortOrder: { type: Number, default: () => Date.now(), index: true },
  },
  { timestamps: true }
);

applyCleanJson(profileCorrectionRequestSchema, [
  "sortOrder",
  "createdAt",
  "updatedAt",
]);

export const ProfileCorrectionRequest =
  mongoose.models.ProfileCorrectionRequest ||
  mongoose.model("ProfileCorrectionRequest", profileCorrectionRequestSchema);
