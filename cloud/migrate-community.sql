CREATE TABLE IF NOT EXISTS community_ratings (
  share TEXT NOT NULL,
  voter TEXT NOT NULL REFERENCES accounts(id),
  stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
  rated_at INTEGER NOT NULL,
  PRIMARY KEY (share, voter)
);
