import bcrypt from "bcryptjs";
import { aicteRegistry } from "../integrations/index.js";
import { Institution } from "../models/Institution.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import { captureDuplicateApaarAttempt } from "./intelligenceEngine.js";
import { appendAuditLog, stripMongoMeta } from "./studentService.js";
import { createId, isValidApaar, isValidEmail } from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

/**
 * Validates registration parameters prior to dispatching an Email OTP challenge.
 * Never returns plaintext password — returns normalized payload with bcrypt hash.
 */
export async function prepareRegistrationPayload(rawBody = {}) {
  const name = String(rawBody.name || "").trim();
  const normalized = String(rawBody.email || "")
    .trim()
    .toLowerCase();
  const password = String(rawBody.password || "");
  const requestedRole = String(rawBody.role || "student")
    .trim()
    .toLowerCase();

  if (!name || name.length < 2 || !isValidEmail(normalized) || password.length < 6) {
    throw new HttpError(
      400,
      "Please enter full name (min 2 chars), valid email, and password (min 6 characters)"
    );
  }

  const existing = await User.findOne({ email: normalized })
    .select("id")
    .lean();
  if (existing) {
    throw new HttpError(409, "An account with this email already exists");
  }

  const roleAlias = requestedRole === "college" ? "institute" : requestedRole;
  if (!["student", "institute"].includes(roleAlias)) {
    throw new HttpError(
      403,
      "Self-registration is only available for Student or College accounts."
    );
  }

  const requestedApaar = String(rawBody.apaarId || "").trim();
  if (requestedApaar && !isValidApaar(requestedApaar)) {
    throw new HttpError(400, "APAAR ID must be exactly 12 numeric digits");
  }

  const requestedInstId = String(rawBody.instituteId || "").trim();
  const requestedInstCode = String(rawBody.instituteCode || "")
    .trim()
    .toUpperCase();

  if (roleAlias === "student" && (requestedInstId || requestedInstCode)) {
    const targetInst = await Institution.findOne(
      requestedInstId ? { id: requestedInstId } : { code: requestedInstCode }
    )
      .select("id name status")
      .lean();
    if (!targetInst) {
      throw new HttpError(404, "Selected institution was not found");
    }
    if (targetInst.status !== "approved") {
      throw new HttpError(
        403,
        `Institution "${targetInst.name}" is ${targetInst.status} and cannot accept student links yet.`
      );
    }
  }

  if (roleAlias === "student" && requestedApaar) {
    const existingApaarStudent = await Student.findOne({
      apaarId: requestedApaar,
    })
      .select("id instituteId")
      .lean();
    if (existingApaarStudent) {
      const claimed = await User.findOne({
        studentId: existingApaarStudent.id,
      })
        .select("id")
        .lean();
      if (claimed) {
        await captureDuplicateApaarAttempt({
          apaarId: requestedApaar,
          attemptedName: name,
          attemptedDob: String(rawBody.dob || "").trim(),
          attemptedInstituteId: requestedInstId || null,
          existingStudentId: existingApaarStudent.id,
          sourceRoute: "POST /auth/otp/request(register)",
          actorRole: roleAlias,
        }).catch(() => {});
        throw new HttpError(
          409,
          "This 12-digit APAAR ID is already registered to another student account."
        );
      }
    }
  }

  const passwordHash = await bcrypt.hash(password, 10);

  return {
    name,
    email: normalized,
    passwordHash,
    role: roleAlias,
    instituteId: requestedInstId,
    instituteCode: requestedInstCode,
    instituteName: String(rawBody.instituteName || "").trim(),
    aisheCode: String(rawBody.aisheCode || "").trim(),
    address: String(rawBody.address || "").trim(),
    city: String(rawBody.city || "").trim(),
    state: String(rawBody.state || "").trim(),
    university: String(rawBody.university || "").trim(),
    phone: String(rawBody.phone || "").trim(),
    apaarId: requestedApaar,
    enrollmentNo: String(rawBody.enrollmentNo || "").trim(),
    course: String(rawBody.course || "").trim(),
    branch: String(rawBody.branch || "").trim(),
    dob: String(rawBody.dob || "").trim(),
    requiredCredits: rawBody.requiredCredits ?? null,
  };
}

/**
 * Atomically provisions a verified User alongside Student or Institution records.
 * Used identically for Email+OTP registration and verified Google OAuth registration.
 */
export async function finalizeAccountCreation({
  name,
  email,
  passwordHash = "",
  role = "student",
  googleSub = undefined,
  authProviders = ["password"],
  emailVerified = false,
  onboardingRequired = false,
  instituteId: requestedInstId = "",
  instituteCode: requestedInstCode = "",
  instituteName = "",
  aisheCode = "",
  address = "",
  city = "",
  state = "",
  university = "",
  phone = "",
  apaarId: requestedApaar = "",
  enrollmentNo: requestedEnrollment = "",
  course: requestedCourse = "",
  branch: requestedBranch = "",
  dob: requestedDob = "",
  gender: requestedGender = "",
  mobile: requestedMobile = "",
  termsAcceptedAt = null,
  privacyAcceptedAt = null,
  requiredCredits: rawReqCredits = null,
  sourceAction = "USER_REGISTERED",
}) {
  const normalized = String(email || "").trim().toLowerCase();
  const cleanName = String(name || "").trim() || normalized.split("@")[0];
  const allowedRole = ["student", "institute"].includes(role) ? role : "student";

  const existing = await User.findOne({
    $or: [
      { email: normalized },
      ...(googleSub ? [{ googleSub }] : []),
    ],
  })
    .select("id")
    .lean();
  if (existing) {
    throw new HttpError(409, "An account with this email or Google identity already exists");
  }

  const now = new Date().toISOString();
  const userId = createId("usr");
  let instituteId = null;
  let studentId = null;
  let createdInstitution = null;
  let newInstitutionId = null;
  let newStudentId = null;

  try {
    if (allowedRole === "institute") {
      instituteId = createId("inst");
      const rawCode = String(requestedInstCode || "").trim().toUpperCase();
      const generatedCode =
        rawCode || `INST-${instituteId.slice(-6).toUpperCase()}`;

      const codeConflict = await Institution.findOne({ code: generatedCode })
        .select("id")
        .lean();
      const uniqueCode = codeConflict
        ? `INST-${createId("c").slice(-6).toUpperCase()}`
        : generatedCode;

      const instName =
        String(instituteName || "").trim() ||
        `${cleanName} Institute of Technology`;

      const aicteCheck = await aicteRegistry.verifyInstitutionAffiliation({
        name: instName,
        code: uniqueCode,
        aisheCode: String(aisheCode || `AISHE-${uniqueCode}`).trim(),
      });

      createdInstitution = await Institution.create({
        id: instituteId,
        name: instName,
        code: uniqueCode,
        aisheCode: String(aisheCode || `AISHE-${uniqueCode}`).trim(),
        address: String(address || "Campus Address Pending").trim(),
        city: String(city || "").trim(),
        state: String(state || "").trim(),
        university: String(university || "").trim(),
        affiliation: "Pending Platform Admin & AICTE Verification",
        nodalOfficer: {
          name: cleanName,
          designation: "College Nodal Officer",
          email: normalized,
          phone: String(phone || "").trim(),
        },
        status: "pending",
        isDemo: false,
        aicteVerification: {
          status: aicteCheck.officialAicteStatus,
          mode: aicteCheck.simulated ? "SIMULATED" : "CONFIGURED_SANDBOX",
          aisheVerified: Boolean(aicteCheck.aisheVerified),
          checkedAt: aicteCheck.checkedAt,
          note: aicteCheck.note,
        },
        submittedAt: now,
        approvedAt: null,
        note: "Self-registered via Login portal; awaiting Platform Admin approval.",
        sortOrder: Date.now(),
      });
      newInstitutionId = instituteId;

      await appendAuditLog({
        actorName: cleanName,
        actorRole: "Institute",
        action: "INSTITUTION_REGISTERED",
        target: `${instName} (${uniqueCode})`,
        details: "Submitted new college onboarding request via verified portal signup",
        instituteId,
        isDemo: false,
      });
    }

    if (allowedRole === "student") {
      let targetInst = null;
      const parsedReqCredits = Number(rawReqCredits);
      const requiredCredits =
        Number.isFinite(parsedReqCredits) && parsedReqCredits > 0
          ? parsedReqCredits
          : null;

      if (requestedInstId || requestedInstCode) {
        targetInst = await Institution.findOne(
          requestedInstId ? { id: requestedInstId } : { code: requestedInstCode }
        ).lean();
        if (!targetInst) {
          throw new HttpError(404, "Selected institution was not found");
        }
        if (targetInst.status !== "approved") {
          throw new HttpError(
            403,
            `Institution "${targetInst.name}" is ${targetInst.status} and cannot accept student links yet.`
          );
        }
      }

      let matchedPreEnrolled = null;
      if (requestedApaar) {
        matchedPreEnrolled = await Student.findOne({
          apaarId: requestedApaar,
        }).lean();
        if (matchedPreEnrolled) {
          const alreadyClaimed = await User.findOne({
            studentId: matchedPreEnrolled.id,
          })
            .select("id")
            .lean();
          if (alreadyClaimed) {
            await captureDuplicateApaarAttempt({
              apaarId: requestedApaar,
              attemptedName: cleanName,
              attemptedDob: requestedDob,
              attemptedInstituteId: targetInst?.id || null,
              existingStudentId: matchedPreEnrolled.id,
              sourceRoute: "POST /auth/register",
              actorRole: allowedRole,
            }).catch(() => {});
            throw new HttpError(
              409,
              "This 12-digit APAAR ID is already registered to another student account."
            );
          }
          if (
            targetInst &&
            matchedPreEnrolled.instituteId &&
            matchedPreEnrolled.instituteId !== targetInst.id
          ) {
            throw new HttpError(
              403,
              "This APAAR ID is enrolled under a different institution."
            );
          }
        }
      }

      if (!matchedPreEnrolled && targetInst && requestedEnrollment) {
        matchedPreEnrolled = await Student.findOne({
          instituteId: targetInst.id,
          enrollmentNo: requestedEnrollment,
          isDemo: { $ne: true },
        }).lean();
      }

      if (!matchedPreEnrolled) {
        const byEmail = await Student.findOne({
          email: normalized,
          isDemo: { $ne: true },
          ...(targetInst ? { instituteId: targetInst.id } : {}),
        }).lean();
        if (byEmail) {
          matchedPreEnrolled = byEmail;
        }
      }

      if (matchedPreEnrolled) {
        const existingOwner = await User.findOne({
          studentId: matchedPreEnrolled.id,
        })
          .select("id")
          .lean();
        if (existingOwner) {
          throw new HttpError(
            409,
            "An account is already linked to this institution enrollment record."
          );
        }
        if (
          requestedApaar &&
          matchedPreEnrolled.apaarId &&
          matchedPreEnrolled.apaarId !== requestedApaar
        ) {
          throw new HttpError(
            403,
            "Provided APAAR ID does not match the college-issued student record."
          );
        }
        studentId = matchedPreEnrolled.id;
        instituteId = matchedPreEnrolled.instituteId || targetInst?.id || null;
        await Student.updateOne(
          { id: studentId },
          {
            $set: {
              email: matchedPreEnrolled.email || normalized,
              ...(requestedDob && !matchedPreEnrolled.dob ? { dob: requestedDob } : {}),
              ...(requestedGender ? { gender: String(requestedGender).trim() } : {}),
              ...(requestedMobile
                ? {
                    mobile: String(requestedMobile).trim(),
                    mobileVerified: false,
                    mobileVerifiedAt: null,
                  }
                : {}),
              ...(emailVerified
                ? { emailVerified: true, emailVerifiedAt: now }
                : {}),
              onboardingCompleted: !onboardingRequired,
              ...(termsAcceptedAt ? { termsAcceptedAt } : {}),
              ...(privacyAcceptedAt ? { privacyAcceptedAt } : {}),
              institutionLinkStatus: instituteId ? "linked" : "unlinked",
              isDemo: false,
            },
          }
        );
      } else {
        instituteId = targetInst?.id || null;
        studentId = createId("stu");
        const initialVerifyStatus = requestedApaar ? "Pending" : "Not Submitted";

        await Student.create({
          id: studentId,
          instituteId,
          pendingInstituteId: null,
          institutionLinkStatus: instituteId ? "linked" : "unlinked",
          isDemo: false,
          name: cleanName,
          apaarId: requestedApaar,
          dob: requestedDob,
          gender: String(requestedGender || "").trim(),
          mobile: String(requestedMobile || "").trim(),
          mobileVerified: false,
          mobileVerifiedAt: null,
          email: normalized,
          emailVerified: Boolean(emailVerified),
          emailVerifiedAt: emailVerified ? now : null,
          onboardingCompleted: !onboardingRequired,
          termsAcceptedAt,
          privacyAcceptedAt,
          university: targetInst?.university || "",
          enrollmentNo: requestedEnrollment,
          course: requestedCourse,
          branch: requestedBranch,
          admissionYear: new Date().getFullYear(),
          requiredCredits,
          photoUrl: "",
          status: "Active",
          recordStatus: "Active",
          duplicateFlag: false,
          consentGiven: false,
          apaarVerification: {
            status: initialVerifyStatus,
            submittedAt: requestedApaar ? now : null,
            reviewedAt: null,
            correctionNote: "",
            history: [],
          },
          institutionVerification: {
            status: initialVerifyStatus,
            verifiedBy: null,
            verifiedAt: null,
            note: "",
          },
          officialVerification: {
            status: "Not Connected (Simulation Only)",
            mode: "SIMULATED",
            provider: "APAAR / NAD Official API (Not Connected)",
            gatewayConfigured: false,
            checkedAt: null,
            note: "Simulated validation only; official APAAR API is not connected.",
          },
          security: {
            twoFactorEnabled: false,
            accessActivity: [
              {
                id: createId("act"),
                device: "Account Registration",
                location: authProviders.includes("google")
                  ? "Google OAuth 2.0"
                  : "Email OTP Verified",
                timestamp: now,
                status: "Success",
              },
            ],
          },
          recentActivity: [],
          sortOrder: Date.now(),
        });
        newStudentId = studentId;
      }
    }

    const createdUserDoc = await User.create({
      id: userId,
      name: cleanName,
      email: normalized,
      passwordHash,
      ...(googleSub ? { googleSub } : {}),
      authProviders,
      emailVerified: Boolean(emailVerified),
      emailVerifiedAt: emailVerified ? now : null,
      mobile: String(requestedMobile || "").trim(),
      mobileVerified: false,
      mobileVerifiedAt: null,
      onboardingRequired: Boolean(onboardingRequired),
      termsAcceptedAt,
      privacyAcceptedAt,
      role: allowedRole,
      instituteId,
      studentId,
      status: "Active",
      isDemo: false,
      lastLogin: now,
    });

    const createdUser = stripMongoMeta(createdUserDoc.toObject());
    if (googleSub) createdUser.googleSub = googleSub;

    await appendAuditLog({
      actorName: createdUser.name,
      actorRole: allowedRole.toUpperCase(),
      action: sourceAction,
      target: createdUser.email,
      details: `Created new ${allowedRole} account via ${authProviders.join("+")}`,
      instituteId,
      studentId,
      isDemo: false,
    });

    return {
      user: createdUser,
      institution: createdInstitution,
    };
  } catch (err) {
    if (newStudentId) {
      await Student.deleteOne({ id: newStudentId }).catch(() => {});
    }
    if (newInstitutionId) {
      await Institution.deleteOne({ id: newInstitutionId }).catch(() => {});
    }
    throw err;
  }
}
