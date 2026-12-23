import assert from "node:assert/strict";
import { describe, it } from "node:test";
import writeXlsxFile from "write-excel-file/node";
import {
  aicteRegistry,
  apaarGateway,
  getIntegrationStatus,
} from "../src/integrations/index.js";
import {
  buildMonthlyTrendCounts,
  isStudentQrEligible,
} from "../src/services/studentService.js";
import { buildVerifiedSnapshot } from "../src/services/integrityService.js";
import {
  buildBulkTemplateXlsxBuffer,
  parseSpreadsheetBuffer,
} from "../src/utils/bulkImportParser.js";
import {
  calculateCgpa,
  calculateSgpa,
  deriveGrade,
  deriveResult,
  normalizeSemesterKey,
} from "../src/utils/apaar.js";

describe("Eduraksh Official API Integrations, Excel/CSV Import & Dynamic Analytics", () => {
  it("reports official APAAR and AICTE integrations as unconfigured / simulated by default", async () => {
    assert.equal(apaarGateway.isConfigured(), false);
    assert.equal(aicteRegistry.isConfigured(), false);

    const status = getIntegrationStatus();
    assert.equal(status.apaarGateway.mode, "SIMULATED");
    assert.equal(status.aicteRegistry.mode, "SIMULATED");

    const invalidCheck = await apaarGateway.verifyApaarRecord({ apaarId: "1234" });
    assert.equal(invalidCheck.ok, false);
    assert.equal(invalidCheck.formatValid, false);

    const validSim = await apaarGateway.verifyApaarRecord({
      apaarId: "901234567890",
      name: "Demo Student",
    });
    assert.equal(validSim.ok, true);
    assert.equal(validSim.simulated, true);
    assert.equal(validSim.gatewayConfigured, false);
    assert.equal(validSim.officialStatus, "Not Connected (Simulation Only)");

    const instSim = await aicteRegistry.verifyInstitutionAffiliation({
      name: "Test College",
      code: "TEST-01",
      aisheCode: "C-12345",
    });
    assert.equal(instSim.ok, true);
    assert.equal(instSim.simulated, true);
    assert.equal(instSim.officialAicteStatus, "Not Connected (Simulation Only)");
  });

  it("parses quoted CSV files and Excel .xlsx workbooks including template roundtrip", async () => {
    const csvText =
      'Full Name,"APAAR ID",Email,"Enrollment No",Course,Branch,Admission Year\n' +
      '"Ananya, Rao",901234567111,ananya@univ.edu,UNIV/2025/01,B.Tech,"CSE, AI & ML",2025\n';
    const csvRows = await parseSpreadsheetBuffer(
      Buffer.from(csvText, "utf8"),
      "students.csv"
    );
    assert.equal(csvRows.length, 1);
    assert.equal(csvRows[0].name, "Ananya, Rao");
    assert.equal(csvRows[0].apaarId, "901234567111");
    assert.equal(csvRows[0].email, "ananya@univ.edu");
    assert.equal(csvRows[0].branch, "CSE, AI & ML");

    const templateBuf = await buildBulkTemplateXlsxBuffer();
    const parsedTemplate = await parseSpreadsheetBuffer(
      templateBuf,
      "template.xlsx"
    );
    assert.equal(parsedTemplate.length, 2);
    assert.equal(parsedTemplate[0].name, "Nandini Kulkarni");
    assert.equal(parsedTemplate[0].apaarId, "901234560101");

    const customBuf = await writeXlsxFile(
      [
        [
          { value: "Student Name", type: String },
          { value: "APAAR ID", type: String },
          { value: "Student Email", type: String },
          { value: "Course", type: String },
          { value: "Branch", type: String },
        ],
        [
          { value: "Devendra Joshi", type: String },
          { value: "901234567222", type: String },
          { value: "dev@col.edu", type: String },
          { value: "M.Tech", type: String },
          { value: "Cybersecurity", type: String },
        ],
      ],
      { sheet: "Batch" }
    ).toBuffer();
    const parsedCustom = await parseSpreadsheetBuffer(customBuf, "batch.xlsx");
    assert.equal(parsedCustom.length, 1);
    assert.equal(parsedCustom[0].name, "Devendra Joshi");
    assert.equal(parsedCustom[0].apaarId, "901234567222");
    assert.equal(parsedCustom[0].course, "M.Tech");
  });

  it("computes dynamic 5-month trends from actual timestamp records without static numbers", () => {
    const now = new Date();
    const prevMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 10));
    const records = [
      { verifiedAt: now.toISOString() },
      { verifiedAt: now.toISOString() },
      { verifiedAt: prevMonth.toISOString() },
    ];
    const buckets = buildMonthlyTrendCounts(records, (r) => r.verifiedAt, 5);
    assert.equal(buckets.length, 5);
    assert.equal(buckets[4].count, 2);
    assert.equal(buckets[3].count, 1);
    assert.equal(buckets[0].count, 0);
  });

  it("locks QR sharing for real students until linked to approved institute and verified", () => {
    const approvedInst = { id: "inst-real", status: "approved" };
    const pendingInst = { id: "inst-pend", status: "pending" };

    const unlinked = {
      id: "s1",
      isDemo: false,
      instituteId: null,
      institutionLinkStatus: "unlinked",
      institutionVerification: { status: "Not Submitted" },
      apaarVerification: { status: "Not Submitted" },
    };
    assert.equal(isStudentQrEligible(unlinked, null).eligible, false);

    const linkedUnverified = {
      id: "s2",
      isDemo: false,
      instituteId: "inst-real",
      institutionLinkStatus: "linked",
      institutionVerification: { status: "Pending" },
      apaarVerification: { status: "Pending" },
    };
    assert.equal(isStudentQrEligible(linkedUnverified, approvedInst).eligible, false);

    const linkedPendingCampus = {
      id: "s3",
      isDemo: false,
      instituteId: "inst-pend",
      institutionLinkStatus: "linked",
      institutionVerification: { status: "Verified" },
      apaarVerification: { status: "Verified" },
    };
    assert.equal(isStudentQrEligible(linkedPendingCampus, pendingInst).eligible, false);

    const studentBase = {
      id: "s4",
      isDemo: false,
      name: "Clean Student",
      dob: "2004-06-15",
      apaarId: "901234567890",
      course: "B.Tech",
      branch: "CSE",
      enrollmentNo: "INST/2025/04",
      admissionYear: 2025,
      instituteId: "inst-real",
      institutionLinkStatus: "linked",
      recordStatus: "Active",
      institutionVerification: { status: "Verified" },
      apaarVerification: { status: "Verified" },
    };
    const eligibleReal = {
      ...studentBase,
      verifiedSnapshot: buildVerifiedSnapshot(
        studentBase,
        approvedInst,
        "Campus Officer"
      ),
    };
    assert.equal(isStudentQrEligible(eligibleReal, approvedInst).eligible, true);
  });

  it("computes SGPA, CGPA, grade, and pass/fail result according to institutional grading rules", () => {
    const fourPointRules = {
      scale: 4,
      method: "grade_points",
      cgpaMethod: "credit_weighted",
      passMarks: 35,
    };
    // 85% -> A+ -> 9/10 * 4 = 3.60 on 4-point scale
    const gradeAPlus = deriveGrade(85, fourPointRules);
    assert.equal(gradeAPlus, "A+");
    assert.equal(calculateSgpa(85, fourPointRules, gradeAPlus), "3.60");
    assert.equal(deriveResult(38, deriveGrade(38, fourPointRules), fourPointRules), "Pass");

    const weightedCgpa = calculateCgpa(
      [
        { sgpa: "4.00", credits: 20 },
        { sgpa: "3.00", credits: 10 },
      ],
      fourPointRules
    );
    assert.equal(weightedCgpa, "3.67");

    const simpleAvgCgpa = calculateCgpa(
      [
        { sgpa: "4.00", credits: 20 },
        { sgpa: "3.00", credits: 10 },
      ],
      { ...fourPointRules, cgpaMethod: "simple_average" }
    );
    assert.equal(simpleAvgCgpa, "3.50");
    assert.equal(normalizeSemesterKey("  Semester   1 "), "semester 1");
  });
});
