import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const nodalOfficerSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    designation: { type: String, default: "Nodal Officer" },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
  },
  { _id: false }
);

const institutionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    aisheCode: { type: String, required: true, trim: true },
    address: { type: String, default: "" },
    city: { type: String, default: "" },
    state: { type: String, default: "" },
    university: { type: String, default: "" },
    affiliation: { type: String, default: "AICTE Demo Registry" },
    nodalOfficer: { type: nodalOfficerSchema, default: () => ({}) },
    status: {
      type: String,
      enum: ["approved", "pending", "rejected", "inactive"],
      default: "pending",
      index: true,
    },
    submittedAt: { type: String, required: true },
    approvedAt: { type: String, default: null },
    rejectionReason: { type: String, default: null },
    isDemo: { type: Boolean, default: false, index: true },
    dataOrigin: {
      type: String,
      enum: ["registered", "demo", "synthetic_test", "uncertain"],
      index: true,
    },
    defaultProgramCredits: { type: Number, default: null },
    gradingConfig: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        scale: 10,
        method: "percentage_direct",
        cgpaMethod: "credit_weighted",
        passMarks: 40,
      }),
    },
    aicteVerification: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        status: "Not Connected (Simulation Only)",
        mode: "SIMULATED",
        aisheVerified: false,
        checkedAt: null,
        note: "Local Eduraksh Admin onboarding review only; official AICTE API not configured.",
      }),
    },
    sortOrder: { type: Number, default: () => Date.now(), index: true },
  },
  { timestamps: true }
);

applyCleanJson(institutionSchema, ["sortOrder", "createdAt", "updatedAt"]);

export const Institution =
  mongoose.models.Institution ||
  mongoose.model("Institution", institutionSchema);
