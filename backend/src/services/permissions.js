// The ONE place document access is decided.
const { one } = require("../db");
const clock = require("../utils/clock");
const { fail } = require("../utils/http");
const { TRASH_RETENTION } = require("../config");

const LEVEL = { view: 1, edit: 2, owner: 3 };

async function access(user, doc) {
  if (!doc) return null;
  if (user.role === "admin" || doc.owner_id === user.id) return "owner";
  const g = await one(`SELECT MAX(CASE level WHEN 'edit' THEN 2 ELSE 1 END) r FROM shares WHERE doc_id=?
    AND (user_id=? OR team_id IN (SELECT team_id FROM team_members WHERE user_id=?))`, doc.id, user.id, user.id);
  if (!g?.r) return null;
  return g.r === 2 && user.role !== "viewer" ? "edit" : "view"; // viewer role caps at view
}

// Adds the user's access level to each document in a list.
const withAccess = (user, docs) => Promise.all(docs.map(async (d) => ({ ...d, access: await access(user, d) })));

// SQL filter so lists/search never include hidden documents
const VISIBLE = `(? = 'admin' OR d.owner_id = ? OR EXISTS (SELECT 1 FROM shares s WHERE s.doc_id = d.id
  AND (s.user_id = ? OR s.team_id IN (SELECT team_id FROM team_members WHERE user_id = ?))))`;
const vis = (u) => [u.role, u.id, u.id, u.id];

// Loads the document in req.params.id and checks the user has at least `need` access.
// On failure it sends the error response and returns null.
async function load(req, res, need) {
  const doc = await one("SELECT * FROM documents WHERE id=?", req.params.id);
  const a = await access(req.user, doc);
  if (!a || (doc.deleted_at && doc.deleted_at < clock.now() - TRASH_RETENTION)) return fail(res, 404, "Document not found");
  if (doc.deleted_at && a !== "owner") return fail(res, 410, "Document is in trash");
  if (LEVEL[a] < LEVEL[need]) return fail(res, 403, "You don't have permission for this");
  doc.access = a;
  return doc;
}

module.exports = { LEVEL, access, withAccess, VISIBLE, vis, load };
