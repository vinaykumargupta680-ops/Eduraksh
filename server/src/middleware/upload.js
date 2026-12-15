import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { env } from "../config/env.js";
import { ALLOWED_DOC_MIME_TYPES } from "../utils/apaar.js";
import { HttpError } from "../utils/httpError.js";

const EXTENSION_BY_MIME = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
};

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    fs.mkdirSync(env.uploadDir, { recursive: true });
    cb(null, env.uploadDir);
  },
  filename(_req, file, cb) {
    const ext =
      EXTENSION_BY_MIME[file.mimetype] ||
      path.extname(file.originalname || "").toLowerCase() ||
      ".bin";
    const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_DOC_MIME_TYPES.has(file.mimetype)) {
      return cb(new HttpError(400, "Only PDF, JPG, or PNG files are allowed"));
    }
    return cb(null, true);
  },
});

/**
 * Supports both multipart/form-data file uploads via Multer and existing JSON dataUrl payloads.
 */
export const handleDocumentUpload = (req, res, next) => {
  if (!req.is("multipart/form-data")) {
    return next();
  }

  return upload.single("file")(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(new HttpError(400, "File size exceeds the 5 MB limit"));
      }
      return next(new HttpError(400, err.message));
    }
    return next(err);
  });
};

const SPREADSHEET_EXTS = new Set([".csv", ".xlsx"]);

const spreadsheetUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!SPREADSHEET_EXTS.has(ext)) {
      return cb(
        new HttpError(
          400,
          "Only .csv or .xlsx Excel workbooks are supported for bulk import"
        )
      );
    }
    return cb(null, true);
  },
});

export const handleSpreadsheetUpload = (req, res, next) =>
  spreadsheetUpload.single("file")(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return next(new HttpError(400, "Spreadsheet size exceeds the 5 MB limit"));
    }
    return next(err);
  });
