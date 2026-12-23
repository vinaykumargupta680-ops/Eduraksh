import readXlsxFile from "read-excel-file/node";
import writeXlsxFile from "write-excel-file/node";

const MAX_IMPORT_ROWS = 5000;
const MAX_ZIP_ENTRIES = 200;
const MAX_ZIP_ENTRY_BYTES = 15 * 1024 * 1024;
const MAX_ZIP_TOTAL_UNCOMPRESSED_BYTES = 25 * 1024 * 1024;

function hasZipSignature(buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || []);
  return b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05);
}

/**
 * Inspects ZIP Central Directory metadata before decompression to block zip bombs
 * or pathological compression ratios without inflating archive entries.
 */
export function inspectZipDecompressionLimits(buffer) {
  const b = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || []);
  if (!hasZipSignature(b)) {
    throw new Error("Invalid .xlsx workbook signature.");
  }

  let eocdOffset = -1;
  const searchStart = Math.max(0, b.length - 65_557);
  for (let i = b.length - 22; i >= searchStart; i -= 1) {
    if (
      b[i] === 0x50 &&
      b[i + 1] === 0x4b &&
      b[i + 2] === 0x05 &&
      b[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error("Malformed .xlsx archive: missing central directory.");
  }

  const totalEntries = b.readUInt16LE(eocdOffset + 10);
  const cdSize = b.readUInt32LE(eocdOffset + 12);
  const cdOffset = b.readUInt32LE(eocdOffset + 16);

  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new Error(`Workbook archive exceeds maximum ${MAX_ZIP_ENTRIES} entries.`);
  }
  if (cdOffset + cdSize > b.length) {
    throw new Error("Malformed .xlsx archive central directory bounds.");
  }

  let cursor = cdOffset;
  let totalUncompressed = 0;
  let seen = 0;
  while (cursor + 46 <= cdOffset + cdSize && seen < totalEntries) {
    if (
      b[cursor] !== 0x50 ||
      b[cursor + 1] !== 0x4b ||
      b[cursor + 2] !== 0x01 ||
      b[cursor + 3] !== 0x02
    ) {
      break;
    }
    const compressedSize = b.readUInt32LE(cursor + 20);
    const uncompressedSize = b.readUInt32LE(cursor + 24);
    const nameLen = b.readUInt16LE(cursor + 28);
    const extraLen = b.readUInt16LE(cursor + 30);
    const commentLen = b.readUInt16LE(cursor + 32);

    if (uncompressedSize > MAX_ZIP_ENTRY_BYTES) {
      throw new Error(
        `Workbook entry uncompressed size exceeds ${Math.round(MAX_ZIP_ENTRY_BYTES / (1024 * 1024))} MB limit.`
      );
    }
    if (
      uncompressedSize > 1024 * 1024 &&
      compressedSize > 0 &&
      uncompressedSize / compressedSize > 100
    ) {
      throw new Error("Rejected workbook: extreme ZIP compression ratio detected.");
    }
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_ZIP_TOTAL_UNCOMPRESSED_BYTES) {
      throw new Error(
        `Workbook total uncompressed size exceeds ${Math.round(MAX_ZIP_TOTAL_UNCOMPRESSED_BYTES / (1024 * 1024))} MB limit.`
      );
    }
    cursor += 46 + nameLen + extraLen + commentLen;
    seen += 1;
  }

  return { entries: seen || totalEntries, totalUncompressed };
}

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

const normalizeHeaderKey = (raw) =>
  String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const resolveFieldName = (header) => {
  const norm = normalizeHeaderKey(header);
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.includes(norm)) return field;
  }
  return String(header || "").trim();
};

const formatCellValue = (val) => {
  if (val === null || val === undefined) return "";
  if (val instanceof Date) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === "object") {
    if (val.text !== undefined) return String(val.text).trim();
    if (val.result !== undefined) return String(val.result).trim();
    if (Array.isArray(val.richText)) {
      return val.richText.map((part) => part.text || "").join("").trim();
    }
  }
  return String(val).trim();
};

/**
 * Splits a single CSV line handling RFC-4180 double quotes.
 */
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

export function parseCsvBuffer(buffer) {
  const text = Buffer.from(buffer).toString("utf8").replace(/^\uFEFF/, "");
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map(resolveFieldName);
  return lines.slice(1).map((line) => {
    const vals = splitCsvLine(line);
    const obj = {};
    headers.forEach((field, idx) => {
      if (field) obj[field] = vals[idx] || "";
    });
    return obj;
  });
}

export async function parseSpreadsheetBuffer(buffer, originalName = "") {
  const ext = String(originalName).toLowerCase().split(".").pop();
  if (ext === "csv") {
    const csvRows = parseCsvBuffer(buffer);
    if (csvRows.length > MAX_IMPORT_ROWS) {
      throw new Error(`CSV import exceeds maximum ${MAX_IMPORT_ROWS} rows per upload.`);
    }
    return csvRows;
  }

  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || []);
  inspectZipDecompressionLimits(buf);

  const parsedSheets = await readXlsxFile(buf);
  const rawRows =
    Array.isArray(parsedSheets) &&
    parsedSheets.length > 0 &&
    parsedSheets[0] &&
    typeof parsedSheets[0] === "object" &&
    Array.isArray(parsedSheets[0].data)
      ? parsedSheets[0].data
      : parsedSheets;
  if (!Array.isArray(rawRows) || rawRows.length < 2) return [];
  if (rawRows.length - 1 > MAX_IMPORT_ROWS) {
    throw new Error(`Workbook import exceeds maximum ${MAX_IMPORT_ROWS} rows per upload.`);
  }

  const headers = rawRows[0].map((cell) => resolveFieldName(formatCellValue(cell)));
  const rows = [];
  for (let r = 1; r < rawRows.length; r += 1) {
    const row = rawRows[r] || [];
    const obj = {};
    let hasData = false;
    for (let c = 0; c < headers.length; c += 1) {
      const field = headers[c];
      if (!field) continue;
      const value = formatCellValue(row[c]);
      if (value) hasData = true;
      obj[field] = value;
    }
    if (hasData) rows.push(obj);
  }
  return rows;
}

export async function buildBulkTemplateXlsxBuffer() {
  const sheetRows = [
    [
      { value: "name", type: String },
      { value: "apaarId", type: String },
      { value: "email", type: String },
      { value: "enrollmentNo", type: String },
      { value: "dob", type: String },
      { value: "course", type: String },
      { value: "branch", type: String },
      { value: "admissionYear", type: String },
    ],
    [
      { value: "Nandini Kulkarni", type: String },
      { value: "901234560101", type: String },
      { value: "nandini.k@college.edu.in", type: String },
      { value: "INST/2025/001", type: String },
      { value: "2004-06-14", type: String },
      { value: "B.Tech", type: String },
      { value: "Computer Science & Engineering", type: String },
      { value: 2025, type: Number },
    ],
    [
      { value: "Karthik Nair", type: String },
      { value: "901234560102", type: String },
      { value: "karthik.n@college.edu.in", type: String },
      { value: "INST/2025/002", type: String },
      { value: "2004-11-03", type: String },
      { value: "B.Tech", type: String },
      { value: "Electronics & Communication", type: String },
      { value: 2025, type: Number },
    ],
  ];
  return writeXlsxFile(sheetRows, { sheet: "Students" }).toBuffer();
}
