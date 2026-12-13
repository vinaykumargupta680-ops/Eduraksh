import { useState } from "react";
import { ShieldCheck, LogOut, RotateCcw, Menu, X, Info } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";

/**
 * Compact executive navy/blue shell for the 11-module Admin Dashboard.
 * Includes desktop icon rail, mobile one-tap pill bar, slide-over drawer, and prototype disclaimer.
 */
export default function AdminShell({
  title,
  subtitle,
  items,
  activeId,
  onSelect,
  onResetComplete,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();

  const handleResetDemo = () => {
    apaarApi.resetDemo();
    toast.success("Demo data reset to initial state");
    onResetComplete?.();
  };

  const initials = (user?.name || "AD")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#eef2f8] text-slate-900">
      <div className="mx-auto flex max-w-[1440px] gap-3 p-2.5 sm:gap-4 sm:p-5">
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Desktop Compact Deep-Navy Icon Rail */}
        <aside className="animate-bento-in sticky top-5 hidden h-[calc(100vh-2.5rem)] w-[72px] shrink-0 flex-col items-center justify-between rounded-[28px] bg-[#0f2454] py-4 text-white shadow-xl lg:flex">
          <button
            type="button"
            onClick={() => onSelect("dashboard")}
            title="VidyaSatya Admin Prototype"
            className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 text-sky-300 transition hover:scale-105 hover:bg-white/15"
          >
            <ShieldCheck className="h-5 w-5" />
          </button>

          <nav className="no-scrollbar flex flex-1 flex-col items-center justify-center gap-1 overflow-y-auto py-2">
            {items.map((item) => {
              const Icon = item.icon;
              const active = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  className={`group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-200 hover:scale-110 active:scale-90 ${
                    active
                      ? "bg-[#93c5fd] text-[#0b1b3f] shadow-[0_0_18px_rgba(147,197,253,0.5)]"
                      : "text-blue-100/70 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-[17px] w-[17px]" />
                  {item.badge > 0 && (
                    <span className="animate-badge-pulse absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-extrabold text-slate-950">
                      {item.badge}
                    </span>
                  )}
                  <span className="pointer-events-none absolute left-14 z-50 translate-x-1 whitespace-nowrap rounded-lg bg-[#091736] px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-lg transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset Demo Data"
              aria-label="Reset Demo Data"
              className="flex h-8 w-8 items-center justify-center rounded-full text-blue-100/70 transition hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              aria-label="Sign Out"
              className="flex h-8 w-8 items-center justify-center rounded-full text-blue-100/70 transition hover:bg-red-500/20 hover:text-red-200"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </aside>

        {/* Mobile Slide-Over Drawer */}
        <aside
          className={`fixed inset-y-3 left-3 z-50 flex w-64 flex-col justify-between rounded-[26px] bg-[#0f2454] p-4 text-white shadow-2xl transition-transform duration-200 lg:hidden ${
            mobileOpen ? "translate-x-0" : "-translate-x-[120%]"
          }`}
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-sky-300" />
                <span className="text-sm font-bold">Admin Console</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1 text-blue-100/70 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="mt-3 space-y-1">
              {items.map((item) => {
                const Icon = item.icon;
                const active = activeId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item.id);
                      setMobileOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-[#93c5fd] text-[#0b1b3f]"
                        : "text-blue-100/80 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.badge > 0 && (
                      <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-1 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={handleResetDemo}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-blue-100/80 hover:bg-white/10"
            >
              <RotateCcw className="h-4 w-4" />
              Reset Demo
            </button>
            <button
              type="button"
              onClick={logout}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-red-200 hover:bg-red-500/20"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="min-w-0 flex-1">
          {/* Top Compact Header */}
          <header className="mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-blue-950/5 bg-white/85 px-3.5 py-2.5 shadow-xs backdrop-blur-md sm:px-6 sm:py-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-bold tracking-tight text-[#0f2454] sm:text-xl">
                    {title}
                  </h1>
                  <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
                    Demo / Simulated
                  </span>
                </div>
                {subtitle && (
                  <p className="hidden text-xs text-slate-500 sm:block">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onSelect("settings")}
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pr-3 pl-1 transition hover:border-blue-300"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0f2454] text-[11px] font-bold text-[#93c5fd]">
                  {initials}
                </div>
                <span className="hidden text-xs font-bold text-slate-800 sm:inline">
                  {user?.name}
                </span>
              </button>
            </div>
          </header>

          {/* Mobile Quick Pill Navigation */}
          <nav
            aria-label="Admin dashboard sections"
            className="no-scrollbar mb-3 flex items-center gap-1.5 overflow-x-auto rounded-2xl bg-[#0f2454] p-1.5 shadow-sm lg:hidden"
          >
            {items.map((item) => {
              const Icon = item.icon;
              const active = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#93c5fd] text-[#0b1b3f]"
                      : "text-blue-100/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0 text-[10px] font-bold ${
                        active
                          ? "bg-[#0f2454] text-[#93c5fd]"
                          : "bg-amber-400 text-slate-950"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Official Integration & Authority Disclaimer */}
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-blue-200/80 bg-blue-50/80 px-4 py-2.5 text-[11px] text-blue-950">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
            <span>
              <strong>Demo / Simulated Prototype:</strong> Proposed hackathon admin dashboard — not an official AICTE or APAAR system. Uses fictional institution and masked student records only.
            </span>
          </div>

          <main>{children}</main>
        </div>
      </div>
    </div>
  );
}
