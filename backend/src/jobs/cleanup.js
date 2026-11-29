const { q } = require("../db");
const clock = require("../utils/clock");
const { removeDoc, removeOrphanFiles } = require("../services/files");
const { TRASH_RETENTION } = require("../config");

// Permanently deletes documents that have been in the trash longer than the retention period.
async function purge() {
  for (const d of await q("SELECT id FROM documents WHERE deleted_at < ?", clock.now() - TRASH_RETENTION)) await removeDoc(d.id);
}

const safely = (name, fn) => () => fn().catch((e) => console.error(`${name} failed:`, e.message));

function startCleanupJobs() {
  const jobs = [safely("Trash purge", purge), safely("Orphan file cleanup", removeOrphanFiles)];
  const runAll = () => jobs.forEach((job) => job());
  setInterval(runAll, 3600e3);
  runAll();
}

module.exports = { purge, startCleanupJobs };
