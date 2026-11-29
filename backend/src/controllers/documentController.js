const crypto = require("crypto");
const { q, one, run } = require("../db");
const clock = require("../utils/clock");
const { fail } = require("../utils/http");
const { LEVEL, withAccess, VISIBLE, vis, load } = require("../services/permissions");
const { checkFile, saveVersion, sendFile } = require("../services/files");

async function list(req, res) {
  const docs = await q(`SELECT d.*, u.email owner FROM documents d JOIN users u ON u.id=d.owner_id
    WHERE d.deleted_at IS NULL AND ${VISIBLE} AND d.name ILIKE ? ORDER BY d.created_at DESC`, ...vis(req.user), `%${req.query.q || ""}%`);
  res.json(await withAccess(req.user, docs));
}

async function create(req, res) {
  if (req.user.role === "viewer") return fail(res, 403, "Viewers cannot upload");
  const err = checkFile(req.file);
  if (err) return fail(res, 400, err);
  const id = crypto.randomUUID();
  await saveVersion(id, req.file, req.user.id, true);
  res.json({ id });
}

async function get(req, res) {
  const doc = await load(req, res, "view");
  if (!doc) return;
  doc.versions = await q(`SELECT v.num, v.name, v.size, v.created_at, u.email uploaded_by FROM versions v
    JOIN users u ON u.id=v.uploaded_by WHERE doc_id=? ORDER BY num DESC`, doc.id);
  if (LEVEL[doc.access] >= 2)
    doc.shares = await q(`SELECT s.id, s.level, u.email, t.name team FROM shares s LEFT JOIN users u ON u.id=s.user_id
      LEFT JOIN teams t ON t.id=s.team_id WHERE s.doc_id=?`, doc.id);
  if (doc.access === "owner")
    doc.links = await q("SELECT id, expires_at FROM links WHERE doc_id=? AND revoked=0 AND expires_at>?", doc.id, clock.now());
  res.json(doc);
}

async function addVersion(req, res) {
  const doc = await load(req, res, "edit");
  if (!doc) return;
  const err = checkFile(req.file);
  if (err) return fail(res, 400, err);
  await saveVersion(doc.id, req.file, req.user.id, false);
  res.json({ ok: true });
}

async function downloadVersion(req, res) {
  const doc = await load(req, res, "view");
  if (!doc) return;
  const v = await one("SELECT * FROM versions WHERE doc_id=? AND num=?", doc.id, req.params.num);
  if (!v) return fail(res, 404, "Version not found");
  sendFile(res, v, false);
}

async function share(req, res) {
  const doc = await load(req, res, "edit");
  if (!doc) return;
  const { target, level } = req.body || {};
  if (!["view", "edit"].includes(level)) return fail(res, 400, "Invalid access level");
  if (doc.access === "edit" && level !== "view") return fail(res, 403, "Editors can only grant view access");
  const u = await one("SELECT id FROM users WHERE email=?", target || "");
  const t = !u && (await one("SELECT id FROM teams WHERE name=?", target || ""));
  if (!u && !t) return fail(res, 404, "No user or team with that name");
  await run("INSERT INTO shares(doc_id, user_id, team_id, level) VALUES(?,?,?,?)", doc.id, u?.id ?? null, t?.id ?? null, level);
  res.json({ ok: true });
}

async function unshare(req, res) {
  if (!(await load(req, res, "owner"))) return;
  await run("DELETE FROM shares WHERE id=? AND doc_id=?", req.params.sid, req.params.id);
  res.json({ ok: true });
}

module.exports = { list, create, get, addVersion, downloadVersion, share, unshare };
