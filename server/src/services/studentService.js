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
  isDemo = false,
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
    isDemo: Boolean(isDemo),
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
      (s.isDemo
        ? `${s.name.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@eduraksh.edu.in`
        : "");
    const university = s.university || inst?.university || "";
    const enrollmentNo =
      s.enrollmentNo ||
      (s.isDemo
        ? `${inst?.code || "ER"}/${s.admissionYear || 2024}/${s.id.toUpperCase()}`
        : "");
    const apaarVerification = s.apaarVerification || {
      status: s.apaarId ? "Pending" : "Not Submitted",
      submittedAt: null,
      reviewedAt: null,
      correctionNote: "",
      history: [],
    };
    const institutionVerification = s.institutionVerification || {
      status: apaarVerification.status || (s.apaarId ? "Pending" : "Not Submitted"),
      verifiedBy:
        apaarVerification.status === "Verified" ? "Institution Nodal Cell" : null,
      verifiedAt: apaarVerification.reviewedAt || null,
      note: apaarVerification.correctionNote || "",
    };
    const officialVerification = s.officialVerification || {
      status: "Not Connected (Simulation Only)",
      mode: "SIMULATED",
      provider: "APAAR / NAD Official API (Not Connected)",
      gatewayConfigured: false,
      checkedAt: null,
      note: "Simulated format verification only; official APAAR government API credentials are not configured.",
    };

    return {
      ...s,
      isDemo: Boolean(s.isDemo),
      institutionLinkStatus:
        s.institutionLinkStatus || (s.instituteId ? "linked" : "unlinked"),
      email,
      university,
      enrollmentNo,
      records: recMap.get(s.id) || [],
      documents: docMap.get(s.id) || [],
      verificationRequests: reqMap.get(s.id) || [],
      notifications: notifMap.get(s.id) || [],
      consentHistory: s.consentHistory || [],
      schooling: s.schooling || {},
      backlogs: s.backlogs || [],
      certificates: s.certificates || [],
      security: s.security || { twoFactorEnabled: false, accessActivity: [] },
      recentActivity: s.recentActivity || [],
      apaarVerification,
      institutionVerification,
      officialVerification,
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

export const buildSourceType = (student) => {
  if (student.officialVerification?.status === "Officially Verified") {
    return "Official APAAR API";
  }
  if (student.institutionVerification?.status === "Verified") {
    return student.officialVerification?.status === "Simulated Verified"
      ? "Institution Verified + Demo Sim"
      : "Institution Verified";
  }
  return isValidApaar(student.apaarId)
    ? student.apaarVerification?.status === "Verified"
      ? "Demo / Simulated"
      : "Format Validation"
    : "Format Validation";
};

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Dynamically aggregates document counts across the trailing `monthsBack` calendar months
 * based on MongoDB ISO timestamp fields (no hardcoded static trend arrays).
 */
export function buildMonthlyTrendCounts(items = [], dateExtractor, monthsBack = 5) {
  const now = new Date();
  const buckets = [];
  const keyToBucket = new Map();

  for (let offset = monthsBack - 1; offset >= 0; offset -= 1) {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
    const entry = {
      monthKey: key,
      month: MONTH_NAMES[dt.getUTCMonth()],
      count: 0,
    };
    buckets.push(entry);
    keyToBucket.set(key, entry);
  }

  for (const item of items) {
    const rawDate = dateExtractor(item);
    if (!rawDate) continue;
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = `${parsed.getUTCFullYear()}-${String(parsed.getUTCMonth() + 1).padStart(2, "0")}`;
    const bucket = keyToBucket.get(key);
    if (bucket) {
      bucket.count += 1;
    }
  }

  return buckets;
}
