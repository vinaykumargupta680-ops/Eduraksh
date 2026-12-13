import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { formatDateTime } from "../../utils/apaar";

const categoryStyles = {
  APAAR: "bg-[#e7f4ed] text-[#13352b] border-[#c7e2d3]",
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
      <div className="animate-bento-in flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#13352b] text-[#9ce5c4]">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#112e25]">
              Notifications ({unreadCount} unread)
            </h2>
            <p className="text-xs text-slate-500">
              APAAR status alerts, document review feedback, and announcements
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full bg-[#eef5f1] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-full px-3.5 py-1 transition ${
                filter === "all" ? "bg-[#13352b] text-white" : "text-slate-600"
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={`rounded-full px-3.5 py-1 transition ${
                filter === "unread" ? "bg-[#13352b] text-white" : "text-slate-600"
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
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-950/10 bg-[#f3f8f5] px-3.5 py-1.5 text-xs font-semibold text-[#13352b] transition hover:bg-[#e4f1e9] disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-emerald-950/15 bg-white/60 p-10 text-center text-sm text-slate-500 backdrop-blur-md">
          {filter === "unread" ? "You have no unread notifications." : "No notifications yet."}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item, idx) => {
            const staggers = ["stagger-1", "stagger-2", "stagger-3"];
            return (
              <div
                key={item.id}
                className={`animate-bento-in ${staggers[idx % staggers.length]} flex flex-col justify-between gap-3 rounded-3xl border p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:shadow-md sm:flex-row sm:items-center ${
                  item.read
                    ? "border-white/65 bg-white/65"
                    : "border-[#bce0cc]/85 bg-gradient-to-r from-[#e7f4ed]/80 to-white/70"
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
                  className="shrink-0 self-start rounded-full bg-[#13352b] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1a473a] sm:self-center"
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
