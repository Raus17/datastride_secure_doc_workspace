// Sends an error response and returns null, so callers can `return fail(...)`.
const fail = (res, code, error) => (res.status(code).json({ error }), null);

module.exports = { fail };
