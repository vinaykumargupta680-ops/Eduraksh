import { useState } from "react";
import { ShieldCheck, LogOut, RotateCcw, Menu, X, Bell, Info } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";

/**
 * Dashboard V22 inspired Admin shell: soft sage-mint canvas (#ebf3ee) with a compact
 * floating dark forest-emerald (#13352b) icon rail, mobile pill bar/drawer, and prototype notice.
 */
export default function AdminShell({
  title,
  subtitle,
  items,
  activeId,
  onSelect,
  onResetComplete,
  noticeCount = 0,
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
    <div className="relative min-h-screen overflow-x-clip bg-gradient-to-br from-[#d9ebe1]/75 via-[#eef6f1]/55 to-[#d2e7dc]/75 text-slate-900">
      {/* Subtle Ambient Orbs for Translucent Frosted Glass Depth */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-24 -left-20 h-96 w-96 rounded-full bg-[#8cdbb6]/35 blur-3xl" />
        <div className="absolute top-1/3 -right-24 h-80 w-80 rounded-full bg-[#f5c07a]/25 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-96 w-96 rounded-full bg-[#5ec499]/25 blur-3xl" />
      </div>

      <div className="mx-auto flex max-w-[1440px] gap-3 p-2.5 sm:gap-4 sm:p-5">
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Compact Dark Forest-Emerald Floating Icon Rail (Desktop) */}
        <aside className="animate-bento-in sticky top-5 z-40 hidden h-[calc(100vh-2.5rem)] w-[72px] shrink-0 flex-col items-center justify-between rounded-[28px] border border-white/15 bg-[#13352b]/90 py-4 text-white shadow-xl backdrop-blur-xl lg:flex">
          <button
            type="button"
            onClick={() => onSelect("dashboard")}
            aria-label="VidyaSatya · AICTE Admin Prototype"
            className="group relative flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 text-emerald-300 transition-transform duration-200 hover:scale-105 hover:bg-white/15 active:scale-95"
          >
            <ShieldCheck className="h-5 w-5" />
            <span className="pointer-events-none absolute bottom-full left-12 z-50 mb-1 translate-y-1 whitespace-nowrap rounded-xl border border-[#9ce5c4]/35 bg-[#0c221b] px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-xl transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100">
              VidyaSatya · AICTE Admin
            </span>
          </button>

          <nav className="flex flex-1 flex-col items-center justify-center gap-1 overflow-visible py-1">
            {items.map((item) => {
              const Icon = item.icon;
              const active = activeId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-label={item.label}
                  className={`group relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all duration-200 hover:scale-110 active:scale-90 xl:h-9 xl:w-9 ${
                    active
                      ? "scale-105 bg-[#9ce5c4] text-[#102d24] shadow-[0_0_20px_rgba(156,229,196,0.5)]"
                      : "text-emerald-100/70 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-[17px] w-[17px] transition-transform duration-200 group-hover:scale-105" />
                  {item.badge > 0 && (
                    <span className="animate-badge-pulse absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-extrabold text-slate-950">
                      {item.badge}
                    </span>
                  )}
                  <span className="pointer-events-none absolute bottom-full left-12 z-50 mb-1 translate-y-1 whitespace-nowrap rounded-xl border border-[#9ce5c4]/35 bg-[#0c221b] px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-xl transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100">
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
              aria-label="Reset Demo Data"
              className="group relative flex h-8 w-8 items-center justify-center rounded-full text-emerald-100/70 transition hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="pointer-events-none absolute bottom-full left-12 z-50 mb-1 translate-y-1 whitespace-nowrap rounded-xl border border-[#9ce5c4]/35 bg-[#0c221b] px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-xl transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100">
                Reset Demo Data
              </span>
            </button>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign Out"
              className="group relative flex h-8 w-8 items-center justify-center rounded-full text-emerald-100/70 transition hover:bg-red-500/20 hover:text-red-200"
            >
              <LogOut className="h-4 w-4" />
              <span className="pointer-events-none absolute bottom-full left-12 z-50 mb-1 translate-y-1 whitespace-nowrap rounded-xl border border-red-300/35 bg-[#0c221b] px-3 py-1.5 text-xs font-semibold text-red-100 opacity-0 shadow-xl transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100">
                Sign Out
              </span>
            </button>
          </div>
        </aside>

        {/* Mobile Slide-Over Navigation Drawer */}
        <aside
          className={`fixed inset-y-3 left-3 z-50 flex w-64 flex-col justify-between rounded-[26px] bg-[#13352b] p-4 text-white shadow-2xl transition-transform duration-200 lg:hidden ${
            mobileOpen ? "translate-x-0" : "-translate-x-[120%]"
          }`}
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-300" />
                <span className="text-sm font-bold">VidyaSatya Admin</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1 text-emerald-100/70 hover:bg-white/10"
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
                        ? "bg-[#9ce5c4] text-[#102d24]"
                        : "text-emerald-100/80 hover:bg-white/10 hover:text-white"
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
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-emerald-100/80 hover:bg-white/10"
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

        {/* Main Workspace Container */}
        <div className="min-w-0 flex-1">
          {/* Top Compact Glass Bar */}
          <header className="v22-card mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 sm:mb-4 sm:px-6 sm:py-3.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#b8dac7] bg-white/80 text-[#0d261f] shadow-2xs hover:bg-white lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-extrabold tracking-tight text-[#0d261f] sm:text-xl">
                    {title}
                  </h1>
                  <span className="rounded-full border border-[#195e4a]/20 bg-[#e1f2e9] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#13352b]">
                    Demo / Simulated
                  </span>
                </div>
                {subtitle && (
                  <p className="hidden text-xs font-medium text-slate-600 sm:block">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onSelect("notifications")}
                aria-label="Announcements & Circulars"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#b8dac7] bg-white/80 text-[#0d261f] transition hover:border-emerald-400 hover:bg-white"
              >
                <Bell className="h-4 w-4" />
                {noticeCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-bold text-slate-950">
                    {noticeCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onSelect("settings")}
                className="flex items-center gap-2 rounded-full border border-[#b8dac7] bg-white/80 py-1 pr-3 pl-1 transition hover:border-emerald-400 hover:bg-white"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#13352b] text-[11px] font-bold text-[#9ce5c4]">
                  {initials}
                </div>
                <span className="hidden text-xs font-extrabold text-[#0d261f] sm:inline">
                  {user?.name}
                </span>
              </button>
            </div>
          </header>

          {/* Mobile Quick One-Tap Pill Navigation Bar */}
          <nav
            aria-label="Admin dashboard sections"
            className="no-scrollbar mb-3.5 flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-[#13352b]/90 p-1.5 shadow-sm backdrop-blur-lg lg:hidden"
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
                      ? "bg-[#9ce5c4] text-[#102d24] shadow-xs"
                      : "text-emerald-100/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0 text-[10px] font-bold ${
                        active
                          ? "bg-[#13352b] text-[#9ce5c4]"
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

          {/* Prototype Authority & Fictional Data Disclaimer */}
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-[#add7bf] bg-[#e3f3ea]/90 px-4 py-2.5 text-xs font-medium text-[#0d261f] shadow-2xs backdrop-blur-xs">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#195e4a]" />
            <span>
              <strong>Demo / Simulated Prototype:</strong> Proposed hackathon AICTE admin dashboard — not an official AICTE or APAAR system. Uses fictional institutions and masked student IDs only.
            </span>
          </div>

          <main>{children}</main>
        </div>
      </div>
    </div>
  );
}
