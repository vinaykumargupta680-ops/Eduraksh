import { useState } from "react";
import { User, Camera, Save, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { isValidApaar } from "../../utils/apaar";

/**
 * My Profile view allowing students to inspect and update personal & academic identity fields.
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
      toast.success("Photo preview ready — click Save Profile to apply");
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

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      {/* Profile Header & Photo Upload */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-center gap-4">
          {form.photoUrl ? (
            <img
              src={form.photoUrl}
              alt={form.name}
              className="h-16 w-16 rounded-2xl border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-700 text-white">
              <User className="h-8 w-8" />
            </div>
          )}
          <div>
            <h2 className="text-lg font-bold text-slate-900">My Profile</h2>
            <p className="text-xs text-slate-500">
              Manage your identity, contact details, and enrollment records (demo data).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Camera className="h-3.5 w-3.5 text-blue-700" />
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
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {/* Personal Details */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Full Name
          </label>
          <input
            type="text"
            name="name"
            required
            value={form.name}
            onChange={handleChange}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Date of Birth
          </label>
          <input
            type="date"
            name="dob"
            required
            value={form.dob}
            onChange={handleChange}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Gender (Optional)
          </label>
          <select
            name="gender"
            value={form.gender}
            onChange={handleChange}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          >
            <option value="">Select gender</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Non-binary">Non-binary</option>
            <option value="Prefer not to say">Prefer not to say</option>
          </select>
        </div>
      </div>

      {/* Contact Details */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Mobile Number
          </label>
          <input
            type="tel"
            name="mobile"
            value={form.mobile}
            onChange={handleChange}
            placeholder="+91 98100 00000"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Email Address
          </label>
          <input
            type="email"
            name="email"
            required
            value={form.email}
            onChange={handleChange}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>
      </div>

      {/* Academic Identity Details */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            College / Institute
          </label>
          <input
            type="text"
            disabled
            value={student.instituteName || ""}
            className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-600"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Affiliated University
          </label>
          <input
            type="text"
            name="university"
            value={form.university}
            onChange={handleChange}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Course &amp; Branch
          </label>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            <input
              type="text"
              name="course"
              value={form.course}
              onChange={handleChange}
              placeholder="B.Tech"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <input
              type="text"
              name="branch"
              value={form.branch}
              onChange={handleChange}
              placeholder="Branch"
              className="col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Enrollment Number
          </label>
          <input
            type="text"
            name="enrollmentNo"
            value={form.enrollmentNo}
            onChange={handleChange}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>
      </div>

      {/* APAAR ID Field */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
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
          className={`mt-1.5 w-full max-w-sm rounded-lg border bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:ring-2 focus:outline-none ${
            apaarError
              ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
              : "border-slate-300 focus:border-blue-600 focus:ring-blue-600/20"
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
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Update Profile"}
        </button>
      </div>
    </form>
  );
}
