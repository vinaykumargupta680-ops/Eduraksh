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
      <div className="animate-bento-in v22-card rounded-3xl p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
            <Settings className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0d261f] sm:text-lg">
              Administrator Account &amp; Prototype Settings
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600">
              Manage credentials, session security, and fictional demo data controls.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Profile + Governance Disclosures */}
        <div className="animate-bento-in stagger-1 space-y-4 lg:col-span-5">
          <div className="v22-card rounded-3xl p-5">
            <h3 className="text-base font-extrabold text-[#0d261f]">
              Active Administrator Profile
            </h3>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-2 rounded-2xl bg-[#f7fbf9] px-3.5 py-2.5">
                <dt className="text-slate-500">Name</dt>
                <dd className="font-bold text-[#112e25]">{user?.name}</dd>
              </div>
              <div className="flex justify-between gap-2 rounded-2xl bg-[#f7fbf9] px-3.5 py-2.5">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-semibold text-slate-800">{user?.email}</dd>
              </div>
              <div className="flex justify-between gap-2 rounded-2xl bg-[#f7fbf9] px-3.5 py-2.5">
                <dt className="text-slate-500">Role</dt>
                <dd className="rounded-full bg-[#13352b] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#9ce5c4]">
                  {user?.role || "admin"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#c7e2d3] bg-[#e7f4ed] px-3.5 py-2.5">
                <dt className="flex items-center gap-1.5 font-medium text-[#13352b]">
                  <Lock className="h-3.5 w-3.5" /> Session Policy
                </dt>
                <dd className="font-bold text-[#112e25]">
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
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-emerald-950/10 bg-[#f3f8f5] px-4 py-2 text-xs font-bold text-[#112e25] transition hover:bg-[#e7f4ed]"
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
                Prototype Governance Notice
              </h3>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#5e3d12]">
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
          className="animate-bento-in stagger-2 v22-card space-y-3.5 rounded-3xl p-5 lg:col-span-7"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#e1f2e9] text-[#13352b]">
              <KeyRound className="h-4 w-4" />
            </span>
            <h3 className="text-base font-extrabold text-[#0d261f]">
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
              className="w-full rounded-2xl border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2.5 text-xs outline-none focus:border-[#195e4a] focus:bg-white"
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
                className="w-full rounded-2xl border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2.5 text-xs outline-none focus:border-[#195e4a] focus:bg-white"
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
                className="w-full rounded-2xl border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2.5 text-xs outline-none focus:border-[#195e4a] focus:bg-white"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={savingPw}
              className="rounded-full bg-[#13352b] px-5 py-2.5 text-xs font-bold text-[#9ce5c4] shadow-xs transition hover:bg-[#1a473a] disabled:opacity-60"
            >
              {savingPw ? "Updating Password..." : "Update Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
