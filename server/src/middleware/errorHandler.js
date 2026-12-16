import { HttpError } from "../utils/httpError.js";

export const notFoundHandler = (req, _res, next) => {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorHandler = (err, _req, res, _next) => {
  if (err?.name === "ValidationError") {
    const firstMsg = Object.values(err.errors || {})[0]?.message;
    return res.status(400).json({
      message: firstMsg || "Validation failed",
      status: 400,
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      message: "A record with this unique identifier already exists",
      status: 409,
    });
  }

  const status = Number(err?.status) || 500;
  const message =
    status >= 500 && process.env.NODE_ENV === "production"
      ? "Internal server error"
      : err?.message || "Unexpected server error";

  if (status >= 500) {
    console.error("[Eduraksh API Error]", err);
  }

  return res.status(status).json({
    message,
    status,
    ...(err?.code ? { code: err.code } : {}),
  });
};
