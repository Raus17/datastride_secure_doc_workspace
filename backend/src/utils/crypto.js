const crypto = require("crypto");

const hash = (t) => crypto.createHash("sha256").update(t).digest("hex");

module.exports = { hash };
