const { q, run } = require("../db");
const clock = require("../utils/clock");
const { withAccess, VISIBLE, vis, load } = require("../services/permissions");
const { removeDoc } = require("../services/files");
const { TRASH_RETENTION } = require("../config");

// Soft delete: the document moves to trash and is purged after the retention period.
async function moveToTrash(req, res) {
  if (!(await load(req, res, "owner"))) return;
  await run("UPDATE documents SET deleted_at=?, deleted_by=? WHERE id=?", clock.now(), req.user.id, req.params.id);
  res.json({ ok: true });
}

async function restore(req, res) {
  if (!(await load(req, res, "owner"))) return;
  await run("UPDATE documents SET deleted_at=NULL, deleted_by=NULL WHERE id=?", req.params.id);
  res.json({ ok: true });
}

async function deletePermanently(req, res) {
  if (!(await load(req, res, "owner"))) return;
  await removeDoc(req.params.id);
  res.json({ ok: true });
}

async function list(req, res) {
  const docs = await q(`SELECT d.id, d.name, d.owner_id, d.deleted_at, u.email deleted_by FROM documents d
    JOIN users u ON u.id=d.deleted_by WHERE d.deleted_at > ? AND ${VISIBLE}`, clock.now() - TRASH_RETENTION, ...vis(req.user));
  res.json(await withAccess(req.user, docs));
}

module.exports = { moveToTrash, restore, deletePermanently, list };
