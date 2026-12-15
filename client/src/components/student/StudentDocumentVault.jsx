import { useRef, useState } from "react";
import {
  Upload,
  FileText,
  Eye,
  Download,
  RefreshCw,
  Trash2,
  ShieldAlert,
  Lock,
} from "lucide-react";
import toast from "react-hot-toast";
import EmeraldModal from "../common/EmeraldModal";
import api from "../../api/axios";
import { apaarApi } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { formatDate } from "../../utils/apaar";

const USE_REAL_API = import.meta.env.VITE_USE_API === "true";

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
  Verified: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
  "Pending Review": "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  "Correction Needed": "bg-red-50 text-red-700 ring-1 ring-red-200",
  Rejected: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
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
  const [previewBlobUrl, setPreviewBlobUrl] = useState("");
  const fileInputRef = useRef(null);

  const validateFileMeta = (file) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      throw new Error("Only PDF, JPG, or PNG files are allowed");
    }
    if (file.size > MAX_BYTES) {
      throw new Error("File size exceeds the 5 MB limit");
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Please select a PDF, JPG, or PNG file");
      return;
    }
    setUploading(true);
    try {
      let payload;
      if (USE_REAL_API) {
        validateFileMeta(selectedFile);
        const formData = new FormData();
        formData.append("title", title.trim() || selectedFile.name);
        formData.append("type", docType);
        formData.append("file", selectedFile);
        payload = formData;
      } else {
        const fileMeta = await readFileValidated(selectedFile);
        payload = {
          title: title.trim() || selectedFile.name,
          type: docType,
          ...fileMeta,
        };
      }
      await apaarApi.uploadStudentDocument(student.id, payload, user);
      toast.success("Document uploaded to your secure vault");
      setTitle("");
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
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
      let payload;
      if (USE_REAL_API) {
        validateFileMeta(file);
        const formData = new FormData();
        formData.append("file", file);
        payload = formData;
      } else {
        payload = await readFileValidated(file);
      }
      await apaarApi.replaceStudentDocument(student.id, doc.id, payload, user);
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

  const handleDownload = async (doc) => {
    if (doc.dataUrl) {
      const link = document.createElement("a");
      link.href = doc.dataUrl;
      link.download = doc.fileName;
      link.click();
      return;
    }
    if (USE_REAL_API) {
      try {
        const res = await api.get(
          `/students/${student.id}/documents/${doc.id}/file`,
          { responseType: "blob" }
        );
        const contentType = String(res.headers?.["content-type"] || "");
        const blobUrl = URL.createObjectURL(res.data);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = contentType.startsWith("text/plain")
          ? `${doc.fileName}.txt`
          : doc.fileName;
        link.click();
        URL.revokeObjectURL(blobUrl);
        return;
      } catch {
        // Fallback to demo text summary below if binary unavailable
      }
    }
    const content = doc.previewText || `${doc.title}\nFile: ${doc.fileName}\nStatus: ${doc.status}`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${doc.fileName}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(
      student.isDemo
        ? `Downloaded demo copy of ${doc.fileName}`
        : `Downloaded copy of ${doc.fileName}`
    );
  };

  const handlePreview = async (doc) => {
    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
      setPreviewBlobUrl("");
    }
    if (!doc.dataUrl && USE_REAL_API) {
      try {
        const res = await api.get(
          `/students/${student.id}/documents/${doc.id}/file`,
          { responseType: "blob" }
        );
        const contentType = String(res.headers?.["content-type"] || "");
        if (!contentType.startsWith("text/plain")) {
          setPreviewBlobUrl(URL.createObjectURL(res.data));
        }
      } catch {
        // Fallback cleanly to previewText box
      }
    }
    setPreviewDoc(doc);
  };

  const closePreview = () => {
    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
      setPreviewBlobUrl("");
    }
    setPreviewDoc(null);
  };

  const documents = student.documents || [];

  return (
    <div className="space-y-4">
      {/* Secure Upload Card */}
      <form
        onSubmit={handleUpload}
        className="animate-bento-in v22-card rounded-3xl p-6"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0F254A] text-[#93C5FD]">
            <Upload className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#0B1D3A]">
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
              className="mt-1.5 w-full rounded-2xl border border-blue-950/10 bg-white/55 px-3 py-2.5 text-sm text-slate-900 backdrop-blur-xs focus:border-[#0F254A] focus:bg-white/90 focus:outline-none"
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
              className="mt-1.5 w-full rounded-2xl border border-blue-950/10 bg-white/55 px-3.5 py-2.5 text-sm text-slate-900 backdrop-blur-xs focus:border-[#0F254A] focus:bg-white/90 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Select File (PDF/JPG/PNG)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="mt-1.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border-0 file:bg-[#E8F0FC] file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-[#0F254A] hover:file:bg-[#D6E4FA]"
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
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F254A] px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? "Uploading..." : "Upload Document"}
          </button>
        </div>
      </form>

      {/* College Lock Rule Note */}
      <div className="animate-bento-in stagger-1 flex items-start gap-2.5 rounded-2xl border border-[#C7D8F4]/80 bg-[#E8F0FC]/70 px-4 py-3 text-xs text-[#0B1D3A] backdrop-blur-md">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#0F254A]" />
        <span>
          <strong>College Rule:</strong> College-verified documents{student.isDemo ? " (demo workflow)" : ""} are locked and cannot be deleted or overwritten directly. Pending, correction-needed, or rejected documents can be replaced or deleted anytime.
        </span>
      </div>

      {/* Document Bento Grid (Video 00:04-00:05 Pastel-Bannered Cards) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {documents.map((doc, idx) => {
          const locked = doc.lockedByCollege || doc.status === "Verified";
          const staggers = ["stagger-1", "stagger-2", "stagger-3", "stagger-4"];
          const banners = ["bg-[#E4EEFC]", "bg-[#EEF3FB]", "bg-[#E9F1FC]", "bg-[#f3efe4]"];
          return (
            <div
              key={doc.id}
              className={`animate-bento-in ${staggers[idx % staggers.length]} v22-card flex flex-col justify-between rounded-3xl p-4 hover:-translate-y-1`}
            >
              <div>
                <div
                  className={`relative flex h-24 items-center justify-center rounded-2xl ${banners[idx % banners.length]}`}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#0F254A] shadow-xs">
                    <FileText className="h-6 w-6" />
                  </div>
                  <span
                    className={`absolute top-2.5 right-2.5 shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      statusBadge[doc.status] || statusBadge["Pending Review"]
                    }`}
                  >
                    {doc.status}
                  </span>
                </div>

                <div className="mt-3.5">
                  <h3 className="text-sm font-extrabold text-[#0F254A]">{doc.title}</h3>
                  <p className="mt-0.5 text-xs font-medium text-[#556B8D]">
                    {doc.type} · {doc.sizeLabel} · {formatDate(doc.uploadedAt)}
                  </p>
                </div>

                <p className="mt-2 truncate font-mono text-[11px] text-slate-500">
                  {doc.fileName}
                </p>

                {doc.note && (
                  <p
                    className={`mt-2.5 rounded-2xl px-3.5 py-2 text-xs ${
                      ["Correction Needed", "Rejected"].includes(doc.status)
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
                    onClick={() => handlePreview(doc)}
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
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#E8F0FC] px-3 py-1.5 text-xs font-semibold text-[#0F254A] hover:bg-[#D6E4FA]">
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
      <EmeraldModal
        isOpen={Boolean(previewDoc)}
        onClose={closePreview}
        icon={FileText}
        maxWidth="max-w-xl"
        title={previewDoc?.title || "Document Preview"}
        subtitle={
          previewDoc ? `${previewDoc.fileName} · ${previewDoc.status}` : ""
        }
      >
        {previewDoc &&
          ((previewDoc.dataUrl || previewBlobUrl) &&
          previewDoc.mimeType.startsWith("image/") ? (
            <img
              src={previewDoc.dataUrl || previewBlobUrl}
              alt={previewDoc.title}
              className="mx-auto max-h-80 rounded-2xl border border-[#BFDBFE] object-contain"
            />
          ) : (previewDoc.dataUrl || previewBlobUrl) &&
            previewDoc.mimeType === "application/pdf" ? (
            <iframe
              src={previewDoc.dataUrl || previewBlobUrl}
              title={previewDoc.title}
              className="h-80 w-full rounded-2xl border border-[#BFDBFE]"
            />
          ) : (
            <div className="v22-subcard rounded-2xl p-5 font-mono text-xs whitespace-pre-wrap text-slate-700">
              {previewDoc.previewText ||
                `${student.isDemo ? "Demo Preview" : "Document Preview"}: ${previewDoc.title}\nFile: ${previewDoc.fileName}`}
            </div>
          ))}
      </EmeraldModal>
    </div>
  );
}
