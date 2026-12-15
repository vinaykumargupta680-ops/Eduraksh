import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const authSessionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    tokenId: { type: String, required: true, index: true },
    csrfToken: { type: String, required: true },
    authMethod: {
      type: String,
      enum: ["password", "otp", "google"],
      default: "password",
    },
    userAgent: { type: String, default: "" },
    ipAddress: { type: String, default: "" },
    expiresAt: { type: Date, required: true, index: true },
    rotatedAt: { type: Date, required: true },
    lastSeenAt: { type: Date, default: () => new Date() },
    revokedAt: { type: Date, default: null, index: true },
    revokeReason: { type: String, default: "" },
  },
  { timestamps: true }
);

applyCleanJson(authSessionSchema, ["tokenId", "csrfToken", "updatedAt"]);

export const AuthSession =
  mongoose.models.AuthSession ||
  mongoose.model("AuthSession", authSessionSchema);
