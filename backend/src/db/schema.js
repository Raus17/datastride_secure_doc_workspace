// Timestamps are milliseconds since epoch (Date.now()), so they need BIGINT.
module.exports = `
CREATE TABLE IF NOT EXISTS users(
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'editor', 'viewer')),
  created_at BIGINT NOT NULL
);

-- created_by manages the group (admins manage all groups). NULL = admin-managed only.
CREATE TABLE IF NOT EXISTS groups(
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  created_by INT REFERENCES users ON DELETE SET NULL,
  created_at BIGINT NOT NULL
);
ALTER TABLE groups ADD COLUMN IF NOT EXISTS created_by INT REFERENCES users ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS group_members(
  group_id INT REFERENCES groups ON DELETE CASCADE,
  user_id INT REFERENCES users ON DELETE CASCADE,
  PRIMARY KEY(group_id, user_id)
);

-- id is a random UUID so document ids can't be guessed or enumerated
CREATE TABLE IF NOT EXISTS documents(
  id TEXT PRIMARY KEY,
  owner_id INT NOT NULL REFERENCES users,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  size INT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  deleted_at BIGINT,
  deleted_by INT REFERENCES users
);

CREATE TABLE IF NOT EXISTS document_versions(
  id SERIAL PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents ON DELETE CASCADE,
  num INT NOT NULL,
  name TEXT NOT NULL,
  storage_key TEXT UNIQUE NOT NULL,
  size INT NOT NULL,
  checksum TEXT NOT NULL,
  uploaded_by INT REFERENCES users,
  uploaded_at BIGINT NOT NULL,
  UNIQUE(document_id, num) -- safety net behind the row lock in saveVersion
);

-- A grant goes to exactly one user OR one group, at most once per document.
CREATE TABLE IF NOT EXISTS shares(
  id SERIAL PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents ON DELETE CASCADE,
  user_id INT REFERENCES users ON DELETE CASCADE,
  group_id INT REFERENCES groups ON DELETE CASCADE,
  level TEXT NOT NULL CHECK (level IN ('view', 'edit')),
  granted_by INT REFERENCES users ON DELETE SET NULL,
  created_at BIGINT NOT NULL,
  CHECK ((user_id IS NULL) <> (group_id IS NULL)),
  UNIQUE(document_id, user_id),
  UNIQUE(document_id, group_id)
);

-- Only a SHA-256 hash of the token is stored.
CREATE TABLE IF NOT EXISTS share_links(
  id SERIAL PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  created_by INT REFERENCES users ON DELETE SET NULL,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  revoked_at BIGINT
);

-- Kept even when the document is purged, so document_id has no foreign key.
CREATE TABLE IF NOT EXISTS audit_log(
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users ON DELETE SET NULL,
  action TEXT NOT NULL,
  document_id TEXT,
  details JSONB,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS shares_user_idx ON shares(user_id);
CREATE INDEX IF NOT EXISTS shares_group_idx ON shares(group_id);
CREATE INDEX IF NOT EXISTS members_user_idx ON group_members(user_id);
CREATE INDEX IF NOT EXISTS audit_created_idx ON audit_log(created_at DESC);`;
