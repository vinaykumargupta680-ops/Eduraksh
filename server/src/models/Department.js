import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const departmentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    instituteId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    hod: { type: String, required: true, trim: true },
    coordinatorEmail: { type: String, default: "" },
    facultyCount: { type: Number, default: 8, min: 1 },
    programs: { type: [String], default: [] },
    requiredCredits: { type: Number, default: null },
    sortOrder: { type: Number, default: () => Date.now(), index: true },
  },
  { timestamps: true }
);

applyCleanJson(departmentSchema, ["sortOrder", "createdAt", "updatedAt"]);

export const Department =
  mongoose.models.Department || mongoose.model("Department", departmentSchema);
