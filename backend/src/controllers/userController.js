const { q, one, run } = require("../db");
const { fail } = require("../utils/http");
const { ROLES } = require("../config");

const list = async (req, res) => res.json(await q("SELECT id, email, role FROM users ORDER BY id"));

async function updateRole(req, res) {
  const { role } = req.body || {};
  if (!ROLES.includes(role)) return fail(res, 400, "Invalid role");
  const u = await one("SELECT role FROM users WHERE id=?", req.params.id);
  if (!u) return fail(res, 404, "User not found");
  if (u.role === "admin" && role !== "admin" && (await one("SELECT COUNT(*) c FROM users WHERE role='admin'")).c === 1)
    return fail(res, 400, "Cannot demote the last admin");
  await run("UPDATE users SET role=? WHERE id=?", role, req.params.id);
  res.json({ ok: true });
}

module.exports = { list, updateRole };
