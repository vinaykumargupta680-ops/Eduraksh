import { useState } from "react";
import { Settings, KeyRound, LogOut, RotateCcw, Lock } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";

/**
 * College Settings: active campus account summary, auto-logout indicator,
 * password rotation, sign out, and fictional demo store reset.
 */
export default function CollegeSettingsSection({ institute, onUpdated }) {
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
      toast.error("Enter current password and new password");
      return;
    }
    if (pwForm.newPassword.length < 4) {
      toast.error("New password must be at least 4 characters");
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
      toast.success("College Admin password updated");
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
      toast.success("Demo dataset reset to initial seed state");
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
            <h2 className="text-base font-extrabold text-[#0B1D3A]">
              College Portal Settings
            </h2>
            <p className="text-xs font-medium text-slate-600">
              Manage campus login credentials, session policy, and demo state.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="animate-bento-in stagger-1 v22-card rounded-3xl p-5 lg:col-span-5">
          <h3 className="text-base font-extrabold text-[#0B1D3A]">
            Campus Account Summary
          </h3>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between gap-2 rounded-2xl bg-[#F7FAFE] px-3.5 py-2.5">
              <dt className="text-slate-500">Admin Name</dt>
              <dd className="font-bold text-[#0B1D3A]">{user?.name}</dd>
            </div>
            <div className="flex justify-between gap-2 rounded-2xl bg-[#F7FAFE] px-3.5 py-2.5">
              <dt className="text-slate-500">Email</dt>
              <dd className="font-semibold text-slate-800">{user?.email}</dd>
            </div>
            <div className="flex justify-between gap-2 rounded-2xl bg-[#F7FAFE] px-3.5 py-2.5">
              <dt className="text-slate-500">Campus</dt>
              <dd className="font-bold text-[#0F254A]">{institute?.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#C7D8F4] bg-[#E8F0FC] px-3.5 py-2.5">
              <dt className="flex items-center gap-1.5 font-medium text-[#0F254A]">
                <Lock className="h-3.5 w-3.5" /> Session Policy
              </dt>
              <dd className="font-bold text-[#0B1D3A]">Auto-Logout on Close</dd>
            </div>
          </dl>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={logout}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-blue-950/10 bg-[#F3F6FB] px-4 py-2 text-xs font-bold text-[#0B1D3A] hover:bg-[#E8F0FC]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Data
            </button>
          </div>
        </div>

        <form
          onSubmit={handlePasswordSubmit}
          className="animate-bento-in stagger-2 v22-card space-y-3.5 rounded-3xl p-5 lg:col-span-7"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E2ECFB] text-[#0F254A]">
              <KeyRound className="h-4 w-4" />
            </span>
            <h3 className="text-base font-extrabold text-[#0B1D3A]">
              Update College Password
            </h3>
          </div>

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
              placeholder="Default demo password: demo123"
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
                placeholder="Min 4 characters"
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
                placeholder="Re-enter password"
                className="w-full rounded-2xl border border-blue-950/10 bg-[#F7FAFE] px-3.5 py-2.5 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPw}
            className="rounded-full bg-[#0F254A] px-5 py-2.5 text-xs font-extrabold text-[#93C5FD] shadow-sm transition hover:bg-[#1E40AF] disabled:opacity-60"
          >
            {savingPw ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>
    </div>
  );
}
