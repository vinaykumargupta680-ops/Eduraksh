import { useState } from "react";
import { User, Camera, Save, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { isValidApaar } from "../../utils/apaar";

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
      await apaarApi.updateStudentProfile(student.id, form, user);
      toast.success("Student profile updated successfully");
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "mt-1.5 w-full rounded-2xl border border-emerald-950/10 bg-white/55 px-3.5 py-2.5 text-sm text-slate-900 backdrop-blur-xs transition focus:border-[#13352b] focus:bg-white/90 focus:ring-2 focus:ring-[#13352b]/15 focus:outline-none";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Dark Forest-Emerald Profile Hero Header */}
      <div className="animate-bento-in flex flex-wrap items-center justify-between gap-4 rounded-[26px] border border-white/15 bg-gradient-to-r from-[#13352b]/90 via-[#173f33]/88 to-[#1c4b3d]/88 p-6 text-white shadow-md backdrop-blur-md">
        <div className="flex items-center gap-4">
          {form.photoUrl ? (
            <img
              src={form.photoUrl}
              alt={form.name}
              className="h-16 w-16 rounded-2xl border-2 border-[#9ce5c4]/50 object-cover shadow"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#9ce5c4] text-[#102d24] shadow">
              <User className="h-8 w-8" />
            </div>
          )}
          <div>
            <h2 className="text-xl font-bold tracking-tight">
              {form.name || "Student Profile"}
            </h2>
            <p className="mt-0.5 text-xs text-emerald-100/80">
              Manage your identity, contact details, and enrollment records (demo data).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#f4b975] px-4 py-2 text-xs font-bold text-[#102d24] transition hover:bg-[#f7c88f]">
            <Camera className="h-3.5 w-3.5" />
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
              className="rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {/* Bento Form Body */}
      <div className="animate-bento-in stagger-1 space-y-6 rounded-3xl border border-white/65 bg-white/65 p-4 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md sm:p-6">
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
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Mobile Number
            </label>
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
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Email Address
            </label>
            <input
              type="email"
              name="email"
              required
              value={form.email}
              onChange={handleChange}
              className={inputClass}
            />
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
              value={student.instituteName || ""}
              className="mt-1.5 w-full cursor-not-allowed rounded-2xl border border-slate-200 bg-slate-100/80 px-3.5 py-2.5 text-sm text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Affiliated University
            </label>
            <input
              type="text"
              name="university"
              value={form.university}
              onChange={handleChange}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Course &amp; Branch
            </label>
            <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                name="course"
                value={form.course}
                onChange={handleChange}
                placeholder="B.Tech"
                className="rounded-2xl border border-emerald-950/10 bg-[#f6faf8] px-3 py-2.5 text-sm text-slate-900 focus:border-[#13352b] focus:bg-white focus:outline-none"
              />
              <input
                type="text"
                name="branch"
                value={form.branch}
                onChange={handleChange}
                placeholder="Branch"
                className="rounded-2xl border border-emerald-950/10 bg-[#f6faf8] px-3 py-2.5 text-sm text-slate-900 focus:border-[#13352b] focus:bg-white focus:outline-none sm:col-span-2"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Enrollment Number
            </label>
            <input
              type="text"
              name="enrollmentNo"
              value={form.enrollmentNo}
              onChange={handleChange}
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>

        {/* APAAR ID Field */}
        <div className="rounded-2xl border border-[#c7e2d3]/80 bg-[#e7f4ed]/60 p-4 backdrop-blur-xs">
          <label className="block text-xs font-semibold uppercase tracking-wide text-[#13352b]">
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
                : "border-emerald-950/15 focus:border-[#13352b] focus:ring-[#13352b]/15"
            }`}
          />
          {apaarError && (
            <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-600">
              <AlertCircle className="h-3.5 w-3.5" /> {apaarError}
            </p>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving || Boolean(apaarError)}
            className="inline-flex items-center gap-2 rounded-full bg-[#13352b] px-6 py-2.5 text-sm font-bold text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-[#1a473a] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Update Profile"}
          </button>
        </div>
      </div>
    </form>
  );
}
