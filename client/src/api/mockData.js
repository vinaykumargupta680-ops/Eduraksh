import { calculateSgpa, deriveResult, isValidApaar } from "../utils/apaar.js";

const STORAGE_KEY = "vidyasatya_apaar_store_v1";

const initialSeedData = () => ({
  users: [
    {
      id: "usr-inst-1",
      name: "Dr. Rajeshwar Rao",
      email: "institute@vidyasatya.edu.in",
      password: "demo123",
      role: "institute",
      instituteId: "inst-1",
      status: "Active",
      lastLogin: "2026-12-13T08:45:00.000Z",
    },
    {
      id: "usr-inst-3",
      name: "Prof. Meenakshi Deshmukh",
      email: "pending@vidyasatya.edu.in",
      password: "demo123",
      role: "institute",
      instituteId: "inst-3",
      status: "Active",
      lastLogin: "2026-12-12T16:15:00.000Z",
    },
    {
      id: "usr-stu-1",
      name: "Aarav Sharma",
      email: "aarav.sharma@vidyasatya.edu.in",
      password: "demo123",
      role: "student",
      studentId: "stu-1",
      instituteId: "inst-1",
      status: "Active",
      lastLogin: "2026-12-13T07:30:00.000Z",
    },
    {
      id: "usr-aicte-1",
      name: "Smt. Kavita Krishnan",
      email: "aicte@vidyasatya.edu.in",
      password: "demo123",
      role: "aicte",
      status: "Active",
      lastLogin: "2026-12-13T09:00:00.000Z",
    },
    {
      id: "usr-admin-1",
      name: "Vikramaditya Sen",
      email: "admin@vidyasatya.edu.in",
      password: "demo123",
      role: "admin",
      status: "Active",
      lastLogin: "2026-12-13T09:10:00.000Z",
    },
  ],
  institutes: [
    {
      id: "inst-1",
      name: "Bharat Institute of Technology & Sciences",
      code: "BITS-DEL",
      aisheCode: "C-90124",
      city: "New Delhi",
      state: "Delhi",
      university: "Delhi Technical University",
      status: "approved",
      submittedAt: "2026-10-12",
      approvedAt: "2026-10-15",
    },
    {
      id: "inst-2",
      name: "Narmada Institute of Engineering & Research",
      code: "NIER-MP",
      aisheCode: "C-90451",
      city: "Bhopal",
      state: "Madhya Pradesh",
      university: "RGPV Bhopal",
      status: "approved",
      submittedAt: "2026-10-18",
      approvedAt: "2026-10-22",
    },
    {
      id: "inst-3",
      name: "Deccan College of Computing & Design",
      code: "DCCD-MH",
      aisheCode: "C-90882",
      city: "Pune",
      state: "Maharashtra",
      university: "Savitribai Phule Pune University",
      status: "pending",
      submittedAt: "2026-12-10",
      approvedAt: null,
    },
    {
      id: "inst-4",
      name: "Cauvery Institute of Applied Sciences",
      code: "CIAS-KA",
      aisheCode: "C-91003",
      city: "Bengaluru",
      state: "Karnataka",
      university: "VTU Belagavi",
      status: "pending",
      submittedAt: "2026-12-11",
      approvedAt: null,
    },
    {
      id: "inst-5",
      name: "Eastern Gateway Technical Campus",
      code: "EGTC-WB",
      aisheCode: "C-90319",
      city: "Kolkata",
      state: "West Bengal",
      university: "MAKAUT",
      status: "rejected",
      submittedAt: "2026-11-04",
      approvedAt: null,
      rejectionReason: "Incomplete AISHE accreditation annexure",
    },
  ],
  students: [
    {
      id: "stu-1",
      instituteId: "inst-1",
      name: "Aarav Sharma",
      apaarId: "901234567890",
      dob: "2004-08-15",
      course: "B.Tech",
      branch: "Computer Science & Engineering",
      admissionYear: 2023,
      status: "Verified",
      consentGiven: true,
      records: [
        {
          id: "rec-101",
          semester: "Semester 1",
          marks: 86,
          sgpa: "8.60",
          credits: 22,
          result: "Pass",
          addedAt: "2024-01-12T10:00:00.000Z",
        },
        {
          id: "rec-102",
          semester: "Semester 2",
          marks: 89,
          sgpa: "8.90",
          credits: 24,
          result: "Pass",
          addedAt: "2024-06-20T10:00:00.000Z",
        },
        {
          id: "rec-103",
          semester: "Semester 3",
          marks: 91,
          sgpa: "9.10",
          credits: 24,
          result: "Pass",
          addedAt: "2025-01-15T10:00:00.000Z",
        },
      ],
    },
    {
      id: "stu-2",
      instituteId: "inst-1",
      name: "Priya Nair",
      apaarId: "812345678901",
      dob: "2004-03-22",
      course: "B.Tech",
      branch: "Electronics & Communication",
      admissionYear: 2023,
      status: "Verified",
      consentGiven: true,
      records: [
        {
          id: "rec-201",
          semester: "Semester 1",
          marks: 84,
          sgpa: "8.40",
          credits: 22,
          result: "Pass",
          addedAt: "2024-01-14T11:30:00.000Z",
        },
        {
          id: "rec-202",
          semester: "Semester 2",
          marks: 88,
          sgpa: "8.80",
          credits: 23,
          result: "Pass",
          addedAt: "2024-06-22T11:30:00.000Z",
        },
      ],
    },
    {
      id: "stu-3",
      instituteId: "inst-1",
      name: "Rohan Kulkarni",
      apaarId: "723456789012",
      dob: "2003-11-09",
      course: "M.Tech",
      branch: "Artificial Intelligence & ML",
      admissionYear: 2024,
      status: "Active",
      consentGiven: true,
      records: [
        {
          id: "rec-301",
          semester: "Semester 1",
          marks: 92,
          sgpa: "9.20",
          credits: 20,
          result: "Pass",
          addedAt: "2025-01-18T09:15:00.000Z",
        },
      ],
    },
    {
      id: "stu-4",
      instituteId: "inst-1",
      name: "Ananya Verma",
      apaarId: "634567890123",
      dob: "2005-01-27",
      course: "BCA",
      branch: "Cloud & Cyber Security",
      admissionYear: 2024,
      status: "Active",
      consentGiven: true,
      records: [
        {
          id: "rec-401",
          semester: "Semester 1",
          marks: 79,
          sgpa: "7.90",
          credits: 20,
          result: "Pass",
          addedAt: "2025-01-20T14:20:00.000Z",
        },
      ],
    },
    {
      id: "stu-5",
      instituteId: "inst-2",
      name: "Kabir Malhotra",
      apaarId: "545678901234",
      dob: "2003-07-04",
      course: "B.Tech",
      branch: "Mechanical Engineering",
      admissionYear: 2022,
      status: "Verified",
      consentGiven: true,
      records: [
        {
          id: "rec-501",
          semester: "Semester 1",
          marks: 77,
          sgpa: "7.70",
          credits: 22,
          result: "Pass",
          addedAt: "2023-01-10T10:00:00.000Z",
        },
        {
          id: "rec-502",
          semester: "Semester 2",
          marks: 81,
          sgpa: "8.10",
          credits: 22,
          result: "Pass",
          addedAt: "2023-06-15T10:00:00.000Z",
        },
      ],
    },
    {
      id: "stu-6",
      instituteId: "inst-1",
      name: "Sneha Iyer",
      apaarId: "456789012345",
      dob: "2004-12-19",
      course: "B.Tech",
      branch: "Data Science",
      admissionYear: 2023,
      status: "Consent Off",
      consentGiven: false,
      records: [
        {
          id: "rec-601",
          semester: "Semester 1",
          marks: 85,
          sgpa: "8.50",
          credits: 22,
          result: "Pass",
          addedAt: "2024-01-16T10:00:00.000Z",
        },
      ],
    },
    {
      id: "stu-7",
      instituteId: "inst-3",
      name: "Siddharth Joshi",
      apaarId: "367890123456",
      dob: "2005-05-11",
      course: "B.Des",
      branch: "Human-Computer Interaction",
      admissionYear: 2024,
      status: "Active",
      consentGiven: true,
      records: [
        {
          id: "rec-701",
          semester: "Semester 1",
          marks: 88,
          sgpa: "8.80",
          credits: 20,
          result: "Pass",
          addedAt: "2025-01-21T10:00:00.000Z",
        },
      ],
    },
  ],
  verificationTokens: [
    {
      token: "demo-valid-token",
      studentId: "stu-1",
      createdAt: "2026-12-13T08:00:00.000Z",
      expiresAt: "2027-12-31T23:59:59.000Z",
      revoked: false,
    },
    {
      token: "verify-priya-2026",
      studentId: "stu-2",
      createdAt: "2026-12-12T10:30:00.000Z",
      expiresAt: "2027-12-31T23:59:59.000Z",
      revoked: false,
    },
    {
      token: "expired-token",
      studentId: "stu-1",
      createdAt: "2026-01-01T08:00:00.000Z",
      expiresAt: "2026-02-01T08:00:00.000Z",
      revoked: true,
    },
  ],
  verificationHistory: [
    {
      id: "vh-1",
      studentId: "stu-1",
      token: "demo-valid-token",
      verifiedAt: "2026-12-13T08:30:00.000Z",
      verifierLabel: "Public QR Scanner (Employer Portal)",
      outcome: "Verified",
    },
    {
      id: "vh-2",
      studentId: "stu-1",
      token: "demo-valid-token",
      verifiedAt: "2026-12-11T14:15:00.000Z",
      verifierLabel: "Scholarship Verification Desk",
      outcome: "Verified",
    },
    {
      id: "vh-3",
      studentId: "stu-2",
      token: "verify-priya-2026",
      verifiedAt: "2026-12-12T11:10:00.000Z",
      verifierLabel: "Internship Background Check",
      outcome: "Verified",
    },
  ],
  auditLogs: [
    {
      id: "log-1",
      timestamp: "2026-12-13T09:05:00.000Z",
      actorName: "Smt. Kavita Krishnan",
      actorRole: "AICTE",
      action: "QUEUE_REVIEW",
      target: "Deccan College of Computing & Design",
      details: "Pending institutional accreditation verification",
    },
    {
      id: "log-2",
      timestamp: "2026-12-13T08:45:00.000Z",
      actorName: "Dr. Rajeshwar Rao",
      actorRole: "Institute",
      action: "QR_GENERATED",
      target: "Aarav Sharma (XXXX-XXXX-7890)",
      details: "Issued verification token demo-valid-token",
    },
    {
      id: "log-3",
      timestamp: "2026-12-13T08:30:00.000Z",
      actorName: "Public Verifier",
      actorRole: "Verifier",
      action: "VERIFY_SUCCESS",
      target: "Aarav Sharma (XXXX-XXXX-7890)",
      details: "Credential verified with student consent",
    },
    {
      id: "log-4",
      timestamp: "2026-12-12T16:20:00.000Z",
      actorName: "Sneha Iyer",
      actorRole: "Student",
      action: "CONSENT_UPDATED",
      target: "APAAR Consent Sharing",
      details: "Student toggled sharing consent to OFF",
    },
    {
      id: "log-5",
      timestamp: "2026-12-12T11:10:00.000Z",
      actorName: "Dr. Rajeshwar Rao",
      actorRole: "Institute",
      action: "RECORD_ADDED",
      target: "Priya Nair (XXXX-XXXX-8901)",
      details: "Added Semester 2 academic record (SGPA 8.80)",
    },
  ],
});

const delay = (ms = 260) => new Promise((resolve) => setTimeout(resolve, ms));

const readStore = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = initialSeedData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw);
  } catch {
    return initialSeedData();
  }
};

const writeStore = (data) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
};

const stripPassword = ({ password: _password, ...rest }) => rest;

const buildSafeSessionUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  instituteId: user.instituteId || null,
  studentId: user.studentId || null,
});

const appendAuditLog = (store, { actorName, actorRole, action, target, details }) => {
  store.auditLogs.unshift({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actorName,
    actorRole,
    action,
    target,
    details,
  });
};

export const demoCredentialsList = [
  {
    role: "institute",
    label: "Institute Admin (Approved)",
    email: "institute@vidyasatya.edu.in",
    password: "demo123",
    description: "Manage students, CSV bulk import, records & QR generation",
  },
  {
    role: "student",
    label: "Student Portal",
    email: "aarav.sharma@vidyasatya.edu.in",
    password: "demo123",
    description: "View APAAR profile, marksheets, consent toggle & QR",
  },
  {
    role: "aicte",
    label: "AICTE Officer",
    email: "aicte@vidyasatya.edu.in",
    password: "demo123",
    description: "Approve/reject institute queue & view state reports",
  },
  {
    role: "admin",
    label: "Platform Admin",
    email: "admin@vidyasatya.edu.in",
    password: "demo123",
    description: "Manage users, institutes, system stats & audit logs",
  },
  {
    role: "institute",
    label: "Pending Institute (Demo Story)",
    email: "pending@vidyasatya.edu.in",
    password: "demo123",
    description: "Starts Pending until AICTE Officer approves it",
  },
];

export const mockService = {
  resetDemo() {
    const seed = initialSeedData();
    writeStore(seed);
    return seed;
  },

  async login(email, password) {
    await delay(350);
    const store = readStore();
    const normalized = String(email || "").trim().toLowerCase();
    const user = store.users.find(
      (u) => u.email.toLowerCase() === normalized && u.password === password
    );

    if (!user) {
      const error = new Error("Invalid email or password. Try one of the Demo credentials.");
      error.status = 401;
      throw error;
    }

    if (user.status === "Suspended") {
      const error = new Error("This account has been suspended by Platform Admin.");
      error.status = 403;
      throw error;
    }

    user.lastLogin = new Date().toISOString();
    appendAuditLog(store, {
      actorName: user.name,
      actorRole: user.role.toUpperCase(),
      action: "USER_LOGIN",
      target: user.email,
      details: `Signed into ${user.role} workspace`,
    });
    writeStore(store);

    const safeUser = buildSafeSessionUser(user);
    const token = `mock-jwt-${user.role}-${Date.now()}`;
    return { token, user: safeUser };
  },

  async register({ name, email, password, role = "student" }) {
    await delay(350);
    const store = readStore();
    const normalized = String(email || "").trim().toLowerCase();

    if (!name || !normalized || !password || password.length < 4) {
      throw new Error("Please enter full name, valid email, and password (min 4 chars)");
    }

    if (store.users.some((u) => u.email.toLowerCase() === normalized)) {
      throw new Error("An account with this email already exists");
    }

    const allowedRole = ["student", "institute"].includes(role) ? role : "student";
    const newUser = {
      id: `usr-${Date.now()}`,
      name: name.trim(),
      email: normalized,
      password,
      role: allowedRole,
      instituteId: allowedRole === "institute" ? "inst-1" : null,
      studentId: allowedRole === "student" ? "stu-1" : null,
      status: "Active",
      lastLogin: new Date().toISOString(),
    };

    store.users.unshift(newUser);
    appendAuditLog(store, {
      actorName: newUser.name,
      actorRole: allowedRole.toUpperCase(),
      action: "USER_REGISTERED",
      target: newUser.email,
      details: `Created new ${allowedRole} account via Login portal`,
    });
    writeStore(store);

    return {
      token: `mock-jwt-${allowedRole}-${Date.now()}`,
      user: buildSafeSessionUser(newUser),
    };
  },

  async getInstituteDashboardData(instituteId) {
    await delay(250);
    const store = readStore();
    const institute = store.institutes.find((i) => i.id === instituteId) || store.institutes[0];
    const students = store.students
      .filter((s) => s.instituteId === institute.id)
      .map((s) => ({
        ...s,
        instituteName: institute.name,
      }));
    const recordsCount = students.reduce((acc, s) => acc + (s.records?.length || 0), 0);
    const studentIds = new Set(students.map((s) => s.id));
    const verificationsCount = store.verificationHistory.filter((v) =>
      studentIds.has(v.studentId)
    ).length;

    return {
      institute,
      students,
      stats: {
        totalStudents: students.length,
        recordsAdded: recordsCount,
        verificationsDone: verificationsCount,
      },
    };
  },

  async addStudent(payload, actor) {
    await delay(300);
    const store = readStore();
    const apaar = String(payload.apaarId || "").trim();

    if (!isValidApaar(apaar)) {
      const err = new Error("APAAR ID must be exactly 12 digits");
      err.status = 400;
      throw err;
    }

    const exists = store.students.some((s) => s.apaarId === apaar);
    if (exists) {
      const err = new Error("Ye APAAR ID pehle se registered hai");
      err.status = 409;
      throw err;
    }

    const targetInstituteId = payload.instituteId || actor?.instituteId || "inst-1";
    const institute = store.institutes.find((i) => i.id === targetInstituteId);
    if (institute && institute.status !== "approved") {
      const err = new Error(
        `Institute "${institute.name}" is ${institute.status}. AICTE approval is required before enrolling students.`
      );
      err.status = 403;
      throw err;
    }

    const newStudent = {
      id: `stu-${Date.now()}`,
      instituteId: targetInstituteId,
      name: payload.name.trim(),
      apaarId: apaar,
      dob: payload.dob,
      course: payload.course.trim(),
      branch: payload.branch.trim(),
      admissionYear: Number(payload.admissionYear),
      status: "Active",
      consentGiven: true,
      records: [],
    };

    store.students.unshift(newStudent);
    appendAuditLog(store, {
      actorName: actor?.name || "Institute Admin",
      actorRole: "Institute",
      action: "STUDENT_ADDED",
      target: `${newStudent.name} (XXXX-XXXX-${apaar.slice(-4)})`,
      details: `Enrolled in ${newStudent.course} - ${newStudent.branch}`,
    });
    writeStore(store);

    return {
      ...newStudent,
      instituteName: institute?.name || "Registered Institute",
    };
  },

  async bulkAddStudents(rows, actor) {
    await delay(400);
    const store = readStore();
    const targetInstituteId = actor?.instituteId || "inst-1";
    const institute = store.institutes.find((i) => i.id === targetInstituteId);

    if (institute && institute.status !== "approved") {
      const err = new Error(
        `Institute "${institute.name}" is ${institute.status}. AICTE approval is required for bulk upload.`
      );
      err.status = 403;
      throw err;
    }

    const added = [];
    const skipped = [];

    for (const row of rows) {
      const apaar = String(row.apaarId || "").trim();
      if (!row.name || !isValidApaar(apaar)) {
        skipped.push({ ...row, reason: "Invalid name or 12-digit APAAR ID" });
        continue;
      }
      if (store.students.some((s) => s.apaarId === apaar)) {
        skipped.push({ ...row, reason: "Ye APAAR ID pehle se registered hai" });
        continue;
      }
      const student = {
        id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        instituteId: targetInstituteId,
        name: row.name.trim(),
        apaarId: apaar,
        dob: row.dob || "2004-01-01",
        course: (row.course || "B.Tech").trim(),
        branch: (row.branch || "Computer Science").trim(),
        admissionYear: Number(row.admissionYear) || 2024,
        status: "Active",
        consentGiven: true,
        records: [],
      };
      store.students.unshift(student);
      added.push(student);
    }

    if (added.length > 0) {
      appendAuditLog(store, {
        actorName: actor?.name || "Institute Admin",
        actorRole: "Institute",
        action: "BULK_UPLOAD",
        target: `${added.length} students imported`,
        details: `CSV upload at ${institute?.code || targetInstituteId} (${skipped.length} skipped)`,
      });
      writeStore(store);
    }

    return { added, skipped };
  },

  async getStudentById(studentId) {
    await delay(220);
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) {
      const err = new Error("Student not found");
      err.status = 404;
      throw err;
    }
    const institute = store.institutes.find((i) => i.id === student.instituteId);
    const activeToken = store.verificationTokens.find(
      (t) => t.studentId === student.id && !t.revoked && new Date(t.expiresAt) > new Date()
    );
    const history = store.verificationHistory.filter((v) => v.studentId === student.id);

    return {
      ...student,
      instituteName: institute?.name || "Unknown Institute",
      instituteStatus: institute?.status || "approved",
      activeToken: activeToken?.token || null,
      verificationHistory: history,
    };
  },

  async addRecord(studentId, recordPayload, actor) {
    await delay(280);
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) {
      const err = new Error("Student not found");
      err.status = 404;
      throw err;
    }

    const marksNum = Number(recordPayload.marks);
    const creditsNum = Number(recordPayload.credits);
    if (Number.isNaN(marksNum) || marksNum < 0 || marksNum > 100) {
      throw new Error("Marks must be between 0 and 100");
    }
    if (Number.isNaN(creditsNum) || creditsNum <= 0) {
      throw new Error("Credits must be a positive number");
    }

    const newRecord = {
      id: `rec-${Date.now()}`,
      semester: recordPayload.semester.trim(),
      marks: marksNum,
      sgpa: recordPayload.sgpa ? Number(recordPayload.sgpa).toFixed(2) : calculateSgpa(marksNum),
      credits: creditsNum,
      result: deriveResult(marksNum),
      addedAt: new Date().toISOString(),
    };

    student.records = [...(student.records || []), newRecord];
    appendAuditLog(store, {
      actorName: actor?.name || "Institute Admin",
      actorRole: actor?.role || "Institute",
      action: "RECORD_ADDED",
      target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
      details: `Added ${newRecord.semester}: ${newRecord.marks}% (SGPA ${newRecord.sgpa}, ${newRecord.credits} credits)`,
    });
    writeStore(store);

    return newRecord;
  },

  async generateVerificationToken(studentId, actor) {
    await delay(300);
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) {
      throw new Error("Student not found");
    }

    const token = `vs-${student.id.replace("stu-", "")}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

    const tokenEntry = {
      token,
      studentId: student.id,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      revoked: false,
    };

    store.verificationTokens.unshift(tokenEntry);
    appendAuditLog(store, {
      actorName: actor?.name || "System",
      actorRole: actor?.role || "Institute",
      action: "QR_GENERATED",
      target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
      details: `Generated verification token ${token}`,
    });
    writeStore(store);

    return tokenEntry;
  },

  async verifyToken(token, { recordHistory = true } = {}) {
    await delay(450);
    const store = readStore();
    const tokenRecord = store.verificationTokens.find((t) => t.token === token);

    if (!tokenRecord) {
      const err = new Error("Verification Failed: Invalid or expired link");
      err.status = 404;
      throw err;
    }

    if (tokenRecord.revoked || new Date(tokenRecord.expiresAt) < new Date()) {
      const err = new Error("Verification Failed: Invalid or expired link");
      err.status = 410;
      throw err;
    }

    const student = store.students.find((s) => s.id === tokenRecord.studentId);
    if (!student) {
      const err = new Error("Verification Failed: Invalid or expired link");
      err.status = 404;
      throw err;
    }

    const institute = store.institutes.find((i) => i.id === student.instituteId);
    if (institute && institute.status !== "approved") {
      const err = new Error("Verification Failed: Institute accreditation is not active");
      err.status = 403;
      throw err;
    }

    if (!student.consentGiven) {
      if (recordHistory) {
        store.verificationHistory.unshift({
          id: `vh-${Date.now()}`,
          studentId: student.id,
          token,
          verifiedAt: new Date().toISOString(),
          verifierLabel: "Public QR Verification",
          outcome: "Blocked (Consent Off)",
        });
        appendAuditLog(store, {
          actorName: "Public Verifier",
          actorRole: "Verifier",
          action: "VERIFY_BLOCKED",
          target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
          details: "Verification blocked because student consent is turned OFF",
        });
        writeStore(store);
      }
      const err = new Error("Verification Failed: Student consent has been withdrawn");
      err.status = 403;
      throw err;
    }

    const verifiedAt = new Date().toISOString();
    if (recordHistory) {
      store.verificationHistory.unshift({
        id: `vh-${Date.now()}`,
        studentId: student.id,
        token,
        verifiedAt,
        verifierLabel: "Public QR Verification",
        outcome: "Verified",
      });
      appendAuditLog(store, {
        actorName: "Public Verifier",
        actorRole: "Verifier",
        action: "VERIFY_SUCCESS",
        target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
        details: `Verified via token ${token}`,
      });
      writeStore(store);
    }

    const totalCredits = (student.records || []).reduce((acc, r) => acc + Number(r.credits || 0), 0);
    const avgSgpa =
      student.records?.length > 0
        ? (
            student.records.reduce((acc, r) => acc + Number(r.sgpa || 0), 0) /
            student.records.length
          ).toFixed(2)
        : "N/A";

    return {
      valid: true,
      name: student.name,
      apaarId: student.apaarId,
      course: student.course,
      branch: student.branch,
      admissionYear: student.admissionYear,
      institute: institute?.name || "Verified Institute",
      instituteCode: institute?.code || "AICTE-VERIFIED",
      verifiedAt,
      semestersCompleted: student.records?.length || 0,
      totalCredits,
      cgpa: avgSgpa,
      consentNote: "Data shared with student's consent",
    };
  },

  async toggleStudentConsent(studentId, consentGiven, actor) {
    await delay(250);
    const store = readStore();
    const student = store.students.find((s) => s.id === studentId);
    if (!student) throw new Error("Student not found");

    student.consentGiven = Boolean(consentGiven);
    student.status = student.consentGiven ? "Verified" : "Consent Off";

    appendAuditLog(store, {
      actorName: actor?.name || student.name,
      actorRole: "Student",
      action: "CONSENT_UPDATED",
      target: `${student.name} (XXXX-XXXX-${student.apaarId.slice(-4)})`,
      details: `Student set verification sharing consent to ${student.consentGiven ? "ON" : "OFF"}`,
    });
    writeStore(store);
    return { consentGiven: student.consentGiven, status: student.status };
  },

  async getAicteDashboardData() {
    await delay(260);
    const store = readStore();
    const institutesWithCounts = store.institutes.map((inst) => {
      const students = store.students.filter((s) => s.instituteId === inst.id);
      const studentIds = new Set(students.map((s) => s.id));
      const verifications = store.verificationHistory.filter((v) =>
        studentIds.has(v.studentId)
      ).length;
      return {
        ...inst,
        studentsCount: students.length,
        verificationsCount: verifications,
      };
    });

    const stateMap = {};
    for (const inst of institutesWithCounts) {
      if (!stateMap[inst.state]) {
        stateMap[inst.state] = {
          state: inst.state,
          institutes: 0,
          students: 0,
          verifications: 0,
        };
      }
      stateMap[inst.state].institutes += 1;
      stateMap[inst.state].students += inst.studentsCount;
      stateMap[inst.state].verifications += inst.verificationsCount;
    }

    return {
      institutes: institutesWithCounts,
      pendingQueue: institutesWithCounts.filter((i) => i.status === "pending"),
      stateReports: Object.values(stateMap),
    };
  },

  async updateInstituteApproval(instituteId, decision, actor, reason = "") {
    await delay(300);
    const store = readStore();
    const inst = store.institutes.find((i) => i.id === instituteId);
    if (!inst) throw new Error("Institute not found");

    inst.status = decision; // "approved" | "rejected"
    inst.approvedAt = decision === "approved" ? new Date().toISOString().slice(0, 10) : null;
    if (decision === "rejected") {
      inst.rejectionReason = reason || "Did not meet AICTE compliance checklist";
    } else {
      delete inst.rejectionReason;
    }

    appendAuditLog(store, {
      actorName: actor?.name || "AICTE Officer",
      actorRole: "AICTE",
      action: decision === "approved" ? "INSTITUTE_APPROVED" : "INSTITUTE_REJECTED",
      target: `${inst.name} (${inst.code})`,
      details:
        decision === "approved"
          ? `Approved institute for APAAR ID onboarding (${inst.state})`
          : `Rejected application: ${inst.rejectionReason}`,
    });
    writeStore(store);

    return inst;
  },

  async getAdminDashboardData() {
    await delay(250);
    const store = readStore();
    return {
      users: store.users.map(stripPassword),
      institutes: store.institutes.map((inst) => ({
        ...inst,
        studentsCount: store.students.filter((s) => s.instituteId === inst.id).length,
      })),
      auditLogs: store.auditLogs,
      stats: {
        totalUsers: store.users.length,
        totalInstitutes: store.institutes.length,
        totalStudents: store.students.length,
        totalVerifications: store.verificationHistory.length,
      },
    };
  },

  async toggleUserStatus(userId, actor) {
    await delay(220);
    const store = readStore();
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error("User not found");
    if (user.id === actor?.id) {
      throw new Error("You cannot suspend your own active admin account");
    }

    user.status = user.status === "Active" ? "Suspended" : "Active";
    appendAuditLog(store, {
      actorName: actor?.name || "Platform Admin",
      actorRole: "Admin",
      action: "USER_STATUS_CHANGED",
      target: user.email,
      details: `Set account status to ${user.status}`,
    });
    writeStore(store);
    return stripPassword(user);
  },
};
