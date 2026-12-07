CREATE TABLE hall_private_payloads (
  id TEXT PRIMARY KEY,
  receipt_id TEXT NOT NULL UNIQUE,
  game TEXT NOT NULL CHECK (game IN ('lotto645','powerball','mega')),
  dream TEXT NOT NULL,
  report TEXT NOT NULL,
  reasons TEXT NOT NULL
);

CREATE TABLE hall_retention_comparisons (
  entry_id TEXT PRIMARY KEY REFERENCES hall_entries(id),
  compared_at TEXT NOT NULL
);

INSERT INTO hall_retention_comparisons
SELECT entry_id,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM hall_outcomes;

CREATE TRIGGER hall_retention_compare
AFTER INSERT ON hall_outcomes BEGIN
  INSERT OR IGNORE INTO hall_retention_comparisons
  VALUES (NEW.entry_id,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;

CREATE TABLE hall_retention_us_draws (
  game TEXT NOT NULL,
  round INTEGER NOT NULL,
  cutoff TEXT NOT NULL,
  confirmed_at TEXT NOT NULL,
  PRIMARY KEY (game,round,cutoff)
);

CREATE TRIGGER hall_retention_us_insert
AFTER INSERT ON service_hall_verified_draws
WHEN NEW.game IN ('powerball','mega') AND NEW.numbers IS NOT NULL BEGIN
  INSERT OR IGNORE INTO hall_retention_us_draws VALUES (NEW.game,NEW.round,NEW.cutoff,NEW.checked_at);
END;

CREATE TRIGGER hall_retention_us_update
AFTER UPDATE OF numbers,bonus ON service_hall_verified_draws
WHEN NEW.game IN ('powerball','mega') AND NEW.numbers IS NOT NULL BEGIN
  INSERT INTO hall_retention_us_draws VALUES (NEW.game,NEW.round,NEW.cutoff,NEW.checked_at)
  ON CONFLICT(game,round,cutoff) DO UPDATE SET confirmed_at=excluded.confirmed_at
  WHERE OLD.numbers IS NOT NEW.numbers OR OLD.bonus IS NOT NEW.bonus;
END;

CREATE TABLE hall_retention_us_outcomes (
  entry_id TEXT PRIMARY KEY REFERENCES service_hall_us_issuances(id),
  draw_confirmed_at TEXT NOT NULL,
  compared_at TEXT NOT NULL,
  tier INTEGER NOT NULL CHECK (tier BETWEEN 0 AND 9)
);

CREATE TABLE hall_retention_log (
  id INTEGER PRIMARY KEY,
  ran_at TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('private','unmatched_story')),
  deleted INTEGER NOT NULL CHECK (deleted BETWEEN 0 AND 50)
);

CREATE VIEW hall_retention_ready AS
SELECT 'private' AS kind,p.id,c.compared_at AS confirmed_at
FROM hall_private_payloads p
JOIN hall_entries e ON e.id=p.id AND e.game=p.game
JOIN hall_retention_comparisons c ON c.entry_id=e.id
JOIN hall_draws d ON d.game=e.game AND d.round=e.round AND d.cutoff=e.cutoff
WHERE p.game='lotto645' AND e.reward_verified=1 AND e.generated_at<=e.revealed_at
  AND e.revealed_at<e.cutoff AND d.observed_at>=d.date || 'T11:35:00.000Z'
UNION ALL
SELECT 'private',p.id,o.compared_at
FROM hall_private_payloads p
JOIN service_hall_us_issuances i ON i.id=p.id AND i.game=p.game
JOIN service_hall_verified_draws d ON d.game=i.game AND d.round=i.round AND d.cutoff=i.cutoff
JOIN hall_retention_us_draws r ON r.game=i.game AND r.round=i.round AND r.cutoff=i.cutoff
JOIN hall_retention_us_outcomes o ON o.entry_id=i.id AND o.draw_confirmed_at=r.confirmed_at
WHERE i.revealed_at<i.cutoff AND d.numbers IS NOT NULL
UNION ALL
SELECT 'unmatched_story',e.id,c.compared_at
FROM hall_stories s
JOIN hall_entries e ON e.id=s.entry_id
JOIN hall_retention_comparisons c ON c.entry_id=e.id
JOIN hall_draws d ON d.game=e.game AND d.round=e.round AND d.cutoff=e.cutoff
WHERE e.game='lotto645' AND s.approved_at IS NULL AND e.reward_verified=1 AND e.generated_at<=e.revealed_at
  AND e.revealed_at<e.cutoff AND d.observed_at>=d.date || 'T11:35:00.000Z'
  AND NOT EXISTS (SELECT 1 FROM hall_matches m WHERE m.entry_id=e.id);
