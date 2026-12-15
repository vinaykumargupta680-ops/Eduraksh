import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { Institution } from "../models/Institution.js";
import { Student } from "../models/Student.js";
import { User } from "../models/User.js";
import { HttpError } from "../utils/httpError.js";

export const buildSafeSessionUser = (user, institution = null) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  instituteId: user.instituteId || null,
  studentId: user.studentId || null,
  isDemo: Boolean(user.isDemo),
  ...(user.role === "institute"
    ? {
        institutionStatus: institution?.status || "pending",
        institutionName: institution?.name || "",
      }
    : {}),
});

export const signAuthToken = (user) =>
  jwt.sign(
    {
      sub: user.id,
      role: user.role,
      instituteId: user.instituteId || null,
      studentId: user.studentId || null,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

export async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) {
      throw new HttpError(401, "Authentication required");
    }
    const token = header.slice(7).trim();
    if (!token) {
      throw new HttpError(401, "Authentication token missing");
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      throw new HttpError(401, "Invalid or expired session token");
    }

    const user = await User.findOne({ id: payload.sub }).lean();
    if (!user) {
      throw new HttpError(401, "Session account no longer exists");
    }
    if (user.status === "Suspended") {
      throw new HttpError(
        403,
        "This account has been suspended by Platform Admin."
      );
    }

    let institution = null;
    if (user.role === "institute" && user.instituteId) {
      institution = await Institution.findOne({ id: user.instituteId })
        .select("id name status")
        .lean();
    }

    req.user = buildSafeSessionUser(user, institution);
    return next();
  } catch (err) {
    return next(err);
  }
}

export const requireRole = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new HttpError(401, "Authentication required"));
  }
  const effectiveRoles = new Set(allowedRoles);
  if (effectiveRoles.has("admin")) {
    effectiveRoles.add("aicte");
  }
  if (!effectiveRoles.has(req.user.role)) {
    return next(new HttpError(403, "Forbidden: insufficient role permissions"));
  }
  return next();
};

export const requireStudentAccess = ({
  allowInstitute = true,
  allowAdmin = true,
} = {}) => async (req, _res, next) => {
  try {
    const studentId = req.params.id || req.params.studentId;
    const user = req.user;
    if (!user) {
      throw new HttpError(401, "Authentication required");
    }

    if ((user.role === "admin" || user.role === "aicte") && allowAdmin) {
      return next();
    }

    if (user.role === "student") {
      if (user.studentId === studentId) {
        return next();
      }
      throw new HttpError(
        403,
        "Forbidden: you can only access your own student record"
      );
    }

    if (user.role === "institute" && allowInstitute) {
      const student = await Student.findOne({ id: studentId })
        .select("instituteId")
        .lean();
      if (!student) {
        throw new HttpError(404, "Student not found");
      }
      if (student.instituteId === user.instituteId) {
        return next();
      }
      throw new HttpError(
        403,
        "Forbidden: student does not belong to your institution"
      );
    }

    throw new HttpError(403, "Forbidden: insufficient role permissions");
  } catch (err) {
    return next(err);
  }
};

export const requireInstituteScope = () => (req, _res, next) => {
  const { instituteId } = req.params;
  const user = req.user;
  if (!user) {
    return next(new HttpError(401, "Authentication required"));
  }
  if (user.role === "admin" || user.role === "aicte") {
    return next();
  }
  if (user.role === "institute" && user.instituteId === instituteId) {
    return next();
  }
  return next(new HttpError(403, "Forbidden: outside your institution scope"));
};
