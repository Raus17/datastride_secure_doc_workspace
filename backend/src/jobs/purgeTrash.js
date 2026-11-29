const { q } = require("../db");
const clock = require("../utils/clock");
const { removeDoc } = require("../services/files");
const { TRASH_RETENTION } = require("../config");

// Permanently deletes documents that have been in the trash longer than the retention period.
async function purge() {
  for (const d of await q("SELECT id FROM documents WHERE deleted_at < ?", clock.now() - TRASH_RETENTION)) await removeDoc(d.id);
}

const safePurge = () => purge().catch((e) => console.error("Trash purge failed:", e.message));

function startPurgeJob() {
  setInterval(safePurge, 3600e3);
  safePurge();
}

module.exports = { purge, startPurgeJob };
