const jwt = require("jsonwebtoken");
const { SECRET } = require("../config");
const { one } = require("../db");
const { fail } = require("../utils/http");

async function auth(req, res, next) {
  let id;
  try {
    ({ id } = jwt.verify((req.headers.authorization || "").slice(7), SECRET));
  } catch {
    return fail(res, 401, "Please log in");
  }
  req.user = await one("SELECT id, email, role FROM users WHERE id=?", id); // live role on every request
  if (req.user) return next();
  fail(res, 401, "Please log in");
}

const admin = (req, res, next) => (req.user.role === "admin" ? next() : fail(res, 403, "Admins only"));

module.exports = { auth, admin };
