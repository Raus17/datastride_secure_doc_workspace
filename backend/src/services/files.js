const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { q, run, transaction } = require("../db");
const clock = require("../utils/clock");
const { FILES_DIR, ALLOWED_TYPES, ORPHAN_MIN_AGE } = require("../config");

fs.mkdirSync(FILES_DIR, { recursive: true });

const filePath = (key) => path.join(FILES_DIR, key);

// Returns an error message, or nothing if the file is acceptable.
// The 5 MB limit is enforced earlier by multer while the upload streams in.
function checkFile(f) {
  if (!f) return "No file uploaded";
  if (f.size === 0) return "The file is empty";
  const ext = path.extname(f.originalname).toLowerCase();
  if (!ALLOWED_TYPES[ext]) return "Only PDF, TXT and CSV files are allowed";
  if (ext === ".pdf") {
    if (f.buffer.subarray(0, 4).toString("latin1") !== "%PDF") return "This file is not a valid PDF";
    return;
  }
  if (f.buffer.includes(0)) return `This ${ext.slice(1).toUpperCase()} file contains binary data`;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(f.buffer);
  } catch {
    return `This ${ext.slice(1).toUpperCase()} file is not valid UTF-8 text`;
  }
}

// Safe for display and for the Content-Disposition header.
const cleanName = (name) => path.basename(name).replace(/[^\w.\- ()]/g, "_").slice(0, 200) || "file";

// The file is written under a random key first. Then, in one transaction, the document row is
// locked (SELECT ... FOR UPDATE) and the next version number is assigned, so simultaneous
// uploads get N+1 and N+2 and neither is lost. If the transaction fails the file is deleted;
// if the process dies in between, the orphan cleanup job removes it later.
async function saveVersion(docId, f, userId, isNew) {
  const key = crypto.randomUUID();
  const name = cleanName(f.originalname);
  const type = ALLOWED_TYPES[path.extname(name).toLowerCase()];
  const checksum = crypto.createHash("sha256").update(f.buffer).digest("hex");
  await fs.promises.writeFile(filePath(key), f.buffer);
  try {
    return await transaction(async (tx) => {
      const t = clock.now();
      if (isNew) {
        await tx.run("INSERT INTO documents(id, owner_id, name, type, size, created_at, updated_at) VALUES(?,?,?,?,?,?,?)",
          docId, userId, name, type, f.size, t, t);
      } else {
        await tx.run("SELECT id FROM documents WHERE id=? FOR UPDATE", docId);
      }
      const { n } = await tx.one("SELECT COALESCE(MAX(num), 0) + 1 n FROM document_versions WHERE document_id=?", docId);
      await tx.run(`INSERT INTO document_versions(document_id, num, name, storage_key, size, checksum, uploaded_by, uploaded_at)
        VALUES(?,?,?,?,?,?,?,?)`, docId, n, name, key, f.size, checksum, userId, t);
      await tx.run("UPDATE documents SET name=?, type=?, size=?, updated_at=? WHERE id=?", name, type, f.size, t, docId);
      return n;
    });
  } catch (e) {
    fs.rmSync(filePath(key), { force: true });
    throw e;
  }
}

function sendFile(res, v, inline) {
  const type = ALLOWED_TYPES[path.extname(v.name).toLowerCase()];
  res.set({
    "Content-Type": type === "application/pdf" ? type : `${type}; charset=utf-8`,
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${cleanName(v.name)}"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.sendFile(filePath(v.storage_key));
}

// Deletes the files first, then the rows (versions, shares and links cascade).
async function removeDoc(id) {
  for (const v of await q("SELECT storage_key FROM document_versions WHERE document_id=?", id)) fs.rmSync(filePath(v.storage_key), { force: true });
  await run("DELETE FROM documents WHERE id=?", id);
}

// Removes stored files that no version row points to. Only touches files older than
// ORPHAN_MIN_AGE so an upload that's still in its transaction is never removed.
async function removeOrphanFiles() {
  const known = new Set((await q("SELECT storage_key FROM document_versions")).map((v) => v.storage_key));
  let removed = 0;
  for (const key of await fs.promises.readdir(FILES_DIR)) {
    if (known.has(key)) continue;
    const stat = await fs.promises.stat(filePath(key));
    if (stat.isFile() && stat.mtimeMs < clock.now() - ORPHAN_MIN_AGE) {
      await fs.promises.rm(filePath(key), { force: true });
      removed++;
    }
  }
  return removed;
}

module.exports = { checkFile, saveVersion, sendFile, removeDoc, removeOrphanFiles };
