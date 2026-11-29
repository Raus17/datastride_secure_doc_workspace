const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { one } = require("../db");
const clock = require("../utils/clock");
const { fail } = require("../utils/http");
const { audit } = require("../services/audit");
const { SECRET, TOKEN_TTL } = require("../config");

// The token only carries the user id. Role is read from the database on every request.
const sign = (id) => jwt.sign({ id }, SECRET, { expiresIn: TOKEN_TTL });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function register(req, res) {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!EMAIL.test(email)) return fail(res, 400, "Enter a valid email address");
  if (password.length < 6) return fail(res, 400, "Password must be at least 6 characters");
  if (await one("SELECT 1 FROM users WHERE email=?", email)) return fail(res, 409, "Email already registered");
  const role = (await one("SELECT COUNT(*) c FROM users")).c ? "editor" : "admin"; // first user is admin
  const { id } = await one("INSERT INTO users(email, password, role, created_at) VALUES(?,?,?,?) RETURNING id",
    email, await bcrypt.hash(password, 10), role, clock.now());
  await audit(id, "user.register", null, { email, role });
  res.json({ token: sign(id), user: { id, email, role } });
}

async function login(req, res) {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const u = await one("SELECT * FROM users WHERE email=?", email);
  if (!u || !(await bcrypt.compare(String(req.body?.password || ""), u.password))) return fail(res, 401, "Invalid email or password");
  res.json({ token: sign(u.id), user: { id: u.id, email: u.email, role: u.role } });
}

const me = (req, res) => res.json(req.user);

module.exports = { register, login, me };
