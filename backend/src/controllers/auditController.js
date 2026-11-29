const { q } = require("../db");

// Admin only: most recent activity first, optionally for one document.
async function list(req, res) {
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const docId = req.query.documentId || null;
  res.json(await q(`SELECT a.id, a.action, a.document_id, a.details, a.created_at, u.email actor
    FROM audit_log a LEFT JOIN users u ON u.id=a.user_id
    WHERE (?::text IS NULL OR a.document_id=?) ORDER BY a.created_at DESC, a.id DESC LIMIT ?`, docId, docId, limit));
}

module.exports = { list };
