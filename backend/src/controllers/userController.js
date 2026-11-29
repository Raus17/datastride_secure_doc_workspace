const { q, one, run } = require("../db");
const { fail } = require("../utils/http");
const { audit } = require("../services/audit");
const { ROLES } = require("../config");

const list = async (req, res) => res.json(await q("SELECT id, email, role, created_at FROM users ORDER BY id"));

// Takes effect on the user's next request, because auth reads the role from the database.
async function updateRole(req, res) {
  const { role } = req.body || {};
  if (!ROLES.includes(role)) return fail(res, 400, "Invalid role");
  const u = await one("SELECT id, email, role FROM users WHERE id=?", req.params.id);
  if (!u) return fail(res, 404, "User not found");
  if (u.role === role) return res.json({ ok: true });
  if (u.role === "admin" && (await one("SELECT COUNT(*) c FROM users WHERE role='admin'")).c === 1)
    return fail(res, 400, "Cannot demote the last admin");
  await run("UPDATE users SET role=? WHERE id=?", role, u.id);
  await audit(req.user.id, "user.role", null, { userId: u.id, email: u.email, from: u.role, to: role });
  res.json({ ok: true });
}

// Everyone who is logged in can see who they could share with.
async function directory(req, res) {
  res.json({
    users: await q("SELECT id, email, role FROM users ORDER BY email"),
    // manager is shown when sharing: whoever manages a group decides who receives what's shared with it
    groups: await q("SELECT g.id, g.name, u.email manager FROM groups g LEFT JOIN users u ON u.id=g.created_by ORDER BY g.name"),
  });
}

module.exports = { list, updateRole, directory };
