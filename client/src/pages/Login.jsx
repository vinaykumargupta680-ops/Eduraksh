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
  const [signupInstituteId, setSignupInstituteId] = useState("");
  const [signupInstitutionName, setSignupInstitutionName] = useState("");
  const [signupEnrollmentNo, setSignupEnrollmentNo] = useState("");
  const [approvedInstitutions, setApprovedInstitutions] = useState([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [cardTilt, setCardTilt] = useState({ rx: 0, ry: 0 });
  const [heroParallax, setHeroParallax] = useState({ rx: 0, ry: 0, tx: 0, ty: 0 });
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
    setCardBanner("");
    if (nextMode === "signup") {
      const targetIdx = signupRole === "institute" ? 0 : 1;
      setActiveRoleIndex(targetIdx);
    }
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      firePulse(rect.left + rect.width * 0.5, rect.top + 85, 0.8);
    }
  };

  const handleSelectRole = (idx, pill) => {
    setActiveRoleIndex(idx);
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

  const performSignIn = async (loginEmail, loginPassword, roleLabel = currentRole.label) => {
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
      const loggedInUser = await login(cleanEmail, loginPassword);
      const actualRoleLabel =
        loggedInUser.role === "student"
          ? "Student"
          : loggedInUser.role === "institute"
            ? "College"
            : "Admin";
      setCardBanner(`${actualRoleLabel || roleLabel} workspace verified`);

      if (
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
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName || !cleanEmail || password.length < 4) {
      const validationMsg =
        "Please enter full name, valid email, and password (minimum 4 characters).";
      setError(validationMsg);
      toast.error(validationMsg);
      return;
    }

    setSubmitting(true);
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      firePulse(rect.left + rect.width * 0.5, rect.bottom - 65, 1.35, true);
    }
    try {
      const createdUser = await register({
        name: cleanName,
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
      });
      if (
        createdUser.role === "institute" &&
        createdUser.institutionStatus === "pending"
      ) {
        toast.success(
          "College account created! Your institution is pending Admin approval."
        );
      } else {
        toast.success(`Account created! Welcome, ${createdUser.name}`);
      }
      navigate(homeByRole[createdUser.role] || "/student/dashboard", {
        replace: true,
      });
    } catch (err) {
      const message =
        err.response?.data?.message || err.message || "Could not create account";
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
          <span className="sm:hidden">{studyGlow ? "Study Dusk" : "APAAR · 2026"}</span>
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
              className="login-glass-card animate-card-enter pointer-events-auto relative w-full max-w-[376px] rounded-[22px] p-4 sm:rounded-[24px] sm:p-7"
            >
              {/* Clipped Interior Effects Wrapper (keeps preserve-3d unflattened on card) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
              >
                {/* Subtle Role-Aware Ambient Glow Inside Glass Card */}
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

                {/* Dynamic Specular Glint Overlay */}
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
                key={`heading-${authMode}`}
                style={{ transform: "translateZ(18px)" }}
                className="animate-fade-slide relative z-10 mb-4"
              >
                <h2 className="font-display-jakarta text-xl leading-tight font-bold tracking-[-0.02em] text-[#0F254A] sm:text-[22px]">
                  {authMode === "signin" ? "Welcome back." : "Create an account."}
                </h2>
                <p className="mt-0.5 text-[12px] text-[#3D5278]">
                  {authMode === "signin"
                    ? "Enter your credentials to access your Eduraksh workspace."
                    : "Register a Student or College Admin Eduraksh account."}
                </p>
              </div>

              {/* 3 Role Selector Pills with Smooth Sliding Indicator */}
              <div
                style={{ transform: "translateZ(20px)" }}
                className="relative z-10 mb-2.5 grid grid-cols-3 rounded-full border border-white/75 bg-white/50 p-1 shadow-[inset_0_1px_2px_rgba(11,29,58,0.05)]"
                role="tablist"
                aria-label="Select Workspace Role"
              >
                <div
                  style={{ transform: `translateX(${activeRoleIndex * 100}%)` }}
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

              {/* 1-Click Quick Demo Entry for Selected Role */}
              <div className="relative z-10 mb-3 flex justify-center">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDemoQuickSignIn}
                  title={`${activeDemoCred?.email} / ${activeDemoCred?.password}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/65 px-3 py-1 text-[10.5px] font-semibold text-[#0F254A] shadow-xs transition hover:border-[#1D4ED8]/45 hover:bg-white disabled:opacity-50"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                  <span>Quick demo sign in as {currentRole.label} →</span>
                </button>
              </div>

              {/* Divider */}
              <div className="relative z-10 my-3 flex items-center justify-center">
                <div className="w-full border-t border-[#0F254A]/[0.08]" />
                <span className="bg-transparent px-2.5 text-[9px] font-semibold tracking-[0.18em] whitespace-nowrap text-[#556B8D] uppercase">
                  Or Continue With Email
                </span>
                <div className="w-full border-t border-[#0F254A]/[0.08]" />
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
                          className="w-full rounded-xl border border-white bg-white/90 py-2.5 pr-3.5 pl-9 text-sm text-[#0F254A] placeholder-[#6C82A3] shadow-[0_2px_8px_rgba(11,29,58,0.03)] transition-all focus:bg-white focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none sm:py-2 sm:text-[12.5px]"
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
                            onChange={(e) => setSignupInstituteId(e.target.value)}
                            className="w-full rounded-xl border border-white bg-white/90 px-2.5 py-2 text-xs text-[#0F254A] shadow-[0_2px_8px_rgba(11,29,58,0.03)] focus:bg-white focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none"
                          >
                            <option value="">Link later (self-registered)</option>
                            {approvedInstitutions.map((inst) => (
                              <option key={inst.id} value={inst.id}>
                                {inst.name} ({inst.code}){inst.isDemo ? " · Demo" : ""}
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
                            onChange={(e) => setSignupEnrollmentNo(e.target.value)}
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
                          onChange={(e) => setSignupInstitutionName(e.target.value)}
                          placeholder="e.g. National Engineering College"
                          className="w-full rounded-xl border border-white bg-white/90 px-3 py-2 text-xs text-[#0F254A] placeholder-[#6C82A3] shadow-[0_2px_8px_rgba(11,29,58,0.03)] focus:bg-white focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none"
                        />
                      </div>
                    )}
                  </>
                )}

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
                        authMode === "signin" ? "current-password" : "new-password"
                      }
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-white bg-white/90 py-2.5 pr-9 pl-9 text-sm text-[#0F254A] placeholder-[#6C82A3] shadow-[0_2px_8px_rgba(11,29,58,0.03)] transition-all focus:bg-white focus:ring-2 focus:ring-[#1D4ED8]/30 focus:outline-none sm:py-2 sm:text-[12.5px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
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

                <div className="flex items-center justify-between pt-0.5 text-[11px]">
                  <div className="inline-flex items-center gap-1.5 text-[#3D5278]">
                    <span className="login-pulse-dot h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                    <span>Auto-logout when site closes</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      toast(
                        "Use the password you registered with, or click Quick Demo above for seeded accounts.",
                        { icon: "🔑" }
                      )
                    }
                    className="font-medium text-[#3D5278] transition-colors hover:text-[#1D4ED8]"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  style={{ transform: "translateZ(22px)" }}
                  className="login-coral-cta mt-1.5 flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[12.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? "Verifying APAAR consent..."
                      : authMode === "signin"
                        ? "Enter your space"
                        : "Create new account"}
                  </span>
                  <span aria-hidden="true" className="text-[14px] leading-none text-[#93C5FD]">
                    {submitting ? "✦" : "→"}
                  </span>
                </button>
              </form>

              {/* Card Footer */}
              <p className="relative z-10 mt-4 text-center text-[11.5px] text-[#3D5278]">
                {authMode === "signin" ? "New here? " : "Already a member? "}
                <button
                  type="button"
                  onClick={() =>
                    switchAuthMode(authMode === "signin" ? "signup" : "signin")
                  }
                  className="ml-0.5 font-semibold text-[#1D4ED8] hover:text-[#0F254A] hover:underline"
                >
                  {authMode === "signin" ? "Create an account →" : "Sign in →"}
                </button>
              </p>
            </div>
          </section>
        </div>
      </main>

      {/* Minimal Bottom Spacer */}
      <div className="h-4 sm:h-6" aria-hidden="true" />
    </div>
  );
}
