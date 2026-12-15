export const homeByRole = {
  student: "/student/dashboard",
  institute: "/institute/dashboard",
  admin: "/admin/dashboard",
};

export const isValidApaar = (id) => /^\d{12}$/.test(String(id || "").trim());

export const maskApaarId = (id) => {
  const raw = String(id || "").trim();
  if (/^X{4}-X{4}-\d{4}$/i.test(raw)) return raw.toUpperCase();
  const clean = raw.replace(/\D/g, "");
  if (clean.length !== 12) return "XXXX-XXXX-XXXX";
  return `XXXX-XXXX-${clean.slice(-4)}`;
};

export const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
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
