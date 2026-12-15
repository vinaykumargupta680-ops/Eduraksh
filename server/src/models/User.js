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
    passwordHash: { type: String, required: true },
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

applyCleanJson(userSchema, ["passwordHash", "createdAt", "updatedAt"]);

export const User = mongoose.models.User || mongoose.model("User", userSchema);
