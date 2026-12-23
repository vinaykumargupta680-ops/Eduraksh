/**
 * Canonical dataset scope & provenance classification shared across Admin Dashboard
 * and AI Intelligence Engine so metrics and scope filters stay 100% consistent
 * without hardcoding numbers or modifying existing record provenance.
 */

export const DATASET_SCOPES = ["all", "real", "demo", "synthetic_test"];

export function normalizeDatasetScope(rawScope = "all") {
  const clean = String(rawScope || "all")
    .trim()
    .toLowerCase();
  return DATASET_SCOPES.includes(clean) ? clean : "all";
}

/**
 * Canonical Mongoose filter matching each dataset scope across collections
 * with `isDemo` and `dataOrigin`.
 * - "real" (Registered Monitoring): excludes demo and historical synthetic_test,
 *   retaining both registered_real and uncertain records cleanly.
 */
export function buildMongoScopeFilter(scope = "all") {
  const normalized = normalizeDatasetScope(scope);
  if (normalized === "real") {
    return { isDemo: { $ne: true }, dataOrigin: { $ne: "synthetic_test" } };
  }
  if (normalized === "demo") {
    return { $or: [{ isDemo: true }, { dataOrigin: "demo" }] };
  }
  if (normalized === "synthetic_test") {
    return { dataOrigin: "synthetic_test" };
  }
  return {};
}

/**
 * Returns the dataset partition key ("demo" | "synthetic_test" | "real")
 * used to determine whether a record belongs in Registered Monitoring ("real").
 */
export function classifyRecordDatasetPartition(record) {
  if (record?.isDemo || record?.dataOrigin === "demo") return "demo";
  if (record?.dataOrigin === "synthetic_test") return "synthetic_test";
  return "real";
}

export function resolveStudentEffectivePartition(student, inst = null, user = null) {
  const { bucket } = classifyStudentProvenance(student, inst, user);
  if (bucket === "demo") return "demo";
  if (bucket === "confirmed_synthetic_test") return "synthetic_test";
  return "real";
}

export function resolveEffectiveDatasetScopeMatch(
  student,
  scope = "all",
  inst = null,
  user = null
) {
  const normalized = normalizeDatasetScope(scope);
  if (normalized === "all") return true;
  return resolveStudentEffectivePartition(student, inst, user) === normalized;
}

export function matchesRecordDatasetScope(record, scope = "all") {
  const normalized = normalizeDatasetScope(scope);
  if (normalized === "all") return true;
  return classifyRecordDatasetPartition(record) === normalized;
}

/**
 * Multi-factor read-only student provenance classifier (never relies on email domain alone).
 * Explicitly distinguishes demo, confirmed_synthetic_test, registered_real, and uncertain.
 */
export function classifyStudentProvenance(student, inst = null, user = null) {
  if (student?.dataOrigin === "demo" || student?.isDemo) {
    return { bucket: "demo", reasons: ["isDemo flag / demo provenance"] };
  }
  if (student?.dataOrigin === "synthetic_test") {
    return {
      bucket: "confirmed_synthetic_test",
      reasons: ["Explicit dataOrigin=synthetic_test"],
    };
  }
  if (student?.dataOrigin === "registered") {
    return {
      bucket: "registered_real",
      reasons: ["Explicit dataOrigin=registered"],
    };
  }

  const name = String(student?.name || "");
  const email = String(student?.email || "").toLowerCase();
  const instName = String(inst?.name || "");
  const instCode = String(inst?.code || "");
  const reasons = [];

  if (
    /^Apex Sec College [AB] \d{4}$/.test(instName) ||
    /^Other Sec College [AB] \d{4}$/.test(instName) ||
    /^sec\.(stu\d|college[AB])\.\d+@eduraksh\.test$/.test(email) ||
    ((name === "Aditi Kulkarni" || name === "Kabir Malhotra") &&
      email.startsWith("sec."))
  ) {
    reasons.push("securityRegression.live.mjs fixture provenance");
  }

  if (
    email.endsWith("@eduraksh.test") ||
    email.endsWith("@example-univ.edu") ||
    email.endsWith("@example-tech.edu") ||
    email.endsWith("@example.edu") ||
    email.endsWith("@student-portal.edu") ||
    email.endsWith("@college-portal.edu") ||
    email.endsWith("@student.edu")
  ) {
    if (
      /^(Test|Real|Demo|E2E|Fixture|Bulk|Verify|Apex|National Sec|Isolation|Check|Audit|AddRecord|Regression|College)/i.test(
        name
      ) ||
      /^(Test|E2E|Real|AddRecord|Apex|Other Sec|Bulk|Isolation|Verification)/i.test(
        instName
      ) ||
      [
        "Aditi Kulkarni",
        "Kabir Malhotra",
        "Priya Sharma",
        "Riya Verma",
        "Sanya Verma",
        "Neha Sharma",
        "Karan Patel",
        "Sneha Iyer",
        "Vikram Desai",
        "Rohan Mehta",
        "Meera Nair",
      ].includes(name) ||
      student?.course === "B.Tech (Honors)" ||
      ["2004-01-20", "2004-08-19", "2004-07-22", "2004-05-11"].includes(
        student?.dob
      ) ||
      email.startsWith("sec.") ||
      email.startsWith("e2e.") ||
      email.startsWith("bulk.") ||
      email.startsWith("test")
    ) {
      reasons.push(
        "synthetic E2E script provenance (naming/cohort/institution metadata)"
      );
    }
  }

  if (
    email.endsWith("@eduraksh.edu.in") &&
    (/^(Test|E2E|Bulk|Add|Check|Verify|Isolation|Audit)/i.test(name) ||
      /^(Test|E2E|Bulk|Apex|Eduraksh Test)/i.test(instName) ||
      student?.course === "B.Tech (Honors)" ||
      ["2004-01-20", "2004-08-19", "2004-07-22", "2004-05-11"].includes(
        student?.dob
      ) ||
      /^TEST/i.test(instCode))
  ) {
    reasons.push("synthetic QA fixture under eduraksh.edu.in");
  }

  const hasGoogleOrGmail =
    Boolean(user && Array.isArray(user.authProviders) && user.authProviders.includes("google")) ||
    Boolean(user?.googleSub) ||
    email.endsWith("@gmail.com");

  if (!hasGoogleOrGmail && inst?.id !== "inst-1797357501125-129530") {
    if (
      (name === "Tara Desai" && /^tara\.desai\.\d+@eduraksh\.edu\.in$/.test(email)) ||
      (name === "Nikhil Patwardhan" && /^nikhil\.patwardhan\.[0-9a-f]+@eduraksh\.edu\.in$/.test(email)) ||
      (/^Ananya Roy(-Updated)?$/.test(name) && /^ananya\.roy\.\d+@eduraksh\.edu\.in$/.test(email)) ||
      (["Vikram Alpha", "Priya Beta"].includes(name) && /^(vikram\.alpha|priya\.beta)\.[0-9a-f]+@eduraksh\.edu\.in$/.test(email)) ||
      (["Riya Verma", "Doc QA Stu"].includes(name) && /^(fresh\.stu|doc\.stu)\.\d+@eduraksh\.edu\.in$/.test(email)) ||
      (name === "Ishaan Chatterjee" && /^stu\.edit\.\d+@eduraksh\.edu\.in$/.test(email)) ||
      (name === "Kiran Kulkarni" && /^real\.unlinked\.\d+@student\.edu$/.test(email)) ||
      (name === "Kabir Sengupta" && /^persist\.stu\.\d+@student-portal\.edu$/.test(email)) ||
      (name === "Meera Subramanian" && /^real\.isolation\.\d+@student\.edu$/.test(email))
    ) {
      reasons.push("legacy E2E test script provenance (paired name + generated epoch email)");
    }
  }

  if (reasons.length > 0) {
    return { bucket: "confirmed_synthetic_test", reasons };
  }

  const isPersonalDomain =
    email.endsWith("@gmail.com") ||
    email.endsWith("@outlook.com") ||
    email.endsWith("@yahoo.com");
  const createdViaGoogleOrPersonal =
    (user &&
      Array.isArray(user.authProviders) &&
      user.authProviders.includes("google")) ||
    isPersonalDomain;

  if (createdViaGoogleOrPersonal) {
    return {
      bucket: "registered_real",
      reasons: [
        "Personal or Google-authenticated account with no synthetic markers",
      ],
    };
  }

  return {
    bucket: "uncertain",
    reasons: [
      "Non-demo account without conclusive synthetic or personal provenance; kept in active monitoring",
    ],
  };
}

/**
 * Classifies an institution record read-only into:
 * "demo" | "confirmed_synthetic_test" | "registered_real" | "uncertain".
 */
export function classifyInstitutionProvenance(institution) {
  if (institution?.dataOrigin === "demo" || institution?.isDemo) {
    return { bucket: "demo", reasons: ["isDemo flag / demo provenance"] };
  }
  if (institution?.dataOrigin === "synthetic_test") {
    return {
      bucket: "confirmed_synthetic_test",
      reasons: ["Explicit dataOrigin=synthetic_test"],
    };
  }
  if (institution?.dataOrigin === "registered") {
    return {
      bucket: "registered_real",
      reasons: ["Explicit dataOrigin=registered"],
    };
  }
  const instName = String(institution?.name || "");
  const aisheCode = String(institution?.aisheCode || "");
  const officerEmail = String(institution?.nodalOfficer?.email || "").toLowerCase();
  if (
    institution?.id !== "inst-1797357501125-129530" &&
    !officerEmail.endsWith("@gmail.com") &&
    ((aisheCode.startsWith("DEMO-INST-") &&
      /^(dean\.navodaya|dean\.alpha|dean\.beta|pending\.dean|dean\.qa|doc\.dean)\.\d+@eduraksh\.edu\.in$/.test(officerEmail)) ||
      (/^Dean Record[AB] Institute of Technology$/.test(instName) &&
        /^dean\.rec[ab]\.\d+@eduraksh\.edu\.in$/.test(officerEmail)) ||
      (/^Horizon Technical University \d{6}$/.test(instName) &&
        /^real\.dean\.\d+@example-univ\.edu$/.test(officerEmail)) ||
      (/^Deccan Robotics Institute \d+$/.test(instName) &&
        /^persist\.col\.\d+@college-portal\.edu$/.test(officerEmail)) ||
      (/^Deccan School of Sciences \d{6}$/.test(instName) &&
        /^dean\.credits\.\d+@example-tech\.edu$/.test(officerEmail)) ||
      (/^Cross Isolation Campus \d{6}$/.test(instName) &&
        /^addrec\.cross\.\d+@example\.edu$/.test(officerEmail)))
  ) {
    return {
      bucket: "confirmed_synthetic_test",
      reasons: ["Legacy E2E test institution provenance (paired name/AISHE + generated officer email)"],
    };
  }
  return {
    bucket: "uncertain",
    reasons: ["Non-demo institution included in active registered monitoring"],
  };
}

/**
 * Computes consistent dataset scope counters for students, institutions, and linked users
 * without altering any database provenance attributes.
 */
export function summarizeDatasetBreakdown({
  students = [],
  institutions = [],
  users = [],
} = {}) {
  const instMap = new Map(institutions.map((i) => [i.id, i]));
  const userByStudentId = new Map();
  for (const u of users) {
    if (u?.studentId) userByStudentId.set(u.studentId, u);
  }

  const studentCounts = {
    total: students.length,
    registered: 0,
    uncertain: 0,
    monitoredReal: 0,
    syntheticTest: 0,
    demo: 0,
  };
  const syntheticStudentIds = new Set();

  for (const s of students) {
    const prov = classifyStudentProvenance(
      s,
      instMap.get(s.instituteId),
      userByStudentId.get(s.id)
    );
    if (prov.bucket === "demo") {
      studentCounts.demo += 1;
    } else if (prov.bucket === "confirmed_synthetic_test") {
      studentCounts.syntheticTest += 1;
      if (s.id) syntheticStudentIds.add(s.id);
    } else if (prov.bucket === "registered_real") {
      studentCounts.registered += 1;
      studentCounts.monitoredReal += 1;
    } else {
      studentCounts.uncertain += 1;
      studentCounts.monitoredReal += 1;
    }
  }

  const institutionCounts = {
    total: institutions.length,
    registered: 0,
    uncertain: 0,
    monitoredReal: 0,
    syntheticTest: 0,
    demo: 0,
  };
  const syntheticInstituteIds = new Set();

  for (const inst of institutions) {
    const prov = classifyInstitutionProvenance(inst);
    if (prov.bucket === "demo") {
      institutionCounts.demo += 1;
    } else if (prov.bucket === "confirmed_synthetic_test") {
      institutionCounts.syntheticTest += 1;
      if (inst.id) syntheticInstituteIds.add(inst.id);
    } else if (prov.bucket === "registered_real") {
      institutionCounts.registered += 1;
      institutionCounts.monitoredReal += 1;
    } else {
      institutionCounts.uncertain += 1;
      institutionCounts.monitoredReal += 1;
    }
  }

  return {
    students: studentCounts,
    institutions: institutionCounts,
    syntheticStudentIds,
    syntheticInstituteIds,
  };
}

/**
 * Classifies an AuditLog document strictly read-only into:
 * "demo" | "synthetic_test" | "platform_global" | "real"
 * Prevents synthetic_test scans/fixtures and "all"-scope scans from leaking into Registered Monitoring.
 */
export function classifyAuditLogPartition(
  log,
  {
    syntheticStudentIds = new Set(),
    syntheticInstituteIds = new Set(),
    demoStudentIds = new Set(),
    demoInstituteIds = new Set(),
  } = {}
) {
  if (!log) return "platform_global";
  const action = String(log.action || "");
  const target = String(log.target || "").trim();
  const details = String(log.details || "").trim();

  if (
    log.isDemo ||
    log.dataOrigin === "demo" ||
    log.auditScope === "demo" ||
    action === "DEMO_DATABASE_RESET" ||
    (log.studentId && demoStudentIds.has(log.studentId)) ||
    (log.instituteId && demoInstituteIds.has(log.instituteId)) ||
    (action === "INTELLIGENCE_SCAN_COMPLETED" && /^demo\b/i.test(target)) ||
    /\(demo\)|Scope:demo/i.test(target)
  ) {
    return "demo";
  }

  if (
    log.dataOrigin === "synthetic_test" ||
    log.auditScope === "synthetic_test" ||
    (log.studentId && syntheticStudentIds.has(log.studentId)) ||
    (log.instituteId && syntheticInstituteIds.has(log.instituteId)) ||
    (action === "INTELLIGENCE_SCAN_COMPLETED" && /^synthetic_test\b/i.test(target)) ||
    /\(synthetic_test\)|Scope:synthetic_test/i.test(target) ||
    /@eduraksh\.test\b/i.test(`${target} ${details}`)
  ) {
    return "synthetic_test";
  }

  if (
    log.auditScope === "all" ||
    log.auditScope === "platform" ||
    log.dataOrigin === "mixed" ||
    log.dataOrigin === "platform" ||
    (action === "INTELLIGENCE_SCAN_COMPLETED" && /^all\b/i.test(target)) ||
    /\(all\)|Scope:all/i.test(target)
  ) {
    return "platform_global";
  }

  // Legacy/global records without studentId or instituteId scoping
  if (!log.studentId && !log.instituteId && !log.auditScope) {
    if (
      action === "INTELLIGENCE_SCAN_COMPLETED" ||
      action === "COMPLIANCE_EVIDENCE_EXPORTED" ||
      action === "REPORT_EXPORTED" ||
      action === "ROLE_USER_ASSIGNED"
    ) {
      return "platform_global";
    }
  }

  return "real";
}
