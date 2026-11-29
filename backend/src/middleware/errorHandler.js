const { fail } = require("../utils/http");

// Express needs all four arguments to treat this as an error handler.
module.exports = (err, req, res, next) => {
  if (err.code === "LIMIT_FILE_SIZE") return fail(res, 413, "File exceeds 5 MB limit");
  if (err.code === "22P02") return fail(res, 404, "Not found"); // Postgres: non-numeric id in the URL
  fail(res, 500, err.message);
};
