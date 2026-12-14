import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const studentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    instituteId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    apaarId: { type: String, default: "", index: true },
    dob: { type: String, default: "" },
    gender: { type: String, default: "" },
    mobile: { type: String, default: "" },
    email: { type: String, default: "" },
    university: { type: String, default: "" },
    enrollmentNo: { type: String, default: "" },
    course: { type: String, default: "" },
    branch: { type: String, default: "" },
    admissionYear: { type: Number, default: 2024 },
    photoUrl: { type: String, default: "" },
    status: { type: String, default: "Active" },
    recordStatus: {
      type: String,
      enum: ["Active", "Restricted", "Inactive"],
      default: "Active",
    },
    duplicateFlag: { type: Boolean, default: false },
    consentGiven: { type: Boolean, default: true },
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
    schooling: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        class10: {
          board: "CBSE",
          school: "Demo Senior Secondary School",
          year: 2021,
          score: "—",
          certificateNo: "DEMO-X",
        },
        class12: {
          board: "CBSE",
          school: "Demo Senior Secondary School",
          year: 2023,
          score: "—",
          certificateNo: "DEMO-XII",
        },
      }),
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

export const Student =
  mongoose.models.Student || mongoose.model("Student", studentSchema);
