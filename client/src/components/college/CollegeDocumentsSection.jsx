import { useMemo, useState } from "react";
import { FileCheck2, Check, AlertTriangle, Eye, Lock, X, Download } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "../common/DataTable";
import EmeraldModal from "../common/EmeraldModal";
import api from "../../api/axios";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDate } from "../../utils/apaar";

const docBadge = {
  Verified: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
  "Pending Review": "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  "Correction Needed": "bg-red-50 text-red-700 ring-1 ring-red-200",
  Rejected: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
};

/**
 * College Document Verification: inspect student-uploaded PDF/JPG/PNG vault files,
 * preview metadata/image, and mark Verified (locked) or Correction Needed.
 */
export default function CollegeDocumentsSection({
  documents = [],
  isDemo = false,
  onUpdated,
}) {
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
          ? isDemo
            ? "Verified & locked by College Admission Cell (Demo / Simulated)."
            : "Verified & locked by College Admission Cell."
          : status === "Rejected"
            ? "Document rejected during campus verification; please upload a valid record."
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
              <Lock className="h-3 w-3 text-[#0F254A]" aria-label="Verified Lock" />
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
              className="inline-flex items-center gap-1 rounded-full bg-[#E2ECFB] px-2.5 py-1 text-xs font-bold text-[#0F254A] hover:bg-[#cde6d8]"
            >
              <Eye className="h-3 w-3" />
              Inspect
            </button>
            {row.status !== "Verified" && (
              <button
                type="button"
                disabled={busyKey === key}
                onClick={() => handleReview(row, "Verified")}
                className="inline-flex items-center gap-1 rounded-full bg-[#0F254A] px-2.5 py-1 text-xs font-semibold text-[#93C5FD] hover:bg-[#1E40AF] disabled:opacity-50"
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
            {row.status !== "Rejected" && (
              <button
                type="button"
                disabled={busyKey === key}
                onClick={() => handleReview(row, "Rejected")}
                className="inline-flex items-center gap-1 rounded-full border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                <X className="h-3 w-3" />
                Reject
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
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
            <FileCheck2 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[#0B1D3A]">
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
          className="rounded-full border border-blue-950/10 bg-[#F7FAFE] px-3.5 py-2 text-xs font-semibold text-[#0B1D3A]"
        >
          <option value="all">All Documents ({documents.length})</option>
          <option value="Pending Review">Pending Review</option>
          <option value="Verified">Verified</option>
          <option value="Correction Needed">Correction Needed</option>
          <option value="Rejected">Rejected</option>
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

      <EmeraldModal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        icon={FileCheck2}
        title={previewDoc?.title || "Document Preview"}
        subtitle={
          previewDoc
            ? `${previewDoc.studentName} · ${previewDoc.fileName} (${previewDoc.sizeLabel})`
            : ""
        }
      >
        {previewDoc && (
          <div className="space-y-3">
            {previewDoc.dataUrl && previewDoc.mimeType?.startsWith("image/") ? (
              <img
                src={previewDoc.dataUrl}
                alt={previewDoc.title}
                className="mx-auto max-h-72 rounded-2xl border border-[#BFDBFE] object-contain"
              />
            ) : (
              <div className="v22-subcard rounded-2xl p-4 text-xs leading-relaxed whitespace-pre-wrap text-slate-700">
                {previewDoc.previewText ||
                  `Uploaded file: ${previewDoc.fileName}\nStatus: ${previewDoc.status}\nNote: ${previewDoc.note || "No review remarks yet."}`}
              </div>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={async () => {
                  if (previewDoc.dataUrl) {
                    const a = document.createElement("a");
                    a.href = previewDoc.dataUrl;
                    a.download = previewDoc.fileName;
                    a.click();
                    return;
                  }
                  if (import.meta.env.VITE_USE_API === "true") {
                    try {
                      const res = await api.get(
                        `/students/${previewDoc.studentId}/documents/${previewDoc.id}/file`,
                        { responseType: "blob" }
                      );
                      const contentType = String(res.headers?.["content-type"] || "");
                      const blobUrl = URL.createObjectURL(res.data);
                      const a = document.createElement("a");
                      a.href = blobUrl;
                      a.download = contentType.startsWith("text/plain")
                        ? `${previewDoc.fileName}.txt`
                        : previewDoc.fileName;
                      a.click();
                      URL.revokeObjectURL(blobUrl);
                    } catch {
                      toast.error("Could not download student document");
                    }
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0F254A] px-4 py-2 text-xs font-bold text-[#93C5FD] hover:bg-[#1E40AF]"
              >
                <Download className="h-3.5 w-3.5" />
                Download Uploaded File
              </button>
            </div>
          </div>
        )}
      </EmeraldModal>
    </div>
  );
}
