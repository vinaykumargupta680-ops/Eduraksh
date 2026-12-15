import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const announcementSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true },
    targetInstituteId: { type: String, required: true, index: true },
    targetLabel: { type: String, required: true },
    message: { type: String, required: true },
    sentAt: { type: String, required: true },
    sentBy: { type: String, required: true },
    readCount: { type: Number, default: 0 },
    totalRecipients: { type: Number, default: 0 },
    isDemo: { type: Boolean, default: false, index: true },
    sortOrder: { type: Number, default: () => Date.now(), index: true },
  },
  { timestamps: true }
);

applyCleanJson(announcementSchema, ["sortOrder", "createdAt", "updatedAt"]);

export const Announcement =
  mongoose.models.Announcement ||
  mongoose.model("Announcement", announcementSchema);
