import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const seatIntakeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    instituteId: { type: String, required: true, index: true },
    academicYear: { type: Number, required: true, min: 1950, max: 2100, index: true },
    course: { type: String, required: true, trim: true },
    branch: { type: String, default: "", trim: true },
    approvedSeats: { type: Number, required: true, min: 1, max: 100000 },
    source: {
      type: String,
      required: true,
      trim: true,
      default: "Institution Self-Reported",
    },
    verificationStatus: {
      type: String,
      enum: ["Verified", "Unverified", "Not Configured"],
      default: "Unverified",
      index: true,
    },
    effectiveFrom: { type: String, default: "" },
    effectiveTo: { type: String, default: "" },
    verifiedBy: { type: String, default: null },
    verifiedAt: { type: String, default: null },
    notes: { type: String, default: "" },
    isDemo: { type: Boolean, default: false, index: true },
    dataOrigin: {
      type: String,
      enum: ["registered", "demo", "synthetic_test", "uncertain"],
      index: true,
    },
  },
  { timestamps: true }
);

seatIntakeSchema.index(
  { instituteId: 1, academicYear: 1, course: 1, branch: 1 },
  { unique: true }
);

applyCleanJson(seatIntakeSchema, ["createdAt", "updatedAt"]);

export const SeatIntake =
  mongoose.models.SeatIntake ||
  mongoose.model("SeatIntake", seatIntakeSchema);
