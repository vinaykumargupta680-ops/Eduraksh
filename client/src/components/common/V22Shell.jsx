import { useRef, useState } from "react";
import { LogOut, RotateCcw, Menu, X, Bell } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { useDynamic3D } from "../../utils/useDynamic3D";

/**
 * Unified Dashboard V22 workspace shell shared by Student, College, and Admin portals:
 * Soft mint-gray canvas (#EDF2FA), compact forest-emerald floating rail (#0F254A)
 * with glowing #93C5FD active indicator, above-positioned hover tooltips, and minimal top utility bar.
 */
export default function V22Shell({
  brandLabel,
  brandIcon: BrandIcon,
  title,
  subtitle,
  items,
  activeId,
  onSelect,
  onResetComplete,
  avatarUrl,
  avatarLabel,
  profileTabId = "settings",
  noticeTabId = "notifications",
  noticeCount = 0,
  badgeLabel,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const shellRef = useRef(null);
  const { user, logout } = useAuth();
  const canResetDemo = user?.role === "admin" || user?.role === "aicte";

  useDynamic3D(shellRef);

  const handleResetDemo = async () => {
    try {
      await apaarApi.resetDemo();
      toast.success("Demo data reset to initial state");
      onResetComplete?.();
    } catch (err) {
      toast.error(err.message || "Could not reset demo data");
    }
  };

  const initials = (avatarLabel || user?.name || "ER")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div
      ref={shellRef}
      className="relative min-h-screen overflow-x-clip bg-[#EDF2FA] text-slate-900"
    >
      {/* Ambient 3D Spatial Depth Scene (architectural blueprint grid + scroll parallax orbs + wireframe gyro rings) */}
      <div
        aria-hidden="true"
        className="scene-3d pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="v22-grid-backdrop absolute inset-0" />
        <div
          style={{ transform: "translate3d(0, var(--orb-drift-y, 0px), 0)" }}
          className="absolute -top-24 -right-20 h-96 w-96 rounded-full bg-[#93C5FD]/30 blur-3xl transition-transform duration-150"
        />
        <div
          style={{
            transform: "translate3d(0, calc(var(--orb-drift-y, 0px) * -0.7), 0)",
          }}
          className="absolute bottom-[-8rem] left-[-6rem] h-[26rem] w-[26rem] rounded-full bg-[#1D4ED8]/14 blur-3xl transition-transform duration-150"
        />
        <div
          style={{
            transform:
              "perspective(1200px) rotateX(var(--scroll-tilt, 0deg))",
          }}
          className="animate-orbit-3d absolute top-14 -right-24 hidden h-80 w-80 rounded-full border border-[#1D4ED8]/15 lg:block"
        >
          <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-[#93C5FD]/80 shadow-[0_0_12px_rgba(147,197,253,0.85)]" />
        </div>
        <div className="animate-orbit-3d-reverse absolute bottom-10 -left-16 hidden h-64 w-64 rounded-full border border-dashed border-[#0F254A]/15 lg:block">
          <span className="absolute top-1/2 -right-1.5 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-[#1D4ED8]/60" />
        </div>
      </div>

      <div className="relative z-10 mx-auto flex max-w-[1440px] gap-3 p-2 sm:gap-4 sm:p-5">
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Desktop Compact Floating 3D Navigation Pill Rail */}
        <aside className="animate-bento-in preserve-3d sticky top-5 z-40 hidden h-[calc(100vh-2.5rem)] w-[72px] shrink-0 flex-col items-center justify-between rounded-[32px] bg-gradient-to-b from-[#0A1A36] via-[#0F254A] to-[#132F61] py-4 text-white shadow-[0_22px_45px_-12px_rgba(8,21,43,0.58)] ring-1 ring-[#93C5FD]/25 lg:flex">
          <button
            type="button"
            onClick={() => onSelect("dashboard")}
            aria-label={brandLabel}
            className="animate-float-3d group relative flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 text-[#93C5FD] transition hover:scale-110 hover:bg-white/20 active:scale-95"
          >
            <BrandIcon className="h-5 w-5" />
            <span className="pointer-events-none absolute bottom-full left-12 z-50 mb-1 translate-y-1 whitespace-nowrap rounded-xl border border-[#93C5FD]/35 bg-[#071328] px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-xl transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100">
              {brandLabel}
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
                      ? "scale-105 bg-[#93C5FD] text-[#0B1D3A] shadow-[0_0_22px_rgba(147,197,253,0.55)]"
                      : "text-blue-100/70 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-[17px] w-[17px] transition-transform duration-200 group-hover:scale-105" />
                  {item.badge > 0 && (
                    <span className="animate-badge-pulse absolute -top-0.5 -right-0.5 flex h-4 min-w-[15px] items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-extrabold text-slate-950">
                      {item.badge}
                    </span>
                  )}
                  <span className="pointer-events-none absolute bottom-full left-12 z-50 mb-1 translate-y-1 whitespace-nowrap rounded-xl border border-[#93C5FD]/35 bg-[#071328] px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-xl transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col items-center gap-1.5">
            {canResetDemo && (
              <button
                type="button"
                onClick={handleResetDemo}
                aria-label="Reset Demo Data"
                className="group relative flex h-8 w-8 items-center justify-center rounded-full text-blue-100/70 transition hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="pointer-events-none absolute bottom-full left-12 z-50 mb-1 translate-y-1 whitespace-nowrap rounded-xl border border-[#93C5FD]/35 bg-[#071328] px-3 py-1.5 text-xs font-semibold text-white opacity-0 shadow-xl transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100">
                  Reset Demo Data
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              aria-label="Sign Out"
              className="group relative flex h-8 w-8 items-center justify-center rounded-full text-blue-100/70 transition hover:bg-red-500/20 hover:text-red-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="pointer-events-none absolute bottom-full left-12 z-50 mb-1 translate-y-1 whitespace-nowrap rounded-xl border border-red-300/35 bg-[#071328] px-3 py-1.5 text-xs font-semibold text-red-100 opacity-0 shadow-xl transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100">
                Sign Out
              </span>
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        <aside
          className={`fixed inset-y-3 left-3 z-50 flex w-64 max-w-[calc(100vw-24px)] flex-col justify-between rounded-[28px] bg-[#0F254A] p-4 text-white shadow-2xl transition-transform duration-200 lg:hidden ${
            mobileOpen ? "translate-x-0" : "-translate-x-[120%]"
          }`}
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <BrandIcon className="h-5 w-5 text-[#93C5FD]" />
                <span className="text-xs font-bold">{brandLabel}</span>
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
                        ? "bg-[#93C5FD] text-[#0B1D3A]"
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
            {canResetDemo && (
              <button
                type="button"
                onClick={handleResetDemo}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-blue-100/80 hover:bg-white/10"
              >
                <RotateCcw className="h-4 w-4" />
                Reset Demo
              </button>
            )}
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
          {/* Clean Top Strip (only on non-overview tabs OR subtle bar matching V22 minimal feel) */}
          <header className="mb-3 flex flex-wrap items-center justify-between gap-2 px-0.5 py-1 sm:mb-4 sm:gap-2.5 sm:px-1">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#0F254A]/10 bg-white text-[#0B1D3A] shadow-2xs hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h1 className="truncate text-base leading-snug font-extrabold tracking-tight text-[#0B1D3A] sm:text-xl">
                    {title}
                  </h1>
                  {badgeLabel && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#1D4ED8] shadow-2xs ring-1 ring-[#0F254A]/10 backdrop-blur-sm sm:text-[10px]">
                      <span className="login-pulse-dot h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                      {badgeLabel}
                    </span>
                  )}
                </div>
                {subtitle && (
                  <p className="hidden text-xs font-medium text-slate-500 sm:block">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelect(noticeTabId)}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/85 text-[#0F254A] shadow-2xs ring-1 ring-[#0F254A]/10 backdrop-blur-sm transition hover:-translate-y-0.5 hover:ring-blue-300"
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
                onClick={() => onSelect(profileTabId)}
                className="flex items-center gap-2 rounded-full bg-white/85 py-1 pr-3 pl-1 shadow-2xs ring-1 ring-[#0F254A]/10 backdrop-blur-sm transition hover:-translate-y-0.5 hover:ring-blue-300"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={avatarLabel || user?.name}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0F254A] text-[11px] font-bold text-[#93C5FD]">
                    {initials}
                  </div>
                )}
                <span className="hidden text-xs font-bold text-[#0B1D3A] sm:inline">
                  {avatarLabel || user?.name}
                </span>
              </button>
            </div>
          </header>

          {/* Mobile Quick Pill Nav */}
          <nav
            aria-label="Dashboard sections"
            className="no-scrollbar sticky top-2 z-30 mb-3.5 flex items-center gap-1.5 overflow-x-auto rounded-2xl bg-[#0F254A]/95 p-1.5 shadow-md backdrop-blur-md lg:hidden"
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
                      ? "bg-[#93C5FD] text-[#0B1D3A] shadow-xs"
                      : "text-blue-100/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0 text-[10px] font-bold ${
                        active
                          ? "bg-[#0F254A] text-[#93C5FD]"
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

          <main className="scene-3d">{children}</main>
        </div>
      </div>
    </div>
  );
}
