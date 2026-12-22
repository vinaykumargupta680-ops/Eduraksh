import mongoose from "mongoose";
import { applyCleanJson } from "./schemaOptions.js";

const auditLogSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    timestamp: { type: String, required: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    target: { type: String, required: true },
    details: { type: String, required: true },
    instituteId: { type: String, default: null, index: true },
    studentId: { type: String, default: null, index: true },
    isDemo: { type: Boolean, default: false, index: true },
    auditScope: { type: String, default: null, index: true },
    dataOrigin: { type: String, default: null, index: true },
    sortOrder: { type: Number, default: () => Date.now(), index: true },
  },
  { timestamps: true }
);

applyCleanJson(auditLogSchema, ["sortOrder", "createdAt", "updatedAt"]);

export const AuditLog =
  mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
