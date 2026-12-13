import { useState } from "react";
import { Megaphone, Send, Building2, CheckCheck, Clock } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime } from "../../utils/apaar";

const CATEGORIES = [
  "Guideline",
  "Pending Verification Reminder",
  "Submission Deadline",
  "System Notice",
];

function categoryBadge(cat) {
  if (cat === "Submission Deadline") return "bg-rose-50 text-rose-700 border-rose-200";
  if (cat === "Pending Verification Reminder") {
    return "bg-amber-50 text-amber-800 border-amber-200";
  }
  if (cat === "System Notice") return "bg-slate-100 text-slate-700 border-slate-200";
  return "bg-blue-50 text-blue-800 border-blue-200";
}

/**
 * Notifications & Announcements: broadcast compliance guidelines, verification reminders,
 * or submission deadlines globally or to a specific participating institution.
 */
export default function AdminNotificationsSection({
  institutes = [],
  announcements = [],
  onUpdated,
}) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    title: "",
    category: "Guideline",
    targetInstituteId: "all",
    message: "",
  });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) {
      toast.error("Please enter both a subject title and announcement message.");
      return;
    }

    setSending(true);
    try {
      await apaarApi.sendAdminAnnouncement(form, user);
      toast.success("Announcement dispatched and recorded in audit trail");
      setForm({
        title: "",
        category: "Guideline",
        targetInstituteId: "all",
        message: "",
      });
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to send announcement");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="animate-bento-in rounded-3xl border border-blue-950/5 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-[#0f2454]" />
          <h2 className="text-base font-extrabold text-[#0f2454] sm:text-lg">
            Institutional Notifications & Announcements
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Broadcast official circular guidelines, pending APAAR reminders, or submission deadlines to colleges.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Compose Announcement */}
        <form
          onSubmit={handleSubmit}
          className="animate-bento-in stagger-1 space-y-3.5 rounded-3xl border border-blue-950/5 bg-white p-5 shadow-xs lg:col-span-5"
        >
          <h3 className="text-sm font-bold text-[#0f2454]">
            Compose New Notice
          </h3>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Notice Title
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g., Semester-End APAAR Verification Deadline"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value }))
                }
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Target Institution(s)
              </label>
              <select
                value={form.targetInstituteId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, targetInstituteId: e.target.value }))
                }
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
              >
                <option value="all">All Participating Institutions</option>
                {institutes.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Circular Message
            </label>
            <textarea
              rows={4}
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              placeholder="Write clear instructions, timelines, and nodal officer follow-up steps..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={sending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0f2454] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-blue-900 disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? "Dispatching Notice..." : "Publish Announcement"}
          </button>
        </form>

        {/* Sent Announcements Feed */}
        <div className="animate-bento-in stagger-2 space-y-3 rounded-3xl border border-blue-950/5 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0f2454]">
              Sent Notices & Delivery Tracker
            </h3>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-800">
              {announcements.length} Sent
            </span>
          </div>

          {announcements.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 p-6 text-center text-xs text-slate-500">
              No announcements dispatched yet.
            </p>
          ) : (
            <div className="space-y-3">
              {announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 transition hover:bg-slate-50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${categoryBadge(
                        ann.category
                      )}`}
                    >
                      {ann.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      {formatDateTime(ann.sentAt)}
                    </span>
                  </div>
                  <h4 className="mt-2 text-sm font-bold text-slate-900">
                    {ann.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {ann.message}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <Building2 className="h-3.5 w-3.5 text-blue-700" />
                      {ann.targetLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <CheckCheck className="h-3.5 w-3.5" />
                      Acknowledged: {ann.readCount}/{ann.totalRecipients}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
