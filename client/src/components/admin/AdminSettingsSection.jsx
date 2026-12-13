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
 * session auto-logout status, sign out, and fictional demo store reset.
 */
export default function AdminSettingsSection({ onUpdated }) {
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
      toast.success("Admin password updated for this demo session");
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not update password");
    } finally {
      setSavingPw(false);
    }
  };

  const handleResetDemo = () => {
    apaarApi.resetDemo();
    toast.success("Demo dataset restored to initial fictional seed state");
    onUpdated?.();
  };

  return (
    <div className="space-y-4">
      <div className="animate-bento-in rounded-3xl border border-blue-950/5 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-[#0f2454]" />
          <h2 className="text-base font-extrabold text-[#0f2454] sm:text-lg">
            Administrator Account & Prototype Settings
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Manage credentials, session security, and fictional demo data controls.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Profile + Governance Disclosures */}
        <div className="animate-bento-in stagger-1 space-y-4 lg:col-span-5">
          <div className="rounded-3xl border border-blue-950/5 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-bold text-[#0f2454]">
              Active Administrator Profile
            </h3>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-2 rounded-2xl bg-slate-50 px-3.5 py-2.5">
                <dt className="text-slate-500">Name</dt>
                <dd className="font-bold text-slate-900">{user?.name}</dd>
              </div>
              <div className="flex justify-between gap-2 rounded-2xl bg-slate-50 px-3.5 py-2.5">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-semibold text-slate-800">{user?.email}</dd>
              </div>
              <div className="flex justify-between gap-2 rounded-2xl bg-slate-50 px-3.5 py-2.5">
                <dt className="text-slate-500">Role</dt>
                <dd className="rounded-full bg-[#0f2454] px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                  {user?.role || "admin"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-emerald-50/80 px-3.5 py-2.5">
                <dt className="flex items-center gap-1.5 font-medium text-emerald-900">
                  <Lock className="h-3.5 w-3.5" /> Session Policy
                </dt>
                <dd className="font-bold text-emerald-700">
                  Auto-Logout on Close
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={logout}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Demo Data
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-5 shadow-xs">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-800" />
              <h3 className="text-sm font-bold text-amber-950">
                Prototype Governance Notice
              </h3>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-amber-900">
              <li>
                • <strong>Proposed Hackathon Prototype:</strong> This AICTE Admin
                Console demonstrates governance workflows and is not an official
                AICTE or APAAR production system.
              </li>
              <li>
                • <strong>Demo / Simulated Mode:</strong> Verification outcomes
                reflect local simulated workflows rather than live ABC/APAAR
                government APIs.
              </li>
              <li>
                • <strong>Privacy Safeguard:</strong> APAAR identifiers remain
                strictly masked across oversight tables and CSV exports.
              </li>
            </ul>
          </div>
        </div>

        {/* Change Password */}
        <form
          onSubmit={handlePasswordSubmit}
          className="animate-bento-in stagger-2 space-y-3.5 rounded-3xl border border-blue-950/5 bg-white p-5 shadow-xs lg:col-span-7"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-blue-700" />
            <h3 className="text-sm font-bold text-[#0f2454]">
              Change Administrator Password
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Update your local demo administrator credential. Password changes are recorded in the Audit Trail without storing plaintext in logs.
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
              placeholder="Enter current password (default: demo123)"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs outline-none focus:border-blue-500 focus:bg-white"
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
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs outline-none focus:border-blue-500 focus:bg-white"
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
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={savingPw}
              className="rounded-2xl bg-[#0f2454] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-blue-900 disabled:opacity-60"
            >
              {savingPw ? "Updating Password..." : "Update Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
