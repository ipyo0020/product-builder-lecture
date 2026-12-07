CREATE TABLE lottery_sync (
  game TEXT PRIMARY KEY CHECK (game IN ('lotto645','powerball','mega')),
  target_date TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  latest_date TEXT,
  updated_at TEXT,
  draws TEXT,
  error TEXT
);
