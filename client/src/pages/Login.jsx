import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
} from "lucide-react";
import toast from "react-hot-toast";
import AmbientCanvas from "../components/auth/AmbientCanvas";
import { demoCredentialsList } from "../api/mockData";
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

const BACKGROUND_MODES = [
  { id: "spheres", label: "Luminous Glass Orbs", actionLabel: "INTERACT WITH AMBIENT SPHERES" },
  { id: "caustics", label: "Prismatic Light Caustics", actionLabel: "RIPPLE PRISMATIC LIGHT" },
  { id: "nodes", label: "Consent Constellation", actionLabel: "TRIGGER CONSENT HANDSHAKE" },
  { id: "aurora", label: "Liquid Silk & Aura", actionLabel: "PULSE LIQUID SILK AURA" },
];

/**
 * Editorial Frosted Glass & Interactive Optical Canvas Login page for Eduraksh:
 * Double-click the page background/center to cycle 4 interactive optical animations,
 * 3D specular card tilt, sliding role selector, Sign In / Create Account flow, and 1-click demo login.
 */
export default function Login() {
  const [authMode, setAuthMode] = useState("signin"); // "signin" | "signup"
  const [bgMode, setBgMode] = useState("spheres");
  const [activeRoleIndex, setActiveRoleIndex] = useState(0);

  const [fullName, setFullName] = useState("");
  const [signupRole, setSignupRole] = useState("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [cardTilt, setCardTilt] = useState({ rx: 0, ry: 0 });
  const [glintPos, setGlintPos] = useState({ x: "50%", y: "20%", visible: false });
  const [pulseTrigger, setPulseTrigger] = useState(null);
  const [cardBanner, setCardBanner] = useState("");
  const [modeToast, setModeToast] = useState("");

  const cardRef = useRef(null);
  const triggerBtnRef = useRef(null);
  const modeToastTimerRef = useRef(null);
  const { login, register, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const currentRole = ROLE_PILLS[activeRoleIndex] || ROLE_PILLS[0];
  const currentBgMeta =
    BACKGROUND_MODES.find((m) => m.id === bgMode) || BACKGROUND_MODES[0];
  const activeDemoCred =
    demoCredentialsList.find((c) => c.role === currentRole.authRole) ||
    demoCredentialsList[0];

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(homeByRole[user.role] || "/institute/dashboard", { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  useEffect(() => {
    return () => clearTimeout(modeToastTimerRef.current);
  }, []);

  const firePulse = (x, y, strength = 1, burstNodes = false) => {
    setPulseTrigger({
      x,
      y,
      strength,
      burstNodes,
      seq: Date.now() + Math.random(),
    });
  };

  const switchAuthMode = (nextMode) => {
    setAuthMode(nextMode);
    setError("");
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      firePulse(rect.left + rect.width * 0.5, rect.top + 85, 0.8);
    }
  };

  const handleSelectRole = (idx, pill) => {
    setActiveRoleIndex(idx);
    if (pill.authRole === "student" || pill.authRole === "institute") {
      setSignupRole(pill.authRole);
    }
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      firePulse(rect.left + rect.width * 0.5, rect.top + 85, 0.75);
    }
  };

  const handlePageDoubleClick = (e) => {
    if (
      e.target.closest(
        "form, button, a, input, label, [role='tablist'], .login-glass-card"
      )
    ) {
      return;
    }
    const currentIndex = BACKGROUND_MODES.findIndex((m) => m.id === bgMode);
    const nextMode = BACKGROUND_MODES[(currentIndex + 1) % BACKGROUND_MODES.length];
    setBgMode(nextMode.id);
    firePulse(e.clientX, e.clientY, 1.35, true);

    setModeToast(nextMode.label);
    clearTimeout(modeToastTimerRef.current);
    modeToastTimerRef.current = setTimeout(() => {
      setModeToast("");
    }, 1700);
  };

  const handleHeroInteract = () => {
    if (triggerBtnRef.current) {
      const rect = triggerBtnRef.current.getBoundingClientRect();
      firePulse(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, 1.25, true);
    } else {
      firePulse(window.innerWidth * 0.3, window.innerHeight * 0.65, 1.25, true);
    }
  };

  const handleCardPointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    const normX = relX / rect.width - 0.5;
    const normY = relY / rect.height - 0.5;

    setCardTilt({ rx: -normY * 4.5, ry: normX * 4.5 });
    setGlintPos({ x: `${relX}px`, y: `${relY}px`, visible: true });
  };

  const handleCardPointerLeave = () => {
    setCardTilt({ rx: 0, ry: 0 });
    setGlintPos((prev) => ({ ...prev, visible: false }));
  };

  const performSignIn = async (loginEmail, loginPassword, roleLabel = currentRole.label) => {
    setError("");
    setSubmitting(true);
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      firePulse(rect.left + rect.width * 0.5, rect.bottom - 65, 1.35, true);
    }
    try {
      const loggedInUser = await login(loginEmail, loginPassword);
      setCardBanner(`${roleLabel} workspace verified`);
      toast.success(`Welcome back, ${loggedInUser.name}`);
      navigate(homeByRole[loggedInUser.role] || "/institute/dashboard", {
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

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (authMode === "signin") {
      await performSignIn(email, password, currentRole.label);
      return;
    }

    setError("");
    setSubmitting(true);
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      firePulse(rect.left + rect.width * 0.5, rect.bottom - 65, 1.35, true);
    }
    try {
      const createdUser = await register({
        name: fullName,
        email,
        password,
        role: signupRole,
      });
      toast.success(`Account created! Welcome, ${createdUser.name}`);
      navigate(homeByRole[createdUser.role] || "/student/dashboard", {
        replace: true,
      });
    } catch (err) {
      const message = err.message || "Could not create account";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoQuickSignIn = () => {
    if (!activeDemoCred) return;
    setAuthMode("signin");
    setEmail(activeDemoCred.email);
    setPassword(activeDemoCred.password);
    performSignIn(activeDemoCred.email, activeDemoCred.password, currentRole.label);
  };

  return (
    <div
      onDoubleClick={handlePageDoubleClick}
      className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#ECEEF1] text-[#16181D] selection:bg-[#FF6B4A]/20 selection:text-[#16181D]"
    >
      {/* Full-Viewport Interactive Optical Canvas */}
      <AmbientCanvas
        mode={bgMode}
        activeRole={currentRole.id}
        pulseTrigger={pulseTrigger}
      />

      {/* Subtle Procedural Grain & Depth Vignette */}
      <div className="login-film-grain pointer-events-none fixed inset-0 z-[1]" />
      <div className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(circle_at_center,transparent_52%,rgba(214,220,230,0.48)_100%)]" />

      {/* Top Navigation Header */}
      <header className="pointer-events-none relative z-10 mx-auto flex w-full max-w-[1380px] items-center justify-between px-6 pt-6 sm:px-10 sm:pt-8">
        <Link
          to="/"
          className="group pointer-events-auto inline-flex items-center gap-2.5"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white bg-white/95 shadow-[0_4px_12px_rgba(255,107,74,0.14)] transition-transform duration-300 group-hover:scale-105">
            <svg
              className="h-4 w-4 text-[#FF6B4A]"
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
          <span className="font-display-jakarta text-[17px] font-bold tracking-tight text-[#16181D]">
            Eduraksh
          </span>
        </Link>

        <div className="hidden items-center gap-2.5 text-[10px] font-semibold tracking-[0.22em] text-[#666D7A] uppercase select-none sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B4A]/70" />
          <span>APAAR REGISTRY</span>
          <span className="text-[#B4BAC4]">/</span>
          <span>CONSENT</span>
          <span className="text-[#B4BAC4]">/</span>
          <span>VERIFIED ACCESS</span>
        </div>
      </header>

      {/* Main Two-Column Split Layout */}
      <main className="pointer-events-none relative z-10 mx-auto my-auto w-full max-w-[1220px] px-6 py-8 sm:px-10 lg:py-0">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Left Hero Column */}
          <section className="flex flex-col items-start text-left lg:col-span-6 lg:pr-6">
            <p className="mb-3.5 text-[10.5px] font-semibold tracking-[0.24em] text-[#5C6370] uppercase select-none sm:text-[11px]">
              In The Art Of Academic Trust
            </p>

            <h1 className="font-display-jakarta mb-5 text-[3.1rem] leading-[0.98] font-extrabold tracking-[-0.035em] text-[#16181D] select-none sm:text-[4.15rem] xl:text-[4.65rem]">
              Beyond
              <br />
              the surface.
            </h1>

            <p className="mb-8 max-w-[405px] text-[14.5px] leading-[1.6] font-normal text-[#4E5562] select-none sm:text-[15.5px]">
              Eduraksh identity, reimagined through clarity. Verified APAAR credentials
              built from consented records and transparent light.
            </p>

            <button
              ref={triggerBtnRef}
              type="button"
              onClick={handleHeroInteract}
              className="login-glass-pill group pointer-events-auto inline-flex items-center gap-3 rounded-full px-5 py-3 text-[10.5px] font-bold tracking-[0.16em] text-[#1D2026] uppercase transition-all duration-300 hover:bg-white hover:shadow-lg active:scale-95"
            >
              <span className="h-2 w-2 rounded-full bg-[#16181D] transition-colors duration-300 group-hover:bg-[#FF6B4A]" />
              <span>{currentBgMeta.actionLabel}</span>
            </button>
          </section>

          {/* Right Frosted Glass Login Card Column */}
          <section
            className="flex justify-center lg:col-span-6 lg:justify-end"
            style={{ perspective: "1100px" }}
          >
            <div
              ref={cardRef}
              onPointerMove={handleCardPointerMove}
              onPointerLeave={handleCardPointerLeave}
              style={{
                transform: `rotateX(${cardTilt.rx.toFixed(2)}deg) rotateY(${cardTilt.ry.toFixed(2)}deg)`,
              }}
              className="login-glass-card pointer-events-auto relative w-full max-w-[430px] overflow-hidden rounded-[28px] p-7 sm:p-9"
            >
              {/* Dynamic Specular Glint Overlay */}
              <div
                className="login-card-glint absolute inset-0 rounded-[28px] transition-opacity duration-300"
                style={{
                  "--glint-x": glintPos.x,
                  "--glint-y": glintPos.y,
                  opacity: glintPos.visible ? 1 : 0,
                }}
              />

              {/* Subtle Top Verification Toast Feedback */}
              <div
                className={`pointer-events-none absolute top-3.5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#16181D]/95 px-4 py-1.5 text-[11px] font-medium whitespace-nowrap text-white shadow-lg backdrop-blur-md transition-all duration-300 ${
                  cardBanner ? "opacity-100" : "opacity-0"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B4A]" />
                <span>{cardBanner || "Verified session initialized"}</span>
              </div>

              {/* Card Header */}
              <div key={`heading-${authMode}`} className="animate-fade-slide relative z-10 mb-6">
                <h2 className="font-display-jakarta text-[24px] leading-tight font-bold tracking-[-0.02em] text-[#16181D] sm:text-[26px]">
                  {authMode === "signin" ? "Welcome back." : "Create an account."}
                </h2>
                <p className="mt-1 text-[13px] text-[#666D7A]">
                  {authMode === "signin"
                    ? "Enter your credentials to access your Eduraksh workspace."
                    : "Register a Student or College Admin Eduraksh account."}
                </p>
              </div>

              {/* 3 Role Selector Pills with Smooth Sliding Indicator */}
              <div
                className="relative z-10 mb-3 grid grid-cols-3 rounded-full border border-white/75 bg-white/45 p-1 shadow-[inset_0_1px_2px_rgba(22,24,29,0.04)]"
                role="tablist"
                aria-label="Select Workspace Role"
              >
                <div
                  style={{ transform: `translateX(${activeRoleIndex * 100}%)` }}
                  className="ease-[cubic-bezier(0.22,1,0.36,1)] absolute top-1 bottom-1 left-1 w-[calc(33.333%-2.6px)] rounded-full border border-white bg-white shadow-[0_3px_10px_rgba(22,24,29,0.08)] transition-transform duration-300"
                />

                {ROLE_PILLS.map((pill, idx) => {
                  const Icon = pill.icon;
                  const active = activeRoleIndex === idx;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => handleSelectRole(idx, pill)}
                      className={`relative z-10 flex items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-[12px] transition-colors duration-200 ${
                        active
                          ? "font-semibold text-[#16181D]"
                          : "font-medium text-[#555C68] hover:text-[#16181D]"
                      }`}
                    >
                      <Icon
                        className={`h-3.5 w-3.5 transition-colors ${
                          active ? "text-[#FF6B4A]" : "text-[#666D7A]"
                        }`}
                      />
                      <span>{pill.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 1-Click Quick Demo Entry for Selected Role */}
              <div className="relative z-10 mb-4 flex justify-center">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDemoQuickSignIn}
                  title={`${activeDemoCred?.email} / ${activeDemoCred?.password}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/60 px-3.5 py-1 text-[11px] font-semibold text-[#16181D] shadow-xs transition hover:border-[#FF6B4A]/45 hover:bg-white disabled:opacity-50"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B4A]" />
                  <span>Quick demo sign in as {currentRole.label} →</span>
                </button>
              </div>

              {/* Divider */}
              <div className="relative z-10 my-4 flex items-center justify-center">
                <div className="w-full border-t border-[#16181D]/[0.07]" />
                <span className="bg-transparent px-3 text-[9.5px] font-semibold tracking-[0.2em] whitespace-nowrap text-[#8A92A0] uppercase">
                  Or Continue With Email
                </span>
                <div className="w-full border-t border-[#16181D]/[0.07]" />
              </div>

              {error && (
                <div className="animate-fade-slide relative z-10 mb-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50/90 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              {/* Auth Form */}
              <form
                key={`form-${authMode}`}
                onSubmit={handleSubmit}
                className="animate-fade-slide relative z-10 space-y-4"
              >
                {authMode === "signup" && (
                  <>
                    <div>
                      <label
                        htmlFor="fullNameInput"
                        className="mb-1.5 block text-[10px] font-bold tracking-[0.14em] text-[#555C68] uppercase"
                      >
                        Full Name
                      </label>
                      <div className="relative flex items-center">
                        <span className="pointer-events-none absolute left-3.5 text-[#8A92A0]">
                          <User className="h-4 w-4" />
                        </span>
                        <input
                          id="fullNameInput"
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Aarav Sharma"
                          className="w-full rounded-xl border border-white bg-white/90 py-2.5 pr-4 pl-10 text-[13px] text-[#16181D] placeholder-[#9AA1AE] shadow-[0_2px_8px_rgba(0,0,0,0.02)] transition-all focus:bg-white focus:ring-2 focus:ring-[#FF6B4A]/35 focus:outline-none"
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
                          onClick={() => setSignupRole(r.id)}
                          className={`rounded-xl border px-3 py-2 text-[11px] font-semibold transition-all ${
                            signupRole === r.id
                              ? "border-[#FF6B4A]/50 bg-[#FF6B4A]/10 text-[#d8482a]"
                              : "border-white bg-white/75 text-[#555C68] hover:bg-white hover:text-[#16181D]"
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="emailInput"
                    className="mb-1.5 block text-[10px] font-bold tracking-[0.14em] text-[#555C68] uppercase"
                  >
                    Email Address
                  </label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3.5 text-[#8A92A0]">
                      <Mail className="h-4 w-4" />
                    </span>
                    <input
                      id="emailInput"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={currentRole.placeholder}
                      className="w-full rounded-xl border border-white bg-white/90 py-2.5 pr-4 pl-10 text-[13px] text-[#16181D] placeholder-[#9AA1AE] shadow-[0_2px_8px_rgba(0,0,0,0.02)] transition-all focus:bg-white focus:ring-2 focus:ring-[#FF6B4A]/35 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="passwordInput"
                    className="mb-1.5 block text-[10px] font-bold tracking-[0.14em] text-[#555C68] uppercase"
                  >
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3.5 text-[#8A92A0]">
                      <Lock className="h-4 w-4" />
                    </span>
                    <input
                      id="passwordInput"
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-white bg-white/90 py-2.5 pr-10 pl-10 text-[13px] text-[#16181D] placeholder-[#9AA1AE] shadow-[0_2px_8px_rgba(0,0,0,0.02)] transition-all focus:bg-white focus:ring-2 focus:ring-[#FF6B4A]/35 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3.5 text-[#8A92A0] transition-colors hover:text-[#16181D]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-0.5 text-[11.5px]">
                  <div className="inline-flex items-center gap-2 text-[#5E6470]">
                    <span className="login-pulse-dot h-1.5 w-1.5 rounded-full bg-[#FF6B4A]" />
                    <span>Auto-logout when site closes</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      toast("Use password 'demo123' or click Quick Demo above", {
                        icon: "🔑",
                      })
                    }
                    className="font-medium text-[#5E6470] transition-colors hover:text-[#FF6B4A]"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="login-coral-cta mt-2 flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-[13.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? "Verifying APAAR consent..."
                      : authMode === "signin"
                        ? "Enter your space"
                        : "Create new account"}
                  </span>
                  <span aria-hidden="true" className="text-[15px] leading-none">
                    {submitting ? "✦" : "→"}
                  </span>
                </button>
              </form>

              {/* Card Footer */}
              <p className="relative z-10 mt-6 text-center text-[12px] text-[#666D7A]">
                {authMode === "signin" ? "New here? " : "Already a member? "}
                <button
                  type="button"
                  onClick={() =>
                    switchAuthMode(authMode === "signin" ? "signup" : "signin")
                  }
                  className="ml-0.5 font-semibold text-[#FF6B4A] hover:underline"
                >
                  {authMode === "signin" ? "Create an account →" : "Sign in →"}
                </button>
              </p>
            </div>
          </section>
        </div>
      </main>

      {/* Transient Brief Optical Mode Indicator on Double-Click (Hidden at Rest) */}
      <div
        aria-live="polite"
        className={`pointer-events-none fixed bottom-6 left-1/2 z-20 -translate-x-1/2 transition-all duration-300 ${
          modeToast ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        }`}
      >
        <div className="login-glass-pill flex items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-semibold tracking-wide text-[#16181D] shadow-md">
          <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B4A]" />
          <span>{modeToast}</span>
        </div>
      </div>

      {/* Minimal Bottom Spacer */}
      <div className="h-4 sm:h-6" aria-hidden="true" />
    </div>
  );
}
