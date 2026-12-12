-- Only new issuances. No backfill from private readings.
CREATE TABLE hall_story_choices (
  entry_id TEXT PRIMARY KEY,
  public_id TEXT NOT NULL UNIQUE,
  owner_key TEXT NOT NULL UNIQUE,
  game TEXT NOT NULL CHECK(game IN ('lotto645','powerball','mega')),
  notice TEXT NOT NULL CHECK(notice='text-v1'),
  evidence TEXT NOT NULL,
  summary_ko TEXT NOT NULL,
  summary_en TEXT NOT NULL,
  created INTEGER NOT NULL,
  published INTEGER,
  expires INTEGER NOT NULL
);
CREATE INDEX hall_choice_expiry ON hall_story_choices(expires);
CREATE INDEX hall_choice_pending ON hall_story_choices(game) WHERE published IS NULL;
