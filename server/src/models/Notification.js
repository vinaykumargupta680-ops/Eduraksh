import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const notificationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    studentId: { type: String, required: true, index: true },
    category: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    timestamp: { type: String, required: true },
    read: { type: Boolean, default: false },
    sortOrder: { type: Number, default: () => Date.now(), index: true },
  },
  { timestamps: true }
);

applyCleanJson(notificationSchema, ["sortOrder", "createdAt", "updatedAt"]);

export const Notification =
  mongoose.models.Notification ||
  mongoose.model("Notification", notificationSchema);
