const crypto = require("crypto");
const { one, run } = require("../db");
const clock = require("../utils/clock");
const { fail } = require("../utils/http");
const { hash } = require("../utils/crypto");
const { audit } = require("../services/audit");
const { load } = require("../services/permissions");
const { sendFile } = require("../services/files");
const { MAX_LINK_MINUTES } = require("../config");

// ---------- owner/admin: manage temporary links ----------
async function create(req, res) {
  const doc = await load(req, res, "owner");
  if (!doc) return;
  if (doc.deleted_at) return fail(res, 400, "Restore the document before sharing a link");
  const minutes = Number(req.body?.minutes);
  if (!(minutes > 0) || minutes > MAX_LINK_MINUTES) return fail(res, 400, `Duration must be between 1 minute and ${MAX_LINK_MINUTES / 1440} days`);
  const token = crypto.randomBytes(32).toString("base64url"); // shown once, only the hash is stored
  const expiresAt = Math.round(clock.now() + minutes * 60e3);
  const { id } = await one(`INSERT INTO share_links(document_id, token_hash, created_by, created_at, expires_at)
    VALUES(?,?,?,?,?) RETURNING id`, doc.id, hash(token), req.user.id, clock.now(), expiresAt);
  await audit(req.user.id, "link.create", doc.id, { linkId: id, minutes });
  res.status(201).json({ id, token, expires_at: expiresAt });
}

async function revoke(req, res) {
  if (!(await load(req, res, "owner"))) return;
  const { rowCount } = await run("UPDATE share_links SET revoked_at=? WHERE id=? AND document_id=? AND revoked_at IS NULL",
    clock.now(), req.params.lid, req.params.id);
  if (!rowCount) return fail(res, 404, "Link not found");
  await audit(req.user.id, "link.revoke", req.params.id, { linkId: Number(req.params.lid) });
  res.json({ ok: true });
}

// ---------- public: anyone holding a valid token, no login ----------
// Every request re-checks expiry and revocation against the server clock.
async function linkDoc(req, res) {
  const l = await one("SELECT * FROM share_links WHERE token_hash=?", hash(String(req.params.token)));
  const doc = l && (await one("SELECT * FROM documents WHERE id=? AND deleted_at IS NULL", l.document_id));
  if (!doc || l.revoked_at || l.expires_at <= clock.now()) return fail(res, 410, "This link has expired or is no longer available");
  return { ...doc, expires_at: l.expires_at };
}

// Lightweight status endpoint the viewer polls to notice expiry.
async function publicInfo(req, res) {
  const doc = await linkDoc(req, res);
  if (doc) res.set("Cache-Control", "no-store").json({ name: doc.name, type: doc.type, size: doc.size, expires_at: doc.expires_at, now: clock.now() });
}

// Always the latest version, served inline (view only).
async function publicFile(req, res) {
  const doc = await linkDoc(req, res);
  if (doc) sendFile(res, await one("SELECT * FROM document_versions WHERE document_id=? ORDER BY num DESC LIMIT 1", doc.id), true);
}

module.exports = { create, revoke, publicInfo, publicFile };
