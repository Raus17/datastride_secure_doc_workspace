require("dotenv").config();

module.exports = {
  PORT: process.env.PORT || 5000,
  SECRET: process.env.JWT_SECRET || "dev-secret",
  FILES_DIR: process.env.FILES_DIR || "C:\\docshare-files",
  DATABASE_URL: process.env.DATABASE_URL, // optional; otherwise the PG* variables are used
  TOKEN_TTL: "1d",
  TRASH_RETENTION: 7 * 864e5, // one week
  MAX_FILE_SIZE: 5 * 1024 * 1024,
  ALLOWED_TYPES: { ".pdf": "application/pdf", ".csv": "text/csv", ".txt": "text/plain" },
  ROLES: ["admin", "editor", "viewer"],
};
