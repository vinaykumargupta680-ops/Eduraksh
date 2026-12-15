import { useState } from "react";
import { Users, Plus, Mail, BookMarked } from "lucide-react";
import toast from "react-hot-toast";
import EmeraldModal from "../common/EmeraldModal";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";

/**
 * Faculty & Departments: manage campus academic departments, HODs, faculty counts,
 * and program offerings mapped to student enrollment cohorts.
 */
export default function CollegeFacultySection({
  instituteId,
  departments = [],
  students = [],
  onUpdated,
}) {
  const { user } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    code: "",
    hod: "",
    coordinatorEmail: "",
    facultyCount: "12",
    programs: "",
    requiredCredits: "",
  });

  const handleAddDepartment = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apaarApi.addCollegeDepartment(instituteId, form, user);
      toast.success(`Department ${form.name} added`);
      setModalOpen(false);
      setForm({
        name: "",
        code: "",
        hod: "",
        coordinatorEmail: "",
        facultyCount: "12",
        programs: "",
        requiredCredits: "",
      });
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not add department");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="animate-bento-in v22-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
            <Users className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0B1D3A]">
              Faculty &amp; Academic Departments
            </h2>
            <p className="text-xs font-medium text-slate-600">
              Campus departments, nodal HODs, and student intake mapping.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0F254A] px-4.5 py-2 text-xs font-extrabold text-[#93C5FD] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1E40AF]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Department
        </button>
      </div>

      {departments.length === 0 ? (
        <div className="v22-card rounded-3xl p-8 text-center text-sm text-slate-500">
          No departments configured for this institution yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept, idx) => {
            const deptStudents = students.filter((s) =>
              s.branch.toLowerCase().includes(dept.name.split(" ")[0].toLowerCase())
            ).length;
            const staggers = ["stagger-1", "stagger-2", "stagger-3"];
            const banners = ["bg-[#E4EEFC]", "bg-[#EEF3FB]", "bg-[#f3efe4]"];
            return (
              <div
                key={dept.id}
                className={`animate-bento-in ${staggers[idx % staggers.length]} v22-card flex flex-col justify-between rounded-3xl p-4 hover:-translate-y-1`}
              >
                <div>
                  <div
                    className={`relative flex h-24 items-center justify-center rounded-2xl ${banners[idx % banners.length]}`}
                  >
                    <span className="rounded-2xl bg-[#0F254A] px-4 py-2 font-mono text-sm font-extrabold tracking-wide text-[#93C5FD] shadow-xs">
                      {dept.code}
                    </span>
                    <span className="absolute top-2.5 right-2.5 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-[#0F254A] shadow-xs">
                      {dept.facultyCount} Faculty
                    </span>
                  </div>
                  <h3 className="mt-3.5 text-base font-extrabold text-[#0F254A]">
                    {dept.name}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-slate-700">
                    HOD: {dept.hod}
                  </p>
                  {dept.coordinatorEmail && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <Mail className="h-3.5 w-3.5 text-[#1D4ED8]" />
                      {dept.coordinatorEmail}
                    </p>
                  )}
                </div>

                <div className="v22-subcard mt-4 flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F254A]">
                    <BookMarked className="h-3.5 w-3.5" />
                    {(dept.programs || []).join(", ")}
                  </span>
                  <span className="font-extrabold text-[#0B1D3A]">
                    {deptStudents} Students
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <EmeraldModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        disabled={saving}
        icon={Users}
        maxWidth="max-w-md"
        title="Add Academic Department"
        subtitle="Configure department HOD and cohort programs"
      >
        <form onSubmit={handleAddDepartment} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
                Department Name
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Data Science & AI"
                className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
                Code
              </label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="DSAI"
                className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3 py-2 font-mono text-xs uppercase outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
              HOD / Nodal Coordinator
            </label>
            <input
              type="text"
              required
              value={form.hod}
              onChange={(e) => setForm((f) => ({ ...f, hod: e.target.value }))}
              placeholder="Dr. Ananya Tiwari"
              className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
                Faculty Count
              </label>
              <input
                type="number"
                min={1}
                value={form.facultyCount}
                onChange={(e) =>
                  setForm((f) => ({ ...f, facultyCount: e.target.value }))
                }
                className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
                Programs
              </label>
              <input
                type="text"
                value={form.programs}
                onChange={(e) =>
                  setForm((f) => ({ ...f, programs: e.target.value }))
                }
                placeholder="e.g. B.Tech, M.Tech"
                className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
                Coordinator Email
              </label>
              <input
                type="email"
                value={form.coordinatorEmail}
                onChange={(e) =>
                  setForm((f) => ({ ...f, coordinatorEmail: e.target.value }))
                }
                placeholder="hod.dsai@eduraksh.edu.in"
                className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
                Required Credits (Optional)
              </label>
              <input
                type="number"
                min={1}
                max={400}
                value={form.requiredCredits}
                onChange={(e) =>
                  setForm((f) => ({ ...f, requiredCredits: e.target.value }))
                }
                placeholder="e.g. 160"
                className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-blue-950/10 pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-full border border-blue-950/15 bg-[#F3F6FB] px-4 py-2 text-xs font-bold text-[#0B1D3A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#0F254A] px-5 py-2 text-xs font-extrabold text-[#93C5FD] hover:bg-[#1E40AF] disabled:opacity-60"
            >
              {saving ? "Adding..." : "Save Department"}
            </button>
          </div>
        </form>
      </EmeraldModal>
    </div>
  );
}
