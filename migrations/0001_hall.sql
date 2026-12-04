CREATE TABLE hall_rewards (
  session_id TEXT PRIMARY KEY,
  provider_event TEXT NOT NULL UNIQUE,
  verified_at TEXT NOT NULL
);

CREATE TABLE hall_entries (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL UNIQUE REFERENCES hall_rewards(session_id),
  game TEXT NOT NULL CHECK (game IN ('lotto645','powerball','mega')),
  round INTEGER NOT NULL,
  cutoff TEXT NOT NULL,
  numbers TEXT NOT NULL,
  special INTEGER,
  generated_at TEXT NOT NULL CHECK (generated_at < cutoff),
  revealed_at TEXT NOT NULL CHECK (revealed_at >= generated_at AND revealed_at < cutoff),
  interpretation_at TEXT NOT NULL,
  algorithm_version TEXT NOT NULL,
  literature_version TEXT NOT NULL,
  reward_verified INTEGER NOT NULL CHECK (reward_verified = 1),
  consent_at TEXT
);

CREATE TRIGGER hall_entries_immutable
BEFORE UPDATE ON hall_entries BEGIN
  SELECT RAISE(ABORT, 'immutable entry');
END;

CREATE TABLE hall_stories (
  entry_id TEXT PRIMARY KEY REFERENCES hall_entries(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  dream TEXT NOT NULL,
  report TEXT NOT NULL,
  reasons TEXT NOT NULL,
  approved_at TEXT
);

CREATE TABLE hall_consent_events (
  entry_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('withdraw', 'delete')),
  recorded_at TEXT NOT NULL,
  PRIMARY KEY (entry_id, action)
);

CREATE TABLE hall_draws (
  game TEXT NOT NULL,
  round INTEGER NOT NULL,
  date TEXT NOT NULL,
  cutoff TEXT NOT NULL,
  numbers TEXT NOT NULL,
  bonus INTEGER NOT NULL,
  observed_at TEXT NOT NULL,
  PRIMARY KEY (game, round)
);

CREATE TABLE hall_matches (
  entry_id TEXT PRIMARY KEY REFERENCES hall_entries(id) ON DELETE CASCADE,
  tier INTEGER NOT NULL CHECK (tier BETWEEN 1 AND 9),
  matched TEXT NOT NULL,
  bonus_matched INTEGER NOT NULL
);

CREATE TABLE hall_sync (
  game TEXT PRIMARY KEY,
  synced_at TEXT NOT NULL
);

CREATE INDEX hall_entries_round ON hall_entries(game, round);
CREATE INDEX hall_matches_tier ON hall_matches(tier, entry_id);

CREATE TABLE hall_outcomes (
  entry_id TEXT PRIMARY KEY REFERENCES hall_entries(id) ON DELETE CASCADE
);

CREATE TABLE hall_consumed (
  session_id TEXT PRIMARY KEY REFERENCES hall_rewards(session_id)
);

CREATE TRIGGER hall_consume_reward
AFTER INSERT ON hall_entries BEGIN
  INSERT INTO hall_consumed VALUES (NEW.session_id);
END;
