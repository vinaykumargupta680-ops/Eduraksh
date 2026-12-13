import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  QrCode,
  ArrowRight,
  Building2,
  UserCheck,
  ShieldAlert,
  LayoutDashboard,
  CheckCircle2,
  Lock,
  Search,
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import { homeByRole } from "../utils/apaar";

const workflowSteps = [
  {
    step: "01",
    role: "AICTE Officer",
    title: "Accreditation Approval",
    description:
      "Review pending institutional applications and approve verified colleges before onboarding.",
    icon: ShieldAlert,
  },
  {
    step: "02",
    role: "Institute Admin",
    title: "Student & Record Registry",
    description:
      "Register students via 12-digit APAAR ID (single or CSV bulk), publish semester marksheets, and issue QR tokens.",
    icon: Building2,
  },
  {
    step: "03",
    role: "Student Portal",
    title: "Consent Governance",
    description:
      "Students inspect their academic transcripts, download their verification QR, and toggle sharing consent anytime.",
    icon: UserCheck,
  },
  {
    step: "04",
    role: "Public Verifier",
    title: "Instant QR Verification",
    description:
      "Employers and agencies scan the QR or verify link on mobile to confirm authenticity without login.",
    icon: QrCode,
  },
];

/**
 * Public Landing Page (/) separate from the dedicated Login portal (/login).
 */
export default function Home() {
  const [tokenInput, setTokenInput] = useState("demo-valid-token");
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const handleVerifySubmit = (e) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) return;
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
  };

  const dashboardPath = user ? homeByRole[user.role] || "/login" : "/login";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Public Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-slate-900">
                VidyaSatya
              </span>
              <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                APAAR Academic Verification Platform
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              to="/verify/demo-valid-token"
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
            >
              <QrCode className="h-4 w-4 text-blue-700" />
              Live Verify Demo
            </Link>
            <Link
              to={isAuthenticated ? dashboardPath : "/login"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-800 sm:text-sm"
            >
              {isAuthenticated ? "Open Dashboard" : "Login"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-white via-blue-50/40 to-slate-50">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              <Lock className="h-3.5 w-3.5" />
              Consent-First Academic Credential Registry
            </span>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Instant APAAR ID Student Verification,{" "}
              <span className="text-blue-700">Trusted at Every Step</span>
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
              VidyaSatya connects AICTE oversight, accredited institutes, students, and public verifiers into one tamper-evident academic verification workflow powered by QR tokens and real-time student consent.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to={isAuthenticated ? dashboardPath : "/login"}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800"
              >
                {isAuthenticated ? "Go to My Dashboard" : "Sign in to Portal"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/verify/demo-valid-token"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
              >
                <QrCode className="h-4 w-4 text-blue-700" />
                Inspect Public Verify Page
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-blue-700" />
                12-digit APAAR ID validation
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-blue-700" />
                Mobile-first QR verification
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-blue-700" />
                Zero-login public check
              </span>
            </div>
          </div>

          {/* Quick Token Verifier Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-md">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <QrCode className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Public Credential Verifier
                  </h2>
                  <p className="text-xs text-slate-500">
                    Check a verification token directly without logging in
                  </p>
                </div>
              </div>

              <form onSubmit={handleVerifySubmit} className="mt-5 space-y-3">
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Verification Token
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="Enter token (e.g. demo-valid-token)"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pr-3.5 pl-10 font-mono text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
                >
                  Verify Credential
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-xs">
                <span className="font-medium text-slate-500">Quick demo tokens:</span>
                <Link
                  to="/verify/demo-valid-token"
                  className="rounded-md bg-blue-50 px-2.5 py-1 font-mono font-semibold text-blue-700 hover:bg-blue-100"
                >
                  demo-valid-token
                </Link>
                <Link
                  to="/verify/expired-token"
                  className="rounded-md bg-slate-100 px-2.5 py-1 font-mono font-semibold text-slate-700 hover:bg-slate-200"
                >
                  expired-token
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Connected 4-Role Workflow */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              End-to-End Platform Architecture
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Four coordinated roles ensuring every verified credential is authentic and student-approved.
            </p>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
          >
            Go to Role Login Page
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {workflowSteps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-blue-200"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-400">
                      STEP {item.step}
                    </span>
                  </div>
                  <p className="mt-4 text-xs font-bold uppercase tracking-wider text-blue-700">
                    {item.role}
                  </p>
                  <h3 className="mt-1 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Dedicated Portal Footer CTA */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-700 px-6 py-7 text-white sm:flex-row sm:px-8">
          <div className="flex items-center gap-3.5">
            <LayoutDashboard className="h-8 w-8 shrink-0 text-blue-200" />
            <div>
              <h3 className="text-lg font-bold">Ready to test all four dashboards?</h3>
              <p className="text-xs text-blue-100 sm:text-sm">
                Open the dedicated Login portal to sign in as Institute, Student, AICTE, or Admin.
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-blue-700 shadow-sm transition hover:bg-blue-50"
          >
            Open Login Page
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
