import { ShieldCheck, LogOut, Menu, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { homeByRole } from "../utils/apaar";

const roleBadgeStyles = {
  student: "bg-blue-50 text-blue-700 border-blue-200",
  institute: "bg-indigo-50 text-indigo-700 border-indigo-200",
  aicte: "bg-sky-50 text-sky-700 border-sky-200",
  admin: "bg-slate-100 text-slate-700 border-slate-300",
};

/**
 * Shared navigation header for authenticated dashboard pages.
 */
export default function Navbar({ onToggleSidebar, onResetDemo }) {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Toggle navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <Link
          to={user ? homeByRole[user.role] || "/login" : "/login"}
          className="flex items-center gap-2.5"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-slate-900">
              VidyaSatya
            </span>
            <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
              APAAR Academic Verification Registry
            </span>
          </div>
        </Link>
      </div>

      {user && (
        <div className="flex items-center gap-2.5 sm:gap-3">
          {onResetDemo && (
            <button
              type="button"
              onClick={onResetDemo}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:inline-flex"
              title="Reset demo state to initial seeded records"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </button>
          )}
          <div className="hidden text-right sm:block">
            <p className="text-sm font-semibold text-slate-800">{user.name}</p>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>
          <span
            className={`rounded-full border px-2.5 py-1 text-xs font-semibold uppercase tracking-wide ${
              roleBadgeStyles[user.role] || roleBadgeStyles.admin
            }`}
          >
            {user.role}
          </span>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      )}
    </header>
  );
}
