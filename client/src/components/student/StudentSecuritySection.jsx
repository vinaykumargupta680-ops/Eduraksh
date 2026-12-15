import { useEffect, useState } from "react";
import {
  KeyRound,
  Shield,
  LogOut,
  Lock,
  Activity,
  Mail,
  Smartphone,
  Monitor,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import SectionBar from "../common/SectionBar";
import OtpCodeInput from "../auth/OtpCodeInput";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime } from "../../utils/apaar";

/**
 * Security & Privacy Settings styled in Dashboard V22 theme:
 * Password rotation, Verified Email change with OTP, Active Sessions & Revocation,
 * Mobile SMS readiness status, Optional 2FA, and QR consent controls.
 */
export default function StudentSecuritySection({
  student,
  onToggleConsent,
  togglingConsent,
  onUpdated,
}) {
  const { user, logout, logoutAll, refreshUser } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [toggling2fa, setToggling2fa] = useState(false);

  // Email change via OTP state
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailChallengeId, setEmailChallengeId] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [emailOtpCooldown, setEmailOtpCooldown] = useState(0);
  const [emailOtpSaving, setEmailOtpSaving] = useState(false);

  // Sessions list
  const [sessions, setSessions] = useState([]);
  const [revokingId, setRevokingId] = useState("");
  const [smsStatus, setSmsStatus] = useState({ enabled: false, reason: "" });

  const twoFactorEnabled = Boolean(student.security?.twoFactorEnabled);
  const accessActivity = student.security?.accessActivity || [];
  const hasPasswordProvider =
    !Array.isArray(user?.authProviders) ||
    user.authProviders.includes("password");

  useEffect(() => {
    if (import.meta.env.VITE_USE_API !== "true") return undefined;
    let active = true;
    apaarApi
      .getActiveSessions()
      .then((list) => {
        if (active && Array.isArray(list)) setSessions(list);
      })
      .catch(() => {});
    apaarApi
      .getAuthProviders()
      .then((p) => {
        if (active && p?.mobileProviderStatus) {
          setSmsStatus(p.mobileProviderStatus);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id, user?.email]);

  useEffect(() => {
    if (emailOtpCooldown <= 0) return undefined;
    const t = setInterval(() => {
      setEmailOtpCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [emailOtpCooldown]);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    setSavingPassword(true);
    try {
      await apaarApi.changePassword(
        user?.id,
        currentPassword,
        newPassword,
        user
      );
      toast.success("Password updated and other sessions rotated");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      refreshUser?.();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not change password");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRequestEmailChangeOtp = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!newEmail.trim()) {
      toast.error("Enter your new email address");
      return;
    }
    setEmailOtpSaving(true);
    try {
      const res = await apaarApi.requestEmailChangeOtp({
        newEmail: newEmail.trim().toLowerCase(),
        currentPassword: emailPassword,
      });
      setEmailChallengeId(res.challengeId);
      setEmailOtp("");
      setEmailOtpCooldown(res.cooldownSeconds || 60);
      toast.success(res.message || "6-digit verification code sent");
    } catch (err) {
      toast.error(err.message || "Could not send email change OTP");
    } finally {
      setEmailOtpSaving(false);
    }
  };

  const handleVerifyEmailChangeOtp = async (e) => {
    e.preventDefault();
    if (emailOtp.length !== 6) {
      toast.error("Enter the 6-digit verification code");
      return;
    }
    setEmailOtpSaving(true);
    try {
      await apaarApi.verifyEmailChangeOtp({
        newEmail: newEmail.trim().toLowerCase(),
        challengeId: emailChallengeId,
        otp: emailOtp,
      });
      toast.success("Verified email updated successfully");
      setNewEmail("");
      setEmailPassword("");
      setEmailChallengeId("");
      setEmailOtp("");
      setEmailOtpCooldown(0);
      refreshUser?.();
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Invalid or expired OTP");
    } finally {
      setEmailOtpSaving(false);
    }
  };

  const handleRevokeSession = async (sessionId, isCurrent) => {
    setRevokingId(sessionId);
    try {
      await apaarApi.revokeSession(sessionId);
      if (isCurrent) {
        await logout();
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      toast.success("Session revoked");
    } catch (err) {
      toast.error(err.message || "Could not revoke session");
    } finally {
      setRevokingId("");
    }
  };

  const handleToggle2fa = async () => {
    setToggling2fa(true);
    try {
      await apaarApi.toggleTwoFactor(student.id, !twoFactorEnabled, user);
      toast.success(
        !twoFactorEnabled
          ? student.isDemo
            ? "Optional Two-Factor Authentication enabled (Demo)"
            : "Two-Factor Authentication preference enabled"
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
        <span className="text-xs text-slate-500">
          {formatDateTime(row.timestamp)}
        </span>
      ),
    },
    {
      header: "Device / Source",
      key: "device",
      render: (row) => (
        <span className="font-semibold text-slate-900">{row.device}</span>
      ),
    },
    { header: "Detail / Location", key: "location", accessor: "location" },
    {
      header: "Status",
      key: "status",
      render: (row) => (
        <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
          {row.status}
        </span>
      ),
    },
  ];

  const inputClass =
    "mt-1.5 w-full rounded-2xl border border-blue-950/10 bg-white/55 px-3.5 py-2.5 text-sm text-slate-900 backdrop-blur-xs transition focus:border-[#0F254A] focus:bg-white/90 focus:outline-none";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Change Password */}
        <form
          onSubmit={handlePasswordChange}
          className="animate-bento-in stagger-1 v22-card space-y-4 rounded-3xl p-6 lg:col-span-6"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#0F254A] text-[#93C5FD]">
              <KeyRound className="h-4 w-4" />
            </div>
            <h2 className="text-base font-extrabold text-[#0B1D3A]">
              {hasPasswordProvider ? "Change Password" : "Set Portal Password"}
            </h2>
          </div>

          {hasPasswordProvider && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className={inputClass}
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 chars"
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
                minLength={6}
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
              className="rounded-full bg-[#0F254A] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#1E40AF] disabled:opacity-60"
            >
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>

        {/* Change Verified Email via OTP */}
        <div className="animate-bento-in stagger-2 v22-card space-y-4 rounded-3xl p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#E2ECFB] text-[#0F254A]">
                <Mail className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#0B1D3A]">
                  Verified Email &amp; Change (OTP)
                </h2>
                <p className="text-xs text-slate-500">
                  Current: <strong className="text-slate-800">{user?.email}</strong>{" "}
                  ({user?.emailVerified ? "Verified" : "Unverified"})
                </p>
              </div>
            </div>
          </div>

          {!emailChallengeId ? (
            <form onSubmit={handleRequestEmailChangeOtp} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  New Email Address
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="new.student@domain.edu"
                  className={inputClass}
                />
              </div>
              {hasPasswordProvider && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Current Password Confirmation
                  </label>
                  <input
                    type="password"
                    required
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    placeholder="Confirm account password"
                    className={inputClass}
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={emailOtpSaving}
                className="rounded-full bg-[#0F254A] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#1E40AF] disabled:opacity-60"
              >
                {emailOtpSaving ? "Sending Code..." : "Send Email Change OTP"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyEmailChangeOtp} className="space-y-3">
              <p className="text-xs font-medium text-slate-600">
                Enter the 6-digit code sent to <strong>{newEmail}</strong>:
              </p>
              <OtpCodeInput
                value={emailOtp}
                onChange={setEmailOtp}
                disabled={emailOtpSaving}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEmailChallengeId("");
                    setEmailOtp("");
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={emailOtpSaving || emailOtpCooldown > 0}
                    onClick={handleRequestEmailChangeOtp}
                    className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] disabled:opacity-50"
                  >
                    {emailOtpCooldown > 0
                      ? `Resend in ${emailOtpCooldown}s`
                      : "Resend"}
                  </button>
                  <button
                    type="submit"
                    disabled={emailOtpSaving || emailOtp.length !== 6}
                    className="rounded-full bg-[#0F254A] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#1E40AF] disabled:opacity-50"
                  >
                    {emailOtpSaving ? "Verifying..." : "Verify & Update Email"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Privacy Controls, Mobile OTP Readiness, & Active Sessions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="animate-bento-in stagger-2 v22-card space-y-4 rounded-3xl p-6 lg:col-span-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#E2ECFB] text-[#0F254A]">
              <Shield className="h-4 w-4" />
            </div>
            <h2 className="text-base font-extrabold text-[#0B1D3A]">
              Privacy &amp; Verification Channels
            </h2>
          </div>

          <div className="v22-subcard flex items-center justify-between gap-4 rounded-2xl p-4">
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
                  ? "bg-[#0F254A] text-[#93C5FD]"
                  : "bg-slate-200 text-slate-700 hover:bg-slate-300"
              }`}
            >
              {twoFactorEnabled ? "2FA: ON" : "2FA: OFF"}
            </button>
          </div>

          <div className="v22-subcard flex items-center justify-between gap-4 rounded-2xl p-4">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#0F254A]" />
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Public QR Verification Consent
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {student.qrEligible === false
                    ? student.qrEligibilityReason ||
                      "Locked until institution linking and identity verification are completed."
                    : "Control whether third parties scanning your QR can view your verified summary."}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={student.consentGiven}
              disabled={
                togglingConsent ||
                (!student.consentGiven && student.qrEligible === false)
              }
              onClick={onToggleConsent}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                student.consentGiven
                  ? "bg-[#0F254A] text-[#93C5FD]"
                  : "bg-slate-200 text-slate-700 hover:bg-slate-300"
              }`}
            >
              {student.qrEligible === false
                ? "QR Locked"
                : student.consentGiven
                  ? "Sharing: ON"
                  : "Sharing: OFF"}
            </button>
          </div>

          <div className="v22-subcard flex items-start justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4">
            <div className="flex items-start gap-2.5">
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
              <div>
                <p className="text-xs font-bold text-amber-950">
                  Mobile SMS OTP ({student.mobileVerified ? "Verified" : "Not Enabled"})
                </p>
                <p className="mt-0.5 text-[11px] text-amber-900/80">
                  {smsStatus.reason ||
                    "SMS OTP provider adapter (Twilio / MSG91) stays disabled until valid credentials and delivery tests are configured."}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Active Sessions & Google Sign-In Status */}
        <div className="animate-bento-in stagger-3 v22-card space-y-3 rounded-3xl p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#0F254A] text-[#93C5FD]">
                <Monitor className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#0B1D3A]">
                  Active Sessions &amp; Sign-In Methods
                </h2>
                <p className="text-[11px] text-slate-500">
                  Google Sign-In: {user?.googleLinked ? "Linked" : "Not Linked"} · HTTP-only Cookie Protected
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={logoutAll}
              className="rounded-full bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
            >
              Sign Out All Devices
            </button>
          </div>

          {sessions.length === 0 ? (
            <p className="py-4 text-xs text-slate-500">
              Current HTTP-only session is active.
            </p>
          ) : (
            <div className="space-y-2">
              {sessions.slice(0, 5).map((s) => (
                <div
                  key={s.id}
                  className="v22-subcard flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#0B1D3A]">
                      {s.authMethod.toUpperCase()} Session{" "}
                      {s.current ? "(Current)" : ""}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      Last active: {formatDateTime(s.lastSeenAt || s.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={revokingId === s.id}
                    onClick={() => handleRevokeSession(s.id, s.current)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3 w-3" />
                    {s.current ? "Sign Out" : "Revoke"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Login & Access Activity */}
      <div className="animate-bento-in stagger-3">
        <SectionBar
          icon={Activity}
          title="Recent Login & Access Activity"
          badge={`${accessActivity.length} Events`}
        />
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
