// Timestamps are milliseconds since epoch (Date.now()), so they need BIGINT.
module.exports = `
CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY, email TEXT UNIQUE, password TEXT, role TEXT);
CREATE TABLE IF NOT EXISTS teams(id SERIAL PRIMARY KEY, name TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS team_members(team_id INT REFERENCES teams ON DELETE CASCADE, user_id INT REFERENCES users ON DELETE CASCADE, PRIMARY KEY(team_id, user_id));
CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY, owner_id INT, name TEXT, created_at BIGINT, deleted_at BIGINT, deleted_by INT);
CREATE TABLE IF NOT EXISTS versions(id SERIAL PRIMARY KEY, doc_id TEXT REFERENCES documents ON DELETE CASCADE, num INT, name TEXT, file_key TEXT, size INT, uploaded_by INT, created_at BIGINT, UNIQUE(doc_id, num));
CREATE TABLE IF NOT EXISTS shares(id SERIAL PRIMARY KEY, doc_id TEXT REFERENCES documents ON DELETE CASCADE, user_id INT, team_id INT, level TEXT);
CREATE TABLE IF NOT EXISTS links(id SERIAL PRIMARY KEY, doc_id TEXT REFERENCES documents ON DELETE CASCADE, token_hash TEXT, expires_at BIGINT, revoked INT DEFAULT 0);`;
