CREATE TABLE service_hall_us_issuances (
  id TEXT PRIMARY KEY,
  game TEXT NOT NULL CHECK (game IN ('powerball', 'mega')),
  round INTEGER NOT NULL,
  cutoff TEXT NOT NULL,
  numbers TEXT NOT NULL,
  special INTEGER NOT NULL,
  revealed_at TEXT NOT NULL CHECK (revealed_at < cutoff)
);

CREATE INDEX service_hall_us_issuances_draw ON service_hall_us_issuances (game, round, cutoff);

CREATE TABLE service_hall_verified_draws (
  game TEXT NOT NULL CHECK (game IN ('lotto645', 'powerball', 'mega')),
  round INTEGER NOT NULL,
  cutoff TEXT NOT NULL,
  numbers TEXT,
  bonus INTEGER,
  checked_at TEXT NOT NULL,
  PRIMARY KEY (game, round, cutoff),
  CHECK ((numbers IS NULL) = (bonus IS NULL))
);
