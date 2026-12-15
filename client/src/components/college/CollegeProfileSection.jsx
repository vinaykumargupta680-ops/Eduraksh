import { useState } from "react";
import { Building2, Save, CheckCircle2 } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { normalizeGradingConfig } from "../../utils/apaar";

/**
 * College Profile: inspect accreditation/AISHE details and edit campus & nodal officer metadata.
 */
export default function CollegeProfileSection({ institute, stats, onUpdated }) {
  const { user } = useAuth();
  const initialRules = normalizeGradingConfig(institute?.gradingConfig);
  const [form, setForm] = useState({
    name: institute?.name || "",
    address: institute?.address || "",
    city: institute?.city || "",
    state: institute?.state || "",
    university: institute?.university || "",
    defaultProgramCredits: institute?.defaultProgramCredits ?? "",
    gradingScale: String(initialRules.scale),
    gradingMethod: initialRules.method,
    cgpaMethod: initialRules.cgpaMethod,
    passMarks: String(initialRules.passMarks),
    nodalName: institute?.nodalOfficer?.name || "",
    nodalDesignation: institute?.nodalOfficer?.designation || "",
    nodalEmail: institute?.nodalOfficer?.email || "",
    nodalPhone: institute?.nodalOfficer?.phone || "",
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apaarApi.updateCollegeProfile(
        institute.id,
        {
          ...form,
          gradingConfig: {
            scale: Number(form.gradingScale) === 4 ? 4 : 10,
            method: form.gradingMethod,
            cgpaMethod: form.cgpaMethod,
            passMarks: Number(form.passMarks) || 40,
          },
        },
        user
      );
      toast.success("College & Nodal Officer profile updated");
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "mt-1 w-full rounded-2xl border border-blue-950/10 bg-[#F7FAFE] px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-[#1D4ED8] focus:bg-white";

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {/* V22 Crisp White Institution Header Card (Video 00:03) */}
      <div className="animate-bento-in v22-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#E4EEFC] text-[#0F254A]">
            <Building2 className="h-7 w-7" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold tracking-tight text-[#0F254A]">
                {institute?.name}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E4EEFC] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#0F254A]">
                <CheckCircle2 className="h-3 w-3 text-[#1D4ED8]" />
                {institute?.status || "Approved"}
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-[#556B8D]">
              Code: {institute?.code} · AISHE: {institute?.aisheCode} · {institute?.university}
            </p>
          </div>
        </div>
      </div>

      {/* 3 Minimal White KPI Cards (Video 00:03) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="animate-bento-in stagger-1 v22-card rounded-3xl p-5">
          <p className="text-xs font-semibold text-[#556B8D]">Enrolled Students</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#0F254A]">
            {stats?.totalStudents ?? 0}
          </p>
          <p className="mt-1 text-[11px] font-medium text-[#556B8D]">
            Campus APAAR cohort
          </p>
        </div>
        <div className="animate-bento-in stagger-2 v22-card rounded-3xl p-5">
          <p className="text-xs font-semibold text-[#556B8D]">Academic Records</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#0F254A]">
            {stats?.totalRecords ?? 0}
          </p>
          <p className="mt-1 text-[11px] font-medium text-[#556B8D]">
            Semester transcripts issued
          </p>
        </div>
        <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-5">
          <p className="text-xs font-semibold text-[#556B8D]">QR Verifications</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#0F254A]">
            {stats?.qrScans ?? 0}
          </p>
          <p className="mt-1 text-[11px] font-medium text-[#556B8D]">
            Verified credential scans
          </p>
        </div>
      </div>

      <div className="animate-bento-in stagger-1 v22-card no-3d-tilt space-y-5 rounded-3xl p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-bold text-slate-600">
              Institution Name
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">
              Affiliated University
            </label>
            <input
              value={form.university}
              onChange={(e) => setForm((f) => ({ ...f, university: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-slate-600">
              Campus Address
            </label>
            <input
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">City</label>
            <input
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">State</label>
            <input
              value={form.state}
              onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">
              Default Program Credits (Optional)
            </label>
            <input
              type="number"
              min={1}
              max={400}
              value={form.defaultProgramCredits}
              onChange={(e) =>
                setForm((f) => ({ ...f, defaultProgramCredits: e.target.value }))
              }
              placeholder="e.g. 160"
              className={inputCls}
            />
          </div>
        </div>

        <div className="v22-subcard no-3d-tilt rounded-2xl p-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0F254A]">
            Institutional Grading &amp; CGPA Rules
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="text-xs font-semibold text-slate-600">GPA Scale</label>
              <select
                value={form.gradingScale}
                onChange={(e) =>
                  setForm((f) => ({ ...f, gradingScale: e.target.value }))
                }
                className={inputCls}
              >
                <option value="10">10-Point Scale</option>
                <option value="4">4-Point Scale</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">SGPA Method</label>
              <select
                value={form.gradingMethod}
                onChange={(e) =>
                  setForm((f) => ({ ...f, gradingMethod: e.target.value }))
                }
                className={inputCls}
              >
                <option value="percentage_direct">Percentage / Scale</option>
                <option value="grade_points">Letter Grade Points</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">CGPA Formula</label>
              <select
                value={form.cgpaMethod}
                onChange={(e) =>
                  setForm((f) => ({ ...f, cgpaMethod: e.target.value }))
                }
                className={inputCls}
              >
                <option value="credit_weighted">Credit-Weighted</option>
                <option value="simple_average">Simple Average</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Pass Marks (%)</label>
              <input
                type="number"
                min={1}
                max={95}
                value={form.passMarks}
                onChange={(e) =>
                  setForm((f) => ({ ...f, passMarks: e.target.value }))
                }
                className={inputCls}
              />
            </div>
          </div>
        </div>

        <div className="v22-subcard no-3d-tilt rounded-2xl p-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0F254A]">
            Principal / Campus Nodal Officer Contact
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">Name</label>
              <input
                value={form.nodalName}
                onChange={(e) => setForm((f) => ({ ...f, nodalName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Designation</label>
              <input
                value={form.nodalDesignation}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nodalDesignation: e.target.value }))
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Email</label>
              <input
                type="email"
                value={form.nodalEmail}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nodalEmail: e.target.value }))
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Phone</label>
              <input
                value={form.nodalPhone}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nodalPhone: e.target.value }))
                }
                className={inputCls}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#0F254A] px-5 py-2.5 text-xs font-extrabold text-[#93C5FD] shadow-sm transition hover:bg-[#1E40AF] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save College Profile"}
          </button>
        </div>
      </div>
    </form>
  );
}
