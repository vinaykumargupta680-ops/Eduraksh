import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { formatDateTime } from "../../utils/apaar";

const categoryStyles = {
  APAAR: "bg-[#E8F0FC] text-[#0F254A] border-[#C7D8F4]",
  Academics: "bg-indigo-50 text-indigo-800 border-indigo-200",
  Document: "bg-amber-50 text-amber-800 border-amber-200",
  College: "bg-slate-100 text-slate-700 border-slate-200",
};

/**
 * Notifications module styled in Dashboard V22 mint & forest-emerald theme.
 */
export default function StudentNotificationsSection({ student, onUpdated }) {
  const [filter, setFilter] = useState("all"); // "all" | "unread"
  const [busy, setBusy] = useState(false);

  const notifications = student.notifications || [];
  const unreadCount = notifications.filter((n) => !n.read).length;
  const visible =
    filter === "unread" ? notifications.filter((n) => !n.read) : notifications;

  const handleMarkRead = async (id) => {
    try {
      await apaarApi.markNotificationRead(student.id, id);
      onUpdated?.();
    } catch {
      toast.error("Could not update notification");
    }
  };

  const handleMarkAllRead = async () => {
    setBusy(true);
    try {
      await apaarApi.markAllNotificationsRead(student.id);
      toast.success("All notifications marked as read");
      onUpdated?.();
    } catch {
      toast.error("Could not mark notifications read");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="animate-bento-in v22-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F254A] text-[#93C5FD]">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#0B1D3A]">
              Notifications ({unreadCount} unread)
            </h2>
            <p className="text-xs text-slate-500">
              APAAR status alerts, document review feedback, and announcements
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full bg-[#EEF3FB] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-full px-3.5 py-1 transition ${
                filter === "all" ? "bg-[#0F254A] text-white" : "text-slate-600"
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={`rounded-full px-3.5 py-1 transition ${
                filter === "unread" ? "bg-[#0F254A] text-white" : "text-slate-600"
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-950/10 bg-[#F3F6FB] px-3.5 py-1.5 text-xs font-semibold text-[#0F254A] transition hover:bg-[#e4f1e9] disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-blue-950/15 bg-white/60 p-10 text-center text-sm text-slate-500 backdrop-blur-md">
          {filter === "unread" ? "You have no unread notifications." : "No notifications yet."}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item, idx) => {
            const staggers = ["stagger-1", "stagger-2", "stagger-3"];
            return (
              <div
                key={item.id}
                className={`animate-bento-in ${staggers[idx % staggers.length]} v22-card flex flex-col justify-between gap-3 rounded-3xl p-5 hover:-translate-y-1 sm:flex-row sm:items-center ${
                  !item.read
                    ? "bg-gradient-to-r from-[#e2f3ea]/85 to-white/75"
                    : ""
                }`}
              >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  {!item.read && (
                    <span className="h-2.5 w-2.5 rounded-full bg-[#f4b975]" />
                  )}
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      categoryStyles[item.category] || categoryStyles.APAAR
                    }`}
                  >
                    {item.category}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                </div>
                <p className="text-xs text-slate-600">{item.message}</p>
                <p className="text-[11px] text-slate-400">
                  {formatDateTime(item.timestamp)}
                </p>
              </div>

              {!item.read && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(item.id)}
                  className="shrink-0 self-start rounded-full bg-[#0F254A] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1E40AF] sm:self-center"
                >
                  Mark Read
                </button>
              )}
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
