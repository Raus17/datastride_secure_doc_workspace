const crypto = require("crypto");
const { q, one, run } = require("../db");
const clock = require("../utils/clock");
const { fail } = require("../utils/http");
const { audit } = require("../services/audit");
const { LEVEL, withAccess, VISIBLE, vis, load } = require("../services/permissions");
const { checkFile, saveVersion, sendFile } = require("../services/files");
const { TRASH_RETENTION } = require("../config");

const SCOPES = {
  all: "TRUE",
  mine: "d.owner_id = ?",
  shared: "d.owner_id <> ?",
};

// Lists and search apply the visibility filter inside SQL, never after fetching.
async function list(req, res) {
  const scope = SCOPES[req.query.scope] ? req.query.scope : "all";
  const scopeArgs = scope === "all" ? [] : [req.user.id];
  const docs = await q(`SELECT d.id, d.name, d.type, d.size, d.owner_id, d.created_at, d.updated_at, u.email owner,
      (SELECT COUNT(*) FROM shares s WHERE s.document_id=d.id) share_count
    FROM documents d JOIN users u ON u.id=d.owner_id
    WHERE d.deleted_at IS NULL AND ${VISIBLE} AND ${SCOPES[scope]} AND d.name ILIKE ?
    ORDER BY d.updated_at DESC`, ...vis(req.user), ...scopeArgs, `%${req.query.q || ""}%`);
  res.json(await withAccess(req.user, docs));
}

// Counts use exactly the same visibility filter as the lists.
async function stats(req, res) {
  const v = vis(req.user);
  const c = await one(`SELECT
      COUNT(*) FILTER (WHERE d.deleted_at IS NULL) "all",
      COUNT(*) FILTER (WHERE d.deleted_at IS NULL AND d.owner_id = ?) mine,
      COUNT(*) FILTER (WHERE d.deleted_at IS NULL AND d.owner_id <> ?) shared,
      COUNT(*) FILTER (WHERE d.deleted_at > ?) trash
    FROM documents d WHERE ${VISIBLE}`, req.user.id, req.user.id, clock.now() - TRASH_RETENTION, ...v);
  res.json(c);
}

async function create(req, res) {
  if (req.user.role === "viewer") return fail(res, 403, "Viewers cannot upload documents");
  const err = checkFile(req.file);
  if (err) return fail(res, 400, err);
  const id = crypto.randomUUID();
  await saveVersion(id, req.file, req.user.id, true);
  await audit(req.user.id, "document.upload", id, { name: req.file.originalname, size: req.file.size });
  res.status(201).json({ id });
}

async function get(req, res) {
  const doc = await load(req, res, "view");
  if (!doc) return;
  doc.owner = (await one("SELECT email FROM users WHERE id=?", doc.owner_id))?.email;
  doc.versions = await q(`SELECT v.num, v.name, v.size, v.checksum, v.uploaded_at, u.email uploaded_by
    FROM document_versions v LEFT JOIN users u ON u.id=v.uploaded_by WHERE document_id=? ORDER BY num DESC`, doc.id);
  if (LEVEL[doc.access] >= LEVEL.edit)
    doc.shares = await q(`SELECT s.id, s.level, s.user_id, u.email, s.group_id, g.name group_name, s.created_at, gb.email granted_by
      FROM shares s LEFT JOIN users u ON u.id=s.user_id LEFT JOIN groups g ON g.id=s.group_id
      LEFT JOIN users gb ON gb.id=s.granted_by WHERE s.document_id=? ORDER BY s.created_at`, doc.id);
  if (doc.access === "owner")
    doc.links = await q(`SELECT l.id, l.created_at, l.expires_at, u.email created_by FROM share_links l
      LEFT JOIN users u ON u.id=l.created_by WHERE document_id=? AND revoked_at IS NULL AND expires_at>? ORDER BY l.expires_at`,
      doc.id, clock.now());
  res.json(doc);
}

async function addVersion(req, res) {
  const doc = await load(req, res, "edit");
  if (!doc) return;
  const err = checkFile(req.file);
  if (err) return fail(res, 400, err);
  const num = await saveVersion(doc.id, req.file, req.user.id, false);
  await audit(req.user.id, "document.version", doc.id, { num, name: req.file.originalname, size: req.file.size });
  res.status(201).json({ num });
}

// ?inline=1 lets the app preview the file instead of downloading it.
async function downloadVersion(req, res) {
  const doc = await load(req, res, "view");
  if (!doc) return;
  const v = await one("SELECT * FROM document_versions WHERE document_id=? AND num=?", doc.id, req.params.num);
  if (!v) return fail(res, 404, "Version not found");
  sendFile(res, v, req.query.inline === "1");
}

// Grants (or updates) access for one user or group. One grant per grantee per document.
async function share(req, res) {
  const doc = await load(req, res, "edit");
  if (!doc) return;
  const { userId, groupId, level } = req.body || {};
  if (!["view", "edit"].includes(level)) return fail(res, 400, "Access level must be view or edit");
  if (doc.access === "edit" && level !== "view") return fail(res, 403, "Editors can only grant view access");

  let grantee;
  if (userId) {
    grantee = await one("SELECT id, email FROM users WHERE id=?", userId);
    if (grantee?.id === doc.owner_id) return fail(res, 400, "The owner already has full access");
  } else if (groupId) {
    grantee = await one("SELECT id, name FROM groups WHERE id=?", groupId);
  }
  if (!grantee) return fail(res, 404, userId ? "User not found" : "Group not found");

  const col = userId ? "user_id" : "group_id";
  const existing = await one(`SELECT id, level FROM shares WHERE document_id=? AND ${col}=?`, doc.id, grantee.id);
  if (existing && doc.access !== "owner") return fail(res, 403, "Only the owner can change existing access");

  await run(`INSERT INTO shares(document_id, ${col}, level, granted_by, created_at) VALUES(?,?,?,?,?)
    ON CONFLICT (document_id, ${col}) DO UPDATE SET level=EXCLUDED.level, granted_by=EXCLUDED.granted_by`,
    doc.id, grantee.id, level, req.user.id, clock.now());
  await audit(req.user.id, existing ? "share.update" : "share.add", doc.id,
    { [userId ? "user" : "group"]: grantee.email || grantee.name, level });
  res.json({ ok: true });
}

async function updateShare(req, res) {
  if (!(await load(req, res, "owner"))) return;
  const { level } = req.body || {};
  if (!["view", "edit"].includes(level)) return fail(res, 400, "Access level must be view or edit");
  const { rowCount } = await run("UPDATE shares SET level=?, granted_by=? WHERE id=? AND document_id=?", level, req.user.id, req.params.sid, req.params.id);
  if (!rowCount) return fail(res, 404, "Share not found");
  await audit(req.user.id, "share.update", req.params.id, { shareId: Number(req.params.sid), level });
  res.json({ ok: true });
}

async function unshare(req, res) {
  if (!(await load(req, res, "owner"))) return;
  const { rowCount } = await run("DELETE FROM shares WHERE id=? AND document_id=?", req.params.sid, req.params.id);
  if (!rowCount) return fail(res, 404, "Share not found");
  await audit(req.user.id, "share.remove", req.params.id, { shareId: Number(req.params.sid) });
  res.json({ ok: true });
}

module.exports = { list, stats, create, get, addVersion, downloadVersion, share, updateShare, unshare };
