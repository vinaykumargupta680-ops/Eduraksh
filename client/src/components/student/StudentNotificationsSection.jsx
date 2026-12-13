import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { formatDateTime } from "../../utils/apaar";

const categoryStyles = {
  APAAR: "bg-blue-50 text-blue-700 border-blue-200",
  Document: "bg-amber-50 text-amber-700 border-amber-200",
  College: "bg-indigo-50 text-indigo-700 border-indigo-200",
};

/**
 * Notifications module displaying APAAR, document, and college alerts with unread counter.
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2.5">
          <Bell className="h-5 w-5 text-blue-700" />
          <h2 className="text-base font-bold text-slate-900">
            Notifications ({unreadCount} unread)
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-md px-3 py-1 ${
                filter === "all" ? "bg-blue-700 text-white" : "text-slate-600"
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={`rounded-md px-3 py-1 ${
                filter === "unread" ? "bg-blue-700 text-white" : "text-slate-600"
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
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5 text-blue-700" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {filter === "unread" ? "You have no unread notifications." : "No notifications yet."}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <div
              key={item.id}
              className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition sm:flex-row sm:items-center ${
                item.read
                  ? "border-slate-200 bg-white"
                  : "border-blue-200 bg-blue-50/40"
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {!item.read && (
                    <span className="h-2 w-2 rounded-full bg-blue-600" />
                  )}
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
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
                  className="shrink-0 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 sm:self-center"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
