const { fail } = require("../utils/http");

// Express needs all four arguments to treat this as an error handler.
module.exports = (err, req, res, next) => {
  if (err.code === "LIMIT_FILE_SIZE") return fail(res, 413, "File exceeds 5 MB limit");
  if (err.name === "MulterError") return fail(res, 400, `Upload failed: ${err.message}`);
  if (err.code === "22P02") return fail(res, 404, "Not found"); // Postgres: malformed id in the URL
  if (err.type === "entity.parse.failed") return fail(res, 400, "Invalid JSON");
  console.error(err);
  fail(res, 500, "Something went wrong");
};
