import { useState } from "react";
import { ClipboardCheck, Plus, QrCode } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import EmeraldModal from "../common/EmeraldModal";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime, maskApaarId } from "../../utils/apaar";

const reqBadge = {
  Approved: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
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
          <p className="font-mono text-[11px] text-[#1D4ED8]">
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
          className="inline-flex items-center gap-1 rounded-full bg-[#E2ECFB] px-3 py-1.5 text-xs font-bold text-[#0F254A] hover:bg-[#cde6d8]"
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
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
            <ClipboardCheck className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0B1D3A]">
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
            if (students.length === 0) {
              toast.error("Enroll at least one student before sending verification requests.");
              return;
            }
            setForm((f) => ({ ...f, studentId: students[0]?.id || f.studentId }));
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0F254A] px-4.5 py-2 text-xs font-extrabold text-[#93C5FD] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1E40AF]"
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

      <EmeraldModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        disabled={saving}
        icon={ClipboardCheck}
        maxWidth="max-w-md"
        title="Request Student Consent"
        subtitle="Send a limited-field academic access request"
      >
        <form onSubmit={handleCreateRequest} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
              Student
            </label>
            <select
              value={form.studentId || students[0]?.id || ""}
              onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}
              className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs font-semibold text-[#0B1D3A]"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.course})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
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
              className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-[#0F254A]">
              Verification Purpose
            </label>
            <textarea
              rows={3}
              required
              value={form.purpose}
              onChange={(e) => setForm((f) => ({ ...f, purpose: e.target.value }))}
              placeholder="Confirm final semester credits and masked APAAR ID for campus placement..."
              className="w-full rounded-2xl border border-blue-950/15 bg-[#F7FAFE] px-3.5 py-2 text-xs outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-blue-950/10 pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-full border border-blue-950/15 bg-[#F3F6FB] px-4 py-2 text-xs font-bold text-[#0B1D3A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#0F254A] px-5 py-2 text-xs font-extrabold text-[#93C5FD] hover:bg-[#1E40AF] disabled:opacity-60"
            >
              {saving ? "Sending..." : "Send Request"}
            </button>
          </div>
        </form>
      </EmeraldModal>
    </div>
  );
}
