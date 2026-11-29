const { q, one, run } = require("../db");
const { fail } = require("../utils/http");

async function list(req, res) {
  res.json(await q(`SELECT t.id, t.name, (SELECT COALESCE(json_agg(json_build_object('id', u.id, 'email', u.email)), '[]')
    FROM team_members m JOIN users u ON u.id=m.user_id WHERE m.team_id=t.id) members FROM teams t ORDER BY t.id`));
}

async function create(req, res) {
  const name = req.body?.name?.trim();
  if (!name) return fail(res, 400, "Team name required");
  if (await one("SELECT 1 FROM teams WHERE name=?", name)) return fail(res, 409, "Team already exists");
  await run("INSERT INTO teams(name) VALUES(?)", name);
  res.json({ ok: true });
}

async function addMember(req, res) {
  const u = await one("SELECT id FROM users WHERE email=?", req.body?.email || "");
  if (!u) return fail(res, 404, "User not found");
  await run("INSERT INTO team_members(team_id, user_id) VALUES(?,?) ON CONFLICT DO NOTHING", req.params.id, u.id);
  res.json({ ok: true });
}

async function removeMember(req, res) {
  await run("DELETE FROM team_members WHERE team_id=? AND user_id=?", req.params.id, req.params.uid);
  res.json({ ok: true });
}

module.exports = { list, create, addMember, removeMember };
