const { q, run } = require("../db");
const clock = require("../utils/clock");
const { fail } = require("../utils/http");
const { audit } = require("../services/audit");
const { withAccess, VISIBLE, vis, load } = require("../services/permissions");
const { removeDoc } = require("../services/files");
const { TRASH_RETENTION } = require("../config");

// Soft delete: only the flag changes, so versions and shares come back untouched on restore.
async function moveToTrash(req, res) {
  const doc = await load(req, res, "owner");
  if (!doc) return;
  if (doc.deleted_at) return fail(res, 400, "Document is already in the trash");
  await run("UPDATE documents SET deleted_at=?, deleted_by=? WHERE id=?", clock.now(), req.user.id, doc.id);
  await audit(req.user.id, "document.trash", doc.id, { name: doc.name });
  res.json({ ok: true });
}

async function restore(req, res) {
  const doc = await load(req, res, "owner");
  if (!doc) return;
  await run("UPDATE documents SET deleted_at=NULL, deleted_by=NULL WHERE id=?", doc.id);
  await audit(req.user.id, "document.restore", doc.id, { name: doc.name });
  res.json({ ok: true });
}

async function deletePermanently(req, res) {
  const doc = await load(req, res, "owner");
  if (!doc) return;
  await removeDoc(doc.id);
  await audit(req.user.id, "document.delete", doc.id, { name: doc.name });
  res.json({ ok: true });
}

// Owner/admin get restore and delete; users it was shared with only see that it was deleted.
// Anything past the retention period is hidden even if the purge job hasn't run yet.
async function list(req, res) {
  const docs = await q(`SELECT d.id, d.name, d.type, d.size, d.owner_id, o.email owner, d.deleted_at, u.email deleted_by,
      d.deleted_at + ? purge_at
    FROM documents d JOIN users o ON o.id=d.owner_id LEFT JOIN users u ON u.id=d.deleted_by
    WHERE d.deleted_at > ? AND ${VISIBLE} ORDER BY d.deleted_at DESC`,
    TRASH_RETENTION, clock.now() - TRASH_RETENTION, ...vis(req.user));
  res.json(await withAccess(req.user, docs));
}

module.exports = { moveToTrash, restore, deletePermanently, list };
