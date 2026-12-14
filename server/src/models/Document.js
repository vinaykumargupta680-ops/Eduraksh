import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const documentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    studentId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeLabel: { type: String, required: true },
    uploadedAt: { type: String, required: true },
    status: {
      type: String,
      enum: ["Pending Review", "Verified", "Correction Needed", "Rejected"],
      default: "Pending Review",
    },
    note: { type: String, default: "" },
    lockedByCollege: { type: Boolean, default: false },
    previewText: { type: String, default: "" },
    dataUrl: { type: String, default: "" },
    storagePath: { type: String, default: "" },
    sortOrder: { type: Number, default: () => Date.now(), index: true },
  },
  { timestamps: true }
);

applyCleanJson(documentSchema, [
  "storagePath",
  "sortOrder",
  "createdAt",
  "updatedAt",
]);

export const Document =
  mongoose.models.Document || mongoose.model("Document", documentSchema);
