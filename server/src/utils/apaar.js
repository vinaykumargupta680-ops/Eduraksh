import crypto from "node:crypto";

export const isValidApaar = (id) => /^\d{12}$/.test(String(id || "").trim());

export const maskApaarId = (id) => {
  const raw = String(id || "").trim();
  if (/^X{4}-X{4}-\d{4}$/i.test(raw)) return raw.toUpperCase();
  const clean = raw.replace(/\D/g, "");
  if (clean.length !== 12) return "XXXX-XXXX-XXXX";
  return `XXXX-XXXX-${clean.slice(-4)}`;
};

export const calculateSgpa = (marks) => {
  const num = Number(marks);
  if (Number.isNaN(num)) return "0.00";
  return Math.min(10, Math.max(0, num / 10)).toFixed(2);
};

export const VALID_GRADES = ["O", "A+", "A", "B+", "B", "C", "D", "P", "F"];

export const deriveGrade = (marks) => {
  const num = Number(marks);
  if (Number.isNaN(num)) return "B";
  if (num >= 90) return "O";
  if (num >= 80) return "A+";
  if (num >= 70) return "A";
  if (num >= 60) return "B+";
  if (num >= 50) return "B";
  if (num >= 45) return "C";
  if (num >= 40) return "D";
  return "F";
};

export const deriveResult = (marks, grade) => {
  if (String(grade || "").trim().toUpperCase() === "F") return "Fail";
  const num = Number(marks);
  if (Number.isNaN(num)) return "Pending";
  return num >= 40 ? "Pass" : "Fail";
};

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
