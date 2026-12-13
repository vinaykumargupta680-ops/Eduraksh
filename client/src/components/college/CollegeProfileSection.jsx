import { useState } from "react";
import { Building2, Save } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";

/**
 * College Profile: inspect accreditation/AISHE details and edit campus & nodal officer metadata.
 */
export default function CollegeProfileSection({ institute, onUpdated }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    name: institute?.name || "",
    address: institute?.address || "",
    city: institute?.city || "",
    state: institute?.state || "",
    university: institute?.university || "",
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
      await apaarApi.updateCollegeProfile(institute.id, form, user);
      toast.success("College & Nodal Officer profile updated");
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "mt-1 w-full rounded-2xl border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-[#195e4a] focus:bg-white";

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="animate-bento-in v22-hero flex flex-wrap items-center justify-between gap-4 rounded-[26px] p-6 text-white">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#9ce5c4] text-[#102d24] shadow">
            <Building2 className="h-7 w-7" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
              Code: {institute?.code} · AISHE: {institute?.aisheCode}
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold tracking-tight">
              {institute?.name}
            </h2>
            <p className="text-xs text-emerald-100/85">
              {institute?.university} · Status: {(institute?.status || "pending").toUpperCase()}
            </p>
          </div>
        </div>
      </div>

      <div className="animate-bento-in stagger-1 v22-card space-y-5 rounded-3xl p-5 sm:p-6">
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
              required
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
              required
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">State</label>
            <input
              required
              value={form.state}
              onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
              className={inputCls}
            />
          </div>
        </div>

        <div className="v22-subcard rounded-2xl p-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#13352b]">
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
            className="inline-flex items-center gap-2 rounded-full bg-[#13352b] px-5 py-2.5 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:bg-[#1a473a] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save College Profile"}
          </button>
        </div>
      </div>
    </form>
  );
}
