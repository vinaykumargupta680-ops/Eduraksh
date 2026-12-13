import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  QrCode,
  AlertCircle,
  Volume2,
  VolumeX,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import AnimatedLamp from "../components/auth/AnimatedLamp";
import { LAMP_THEMES } from "../components/auth/lampThemes";
import { demoCredentialsList } from "../api/mockData";
import { useAuth } from "../context/useAuth";
import { homeByRole } from "../utils/apaar";

const ROOM_STARS = [
  { id: 1, left: "8%", top: "14%", size: 2, duration: "3.4s", delay: "0.2s" },
  { id: 2, left: "16%", top: "9%", size: 2, duration: "4.8s", delay: "1.0s" },
  { id: 3, left: "22%", top: "20%", size: 1.5, duration: "4.1s", delay: "0.6s" },
  { id: 4, left: "11%", top: "27%", size: 2, duration: "5.0s", delay: "1.5s" },
  { id: 5, left: "29%", top: "12%", size: 1.5, duration: "3.9s", delay: "0.8s" },
  { id: 6, left: "74%", top: "18%", size: 2, duration: "4.4s", delay: "0.4s" },
  { id: 7, left: "85%", top: "28%", size: 1.5, duration: "5.2s", delay: "1.2s" },
];

/**
 * Animated Lamp Login page with transparent glassmorphic UI, smooth transitions,
 * click-to-change lamp colors, Sign In / Create Account tabs, and 1-click APAAR demo access.
 */
export default function Login() {
  const [mode, setMode] = useState("signin"); // "signin" | "signup"
  const [isLit, setIsLit] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [themeIndex, setThemeIndex] = useState(0);

  const [fullName, setFullName] = useState("");
  const [signupRole, setSignupRole] = useState("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { login, register, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const activeTheme = LAMP_THEMES[themeIndex] || LAMP_THEMES[0];

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(homeByRole[user.role] || "/institute/dashboard", { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleCycleTheme = () => {
    setThemeIndex((prev) => (prev + 1) % LAMP_THEMES.length);
    if (!isLit) setIsLit(true);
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
    if (!isLit) {
      setIsLit(true);
    }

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
    if (!isLit) setIsLit(true);
    setMode("signin");
    setEmail(cred.email);
    setPassword(cred.password);
    performSignIn(cred.email, cred.password);
  };

  return (
    <div
      className={`relative min-h-screen overflow-hidden text-slate-100 transition-colors duration-700 ${
        isLit ? "bg-slate-950/95" : "bg-[#05070d]"
      }`}
    >
      {/* Dynamic Ambient Color Wash */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
          isLit ? "opacity-100" : "opacity-0"
        }`}
        style={{ backgroundImage: activeTheme.roomGradient }}
      />

      {/* Ambient Floating Bokeh Glow behind Transparent Auth Card */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/3 right-[12%] h-72 w-72 rounded-full blur-3xl transition-all duration-700 ${
          isLit ? "opacity-25 scale-100" : "opacity-0 scale-75"
        }`}
        style={{ backgroundColor: activeTheme.spillRgba }}
      />

      {/* Night Sky Stars, Shooting Star & Ambient Window */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {ROOM_STARS.map((star) => (
          <span
            key={star.id}
            className={`animate-star-twinkle absolute rounded-full bg-sky-100 transition-opacity duration-700 ${
              isLit ? "opacity-35" : "opacity-85"
            }`}
            style={{
              left: star.left,
              top: star.top,
              width: `${star.size}px`,
              height: `${star.size}px`,
              "--duration": star.duration,
              "--delay": star.delay,
            }}
          />
        ))}

        {/* Subtle Shooting Star */}
        <span
          aria-hidden="true"
          className="animate-shooting-star absolute top-[12%] left-[38%] h-[1.5px] w-24 rounded-full bg-gradient-to-r from-transparent via-white/80 to-transparent"
        />

        {/* Ambient Window Silhouette */}
        <div
          aria-hidden="true"
          className={`absolute top-20 left-6 hidden h-44 w-32 grid-cols-2 grid-rows-2 gap-1.5 rounded-sm border p-1.5 transition-all duration-700 lg:grid ${
            isLit
              ? "border-white/10 bg-sky-900/10 opacity-35"
              : "border-sky-200/10 bg-sky-950/30 opacity-75 shadow-[0_0_40px_rgba(56,189,248,0.08)]"
          }`}
        >
          <div className="bg-sky-200/[0.04]" />
          <div className="bg-sky-200/[0.04]" />
          <div className="bg-sky-200/[0.03]" />
          <div className="bg-sky-200/[0.03]" />
        </div>
      </div>

      {/* Top Controls Bar */}
      <header className="relative z-20 flex w-full items-center justify-between px-4 py-4 sm:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 opacity-75 transition-opacity hover:opacity-100"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-transparent backdrop-blur-xs">
            <ShieldCheck className={`h-4 w-4 ${activeTheme.accentTextClass}`} />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-white/90">
              VidyaSatya
            </span>
            <span className="hidden text-[10px] font-medium text-slate-300/70 sm:block">
              APAAR Academic Registry
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2.5">
          <Link
            to="/verify/demo-valid-token"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-300 backdrop-blur-xs transition hover:border-white/30 hover:bg-white/5 hover:text-white"
          >
            <QrCode className={`h-3.5 w-3.5 ${activeTheme.accentTextClass}`} />
            <span>Verify Demo</span>
          </Link>
          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}
            title="Sound Effects (ON/OFF)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-300 backdrop-blur-xs transition hover:border-white/30 hover:bg-white/5 hover:text-white"
          >
            {soundEnabled ? (
              <Volume2 className={`h-4 w-4 ${activeTheme.accentTextClass}`} />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400" />
            )}
            <span className="hidden sm:inline">
              {soundEnabled ? "Sound On" : "Muted"}
            </span>
          </button>
        </div>
      </header>

      {/* Main Two-Column Stage: Interactive Lamp (Left) & Transparent Glass Card (Right) */}
      <main className="relative z-10 mx-auto grid max-w-5xl grid-cols-1 items-center gap-6 px-4 pt-2 pb-12 sm:px-6 lg:min-h-[calc(100vh-5rem)] lg:grid-cols-12 lg:gap-10">
        {/* Left: Interactive Standing Lamp */}
        <div className="flex flex-col items-center lg:col-span-5">
          <AnimatedLamp
            isLit={isLit}
            onToggle={() => setIsLit((prev) => !prev)}
            onChangeColor={handleCycleTheme}
            soundEnabled={soundEnabled}
            theme={activeTheme}
          />
        </div>

        {/* Right: Transparent Glassmorphic Auth Card */}
        <div className="lg:col-span-7">
          <div
            className={`animate-card-enter mx-auto w-full max-w-md rounded-2xl border bg-white/[0.02] p-6 backdrop-blur-md transition-all duration-700 sm:p-8 ${
              isLit ? "opacity-100" : "opacity-65 hover:opacity-95"
            }`}
            style={{
              borderColor: isLit ? activeTheme.cardBorder : "rgba(255,255,255,0.12)",
              boxShadow: isLit
                ? `${activeTheme.cardShadow}, inset 0 1px 0 rgba(255,255,255,0.12)`
                : "inset 0 1px 0 rgba(255,255,255,0.06)",
            }}
          >
            {/* Animated Sliding Pill Tab Switcher */}
            <div className="relative grid grid-cols-2 rounded-xl border border-white/15 bg-transparent p-1">
              <div
                aria-hidden="true"
                className={`absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg border border-white/15 bg-white/10 transition-transform duration-300 ease-out ${
                  mode === "signup" ? "translate-x-full" : "translate-x-0"
                }`}
              />
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className={`relative z-10 rounded-lg py-2 text-xs font-semibold transition-colors ${
                  mode === "signin"
                    ? "text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`relative z-10 rounded-lg py-2 text-xs font-semibold transition-colors ${
                  mode === "signup"
                    ? "text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Create Account
              </button>
            </div>

            <div key={`heading-${mode}`} className="animate-fade-slide mt-6 text-center">
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {mode === "signin" ? "Sign In" : "Create Account"}
              </h1>
              <p className="mt-1 text-xs text-slate-300/75">
                {mode === "signin"
                  ? "Access your VidyaSatya APAAR ID workspace"
                  : "Join verified students and institutes on VidyaSatya"}
              </p>
            </div>

            {error && (
              <div className="animate-fade-slide mt-4 flex items-start gap-2 rounded-xl border border-red-400/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200 backdrop-blur-xs">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <form
              key={`form-${mode}`}
              onSubmit={handleSubmit}
              className="animate-fade-slide mt-5 space-y-3.5"
            >
              {mode === "signup" && (
                <>
                  <div className="group relative">
                    <User className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400 transition-colors group-focus-within:text-white" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full rounded-xl border border-white/15 bg-transparent py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-slate-400/80 transition-all focus:border-white/40 focus:bg-white/[0.04] focus:ring-2 focus:ring-white/15 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: "student", label: "Student Account" },
                      { id: "institute", label: "Institute Admin" },
                    ].map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSignupRole(r.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                          signupRole === r.id
                            ? activeTheme.rolePillActiveClass
                            : "border-white/15 bg-transparent text-slate-300 hover:border-white/30 hover:text-white"
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="group relative">
                <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400 transition-colors group-focus-within:text-white" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full rounded-xl border border-white/15 bg-transparent py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-slate-400/80 transition-all focus:border-white/40 focus:bg-white/[0.04] focus:ring-2 focus:ring-white/15 focus:outline-none"
                />
              </div>

              <div className="group relative">
                <Lock className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400 transition-colors group-focus-within:text-white" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-xl border border-white/15 bg-transparent py-2.5 pr-10 pl-10 text-sm text-white placeholder-slate-400/80 transition-all focus:border-white/40 focus:bg-white/[0.04] focus:ring-2 focus:ring-white/15 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-2.5 right-3 rounded p-0.5 text-slate-400 transition-colors hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between pt-0.5 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-white/25 bg-transparent"
                    style={{ accentColor: activeTheme.swatch }}
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() =>
                    toast("Use password 'demo123' with any quick demo role below", {
                      icon: "🔑",
                    })
                  }
                  className={`font-medium transition hover:underline ${activeTheme.accentTextClass}`}
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className={`relative mt-1 flex w-full items-center justify-center overflow-hidden rounded-xl px-4 py-2.5 text-sm font-bold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${activeTheme.buttonClass}`}
              >
                <span
                  aria-hidden="true"
                  className="animate-btn-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                />
                <span className="relative z-10">
                  {submitting
                    ? mode === "signin"
                      ? "Signing in..."
                      : "Creating account..."
                    : mode === "signin"
                      ? "Sign In"
                      : "Get Started"}
                </span>
              </button>
            </form>

            {/* Transparent Quick Demo Credentials Section */}
            <div className="mt-6">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-white/15" />
                <span className="shrink-0 text-[10px] font-semibold uppercase tracking-widest text-slate-300/80">
                  Or Quick Demo Access
                </span>
                <div className="h-px flex-1 bg-white/15" />
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-2">
                {demoCredentialsList.map((cred) => (
                  <button
                    key={cred.email}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoQuickSignIn(cred)}
                    title={`${cred.email} / ${cred.password}`}
                    className="group flex items-center justify-between gap-1.5 rounded-xl border border-white/15 bg-transparent px-3 py-2 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-white/35 hover:bg-white/[0.06] disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-slate-100">
                        {cred.label}
                      </p>
                      <p
                        className={`truncate text-[10px] font-medium uppercase tracking-wider ${activeTheme.accentTextClass}`}
                      >
                        {cred.role}
                      </p>
                    </div>
                    <Sparkles
                      className={`h-3.5 w-3.5 shrink-0 opacity-75 transition-transform group-hover:scale-110 group-hover:opacity-100 ${activeTheme.accentTextClass}`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
