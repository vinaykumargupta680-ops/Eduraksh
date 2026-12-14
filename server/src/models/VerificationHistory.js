import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const verificationHistorySchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    studentId: { type: String, required: true, index: true },
    token: { type: String, required: true },
    verifiedAt: { type: String, required: true },
    verifierLabel: { type: String, required: true },
    outcome: { type: String, required: true },
    sortOrder: { type: Number, default: () => Date.now(), index: true },
  },
  { timestamps: true }
);

applyCleanJson(verificationHistorySchema, [
  "sortOrder",
  "createdAt",
  "updatedAt",
]);

export const VerificationHistory =
  mongoose.models.VerificationHistory ||
  mongoose.model("VerificationHistory", verificationHistorySchema);
