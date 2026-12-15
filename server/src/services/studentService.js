import { AcademicRecord } from "../models/AcademicRecord.js";
import { AuditLog } from "../models/AuditLog.js";
import { Document } from "../models/Document.js";
import { Institution } from "../models/Institution.js";
import { Notification } from "../models/Notification.js";
import { Student } from "../models/Student.js";
import { VerificationRequest } from "../models/VerificationRequest.js";
import { createId, isValidApaar } from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

export const stripMongoMeta = (doc) => {
  if (!doc) return null;
  const copy = { ...doc };
  delete copy._id;
  delete copy.__v;
  delete copy.sortOrder;
  delete copy.createdAt;
  delete copy.updatedAt;
  delete copy.passwordHash;
  delete copy.storagePath;
  return copy;
};

export async function appendAuditLog({
  actorName,
  actorRole,
  action,
  target,
  details,
  instituteId = null,
  studentId = null,
}) {
  const entry = {
    id: createId("log"),
    timestamp: new Date().toISOString(),
    actorName,
    actorRole,
    action,
    target,
    details,
    instituteId,
    studentId,
    sortOrder: Date.now(),
  };
  await AuditLog.create(entry);
  return stripMongoMeta(entry);
}

export async function hydrateStudents(studentDocs, instituteMap) {
  if (!studentDocs.length) return [];
  const studentIds = studentDocs.map((s) => s.id);

  const [records, documents, requests, notifications] = await Promise.all([
    AcademicRecord.find({ studentId: { $in: studentIds } })
      .sort({ sortOrder: 1 })
      .lean(),
    Document.find({ studentId: { $in: studentIds } })
      .sort({ sortOrder: -1 })
      .lean(),
    VerificationRequest.find({ studentId: { $in: studentIds } })
      .sort({ sortOrder: -1 })
      .lean(),
    Notification.find({ studentId: { $in: studentIds } })
      .sort({ sortOrder: -1 })
      .lean(),
  ]);

  const groupBy = (items) => {
    const map = new Map();
    for (const item of items) {
      const clean = stripMongoMeta(item);
      if (!map.has(clean.studentId)) map.set(clean.studentId, []);
      map.get(clean.studentId).push(clean);
    }
    return map;
  };

  const recMap = groupBy(records);
  const docMap = groupBy(documents);
  const reqMap = groupBy(requests);
  const notifMap = groupBy(notifications);

  return studentDocs.map((raw) => {
    const s = stripMongoMeta(raw);
    const inst = instituteMap?.get(s.instituteId);
    const email =
      s.email ||
      `${s.name.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@eduraksh.edu.in`;
    const university = s.university || inst?.university || "Affiliated University";
    const enrollmentNo =
      s.enrollmentNo ||
      `${inst?.code || "ER"}/${s.admissionYear || 2024}/${s.id.toUpperCase()}`;

    return {
      ...s,
      email,
      university,
      enrollmentNo,
      records: recMap.get(s.id) || [],
      documents: docMap.get(s.id) || [],
      verificationRequests: reqMap.get(s.id) || [],
      notifications: notifMap.get(s.id) || [],
      consentHistory: s.consentHistory || [],
      schooling: s.schooling || {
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
      },
      backlogs: s.backlogs || [],
      certificates: s.certificates || [],
      security: s.security || { twoFactorEnabled: false, accessActivity: [] },
      recentActivity: s.recentActivity || [],
      apaarVerification: s.apaarVerification || {
        status: s.apaarId ? "Pending" : "Not Submitted",
        submittedAt: null,
        reviewedAt: null,
        correctionNote: "",
        history: [],
      },
    };
  });
}

export async function findStudentOrThrow(studentId) {
  const studentDoc = await Student.findOne({ id: studentId }).lean();
  if (!studentDoc) {
    throw new HttpError(404, "Student not found");
  }
  const instDoc = await Institution.findOne({ id: studentDoc.instituteId }).lean();
  const inst = stripMongoMeta(instDoc);
  const instMap = new Map(inst ? [[inst.id, inst]] : []);
  const [hydrated] = await hydrateStudents([studentDoc], instMap);
  return { student: hydrated, institute: inst };
}

export async function pushStudentActivity(
  studentId,
  { title, detail, type = "profile" }
) {
  await Student.updateOne(
    { id: studentId },
    {
      $push: {
        recentActivity: {
          $each: [
            {
              id: createId("ra"),
              timestamp: new Date().toISOString(),
              title,
              detail,
              type,
            },
          ],
          $position: 0,
          $slice: 50,
        },
      },
    }
  );
}

export async function pushStudentAccessActivity(
  studentId,
  { device, location, status }
) {
  await Student.updateOne(
    { id: studentId },
    {
      $push: {
        "security.accessActivity": {
          $each: [
            {
              id: createId("act"),
              device,
              location,
              timestamp: new Date().toISOString(),
              status,
            },
          ],
          $position: 0,
          $slice: 50,
        },
      },
    }
  );
}

export const buildSourceType = (student) =>
  isValidApaar(student.apaarId)
    ? student.apaarVerification?.status === "Verified"
      ? "Demo / Simulated"
      : "Format Validation"
    : "Format Validation";
