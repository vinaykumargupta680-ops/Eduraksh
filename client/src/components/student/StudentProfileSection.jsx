import { useEffect, useState } from "react";
import {
  User,
  Camera,
  Save,
  AlertCircle,
  CheckCircle2,
  Building2,
  Clock,
  Lock,
  FileEdit,
  Send,
} from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime, isValidApaar } from "../../utils/apaar";

/**
 * My Profile view styled in Dashboard V22 forest-emerald and mint bento cards.
 */
export default function StudentProfileSection({ student, onUpdated }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    name: student.name || "",
    dob: student.dob || "",
    gender: student.gender || "",
    mobile: student.mobile || "",
    email: student.email || "",
    university: student.university || "",
    course: student.course || "",
    branch: student.branch || "",
    enrollmentNo: student.enrollmentNo || "",
    apaarId: student.apaarId || "",
    photoUrl: student.photoUrl || "",
  });
  const [apaarError, setApaarError] = useState("");
  const [saving, setSaving] = useState(false);
  const [institutions, setInstitutions] = useState([]);
  const [linkForm, setLinkForm] = useState({
    instituteId: "",
    instituteCode: "",
    enrollmentNo: student.enrollmentNo || "",
  });
  const [linking, setLinking] = useState(false);

  const isStudentRole = user?.role === "student";
  const isLinked =
    Boolean(student.instituteId) && student.institutionLinkStatus !== "unlinked";
  const isPendingLink = student.institutionLinkStatus === "pending_approval";
  const isIdentityVerified =
    student.institutionVerification?.status === "Verified" ||
    student.apaarVerification?.status === "Verified";

  const [corrForm, setCorrForm] = useState({
    field: "course",
    requestedValue: "",
    reason: "",
  });
  const [submittingCorr, setSubmittingCorr] = useState(false);

  const correctionFieldCurrent = {
    course: student.course || "",
    branch: student.branch || "",
    enrollmentNo: student.enrollmentNo || "",
    admissionYear: String(student.admissionYear || ""),
    university: student.university || "",
    name: student.name || "",
    dob: student.dob || "",
    apaarId: student.apaarId || "",
  };

  const studentSig = JSON.stringify([
    student.id,
    student.name || "",
    student.dob || "",
    student.gender || "",
    student.mobile || "",
    student.email || "",
    student.university || "",
    student.course || "",
    student.branch || "",
    student.enrollmentNo || "",
    student.apaarId || "",
    student.photoUrl || "",
  ]);
  const [prevStudentSig, setPrevStudentSig] = useState(studentSig);
  if (studentSig !== prevStudentSig) {
    setPrevStudentSig(studentSig);
    setForm({
      name: student.name || "",
      dob: student.dob || "",
      gender: student.gender || "",
      mobile: student.mobile || "",
      email: student.email || "",
      university: student.university || "",
      course: student.course || "",
      branch: student.branch || "",
      enrollmentNo: student.enrollmentNo || "",
      apaarId: student.apaarId || "",
      photoUrl: student.photoUrl || "",
    });
  }

  useEffect(() => {
    if (isLinked && !isPendingLink) return undefined;
    if (import.meta.env.VITE_USE_API !== "true") return undefined;
    let active = true;
    apaarApi
      .getApprovedInstitutions()
      .then((list) => {
        if (active && Array.isArray(list)) setInstitutions(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isLinked, isPendingLink]);

  const handleRequestLink = async () => {
    if (!linkForm.instituteId && !linkForm.instituteCode.trim()) {
      toast.error("Select an approved institution or enter its Campus Code");
      return;
    }
    setLinking(true);
    try {
      await apaarApi.linkStudentInstitution(student.id, {
        instituteId: linkForm.instituteId || undefined,
        instituteCode: linkForm.instituteCode.trim() || undefined,
        enrollmentNo: linkForm.enrollmentNo.trim() || undefined,
        apaarId: form.apaarId || undefined,
      });
      toast.success("Institution link request submitted for college approval");
      onUpdated?.();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Could not submit link request");
    } finally {
      setLinking(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (name === "apaarId") {
      setApaarError(
        value && !isValidApaar(value) ? "APAAR ID must be exactly 12 digits" : ""
      );
    }
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/jpg"].includes(file.type)) {
      toast.error("Only JPG or PNG images are allowed for profile photo");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Profile photo must be under 2 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, photoUrl: String(reader.result || "") }));
      toast.success("Photo preview ready — click Update Profile to apply");
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.apaarId && !isValidApaar(form.apaarId)) {
      setApaarError("APAAR ID must be exactly 12 digits");
      return;
    }
    setSaving(true);
    try {
      const payload = isStudentRole
        ? {
            name: form.name,
            dob: form.dob,
            gender: form.gender,
            mobile: form.mobile,
            apaarId: form.apaarId,
            photoUrl: form.photoUrl,
          }
        : form;
      const updated = await apaarApi.updateStudentProfile(
        student.id,
        payload,
        user
      );
      const changedIdentity =
        form.name.trim() !== (student.name || "").trim() ||
        form.dob.trim() !== (student.dob || "").trim() ||
        form.apaarId.trim() !== (student.apaarId || "").trim();
      if (isStudentRole && isIdentityVerified && changedIdentity) {
        toast(
          `Profile saved. Identity change reset verification to ${updated?.apaarVerification?.status || "Pending"} and revoked active QR passes until your institution re-approves.`,
          { duration: 5000 }
        );
      } else {
        toast.success("Student profile updated successfully");
      }
      onUpdated?.();
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Failed to update profile"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCorrectionSubmit = async (e) => {
    e.preventDefault();
    if (!corrForm.requestedValue.trim()) {
      toast.error("Enter the corrected value you are requesting");
      return;
    }
    if (corrForm.reason.trim().length < 5) {
      toast.error("Provide a reason of at least 5 characters");
      return;
    }
    setSubmittingCorr(true);
    try {
      await apaarApi.submitCorrectionRequest(student.id, {
        requestedValues: { [corrForm.field]: corrForm.requestedValue.trim() },
        reason: corrForm.reason.trim(),
      });
      toast.success("Correction request sent to your institution officer");
      setCorrForm((prev) => ({ ...prev, requestedValue: "", reason: "" }));
      onUpdated?.();
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not submit correction request"
      );
    } finally {
      setSubmittingCorr(false);
    }
  };

  const inputClass =
    "mt-1.5 w-full rounded-2xl border border-blue-950/10 bg-white/55 px-3.5 py-2.5 text-sm text-slate-900 backdrop-blur-xs transition focus:border-[#0F254A] focus:bg-white/90 focus:ring-2 focus:ring-[#0F254A]/15 focus:outline-none";

  const lockedClass =
    "mt-1.5 w-full cursor-not-allowed rounded-2xl border border-slate-200 bg-slate-100/80 px-3.5 py-2.5 text-sm text-slate-500";

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-4">
      {/* V22 Crisp White Profile Header Card (Video 00:03) */}
      <div className="animate-bento-in v22-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-4">
          {form.photoUrl ? (
            <img
              src={form.photoUrl}
              alt={form.name}
              className="h-16 w-16 rounded-full border-2 border-[#93C5FD] object-cover shadow-xs"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E4EEFC] text-[#0F254A]">
              <User className="h-7 w-7" />
            </div>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold tracking-tight text-[#0F254A]">
                {form.name || "Student Profile"}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E4EEFC] px-2.5 py-0.5 text-[11px] font-bold text-[#0F254A]">
                <CheckCircle2 className="h-3 w-3 text-[#1D4ED8]" />
                {student?.institutionVerification?.status === "Verified" ||
                student?.apaarVerification?.status === "Verified"
                  ? student?.officialVerification?.status === "Officially Verified"
                    ? "APAAR Officially Verified"
                    : "Institution Verified"
                  : student?.institutionLinkStatus === "linked"
                    ? student?.status || "Active"
                    : "Institution Not Linked"}
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-[#556B8D]">
              {[
                form.course || "Not Provided",
                form.branch || "Not Provided",
                form.enrollmentNo || "Not Enrolled",
              ].join(" · ")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#0F254A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1E40AF]">
            <Camera className="h-3.5 w-3.5 text-[#93C5FD]" />
            Upload Photo
            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </label>
          {form.photoUrl && (
            <button
              type="button"
              onClick={() => setForm((p) => ({ ...p, photoUrl: "" }))}
              className="rounded-full border border-[#0F254A]/12 bg-[#F3F6FB] px-3.5 py-2 text-xs font-semibold text-[#0F254A] hover:bg-[#e8efec]"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {/* 3 Minimal White KPI Cards (Video 00:03) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="animate-bento-in stagger-1 v22-card rounded-3xl p-5">
          <p className="text-xs font-semibold text-[#556B8D]">Admission Batch</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#0F254A]">
            {student?.admissionYear || "Not Provided"}
          </p>
          <p className="mt-1 text-[11px] font-medium text-[#556B8D]">
            {form.university ||
              (student?.institutionLinkStatus === "linked"
                ? student?.instituteName
                : "Institution Not Linked")}
          </p>
        </div>
        <div className="animate-bento-in stagger-2 v22-card rounded-3xl p-5">
          <p className="text-xs font-semibold text-[#556B8D]">Semester Records</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#0F254A]">
            {student?.records?.length ?? 0}
          </p>
          <p className="mt-1 text-[11px] font-medium text-[#556B8D]">
            Verified transcripts synced
          </p>
        </div>
        <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-5">
          <p className="text-xs font-semibold text-[#556B8D]">Vault Documents</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#0F254A]">
            {student?.documents?.length ?? 0}
          </p>
          <p className="mt-1 text-[11px] font-medium text-[#556B8D]">
            Stored in Academic Vault
          </p>
        </div>
      </div>

        {/* Institution Linking Banner / Request Card for Self-Registered Students */}
        {(!student.instituteId || isPendingLink) && (
          <div className="v22-card rounded-3xl border border-[#C7D8F4] bg-[#F5F8FD] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
                  {isPendingLink ? <Clock className="h-4 w-4" /> : <Building2 className="h-4 w-4" />}
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[#0B1D3A]">
                    {isPendingLink
                      ? `Pending Institution Approval (${student.pendingInstituteName || "Campus"})`
                      : "Link Your Account to an Approved Institution"}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {isPendingLink
                      ? "Your campus nodal officer must approve your link request before publishing institutional records."
                      : "Select an approved institution or enter its campus code to link securely."}
                  </p>
                </div>
              </div>
            </div>

            {!isPendingLink && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
                <select
                  value={linkForm.instituteId}
                  onChange={(e) =>
                    setLinkForm((prev) => ({ ...prev, instituteId: e.target.value }))
                  }
                  className="rounded-2xl border border-blue-950/15 bg-white px-3 py-2 text-xs text-[#0B1D3A] focus:border-[#1D4ED8] focus:outline-none sm:col-span-2"
                >
                  <option value="">Choose approved institution...</option>
                  {institutions.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name} ({inst.code}){inst.isDemo ? " · Demo" : ""}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={linkForm.instituteCode}
                  onChange={(e) =>
                    setLinkForm((prev) => ({
                      ...prev,
                      instituteCode: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Or Campus Code"
                  className="rounded-2xl border border-blue-950/15 bg-white px-3 py-2 font-mono text-xs text-[#0B1D3A] focus:border-[#1D4ED8] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={linking}
                  onClick={handleRequestLink}
                  className="rounded-full bg-[#0F254A] px-4 py-2 text-xs font-extrabold text-[#93C5FD] transition hover:bg-[#1E40AF] disabled:opacity-60"
                >
                  {linking ? "Sending..." : "Request Link"}
                </button>
              </div>
            )}
          </div>
        )}

      {/* Bento Form Body */}
      <div className="animate-bento-in stagger-1 v22-card space-y-6 rounded-3xl p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Full Name
            </label>
            <input
              type="text"
              name="name"
              required
              value={form.name}
              onChange={handleChange}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Date of Birth
            </label>
            <input
              type="date"
              name="dob"
              required
              value={form.dob}
              onChange={handleChange}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Gender (Optional)
            </label>
            <select
              name="gender"
              value={form.gender}
              onChange={handleChange}
              className={inputClass}
            >
              <option value="">Select gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Non-binary">Non-binary</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Mobile Number
              </label>
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                {student.mobileVerified ? "Verified" : "Unverified (SMS Disabled)"}
              </span>
            </div>
            <input
              type="tel"
              name="mobile"
              value={form.mobile}
              onChange={handleChange}
              placeholder="+91 98100 00000"
              className={inputClass}
            />
          </div>
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Email Address
                {isStudentRole && <Lock className="h-3 w-3 text-slate-400" />}
              </label>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  student.emailVerified || user?.emailVerified
                    ? "bg-blue-50 text-blue-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {student.emailVerified || user?.emailVerified
                  ? "Email Verified"
                  : "Email Unverified"}
              </span>
            </div>
            <input
              type="email"
              name="email"
              required
              disabled={isStudentRole}
              value={form.email}
              onChange={handleChange}
              className={isStudentRole ? lockedClass : inputClass}
            />
            {isStudentRole && (
              <p className="mt-1 text-[11px] text-slate-500">
                To change your email securely, open Settings → Change Verified Email (OTP).
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              College / Institute
            </label>
            <input
              type="text"
              disabled
              value={student.instituteName || "Institution Not Linked"}
              className="mt-1.5 w-full cursor-not-allowed rounded-2xl border border-slate-200 bg-slate-100/80 px-3.5 py-2.5 text-sm text-slate-500"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Affiliated University
              {isStudentRole && <Lock className="h-3 w-3 text-slate-400" />}
            </label>
            <input
              type="text"
              name="university"
              disabled={isStudentRole}
              value={form.university}
              onChange={handleChange}
              placeholder={isStudentRole ? "Institution Managed" : ""}
              className={isStudentRole ? lockedClass : inputClass}
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Course &amp; Branch
              {isStudentRole && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold normal-case text-slate-500">
                  <Lock className="h-2.5 w-2.5" /> Institution Managed
                </span>
              )}
            </label>
            <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                name="course"
                disabled={isStudentRole}
                value={form.course}
                onChange={handleChange}
                placeholder="Course (e.g. B.Tech)"
                className={
                  isStudentRole
                    ? "cursor-not-allowed rounded-2xl border border-slate-200 bg-slate-100/80 px-3 py-2.5 text-sm text-slate-500"
                    : "rounded-2xl border border-blue-950/10 bg-[#f6faf8] px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F254A] focus:bg-white focus:outline-none"
                }
              />
              <input
                type="text"
                name="branch"
                disabled={isStudentRole}
                value={form.branch}
                onChange={handleChange}
                placeholder="Branch"
                className={
                  isStudentRole
                    ? "cursor-not-allowed rounded-2xl border border-slate-200 bg-slate-100/80 px-3 py-2.5 text-sm text-slate-500 sm:col-span-2"
                    : "rounded-2xl border border-blue-950/10 bg-[#f6faf8] px-3 py-2.5 text-sm text-slate-900 focus:border-[#0F254A] focus:bg-white focus:outline-none sm:col-span-2"
                }
              />
            </div>
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Enrollment Number
              {isStudentRole && <Lock className="h-3 w-3 text-slate-400" />}
            </label>
            <input
              type="text"
              name="enrollmentNo"
              disabled={isStudentRole}
              value={form.enrollmentNo}
              onChange={handleChange}
              placeholder={isStudentRole ? "Assigned by Institution" : ""}
              className={`${isStudentRole ? lockedClass : inputClass} font-mono`}
            />
          </div>
        </div>

        {/* APAAR ID Field */}
        <div className="rounded-2xl border border-[#C7D8F4]/80 bg-[#E8F0FC]/60 p-4 backdrop-blur-xs">
          <label className="block text-xs font-semibold uppercase tracking-wide text-[#0F254A]">
            APAAR ID (12 Digits)
          </label>
          <input
            type="text"
            name="apaarId"
            maxLength={12}
            inputMode="numeric"
            value={form.apaarId}
            onChange={handleChange}
            placeholder="901234567890"
            className={`mt-1.5 w-full max-w-sm rounded-2xl border bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:ring-2 focus:outline-none ${
              apaarError
                ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
                : "border-blue-950/15 focus:border-[#0F254A] focus:ring-[#0F254A]/15"
            }`}
          />
          {apaarError && (
            <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-600">
              <AlertCircle className="h-3.5 w-3.5" /> {apaarError}
            </p>
          )}
          {isIdentityVerified && (
            <p className="mt-2 text-[11px] font-medium text-[#0F254A]/80">
              Security Notice: Modifying verified Name, Date of Birth, or APAAR ID automatically resets institutional verification to Pending and revokes active QR tokens.
            </p>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving || Boolean(apaarError)}
            className="inline-flex items-center gap-2 rounded-full bg-[#0F254A] px-6 py-2.5 text-sm font-bold text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Update Profile"}
          </button>
        </div>
      </div>
    </form>

      {/* Academic & Verified Profile Correction Request Workflow */}
      {isStudentRole && (
        <div className="animate-bento-in stagger-2 v22-card space-y-4 rounded-3xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
                <FileEdit className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-[#0B1D3A]">
                  Request Academic / Profile Correction
                </h3>
                <p className="text-xs text-slate-500">
                  Institution-controlled fields (Course, Branch, Enrollment No, Admission Year) require college officer approval.
                </p>
              </div>
            </div>
          </div>

          {!isLinked || isPendingLink ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs font-medium text-amber-900">
              Link your student account to an approved institution above before submitting academic correction requests.
            </div>
          ) : (
            <form onSubmit={handleCorrectionSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Field to Correct
                </label>
                <select
                  value={corrForm.field}
                  onChange={(e) =>
                    setCorrForm((prev) => ({
                      ...prev,
                      field: e.target.value,
                      requestedValue: "",
                    }))
                  }
                  className={inputClass}
                >
                  <option value="course">Course</option>
                  <option value="branch">Branch / Department</option>
                  <option value="enrollmentNo">Enrollment Number</option>
                  <option value="admissionYear">Admission Year</option>
                  <option value="university">Affiliated University</option>
                  <option value="name">Verified Name</option>
                  <option value="dob">Date of Birth</option>
                  <option value="apaarId">APAAR ID (12 digits)</option>
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Requested Value (Current: {correctionFieldCurrent[corrForm.field] || "Not set"})
                </label>
                <input
                  type={
                    corrForm.field === "dob"
                      ? "date"
                      : corrForm.field === "admissionYear"
                        ? "number"
                        : "text"
                  }
                  value={corrForm.requestedValue}
                  onChange={(e) =>
                    setCorrForm((prev) => ({ ...prev, requestedValue: e.target.value }))
                  }
                  placeholder={`Enter corrected ${corrForm.field}`}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Reason / Supporting Note
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={corrForm.reason}
                    onChange={(e) =>
                      setCorrForm((prev) => ({ ...prev, reason: e.target.value }))
                    }
                    placeholder="e.g. Official branch transfer approved by Dean"
                    className="w-full rounded-2xl border border-blue-950/10 bg-white/55 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0F254A] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submittingCorr}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#0F254A] px-4 py-2 text-xs font-extrabold text-[#93C5FD] transition hover:bg-[#1E40AF] disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submittingCorr ? "Sending..." : "Submit"}
                  </button>
                </div>
              </div>
            </form>
          )}

          {(student.correctionRequests || []).length > 0 && (
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Submitted Correction Requests
              </p>
              {student.correctionRequests.map((reqItem) => (
                <div
                  key={reqItem.id}
                  className="v22-subcard flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-[#0B1D3A]">
                      {(reqItem.requestedFields || []).join(", ")}
                    </span>
                    <span className="mx-2 text-slate-400">→</span>
                    <span className="font-mono text-slate-700">
                      {Object.entries(reqItem.requestedValues || {})
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(" · ")}
                    </span>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Reason: {reqItem.reason}
                      {reqItem.reviewNote ? ` · Officer Note: ${reqItem.reviewNote}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        reqItem.status === "Approved"
                          ? "bg-blue-100 text-blue-800"
                          : reqItem.status === "Rejected"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {reqItem.status}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(reqItem.requestedAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
