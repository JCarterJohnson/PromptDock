CREATE TABLE accounts (
  id TEXT PRIMARY KEY NOT NULL DEFAULT (lower(hex(randomblob(16)))),
  google_sub TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('owner','member','suspended')),
  rev INTEGER NOT NULL DEFAULT 0,
  meta TEXT
);
CREATE TABLE account_prompts (
  account_id TEXT NOT NULL REFERENCES accounts(id),
  id TEXT NOT NULL,
  share TEXT UNIQUE,
  data TEXT NOT NULL,
  PRIMARY KEY(account_id, id)
);
CREATE TABLE account_access (
  digest TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  kind TEXT NOT NULL CHECK(kind IN ('web','Chrome','Mac')),
  expires INTEGER NOT NULL,
  browser TEXT
);
CREATE INDEX account_devices ON account_access(account_id,kind);
CREATE UNIQUE INDEX sole_owner ON accounts(role) WHERE role='owner';
CREATE TABLE invitations (email TEXT PRIMARY KEY NOT NULL);
CREATE TABLE IF NOT EXISTS community_ratings (
  share TEXT NOT NULL,
  voter TEXT NOT NULL REFERENCES accounts(id),
  stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
  rated_at INTEGER NOT NULL,
  PRIMARY KEY (share, voter)
);
CREATE TABLE IF NOT EXISTS payments (
  session_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  cents INTEGER NOT NULL CHECK(cents BETWEEN 99 AND 99999999),
  share TEXT,
  paid_at INTEGER,
  ends_at INTEGER
);
CREATE INDEX IF NOT EXISTS payments_owner ON payments(account_id,share,paid_at);
CREATE TABLE IF NOT EXISTS patron_names (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id),
  name TEXT NOT NULL
);
