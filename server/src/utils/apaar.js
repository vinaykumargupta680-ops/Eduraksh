import crypto from "node:crypto";

export const isValidApaar = (id) => /^\d{12}$/.test(String(id || "").trim());

export const maskApaarId = (id) => {
  const raw = String(id || "").trim();
  if (/^X{4}-X{4}-\d{4}$/i.test(raw)) return raw.toUpperCase();
  const clean = raw.replace(/\D/g, "");
  if (clean.length !== 12) return "XXXX-XXXX-XXXX";
  return `XXXX-XXXX-${clean.slice(-4)}`;
};

export const maskVerificationToken = (token) => {
  const clean = String(token || "").trim();
  if (!clean) return "none";
  if (clean.length <= 10) return `${clean.slice(0, 3)}***`;
  return `${clean.slice(0, 7)}...${clean.slice(-4)}`;
};

const HISTORICAL_QR_TOKEN_RE =
  /(?:er-[A-Za-z0-9_-]{12,}|er-[a-z0-9]{4,12}-[a-f0-9]{6,16}|demo-valid-token|verify-priya-2026)/g;

export const sanitizeHistoricalTokenText = (value) => {
  if (!value) return value === "" ? "" : value;
  return String(value).replace(HISTORICAL_QR_TOKEN_RE, (matched) =>
    maskVerificationToken(matched)
  );
};

export const sanitizeDownloadFilename = (name, fallback = "document") => {
  const base = String(name || fallback)
    .split(/[\\/]/)
    .pop()
    .replace(/[\r\n";<>\\]/g, "_")
    .replace(/[^\w.\- ()]/g, "_")
    .trim();
  return (base || fallback).slice(0, 120);
};

export const DEFAULT_GRADE_SCALE = [
  { grade: "O", minMarks: 90, points: 10 },
  { grade: "A+", minMarks: 80, points: 9 },
  { grade: "A", minMarks: 70, points: 8 },
  { grade: "B+", minMarks: 60, points: 7 },
  { grade: "B", minMarks: 50, points: 6 },
  { grade: "C", minMarks: 45, points: 5 },
  { grade: "D", minMarks: 40, points: 4 },
  { grade: "F", minMarks: 0, points: 0 },
];

export const DEFAULT_GRADING_CONFIG = {
  scale: 10,
  method: "percentage_direct",
  cgpaMethod: "credit_weighted",
  passMarks: 40,
  gradeScale: DEFAULT_GRADE_SCALE,
};

export const VALID_GRADES = ["O", "A+", "A", "B+", "B", "C", "D", "P", "F"];

export function normalizeGradingConfig(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const scale = Number(src.scale) === 4 ? 4 : 10;
  const method =
    src.method === "grade_points" ? "grade_points" : "percentage_direct";
  const cgpaMethod =
    src.cgpaMethod === "simple_average" ? "simple_average" : "credit_weighted";
  const passRaw = Number(src.passMarks);
  const passMarks =
    Number.isFinite(passRaw) && passRaw >= 1 && passRaw <= 95 ? passRaw : 40;

  let gradeScale = DEFAULT_GRADE_SCALE.map((band) => ({
    ...band,
    points: scale === 4 ? Number(((band.points / 10) * 4).toFixed(2)) : band.points,
  }));

  if (Array.isArray(src.gradeScale) && src.gradeScale.length > 0) {
    const cleaned = src.gradeScale
      .map((item) => ({
        grade: String(item?.grade || "").trim().toUpperCase(),
        minMarks: Number(item?.minMarks),
        points: Number(item?.points),
      }))
      .filter(
        (item) =>
          VALID_GRADES.includes(item.grade) &&
          Number.isFinite(item.minMarks) &&
          Number.isFinite(item.points)
      )
      .sort((a, b) => b.minMarks - a.minMarks);
    if (cleaned.length > 0) gradeScale = cleaned;
  }

  return { scale, method, cgpaMethod, passMarks, gradeScale };
}

export const deriveGrade = (marks, gradingConfig = null) => {
  const num = Number(marks);
  if (Number.isNaN(num)) return "B";
  const cfg = normalizeGradingConfig(gradingConfig);
  const passingBand = cfg.gradeScale.find(
    (band) => band.grade !== "F" && num >= band.minMarks && num >= cfg.passMarks
  );
  if (passingBand) return passingBand.grade;
  if (num >= cfg.passMarks) return "P";
  return "F";
};

export const calculateSgpa = (marks, gradingConfig = null, explicitGrade = "") => {
  const num = Number(marks);
  const cfg = normalizeGradingConfig(gradingConfig);
  if (Number.isNaN(num)) return "0.00";
  if (cfg.method === "grade_points") {
    const targetGrade = explicitGrade
      ? String(explicitGrade).trim().toUpperCase()
      : deriveGrade(num, cfg);
    const band = cfg.gradeScale.find((b) => b.grade === targetGrade);
    if (band) {
      return Math.min(cfg.scale, Math.max(0, band.points)).toFixed(2);
    }
    if (targetGrade === "P") {
      return ((4 / 10) * cfg.scale).toFixed(2);
    }
  }
  const scaled = (Math.min(100, Math.max(0, num)) / 100) * cfg.scale;
  return scaled.toFixed(2);
};

export const deriveResult = (marks, grade, gradingConfig = null) => {
  if (String(grade || "").trim().toUpperCase() === "F") return "Fail";
  const num = Number(marks);
  if (Number.isNaN(num)) return "Pending";
  const cfg = normalizeGradingConfig(gradingConfig);
  return num >= cfg.passMarks ? "Pass" : "Fail";
};

export const calculateCgpa = (records = [], gradingConfig = null) => {
  if (!Array.isArray(records) || records.length === 0) return "0.00";
  const cfg = normalizeGradingConfig(gradingConfig);
  const valid = records.filter((r) => Number.isFinite(Number(r?.sgpa)));
  if (valid.length === 0) return "0.00";
  if (cfg.cgpaMethod === "simple_average") {
    const sum = valid.reduce((acc, r) => acc + Number(r.sgpa || 0), 0);
    return (sum / valid.length).toFixed(2);
  }
  let weightedSum = 0;
  let totalCredits = 0;
  for (const r of valid) {
    const cr = Number(r.credits || 0);
    if (cr > 0) {
      weightedSum += Number(r.sgpa || 0) * cr;
      totalCredits += cr;
    }
  }
  if (totalCredits > 0) {
    return (weightedSum / totalCredits).toFixed(2);
  }
  const sum = valid.reduce((acc, r) => acc + Number(r.sgpa || 0), 0);
  return (sum / valid.length).toFixed(2);
};

export const normalizeSemesterKey = (semester) =>
  String(semester || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

export const parseSubjectsInput = (raw) => {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item || "").trim()).filter(Boolean).slice(0, 20);
  }
  if (typeof raw === "string") {
    return raw
      .split(/[,\n]+/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 20);
  }
  return [];
};

export const ALLOWED_DOC_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/jpg",
]);

export const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());

export const createId = (prefix) =>
  `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;

export const formatBytesLabel = (bytes) => {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
};
