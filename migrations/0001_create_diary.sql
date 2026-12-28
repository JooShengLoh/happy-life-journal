CREATE TABLE IF NOT EXISTS diary (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  revision INTEGER NOT NULL CHECK(revision >= 1),
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
