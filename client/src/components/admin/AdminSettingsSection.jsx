import { useState } from "react";
import {
  Settings,
  KeyRound,
  LogOut,
  RotateCcw,
  ShieldAlert,
  Lock,
} from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";

/**
 * Admin Settings: profile summary, password update, prototype & safety disclosures,
 * session auto-logout status, sign out, and fictional demo store reset (V22 emerald theme).
 */
export default function AdminSettingsSection({
  integrations,
  stats,
  dataScope = "all",
  onUpdated,
}) {
  const { user, logout } = useAuth();
  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPw, setSavingPw] = useState(false);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!pwForm.currentPassword || !pwForm.newPassword) {
      toast.error("Enter your current password and a new password");
      return;
    }
    if (pwForm.newPassword.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    setSavingPw(true);
    try {
      await apaarApi.changePassword(
        user?.id,
        pwForm.currentPassword,
        pwForm.newPassword,
        user
      );
      toast.success("Administrator password updated");
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not update password");
    } finally {
      setSavingPw(false);
    }
  };

  const handleResetDemo = async () => {
    try {
      await apaarApi.resetDemo();
      toast.success("Demo dataset restored to initial fictional seed state");
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not reset demo data");
    }
  };

  return (
    <div className="space-y-4">
      <div className="animate-bento-in v22-card rounded-3xl p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
            <Settings className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0B1D3A] sm:text-lg">
              Administrator Account &amp; Platform Settings
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600">
              Manage credentials, session security, and external API / sandbox status.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Profile + Governance Disclosures */}
        <div className="animate-bento-in stagger-1 space-y-4 lg:col-span-5">
          <div className="v22-card rounded-3xl p-5">
            <h3 className="text-base font-extrabold text-[#0B1D3A]">
              Active Administrator Profile
            </h3>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-2 rounded-2xl bg-[#F7FAFE] px-3.5 py-2.5">
                <dt className="text-slate-500">Name</dt>
                <dd className="font-bold text-[#0B1D3A]">{user?.name}</dd>
              </div>
              <div className="flex justify-between gap-2 rounded-2xl bg-[#F7FAFE] px-3.5 py-2.5">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-semibold text-slate-800">{user?.email}</dd>
              </div>
              <div className="flex justify-between gap-2 rounded-2xl bg-[#F7FAFE] px-3.5 py-2.5">
                <dt className="text-slate-500">Role</dt>
                <dd className="rounded-full bg-[#0F254A] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#93C5FD]">
                  {user?.role || "admin"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#C7D8F4] bg-[#E8F0FC] px-3.5 py-2.5">
                <dt className="flex items-center gap-1.5 font-medium text-[#0F254A]">
                  <Lock className="h-3.5 w-3.5" /> Session Policy
                </dt>
                <dd className="font-bold text-[#0B1D3A]">
                  Auto-Logout on Close
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={logout}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-blue-950/10 bg-[#F3F6FB] px-4 py-2 text-xs font-bold text-[#0B1D3A] transition hover:bg-[#E8F0FC]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Demo Data
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-[#f5d0a1] bg-[#fff7eb] p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-800" />
              <h3 className="text-sm font-bold text-[#462c0b]">
                Official APAAR &amp; AICTE API Readiness
              </h3>
            </div>
            <div className="mt-2.5 space-y-2 text-xs text-[#5e3d12]">
              <div className="rounded-2xl bg-white/75 px-3 py-2">
                <p className="font-bold text-[#0B1D3A]">
                  APAAR / DigiLocker Gateway:{" "}
                  <span className="text-amber-700">
                    {integrations?.apaarGateway?.configured
                      ? "Configured"
                      : "Not Connected (Simulation Only)"}
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {integrations?.apaarGateway?.reason ||
                    "Configure APAAR_GATEWAY_ENABLED=true and official credentials in server/.env when authorized."}
                </p>
              </div>
              <div className="rounded-2xl bg-white/75 px-3 py-2">
                <p className="font-bold text-[#0B1D3A]">
                  AICTE Registry API:{" "}
                  <span className="text-amber-700">
                    {integrations?.aicteRegistry?.configured
                      ? "Configured"
                      : "Not Connected (Simulation Only)"}
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {integrations?.aicteRegistry?.reason ||
                    "Configure AICTE_API_ENABLED=true and official API key in server/.env when provisioned."}
                </p>
              </div>
              {stats && (
                <p className="text-[11px] font-semibold">
                  • Separation Active: {stats.realStudents ?? 0} monitored student(s) (
                  {stats.registeredStudents ?? 0} registered +{" "}
                  {stats.uncertainStudents ?? 0} uncertain) &amp;{" "}
                  {stats.realInstitutions ?? 0} institution(s) ·{" "}
                  {stats.syntheticTestStudents ?? 0} isolated synthetic test ·{" "}
                  {stats.demoStudents ?? 0} demo records.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Change Password */}
        <form
          onSubmit={handlePasswordSubmit}
          className="animate-bento-in stagger-2 v22-card space-y-3.5 rounded-3xl p-5 lg:col-span-7"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E2ECFB] text-[#0F254A]">
              <KeyRound className="h-4 w-4" />
            </span>
            <h3 className="text-base font-extrabold text-[#0B1D3A]">
              Change Administrator Password
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Update your administrator password. Password changes are recorded in the Audit Trail without storing plaintext in logs.
          </p>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Current Password
            </label>
            <input
              type="password"
              value={pwForm.currentPassword}
              onChange={(e) =>
                setPwForm((f) => ({ ...f, currentPassword: e.target.value }))
              }
              placeholder={
                dataScope === "demo"
                  ? "Enter current password (demo default: demo123)"
                  : "Enter current password"
              }
              className="w-full rounded-2xl border border-blue-950/10 bg-[#F7FAFE] px-3.5 py-2.5 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                New Password
              </label>
              <input
                type="password"
                value={pwForm.newPassword}
                onChange={(e) =>
                  setPwForm((f) => ({ ...f, newPassword: e.target.value }))
                }
                placeholder="Min 6 characters"
                className="w-full rounded-2xl border border-blue-950/10 bg-[#F7FAFE] px-3.5 py-2.5 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Confirm New Password
              </label>
              <input
                type="password"
                value={pwForm.confirmPassword}
                onChange={(e) =>
                  setPwForm((f) => ({ ...f, confirmPassword: e.target.value }))
                }
                placeholder="Re-enter new password"
                className="w-full rounded-2xl border border-blue-950/10 bg-[#F7FAFE] px-3.5 py-2.5 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={savingPw}
              className="rounded-full bg-[#0F254A] px-5 py-2.5 text-xs font-bold text-[#93C5FD] shadow-xs transition hover:bg-[#1E40AF] disabled:opacity-60"
            >
              {savingPw ? "Updating Password..." : "Update Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
