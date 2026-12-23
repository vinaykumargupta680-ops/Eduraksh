import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ShieldCheck,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  Building2,
  GraduationCap,
  KeyRound,
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import AmbientCanvas from "../components/auth/AmbientCanvas";
import GoogleContinueButton from "../components/auth/GoogleContinueButton";
import OtpCodeInput from "../components/auth/OtpCodeInput";
import { demoCredentialsList } from "../utils/demoCredentials";
import { apaarApi } from "../api/client";
import { useAuth } from "../context/useAuth";
import { homeByRole } from "../utils/apaar";

const ROLE_PILLS = [
  {
    id: "College",
    authRole: "institute",
    label: "College",
    placeholder: "you@eduraksh.edu.in",
    icon: Building2,
  },
  {
    id: "Student",
    authRole: "student",
    label: "Student",
    placeholder: "student.apaar@eduraksh.edu.in",
    icon: GraduationCap,
  },
  {
    id: "Admin",
    authRole: "admin",
    label: "Admin",
    placeholder: "admin.registry@eduraksh.edu.in",
    icon: ShieldCheck,
  },
];

const BACKGROUND_MODES = ["education", "caustics", "nodes", "aurora"];

function formatCountdown(seconds) {
  const s = Math.max(0, Number(seconds || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function resolvePostAuthRoute(user) {
  if (!user) return "/login";
  if (user.emailVerificationRequired) return "/verify-email";
  if (user.onboardingRequired) return "/complete-registration";
  return homeByRole[user.role] || "/institute/dashboard";
}

/**
 * Editorial Frosted Glass & Interactive Optical Canvas Login page for Eduraksh:
 * Supports Password Sign-In, Passwordless Student Email OTP, Email-OTP Verified Account
 * Creation, Forgot Password Reset, Official Google OAuth 2.0/OIDC & Secure Linking, and Demo Login.
 */
function sanitizeUiErrorText(rawMsg) {
  const text = String(rawMsg || "").trim();
  if (!text) return "";
  if (
    /(SSL routines:|ssl3_read_bytes|tlsv1 alert|SSL alert number|ERR_SSL_|ERR_TLS_|ERR_OSSL_|0A000|openssl[\\/]|ReplicaSetNoPrimary|MongoServerSelectionError|MongoNetworkError)/i.test(
      text
    )
  ) {
    return "Authentication and database service is temporarily unavailable. Please verify network connectivity or MongoDB Atlas access, then try again.";
  }
  return text;
}

export default function Login() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialGoogleStatus = searchParams.get("google") || "";
  const initialGoogleError = sanitizeUiErrorText(searchParams.get("googleError") || "");
  const initialLinkToken = searchParams.get("linkToken") || "";
  const initialLinkEmail = searchParams.get("email") || "";

  const [authMode, setAuthMode] = useState(
    initialGoogleStatus === "link_required" ? "google_link" : "signin"
  ); // "signin" | "signup" | "forgot" | "google_link"
  const [signInMethod, setSignInMethod] = useState("password"); // "password" | "otp"
  const [bgMode, setBgMode] = useState("education");
  const [activeRoleIndex, setActiveRoleIndex] = useState(1); // Student default role

  const [fullName, setFullName] = useState("");
  const [signupRole, setSignupRole] = useState("student");
  const [signupInstituteId, setSignupInstituteId] = useState("");
  const [signupInstitutionName, setSignupInstitutionName] = useState("");
  const [signupEnrollmentNo, setSignupEnrollmentNo] = useState("");
  const [approvedInstitutions, setApprovedInstitutions] = useState([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // OTP Verification State
  const [otpChallengeId, setOtpChallengeId] = useState("");
  const [otpPurpose, setOtpPurpose] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpExpiresIn, setOtpExpiresIn] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpInfoMsg, setOtpInfoMsg] = useState("");

  // Google Link Challenge State
  const [googleLinkToken] = useState(initialLinkToken);
  const [googleLinkEmail, setGoogleLinkEmail] = useState(initialLinkEmail);
  const [googleLinkPassword, setGoogleLinkPassword] = useState("");
  const [providers, setProviders] = useState({
    googleEnabled: true,
    emailOtpEnabled: true,
    mobileOtpEnabled: false,
    demoEnabled:
      !import.meta.env.PROD && import.meta.env.VITE_DEMO_MODE !== "false",
  });

  const [error, setError] = useState(initialGoogleError);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const [cardTilt, setCardTilt] = useState({ rx: 0, ry: 0 });
  const [heroParallax, setHeroParallax] = useState({
    rx: 0,
    ry: 0,
    tx: 0,
    ty: 0,
  });
  const [glintPos, setGlintPos] = useState({
    x: "50%",
    y: "20%",
    visible: false,
  });
  const [pulseTrigger, setPulseTrigger] = useState(null);
  const [cardBanner, setCardBanner] = useState(
    initialGoogleStatus === "link_required"
      ? "Verify existing password to link Google"
      : ""
  );
  const [studyGlow, setStudyGlow] = useState(false);

  const cardRef = useRef(null);
  const handledGoogleParamRef = useRef(false);
  const {
    login,
    verifyOtpAuth,
    linkGoogleAccount,
    refreshUser,
    isAuthenticated,
    user,
  } = useAuth();
  const navigate = useNavigate();

  const currentRole = ROLE_PILLS[activeRoleIndex] || ROLE_PILLS[0];
  const activeDemoCred =
    demoCredentialsList.find((c) => c.role === currentRole.authRole) ||
    demoCredentialsList[0];

  // Redirect once authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(resolvePostAuthRoute(user), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  // Fetch provider configuration capability flags
  useEffect(() => {
    if (import.meta.env.VITE_USE_API !== "true") return undefined;
    let active = true;
    apaarApi
      .getAuthProviders()
      .then((res) => {
        if (active && res) setProviders(res);
      })
      .catch(() => {});
    if (initialGoogleStatus === "link_required" && !initialLinkEmail) {
      apaarApi
        .getGoogleLinkContext()
        .then((ctx) => {
          if (active && ctx?.email) setGoogleLinkEmail(ctx.email);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [initialGoogleStatus, initialLinkEmail]);

  // Handle Google OAuth callback query parameters once
  useEffect(() => {
    if (handledGoogleParamRef.current) return;
    const gStatus = searchParams.get("google");
    const gErr = searchParams.get("googleError");

    if (!gStatus && !gErr) return;
    handledGoogleParamRef.current = true;

    if (gErr) {
      toast.error(sanitizeUiErrorText(gErr));
      setSearchParams({}, { replace: true });
      return;
    }

    if (gStatus === "link_required") {
      setSearchParams({}, { replace: true });
      return;
    }

    if (gStatus === "success") {
      const onboarding = searchParams.get("onboarding") === "1";
      setSearchParams({}, { replace: true });
      refreshUser()
        .then((loggedIn) => {
          if (loggedIn) {
            const needsOnboarding = onboarding || loggedIn.onboardingRequired;
            toast.success(
              needsOnboarding
                ? `Welcome ${loggedIn.name}! Complete your mandatory registration to continue.`
                : `Welcome back, ${loggedIn.name}`
            );
            navigate(
              loggedIn.emailVerificationRequired
                ? "/verify-email"
                : needsOnboarding
                  ? "/complete-registration"
                  : homeByRole[loggedIn.role] || "/student/dashboard",
              { replace: true }
            );
          }
        })
        .catch(() => {});
    }
  }, [searchParams, setSearchParams, refreshUser, navigate]);

  // Fetch approved colleges for student registration dropdown
  useEffect(() => {
    if (authMode !== "signup" || signupRole !== "student") return undefined;
    if (import.meta.env.VITE_USE_API !== "true") return undefined;
    let active = true;
    apaarApi
      .getApprovedInstitutions()
      .then((list) => {
        if (active && Array.isArray(list)) {
          setApprovedInstitutions(list);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authMode, signupRole]);

  // Countdown timers for OTP expiry (5m) and resend cooldown (60s)
  useEffect(() => {
    if (!otpChallengeId || (otpExpiresIn <= 0 && resendCooldown <= 0)) {
      return undefined;
    }
    const timer = setInterval(() => {
      setOtpExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpChallengeId, otpExpiresIn, resendCooldown]);

  const firePulse = (x, y, strength = 1, burstNodes = false, comet = false) => {
    setPulseTrigger({
      x,
      y,
      strength,
      burstNodes,
      comet,
      seq: Date.now() + Math.random(),
    });
  };

  const resetOtpFlow = () => {
    setOtpChallengeId("");
    setOtpPurpose("");
    setOtpCode("");
    setOtpExpiresIn(0);
    setResendCooldown(0);
    setOtpInfoMsg("");
  };

  const switchAuthMode = (nextMode) => {
    setAuthMode(nextMode);
    setSignInMethod("password");
    resetOtpFlow();
    setError("");
    setCardBanner("");
    setPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    if (nextMode === "signup") {
      const nextSignupRole =
        currentRole.authRole === "institute" ? "institute" : "student";
      setSignupRole(nextSignupRole);
      setActiveRoleIndex(nextSignupRole === "institute" ? 0 : 1);
    }
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      firePulse(rect.left + rect.width * 0.5, rect.top + 85, 0.8);
    }
  };

  const handleSelectRole = (idx, pill) => {
    setActiveRoleIndex(idx);
    setError("");
    setCardBanner("");
    setSignInMethod("password");
    resetOtpFlow();
    setPassword("");
    setNewPassword("");
    setConfirmNewPassword("");

    if (pill.authRole === "student" || pill.authRole === "institute") {
      setSignupRole(pill.authRole);
    } else if (authMode === "signup") {
      setAuthMode("signin");
    }
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      firePulse(rect.left + rect.width * 0.5, rect.top + 85, 0.75, false, true);
    }
  };

  const handlePageDoubleClick = (e) => {
    if (
      e.target.closest(
        "form, button, a, input, label, select, [role='tablist'], .login-glass-card"
      )
    ) {
      return;
    }
    const currentIndex = BACKGROUND_MODES.indexOf(bgMode);
    const nextMode =
      BACKGROUND_MODES[(currentIndex + 1) % BACKGROUND_MODES.length];
    setBgMode(nextMode);
    firePulse(e.clientX, e.clientY, 1.35, true);
  };

  const handleCardPointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    const normX = relX / rect.width - 0.5;
    const normY = relY / rect.height - 0.5;

    setCardTilt({ rx: -normY * 7.8, ry: normX * 7.8 });
    setGlintPos({ x: `${relX}px`, y: `${relY}px`, visible: true });
  };

  const handleCardPointerLeave = () => {
    setCardTilt({ rx: 0, ry: 0 });
    setGlintPos((prev) => ({ ...prev, visible: false }));
  };

  const handlePagePointerMove = (e) => {
    if (e.pointerType === "touch") return;
    const nx = e.clientX / Math.max(window.innerWidth, 1) - 0.5;
    const ny = e.clientY / Math.max(window.innerHeight, 1) - 0.5;
    setHeroParallax({
      rx: -ny * 4.2,
      ry: nx * 5.2,
      tx: nx * -10,
      ty: ny * -8,
    });
  };

  const handleGoogleContinue = () => {
    setError("");
    if (providers.googleEnabled === false) {
      const msg =
        "Google OAuth 2.0 is not configured on the server yet (missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).";
      setError(msg);
      toast.error(msg);
      return;
    }
    setGoogleLoading(true);
    window.location.assign(
      apaarApi.getGoogleStartUrl(authMode === "signup" ? "signup" : "signin")
    );
  };

  const performSignIn = async (
    loginEmail,
    loginPassword,
    roleLabel = currentRole.label,
    expectedRole = currentRole.authRole
  ) => {
    setError("");
    setSubmitting(true);
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      firePulse(rect.left + rect.width * 0.5, rect.bottom - 65, 1.35, true);
    }
    try {
      const cleanEmail = String(loginEmail || "").trim().toLowerCase();
      if (!cleanEmail || !loginPassword) {
        throw new Error("Please enter both your email address and password.");
      }
      const loggedInUser = await login(cleanEmail, loginPassword, expectedRole);
      const actualRoleLabel =
        loggedInUser.role === "student"
          ? "Student"
          : loggedInUser.role === "institute"
            ? "College"
            : "Admin";
      setCardBanner(`${actualRoleLabel || roleLabel} workspace verified`);

      if (loggedInUser.emailVerificationRequired) {
        toast("Please verify your registered email via 6-digit OTP to continue.", {
          icon: "🔐",
        });
      } else if (
        loggedInUser.role === "institute" &&
        loggedInUser.institutionStatus &&
        loggedInUser.institutionStatus !== "approved"
      ) {
        toast(
          loggedInUser.institutionStatus === "pending"
            ? "Signed in! Your college is pending Admin approval before enrolling students."
            : `Signed in! Institution status: ${loggedInUser.institutionStatus}. Contact Platform Admin.`,
          { icon: "⏳" }
        );
      } else {
        toast.success(`Welcome back, ${loggedInUser.name}`);
      }

      navigate(resolvePostAuthRoute(loggedInUser), {
        replace: true,
      });
    } catch (err) {
      setCardBanner("");
      const message =
        err.response?.data?.message || err.message || "Invalid email or password";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async (purposeToRequest) => {
    setError("");
    if (purposeToRequest === "login" && currentRole.authRole !== "student") {
      setSignInMethod("password");
      resetOtpFlow();
      const msg = "Email OTP sign-in is only available for Student accounts.";
      setError(msg);
      toast.error(msg);
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      const msg = "Please enter a valid email address first.";
      setError(msg);
      toast.error(msg);
      return;
    }

    if (purposeToRequest === "register") {
      if (!fullName.trim() || fullName.trim().length < 2 || password.length < 6) {
        const msg =
          "Enter full name (min 2 chars), valid email, and password (minimum 6 characters).";
        setError(msg);
        toast.error(msg);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload =
        purposeToRequest === "register"
          ? {
              purpose: "register",
              name: fullName.trim(),
              email: cleanEmail,
              password,
              role: signupRole,
              ...(signupRole === "student"
                ? {
                    instituteId: signupInstituteId || undefined,
                    enrollmentNo: signupEnrollmentNo.trim() || undefined,
                  }
                : {
                    instituteName: signupInstitutionName.trim() || undefined,
                  }),
            }
          : {
              purpose: purposeToRequest,
              email: cleanEmail,
              ...(purposeToRequest === "login"
                ? { role: currentRole.authRole }
                : {}),
            };

      const res = await apaarApi.requestEmailOtp(payload);
      setOtpChallengeId(res.challengeId);
      setOtpPurpose(purposeToRequest);
      setOtpCode("");
      setOtpExpiresIn(res.expiresInSeconds || 300);
      setResendCooldown(res.cooldownSeconds || 60);
      setOtpInfoMsg(res.message || "6-digit verification code sent.");
      toast.success(res.message || "Verification code sent to your email");
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        "Could not send email verification code";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (otpCode.length !== 6) {
      const msg = "Enter the complete 6-digit verification code.";
      setError(msg);
      return;
    }

    if (otpPurpose === "reset_password") {
      if (newPassword.length < 6) {
        setError("New password must be at least 6 characters.");
        return;
      }
      if (newPassword !== confirmNewPassword) {
        setError("New passwords do not match.");
        return;
      }
    }

    setSubmitting(true);
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      firePulse(rect.left + rect.width * 0.5, rect.bottom - 65, 1.35, true);
    }
    try {
      const res = await verifyOtpAuth({
        purpose: otpPurpose,
        email: email.trim().toLowerCase(),
        challengeId: otpChallengeId,
        otp: otpCode,
        ...(otpPurpose === "reset_password" ? { newPassword } : {}),
      });

      if (otpPurpose === "reset_password") {
        toast.success(
          "Password reset! Active sessions were revoked — sign in with your new password."
        );
        setPassword("");
        setNewPassword("");
        setConfirmNewPassword("");
        switchAuthMode("signin");
        setCardBanner("Password reset verified");
        return;
      }

      const authedUser = res;
      if (otpPurpose === "register") {
        if (
          authedUser?.role === "institute" &&
          authedUser?.institutionStatus === "pending"
        ) {
          toast.success(
            "Email verified & college registered! Awaiting Platform Admin approval."
          );
        } else {
          toast.success(`Email verified! Welcome, ${authedUser?.name}`);
        }
      } else {
        toast.success(`Signed in with OTP as ${authedUser?.name}`);
      }

      navigate(resolvePostAuthRoute(authedUser), {
        replace: true,
      });
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        "Verification failed. Check your 6-digit code.";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLinkSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!googleLinkPassword) {
      setError("Enter your existing Eduraksh account password to continue.");
      return;
    }
    setSubmitting(true);
    try {
      const linkedUser = await linkGoogleAccount(
        googleLinkToken,
        googleLinkPassword
      );
      toast.success(
        `Google Sign-In securely linked! Welcome back, ${linkedUser?.name}`
      );
      navigate(resolvePostAuthRoute(linkedUser), {
        replace: true,
      });
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        "Could not link Google account";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (authMode === "signin" && signInMethod === "password") {
      await performSignIn(email, password, currentRole.label, currentRole.authRole);
      return;
    }
    if (authMode === "signin" && signInMethod === "otp") {
      if (currentRole.authRole !== "student") {
        setSignInMethod("password");
        resetOtpFlow();
        setError("Email OTP sign-in is only available for Student accounts.");
        return;
      }
      if (!otpChallengeId) {
        await handleRequestOtp("login");
      } else {
        await handleVerifyOtpSubmit(e);
      }
      return;
    }
    if (authMode === "signup") {
      if (!otpChallengeId) {
        await handleRequestOtp("register");
      } else {
        await handleVerifyOtpSubmit(e);
      }
      return;
    }
    if (authMode === "forgot") {
      if (!otpChallengeId) {
        await handleRequestOtp("reset_password");
      } else {
        await handleVerifyOtpSubmit(e);
      }
    }
  };

  const handleDemoQuickSignIn = () => {
    if (!providers.demoEnabled || import.meta.env.PROD || !activeDemoCred) {
      toast.error("Quick Demo login is disabled in this environment.");
      return;
    }
    setAuthMode("signin");
    setSignInMethod("password");
    resetOtpFlow();
    setEmail(activeDemoCred.email);
    setPassword(activeDemoCred.password);
    performSignIn(
      activeDemoCred.email,
      activeDemoCred.password,
      currentRole.label,
      currentRole.authRole
    );
  };

  const cardHeading =
    authMode === "signup"
      ? otpChallengeId
        ? "Verify your email."
        : "Create an account."
      : authMode === "forgot"
        ? "Reset password."
        : authMode === "google_link"
          ? "Link Google Sign-In."
          : "Welcome back.";

  const cardSubheading =
    authMode === "signup"
      ? otpChallengeId
        ? `Enter the 6-digit code sent to ${email.trim().toLowerCase()}`
        : signupRole === "institute"
          ? "Register a College Admin account verified with Email OTP."
          : "Register a Student account with Google or Email OTP."
      : authMode === "forgot"
        ? otpChallengeId
          ? `Verify 6-digit code & set a new password for ${email.trim().toLowerCase()}`
          : "Receive a 6-digit Email OTP to reset your password safely."
        : authMode === "google_link"
          ? `Confirm your password for ${googleLinkEmail} before linking Google.`
          : currentRole.authRole === "student"
            ? "Sign in with Google, Password, or Student Email OTP."
            : currentRole.authRole === "institute"
              ? "Sign in to your College portal using Email & Password."
              : "Sign in to Platform Admin using authorized credentials.";

  return (
    <div
      onPointerMove={handlePagePointerMove}
      onDoubleClick={handlePageDoubleClick}
      className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#B6C7DF] text-[#0F254A] selection:bg-[#93C5FD]/45 selection:text-[#0F254A]"
    >
      {/* Full-Viewport Interactive Optical Canvas */}
      <AmbientCanvas
        mode={bgMode}
        activeRole={currentRole.id}
        pulseTrigger={pulseTrigger}
        studyGlow={studyGlow}
      />

      {/* Subtle Procedural Grain & Depth Vignette */}
      <div className="login-film-grain pointer-events-none fixed inset-0 z-[1]" />
      <div className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(circle_at_center,transparent_45%,rgba(84,112,158,0.48)_100%)]" />

      {/* Top Navigation Header */}
      <header className="pointer-events-none relative z-10 mx-auto flex w-full max-w-[1380px] items-center justify-between gap-2 px-4 pt-4 sm:px-10 sm:pt-8">
        <Link
          to="/"
          className="group pointer-events-auto inline-flex items-center gap-2 sm:gap-2.5"
        >
          <div className="animate-float-3d flex h-8 w-8 items-center justify-center rounded-full border border-white bg-[#0F254A] shadow-[0_6px_16px_rgba(11,29,58,0.28)] transition-transform duration-300 group-hover:scale-110">
            <svg
              className="h-4 w-4 text-[#93C5FD]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="9" strokeOpacity="0.35" />
              <circle cx="12" cy="12" r="5" />
              <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
            </svg>
          </div>
          <span className="font-display-jakarta text-base font-bold tracking-tight text-[#0F254A] sm:text-[17px]">
            Eduraksh
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setStudyGlow((prev) => !prev)}
          title="Click to toggle Campus Study Dusk Glow"
          className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/60 bg-white/40 px-3 py-1.5 text-[9.5px] font-semibold tracking-[0.16em] text-[#3D5278] uppercase backdrop-blur-md transition hover:bg-white/65 select-none sm:gap-2.5 sm:px-3.5 sm:text-[10px] sm:tracking-[0.2em]"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full transition-colors ${
              studyGlow ? "bg-[#f4b975] shadow-[0_0_8px_#f4b975]" : "bg-[#1D4ED8]"
            }`}
          />
          <span className="sm:hidden">
            {studyGlow ? "Study Dusk" : "APAAR · 2026"}
          </span>
          <span className="hidden items-center gap-2.5 sm:inline-flex">
            <span>APAAR REGISTRY</span>
            <span className="text-[#6C82A3]">/</span>
            <span>CONSENT</span>
            <span className="text-[#6C82A3]">/</span>
            <span>VERIFIED ACCESS</span>
          </span>
        </button>
      </header>

      {/* Main Two-Column Split Layout */}
      <main className="pointer-events-none relative z-10 mx-auto my-auto w-full max-w-[1220px] px-4 py-4 sm:px-10 sm:py-8 lg:py-0">
        <div className="grid grid-cols-1 items-center gap-6 sm:gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Left Hero Column with Dynamic 3D Parallax */}
          <section
            style={{
              perspective: "1100px",
              transform: `perspective(1100px) translate3d(${heroParallax.tx.toFixed(1)}px, ${heroParallax.ty.toFixed(1)}px, 0) rotateX(${heroParallax.rx.toFixed(2)}deg) rotateY(${heroParallax.ry.toFixed(2)}deg)`,
              transformStyle: "preserve-3d",
              transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className="flex flex-col items-start text-left lg:col-span-6 lg:pr-6"
          >
            <p
              style={{ transform: "translateZ(12px)" }}
              className="animate-fade-slide mb-2.5 text-[9.5px] font-semibold tracking-[0.22em] text-[#273C63] uppercase select-none sm:mb-3.5 sm:text-[11px] sm:tracking-[0.24em]"
            >
              In The Art Of Academic Trust
            </p>

            <h1
              style={{ transform: "translateZ(26px)" }}
              className="font-display-jakarta animate-bento-in mb-3.5 text-[2.45rem] leading-[0.98] font-extrabold tracking-[-0.035em] text-[#0F254A] drop-shadow-[0_12px_22px_rgba(11,29,58,0.12)] select-none sm:mb-5 sm:text-[3.75rem] xl:text-[4.65rem]"
            >
              Beyond
              <br />
              <span className="bg-gradient-to-r from-[#0F254A] via-[#1D4ED8] to-[#0B1D3A] bg-clip-text text-transparent">
                the surface.
              </span>
            </h1>

            <p
              style={{ transform: "translateZ(16px)" }}
              className="animate-bento-in stagger-1 max-w-[405px] text-[13.5px] leading-[1.55] font-normal text-[#273C63] select-none sm:text-[15.5px] sm:leading-[1.6]"
            >
              Eduraksh identity, reimagined through clarity. Verified APAAR credentials
              built from consented records and transparent light.
            </p>
          </section>

          {/* Right Frosted Glass Login Card Column */}
          <section
            className="flex justify-center lg:col-span-6 lg:justify-end"
            style={{ perspective: "1200px" }}
          >
            <div
              ref={cardRef}
              onPointerMove={handleCardPointerMove}
              onPointerLeave={handleCardPointerLeave}
              style={{
                transform: `rotateX(${cardTilt.rx.toFixed(2)}deg) rotateY(${cardTilt.ry.toFixed(2)}deg) translateZ(10px)`,
                transformStyle: "preserve-3d",
              }}
              className="login-glass-card animate-card-enter pointer-events-auto relative w-full max-w-[392px] rounded-[22px] p-4 sm:rounded-[24px] sm:p-7"
            >
              {/* Clipped Interior Effects Wrapper */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
              >
                <div
                  className="absolute -top-14 -right-14 h-44 w-44 rounded-full blur-2xl transition-colors duration-500"
                  style={{
                    backgroundColor:
                      currentRole.id === "Admin"
                        ? "rgba(244, 185, 117, 0.34)"
                        : currentRole.id === "Student"
                          ? "rgba(147, 197, 253, 0.44)"
                          : "rgba(29, 78, 216, 0.2)",
                  }}
                />
                <div
                  className="login-card-glint absolute inset-0 transition-opacity duration-300"
                  style={{
                    "--glint-x": glintPos.x,
                    "--glint-y": glintPos.y,
                    opacity: glintPos.visible ? 1 : 0,
                  }}
                />
              </div>

              {/* Subtle Top Verification Toast Feedback */}
              <div
                className={`pointer-events-none absolute top-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#0F254A]/95 px-3.5 py-1 text-[10.5px] font-medium whitespace-nowrap text-white shadow-lg backdrop-blur-md transition-all duration-300 ${
                  cardBanner ? "opacity-100" : "opacity-0"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#93C5FD]" />
                <span>{cardBanner || "Verified session initialized"}</span>
              </div>

              {/* Card Header */}
              <div
                key={`heading-${authMode}-${Boolean(otpChallengeId)}`}
                style={{ transform: "translateZ(18px)" }}
                className="animate-fade-slide relative z-10 mb-3.5"
              >
                <h2 className="font-display-jakarta text-xl leading-tight font-bold tracking-[-0.02em] text-[#0F254A] sm:text-[22px]">
                  {cardHeading}
                </h2>
                <p className="mt-0.5 text-[12px] text-[#3D5278]">
                  {cardSubheading}
                </p>
              </div>

              {/* GOOGLE LINK CONFIRMATION VIEW (Prevents Account Takeover) */}
              {authMode === "google_link" && (
                <form
                  onSubmit={handleGoogleLinkSubmit}
                  className="animate-fade-slide relative z-10 space-y-3"
                >
                  <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/85 px-3.5 py-2.5 text-[11.5px] text-[#0F254A]">
                    An account for <strong>{googleLinkEmail}</strong> already
                    exists without Google linked. Authenticate with your existing
                    password to prevent unauthorized linking.
                  </div>

                  {error && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50/90 px-3 py-2 text-[11.5px] font-medium text-red-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="googleLinkPasswordInput"
                      className="mb-1 block text-[9.5px] font-bold tracking-[0.14em] text-[#273C63] uppercase"
                    >
                      Existing Account Password
                    </label>
                    <div className="relative flex items-center">
                      <span className="pointer-events-none absolute left-3 text-[#556B8D]">
                        <Lock className="h-3.5 w-3.5" />
                      </span>
                      <input
                        id="googleLinkPasswordInput"
                        type={showPassword ? "text" : "password"}
                        required
                        value={googleLinkPassword}
                        onChange={(e) => setGoogleLinkPassword(e.target.value)}
                        placeholder="Enter existing Eduraksh password"
                        className="w-full rounded-xl border border-white bg-white/90 py-2.5 pr-9 pl-9 text-sm text-[#0F254A] placeholder-[#6C82A3] focus:bg-white focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none sm:py-2 sm:text-[12.5px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 text-[#556B8D] hover:text-[#0F254A]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="login-coral-cta flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[12.5px] font-semibold text-white disabled:opacity-60"
                  >
                    <span>
                      {submitting
                        ? "Verifying & Linking..."
                        : "Confirm & Link Google Account →"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => switchAuthMode("signin")}
                    className="flex w-full items-center justify-center gap-1.5 pt-1 text-[11.5px] font-medium text-[#3D5278] hover:text-[#0F254A]"
                  >
                    <ArrowLeft className="h-3 w-3" /> Back to Sign In
                  </button>
                </form>
              )}

              {/* NORMAL SIGN IN / CREATE ACCOUNT / FORGOT PASSWORD */}
              {authMode !== "google_link" && (
                <>
                  {/* Role Selector & Quick Demo only during active signin/signup initial step */}
                  {(authMode === "signin" ||
                    (authMode === "signup" && !otpChallengeId)) && (
                    <>
                      <div
                        style={{ transform: "translateZ(20px)" }}
                        className="relative z-10 mb-2.5 grid grid-cols-3 rounded-full border border-white/75 bg-white/50 p-1 shadow-[inset_0_1px_2px_rgba(11,29,58,0.05)]"
                        role="tablist"
                        aria-label="Select Workspace Role"
                      >
                        <div
                          style={{
                            transform: `translateX(${activeRoleIndex * 100}%)`,
                          }}
                          className="ease-[cubic-bezier(0.22,1,0.36,1)] absolute top-1 bottom-1 left-1 w-[calc(33.333%-2.6px)] rounded-full border border-white bg-white shadow-[0_3px_10px_rgba(11,29,58,0.1)] transition-transform duration-300"
                        />

                        {ROLE_PILLS.map((pill, idx) => {
                          const Icon = pill.icon;
                          const active = activeRoleIndex === idx;
                          return (
                            <button
                              key={pill.id}
                              type="button"
                              onClick={() => handleSelectRole(idx, pill)}
                              className={`relative z-10 flex items-center justify-center gap-1.5 rounded-full px-2 py-1.5 text-[11.5px] transition-colors duration-200 ${
                                active
                                  ? "font-semibold text-[#0F254A]"
                                  : "font-medium text-[#3D5278] hover:text-[#0F254A]"
                              }`}
                            >
                              <Icon
                                className={`h-3 w-3 transition-colors ${
                                  active ? "text-[#1D4ED8]" : "text-[#556B8D]"
                                }`}
                              />
                              <span>{pill.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Role-appropriate Continue with Google + Quick Demo + Student Email OTP */}
                      <div className="relative z-10 space-y-2">
                        {((authMode === "signin" &&
                          currentRole.authRole === "student") ||
                          (authMode === "signup" &&
                            signupRole === "student")) && (
                          <GoogleContinueButton
                            loading={googleLoading}
                            disabled={submitting}
                            label={
                              authMode === "signup"
                                ? "Continue with Google (Student)"
                                : "Continue with Google"
                            }
                            onClick={handleGoogleContinue}
                          />
                        )}

                        {authMode === "signin" &&
                          (providers.demoEnabled ||
                            (currentRole.authRole === "student" &&
                              providers.emailOtpEnabled !== false)) && (
                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            {providers.demoEnabled && !import.meta.env.PROD && (
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={handleDemoQuickSignIn}
                                title={`${activeDemoCred?.email} / ${activeDemoCred?.password}`}
                                className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/65 px-2.5 py-1 text-[10px] font-semibold text-[#0F254A] shadow-xs transition hover:border-[#1D4ED8]/45 hover:bg-white disabled:opacity-50"
                              >
                                <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                                <span>Quick Demo ({currentRole.label}) →</span>
                              </button>
                            )}

                            {currentRole.authRole === "student" &&
                              providers.emailOtpEnabled !== false && (
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => {
                                    setError("");
                                    resetOtpFlow();
                                    setSignInMethod((prev) =>
                                      prev === "otp" ? "password" : "otp"
                                    );
                                  }}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                                    signInMethod === "otp"
                                      ? "border-[#1D4ED8] bg-[#0F254A] text-white"
                                      : "border-white/80 bg-white/65 text-[#1D4ED8] hover:bg-white"
                                  }`}
                                >
                                  <KeyRound className="h-2.5 w-2.5" />
                                  <span>
                                    {signInMethod === "otp"
                                      ? "Use Password"
                                      : "Login with OTP"}
                                  </span>
                                </button>
                              )}
                          </div>
                        )}
                      </div>

                      <div className="relative z-10 my-2.5 flex items-center justify-center">
                        <div className="w-full border-t border-[#0F254A]/[0.08]" />
                        <span className="bg-transparent px-2.5 text-[9px] font-semibold tracking-[0.16em] whitespace-nowrap text-[#556B8D] uppercase">
                          {authMode === "signin" &&
                          currentRole.authRole === "student" &&
                          signInMethod === "otp"
                            ? "Student Email OTP"
                            : authMode === "signin" &&
                                currentRole.authRole === "institute"
                              ? "College Email & Password"
                              : authMode === "signin" &&
                                  currentRole.authRole === "admin"
                                ? "Admin Credentials"
                                : "Or With Email"}
                        </span>
                        <div className="w-full border-t border-[#0F254A]/[0.08]" />
                      </div>
                    </>
                  )}

                  {error && (
                    <div className="animate-fade-slide relative z-10 mb-3 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50/90 px-3 py-2 text-[11.5px] font-medium text-red-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                      <span>{error}</span>
                    </div>
                  )}

                  <form
                    key={`form-${authMode}-${signInMethod}-${Boolean(otpChallengeId)}`}
                    onSubmit={handleFormSubmit}
                    className="animate-fade-slide relative z-10 space-y-2.5"
                  >
                    {/* CREATE ACCOUNT INPUTS (Before OTP Step) */}
                    {authMode === "signup" && !otpChallengeId && (
                      <>
                        <div>
                          <label
                            htmlFor="fullNameInput"
                            className="mb-1 block text-[9.5px] font-bold tracking-[0.14em] text-[#273C63] uppercase"
                          >
                            Full Name
                          </label>
                          <div className="relative flex items-center">
                            <span className="pointer-events-none absolute left-3 text-[#556B8D]">
                              <User className="h-3.5 w-3.5" />
                            </span>
                            <input
                              id="fullNameInput"
                              name="fullName"
                              autoComplete="name"
                              type="text"
                              required
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder="Aarav Sharma"
                              className="w-full rounded-xl border border-white bg-white/90 py-2 pr-3.5 pl-9 text-sm text-[#0F254A] placeholder-[#6C82A3] shadow-[0_2px_8px_rgba(11,29,58,0.03)] transition-all focus:bg-white focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none sm:text-[12.5px]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { id: "student", label: "Student Account" },
                            { id: "institute", label: "College Admin" },
                          ].map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                setSignupRole(r.id);
                                setActiveRoleIndex(r.id === "institute" ? 0 : 1);
                                setError("");
                                setCardBanner("");
                                resetOtpFlow();
                              }}
                              className={`rounded-xl border px-2.5 py-1.5 text-[10.5px] font-semibold transition-all ${
                                signupRole === r.id
                                  ? "border-[#1D4ED8]/50 bg-[#E4EEFC] text-[#0F254A]"
                                  : "border-white bg-white/75 text-[#3D5278] hover:bg-white hover:text-[#0F254A]"
                              }`}
                            >
                              {r.label}
                            </button>
                          ))}
                        </div>

                        {signupRole === "student" ? (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor="signupInstitutionSelect"
                                className="mb-1 block text-[9.5px] font-bold tracking-[0.14em] text-[#273C63] uppercase"
                              >
                                Institution
                              </label>
                              <select
                                id="signupInstitutionSelect"
                                value={signupInstituteId}
                                onChange={(e) =>
                                  setSignupInstituteId(e.target.value)
                                }
                                className="w-full rounded-xl border border-white bg-white/90 px-2.5 py-2 text-xs text-[#0F254A] shadow-[0_2px_8px_rgba(11,29,58,0.03)] focus:bg-white focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none"
                              >
                                <option value="">Link later (self-registered)</option>
                                {approvedInstitutions.map((inst) => (
                                  <option key={inst.id} value={inst.id}>
                                    {inst.name} ({inst.code})
                                    {inst.isDemo ? " · Demo" : ""}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label
                                htmlFor="signupEnrollmentInput"
                                className="mb-1 block text-[9.5px] font-bold tracking-[0.14em] text-[#273C63] uppercase"
                              >
                                Enrollment No.
                              </label>
                              <input
                                id="signupEnrollmentInput"
                                type="text"
                                value={signupEnrollmentNo}
                                onChange={(e) =>
                                  setSignupEnrollmentNo(e.target.value)
                                }
                                placeholder="Optional roll no."
                                className="w-full rounded-xl border border-white bg-white/90 px-3 py-2 text-xs text-[#0F254A] placeholder-[#6C82A3] shadow-[0_2px_8px_rgba(11,29,58,0.03)] focus:bg-white focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none"
                              />
                            </div>
                          </div>
                        ) : (
                          <div>
                            <label
                              htmlFor="signupInstitutionNameInput"
                              className="mb-1 block text-[9.5px] font-bold tracking-[0.14em] text-[#273C63] uppercase"
                            >
                              College / Institution Name
                            </label>
                            <input
                              id="signupInstitutionNameInput"
                              type="text"
                              value={signupInstitutionName}
                              onChange={(e) =>
                                setSignupInstitutionName(e.target.value)
                              }
                              placeholder="e.g. National Engineering College"
                              className="w-full rounded-xl border border-white bg-white/90 px-3 py-2 text-xs text-[#0F254A] placeholder-[#6C82A3] shadow-[0_2px_8px_rgba(11,29,58,0.03)] focus:bg-white focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none"
                            />
                          </div>
                        )}
                      </>
                    )}

                    {/* EMAIL FIELD (shown unless inside OTP verification step) */}
                    {!otpChallengeId && (
                      <div>
                        <label
                          htmlFor="emailInput"
                          className="mb-1 block text-[9.5px] font-bold tracking-[0.14em] text-[#273C63] uppercase"
                        >
                          Email Address
                        </label>
                        <div className="relative flex items-center">
                          <span className="pointer-events-none absolute left-3 text-[#556B8D]">
                            <Mail className="h-3.5 w-3.5" />
                          </span>
                          <input
                            id="emailInput"
                            name="email"
                            autoComplete="email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder={currentRole.placeholder}
                            className="w-full rounded-xl border border-white bg-white/90 py-2.5 pr-3.5 pl-9 text-sm text-[#0F254A] placeholder-[#6C82A3] shadow-[0_2px_8px_rgba(11,29,58,0.03)] transition-all focus:bg-white focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none sm:py-2 sm:text-[12.5px]"
                          />
                        </div>
                      </div>
                    )}

                    {/* PASSWORD FIELD (Password Sign-In or Create Account step 1) */}
                    {!otpChallengeId &&
                      ((authMode === "signin" && signInMethod === "password") ||
                        authMode === "signup") && (
                        <div>
                          <label
                            htmlFor="passwordInput"
                            className="mb-1 block text-[9.5px] font-bold tracking-[0.14em] text-[#273C63] uppercase"
                          >
                            Password
                          </label>
                          <div className="relative flex items-center">
                            <span className="pointer-events-none absolute left-3 text-[#556B8D]">
                              <Lock className="h-3.5 w-3.5" />
                            </span>
                            <input
                              id="passwordInput"
                              name="password"
                              autoComplete={
                                authMode === "signin"
                                  ? "current-password"
                                  : "new-password"
                              }
                              type={showPassword ? "text" : "password"}
                              required
                              minLength={authMode === "signup" ? 6 : undefined}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder={
                                authMode === "signup"
                                  ? "Minimum 6 characters"
                                  : "Enter your password"
                              }
                              className="w-full rounded-xl border border-white bg-white/90 py-2.5 pr-9 pl-9 text-sm text-[#0F254A] placeholder-[#6C82A3] shadow-[0_2px_8px_rgba(11,29,58,0.03)] transition-all focus:bg-white focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none sm:py-2 sm:text-[12.5px]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              aria-label={
                                showPassword ? "Hide password" : "Show password"
                              }
                              className="absolute right-3 text-[#556B8D] transition-colors hover:text-[#0F254A]"
                            >
                              {showPassword ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      )}

                    {/* 6-DIGIT OTP VERIFICATION PANEL */}
                    {otpChallengeId && (
                      <div className="space-y-3 rounded-2xl border border-white/80 bg-white/60 p-3.5 backdrop-blur-xs">
                        <div className="flex items-start gap-2 text-[11.5px] font-medium text-[#0F254A]">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                          <span>{otpInfoMsg}</span>
                        </div>

                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase">
                            <span className="text-[#273C63]">6-Digit Email Code</span>
                            <span
                              className={`font-mono ${
                                otpExpiresIn === 0
                                  ? "text-red-600"
                                  : "text-[#1D4ED8]"
                              }`}
                            >
                              {otpExpiresIn > 0
                                ? `Expires ${formatCountdown(otpExpiresIn)}`
                                : "Code expired"}
                            </span>
                          </div>
                          <OtpCodeInput
                            value={otpCode}
                            onChange={setOtpCode}
                            disabled={submitting}
                          />
                        </div>

                        {otpPurpose === "reset_password" && (
                          <div className="space-y-2 border-t border-[#0F254A]/10 pt-2">
                            <div>
                              <label
                                htmlFor="resetNewPassword"
                                className="mb-1 block text-[9.5px] font-bold tracking-[0.12em] text-[#273C63] uppercase"
                              >
                                New Password
                              </label>
                              <input
                                id="resetNewPassword"
                                type="password"
                                required
                                minLength={6}
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="Minimum 6 characters"
                                className="w-full rounded-xl border border-white bg-white px-3 py-2 text-xs text-[#0F254A] focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="resetConfirmPassword"
                                className="mb-1 block text-[9.5px] font-bold tracking-[0.12em] text-[#273C63] uppercase"
                              >
                                Confirm New Password
                              </label>
                              <input
                                id="resetConfirmPassword"
                                type="password"
                                required
                                minLength={6}
                                value={confirmNewPassword}
                                onChange={(e) =>
                                  setConfirmNewPassword(e.target.value)
                                }
                                placeholder="Repeat new password"
                                className="w-full rounded-xl border border-white bg-white px-3 py-2 text-xs text-[#0F254A] focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none"
                              />
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-0.5 text-[11px]">
                          <button
                            type="button"
                            onClick={resetOtpFlow}
                            className="font-medium text-[#3D5278] hover:text-[#0F254A]"
                          >
                            ← Change email
                          </button>

                          <button
                            type="button"
                            disabled={submitting || resendCooldown > 0}
                            onClick={() => handleRequestOtp(otpPurpose)}
                            className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:text-[#0F254A] disabled:cursor-not-allowed disabled:text-[#6C82A3]"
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
                    )}

                    {/* Helper Row for Sign-In Mode */}
                    {authMode === "signin" && !otpChallengeId && (
                      <div className="flex items-center justify-between pt-0.5 text-[11px]">
                        <div className="inline-flex items-center gap-1.5 text-[#3D5278]">
                          <span className="login-pulse-dot h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                          <span>HTTP-only secure cookie</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => switchAuthMode("forgot")}
                          className="font-medium text-[#3D5278] transition-colors hover:text-[#1D4ED8]"
                        >
                          Forgot password?
                        </button>
                      </div>
                    )}

                    {/* Primary Submit Button */}
                    <button
                      type="submit"
                      disabled={
                        submitting ||
                        (Boolean(otpChallengeId) && otpExpiresIn === 0)
                      }
                      style={{ transform: "translateZ(22px)" }}
                      className="login-coral-cta mt-1.5 flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[12.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span>
                        {submitting
                          ? "Verifying..."
                          : otpChallengeId
                            ? otpPurpose === "register"
                              ? "Verify & Create Account"
                              : otpPurpose === "reset_password"
                                ? "Verify & Reset Password"
                                : "Verify & Sign In"
                            : authMode === "signup"
                              ? "Continue & Send Email OTP"
                              : authMode === "forgot"
                                ? "Send Password Reset Code"
                                : signInMethod === "otp"
                                  ? "Send 6-Digit Login Code"
                                  : "Enter your space"}
                      </span>
                      <span
                        aria-hidden="true"
                        className="text-[14px] leading-none text-[#93C5FD]"
                      >
                        {submitting ? "✦" : "→"}
                      </span>
                    </button>
                  </form>

                  {/* Card Footer Links */}
                  <div className="relative z-10 mt-4 text-center text-[11.5px] text-[#3D5278]">
                    {authMode === "forgot" ? (
                      <button
                        type="button"
                        onClick={() => switchAuthMode("signin")}
                        className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:text-[#0F254A] hover:underline"
                      >
                        <ArrowLeft className="h-3 w-3" /> Back to Sign In
                      </button>
                    ) : authMode === "signin" && currentRole.authRole === "admin" ? (
                      <p className="text-[11px] text-[#556B8D]">
                        Restricted to authorized AICTE / Platform Administrators
                      </p>
                    ) : (
                      <p>
                        {authMode === "signin"
                          ? "New here? "
                          : "Already a member? "}
                        <button
                          type="button"
                          onClick={() =>
                            switchAuthMode(
                              authMode === "signin" ? "signup" : "signin"
                            )
                          }
                          className="ml-0.5 font-semibold text-[#1D4ED8] hover:text-[#0F254A] hover:underline"
                        >
                          {authMode === "signin"
                            ? "Create an account →"
                            : "Sign in →"}
                        </button>
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </main>

      <div className="h-4 sm:h-6" aria-hidden="true" />
    </div>
  );
}
