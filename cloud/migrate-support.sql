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
