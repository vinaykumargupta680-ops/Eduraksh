import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LifeBuoy,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import AmbientCanvas from "../components/auth/AmbientCanvas";
import OtpCodeInput from "../components/auth/OtpCodeInput";
import { apaarApi } from "../api/client";
import { useAuth } from "../context/useAuth";
import { homeByRole } from "../utils/apaar";

function formatCountdown(seconds) {
  const s = Math.max(0, Number(seconds || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export default function VerifyEmail() {
  const navigate = useNavigate();
  const { user, isAuthenticated, initializing, setAuthenticatedUser, logout } =
    useAuth();

  const [challengeId, setChallengeId] = useState("");
  const [otp, setOtp] = useState("");
  const [expiresIn, setExpiresIn] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [infoMessage, setInfoMessage] = useState("");
  const [error, setError] = useState("");
  const [requesting, setRequesting] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // Inaccessible legacy email recovery drawer state
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryReason, setRecoveryReason] = useState("");
  const [recoverySubmitting, setRecoverySubmitting] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const [studyGlow, setStudyGlow] = useState(false);

  useEffect(() => {
    if (initializing) return;
    if (!isAuthenticated || !user) {
      navigate("/login", { replace: true });
      return;
    }
    if (!user.emailVerificationRequired) {
      navigate(
        user.onboardingRequired
          ? "/complete-registration"
          : homeByRole[user.role] || "/student/dashboard",
        { replace: true }
      );
    }
  }, [initializing, isAuthenticated, user, navigate]);

  useEffect(() => {
    if (!challengeId || (expiresIn <= 0 && resendCooldown <= 0)) {
      return undefined;
    }
    const timer = setInterval(() => {
      setExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [challengeId, expiresIn, resendCooldown]);

  const handleRequestOtp = async () => {
    setError("");
    setRequesting(true);
    try {
      const res = await apaarApi.requestLegacyEmailOtp();
      setChallengeId(res.challengeId);
      setOtp("");
      setExpiresIn(res.expiresInSeconds || 300);
      setResendCooldown(res.cooldownSeconds || 60);
      setInfoMessage(res.message || "6-digit verification code sent to your email.");
      toast.success("Verification code dispatched to your registered email");
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Could not send verification email.";
      setError(message);
      toast.error(message);
    } finally {
      setRequesting(false);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (otp.length !== 6) {
      setError("Enter the full 6-digit verification code.");
      return;
    }
    setVerifying(true);
    try {
      const res = await apaarApi.verifyLegacyEmailOtp({ challengeId, otp });
      const verifiedUser = setAuthenticatedUser(res);
      toast.success("Email verified! Workspace unlocked.");
      navigate(
        verifiedUser?.onboardingRequired
          ? "/complete-registration"
          : homeByRole[verifiedUser?.role] || "/student/dashboard",
        { replace: true }
      );
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Verification failed. Check your 6-digit code.";
      setError(message);
      toast.error(message);
    } finally {
      setVerifying(false);
    }
  };

  const handleRecoverySubmit = async (e) => {
    e.preventDefault();
    setRecoveryError("");
    if (!recoveryEmail.trim() || recoveryReason.trim().length < 5) {
      setRecoveryError(
        "Enter a valid accessible email address and clear recovery details (min 5 characters)."
      );
      return;
    }
    setRecoverySubmitting(true);
    try {
      const res = await apaarApi.requestLegacyEmailRecovery({
        newEmail: recoveryEmail.trim().toLowerCase(),
        currentPassword: recoveryPassword,
        reason: recoveryReason.trim(),
      });
      if (res?.user) {
        setAuthenticatedUser(res);
      }
      toast.success(
        res?.message || "Account email recovery request submitted for Admin review."
      );
      setRecoveryPassword("");
      setShowRecovery(false);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Could not submit recovery request.";
      setRecoveryError(msg);
      toast.error(msg);
    } finally {
      setRecoverySubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  if (initializing || !user) {
    return null;
  }

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#B6C7DF] text-[#0F254A] selection:bg-[#93C5FD]/45 selection:text-[#0F254A]">
      <AmbientCanvas
        mode="education"
        activeRole={user.role === "institute" ? "College" : "Student"}
        pulseTrigger={null}
        studyGlow={studyGlow}
      />

      <div className="login-film-grain pointer-events-none fixed inset-0 z-[1]" />
      <div className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(circle_at_center,transparent_45%,rgba(84,112,158,0.48)_100%)]" />

      <header className="pointer-events-none relative z-10 mx-auto flex w-full max-w-[1380px] items-center justify-between gap-2 px-4 pt-4 sm:px-10 sm:pt-8">
        <Link
          to="/login"
          className="group pointer-events-auto inline-flex items-center gap-2 sm:gap-2.5"
        >
          <div className="animate-float-3d flex h-8 w-8 items-center justify-center rounded-full border border-white bg-[#0F254A] shadow-[0_6px_16px_rgba(11,29,58,0.28)]">
            <ShieldCheck className="h-4 w-4 text-[#93C5FD]" />
          </div>
          <span className="font-display-jakarta text-base font-bold tracking-tight text-[#0F254A] sm:text-[17px]">
            Eduraksh
          </span>
        </Link>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStudyGlow((prev) => !prev)}
            className="hidden rounded-full border border-white/60 bg-white/40 px-3 py-1.5 text-[10px] font-semibold tracking-[0.16em] text-[#3D5278] uppercase backdrop-blur-md transition hover:bg-white/65 sm:inline-flex"
          >
            EMAIL SECURITY CHECK
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/75 bg-white/70 px-3.5 py-1.5 text-xs font-semibold text-[#0F254A] shadow-xs backdrop-blur-md transition hover:bg-white"
          >
            <LogOut className="h-3.5 w-3.5 text-[#1D4ED8]" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-[1120px] flex-1 items-center justify-center px-4 py-8 sm:px-8">
        <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left Security Context */}
          <section className="space-y-5 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50/90 px-3.5 py-1.5 text-[11px] font-semibold text-amber-800 shadow-xs backdrop-blur-md">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
              <span>One-Time Legacy Email Verification</span>
            </div>

            <h1 className="font-display-jakarta text-3xl leading-[1.08] font-extrabold tracking-[-0.03em] text-[#0F254A] sm:text-[40px]">
              Verify Your{" "}
              <span className="bg-gradient-to-r from-[#0F254A] via-[#1D4ED8] to-[#0B1D3A] bg-clip-text text-transparent">
                Account Email.
              </span>
            </h1>

            <p className="text-[13.5px] leading-relaxed text-[#273C63] sm:text-[15px]">
              Your account was created prior to mandatory email OTP verification. Confirm
              mailbox ownership once to unlock your protected EduRaksh dashboard while
              preserving all academic, document, and APAAR records.
            </p>

            <div className="space-y-2.5 rounded-2xl border border-white/70 bg-white/55 p-4 text-[12px] text-[#273C63] shadow-sm backdrop-blur-md">
              <div className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                <p className="leading-relaxed">
                  Dashboard APIs and credential sharing stay restricted until verification
                  completes. If your legacy email address is unreachable, submit an
                  authenticated recovery request for Platform Admin review.
                </p>
              </div>
            </div>
          </section>

          {/* Right Verification Card */}
          <section className="flex justify-center lg:col-span-7 lg:justify-end">
            <div className="login-glass-card animate-card-enter relative w-full max-w-[490px] rounded-[24px] p-5 sm:p-7">
              <div className="space-y-4">
                <div className="border-b border-slate-200/70 pb-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display-jakarta text-lg font-bold text-[#0F254A] sm:text-xl">
                      Confirm Registered Email
                    </h2>
                    <span className="rounded-full border border-slate-200 bg-white/80 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#1D4ED8] uppercase">
                      {user.role === "institute" ? "College Account" : "Student Account"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[#3D5278]">
                    Signed in as <strong>{user.name}</strong>
                  </p>
                </div>

                {/* Read-only Legacy Email Display */}
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#273C63] uppercase">
                    Registered Account Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5B7299]" />
                    <input
                      type="email"
                      readOnly
                      value={user.email || ""}
                      className="w-full cursor-not-allowed rounded-xl border border-slate-200/90 bg-slate-100/75 py-2.5 pr-3.5 pl-10 text-sm font-medium text-[#0F254A] outline-none"
                    />
                  </div>
                </div>

                {user.emailRecoveryStatus === "pending_admin_review" && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/90 px-3.5 py-2.5 text-[12px] text-blue-900">
                    <LifeBuoy className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                    <div>
                      <p className="font-semibold">
                        Recovery Request Pending Admin Review
                      </p>
                      <p className="mt-0.5 text-[11px] text-blue-800">
                        Requested accessible email:{" "}
                        <strong>{user.emailRecoveryRequestedEmail}</strong>. Once approved,
                        sign in again to complete 6-digit OTP verification on the new email.
                      </p>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-[12px] text-rose-800">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <span>{error}</span>
                  </div>
                )}

                {!challengeId ? (
                  <button
                    type="button"
                    disabled={requesting}
                    onClick={handleRequestOtp}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F254A] to-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_22px_rgba(29,78,216,0.25)] transition hover:brightness-110 disabled:opacity-60"
                  >
                    <KeyRound className="h-4 w-4" />
                    {requesting
                      ? "Sending Verification Code..."
                      : "Send 6-Digit Verification Code"}
                  </button>
                ) : (
                  <form onSubmit={handleVerifySubmit} className="space-y-3.5">
                    <div className="space-y-3 rounded-2xl border border-white/80 bg-white/65 p-3.5">
                      <div className="flex items-start gap-2 text-[11.5px] font-medium text-[#0F254A]">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                        <span>{infoMessage}</span>
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase">
                          <span className="text-[#273C63]">6-Digit Email Code</span>
                          <span
                            className={`font-mono ${
                              expiresIn === 0 ? "text-rose-600" : "text-[#1D4ED8]"
                            }`}
                          >
                            {expiresIn > 0
                              ? `Expires ${formatCountdown(expiresIn)}`
                              : "Code expired"}
                          </span>
                        </div>
                        <OtpCodeInput
                          value={otp}
                          onChange={setOtp}
                          disabled={verifying}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#5B7299]">
                          Single-use · Max 5 attempts
                        </span>
                        <button
                          type="button"
                          disabled={requesting || resendCooldown > 0}
                          onClick={handleRequestOtp}
                          className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:text-[#0F254A] disabled:cursor-not-allowed disabled:text-slate-400"
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>
                            {resendCooldown > 0
                              ? `Resend in ${resendCooldown}s`
                              : "Resend OTP"}
                          </span>
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={verifying || expiresIn === 0}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F254A] to-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_22px_rgba(29,78,216,0.25)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {verifying ? "Verifying Code..." : "Verify & Unlock Workspace"}
                    </button>
                  </form>
                )}

                {/* Inaccessible Legacy Email Recovery Drawer */}
                <div className="border-t border-slate-200/75 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowRecovery((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#0F254A] hover:underline"
                  >
                    <LifeBuoy className="h-3.5 w-3.5" />
                    <span>
                      {showRecovery
                        ? "Hide account recovery form"
                        : "Cannot access this legacy email? Request account recovery"}
                    </span>
                  </button>

                  {showRecovery && (
                    <form
                      onSubmit={handleRecoverySubmit}
                      className="mt-3 space-y-3 rounded-2xl border border-slate-200/90 bg-white/75 p-3.5 text-xs"
                    >
                      <p className="leading-relaxed text-[#3D5278]">
                        If your legacy mailbox is inaccessible (e.g., an old institutional or
                        test domain), authenticate with your password to request an Admin
                        recovery email update. Your email stays unverified until you confirm
                        the updated inbox with a 6-digit OTP.
                      </p>

                      {recoveryError && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                          {recoveryError}
                        </div>
                      )}

                      <div>
                        <label className="mb-1 block text-[10px] font-bold tracking-wider text-[#273C63] uppercase">
                          New Accessible Email
                        </label>
                        <input
                          type="email"
                          required
                          value={recoveryEmail}
                          onChange={(e) => setRecoveryEmail(e.target.value)}
                          placeholder="your.active.email@domain.com"
                          className="login-input-glass w-full rounded-lg px-3 py-2 text-xs text-[#0F254A] outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[10px] font-bold tracking-wider text-[#273C63] uppercase">
                          Current Account Password
                        </label>
                        <input
                          type="password"
                          required
                          value={recoveryPassword}
                          onChange={(e) => setRecoveryPassword(e.target.value)}
                          placeholder="Confirm current password"
                          className="login-input-glass w-full rounded-lg px-3 py-2 text-xs text-[#0F254A] outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[10px] font-bold tracking-wider text-[#273C63] uppercase">
                          Reason / Institutional Verification Reference
                        </label>
                        <textarea
                          rows={2}
                          required
                          minLength={5}
                          value={recoveryReason}
                          onChange={(e) => setRecoveryReason(e.target.value)}
                          placeholder="e.g. Legacy campus inbox closed; enrollment ID CS2023001"
                          className="login-input-glass w-full rounded-lg px-3 py-2 text-xs text-[#0F254A] outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={recoverySubmitting}
                        className="w-full rounded-xl bg-[#0F254A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#16366B] disabled:opacity-60"
                      >
                        {recoverySubmitting
                          ? "Submitting Recovery Request..."
                          : "Submit Recovery Request"}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
