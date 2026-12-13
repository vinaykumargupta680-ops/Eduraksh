import { useMemo, useState } from "react";
import { FileCheck2, Check, AlertTriangle, Eye, X, Lock } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDate } from "../../utils/apaar";

const docBadge = {
  Verified: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  "Pending Review": "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  "Correction Needed": "bg-red-50 text-red-700 ring-1 ring-red-200",
};

/**
 * College Document Verification: inspect student-uploaded PDF/JPG/PNG vault files,
 * preview metadata/image, and mark Verified (locked) or Correction Needed.
 */
export default function CollegeDocumentsSection({ documents = [], onUpdated }) {
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState("all");
  const [previewDoc, setPreviewDoc] = useState(null);
  const [busyKey, setBusyKey] = useState(null);

  const filtered = useMemo(
    () =>
      documents.filter(
        (d) => statusFilter === "all" || d.status === statusFilter
      ),
    [documents, statusFilter]
  );

  const handleReview = async (doc, status) => {
    const key = `${doc.studentId}-${doc.id}`;
    setBusyKey(key);
    try {
      await apaarApi.adminReviewDocument(
        doc.studentId,
        doc.id,
        status,
        status === "Verified"
          ? "Verified & locked by College Admission Cell."
          : "Document unclear or incomplete; please upload a clear scan.",
        user
      );
      toast.success(`${doc.title} marked ${status}`);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not update document status");
    } finally {
      setBusyKey(null);
    }
  };

  const columns = [
    {
      header: "Document",
      key: "title",
      render: (row) => (
        <div>
          <div className="flex items-center gap-1.5">
            <p className="font-semibold text-slate-900">{row.title}</p>
            {row.lockedByCollege && (
              <Lock className="h-3 w-3 text-[#13352b]" aria-label="Verified Lock" />
            )}
          </div>
          <p className="text-xs text-slate-500">
            {row.type} · {row.sizeLabel} · {formatDate(row.uploadedAt)}
          </p>
        </div>
      ),
    },
    {
      header: "Student",
      key: "studentName",
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-slate-800">{row.studentName}</p>
          <p className="text-slate-500">
            {row.course} · {row.branch}
          </p>
        </div>
      ),
    },
    {
      header: "Status",
      key: "status",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            docBadge[row.status] || docBadge["Pending Review"]
          }`}
        >
          {row.status}
        </span>
      ),
    },
    {
      header: "Verification",
      key: "actions",
      render: (row) => {
        const key = `${row.studentId}-${row.id}`;
        return (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewDoc(row)}
              className="inline-flex items-center gap-1 rounded-full bg-[#e1f2e9] px-2.5 py-1 text-xs font-bold text-[#13352b] hover:bg-[#cde6d8]"
            >
              <Eye className="h-3 w-3" />
              Inspect
            </button>
            {row.status !== "Verified" && (
              <button
                type="button"
                disabled={busyKey === key}
                onClick={() => handleReview(row, "Verified")}
                className="inline-flex items-center gap-1 rounded-full bg-[#13352b] px-2.5 py-1 text-xs font-semibold text-[#9ce5c4] hover:bg-[#1a473a] disabled:opacity-50"
              >
                <Check className="h-3 w-3" />
                Verify
              </button>
            )}
            {row.status !== "Correction Needed" && (
              <button
                type="button"
                disabled={busyKey === key}
                onClick={() => handleReview(row, "Correction Needed")}
                className="inline-flex items-center gap-1 rounded-full border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                <AlertTriangle className="h-3 w-3" />
                Correction
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="animate-bento-in v22-card flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
            <FileCheck2 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0d261f]">
              Campus Document Verification Queue
            </h2>
            <p className="text-xs font-medium text-slate-600">
              Verified files lock automatically to safeguard institutional dossiers.
            </p>
          </div>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-full border border-emerald-950/10 bg-[#f7fbf9] px-3.5 py-2 text-xs font-semibold text-[#112e25]"
        >
          <option value="all">All Documents ({documents.length})</option>
          <option value="Pending Review">Pending Review</option>
          <option value="Verified">Verified</option>
          <option value="Correction Needed">Correction Needed</option>
        </select>
      </div>

      <div className="animate-bento-in stagger-1">
        <DataTable
          variant="emerald"
          columns={columns}
          data={filtered}
          emptyTitle="No student documents in this filter"
        />
      </div>

      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="animate-tab-enter w-full max-w-lg rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#0d261f]">
                  {previewDoc.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {previewDoc.studentName} · {previewDoc.fileName} ({previewDoc.sizeLabel})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-[#eef5f1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 rounded-2xl border border-emerald-950/5 bg-[#f7fbf9] p-4 text-xs leading-relaxed whitespace-pre-wrap text-slate-700">
              {previewDoc.previewText ||
                `Uploaded file: ${previewDoc.fileName}\nStatus: ${previewDoc.status}\nNote: ${previewDoc.note || "No review remarks yet."}`}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
