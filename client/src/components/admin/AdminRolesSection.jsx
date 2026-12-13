import { useMemo, useState } from "react";
import { UserCog, Plus, Shield, Power, X, Lock } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime } from "../../utils/apaar";

const ROLE_HIERARCHY = [
  {
    role: "Super Admin (Platform Governance)",
    scope: "System-wide Oversight",
    permissions:
      "Institution onboarding, role assignment, audit trail, compliance export, system settings",
    cls: "bg-[#13352b] text-[#9ce5c4]",
  },
  {
    role: "Authorized Officer / AICTE Reviewer",
    scope: "Cross-Institution Monitoring",
    permissions:
      "Review APAAR verifications, academic dossiers, analytics, announcements (APAAR IDs masked)",
    cls: "bg-[#195e4a] text-white",
  },
  {
    role: "Institute Admin / Nodal Officer",
    scope: "Single College Scope",
    permissions:
      "Submit student enrollment records, verify institutional documents, issue credentials",
    cls: "bg-[#f4b975] text-[#102d24]",
  },
  {
    role: "Student (Record Owner)",
    scope: "Self Profile & Consent",
    permissions:
      "Manage academic wallet, submit simulated APAAR status, approve/revoke QR verification consent",
    cls: "bg-[#e7f4ed] text-[#13352b]",
  },
];

const GOVERNANCE_ACTIONS = new Set([
  "ROLE_USER_ASSIGNED",
  "USER_STATUS_CHANGED",
  "INSTITUTION_ONBOARDED",
  "INSTITUTION_STATUS_UPDATED",
  "PASSWORD_CHANGED",
]);

/**
 * Admin & Role Management: hierarchical role matrix, assign college/admin role accounts,
 * enable/disable accounts, and admin governance activity logs (V22 emerald theme).
 */
export default function AdminRolesSection({
  users = [],
  institutes = [],
  auditLogs = [],
  onUpdated,
}) {
  const { user } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [busyUserId, setBusyUserId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "institute",
    instituteId: institutes[0]?.id || "inst-1",
    password: "",
  });

  const instMap = useMemo(() => {
    const map = new Map();
    for (const i of institutes) map.set(i.id, i.name);
    return map;
  }, [institutes]);

  const adminLogs = useMemo(
    () => auditLogs.filter((l) => GOVERNANCE_ACTIONS.has(l.action)).slice(0, 8),
    [auditLogs]
  );

  const handleToggleUser = async (targetUser) => {
    setBusyUserId(targetUser.id);
    try {
      await apaarApi.toggleUserStatus(targetUser.id, user);
      toast.success(
        `${targetUser.name} is now ${
          targetUser.status === "Active" ? "Suspended" : "Active"
        }`
      );
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not update user status");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleAssignUser = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apaarApi.assignAdminRoleUser(
        {
          ...form,
          password: form.password.trim() || "demo123",
        },
        user
      );
      toast.success(`Assigned ${form.role} account for ${form.name}`);
      setModalOpen(false);
      setForm({
        name: "",
        email: "",
        role: "institute",
        instituteId: institutes[0]?.id || "inst-1",
        password: "",
      });
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Assignment failed");
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      header: "Account Holder",
      key: "name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          <p className="text-[11px] text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      header: "Role & Scope",
      key: "role",
      render: (row) => (
        <div>
          <span className="inline-block rounded-full bg-[#e7f4ed] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#13352b]">
            {row.role}
          </span>
          {row.instituteId && (
            <p className="mt-0.5 text-[11px] text-slate-500">
              {instMap.get(row.instituteId) || row.instituteId}
            </p>
          )}
        </div>
      ),
    },
    {
      header: "Status",
      key: "status",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            row.status === "Active"
              ? "bg-emerald-50 text-emerald-700"
              : "bg-rose-50 text-rose-700"
          }`}
        >
          {row.status}
        </span>
      ),
    },
    {
      header: "Access Control",
      key: "actions",
      render: (row) => {
        const isSelf = row.id === user?.id;
        return (
          <button
            type="button"
            disabled={isSelf || busyUserId === row.id}
            onClick={() => handleToggleUser(row)}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
              row.status === "Active"
                ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            {isSelf ? "Current Admin" : row.status === "Active" ? "Disable" : "Enable"}
          </button>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="animate-bento-in v22-card flex flex-col gap-3 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
              <UserCog className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#0d261f] sm:text-lg">
                Admin &amp; Role Governance
              </h2>
              <p className="mt-0.5 text-xs font-medium text-slate-600">
                Configure hierarchical RBAC roles, assign college nodal admins, and activate or suspend accounts.
              </p>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#13352b] px-5 py-2.5 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1a473a]"
        >
          <Plus className="h-4 w-4" />
          Assign Admin / College Role
        </button>
      </div>

      {/* Role Hierarchy Matrix */}
      <div className="animate-bento-in stagger-1 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {ROLE_HIERARCHY.map((item) => (
          <div
            key={item.role}
            className="v22-card rounded-3xl p-4 hover:-translate-y-0.5"
          >
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${item.cls}`}
            >
              <Shield className="h-3 w-3" /> {item.scope}
            </span>
            <h3 className="mt-2.5 text-sm font-extrabold text-[#0d261f]">
              {item.role}
            </h3>
            <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600">
              {item.permissions}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="animate-bento-in stagger-2 v22-card rounded-3xl p-5 lg:col-span-8">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-extrabold text-[#0d261f]">
              Platform &amp; Institutional Accounts
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#13352b] px-3 py-0.5 text-[11px] font-bold text-[#9ce5c4]">
              <Lock className="h-3 w-3" /> Role-Protected
            </span>
          </div>
          <DataTable
            variant="emerald"
            columns={columns}
            data={users}
            emptyTitle="No accounts found"
            emptyMessage="Assign an administrator or institution nodal officer to begin."
          />
        </div>

        <div className="animate-bento-in stagger-3 v22-card rounded-3xl p-5 lg:col-span-4">
          <h3 className="text-base font-extrabold text-[#0d261f]">
            Admin Governance Activity
          </h3>
          <div className="mt-3 space-y-2.5">
            {adminLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No role changes recorded yet.</p>
            ) : (
              adminLogs.map((log) => (
                <div
                  key={log.id}
                  className="v22-subcard rounded-2xl px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold text-[#13352b]">
                      {log.action}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-800">
                    {log.target}
                  </p>
                  <p className="text-[11px] text-slate-500">{log.details}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Assign Role Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleAssignUser}
            className="animate-tab-enter w-full max-w-md space-y-3.5 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#112e25]">
                Assign Admin / Nodal Officer
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-[#eef5f1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g., Dr. Rituja Kulkarni"
                className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs outline-none focus:border-[#195e4a] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Official Email
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="nodal.officer@vidyasatya.edu.in"
                className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs outline-none focus:border-[#195e4a] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Assign Role
              </label>
              <select
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs font-medium text-[#112e25] outline-none focus:border-[#195e4a] focus:bg-white"
              >
                <option value="institute">Institute Admin (College Nodal)</option>
                <option value="aicte">Authorized AICTE Officer</option>
                <option value="admin">Platform Admin</option>
              </select>
            </div>

            {form.role === "institute" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Assigned Institution
                </label>
                <select
                  value={form.instituteId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, instituteId: e.target.value }))
                  }
                  className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs font-medium text-[#112e25] outline-none focus:border-[#195e4a] focus:bg-white"
                >
                  {institutes.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name} ({inst.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Temporary Demo Passcode (optional)
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(e) =>
                  setForm((f) => ({ ...f, password: e.target.value }))
                }
                placeholder="Defaults to demo123"
                className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs outline-none focus:border-[#195e4a] focus:bg-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-[#13352b] px-5 py-2 text-xs font-bold text-white hover:bg-[#1a473a] disabled:opacity-60"
              >
                {submitting ? "Assigning..." : "Create Account"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
