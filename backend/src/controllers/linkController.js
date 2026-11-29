const crypto = require("crypto");
const { one, run } = require("../db");
const clock = require("../utils/clock");
const { fail } = require("../utils/http");
const { hash } = require("../utils/crypto");
const { load } = require("../services/permissions");
const { sendFile } = require("../services/files");

// ---------- owner-only: manage temporary links ----------
async function create(req, res) {
  if (!(await load(req, res, "owner"))) return;
  const minutes = Number(req.body?.minutes);
  if (!(minutes > 0)) return fail(res, 400, "Duration must be a positive number of minutes");
  const token = crypto.randomBytes(24).toString("base64url");
  await run("INSERT INTO links(doc_id, token_hash, expires_at) VALUES(?,?,?)", req.params.id, hash(token), Math.round(clock.now() + minutes * 60e3));
  res.json({ token });
}

async function revoke(req, res) {
  if (!(await load(req, res, "owner"))) return;
  await run("UPDATE links SET revoked=1 WHERE id=? AND doc_id=?", req.params.lid, req.params.id);
  res.json({ ok: true });
}

// ---------- public: anyone holding a valid token ----------
async function linkDoc(req, res) {
  const l = await one("SELECT * FROM links WHERE token_hash=?", hash(req.params.token));
  const doc = l && (await one("SELECT * FROM documents WHERE id=? AND deleted_at IS NULL", l.doc_id));
  if (!doc || l.revoked || l.expires_at <= clock.now()) return fail(res, 410, "This link has expired or is invalid");
  return { ...doc, expires_at: l.expires_at };
}

async function publicInfo(req, res) {
  const doc = await linkDoc(req, res);
  if (doc) res.json({ name: doc.name, expires_at: doc.expires_at });
}

async function publicFile(req, res) {
  const doc = await linkDoc(req, res);
  if (doc) sendFile(res, await one("SELECT * FROM versions WHERE doc_id=? ORDER BY num DESC", doc.id), true);
}

module.exports = { create, revoke, publicInfo, publicFile };
