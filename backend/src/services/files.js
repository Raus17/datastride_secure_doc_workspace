const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { q, run, transaction } = require("../db");
const clock = require("../utils/clock");
const { FILES_DIR, ALLOWED_TYPES } = require("../config");

fs.mkdirSync(FILES_DIR, { recursive: true });

function checkFile(f) {
  if (!f) return "No file uploaded";
  const ext = path.extname(f.originalname).toLowerCase();
  if (!ALLOWED_TYPES[ext]) return "Only PDF, TXT and CSV files are allowed";
  const bad = ext === ".pdf" ? f.buffer.subarray(0, 4).toString() !== "%PDF" : f.buffer.includes(0);
  if (bad) return "File content does not match its extension";
}

// File is written first, then the version number is assigned inside a transaction that holds
// a per-document lock, so simultaneous uploads get consecutive numbers and none is lost.
async function saveVersion(docId, f, userId, isNew) {
  const key = crypto.randomUUID();
  const name = f.originalname.replace(/[^\w.\- ]/g, "_");
  await fs.promises.writeFile(path.join(FILES_DIR, key), f.buffer);
  try {
    await transaction(async (tx) => {
      await tx.run("SELECT pg_advisory_xact_lock(hashtext(?))", docId);
      if (isNew) await tx.run("INSERT INTO documents(id, owner_id, name, created_at) VALUES(?,?,?,?)", docId, userId, name, clock.now());
      const { n } = await tx.one("SELECT COALESCE(MAX(num), 0) + 1 n FROM versions WHERE doc_id=?", docId);
      await tx.run("INSERT INTO versions(doc_id, num, name, file_key, size, uploaded_by, created_at) VALUES(?,?,?,?,?,?,?)", docId, n, name, key, f.size, userId, clock.now());
      await tx.run("UPDATE documents SET name=? WHERE id=?", name, docId);
    });
  } catch (e) {
    fs.rmSync(path.join(FILES_DIR, key), { force: true });
    throw e;
  }
}

function sendFile(res, v, inline) {
  const type = ALLOWED_TYPES[path.extname(v.name).toLowerCase()];
  res.set({ "Content-Type": type, "Cache-Control": "no-store", "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${v.name}"` });
  res.sendFile(path.join(FILES_DIR, v.file_key));
}

async function removeDoc(id) {
  for (const v of await q("SELECT file_key FROM versions WHERE doc_id=?", id)) fs.rmSync(path.join(FILES_DIR, v.file_key), { force: true });
  await run("DELETE FROM documents WHERE id=?", id);
}

module.exports = { checkFile, saveVersion, sendFile, removeDoc };
