require("dotenv").config();

const PROD = process.env.NODE_ENV === "production";
if (PROD && !process.env.JWT_SECRET) throw new Error("JWT_SECRET must be set in production");

module.exports = {
  PORT: process.env.PORT || 5000,
  SECRET: process.env.JWT_SECRET || "dev-secret",
  CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:5173",
  FILES_DIR: process.env.FILES_DIR || "C:\\docshare-files",
  DATABASE_URL: process.env.DATABASE_URL, // optional; otherwise the PG* variables are used
  TOKEN_TTL: "1d",
  TRASH_RETENTION: 7 * 864e5, // one week
  ORPHAN_MIN_AGE: 3600e3, // files without a version row are removed after an hour
  MAX_FILE_SIZE: 5 * 1024 * 1024,
  MAX_LINK_MINUTES: 30 * 24 * 60,
  ALLOWED_TYPES: { ".pdf": "application/pdf", ".csv": "text/csv", ".txt": "text/plain" },
  ROLES: ["admin", "editor", "viewer"],
};
