import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const verificationRequestSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    studentId: { type: String, required: true, index: true },
    requesterName: { type: String, required: true, trim: true },
    organizationType: { type: String, required: true, trim: true },
    purpose: { type: String, required: true, trim: true },
    requestedFields: { type: [String], default: [] },
    requestedAt: { type: String, required: true },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
    },
    decidedAt: { type: String, default: null },
    sortOrder: { type: Number, default: () => Date.now(), index: true },
  },
  { timestamps: true }
);

applyCleanJson(verificationRequestSchema, [
  "sortOrder",
  "createdAt",
  "updatedAt",
]);

export const VerificationRequest =
  mongoose.models.VerificationRequest ||
  mongoose.model("VerificationRequest", verificationRequestSchema);
