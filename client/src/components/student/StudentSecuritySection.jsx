import { useState } from "react";
import { KeyRound, Shield, LogOut, Lock, Activity } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime } from "../../utils/apaar";

/**
 * Security & Privacy Settings styled in Dashboard V22 mint & forest-emerald theme.
 */
export default function StudentSecuritySection({
  student,
  onToggleConsent,
  togglingConsent,
  onUpdated,
}) {
  const { user, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [toggling2fa, setToggling2fa] = useState(false);

  const twoFactorEnabled = Boolean(student.security?.twoFactorEnabled);
  const accessActivity = student.security?.accessActivity || [];

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    setSavingPassword(true);
    try {
      await apaarApi.changePassword(user?.id, currentPassword, newPassword, user);
      toast.success("Password updated successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not change password");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleToggle2fa = async () => {
    setToggling2fa(true);
    try {
      await apaarApi.toggleTwoFactor(student.id, !twoFactorEnabled, user);
      toast.success(
        !twoFactorEnabled
          ? "Optional Two-Factor Authentication enabled (Demo)"
          : "Two-Factor Authentication turned OFF"
      );
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not update 2FA setting");
    } finally {
      setToggling2fa(false);
    }
  };

  const activityColumns = [
    {
      header: "Timestamp",
      key: "timestamp",
      render: (row) => (
        <span className="text-xs text-slate-500">{formatDateTime(row.timestamp)}</span>
      ),
    },
    {
      header: "Device / Source",
      key: "device",
      render: (row) => <span className="font-semibold text-slate-900">{row.device}</span>,
    },
    { header: "Detail / Location", key: "location", accessor: "location" },
    {
      header: "Status",
      key: "status",
      render: (row) => (
        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
          {row.status}
        </span>
      ),
    },
  ];

  const inputClass =
    "mt-1.5 w-full rounded-2xl border border-emerald-950/10 bg-white/55 px-3.5 py-2.5 text-sm text-slate-900 backdrop-blur-xs transition focus:border-[#13352b] focus:bg-white/90 focus:outline-none";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Change Password */}
        <form
          onSubmit={handlePasswordChange}
          className="animate-bento-in stagger-1 space-y-4 rounded-3xl border border-white/65 bg-white/65 p-6 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md transition-all duration-300 hover:shadow-md lg:col-span-6"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#13352b] text-[#9ce5c4]">
              <KeyRound className="h-4 w-4" />
            </div>
            <h2 className="text-base font-bold text-[#112e25]">Change Password</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password (demo123)"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={4}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 4 chars"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={4}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
            <button
              type="submit"
              disabled={savingPassword}
              className="rounded-full bg-[#13352b] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#1a473a] disabled:opacity-60"
            >
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>

        {/* Privacy & Two-Factor Controls */}
        <div className="animate-bento-in stagger-2 space-y-4 rounded-3xl border border-white/65 bg-white/65 p-6 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md transition-all duration-300 hover:shadow-md lg:col-span-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#e7f4ed] text-[#13352b]">
              <Shield className="h-4 w-4" />
            </div>
            <h2 className="text-base font-bold text-[#112e25]">
              Privacy &amp; Authentication Controls
            </h2>
          </div>

          {/* 2FA Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/65 bg-white/45 p-4 backdrop-blur-xs">
            <div>
              <p className="text-sm font-bold text-slate-900">
                Two-Factor Authentication (Optional)
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Require secondary verification for sensitive profile or consent edits.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={twoFactorEnabled}
              disabled={toggling2fa}
              onClick={handleToggle2fa}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                twoFactorEnabled
                  ? "bg-[#13352b] text-[#9ce5c4]"
                  : "bg-slate-200 text-slate-700 hover:bg-slate-300"
              }`}
            >
              {twoFactorEnabled ? "2FA: ON" : "2FA: OFF"}
            </button>
          </div>

          {/* Global Data Sharing Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/65 bg-white/45 p-4 backdrop-blur-xs">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#13352b]" />
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Public QR Verification Consent
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Control whether third parties scanning your QR can view your verified summary.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={student.consentGiven}
              disabled={togglingConsent}
              onClick={onToggleConsent}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                student.consentGiven
                  ? "bg-[#13352b] text-[#9ce5c4]"
                  : "bg-slate-200 text-slate-700 hover:bg-slate-300"
              }`}
            >
              {student.consentGiven ? "Sharing: ON" : "Sharing: OFF"}
            </button>
          </div>
        </div>
      </div>

      {/* Recent Login & Access Activity */}
      <div className="animate-bento-in stagger-3">
        <div className="mb-3 flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#13352b]" />
          <h3 className="text-base font-bold text-[#112e25]">
            Recent Login &amp; Access Activity
          </h3>
        </div>
        <DataTable
          variant="emerald"
          columns={activityColumns}
          data={accessActivity}
          emptyTitle="No access activity logged yet"
        />
      </div>
    </div>
  );
}
