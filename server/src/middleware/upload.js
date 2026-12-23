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

const MAX_DOC_BYTES = 5 * 1024 * 1024;

export function validateDocumentMagicBytes(buffer, mimeType) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer || []);
  const cleanMime = String(mimeType || "").trim().toLowerCase();
  if (cleanMime === "application/pdf") {
    return (
      buf.length >= 5 &&
      buf[0] === 0x25 &&
      buf[1] === 0x50 &&
      buf[2] === 0x44 &&
      buf[3] === 0x46 &&
      buf[4] === 0x2d
    );
  }
  if (cleanMime === "image/png") {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (cleanMime === "image/jpeg" || cleanMime === "image/jpg") {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  return false;
}

export function validateAndDecodeDataUrl(dataUrl, declaredMimeType = "") {
  const raw = String(dataUrl || "").trim();
  const match = raw.match(
    /^data:(application\/pdf|image\/jpeg|image\/jpg|image\/png);base64,([A-Za-z0-9+/=\s]+)$/i
  );
  if (!match) {
    throw new HttpError(
      400,
      "Invalid base64 document payload. Only PDF, JPG, or PNG data URLs are supported."
    );
  }
  const embeddedMime = match[1].toLowerCase();
  const cleanDeclared = String(declaredMimeType || "").trim().toLowerCase();
  const normDeclared = cleanDeclared === "image/jpg" ? "image/jpeg" : cleanDeclared;
  const normEmbedded = embeddedMime === "image/jpg" ? "image/jpeg" : embeddedMime;
  if (cleanDeclared && normDeclared !== normEmbedded) {
    throw new HttpError(400, "Document MIME type does not match payload header.");
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (!buffer.length || buffer.length > MAX_DOC_BYTES) {
    throw new HttpError(400, "Document file must be non-empty and within the 5 MB limit.");
  }
  if (!validateDocumentMagicBytes(buffer, normEmbedded)) {
    throw new HttpError(
      400,
      "Uploaded file signature does not match PDF, JPG, or PNG format."
    );
  }
  return {
    mimeType: cleanDeclared || embeddedMime,
    buffer,
    sizeBytes: buffer.length,
  };
}

function readHeadBytesSync(filePath, length = 16) {
  const fd = fs.openSync(filePath, "r");
  try {
    const buf = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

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
    fileSize: MAX_DOC_BYTES, // 5 MB max
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_DOC_MIME_TYPES.has(file.mimetype)) {
      return cb(new HttpError(400, "Only PDF, JPG, or PNG files are allowed"));
    }
    return cb(null, true);
  },
});

/**
 * Supports both multipart/form-data file uploads via Multer and JSON dataUrl payloads.
 */
export const handleDocumentUpload = (req, res, next) => {
  if (!req.is("multipart/form-data")) {
    return next();
  }

  return upload.single("file")(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return next(new HttpError(400, "File size exceeds the 5 MB limit"));
        }
        return next(new HttpError(400, err.message));
      }
      return next(err);
    }
    if (req.file?.path) {
      try {
        const head = readHeadBytesSync(req.file.path, 16);
        if (!validateDocumentMagicBytes(head, req.file.mimetype)) {
          try {
            fs.unlinkSync(req.file.path);
          } catch {
            // ignore cleanup failure
          }
          return next(
            new HttpError(
              400,
              "Uploaded file content does not match PDF, JPG, or PNG signature"
            )
          );
        }
      } catch (readErr) {
        return next(readErr);
      }
    }
    return next();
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
    if (err) {
      if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return next(new HttpError(400, "Spreadsheet size exceeds the 5 MB limit"));
      }
      return next(err);
    }
    if (req.file?.buffer) {
      const ext = path.extname(req.file.originalname || "").toLowerCase();
      const buf = req.file.buffer;
      if (
        ext === ".xlsx" &&
        !(buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05))
      ) {
        return next(new HttpError(400, "Invalid .xlsx workbook file signature"));
      }
      if (
        ext === ".csv" &&
        buf.length >= 2 &&
        ((buf[0] === 0x4d && buf[1] === 0x5a) || (buf[0] === 0x7f && buf[1] === 0x45))
      ) {
        return next(new HttpError(400, "Binary executables are not permitted as CSV files"));
      }
    }
    return next();
  });
