import { useState } from "react";
import { ClipboardCheck, Plus, QrCode, X } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime, maskApaarId } from "../../utils/apaar";

const reqBadge = {
  Approved: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  Pending: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  Rejected: "bg-red-50 text-red-700 ring-1 ring-red-200",
};

/**
 * College Verification Requests: track external & campus consent requests for campus students,
 * send new consent-based verification requests, and generate QR verification tokens.
 */
export default function CollegeRequestsSection({
  instituteId,
  students = [],
  verificationRequests = [],
  onUpdated,
}) {
  const { user } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    studentId: students[0]?.id || "",
    requesterName: "",
    organizationType: "Placement / Academic Audit",
    purpose: "",
  });

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apaarApi.createCollegeVerificationRequest(
        instituteId,
        { ...form, studentId: form.studentId || students[0]?.id },
        user
      );
      toast.success("Consent verification request sent to student");
      setModalOpen(false);
      setForm({
        studentId: students[0]?.id || "",
        requesterName: "",
        organizationType: "Placement / Academic Audit",
        purpose: "",
      });
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not create verification request");
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateQr = async (studentId) => {
    try {
      const res = await apaarApi.generateVerificationQr(studentId, user);
      toast.success(`Active QR token: ${res.token}`);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "QR generation failed");
    }
  };

  const columns = [
    {
      header: "Student",
      key: "studentName",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.studentName}</p>
          <p className="font-mono text-[11px] text-[#195e4a]">
            {maskApaarId(row.apaarId)} · {row.course}
          </p>
        </div>
      ),
    },
    {
      header: "Requester & Purpose",
      key: "requesterName",
      render: (row) => (
        <div className="max-w-xs text-xs">
          <p className="font-semibold text-slate-800">{row.requesterName}</p>
          <p className="text-slate-500">{row.purpose}</p>
        </div>
      ),
    },
    {
      header: "Requested At",
      key: "requestedAt",
      render: (row) => (
        <span className="text-xs text-slate-500">
          {formatDateTime(row.requestedAt)}
        </span>
      ),
    },
    {
      header: "Consent Status",
      key: "status",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            reqBadge[row.status] || reqBadge.Pending
          }`}
        >
          {row.status}
        </span>
      ),
    },
    {
      header: "QR Pass",
      key: "qr",
      render: (row) => (
        <button
          type="button"
          onClick={() => handleGenerateQr(row.studentId)}
          className="inline-flex items-center gap-1 rounded-full bg-[#e1f2e9] px-3 py-1.5 text-xs font-bold text-[#13352b] hover:bg-[#cde6d8]"
        >
          <QrCode className="h-3.5 w-3.5" />
          Issue QR
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="animate-bento-in v22-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
            <ClipboardCheck className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0d261f]">
              Student Verification &amp; Consent Requests
            </h2>
            <p className="text-xs font-medium text-slate-600">
              Initiate consent requests or monitor recruiter/agency credential requests.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setForm((f) => ({ ...f, studentId: students[0]?.id || f.studentId }));
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#13352b] px-4.5 py-2 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1a473a]"
        >
          <Plus className="h-3.5 w-3.5" />
          Send Verification Request
        </button>
      </div>

      <div className="animate-bento-in stagger-1">
        <DataTable
          variant="emerald"
          columns={columns}
          data={verificationRequests}
          emptyTitle="No verification requests yet"
          emptyMessage="Create a campus verification request or wait for external verifier inquiries."
        />
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreateRequest}
            className="animate-tab-enter w-full max-w-md space-y-3.5 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#0d261f]">
                Request Student Consent
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-[#eef5f1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Student
              </label>
              <select
                value={form.studentId || students[0]?.id || ""}
                onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}
                className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs font-semibold text-[#112e25]"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.course})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Requester Label
              </label>
              <input
                type="text"
                required
                value={form.requesterName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, requesterName: e.target.value }))
                }
                placeholder="Campus Placement & Training Cell"
                className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs outline-none focus:border-[#195e4a]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Verification Purpose
              </label>
              <textarea
                rows={3}
                required
                value={form.purpose}
                onChange={(e) => setForm((f) => ({ ...f, purpose: e.target.value }))}
                placeholder="Confirm final semester credits and masked APAAR ID for campus placement..."
                className="w-full rounded-2xl border border-emerald-950/15 bg-[#f7fbf9] px-3.5 py-2 text-xs outline-none focus:border-[#195e4a]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#13352b] px-5 py-2 text-xs font-bold text-[#9ce5c4] hover:bg-[#1a473a] disabled:opacity-60"
              >
                {saving ? "Sending..." : "Send Request"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
