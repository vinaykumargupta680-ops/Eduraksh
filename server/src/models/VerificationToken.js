import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const verificationTokenSchema = new mongoose.Schema(
  {
    token: { type: String, required: true, unique: true, index: true },
    studentId: { type: String, required: true, index: true },
    createdAt: { type: String, required: true },
    expiresAt: { type: String, required: true },
    revoked: { type: Boolean, default: false },
    revokedAt: { type: String, default: null },
    revokeReason: { type: String, default: "" },
    revokedBy: { type: String, default: "" },
    sortOrder: { type: Number, default: () => Date.now(), index: true },
  },
  { timestamps: true }
);

verificationTokenSchema.index({ studentId: 1, revoked: 1 });

applyCleanJson(verificationTokenSchema, ["sortOrder", "createdAt", "updatedAt"]);

export const VerificationToken =
  mongoose.models.VerificationToken ||
  mongoose.model("VerificationToken", verificationTokenSchema);
