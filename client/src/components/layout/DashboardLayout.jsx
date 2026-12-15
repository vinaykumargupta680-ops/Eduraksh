import { useState } from "react";
import { X, Building2, UserCheck, ShieldAlert, LayoutDashboard, QrCode } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import Navbar from "../Navbar";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { homeByRole } from "../../utils/apaar";

const navItemsByRole = {
  student: [
    { label: "Student Portal", to: "/student/dashboard", icon: UserCheck },
    { label: "Sample Verify View", to: "/verify/demo-valid-token", icon: QrCode },
  ],
  institute: [
    { label: "Institute Dashboard", to: "/institute/dashboard", icon: Building2 },
    { label: "Public Verify Demo", to: "/verify/demo-valid-token", icon: QrCode },
  ],
  aicte: [
    { label: "AICTE Oversight", to: "/aicte/dashboard", icon: ShieldAlert },
    { label: "Public Verify Demo", to: "/verify/demo-valid-token", icon: QrCode },
  ],
  admin: [
    { label: "Platform Admin", to: "/admin/dashboard", icon: LayoutDashboard },
    { label: "Public Verify Demo", to: "/verify/demo-valid-token", icon: QrCode },
  ],
};

/**
 * Shared application shell (Sidebar + Topbar) for all authenticated role dashboards.
 */
export default function DashboardLayout({
  title,
  subtitle,
  actions,
  onResetComplete,
  sidebarItems,
  activeSidebarId,
  onSidebarSelect,
  sidebarNote,
  compactSidebar = false,
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();

  const navItems = sidebarItems || (user ? navItemsByRole[user.role] || [] : []);

  const handleResetDemo = async () => {
    try {
      await apaarApi.resetDemo();
      toast.success("Demo data reset to initial state");
      if (onResetComplete) {
        onResetComplete();
      } else {
        window.location.reload();
      }
    } catch (err) {
      toast.error(err.message || "Could not reset demo data");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onResetDemo={
          user?.role === "admin" || user?.role === "aicte"
            ? handleResetDemo
            : undefined
        }
      />

      <div className="mx-auto flex max-w-[1440px]">
        {/* Mobile sidebar backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 transform border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:z-auto lg:min-h-[calc(100vh-4rem)] lg:translate-x-0 ${
            compactSidebar ? "w-52 pt-3" : "w-64 pt-4"
          } ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="flex items-center justify-between px-4 pb-3 lg:hidden">
            <span className="text-sm font-bold text-slate-900">Navigation</span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className={compactSidebar ? "px-2" : "px-3"}>
            <p
              className={`font-semibold uppercase tracking-wider text-slate-400 ${
                compactSidebar ? "px-2.5 pb-1.5 text-[10px]" : "px-3 pb-2 text-[11px]"
              }`}
            >
              Workspace
            </p>
            <nav className={compactSidebar ? "space-y-0.5" : "space-y-1"}>
              {navItems.map((item) => {
                const Icon = item.icon;
                if (item.id && onSidebarSelect) {
                  const active = activeSidebarId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSidebarSelect(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg text-left font-medium transition ${
                        compactSidebar ? "px-2.5 py-1.5 text-xs" : "px-3 py-2.5 text-sm"
                      } ${
                        active
                          ? "bg-blue-50 text-blue-700"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <span
                        className={`flex min-w-0 items-center ${
                          compactSidebar ? "gap-2" : "gap-3"
                        }`}
                      >
                        <Icon
                          className={`shrink-0 ${compactSidebar ? "h-3.5 w-3.5" : "h-4 w-4"}`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge > 0 && (
                        <span
                          className={`rounded-full font-bold ${
                            compactSidebar ? "px-1.5 py-0 text-[10px]" : "px-2 py-0.5 text-[11px]"
                          } ${
                            active
                              ? "bg-blue-700 text-white"
                              : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                }

                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center rounded-lg font-medium transition ${
                      compactSidebar
                        ? "gap-2 px-2.5 py-1.5 text-xs"
                        : "gap-3 px-3 py-2.5 text-sm"
                    } ${
                      active
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon
                      className={`shrink-0 ${compactSidebar ? "h-3.5 w-3.5" : "h-4 w-4"}`}
                    />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div
              className={`rounded-xl border border-blue-100 bg-blue-50/70 ${
                compactSidebar ? "mt-4 p-2.5" : "mt-6 p-3.5"
              }`}
            >
              <p
                className={`font-semibold text-blue-900 ${
                  compactSidebar ? "text-[11px]" : "text-xs"
                }`}
              >
                {sidebarNote?.title || "APAAR Hackathon Flow"}
              </p>
              <p
                className={`mt-1 leading-relaxed text-blue-800/80 ${
                  compactSidebar ? "text-[10px]" : "text-[11px]"
                }`}
              >
                {sidebarNote?.body ||
                  "AICTE approves Institute → Institute adds Student & Records → Student grants Consent → Public Verifier scans QR."}
              </p>
              <Link
                to={user ? homeByRole[user.role] : "/login"}
                className={`inline-block font-semibold text-blue-700 hover:underline ${
                  compactSidebar ? "mt-1.5 text-[10px]" : "mt-2 text-[11px]"
                }`}
              >
                Role: {user?.role?.toUpperCase()}
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {(title || actions) && (
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                {title && (
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
                )}
              </div>
              {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
