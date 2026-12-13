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
 * Document Vault styled in Dashboard V22 mint & forest-emerald bento cards.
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
    <div className="space-y-4">
      {/* Secure Upload Card */}
      <form
        onSubmit={handleUpload}
        className="animate-bento-in rounded-3xl border border-white/65 bg-white/65 p-6 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#13352b] text-[#9ce5c4]">
            <Upload className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#112e25]">
              Upload Supporting Document
            </h2>
            <p className="text-xs text-slate-500">
              Allowed: <strong>PDF, JPG, PNG</strong> (max 5 MB). Private &amp; protected from public links.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Document Type
            </label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-emerald-950/10 bg-white/55 px-3 py-2.5 text-sm text-slate-900 backdrop-blur-xs focus:border-[#13352b] focus:bg-white/90 focus:outline-none"
            >
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Document Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Updated Student ID Scan"
              className="mt-1.5 w-full rounded-2xl border border-emerald-950/10 bg-white/55 px-3.5 py-2.5 text-sm text-slate-900 backdrop-blur-xs focus:border-[#13352b] focus:bg-white/90 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Select File (PDF/JPG/PNG)
            </label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="mt-1.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#e7f4ed] file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-[#13352b] hover:file:bg-[#d5ebde]"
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
            className="inline-flex items-center gap-1.5 rounded-full bg-[#13352b] px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-[#1a473a] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Uploading..." : "Upload Document"}
          </button>
        </div>
      </form>

      {/* College Lock Rule Note */}
      <div className="animate-bento-in stagger-1 flex items-start gap-2.5 rounded-2xl border border-[#c7e2d3]/80 bg-[#e7f4ed]/70 px-4 py-3 text-xs text-[#112e25] backdrop-blur-md">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#13352b]" />
        <span>
          <strong>College Rule:</strong> Official college-verified documents are locked and cannot be deleted or overwritten directly. Pending or correction-needed documents can be replaced or deleted anytime.
        </span>
      </div>

      {/* Document Bento Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {documents.map((doc, idx) => {
          const locked = doc.lockedByCollege || doc.status === "Verified";
          const staggers = ["stagger-1", "stagger-2", "stagger-3", "stagger-4"];
          return (
            <div
              key={doc.id}
              className={`animate-bento-in ${staggers[idx % staggers.length]} flex flex-col justify-between rounded-3xl border border-white/65 bg-white/65 p-5 shadow-xs ring-1 ring-emerald-950/5 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:bg-white/75 hover:shadow-md`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e7f4ed] text-[#13352b]">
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
                    className={`mt-2.5 rounded-2xl px-3.5 py-2 text-xs ${
                      doc.status === "Correction Needed"
                        ? "bg-red-50 text-red-700"
                        : "bg-white/50 text-slate-600 backdrop-blur-xs"
                    }`}
                  >
                    {doc.note}
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(doc)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                </div>

                {locked ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                    <Lock className="h-3 w-3" /> College Locked
                  </span>
                ) : (
                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#e7f4ed] px-3 py-1.5 text-xs font-semibold text-[#13352b] hover:bg-[#d5ebde]">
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
                      className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-emerald-950/10 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-[#112e25]">{previewDoc.title}</h3>
                <p className="text-xs text-slate-500">
                  {previewDoc.fileName} · {previewDoc.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6">
              {previewDoc.dataUrl && previewDoc.mimeType.startsWith("image/") ? (
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.title}
                  className="mx-auto max-h-80 rounded-2xl border border-slate-200 object-contain"
                />
              ) : previewDoc.dataUrl && previewDoc.mimeType === "application/pdf" ? (
                <iframe
                  src={previewDoc.dataUrl}
                  title={previewDoc.title}
                  className="h-80 w-full rounded-2xl border border-slate-200"
                />
              ) : (
                <div className="rounded-2xl border border-emerald-950/10 bg-[#f5faf7] p-5 font-mono text-xs whitespace-pre-wrap text-slate-700">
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
