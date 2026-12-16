import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  FileCheck2,
  Lock,
  Mail,
  Phone,
  ShieldAlert,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import AmbientCanvas from "../components/auth/AmbientCanvas";
import { apaarApi } from "../api/client";
import { useAuth } from "../context/useAuth";
import { homeByRole } from "../utils/apaar";

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export default function CompleteRegistration() {
  const navigate = useNavigate();
  const { user, isAuthenticated, initializing, setAuthenticatedUser, logout } =
    useAuth();

  const [loadingSession, setLoadingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [onboardingMode, setOnboardingMode] = useState("pending_google");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [picture, setPicture] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [mobile, setMobile] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [formError, setFormError] = useState("");
  const [policyModal, setPolicyModal] = useState(null); // "terms" | "privacy" | null
  const [studyGlow, setStudyGlow] = useState(false);

  useEffect(() => {
    if (initializing) return;

    if (isAuthenticated && user && !user.onboardingRequired) {
      navigate(homeByRole[user.role] || "/student/dashboard", { replace: true });
      return;
    }

    let active = true;
    apaarApi
      .getPendingGoogleRegistration()
      .then((res) => {
        if (!active) return;
        const pending = res?.pendingRegistration || {};
        setOnboardingMode(res?.mode || "pending_google");
        setName(pending.name || user?.name || "");
        setEmail(pending.email || user?.email || "");
        setPicture(pending.picture || "");
        setDob(pending.dob || "");
        setGender(pending.gender || "");
        setMobile(pending.mobile || "");
      })
      .catch((err) => {
        if (!active) return;
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "Your Google registration session has expired or was cancelled. Please click Continue with Google again.";
        setSessionError(msg);
      })
      .finally(() => {
        if (active) setLoadingSession(false);
      });

    return () => {
      active = false;
    };
  }, [initializing, isAuthenticated, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setFormError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!dob) {
      setFormError("Please enter your date of birth.");
      return;
    }
    if (dob > TODAY_ISO) {
      setFormError("Date of birth cannot be in the future.");
      return;
    }
    const mobileDigits = mobile.replace(/\D/g, "");
    if (!mobile.trim() || mobileDigits.length < 10 || mobileDigits.length > 15) {
      setFormError("Please enter a valid 10 to 15 digit mobile number.");
      return;
    }
    if (!acceptedTerms) {
      setFormError("You must accept the Terms and Conditions to create your account.");
      return;
    }
    if (!acceptedPrivacy) {
      setFormError("You must accept the Privacy Policy to create your account.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apaarApi.completeGoogleRegistration({
        name: cleanName,
        dob,
        gender,
        mobile: mobile.trim(),
        acceptedTerms,
        acceptedPrivacy,
      });

      const completedUser = setAuthenticatedUser(res);
      toast.success(
        `Registration completed! Welcome to Eduraksh, ${completedUser?.name || cleanName}.`
      );
      navigate(homeByRole[completedUser?.role] || "/student/dashboard", {
        replace: true,
      });
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Unable to complete registration. Please review your details and try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRegistration = async () => {
    setCancelling(true);
    try {
      await apaarApi.cancelGoogleRegistration();
      if (onboardingMode === "incomplete_account" || isAuthenticated) {
        await logout();
      }
      toast("Google registration cancelled. No account changes were saved.", {
        icon: "↩️",
      });
      navigate("/login", { replace: true });
    } catch (err) {
      toast.error(err?.message || "Failed to cancel registration safely.");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#B6C7DF] text-[#0F254A] selection:bg-[#93C5FD]/45 selection:text-[#0F254A]">
      <AmbientCanvas
        mode="education"
        activeRole="Student"
        pulseTrigger={null}
        studyGlow={studyGlow}
      />

      <div className="login-film-grain pointer-events-none fixed inset-0 z-[1]" />
      <div className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(circle_at_center,transparent_45%,rgba(84,112,158,0.48)_100%)]" />

      {/* Top Navigation Header */}
      <header className="pointer-events-none relative z-10 mx-auto flex w-full max-w-[1380px] items-center justify-between gap-2 px-4 pt-4 sm:px-10 sm:pt-8">
        <Link
          to="/login"
          className="group pointer-events-auto inline-flex items-center gap-2 sm:gap-2.5"
        >
          <div className="animate-float-3d flex h-8 w-8 items-center justify-center rounded-full border border-white bg-[#0F254A] shadow-[0_6px_16px_rgba(11,29,58,0.28)] transition-transform duration-300 group-hover:scale-110">
            <ShieldCheck className="h-4 w-4 text-[#93C5FD]" />
          </div>
          <span className="font-display-jakarta text-base font-bold tracking-tight text-[#0F254A] sm:text-[17px]">
            Eduraksh
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setStudyGlow((prev) => !prev)}
          className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/60 bg-white/40 px-3 py-1.5 text-[9.5px] font-semibold tracking-[0.16em] text-[#3D5278] uppercase backdrop-blur-md transition hover:bg-white/65 sm:px-3.5 sm:text-[10px]"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full transition-colors ${
              studyGlow ? "bg-[#f4b975] shadow-[0_0_8px_#f4b975]" : "bg-[#1D4ED8]"
            }`}
          />
          <span>STUDENT ONBOARDING · GOOGLE VERIFIED</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1160px] flex-1 items-center justify-center px-4 py-8 sm:px-8">
        <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left Onboarding Info Column */}
          <section className="space-y-5 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/55 px-3.5 py-1.5 text-[11px] font-semibold text-[#1D4ED8] shadow-sm backdrop-blur-md">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Google Email Authenticated</span>
            </div>

            <h1 className="font-display-jakarta text-3xl leading-[1.08] font-extrabold tracking-[-0.03em] text-[#0F254A] sm:text-[42px]">
              Complete Your{" "}
              <span className="bg-gradient-to-r from-[#0F254A] via-[#1D4ED8] to-[#0B1D3A] bg-clip-text text-transparent">
                Registration.
              </span>
            </h1>

            <p className="text-[13.5px] leading-relaxed text-[#273C63] sm:text-[15px]">
              Confirm your core student identity details before your Eduraksh account
              is created. Your Google email is already verified, so no extra email
              OTP step is needed.
            </p>

            <div className="space-y-2.5 rounded-2xl border border-white/70 bg-white/55 p-4 text-[12px] text-[#273C63] shadow-sm backdrop-blur-md">
              <div className="flex items-start gap-2.5">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                <div>
                  <p className="font-semibold text-[#0F254A]">
                    Institution & APAAR Governance
                  </p>
                  <p className="mt-0.5 leading-relaxed text-[#3D5278]">
                    Your account starts strictly with a Student role. Course, branch,
                    enrollment number, credits, and APAAR verification require explicit
                    institutional linking and officer approval inside your workspace.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 border-t border-slate-200/70 pt-2.5">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold text-[#0F254A]">
                    Explicit Notice on Verification
                  </p>
                  <p className="mt-0.5 leading-relaxed text-[#3D5278]">
                    Google Sign-In authenticates your email only. It does not grant
                    institutional, AICTE, NAD, or official government APAAR verification.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Right Registration Card */}
          <section className="flex justify-center lg:col-span-7 lg:justify-end">
            <div className="login-glass-card animate-card-enter relative w-full max-w-[500px] rounded-[24px] p-5 sm:p-7">
              {loadingSession ? (
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#93C5FD] border-t-[#1D4ED8]" />
                  <p className="mt-3 text-xs font-semibold tracking-wider text-[#3D5278] uppercase">
                    Validating Google Onboarding Session...
                  </p>
                </div>
              ) : sessionError ? (
                <div className="space-y-4 py-4">
                  <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-rose-800">
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                    <div className="space-y-1 text-xs">
                      <p className="font-bold text-rose-900">
                        Registration Session Unavailable
                      </p>
                      <p className="leading-relaxed">{sessionError}</p>
                    </div>
                  </div>
                  <Link
                    to="/login"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F254A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#16366B]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Return to Sign In
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="relative z-10 space-y-4">
                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 pb-3.5">
                    <div>
                      <h2 className="font-display-jakarta text-lg font-bold text-[#0F254A] sm:text-xl">
                        Student Account Setup
                      </h2>
                      <p className="mt-0.5 text-[11.5px] text-[#3D5278]">
                        {onboardingMode === "incomplete_account"
                          ? "Finish onboarding details to unlock your dashboard."
                          : "Complete all required fields to finalize account creation."}
                      </p>
                    </div>
                    {picture ? (
                      <img
                        src={picture}
                        alt={name || "Google profile"}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 rounded-full border-2 border-white object-cover shadow-sm"
                      />
                    ) : null}
                  </div>

                  {formError && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-[12px] text-rose-800">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* Full Name */}
                  <div>
                    <label
                      htmlFor="onboard-name"
                      className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#273C63] uppercase"
                    >
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5B7299]" />
                      <input
                        id="onboard-name"
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your full legal name"
                        className="login-input-glass w-full rounded-xl py-2.5 pr-3.5 pl-10 text-sm text-[#0F254A] outline-none"
                      />
                    </div>
                  </div>

                  {/* Google Verified Email (Read-Only) */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor="onboard-email"
                        className="text-[11px] font-semibold tracking-wider text-[#273C63] uppercase"
                      >
                        Google Verified Email
                      </label>
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified by Google
                      </span>
                    </div>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5B7299]" />
                      <input
                        id="onboard-email"
                        type="email"
                        readOnly
                        value={email}
                        className="w-full cursor-not-allowed rounded-xl border border-slate-200/90 bg-slate-100/75 py-2.5 pr-9 pl-10 text-sm font-medium text-[#3D5278] outline-none"
                      />
                      <Lock className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    </div>
                  </div>

                  {/* DOB + Gender */}
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="onboard-dob"
                        className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#273C63] uppercase"
                      >
                        Date of Birth <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <Calendar className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5B7299]" />
                        <input
                          id="onboard-dob"
                          type="date"
                          required
                          max={TODAY_ISO}
                          value={dob}
                          onChange={(e) => setDob(e.target.value)}
                          className="login-input-glass w-full rounded-xl py-2.5 pr-3 pl-10 text-sm text-[#0F254A] outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="onboard-gender"
                        className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#273C63] uppercase"
                      >
                        Gender <span className="text-[10px] font-normal text-slate-500">(Optional)</span>
                      </label>
                      <select
                        id="onboard-gender"
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="login-input-glass w-full rounded-xl px-3.5 py-2.5 text-sm text-[#0F254A] outline-none"
                      >
                        <option value="">Select (Optional)</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                        <option value="Prefer not to say">Prefer not to say</option>
                      </select>
                    </div>
                  </div>

                  {/* Mobile Number */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor="onboard-mobile"
                        className="text-[11px] font-semibold tracking-wider text-[#273C63] uppercase"
                      >
                        Mobile Number <span className="text-rose-500">*</span>
                      </label>
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                        Unverified (SMS OTP off)
                      </span>
                    </div>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5B7299]" />
                      <input
                        id="onboard-mobile"
                        type="tel"
                        required
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="+91 9876543210"
                        className="login-input-glass w-full rounded-xl py-2.5 pr-3.5 pl-10 text-sm text-[#0F254A] outline-none"
                      />
                    </div>
                    <p className="mt-1 text-[10.5px] text-[#5B7299]">
                      Saved for profile contact only. Remains unverified until SMS OTP
                      verification is enabled.
                    </p>
                  </div>

                  {/* Consents */}
                  <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-white/60 p-3.5 text-[12px] text-[#273C63]">
                    <label className="flex cursor-pointer items-start gap-2.5">
                      <input
                        id="accept-terms"
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e) => setAcceptedTerms(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                      />
                      <span>
                        I accept the{" "}
                        <button
                          type="button"
                          onClick={() => setPolicyModal("terms")}
                          className="font-semibold text-[#1D4ED8] underline hover:text-[#0F254A]"
                        >
                          Terms and Conditions
                        </button>{" "}
                        for using the Eduraksh student portal.
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-2.5">
                      <input
                        id="accept-privacy"
                        type="checkbox"
                        checked={acceptedPrivacy}
                        onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                      />
                      <span>
                        I have read and accept the{" "}
                        <button
                          type="button"
                          onClick={() => setPolicyModal("privacy")}
                          className="font-semibold text-[#1D4ED8] underline hover:text-[#0F254A]"
                        >
                          Privacy Policy
                        </button>{" "}
                        and consented academic data handling rules.
                      </span>
                    </label>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row">
                    <button
                      type="button"
                      disabled={submitting || cancelling}
                      onClick={handleCancelRegistration}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300/90 bg-white/75 px-4 py-2.5 text-sm font-semibold text-[#3D5278] transition hover:bg-white disabled:opacity-50"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      {cancelling ? "Cancelling..." : "Cancel"}
                    </button>

                    <button
                      type="submit"
                      disabled={submitting || cancelling}
                      className="inline-flex flex-[1.6] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F254A] to-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_22px_rgba(29,78,216,0.28)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <FileCheck2 className="h-4 w-4" />
                      {submitting ? "Creating Account..." : "Create Account"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Policy Modal */}
      {policyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1D3A]/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-white/60 bg-white p-6 text-[#0F254A] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display-jakarta text-lg font-bold">
                {policyModal === "terms"
                  ? "Eduraksh Terms and Conditions"
                  : "Eduraksh Privacy Policy"}
              </h3>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 max-h-[55vh] space-y-2.5 overflow-y-auto text-xs leading-relaxed text-slate-600">
              {policyModal === "terms" ? (
                <>
                  <p>
                    By creating an Eduraksh student account, you agree to provide accurate
                    personal identification details and abide by institutional verification
                    policies.
                  </p>
                  <p>
                    Institution-controlled records (course, branch, enrollment number,
                    program credits, and semester marks) are managed exclusively by authorized
                    officers of your linked college.
                  </p>
                  <p>
                    Any modification to verified identity fields (full name, date of birth, or
                    APAAR ID) resets verification status until re-approved by your linked
                    institution.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Eduraksh collects your verified Google email, name, date of birth,
                    optional gender, and contact mobile strictly for student identity and
                    academic record linking.
                  </p>
                  <p>
                    Public QR verification sharing remains disabled by default and requires
                    explicit consent, institutional linking, and identity approval before any
                    academic credential is exposed.
                  </p>
                  <p>
                    Official government APAAR / NAD / AICTE integrations are not connected in
                    this prototype environment; institutional approval does not imply
                    government registry verification.
                  </p>
                </>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (policyModal === "terms") setAcceptedTerms(true);
                  if (policyModal === "privacy") setAcceptedPrivacy(true);
                  setPolicyModal(null);
                }}
                className="rounded-xl bg-[#0F254A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#16366B]"
              >
                Accept & Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
