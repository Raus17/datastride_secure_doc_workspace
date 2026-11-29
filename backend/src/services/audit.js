const { run } = require("../db");
const clock = require("../utils/clock");

// Records who did what. Never fails the request it belongs to.
async function audit(userId, action, documentId = null, details = null) {
  try {
    await run("INSERT INTO audit_log(user_id, action, document_id, details, created_at) VALUES(?,?,?,?,?)",
      userId, action, documentId, details && JSON.stringify(details), clock.now());
  } catch (e) {
    console.error("Audit write failed:", e.message);
  }
}

module.exports = { audit };
