import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const userSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, default: "" },
    googleSub: { type: String, default: undefined },
    authProviders: { type: [String], default: ["password"] },
    emailVerified: { type: Boolean, default: false },
    emailVerifiedAt: { type: String, default: null },
    mobile: { type: String, default: "" },
    mobileVerified: { type: Boolean, default: false },
    mobileVerifiedAt: { type: String, default: null },
    onboardingRequired: { type: Boolean, default: false },
    termsAcceptedAt: { type: String, default: null },
    privacyAcceptedAt: { type: String, default: null },
    emailRecoveryRequest: {
      type: new mongoose.Schema(
        {
          requestedEmail: { type: String, lowercase: true, trim: true, default: "" },
          reason: { type: String, default: "" },
          status: {
            type: String,
            enum: ["none", "pending_admin_review", "approved", "rejected"],
            default: "none",
          },
          requestedAt: { type: String, default: null },
          reviewedBy: { type: String, default: null },
          reviewedAt: { type: String, default: null },
          reviewNote: { type: String, default: "" },
        },
        { _id: false }
      ),
      default: null,
    },
    role: {
      type: String,
      enum: ["student", "institute", "admin", "aicte"],
      required: true,
    },
    instituteId: { type: String, default: null, index: true },
    studentId: { type: String, default: null, index: true },
    status: {
      type: String,
      enum: ["Active", "Suspended"],
      default: "Active",
    },
    isDemo: { type: Boolean, default: false, index: true },
    lastLogin: { type: String, default: null },
  },
  { timestamps: true }
);

userSchema.index(
  { googleSub: 1 },
  {
    unique: true,
    partialFilterExpression: { googleSub: { $type: "string", $gt: "" } },
  }
);

applyCleanJson(userSchema, [
  "passwordHash",
  "googleSub",
  "createdAt",
  "updatedAt",
]);

export const User = mongoose.models.User || mongoose.model("User", userSchema);
