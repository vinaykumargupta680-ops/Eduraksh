import { useState } from "react";
import { Check, X, ShieldCheck, Building2, Clock } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDateTime } from "../../utils/apaar";

const statusBadge = {
  Pending: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  Approved: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  Rejected: "bg-red-50 text-red-700 ring-1 ring-red-200",
};

/**
 * Verification Requests & Consent styled in Dashboard V22 mint & forest-emerald theme.
 */
export default function StudentRequestsSection({ student, onUpdated }) {
  const { user } = useAuth();
  const [processingId, setProcessingId] = useState(null);

  const requests = student.verificationRequests || [];
  const consentHistory = student.consentHistory || [];

  const handleDecision = async (reqId, decision) => {
    setProcessingId(reqId);
    try {
      await apaarApi.respondVerificationRequest(student.id, reqId, decision, user);
      toast.success(`Verification request ${decision.toLowerCase()}`);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not record consent decision");
    } finally {
      setProcessingId(null);
    }
  };

  const consentColumns = [
    {
      header: "Timestamp",
      key: "timestamp",
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-slate-500">
          {formatDateTime(row.timestamp)}
        </span>
      ),
    },
    {
      header: "Requester / Channel",
      key: "target",
      render: (row) => <span className="font-semibold text-slate-900">{row.target}</span>,
    },
    {
      header: "Decision",
      key: "decision",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            row.decision === "Approved" || row.decision === "Enabled"
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
              : "bg-red-50 text-red-700 ring-1 ring-red-200"
          }`}
        >
          {row.decision}
        </span>
      ),
    },
    {
      header: "Fields Shared",
      key: "fieldsShared",
      render: (row) => <span className="text-xs text-slate-600">{row.fieldsShared}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="animate-bento-in rounded-2xl border border-[#c7e2d3]/80 bg-[#e7f4ed]/70 px-4 py-3 text-xs text-[#112e25] backdrop-blur-md">
        <strong>Consent First:</strong> Only the specific fields listed on each request are shared if you approve. Sensitive files and full APAAR IDs stay protected.
      </div>

      {/* Incoming & Processed Requests */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-[#112e25]">
          Authorized Verifier Requests ({requests.length})
        </h2>

        {requests.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-emerald-950/15 bg-white/60 p-8 text-center text-sm text-slate-500 backdrop-blur-md">
            No incoming verification requests at the moment.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req, idx) => {
              const staggers = ["stagger-1", "stagger-2", "stagger-3"];
              return (
                <div
                  key={req.id}
                  className={`animate-bento-in ${staggers[idx % staggers.length]} rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:bg-white/75 hover:shadow-md`}
                >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#e7f4ed] text-[#13352b]">
                        <Building2 className="h-4 w-4" />
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {req.requesterName}
                      </h3>
                      <span className="rounded-full bg-[#f3f8f5] px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {req.organizationType}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          statusBadge[req.status] || statusBadge.Pending
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600">
                      <strong>Purpose:</strong> {req.purpose}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Requested fields:
                      </span>
                      {(req.requestedFields || []).map((field) => (
                        <span
                          key={field}
                          className="rounded-full bg-[#e7f4ed] px-2.5 py-0.5 text-[11px] font-semibold text-[#13352b]"
                        >
                          {field}
                        </span>
                      ))}
                    </div>

                    <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      Requested {formatDateTime(req.requestedAt)}
                      {req.decidedAt && ` · Decided ${formatDateTime(req.decidedAt)}`}
                    </p>
                  </div>

                  {req.status === "Pending" && (
                    <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
                      <button
                        type="button"
                        disabled={processingId === req.id}
                        onClick={() => handleDecision(req.id, "Approved")}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#13352b] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1a473a] disabled:opacity-50 sm:flex-initial"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={processingId === req.id}
                        onClick={() => handleDecision(req.id, "Rejected")}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 sm:flex-initial"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Past Consent Decisions */}
      <div className="animate-bento-in stagger-3">
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#13352b]" />
          <h3 className="text-base font-bold text-[#112e25]">
            Past Consent Decisions
          </h3>
        </div>
        <DataTable
          variant="emerald"
          columns={consentColumns}
          data={consentHistory}
          emptyTitle="No consent decisions recorded yet"
        />
      </div>
    </div>
  );
}
