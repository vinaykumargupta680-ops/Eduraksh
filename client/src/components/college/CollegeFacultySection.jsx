import { useState } from "react";
import { Users, Plus, Mail, BookMarked, X } from "lucide-react";
import toast from "react-hot-toast";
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
    programs: "B.Tech, M.Tech",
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
        programs: "B.Tech, M.Tech",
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
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
            <Users className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0d261f]">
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
          className="inline-flex items-center gap-1.5 rounded-full bg-[#13352b] px-4.5 py-2 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1a473a]"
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
            return (
              <div
                key={dept.id}
                className={`animate-bento-in ${staggers[idx % staggers.length]} v22-card flex flex-col justify-between rounded-3xl p-5 hover:-translate-y-1`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#13352b] px-3 py-0.5 font-mono text-xs font-extrabold text-[#9ce5c4]">
                      {dept.code}
                    </span>
                    <span className="rounded-full bg-[#e1f2e9] px-2.5 py-0.5 text-[11px] font-bold text-[#13352b]">
                      {dept.facultyCount} Faculty
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-extrabold text-[#0d261f]">
                    {dept.name}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-slate-700">
                    HOD: {dept.hod}
                  </p>
                  {dept.coordinatorEmail && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <Mail className="h-3.5 w-3.5 text-[#195e4a]" />
                      {dept.coordinatorEmail}
                    </p>
                  )}
                </div>

                <div className="v22-subcard mt-4 flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#13352b]">
                    <BookMarked className="h-3.5 w-3.5" />
                    {(dept.programs || []).join(", ")}
                  </span>
                  <span className="font-extrabold text-[#0d261f]">
                    {deptStudents} Students
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleAddDepartment}
            className="animate-tab-enter w-full max-w-md space-y-3.5 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#0d261f]">
                Add Academic Department
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-[#eef5f1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Department Name
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Data Science & AI"
                  className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3 py-2 text-xs outline-none focus:border-[#195e4a]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Code
                </label>
                <input
                  type="text"
                  required
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                  placeholder="DSAI"
                  className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3 py-2 font-mono text-xs uppercase outline-none focus:border-[#195e4a]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                HOD / Nodal Coordinator
              </label>
              <input
                type="text"
                required
                value={form.hod}
                onChange={(e) => setForm((f) => ({ ...f, hod: e.target.value }))}
                placeholder="Dr. Ananya Tiwari"
                className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs outline-none focus:border-[#195e4a]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Faculty Count
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.facultyCount}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, facultyCount: e.target.value }))
                  }
                  className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs outline-none focus:border-[#195e4a]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Programs
                </label>
                <input
                  type="text"
                  value={form.programs}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, programs: e.target.value }))
                  }
                  className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs outline-none focus:border-[#195e4a]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Coordinator Email
              </label>
              <input
                type="email"
                value={form.coordinatorEmail}
                onChange={(e) =>
                  setForm((f) => ({ ...f, coordinatorEmail: e.target.value }))
                }
                placeholder="hod.dsai@vidyasatya.edu.in"
                className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs outline-none focus:border-[#195e4a]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#13352b] px-5 py-2 text-xs font-bold text-[#9ce5c4] hover:bg-[#1a473a] disabled:opacity-60"
              >
                {saving ? "Adding..." : "Save Department"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
