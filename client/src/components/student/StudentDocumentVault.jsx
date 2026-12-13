import { useState } from "react";
import {
  Upload,
  FileText,
  Eye,
  Download,
  RefreshCw,
  Trash2,
  X,
  ShieldAlert,
  Lock,
} from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDate } from "../../utils/apaar";

const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const DOC_TYPES = [
  "Semester Transcript",
  "Class 10 Marksheet",
  "Class 12 Marksheet",
  "College ID Card",
  "Course Certificate",
  "APAAR Supporting Proof",
];

const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const statusBadge = {
  Verified: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  "Pending Review": "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  "Correction Needed": "bg-red-50 text-red-700 ring-1 ring-red-200",
};

const readFileValidated = (file) =>
  new Promise((resolve, reject) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      reject(new Error("Only PDF, JPG, or PNG files are allowed"));
      return;
    }
    if (file.size > MAX_BYTES) {
      reject(new Error("File size exceeds the 5 MB limit"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        fileName: file.name,
        mimeType: file.type,
        sizeLabel: formatBytes(file.size),
        dataUrl: file.size <= 1.5 * 1024 * 1024 ? String(reader.result || "") : "",
      });
    reader.onerror = () => reject(new Error("Could not read selected file"));
    reader.readAsDataURL(file);
  });

/**
 * Document Vault: secure PDF/JPG/PNG uploads, preview modal, download,
 * and replacement/deletion enforcing college lock rules.
 */
export default function StudentDocumentVault({ student, onUpdated }) {
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [docType, setDocType] = useState(DOC_TYPES[0]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [busyDocId, setBusyDocId] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Please select a PDF, JPG, or PNG file");
      return;
    }
    setUploading(true);
    try {
      const fileMeta = await readFileValidated(selectedFile);
      await apaarApi.uploadStudentDocument(
        student.id,
        {
          title: title.trim() || selectedFile.name,
          type: docType,
          ...fileMeta,
        },
        user
      );
      toast.success("Document uploaded to your secure vault");
      setTitle("");
      setSelectedFile(null);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleReplace = async (doc, file) => {
    if (!file) return;
    setBusyDocId(doc.id);
    try {
      const fileMeta = await readFileValidated(file);
      await apaarApi.replaceStudentDocument(student.id, doc.id, fileMeta, user);
      toast.success(`Replaced ${doc.title}`);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Could not replace document");
    } finally {
      setBusyDocId(null);
    }
  };

  const handleDelete = async (doc) => {
    setBusyDocId(doc.id);
    try {
      await apaarApi.deleteStudentDocument(student.id, doc.id, user);
      toast.success(`Deleted ${doc.title}`);
      onUpdated?.();
    } catch (err) {
      toast.error(err.message || "Cannot delete document");
    } finally {
      setBusyDocId(null);
    }
  };

  const handleDownload = (doc) => {
    if (doc.dataUrl) {
      const link = document.createElement("a");
      link.href = doc.dataUrl;
      link.download = doc.fileName;
      link.click();
      return;
    }
    const content = doc.previewText || `${doc.title}\nFile: ${doc.fileName}\nStatus: ${doc.status}`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${doc.fileName}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded demo copy of ${doc.fileName}`);
  };

  const documents = student.documents || [];

  return (
    <div className="space-y-6">
      {/* Secure Upload Form */}
      <form
        onSubmit={handleUpload}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <Upload className="h-5 w-5 text-blue-700" />
          <h2 className="text-base font-bold text-slate-900">
            Upload Supporting Document
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Allowed formats: <strong>PDF, JPG, PNG</strong> (max 5 MB). Files remain private and are never exposed via public links.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Document Type
            </label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Document Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Updated Student ID Scan"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Select File (PDF/JPG/PNG)
            </label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="mt-1.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <span className="text-xs text-slate-500">
            {selectedFile
              ? `Ready: ${selectedFile.name} (${formatBytes(selectedFile.size)})`
              : "No file selected"}
          </span>
          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Uploading..." : "Upload Document"}
          </button>
        </div>
      </form>

      {/* College Lock Rule Note */}
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
        <span>
          <strong>College Rule:</strong> Official college-verified documents are locked and cannot be deleted or overwritten directly. Pending or correction-needed documents can be replaced or deleted anytime.
        </span>
      </div>

      {/* Document List */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {documents.map((doc) => {
          const locked = doc.lockedByCollege || doc.status === "Verified";
          return (
            <div
              key={doc.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{doc.title}</h3>
                      <p className="text-xs text-slate-500">
                        {doc.type} · {doc.sizeLabel} · {formatDate(doc.uploadedAt)}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      statusBadge[doc.status] || statusBadge["Pending Review"]
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>

                <p className="mt-2 truncate font-mono text-[11px] text-slate-500">
                  {doc.fileName}
                </p>

                {doc.note && (
                  <p
                    className={`mt-2.5 rounded-lg px-3 py-2 text-xs ${
                      doc.status === "Correction Needed"
                        ? "bg-red-50 text-red-700"
                        : "bg-slate-50 text-slate-600"
                    }`}
                  >
                    {doc.note}
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setPreviewDoc(doc)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload(doc)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>

                {locked ? (
                  <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                    <Lock className="h-3 w-3" /> College Locked
                  </span>
                ) : (
                  <div className="ml-auto flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100">
                      <RefreshCw className="h-3.5 w-3.5" />
                      Replace
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        disabled={busyDocId === doc.id}
                        onChange={(e) => handleReplace(doc, e.target.files?.[0])}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={busyDocId === doc.id}
                      onClick={() => handleDelete(doc)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Document Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">{previewDoc.title}</h3>
                <p className="text-xs text-slate-500">
                  {previewDoc.fileName} · {previewDoc.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5">
              {previewDoc.dataUrl && previewDoc.mimeType.startsWith("image/") ? (
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.title}
                  className="mx-auto max-h-80 rounded-xl border border-slate-200 object-contain"
                />
              ) : previewDoc.dataUrl && previewDoc.mimeType === "application/pdf" ? (
                <iframe
                  src={previewDoc.dataUrl}
                  title={previewDoc.title}
                  className="h-80 w-full rounded-xl border border-slate-200"
                />
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 font-mono text-xs whitespace-pre-wrap text-slate-700">
                  {previewDoc.previewText ||
                    `Demo Preview: ${previewDoc.title}\nFile: ${previewDoc.fileName}`}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
