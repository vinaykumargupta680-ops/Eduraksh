import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

/**
 * Captures rejected duplicate APAAR submission attempts without storing raw 12-digit
 * APAAR identifiers or weakening Student unique constraints.
 */
const duplicateAttemptSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    apaarHash: { type: String, required: true, index: true },
    maskedApaar: { type: String, required: true },
    sourceRoute: { type: String, required: true },
    existingStudentId: { type: String, required: true, index: true },
    existingInstituteId: { type: String, default: null, index: true },
    attemptedStudentId: { type: String, default: null },
    attemptedInstituteId: { type: String, default: null, index: true },
    attemptedNameNormalized: { type: String, default: "" },
    identityConflict: { type: Boolean, default: false },
    nameSimilarity: { type: Number, default: 0 },
    dobConflict: { type: Boolean, default: false },
    crossInstitution: { type: Boolean, default: false },
    actorRole: { type: String, default: "unknown" },
    occurredAt: { type: String, required: true, index: true },
    retentionExpiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
      index: { expires: 0 },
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

applyCleanJson(duplicateAttemptSchema, ["apaarHash", "createdAt", "updatedAt"]);

export const DuplicateAttempt =
  mongoose.models.DuplicateAttempt ||
  mongoose.model("DuplicateAttempt", duplicateAttemptSchema);
