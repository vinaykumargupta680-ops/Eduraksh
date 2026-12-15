import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ACADEMIC_CORRECTION_ALLOWED_FIELDS,
  buildPublicVerifiedAcademicFields,
  buildVerifiedSnapshot,
  generateSecureVerificationToken,
  hasValidIdentitySnapshot,
  INSTITUTION_CONTROLLED_FIELDS,
  isValidVerificationTokenFormat,
  sanitizeSnapshotForClient,
  STUDENT_SELF_EDITABLE_FIELDS,
  SYSTEM_MANAGED_STATUS_FIELDS,
} from "../src/services/integrityService.js";
import { isStudentQrEligible } from "../src/services/studentService.js";

describe("EduRaksh Security & Data Integrity Guards", () => {
  const approvedInstitute = {
    id: "inst-sec-1",
    name: "National Institute of Technology Test",
    university: "Central Technological University",
    status: "approved",
  };

  const baseStudent = {
    id: "stu-sec-1",
    isDemo: false,
    name: "Kavya Nair",
    dob: "2004-09-12",
    apaarId: "901234567899",
    email: "kavya@private.edu",
    mobile: "+91 9811111111",
    gender: "Female",
    course: "B.Tech",
    branch: "Computer Science",
    enrollmentNo: "NIT/2025/009",
    admissionYear: 2025,
    university: "Central Technological University",
    requiredCredits: 160,
    instituteId: "inst-sec-1",
    institutionLinkStatus: "linked",
    recordStatus: "Active",
    institutionVerification: {
      status: "Verified",
      verifiedBy: "Dean Office",
      verifiedAt: "2026-12-15T10:00:00.000Z",
    },
    apaarVerification: {
      status: "Verified",
      reviewedAt: "2026-12-15T10:00:00.000Z",
    },
  };

  it("separates institution-controlled and system status fields from student self-editable fields", () => {
    for (const lockedField of [
      "course",
      "branch",
      "enrollmentNo",
      "admissionYear",
      "university",
      "requiredCredits",
    ]) {
      assert.equal(INSTITUTION_CONTROLLED_FIELDS.includes(lockedField), true);
      assert.equal(STUDENT_SELF_EDITABLE_FIELDS.includes(lockedField), false);
      assert.equal(ACADEMIC_CORRECTION_ALLOWED_FIELDS.includes(lockedField), true);
    }

    for (const statusField of [
      "apaarVerification",
      "institutionVerification",
      "officialVerification",
      "verifiedSnapshot",
    ]) {
      assert.equal(SYSTEM_MANAGED_STATUS_FIELDS.includes(statusField), true);
      assert.equal(STUDENT_SELF_EDITABLE_FIELDS.includes(statusField), false);
    }
  });

  it("generates high-entropy QR tokens and rejects tampered/malformed tokens", () => {
    const t1 = generateSecureVerificationToken();
    const t2 = generateSecureVerificationToken();
    assert.notEqual(t1, t2);
    assert.match(t1, /^er-[A-Za-z0-9_-]{32}$/);
    assert.equal(isValidVerificationTokenFormat(t1), true);
    assert.equal(isValidVerificationTokenFormat("demo-valid-token"), true);

    assert.equal(isValidVerificationTokenFormat(""), false);
    assert.equal(isValidVerificationTokenFormat("er-short"), false);
    assert.equal(isValidVerificationTokenFormat("../admin/dashboard"), false);
    assert.equal(isValidVerificationTokenFormat("er-bad$char!"), false);
  });

  it("detects post-verification modifications to name, DOB, APAAR ID, or institution linkage", () => {
    const snapshot = buildVerifiedSnapshot(
      baseStudent,
      approvedInstitute,
      "Dean Office",
      "2026-12-15T10:00:00.000Z"
    );
    const verifiedStudent = { ...baseStudent, verifiedSnapshot: snapshot };

    assert.equal(hasValidIdentitySnapshot(verifiedStudent).valid, true);
    assert.equal(isStudentQrEligible(verifiedStudent, approvedInstitute).eligible, true);

    const safeClientSnapshot = sanitizeSnapshotForClient(snapshot);
    assert.equal("apaarHash" in safeClientSnapshot, false);
    assert.equal(safeClientSnapshot.apaarMasked, "XXXX-XXXX-7899");

    const nameTampered = { ...verifiedStudent, name: "Kavya Tampered" };
    assert.equal(hasValidIdentitySnapshot(nameTampered).valid, false);
    assert.equal(isStudentQrEligible(nameTampered, approvedInstitute).eligible, false);

    const dobTampered = { ...verifiedStudent, dob: "2001-01-01" };
    assert.equal(hasValidIdentitySnapshot(dobTampered).valid, false);
    assert.equal(isStudentQrEligible(dobTampered, approvedInstitute).eligible, false);

    const apaarTampered = { ...verifiedStudent, apaarId: "999988887777" };
    assert.equal(hasValidIdentitySnapshot(apaarTampered).valid, false);
    assert.equal(isStudentQrEligible(apaarTampered, approvedInstitute).eligible, false);

    const instTampered = { ...verifiedStudent, instituteId: "inst-other" };
    assert.equal(hasValidIdentitySnapshot(instTampered).valid, false);
    assert.equal(isStudentQrEligible(instTampered, approvedInstitute).eligible, false);
  });

  it("serves only approved snapshot values and strips private PII from public outputs", () => {
    const snapshot = buildVerifiedSnapshot(
      baseStudent,
      approvedInstitute,
      "Dean Office",
      "2026-12-15T10:00:00.000Z"
    );
    const tamperedStudent = {
      ...baseStudent,
      name: "Unapproved Mutated Name",
      course: "Fake PhD",
      verifiedSnapshot: snapshot,
    };

    const pub = buildPublicVerifiedAcademicFields(tamperedStudent, approvedInstitute);
    assert.equal(pub.name, "Kavya Nair");
    assert.equal(pub.course, "B.Tech");
    assert.equal(pub.apaarMasked, "XXXX-XXXX-7899");
    assert.equal("dob" in pub, false);
    assert.equal("email" in pub, false);
    assert.equal("mobile" in pub, false);
    assert.equal("apaarHash" in pub, false);
  });

  it("blocks QR eligibility when only one verification track is approved or record is restricted", () => {
    const snapshot = buildVerifiedSnapshot(baseStudent, approvedInstitute);
    const verified = { ...baseStudent, verifiedSnapshot: snapshot };

    const onlyInst = { ...verified, apaarVerification: { status: "Pending" } };
    assert.equal(isStudentQrEligible(onlyInst, approvedInstitute).eligible, false);

    const onlyApaar = { ...verified, institutionVerification: { status: "Pending" } };
    assert.equal(isStudentQrEligible(onlyApaar, approvedInstitute).eligible, false);

    const restricted = { ...verified, recordStatus: "Restricted" };
    assert.equal(isStudentQrEligible(restricted, approvedInstitute).eligible, false);
  });
});
