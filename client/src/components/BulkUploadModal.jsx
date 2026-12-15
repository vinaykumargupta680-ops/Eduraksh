import { useState } from "react";
import { Upload, FileSpreadsheet, CheckCircle2, AlertTriangle } from "lucide-react";
import toast from "react-hot-toast";
import EmeraldModal from "./common/EmeraldModal";
import { apaarApi } from "../api/client";
import { useAuth } from "../context/useAuth";
import { isValidApaar } from "../utils/apaar";

const SAMPLE_CSV = `name,apaarId,email,enrollmentNo,dob,course,branch,admissionYear
Vikramaditya Rao,192837465501,vikram.rao@college.edu.in,INST/2025/101,2004-04-12,B.Tech,Computer Science & Engineering,2025
Meera Krishnan,192837465502,meera.k@college.edu.in,INST/2025/102,2004-09-23,B.Tech,Data Science & AI,2025
Invalid Test Row,12345,,INST/2025/103,2004-01-01,BCA,Cloud Computing,2025`;

const HEADER_ALIASES = {
  name: ["name", "fullname", "studentname"],
  apaarId: ["apaarid", "apaar", "apaarnumber", "apaarid12digits"],
  email: ["email", "studentemail", "emailaddress"],
  enrollmentNo: ["enrollmentno", "enrollment", "enrollmentnumber", "rollno"],
  dob: ["dob", "dateofbirth", "birthdate"],
  course: ["course", "program", "degree"],
  branch: ["branch", "specialization", "department", "stream"],
  admissionYear: ["admissionyear", "year", "batch", "joiningyear"],
};

const resolveField = (rawHeader) => {
  const norm = String(rawHeader || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.includes(norm)) return field;
  }
  return String(rawHeader || "").trim();
};

function splitCsvLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

const parseCsvRows = (text) => {
  const clean = text.replace(/^\uFEFF/, "");
  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map(resolveField);
  return lines.slice(1).map((line) => {
    const values = splitCsvLine(line);
    const obj = {};
    headers.forEach((header, idx) => {
      if (header) obj[header] = values[idx] || "";
    });
    return obj;
  });
};

const mapMatrixRows = (matrix) => {
  if (!Array.isArray(matrix) || matrix.length < 2) return [];
  const headers = matrix[0].map(resolveField);
  return matrix
    .slice(1)
    .map((cells) => {
      const obj = {};
      let hasData = false;
      headers.forEach((field, idx) => {
        if (!field) return;
        const raw = cells[idx];
        const formatted =
          raw instanceof Date
            ? raw.toISOString().slice(0, 10)
            : raw !== null && raw !== undefined
              ? String(raw).trim()
              : "";
        if (formatted) hasData = true;
        obj[field] = formatted;
      });
      return hasData ? obj : null;
    })
    .filter(Boolean);
};

/**
 * V22 forest-emerald CSV & Excel (.xlsx) Bulk Upload modal for onboarding student batches.
 */
export default function BulkUploadModal({ isOpen, onClose, onSuccess }) {
  const [rows, setRows] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileName, setFileName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();

  const seenPreviewApaar = new Set();

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setSelectedFile(file);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".xlsx")) {
        const readXlsxFile = (await import("read-excel-file/browser")).default;
        const matrix = await readXlsxFile(file);
        const parsed = mapMatrixRows(matrix);
        setRows(parsed);
        if (parsed.length === 0) {
          toast.error("No student rows found in Excel sheet");
        }
        return;
      }

      if (lower.endsWith(".csv") || file.type === "text/csv") {
        const text = await file.text();
        const parsed = parseCsvRows(text);
        setRows(parsed);
        if (parsed.length === 0) {
          toast.error("No student rows found in CSV");
        }
        return;
      }

      setRows([]);
      setSelectedFile(null);
      toast.error("Unsupported file type. Please upload a .csv or .xlsx Excel workbook.");
    } catch {
      setRows([]);
      toast.error("Could not parse spreadsheet. Confirm it is a valid .csv or .xlsx file.");
    }
  };

  const handleLoadSample = () => {
    setSelectedFile(null);
    setFileName("sample-students-batch.csv");
    setRows(parseCsvRows(SAMPLE_CSV));
  };

  const handleDownloadTemplate = async (format = "csv") => {
    if (format === "xlsx" && import.meta.env.VITE_USE_API === "true") {
      try {
        const blob = await apaarApi.downloadBulkTemplate("xlsx");
        if (blob) {
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "eduraksh-bulk-students-template.xlsx";
          link.click();
          URL.revokeObjectURL(url);
          return;
        }
      } catch {
        // Fallback to CSV template below
      }
    }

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
      const result =
        selectedFile && import.meta.env.VITE_USE_API === "true"
          ? await apaarApi.bulkUploadSpreadsheetFile(selectedFile)
          : await apaarApi.bulkAddStudents(rows, user);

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
      setSelectedFile(null);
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
      title="CSV &amp; Excel Bulk Student Import"
      subtitle="Upload .csv or .xlsx with columns: name, apaarId, email, enrollmentNo, dob, course, branch, admissionYear"
    >
      <div className="space-y-4">
        <div className="v22-subcard flex flex-wrap items-center justify-between gap-3 rounded-2xl border-dashed p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F254A] text-[#93C5FD]">
              <Upload className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#0B1D3A]">
                {fileName || "Choose a .csv or .xlsx file to preview"}
              </p>
              <p className="text-xs font-medium text-slate-600">
                12-digit APAAR ID &amp; duplicate checks run automatically
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <label className="cursor-pointer rounded-full bg-[#0F254A] px-4 py-2 text-xs font-extrabold text-[#93C5FD] transition hover:bg-[#1E40AF]">
              Select CSV / Excel
              <input
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={handleLoadSample}
              className="rounded-full border border-blue-950/15 bg-white px-3.5 py-2 text-xs font-bold text-[#0F254A] transition hover:bg-[#E2ECFB]"
            >
              Load Sample
            </button>
            <button
              type="button"
              onClick={() => handleDownloadTemplate("xlsx")}
              className="rounded-full border border-blue-950/15 bg-white px-3.5 py-2 text-xs font-bold text-[#0F254A] transition hover:bg-[#E2ECFB]"
            >
              Excel Template
            </button>
            <button
              type="button"
              onClick={() => handleDownloadTemplate("csv")}
              className="rounded-full border border-blue-950/15 bg-white px-3.5 py-2 text-xs font-bold text-[#0F254A] transition hover:bg-[#E2ECFB]"
            >
              CSV Template
            </button>
          </div>
        </div>

        {rows.length > 0 && (
          <div className="max-h-60 overflow-auto rounded-2xl border border-[#BFDBFE]">
            <table className="min-w-full divide-y divide-[#0F254A]/10 text-left text-xs">
              <thead className="bg-[#E4EEFC] font-extrabold uppercase text-[#0B1D3A]">
                <tr>
                  <th className="px-3.5 py-2.5">Name</th>
                  <th className="px-3.5 py-2.5">APAAR ID</th>
                  <th className="px-3.5 py-2.5">Email / Course</th>
                  <th className="px-3.5 py-2.5">Validation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rows.map((r, i) => {
                  const apaar = String(r.apaarId || "").trim();
                  const isDupInBatch = Boolean(apaar && seenPreviewApaar.has(apaar));
                  if (apaar) seenPreviewApaar.add(apaar);
                  const valid = Boolean(r.name) && isValidApaar(apaar) && !isDupInBatch;
                  return (
                    <tr key={i} className="hover:bg-[#f5faf7]">
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                        {r.name || "—"}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-700">
                        {r.apaarId || "—"}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700">
                        {r.email ? `${r.email} · ` : ""}
                        {r.course || "—"}
                      </td>
                      <td className="px-3.5 py-2.5">
                        {valid ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 font-bold text-blue-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Valid Format
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 font-bold text-rose-700">
                            <AlertTriangle className="h-3.5 w-3.5" />{" "}
                            {isDupInBatch ? "Duplicate in file" : "Invalid APAAR"}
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

        <div className="flex justify-end gap-2.5 border-t border-blue-950/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-full border border-blue-950/15 bg-[#F3F6FB] px-5 py-2.5 text-xs font-bold text-[#0B1D3A] transition hover:bg-[#e4f0e9]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={submitting || rows.length === 0}
            className="rounded-full bg-[#0F254A] px-6 py-2.5 text-xs font-extrabold text-[#93C5FD] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Importing..." : `Import ${rows.length} Row(s)`}
          </button>
        </div>
      </div>
    </EmeraldModal>
  );
}
