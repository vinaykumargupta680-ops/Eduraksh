import { useState } from "react";
import { Upload, X, FileSpreadsheet, CheckCircle2, AlertTriangle } from "lucide-react";
import toast from "react-hot-toast";
import { apaarApi } from "../api/client";
import { useAuth } from "../context/useAuth";
import { isValidApaar } from "../utils/apaar";

const SAMPLE_CSV = `name,apaarId,dob,course,branch,admissionYear
Vikramaditya Rao,192837465501,2004-04-12,B.Tech,Computer Science & Engineering,2023
Meera Krishnan,192837465502,2004-09-23,B.Tech,Data Science & AI,2023
Invalid Test Row,12345,2004-01-01,BCA,Cloud Computing,2024`;

const parseCsvRows = (text) => {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim());
    const obj = {};
    headers.forEach((header, idx) => {
      obj[header] = values[idx] || "";
    });
    return obj;
  });
};

/**
 * CSV Bulk Upload modal for Institute Admins to onboard batches of students.
 */
export default function BulkUploadModal({ isOpen, onClose, onSuccess }) {
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const parsed = parseCsvRows(String(event.target?.result || ""));
      setRows(parsed);
      if (parsed.length === 0) {
        toast.error("No student rows found in CSV");
      }
    };
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    setFileName("sample-students-batch.csv");
    setRows(parseCsvRows(SAMPLE_CSV));
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "apaar-bulk-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    if (rows.length === 0) return;
    setSubmitting(true);
    try {
      const result = await apaarApi.bulkAddStudents(rows, user);
      if (result.added.length > 0) {
        toast.success(
          `Imported ${result.added.length} student(s)` +
            (result.skipped.length > 0 ? ` (${result.skipped.length} invalid/duplicate skipped)` : "")
        );
      } else {
        toast.error("No valid new rows were imported");
      }
      setRows([]);
      setFileName("");
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Bulk upload failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">CSV Bulk Student Upload</h2>
              <p className="text-xs text-slate-500">
                Upload CSV with columns: name, apaarId, dob, course, branch, admissionYear
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <div className="flex items-center gap-3">
              <Upload className="h-5 w-5 text-blue-700" />
              <div>
                <p className="text-sm font-medium text-slate-800">
                  {fileName || "Choose a .csv file to preview"}
                </p>
                <p className="text-xs text-slate-500">
                  12-digit APAAR ID &amp; duplicate checks run automatically
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800">
                Select CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={handleLoadSample}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Load Sample Data
              </button>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Download Template
              </button>
            </div>
          </div>

          {rows.length > 0 && (
            <div className="max-h-60 overflow-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">APAAR ID</th>
                    <th className="px-3 py-2">Course</th>
                    <th className="px-3 py-2">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r, i) => {
                    const valid = Boolean(r.name) && isValidApaar(r.apaarId);
                    return (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium text-slate-800">{r.name || "—"}</td>
                        <td className="px-3 py-2 font-mono">{r.apaarId || "—"}</td>
                        <td className="px-3 py-2">{r.course || "—"}</td>
                        <td className="px-3 py-2">
                          {valid ? (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Valid Format
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-medium text-red-600">
                              <AlertTriangle className="h-3.5 w-3.5" /> Invalid APAAR
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={submitting || rows.length === 0}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Importing..." : `Import ${rows.length} Row(s)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
