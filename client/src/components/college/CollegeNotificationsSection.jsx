import { useState } from "react";
import { Bell, Send, Clock, CheckCheck, Building2 } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime } from "../../utils/apaar";

/**
 * College Notifications: compose circulars sent to all enrolled campus students
 * and view platform-wide or institution-targeted announcements.
 */
export default function CollegeNotificationsSection({
  institute,
  announcements = [],
  studentsCount = 0,
  onUpdated,
}) {
  const { user } = useAuth();
  const [form, setForm] = useState({ title: "", message: "" });
  const [sending, setSending] = useState(false);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) {
      toast.error("Enter both a circular subject and message");
      return;
    }
    setSending(true);
    try {
      await apaarApi.sendCollegeNotice(institute?.id, form, user);
      toast.success(`Circular delivered to ${studentsCount} campus student(s)`);
      setForm({ title: "", message: "" });
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Failed to send circular");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="animate-bento-in v22-card rounded-3xl p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
            <Bell className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0d261f]">
              Campus Circulars &amp; Platform Alerts
            </h2>
            <p className="text-xs font-medium text-slate-600">
              Receive central Admin guidelines and send instant alerts to your enrolled students.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <form
          onSubmit={handleSend}
          className="animate-bento-in stagger-1 v22-card space-y-3.5 rounded-3xl p-5 lg:col-span-5"
        >
          <h3 className="text-base font-extrabold text-[#0d261f]">
            Notify Enrolled Students ({studentsCount})
          </h3>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Circular Title
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g., Semester 4 Document Verification Window"
              className="w-full rounded-2xl border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2.5 text-xs outline-none focus:border-[#195e4a] focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Message to Students
            </label>
            <textarea
              rows={4}
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              placeholder="Remind students to upload clear PDF/JPG marksheets and check APAAR ID digits..."
              className="w-full rounded-2xl border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2.5 text-xs outline-none focus:border-[#195e4a] focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#13352b] px-4 py-2.5 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:bg-[#1a473a] disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? "Sending Circular..." : "Broadcast to Campus Students"}
          </button>
        </form>

        <div className="animate-bento-in stagger-2 v22-card space-y-3 rounded-3xl p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-[#0d261f]">
              Announcements &amp; Circular History
            </h3>
            <span className="rounded-full bg-[#13352b] px-3 py-0.5 text-xs font-bold text-[#9ce5c4]">
              {announcements.length} Notices
            </span>
          </div>

          {announcements.length === 0 ? (
            <p className="rounded-2xl bg-[#f8fbf9] p-6 text-center text-xs text-slate-500">
              No notices available right now.
            </p>
          ) : (
            <div className="space-y-3">
              {announcements.map((ann) => (
                <div key={ann.id} className="v22-subcard rounded-2xl p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-[#e1f2e9] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#13352b]">
                      {ann.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" />
                      {formatDateTime(ann.sentAt)}
                    </span>
                  </div>
                  <h4 className="mt-2 text-sm font-extrabold text-[#0d261f]">
                    {ann.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {ann.message}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-950/5 pt-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Building2 className="h-3.5 w-3.5 text-[#195e4a]" />
                      {ann.targetLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <CheckCheck className="h-3.5 w-3.5" />
                      Delivered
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
