import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  Building2,
  GraduationCap,
} from "lucide-react";
import toast from "react-hot-toast";
import { demoCredentialsList } from "../api/mockData";
import { useAuth } from "../context/useAuth";
import { homeByRole } from "../utils/apaar";

const ROLE_ICON = {
  institute: Building2,
  student: GraduationCap,
  admin: ShieldCheck,
};

const ROLE_SHORT_LABEL = {
  institute: "College",
  student: "Student",
  admin: "Admin",
};

/**
 * Editorial Frosted Glass & Coral Blush Login page with animated 3D pearl spheres,
 * smooth Sign In / Create Account transitions, and 1-click APAAR demo access.
 */
export default function Login() {
  const [mode, setMode] = useState("signin"); // "signin" | "signup"
  const [fullName, setFullName] = useState("");
  const [signupRole, setSignupRole] = useState("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ambientShift, setAmbientShift] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const { login, register, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(homeByRole[user.role] || "/institute/dashboard", { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ x: nx * 18, y: ny * 14 });
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  const performSignIn = async (loginEmail, loginPassword) => {
    setError("");
    setSubmitting(true);
    try {
      const loggedInUser = await login(loginEmail, loginPassword);
      toast.success(`Welcome back, ${loggedInUser.name}`);
      navigate(homeByRole[loggedInUser.role] || "/institute/dashboard", {
        replace: true,
      });
    } catch (err) {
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

    if (mode === "signin") {
      await performSignIn(email, password);
      return;
    }

    setError("");
    setSubmitting(true);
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

  const handleDemoQuickSignIn = (cred) => {
    setMode("signin");
    setEmail(cred.email);
    setPassword(cred.password);
    performSignIn(cred.email, cred.password);
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setParallax({ x: 0, y: 0 })}
      className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-[#ccd7e1] via-[#dee4ea] to-[#ded7d7] text-[#111318] transition-colors duration-700"
    >
      {/* Ambient Coral-Peach & Frost Light Mesh */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-700"
        style={{
          backgroundImage: ambientShift
            ? "radial-gradient(circle at 72% 38%, rgba(255, 134, 108, 0.65) 0%, rgba(252, 198, 184, 0.38) 32%, transparent 65%), radial-gradient(circle at 18% 24%, rgba(255, 255, 255, 0.85) 0%, transparent 50%)"
            : "radial-gradient(circle at 76% 30%, rgba(255, 162, 140, 0.56) 0%, rgba(250, 210, 198, 0.34) 30%, transparent 62%), radial-gradient(circle at 16% 20%, rgba(255, 255, 255, 0.78) 0%, transparent 48%)",
        }}
      />

      {/* Soft Studio Horizon Shading */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#95a4b3]/40 via-[#bac6d1]/15 to-transparent"
      />

      {/* Interactive 3D Floating Pearl Spheres & Warm Card Halo */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Large Left Hero Pearl Sphere */}
        <div
          className="animate-sphere-float absolute top-[18%] -left-16 h-60 w-60 rounded-full opacity-90 transition-transform duration-500 ease-out sm:top-[16%] sm:left-[7%] sm:h-72 sm:w-72 lg:h-[330px] lg:w-[330px]"
          style={{
            transform: `translate3d(${parallax.x * 1.1}px, ${parallax.y * 1.1}px, 0)`,
            background: ambientShift
              ? "radial-gradient(circle at 30% 26%, #ffffff 0%, #fdf1ed 38%, #d8c8ca 76%, #b2a9b5 100%)"
              : "radial-gradient(circle at 32% 28%, #ffffff 0%, #eef2f6 38%, #c7d1dc 76%, #a6b4c3 100%)",
            boxShadow:
              "0 40px 80px -22px rgba(71, 85, 105, 0.28), inset -14px -18px 34px rgba(100, 116, 139, 0.14)",
          }}
        />

        {/* Small Floating Satellite Sphere */}
        <div
          className="animate-sphere-float-reverse absolute bottom-[14%] left-[12%] h-7 w-7 rounded-full opacity-95 transition-transform duration-500 ease-out sm:bottom-[18%] sm:left-[26%] sm:h-8 sm:w-8"
          style={{
            transform: `translate3d(${-parallax.x * 1.4}px, ${parallax.y * 1.2}px, 0)`,
            background:
              "radial-gradient(circle at 34% 30%, #ffffff 0%, #e5ebf1 48%, #b9c5d1 100%)",
            boxShadow: "0 12px 24px -6px rgba(51, 65, 85, 0.25)",
          }}
        />

        {/* Medium Midground Pearl Sphere */}
        <div
          className="animate-sphere-float absolute right-[10%] bottom-[10%] hidden h-32 w-32 rounded-full opacity-90 transition-transform duration-500 ease-out sm:block lg:right-[41%] lg:bottom-[15%] lg:h-36 lg:w-36"
          style={{
            transform: `translate3d(${parallax.x * 0.8}px, ${-parallax.y * 0.9}px, 0)`,
            background:
              "radial-gradient(circle at 30% 26%, #ffffff 0%, #f1eff2 44%, #d6cdd2 80%, #b3acb5 100%)",
            boxShadow:
              "0 28px 55px -16px rgba(71, 85, 105, 0.26), inset -8px -10px 22px rgba(100, 116, 139, 0.12)",
          }}
        />

        {/* Warm Coral Aurora Halo Behind Right Auth Card */}
        <div
          className="animate-glow-breathe absolute top-[18%] right-[6%] h-72 w-72 rounded-full bg-[#ff8f74]/40 blur-3xl transition-transform duration-500 sm:h-80 sm:w-80 lg:right-[10%]"
          style={{
            transform: `translate3d(${-parallax.x * 0.6}px, ${-parallax.y * 0.6}px, 0)`,
          }}
        />
      </div>

      {/* Minimal Editorial Top Header */}
      <header className="relative z-20 mx-auto flex w-full max-w-[1320px] items-center justify-between px-5 py-5 sm:px-8 sm:py-6">
        <Link
          to="/"
          className="group flex items-center gap-2.5 transition-opacity hover:opacity-80"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-900/10 bg-white/70 text-[#111318] shadow-xs backdrop-blur-md">
            <ShieldCheck className="h-4 w-4 text-[#ff6b57]" />
          </span>
          <span className="text-base font-extrabold tracking-tight text-[#111318]">
            Eduraksh
          </span>
        </Link>

        <div className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.18em] text-slate-600 uppercase">
          <span className="hidden sm:inline">APAAR REGISTRY / CONSENT / VERIFIED ACCESS</span>
          <span className="inline sm:hidden">APAAR PORTAL</span>
        </div>
      </header>

      {/* Main Split Editorial Layout */}
      <main className="relative z-10 mx-auto grid w-full max-w-[1260px] flex-1 grid-cols-1 items-center gap-8 px-4 pt-2 pb-10 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:pb-14">
        {/* Left Editorial Hero Copy */}
        <section className="flex flex-col items-start lg:col-span-6 lg:pl-4">
          <p className="animate-fade-slide text-[10px] font-bold tracking-[0.22em] text-slate-600/85 uppercase">
            In The Art Of Academic Trust
          </p>

          <h1 className="animate-bento-in mt-3 text-[44px] leading-[0.98] font-extrabold tracking-[-0.04em] text-[#111318] sm:text-6xl lg:text-[70px]">
            Beyond
            <br />
            the surface.
          </h1>

          <p className="animate-bento-in stagger-1 mt-5 max-w-md text-xs leading-relaxed font-medium text-slate-600 sm:text-[13px]">
            Eduraksh identity, reimagined through clarity. Verified APAAR credentials
            built from consented records and transparent light.
          </p>

          <button
            type="button"
            onClick={() => setAmbientShift((prev) => !prev)}
            className="animate-bento-in stagger-2 mt-7 inline-flex items-center gap-2.5 rounded-full border border-slate-900/15 bg-white/45 px-5 py-2.5 text-[10px] font-bold tracking-[0.16em] text-[#111318] uppercase shadow-xs backdrop-blur-md transition-all hover:-translate-y-0.5 hover:bg-white/80 active:scale-[0.98]"
          >
            <span
              className={`h-2 w-2 rounded-full transition-colors ${
                ambientShift ? "bg-[#ff6b57] shadow-[0_0_8px_#ff6b57]" : "bg-slate-900"
              }`}
            />
            Interact With Ambient Spheres
          </button>
        </section>

        {/* Right Frosted Coral-Glow Auth Card */}
        <section className="lg:col-span-6">
          <div className="animate-card-enter relative mx-auto w-full max-w-[440px] overflow-hidden rounded-[28px] border border-white/80 bg-white/60 p-6 shadow-[0_32px_80px_-22px_rgba(30,41,59,0.22)] backdrop-blur-2xl sm:p-8">
            {/* Internal Top-Right Coral Blush Refraction Sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-gradient-to-br from-[#ff967d]/45 via-[#ffc0b2]/25 to-transparent blur-2xl"
            />

            <div className="relative z-10">
              {/* Animated Mode Heading */}
              <div key={`heading-${mode}`} className="animate-fade-slide">
                <h2 className="text-2xl font-extrabold tracking-tight text-[#111318] sm:text-[26px]">
                  {mode === "signin" ? "Welcome back." : "Create an account."}
                </h2>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {mode === "signin"
                    ? "Enter your credentials to access your Eduraksh workspace."
                    : "Register a verified Student or College Eduraksh account."}
                </p>
              </div>

              {/* 1-Click Quick Role Portal Access Pills */}
              <div className="mt-5 grid grid-cols-3 gap-2">
                {demoCredentialsList.map((cred) => {
                  const RoleIcon = ROLE_ICON[cred.role] || ShieldCheck;
                  return (
                    <button
                      key={cred.email}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemoQuickSignIn(cred)}
                      title={`${cred.email} / ${cred.password}`}
                      className="group flex items-center justify-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/85 px-2.5 py-2 text-[11px] font-semibold text-slate-800 shadow-[0_2px_8px_rgba(15,23,42,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#ff725e]/45 hover:bg-white hover:text-[#111318] disabled:opacity-50"
                    >
                      <RoleIcon className="h-3.5 w-3.5 text-slate-600 transition-colors group-hover:text-[#ff6b57]" />
                      <span>{ROLE_SHORT_LABEL[cred.role] || cred.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Minimal Uppercase Divider */}
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-900/10" />
                <span className="shrink-0 text-[9px] font-bold tracking-[0.18em] text-slate-400 uppercase">
                  Or Continue With Email
                </span>
                <div className="h-px flex-1 bg-slate-900/10" />
              </div>

              {error && (
                <div className="animate-fade-slide mb-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50/90 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              <form
                key={`form-${mode}`}
                onSubmit={handleSubmit}
                className="animate-fade-slide space-y-3.5"
              >
                {mode === "signup" && (
                  <>
                    <div>
                      <label className="mb-1 block text-[10px] font-bold tracking-[0.14em] text-slate-600 uppercase">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Aarav Sharma"
                          className="w-full rounded-xl border border-slate-200/90 bg-white/85 py-2.5 pr-3.5 pl-10 text-xs font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#ff725e] focus:bg-white focus:ring-4 focus:ring-[#ff725e]/15 focus:outline-none"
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
                              ? "border-[#ff725e]/55 bg-[#ff725e]/12 text-[#d24735]"
                              : "border-slate-200/90 bg-white/75 text-slate-600 hover:border-slate-300 hover:bg-white"
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1 block text-[10px] font-bold tracking-[0.14em] text-slate-600 uppercase">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@eduraksh.edu.in"
                      className="w-full rounded-xl border border-slate-200/90 bg-white/85 py-2.5 pr-3.5 pl-10 text-xs font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#ff725e] focus:bg-white focus:ring-4 focus:ring-[#ff725e]/15 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold tracking-[0.14em] text-slate-600 uppercase">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-slate-200/90 bg-white/85 py-2.5 pr-10 pl-10 text-xs font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#ff725e] focus:bg-white focus:ring-4 focus:ring-[#ff725e]/15 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute top-2.5 right-3 rounded p-0.5 text-slate-400 transition-colors hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-0.5 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#ff725e]" />
                    Auto-logout when site closes
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      toast("Use password 'demo123' or click College / Student / Admin above", {
                        icon: "🔑",
                      })
                    }
                    className="font-semibold text-slate-600 transition hover:text-[#e15643] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="relative mt-2 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#ff8e70] via-[#ff725e] to-[#ff5d52] px-4 py-3 text-xs font-bold tracking-wide text-white shadow-[0_14px_28px_-8px_rgba(255,107,87,0.62)] transition-all hover:brightness-105 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? mode === "signin"
                        ? "Signing in..."
                        : "Creating account..."
                      : mode === "signin"
                        ? "Enter your space"
                        : "Create new account"}
                  </span>
                  {!submitting && <ArrowRight className="h-3.5 w-3.5" />}
                </button>
              </form>

              <p className="mt-5 text-center text-xs font-medium text-slate-500">
                {mode === "signin" ? "New here? " : "Already a member? "}
                <button
                  type="button"
                  onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
                  className="inline-flex items-center gap-1 font-bold text-[#e65c49] transition hover:text-[#c94735]"
                >
                  <span>
                    {mode === "signin" ? "Create an account" : "Sign in"}
                  </span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
