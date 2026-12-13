import { useState } from "react";
import { Upload, FileSpreadsheet, CheckCircle2, AlertTriangle } from "lucide-react";
import toast from "react-hot-toast";
import EmeraldModal from "./common/EmeraldModal";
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
 * V22 forest-emerald CSV Bulk Upload modal for onboarding student batches.
 */
export default function BulkUploadModal({ isOpen, onClose, onSuccess }) {
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();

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
            (result.skipped.length > 0
              ? ` (${result.skipped.length} invalid/duplicate skipped)`
              : "")
        );
      } else {
        toast.error("No valid new rows were imported");
      }
      setRows([]);
      setFileName("");
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Bulk upload failed"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <EmeraldModal
      isOpen={isOpen}
      onClose={onClose}
      disabled={submitting}
      icon={FileSpreadsheet}
      maxWidth="max-w-2xl"
      title="CSV Bulk Student Upload"
      subtitle="Upload CSV with columns: name, apaarId, dob, course, branch, admissionYear"
    >
      <div className="space-y-4">
        <div className="v22-subcard flex flex-wrap items-center justify-between gap-3 rounded-2xl border-dashed p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#13352b] text-[#9ce5c4]">
              <Upload className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#0d261f]">
                {fileName || "Choose a .csv file to preview"}
              </p>
              <p className="text-xs font-medium text-slate-600">
                12-digit APAAR ID &amp; duplicate checks run automatically
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <label className="cursor-pointer rounded-full bg-[#13352b] px-4 py-2 text-xs font-extrabold text-[#9ce5c4] transition hover:bg-[#1a473a]">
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
              className="rounded-full border border-emerald-950/15 bg-white px-3.5 py-2 text-xs font-bold text-[#13352b] transition hover:bg-[#e1f2e9]"
            >
              Load Sample Data
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="rounded-full border border-emerald-950/15 bg-white px-3.5 py-2 text-xs font-bold text-[#13352b] transition hover:bg-[#e1f2e9]"
            >
              Template
            </button>
          </div>
        </div>

        {rows.length > 0 && (
          <div className="max-h-60 overflow-auto rounded-2xl border border-[#bee0cd]">
            <table className="min-w-full divide-y divide-[#13352b]/10 text-left text-xs">
              <thead className="bg-[#e3f1e9] font-extrabold uppercase text-[#0d261f]">
                <tr>
                  <th className="px-3.5 py-2.5">Name</th>
                  <th className="px-3.5 py-2.5">APAAR ID</th>
                  <th className="px-3.5 py-2.5">Course</th>
                  <th className="px-3.5 py-2.5">Validation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rows.map((r, i) => {
                  const valid = Boolean(r.name) && isValidApaar(r.apaarId);
                  return (
                    <tr key={i} className="hover:bg-[#f5faf7]">
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                        {r.name || "—"}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-700">
                        {r.apaarId || "—"}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700">
                        {r.course || "—"}
                      </td>
                      <td className="px-3.5 py-2.5">
                        {valid ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Valid Format
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 font-bold text-rose-700">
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

        <div className="flex justify-end gap-2.5 border-t border-emerald-950/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-full border border-emerald-950/15 bg-[#f3f8f5] px-5 py-2.5 text-xs font-bold text-[#112e25] transition hover:bg-[#e4f0e9]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={submitting || rows.length === 0}
            className="rounded-full bg-[#13352b] px-6 py-2.5 text-xs font-extrabold text-[#9ce5c4] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1a473a] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Importing..." : `Import ${rows.length} Row(s)`}
          </button>
        </div>
      </div>
    </EmeraldModal>
  );
}
