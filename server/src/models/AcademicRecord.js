import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const academicRecordSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    studentId: { type: String, required: true, index: true },
    semester: { type: String, required: true, trim: true },
    marks: { type: Number, required: true, min: 0, max: 100 },
    sgpa: { type: String, required: true },
    credits: { type: Number, required: true, min: 1 },
    result: { type: String, enum: ["Pass", "Fail", "Pending"], required: true },
    addedAt: { type: String, required: true },
    sortOrder: { type: Number, default: () => Date.now(), index: true },
  },
  { timestamps: true }
);

applyCleanJson(academicRecordSchema, ["sortOrder", "createdAt", "updatedAt"]);

export const AcademicRecord =
  mongoose.models.AcademicRecord ||
  mongoose.model("AcademicRecord", academicRecordSchema);
