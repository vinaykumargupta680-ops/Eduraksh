import bcrypt from "bcryptjs";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { Announcement } from "../models/Announcement.js";
import { AuditLog } from "../models/AuditLog.js";
import { Department } from "../models/Department.js";
import { Document } from "../models/Document.js";
import { Institution } from "../models/Institution.js";
import { Notification } from "../models/Notification.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import { VerificationHistory } from "../models/VerificationHistory.js";
import { VerificationRequest } from "../models/VerificationRequest.js";
import { VerificationToken } from "../models/VerificationToken.js";
import { createInitialSeedData } from "./seedData.js";

function withDescendingOrder(items) {
  const base = Date.now() - items.length * 10;
  return items.map((item, idx) => ({
    ...item,
    sortOrder: base + (items.length - idx),
  }));
}

function withAscendingOrder(items) {
  const base = Date.now() - items.length * 10;
  return items.map((item, idx) => ({
    ...item,
    sortOrder: base + idx,
  }));
}

export async function insertSeedData() {
  const seed = createInitialSeedData();
  const demoPasswordHash = await bcrypt.hash("demo123", 10);

  await Institution.insertMany(
    withDescendingOrder(seed.institutes).map((i) => ({
      ...i,
      isDemo: true,
      defaultProgramCredits: i.defaultProgramCredits ?? 160,
    }))
  );

  await User.insertMany(
    seed.users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email.toLowerCase(),
      passwordHash: demoPasswordHash,
      role: u.role,
      instituteId: u.instituteId || null,
      studentId: u.studentId || null,
      status: u.status || "Active",
      isDemo: true,
      lastLogin: u.lastLogin || null,
    }))
  );

  await Department.insertMany(withDescendingOrder(seed.departments));

  const studentDocs = [];
  const recordDocs = [];
  const documentDocs = [];
  const requestDocs = [];
  const notificationDocs = [];

  const totalStudents = seed.students.length;
  seed.students.forEach((s, idx) => {
    const {
      records = [],
      documents = [],
      verificationRequests = [],
      notifications = [],
      ...studentCore
    } = s;

    studentDocs.push({
      ...studentCore,
      isDemo: true,
      requiredCredits: studentCore.requiredCredits ?? 160,
      consentGiven: studentCore.consentGiven ?? true,
      institutionLinkStatus: "linked",
      institutionVerification: {
        status: studentCore.apaarVerification?.status || "Pending",
        verifiedBy:
          studentCore.apaarVerification?.status === "Verified"
            ? "Demo Institute Review"
            : null,
        verifiedAt: studentCore.apaarVerification?.reviewedAt || null,
        note: studentCore.apaarVerification?.correctionNote || "",
      },
      officialVerification: {
        status: "Not Connected (Simulation Only)",
        mode: "SIMULATED",
        provider: "APAAR / NAD Official API (Not Connected)",
        gatewayConfigured: false,
        checkedAt: null,
        note: "Demo seed record — official APAAR gateway is not connected.",
      },
      sortOrder: Date.now() - idx,
    });

    recordDocs.push(
      ...withAscendingOrder(records).map((r) => ({
        ...r,
        studentId: s.id,
      }))
    );

    documentDocs.push(
      ...withDescendingOrder(documents).map((d) => ({
        ...d,
        studentId: s.id,
      }))
    );

    requestDocs.push(
      ...withDescendingOrder(verificationRequests).map((vr) => ({
        ...vr,
        studentId: s.id,
      }))
    );

    notificationDocs.push(
      ...withDescendingOrder(notifications).map((n) => ({
        ...n,
        studentId: s.id,
      }))
    );
  });

  if (studentDocs.length) {
    // Preserve exact order where stu-1 is first (highest sortOrder)
    const now = Date.now();
    await Student.insertMany(
      studentDocs.map((s, i) => ({
        ...s,
        sortOrder: now + (totalStudents - i),
      }))
    );
  }
  if (recordDocs.length) await AcademicRecord.insertMany(recordDocs);
  if (documentDocs.length) await Document.insertMany(documentDocs);
  if (requestDocs.length) await VerificationRequest.insertMany(requestDocs);
  if (notificationDocs.length) await Notification.insertMany(notificationDocs);

  await VerificationToken.insertMany(
    withDescendingOrder(seed.verificationTokens)
  );
  await VerificationHistory.insertMany(
    withDescendingOrder(seed.verificationHistory)
  );
  await AuditLog.insertMany(
    withDescendingOrder(seed.auditLogs).map((l) => ({ ...l, isDemo: true }))
  );
  await Announcement.insertMany(
    withDescendingOrder(seed.announcements).map((a) => ({ ...a, isDemo: true }))
  );
}

/**
 * Safely marks seeded fictional demo IDs with `isDemo: true` without deleting or
 * overwriting any real registered accounts or records.
 */
export async function tagSeededDemoRecords() {
  const seed = createInitialSeedData();
  const userIds = seed.users.map((u) => u.id);
  const instIds = seed.institutes.map((i) => i.id);
  const stuIds = seed.students.map((s) => s.id);
  const logIds = seed.auditLogs.map((l) => l.id);
  const annIds = seed.announcements.map((a) => a.id);

  await Promise.all([
    User.updateMany({ id: { $in: userIds }, isDemo: { $ne: true } }, { $set: { isDemo: true } }),
    Institution.updateMany({ id: { $in: instIds }, isDemo: { $ne: true } }, { $set: { isDemo: true } }),
    Institution.updateMany(
      { id: { $in: instIds }, $or: [{ defaultProgramCredits: null }, { defaultProgramCredits: { $exists: false } }] },
      { $set: { defaultProgramCredits: 160 } }
    ),
    Student.updateMany({ id: { $in: stuIds }, isDemo: { $ne: true } }, { $set: { isDemo: true } }),
    Student.updateMany(
      { id: { $in: stuIds }, $or: [{ requiredCredits: null }, { requiredCredits: { $exists: false } }] },
      { $set: { requiredCredits: 160 } }
    ),
    AuditLog.updateMany({ id: { $in: logIds }, isDemo: { $ne: true } }, { $set: { isDemo: true } }),
    Announcement.updateMany({ id: { $in: annIds }, isDemo: { $ne: true } }, { $set: { isDemo: true } }),
  ]);

  await Promise.all([
    User.updateMany({ id: { $nin: userIds }, isDemo: { $exists: false } }, { $set: { isDemo: false } }),
    Institution.updateMany({ id: { $nin: instIds }, isDemo: { $exists: false } }, { $set: { isDemo: false } }),
    Student.updateMany({ id: { $nin: stuIds }, isDemo: { $exists: false } }, { $set: { isDemo: false } }),
    AuditLog.updateMany({ id: { $nin: logIds }, isDemo: { $exists: false } }, { $set: { isDemo: false } }),
    Announcement.updateMany({ id: { $nin: annIds }, isDemo: { $exists: false } }, { $set: { isDemo: false } }),
  ]);
}

/**
 * Cleans auto-populated demo defaults (inst-1 / Delhi Technical University / B.Tech /
 * BITS-DEL enrollment / automatic consent) from pre-fix real self-registered students
 * who still have zero records, zero documents, and no submitted APAAR verification.
 */
export async function repairLeakedDemoDefaults() {
  const candidates = await Student.find({
    isDemo: false,
    instituteId: "inst-1",
    enrollmentNo: /^BITS-DEL\//,
    $or: [{ apaarId: "" }, { apaarId: { $exists: false } }, { apaarId: null }],
  }).lean();

  for (const s of candidates) {
    const apaarStatus = s.apaarVerification?.status || "Not Submitted";
    if (apaarStatus !== "Not Submitted") continue;
    const [recCount, docCount] = await Promise.all([
      AcademicRecord.countDocuments({ studentId: s.id }),
      Document.countDocuments({ studentId: s.id }),
    ]);
    if (recCount > 0 || docCount > 0) continue;

    const patch = {
      instituteId: null,
      pendingInstituteId: null,
      institutionLinkStatus: "unlinked",
      enrollmentNo: "",
      consentGiven: false,
    };
    if (s.university === "Delhi Technical University") patch.university = "";
    if (s.course === "B.Tech") patch.course = "";
    if (s.branch === "Computer Science & Engineering") patch.branch = "";

    await Promise.all([
      Student.updateOne({ id: s.id }, { $set: patch }),
      User.updateMany({ studentId: s.id, isDemo: false }, { $set: { instituteId: null } }),
    ]);
  }

  // Ensure non-demo students without active institute linking + verification cannot retain consentGiven=true
  await Student.updateMany(
    {
      isDemo: false,
      consentGiven: true,
      $or: [
        { instituteId: null },
        { instituteId: "" },
        { institutionLinkStatus: { $ne: "linked" } },
        {
          $and: [
            { "institutionVerification.status": { $ne: "Verified" } },
            { "apaarVerification.status": { $ne: "Verified" } },
          ],
        },
      ],
    },
    { $set: { consentGiven: false } }
  );
}

export async function seedIfEmpty() {
  const existingUsers = await User.countDocuments();
  if (existingUsers === 0) {
    await insertSeedData();
    return true;
  }
  return false;
}

export async function resetDatabase() {
  await Promise.all([
    Announcement.deleteMany({}),
    AuditLog.deleteMany({}),
    VerificationHistory.deleteMany({}),
    VerificationToken.deleteMany({}),
    Notification.deleteMany({}),
    VerificationRequest.deleteMany({}),
    Document.deleteMany({}),
    AcademicRecord.deleteMany({}),
    Student.deleteMany({}),
    Department.deleteMany({}),
    User.deleteMany({}),
    Institution.deleteMany({}),
  ]);
  await insertSeedData();
}
