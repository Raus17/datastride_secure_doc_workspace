const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { one } = require("../db");
const { fail } = require("../utils/http");
const { SECRET, TOKEN_TTL } = require("../config");

const sign = (id) => jwt.sign({ id }, SECRET, { expiresIn: TOKEN_TTL });

async function register(req, res) {
  const { email, password } = req.body || {};
  if (!email || !password || password.length < 6) return fail(res, 400, "Email and password (min 6 chars) required");
  if (await one("SELECT 1 FROM users WHERE email=?", email)) return fail(res, 409, "Email already registered");
  const role = (await one("SELECT COUNT(*) c FROM users")).c ? "editor" : "admin"; // first user is admin
  const { id } = await one("INSERT INTO users(email, password, role) VALUES(?,?,?) RETURNING id", email, await bcrypt.hash(password, 10), role);
  res.json({ token: sign(id), user: { id, email, role } });
}

async function login(req, res) {
  const { email, password } = req.body || {};
  const u = await one("SELECT * FROM users WHERE email=?", email || "");
  if (!u || !(await bcrypt.compare(password || "", u.password))) return fail(res, 401, "Invalid email or password");
  res.json({ token: sign(u.id), user: { id: u.id, email: u.email, role: u.role } });
}

const me = (req, res) => res.json(req.user);

module.exports = { register, login, me };
