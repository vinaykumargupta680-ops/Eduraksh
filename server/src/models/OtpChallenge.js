import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const otpChallengeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    purpose: {
      type: String,
      enum: [
        "register",
        "login",
        "reset_password",
        "change_email",
        "verify_legacy_email",
      ],
      required: true,
      index: true,
    },
    userId: { type: String, default: null, index: true },
    sessionId: { type: String, default: null },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    expiresAt: { type: Date, required: true, index: true },
    cooldownUntil: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    invalidatedAt: { type: Date, default: null },
    clientBindHash: { type: String, default: "" },
    pendingData: { type: mongoose.Schema.Types.Mixed, default: null },
    isSynthetic: { type: Boolean, default: false },
  },
  { timestamps: true }
);

otpChallengeSchema.index({ email: 1, purpose: 1, createdAt: -1 });

applyCleanJson(otpChallengeSchema, [
  "otpHash",
  "clientBindHash",
  "pendingData",
  "updatedAt",
]);

export const OtpChallenge =
  mongoose.models.OtpChallenge ||
  mongoose.model("OtpChallenge", otpChallengeSchema);
