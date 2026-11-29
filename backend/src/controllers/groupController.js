const { q, one, run } = require("../db");
const clock = require("../utils/clock");
const { fail } = require("../utils/http");
const { audit } = require("../services/audit");

// Editors and admins can create groups. The creator manages the group; admins manage every group.
const canManage = (user, g) => user.role === "admin" || g.created_by === user.id;

// Loads the group in req.params.id and checks the user may manage it.
// On failure it sends the error response and returns null.
async function loadManaged(req, res) {
  const g = await one("SELECT * FROM groups WHERE id=?", req.params.id);
  if (!g) return fail(res, 404, "Group not found");
  if (!canManage(req.user, g)) return fail(res, 403, "Only the group's manager or an admin can change it");
  return g;
}

// Admins see every group; others see groups they manage or belong to.
async function list(req, res) {
  const admin = req.user.role === "admin";
  const groups = await q(`SELECT g.id, g.name, g.created_by, c.email manager, g.created_at,
    (SELECT COALESCE(json_agg(json_build_object('id', u.id, 'email', u.email, 'role', u.role) ORDER BY u.email), '[]')
      FROM group_members m JOIN users u ON u.id=m.user_id WHERE m.group_id=g.id) members
    FROM groups g LEFT JOIN users c ON c.id=g.created_by
    WHERE ? OR g.created_by=? OR EXISTS (SELECT 1 FROM group_members m WHERE m.group_id=g.id AND m.user_id=?)
    ORDER BY g.name`, admin, req.user.id, req.user.id);
  res.json(groups.map((g) => ({ ...g, can_manage: canManage(req.user, g) })));
}

const nameOf = (req) => String(req.body?.name || "").trim();

async function create(req, res) {
  if (req.user.role === "viewer") return fail(res, 403, "Viewers cannot create groups");
  const name = nameOf(req);
  if (!name) return fail(res, 400, "Group name required");
  if (name.length > 80) return fail(res, 400, "Group name is too long");
  if (await one("SELECT 1 FROM groups WHERE lower(name)=lower(?)", name)) return fail(res, 409, "A group with that name already exists");
  const { id } = await one("INSERT INTO groups(name, created_by, created_at) VALUES(?,?,?) RETURNING id", name, req.user.id, clock.now());
  // The creator is a member too, so documents shared with the group reach them.
  await run("INSERT INTO group_members(group_id, user_id) VALUES(?,?)", id, req.user.id);
  await audit(req.user.id, "group.create", null, { groupId: id, name });
  res.status(201).json({ id });
}

async function rename(req, res) {
  const name = nameOf(req);
  if (!name) return fail(res, 400, "Group name required");
  if (name.length > 80) return fail(res, 400, "Group name is too long");
  const g = await loadManaged(req, res);
  if (!g) return;
  if (await one("SELECT 1 FROM groups WHERE lower(name)=lower(?) AND id<>?", name, g.id)) return fail(res, 409, "A group with that name already exists");
  await run("UPDATE groups SET name=? WHERE id=?", name, g.id);
  await audit(req.user.id, "group.rename", null, { groupId: g.id, from: g.name, to: name });
  res.json({ ok: true });
}

// Members and the group's shares are removed with it (ON DELETE CASCADE), so access ends at once.
async function remove(req, res) {
  const g = await loadManaged(req, res);
  if (!g) return;
  await run("DELETE FROM groups WHERE id=?", g.id);
  await audit(req.user.id, "group.delete", null, { groupId: g.id, name: g.name });
  res.json({ ok: true });
}

async function addMember(req, res) {
  const g = await loadManaged(req, res);
  if (!g) return;
  const { userId, email } = req.body || {};
  const u = userId
    ? await one("SELECT id, email FROM users WHERE id=?", userId)
    : await one("SELECT id, email FROM users WHERE email=?", String(email || "").trim().toLowerCase());
  if (!u) return fail(res, 404, "User not found");
  await run("INSERT INTO group_members(group_id, user_id) VALUES(?,?) ON CONFLICT DO NOTHING", g.id, u.id);
  await audit(req.user.id, "group.member_add", null, { groupId: g.id, group: g.name, userId: u.id, email: u.email });
  res.json({ ok: true });
}

// Managers can remove anyone; any member can remove themselves (leave the group).
// Access through the group ends on the user's next request, since access is computed live.
async function removeMember(req, res) {
  const leaving = Number(req.params.uid) === req.user.id;
  const g = leaving ? await one("SELECT * FROM groups WHERE id=?", req.params.id) : await loadManaged(req, res);
  if (!g) return leaving ? fail(res, 404, "Group not found") : undefined;
  const { rowCount } = await run("DELETE FROM group_members WHERE group_id=? AND user_id=?", g.id, req.params.uid);
  if (!rowCount) return fail(res, 404, "That user is not in this group");
  await audit(req.user.id, leaving ? "group.leave" : "group.member_remove", null, { groupId: g.id, group: g.name, userId: Number(req.params.uid) });
  res.json({ ok: true });
}

module.exports = { list, create, rename, remove, addMember, removeMember };
