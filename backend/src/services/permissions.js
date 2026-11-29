// The ONE place document access is decided. Always computed live from the database,
// never cached in the token, so role and group changes apply on the next request.
const { one } = require("../db");
const clock = require("../utils/clock");
const { fail } = require("../utils/http");
const { TRASH_RETENTION } = require("../config");

const LEVEL = { view: 1, edit: 2, owner: 3 };

// Owner or admin → owner. Otherwise the most generous of all direct and group grants,
// capped at view for the viewer role.
async function access(user, doc) {
  if (!doc) return null;
  if (user.role === "admin" || doc.owner_id === user.id) return "owner";
  const g = await one(`SELECT MAX(CASE level WHEN 'edit' THEN 2 ELSE 1 END) r FROM shares WHERE document_id=?
    AND (user_id=? OR group_id IN (SELECT group_id FROM group_members WHERE user_id=?))`, doc.id, user.id, user.id);
  if (!g?.r) return null;
  return g.r === 2 && user.role !== "viewer" ? "edit" : "view";
}

// Adds the user's access level to each document in a list.
const withAccess = (user, docs) => Promise.all(docs.map(async (d) => ({ ...d, access: await access(user, d) })));

// SQL filter so lists, search and counts never include hidden documents.
// Every query that lists or counts documents must use it.
const VISIBLE = `(? = 'admin' OR d.owner_id = ? OR EXISTS (SELECT 1 FROM shares s WHERE s.document_id = d.id
  AND (s.user_id = ? OR s.group_id IN (SELECT group_id FROM group_members WHERE user_id = ?))))`;
const vis = (u) => [u.role, u.id, u.id, u.id];

// Documents in the trash longer than the retention period are treated as gone,
// even if the purge job hasn't run yet.
const expired = (doc) => doc.deleted_at && doc.deleted_at < clock.now() - TRASH_RETENTION;

// Loads the document in req.params.id and checks the user has at least `need` access.
// No access → 404 (not 403) so a document's existence isn't revealed.
// On failure it sends the error response and returns null.
async function load(req, res, need, { allowTrashed = false } = {}) {
  const doc = await one("SELECT * FROM documents WHERE id=?", req.params.id);
  const a = await access(req.user, doc);
  if (!a || expired(doc)) return fail(res, 404, "Document not found");
  if (doc.deleted_at && a !== "owner" && !allowTrashed) return fail(res, 410, "This document is in the trash");
  if (LEVEL[a] < LEVEL[need]) return fail(res, 403, "You don't have permission for this");
  doc.access = a;
  return doc;
}

module.exports = { LEVEL, access, withAccess, VISIBLE, vis, expired, load };
