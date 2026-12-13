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
  Palette,
  RefreshCw,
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
];

/**
 * Animated Lamp Login page with multi-color lamp switcher, Auto-Cycle mode,
 * Sign In / Create Account tabs, sound toggle, and 1-click APAAR demo access.
 */
export default function Login() {
  const [mode, setMode] = useState("signin"); // "signin" | "signup"
  const [isLit, setIsLit] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [themeIndex, setThemeIndex] = useState(0);
  const [autoCycle, setAutoCycle] = useState(false);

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

  useEffect(() => {
    if (!autoCycle || !isLit) return undefined;
    const timer = setInterval(() => {
      setThemeIndex((prev) => (prev + 1) % LAMP_THEMES.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [autoCycle, isLit]);

  const handleSelectTheme = (idx) => {
    setAutoCycle(false);
    setThemeIndex(idx);
    if (!isLit) setIsLit(true);
  };

  const handleToggleAutoCycle = () => {
    setAutoCycle((prev) => {
      const next = !prev;
      if (next && !isLit) setIsLit(true);
      return next;
    });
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
        isLit ? "bg-[#0c1018]" : "bg-[#06080e]"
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

      {/* Night Sky Stars & Ambient Window */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {ROOM_STARS.map((star) => (
          <span
            key={star.id}
            className={`animate-star-twinkle absolute rounded-full bg-sky-100 transition-opacity duration-700 ${
              isLit ? "opacity-30" : "opacity-80"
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

        {/* Ambient Window Silhouette */}
        <div
          aria-hidden="true"
          className={`absolute top-12 left-6 hidden h-44 w-32 grid-cols-2 grid-rows-2 gap-1.5 rounded-sm border p-1.5 transition-all duration-700 lg:grid ${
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
      <header className="relative z-20 mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight text-white">
              VidyaSatya
            </span>
            <span className="hidden text-[10px] font-medium text-slate-400 sm:block">
              APAAR Academic Registry
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2.5">
          <Link
            to="/verify/demo-valid-token"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 backdrop-blur transition hover:border-white/25 hover:text-white"
          >
            <QrCode className={`h-3.5 w-3.5 ${activeTheme.accentTextClass}`} />
            <span>Verify Demo</span>
          </Link>
          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}
            title="Sound Effects (ON/OFF)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 backdrop-blur transition hover:border-white/25 hover:text-white"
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

      {/* Main Two-Column Stage: Lamp + Color Switcher (Left) & Glass Auth Card (Right) */}
      <main className="relative z-10 mx-auto grid max-w-5xl grid-cols-1 items-center gap-6 px-4 pt-2 pb-12 sm:px-6 lg:min-h-[calc(100vh-5rem)] lg:grid-cols-12 lg:gap-10">
        {/* Left: Interactive Standing Lamp + Multi-Color Switcher */}
        <div className="flex flex-col items-center lg:col-span-5">
          <AnimatedLamp
            isLit={isLit}
            onToggle={() => setIsLit((prev) => !prev)}
            soundEnabled={soundEnabled}
            theme={activeTheme}
          />

          {/* Lamp Color Theme Palette Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#141821]/85 px-3.5 py-2.5 backdrop-blur-md">
            <span className="inline-flex items-center gap-1.5 pr-1 text-[11px] font-semibold text-slate-300">
              <Palette className="h-3.5 w-3.5 text-slate-400" />
              Lamp Color
            </span>
            <div className="flex items-center gap-1.5">
              {LAMP_THEMES.map((item, idx) => {
                const selected = idx === themeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTheme(idx)}
                    aria-label={`Set lamp color to ${item.label}`}
                    title={item.label}
                    className={`h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 focus:outline-none ${
                      selected
                        ? "scale-110 border-white ring-2 ring-white/30"
                        : "border-white/20 opacity-80 hover:opacity-100"
                    }`}
                    style={{
                      backgroundColor: item.swatch,
                      boxShadow: selected ? `0 0 12px ${item.glowHex}` : "none",
                    }}
                  />
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleToggleAutoCycle}
              title="Automatically cycle through lamp colors"
              className={`ml-1 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                autoCycle
                  ? "border-white/30 bg-white/15 text-white"
                  : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
              }`}
            >
              <RefreshCw
                className={`h-3 w-3 ${autoCycle ? "animate-spin" : ""}`}
              />
              Auto
            </button>
          </div>
        </div>

        {/* Right: Dark Glass Auth Card */}
        <div className="lg:col-span-7">
          <div
            className={`mx-auto w-full max-w-md rounded-2xl border bg-[#141821]/90 p-6 backdrop-blur-xl transition-all duration-700 sm:p-8 ${
              isLit ? "opacity-100" : "opacity-65 hover:opacity-95"
            }`}
            style={{
              borderColor: isLit ? activeTheme.cardBorder : "rgba(255,255,255,0.1)",
              boxShadow: isLit ? activeTheme.cardShadow : "0 20px 50px rgba(0,0,0,0.5)",
            }}
          >
            {/* Segmented Tab Switcher */}
            <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-[#0d1017] p-1">
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  mode === "signin"
                    ? "bg-white/10 text-white shadow-xs"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  mode === "signup"
                    ? "bg-white/10 text-white shadow-xs"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Create Account
              </button>
            </div>

            <div className="mt-6 text-center">
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {mode === "signin" ? "Sign In" : "Create Account"}
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                {mode === "signin"
                  ? "Access your VidyaSatya APAAR ID workspace"
                  : "Join verified students and institutes on VidyaSatya"}
              </p>
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {mode === "signup" && (
                <>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full rounded-xl border border-white/10 bg-[#0e1219] py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-slate-500 focus:border-white/30 focus:ring-2 focus:ring-white/15 focus:outline-none"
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
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                          signupRole === r.id
                            ? activeTheme.rolePillActiveClass
                            : "border-white/10 bg-[#0e1219] text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="relative">
                <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full rounded-xl border border-white/10 bg-[#0e1219] py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-slate-500 focus:border-white/30 focus:ring-2 focus:ring-white/15 focus:outline-none"
                />
              </div>

              <div className="relative">
                <Lock className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-xl border border-white/10 bg-[#0e1219] py-2.5 pr-10 pl-10 text-sm text-white placeholder-slate-500 focus:border-white/30 focus:ring-2 focus:ring-white/15 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-2.5 right-3 rounded p-0.5 text-slate-400 hover:text-slate-200"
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
                    className="h-3.5 w-3.5 rounded border-white/20 bg-[#0e1219]"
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
                className={`mt-1 flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${activeTheme.buttonClass}`}
              >
                {submitting
                  ? mode === "signin"
                    ? "Signing in..."
                    : "Creating account..."
                  : mode === "signin"
                    ? "Sign In"
                    : "Get Started"}
              </button>
            </form>

            {/* Quick Demo Credentials Section */}
            <div className="mt-6">
              <div className="relative flex items-center justify-center">
                <div className="h-px w-full bg-white/10" />
                <span className="shrink-0 bg-[#141821] px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  Or Quick Demo Access
                </span>
                <div className="h-px w-full bg-white/10" />
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-2">
                {demoCredentialsList.map((cred) => (
                  <button
                    key={cred.email}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoQuickSignIn(cred)}
                    title={`${cred.email} / ${cred.password}`}
                    className="flex items-center justify-between gap-1.5 rounded-xl border border-white/10 bg-[#0e1219]/90 px-3 py-2 text-left transition hover:border-white/25 hover:bg-white/5 disabled:opacity-50"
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
                      className={`h-3.5 w-3.5 shrink-0 opacity-80 ${activeTheme.accentTextClass}`}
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
