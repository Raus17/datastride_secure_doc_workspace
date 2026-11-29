const { q, one, run } = require("../db");
const clock = require("../utils/clock");
const { fail } = require("../utils/http");
const { audit } = require("../services/audit");

async function list(req, res) {
  res.json(await q(`SELECT g.id, g.name, g.created_at,
    (SELECT COALESCE(json_agg(json_build_object('id', u.id, 'email', u.email, 'role', u.role) ORDER BY u.email), '[]')
      FROM group_members m JOIN users u ON u.id=m.user_id WHERE m.group_id=g.id) members
    FROM groups g ORDER BY g.name`));
}

const nameOf = (req) => String(req.body?.name || "").trim();

async function create(req, res) {
  const name = nameOf(req);
  if (!name) return fail(res, 400, "Group name required");
  if (await one("SELECT 1 FROM groups WHERE lower(name)=lower(?)", name)) return fail(res, 409, "A group with that name already exists");
  const { id } = await one("INSERT INTO groups(name, created_at) VALUES(?,?) RETURNING id", name, clock.now());
  await audit(req.user.id, "group.create", null, { groupId: id, name });
  res.json({ id });
}

async function rename(req, res) {
  const name = nameOf(req);
  if (!name) return fail(res, 400, "Group name required");
  const g = await one("SELECT * FROM groups WHERE id=?", req.params.id);
  if (!g) return fail(res, 404, "Group not found");
  if (await one("SELECT 1 FROM groups WHERE lower(name)=lower(?) AND id<>?", name, g.id)) return fail(res, 409, "A group with that name already exists");
  await run("UPDATE groups SET name=? WHERE id=?", name, g.id);
  await audit(req.user.id, "group.rename", null, { groupId: g.id, from: g.name, to: name });
  res.json({ ok: true });
}

// Members and the group's shares are removed with it (ON DELETE CASCADE), so access ends at once.
async function remove(req, res) {
  const g = await one("SELECT * FROM groups WHERE id=?", req.params.id);
  if (!g) return fail(res, 404, "Group not found");
  await run("DELETE FROM groups WHERE id=?", g.id);
  await audit(req.user.id, "group.delete", null, { groupId: g.id, name: g.name });
  res.json({ ok: true });
}

async function addMember(req, res) {
  const g = await one("SELECT * FROM groups WHERE id=?", req.params.id);
  if (!g) return fail(res, 404, "Group not found");
  const { userId, email } = req.body || {};
  const u = userId
    ? await one("SELECT id, email FROM users WHERE id=?", userId)
    : await one("SELECT id, email FROM users WHERE email=?", String(email || "").trim().toLowerCase());
  if (!u) return fail(res, 404, "User not found");
  await run("INSERT INTO group_members(group_id, user_id) VALUES(?,?) ON CONFLICT DO NOTHING", g.id, u.id);
  await audit(req.user.id, "group.member_add", null, { groupId: g.id, group: g.name, userId: u.id, email: u.email });
  res.json({ ok: true });
}

// Access through the group ends on the user's next request, since access is computed live.
async function removeMember(req, res) {
  const { rowCount } = await run("DELETE FROM group_members WHERE group_id=? AND user_id=?", req.params.id, req.params.uid);
  if (!rowCount) return fail(res, 404, "That user is not in this group");
  await audit(req.user.id, "group.member_remove", null, { groupId: Number(req.params.id), userId: Number(req.params.uid) });
  res.json({ ok: true });
}

module.exports = { list, create, rename, remove, addMember, removeMember };
