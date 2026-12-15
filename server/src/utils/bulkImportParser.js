import ExcelJS from "exceljs";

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
    return parseCsvBuffer(buffer);
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) return [];

  const headerRow = sheet.getRow(1);
  const headers = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colIdx) => {
    headers[colIdx] = resolveFieldName(formatCellValue(cell.value));
  });

  const rows = [];
  for (let r = 2; r <= sheet.rowCount; r += 1) {
    const row = sheet.getRow(r);
    const obj = {};
    let hasData = false;

    for (let c = 1; c < headers.length; c += 1) {
      const field = headers[c];
      if (!field) continue;
      const value = formatCellValue(row.getCell(c).value);
      if (value) hasData = true;
      obj[field] = value;
    }
    if (hasData) rows.push(obj);
  }
  return rows;
}

export async function buildBulkTemplateXlsxBuffer() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Students");
  sheet.columns = [
    { header: "name", key: "name", width: 24 },
    { header: "apaarId", key: "apaarId", width: 16 },
    { header: "email", key: "email", width: 28 },
    { header: "enrollmentNo", key: "enrollmentNo", width: 20 },
    { header: "dob", key: "dob", width: 14 },
    { header: "course", key: "course", width: 14 },
    { header: "branch", key: "branch", width: 30 },
    { header: "admissionYear", key: "admissionYear", width: 15 },
  ];
  sheet.addRow({
    name: "Nandini Kulkarni",
    apaarId: "901234560101",
    email: "nandini.k@college.edu.in",
    enrollmentNo: "INST/2025/001",
    dob: "2004-06-14",
    course: "B.Tech",
    branch: "Computer Science & Engineering",
    admissionYear: 2025,
  });
  sheet.addRow({
    name: "Karthik Nair",
    apaarId: "901234560102",
    email: "karthik.n@college.edu.in",
    enrollmentNo: "INST/2025/002",
    dob: "2004-11-03",
    course: "B.Tech",
    branch: "Electronics & Communication",
    admissionYear: 2025,
  });
  return workbook.xlsx.writeBuffer();
}
