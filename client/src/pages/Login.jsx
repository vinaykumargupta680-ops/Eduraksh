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
import AnimatedStudentWalker from "../components/auth/AnimatedStudentWalker";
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

const BACKGROUND_MODES = ["education", "caustics", "nodes", "aurora"];

/**
 * Editorial Frosted Glass & Interactive Optical Canvas Login page for Eduraksh:
 * Double-click the page background/center to cycle 4 interactive Education optical animations,
 * 3D specular card tilt, sliding role selector, Sign In / Create Account flow, and 1-click demo login.
 */
export default function Login() {
  const [authMode, setAuthMode] = useState("signin"); // "signin" | "signup"
  const [bgMode, setBgMode] = useState("education");
  const [activeRoleIndex, setActiveRoleIndex] = useState(0);

  const [fullName, setFullName] = useState("");
  const [signupRole, setSignupRole] = useState("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [cardTilt, setCardTilt] = useState({ rx: 0, ry: 0 });
  const [glintPos, setGlintPos] = useState({ x: "50%", y: "20%", visible: false });
  const [pulseTrigger, setPulseTrigger] = useState(null);
  const [cardBanner, setCardBanner] = useState("");
  const [studyGlow, setStudyGlow] = useState(false);

  const cardRef = useRef(null);
  const { login, register, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const currentRole = ROLE_PILLS[activeRoleIndex] || ROLE_PILLS[0];
  const activeDemoCred =
    demoCredentialsList.find((c) => c.role === currentRole.authRole) ||
    demoCredentialsList[0];

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(homeByRole[user.role] || "/institute/dashboard", { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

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
      firePulse(rect.left + rect.width * 0.5, rect.top + 85, 0.75, false, true);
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
    const currentIndex = BACKGROUND_MODES.indexOf(bgMode);
    const nextMode = BACKGROUND_MODES[(currentIndex + 1) % BACKGROUND_MODES.length];
    setBgMode(nextMode);
    firePulse(e.clientX, e.clientY, 1.35, true);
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
      className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#C1D3C9] text-[#113127] selection:bg-[#9be2c2]/45 selection:text-[#113127]"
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
      <div className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(circle_at_center,transparent_45%,rgba(124,154,138,0.48)_100%)]" />

      {/* Top Navigation Header */}
      <header className="pointer-events-none relative z-10 mx-auto flex w-full max-w-[1380px] items-center justify-between px-6 pt-6 sm:px-10 sm:pt-8">
        <Link
          to="/"
          className="group pointer-events-auto inline-flex items-center gap-2.5"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white bg-[#113127] shadow-[0_4px_12px_rgba(17,49,39,0.2)] transition-transform duration-300 group-hover:scale-105">
            <svg
              className="h-4 w-4 text-[#9be2c2]"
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
          <span className="font-display-jakarta text-[17px] font-bold tracking-tight text-[#113127]">
            Eduraksh
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setStudyGlow((prev) => !prev)}
          title="Click to toggle Campus Study Dusk Glow"
          className="pointer-events-auto hidden items-center gap-2.5 rounded-full border border-white/60 bg-white/35 px-3.5 py-1.5 text-[10px] font-semibold tracking-[0.2em] text-[#456256] uppercase backdrop-blur-md transition hover:bg-white/65 select-none sm:flex"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full transition-colors ${
              studyGlow ? "bg-[#f4b975] shadow-[0_0_8px_#f4b975]" : "bg-[#195e4a]"
            }`}
          />
          <span>APAAR REGISTRY</span>
          <span className="text-[#88a396]">/</span>
          <span>CONSENT</span>
          <span className="text-[#88a396]">/</span>
          <span>VERIFIED ACCESS</span>
        </button>
      </header>

      {/* Main Two-Column Split Layout */}
      <main className="pointer-events-none relative z-10 mx-auto my-auto w-full max-w-[1220px] px-6 py-8 sm:px-10 lg:py-0">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Left Hero Column */}
          <section className="flex flex-col items-start text-left lg:col-span-6 lg:pr-6">
            <p className="animate-fade-slide mb-3.5 text-[10.5px] font-semibold tracking-[0.24em] text-[#3f5d50] uppercase select-none sm:text-[11px]">
              In The Art Of Academic Trust
            </p>

            <h1 className="font-display-jakarta animate-bento-in mb-5 text-[3.1rem] leading-[0.98] font-extrabold tracking-[-0.035em] text-[#113127] select-none sm:text-[4.15rem] xl:text-[4.65rem]">
              Beyond
              <br />
              <span className="bg-gradient-to-r from-[#113127] via-[#195e4a] to-[#0e2a21] bg-clip-text text-transparent">
                the surface.
              </span>
            </h1>

            <p className="animate-bento-in stagger-1 max-w-[405px] text-[14.5px] leading-[1.6] font-normal text-[#2e483d] select-none sm:text-[15.5px]">
              Eduraksh identity, reimagined through clarity. Verified APAAR credentials
              built from consented records and transparent light.
            </p>
          </section>

          {/* Right Frosted Glass Login Card Column */}
          <section
            className="mt-14 flex justify-center lg:col-span-6 lg:mt-0 lg:justify-end"
            style={{ perspective: "1100px" }}
          >
            <div className="relative w-full max-w-[376px]">
              <AnimatedStudentWalker
                isPrivacyMode={passwordFocused && !showPassword}
                isSubmitting={submitting}
                activeRole={currentRole.id}
              />

              <div
                ref={cardRef}
                onPointerMove={handleCardPointerMove}
                onPointerLeave={handleCardPointerLeave}
                style={{
                  transform: `rotateX(${cardTilt.rx.toFixed(2)}deg) rotateY(${cardTilt.ry.toFixed(2)}deg)`,
                }}
                className="login-glass-card animate-card-enter pointer-events-auto relative w-full overflow-hidden rounded-[24px] p-5 sm:p-7"
              >
              {/* Subtle Role-Aware Ambient Glow Inside Glass Card */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-14 -right-14 h-44 w-44 rounded-full blur-2xl transition-colors duration-500"
                style={{
                  backgroundColor:
                    currentRole.id === "Admin"
                      ? "rgba(244, 185, 117, 0.34)"
                      : currentRole.id === "Student"
                        ? "rgba(155, 226, 194, 0.44)"
                        : "rgba(25, 94, 74, 0.2)",
                }}
              />

              {/* Dynamic Specular Glint Overlay */}
              <div
                className="login-card-glint absolute inset-0 rounded-[24px] transition-opacity duration-300"
                style={{
                  "--glint-x": glintPos.x,
                  "--glint-y": glintPos.y,
                  opacity: glintPos.visible ? 1 : 0,
                }}
              />

              {/* Subtle Top Verification Toast Feedback */}
              <div
                className={`pointer-events-none absolute top-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#113127]/95 px-3.5 py-1 text-[10.5px] font-medium whitespace-nowrap text-white shadow-lg backdrop-blur-md transition-all duration-300 ${
                  cardBanner ? "opacity-100" : "opacity-0"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#9be2c2]" />
                <span>{cardBanner || "Verified session initialized"}</span>
              </div>

              {/* Card Header */}
              <div key={`heading-${authMode}`} className="animate-fade-slide relative z-10 mb-4">
                <h2 className="font-display-jakarta text-xl leading-tight font-bold tracking-[-0.02em] text-[#113127] sm:text-[22px]">
                  {authMode === "signin" ? "Welcome back." : "Create an account."}
                </h2>
                <p className="mt-0.5 text-[12px] text-[#526e61]">
                  {authMode === "signin"
                    ? "Enter your credentials to access your Eduraksh workspace."
                    : "Register a Student or College Admin Eduraksh account."}
                </p>
              </div>

              {/* 3 Role Selector Pills with Smooth Sliding Indicator */}
              <div
                className="relative z-10 mb-2.5 grid grid-cols-3 rounded-full border border-white/75 bg-white/50 p-1 shadow-[inset_0_1px_2px_rgba(17,49,39,0.05)]"
                role="tablist"
                aria-label="Select Workspace Role"
              >
                <div
                  style={{ transform: `translateX(${activeRoleIndex * 100}%)` }}
                  className="ease-[cubic-bezier(0.22,1,0.36,1)] absolute top-1 bottom-1 left-1 w-[calc(33.333%-2.6px)] rounded-full border border-white bg-white shadow-[0_3px_10px_rgba(17,49,39,0.1)] transition-transform duration-300"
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
                          ? "font-semibold text-[#113127]"
                          : "font-medium text-[#4d685c] hover:text-[#113127]"
                      }`}
                    >
                      <Icon
                        className={`h-3 w-3 transition-colors ${
                          active ? "text-[#195e4a]" : "text-[#637d72]"
                        }`}
                      />
                      <span>{pill.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 1-Click Quick Demo Entry for Selected Role */}
              <div className="relative z-10 mb-3 flex justify-center">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDemoQuickSignIn}
                  title={`${activeDemoCred?.email} / ${activeDemoCred?.password}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/65 px-3 py-1 text-[10.5px] font-semibold text-[#113127] shadow-xs transition hover:border-[#195e4a]/45 hover:bg-white disabled:opacity-50"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#195e4a]" />
                  <span>Quick demo sign in as {currentRole.label} →</span>
                </button>
              </div>

              {/* Divider */}
              <div className="relative z-10 my-3 flex items-center justify-center">
                <div className="w-full border-t border-[#113127]/[0.08]" />
                <span className="bg-transparent px-2.5 text-[9px] font-semibold tracking-[0.18em] whitespace-nowrap text-[#6c857a] uppercase">
                  Or Continue With Email
                </span>
                <div className="w-full border-t border-[#113127]/[0.08]" />
              </div>

              {error && (
                <div className="animate-fade-slide relative z-10 mb-3 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50/90 px-3 py-2 text-[11.5px] font-medium text-red-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              {/* Auth Form */}
              <form
                key={`form-${authMode}`}
                onSubmit={handleSubmit}
                className="animate-fade-slide relative z-10 space-y-3"
              >
                {authMode === "signup" && (
                  <>
                    <div>
                      <label
                        htmlFor="fullNameInput"
                        className="mb-1 block text-[9.5px] font-bold tracking-[0.14em] text-[#3f5d50] uppercase"
                      >
                        Full Name
                      </label>
                      <div className="relative flex items-center">
                        <span className="pointer-events-none absolute left-3 text-[#6e877c]">
                          <User className="h-3.5 w-3.5" />
                        </span>
                        <input
                          id="fullNameInput"
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Aarav Sharma"
                          className="w-full rounded-xl border border-white bg-white/90 py-2 pr-3.5 pl-9 text-[12.5px] text-[#113127] placeholder-[#82998e] shadow-[0_2px_8px_rgba(17,49,39,0.03)] transition-all focus:bg-white focus:ring-2 focus:ring-[#195e4a]/30 focus:outline-none"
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
                          className={`rounded-xl border px-2.5 py-1.5 text-[10.5px] font-semibold transition-all ${
                            signupRole === r.id
                              ? "border-[#195e4a]/50 bg-[#e3f3eb] text-[#113127]"
                              : "border-white bg-white/75 text-[#4d685c] hover:bg-white hover:text-[#113127]"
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
                    className="mb-1 block text-[9.5px] font-bold tracking-[0.14em] text-[#3f5d50] uppercase"
                  >
                    Email Address
                  </label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3 text-[#6e877c]">
                      <Mail className="h-3.5 w-3.5" />
                    </span>
                    <input
                      id="emailInput"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={currentRole.placeholder}
                      className="w-full rounded-xl border border-white bg-white/90 py-2 pr-3.5 pl-9 text-[12.5px] text-[#113127] placeholder-[#82998e] shadow-[0_2px_8px_rgba(17,49,39,0.03)] transition-all focus:bg-white focus:ring-2 focus:ring-[#195e4a]/30 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="passwordInput"
                    className="mb-1 block text-[9.5px] font-bold tracking-[0.14em] text-[#3f5d50] uppercase"
                  >
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3 text-[#6e877c]">
                      <Lock className="h-3.5 w-3.5" />
                    </span>
                    <input
                      id="passwordInput"
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onFocus={() => setPasswordFocused(true)}
                      onBlur={() => setPasswordFocused(false)}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-white bg-white/90 py-2 pr-9 pl-9 text-[12.5px] text-[#113127] placeholder-[#82998e] shadow-[0_2px_8px_rgba(17,49,39,0.03)] transition-all focus:bg-white focus:ring-2 focus:ring-[#195e4a]/30 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 text-[#6e877c] transition-colors hover:text-[#113127]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-0.5 text-[11px]">
                  <div className="inline-flex items-center gap-1.5 text-[#456256]">
                    <span className="login-pulse-dot h-1.5 w-1.5 rounded-full bg-[#195e4a]" />
                    <span>Auto-logout when site closes</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      toast("Use password 'demo123' or click Quick Demo above", {
                        icon: "🔑",
                      })
                    }
                    className="font-medium text-[#456256] transition-colors hover:text-[#195e4a]"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="login-coral-cta mt-1.5 flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[12.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? "Verifying APAAR consent..."
                      : authMode === "signin"
                        ? "Enter your space"
                        : "Create new account"}
                  </span>
                  <span aria-hidden="true" className="text-[14px] leading-none text-[#9be2c2]">
                    {submitting ? "✦" : "→"}
                  </span>
                </button>
              </form>

              {/* Card Footer */}
              <p className="relative z-10 mt-4 text-center text-[11.5px] text-[#526e61]">
                {authMode === "signin" ? "New here? " : "Already a member? "}
                <button
                  type="button"
                  onClick={() =>
                    switchAuthMode(authMode === "signin" ? "signup" : "signin")
                  }
                  className="ml-0.5 font-semibold text-[#195e4a] hover:text-[#113127] hover:underline"
                >
                  {authMode === "signin" ? "Create an account →" : "Sign in →"}
                </button>
              </p>
            </div>
            </div>
          </section>
        </div>
      </main>

      {/* Minimal Bottom Spacer */}
      <div className="h-4 sm:h-6" aria-hidden="true" />
    </div>
  );
}
