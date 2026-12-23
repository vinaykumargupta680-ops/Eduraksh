import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const studentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    instituteId: { type: String, default: null, index: true },
    pendingInstituteId: { type: String, default: null, index: true },
    institutionLinkStatus: {
      type: String,
      enum: ["linked", "pending_approval", "unlinked"],
      default: "unlinked",
    },
    isDemo: { type: Boolean, default: false, index: true },
    dataOrigin: {
      type: String,
      enum: ["registered", "demo", "synthetic_test", "uncertain"],
      index: true,
    },
    permittedDualEnrollment: { type: Boolean, default: false },
    transferStatus: {
      type: String,
      enum: ["None", "Pending", "Transferred"],
      default: "None",
    },
    name: { type: String, required: true, trim: true },
    apaarId: { type: String, default: "" },
    apaarHash: { type: String, default: "" },
    apaarHashKeyId: { type: String, default: "" },
    dob: { type: String, default: "" },
    gender: { type: String, default: "" },
    mobile: { type: String, default: "" },
    mobileVerified: { type: Boolean, default: false },
    mobileVerifiedAt: { type: String, default: null },
    email: { type: String, default: "", lowercase: true, trim: true },
    emailVerified: { type: Boolean, default: false },
    emailVerifiedAt: { type: String, default: null },
    onboardingCompleted: { type: Boolean, default: true },
    termsAcceptedAt: { type: String, default: null },
    privacyAcceptedAt: { type: String, default: null },
    university: { type: String, default: "" },
    enrollmentNo: { type: String, default: "" },
    course: { type: String, default: "" },
    branch: { type: String, default: "" },
    admissionYear: { type: Number, default: () => new Date().getFullYear() },
    requiredCredits: { type: Number, default: null },
    photoUrl: { type: String, default: "" },
    status: { type: String, default: "Active" },
    recordStatus: {
      type: String,
      enum: ["Active", "Restricted", "Inactive"],
      default: "Active",
    },
    duplicateFlag: { type: Boolean, default: false },
    consentGiven: { type: Boolean, default: false },
    apaarVerification: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        status: "Not Submitted",
        submittedAt: null,
        reviewedAt: null,
        correctionNote: "",
        history: [],
      }),
    },
    institutionVerification: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        status: "Not Submitted",
        verifiedBy: null,
        verifiedAt: null,
        note: "",
      }),
    },
    officialVerification: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        status: "Not Connected (Simulation Only)",
        mode: "SIMULATED",
        provider: "APAAR / NAD Official API (Not Connected)",
        gatewayConfigured: false,
        checkedAt: null,
        note: "Simulated format verification only; official government APAAR API is not connected.",
      }),
    },
    verifiedSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    schooling: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
    backlogs: { type: [mongoose.Schema.Types.Mixed], default: [] },
    certificates: { type: [mongoose.Schema.Types.Mixed], default: [] },
    consentHistory: { type: [mongoose.Schema.Types.Mixed], default: [] },
    security: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({ twoFactorEnabled: false, accessActivity: [] }),
    },
    recentActivity: { type: [mongoose.Schema.Types.Mixed], default: [] },
    sortOrder: { type: Number, default: () => Date.now(), index: true },
  },
  { timestamps: true }
);

applyCleanJson(studentSchema, ["sortOrder", "createdAt", "updatedAt"]);

studentSchema.index(
  { apaarId: 1 },
  {
    unique: true,
    partialFilterExpression: { apaarId: { $type: "string", $gt: "" } },
  }
);

studentSchema.index(
  { apaarHash: 1 },
  {
    unique: true,
    partialFilterExpression: { apaarHash: { $type: "string", $gt: "" } },
  }
);

export const Student =
  mongoose.models.Student || mongoose.model("Student", studentSchema);
