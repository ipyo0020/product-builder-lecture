CREATE TABLE push_control (
 id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL DEFAULT 0,
 accepted INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0
);
INSERT INTO push_control(id) VALUES(1);
CREATE TABLE push_devices (
 id TEXT PRIMARY KEY, endpoint TEXT UNIQUE NOT NULL, auth TEXT NOT NULL, p256dh TEXT NOT NULL,
 locale TEXT NOT NULL, zone TEXT NOT NULL, matches INTEGER NOT NULL, morning INTEGER NOT NULL,
 due INTEGER, created INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX push_due ON push_devices(due);
CREATE INDEX push_expiry ON push_devices(expires);
CREATE TABLE push_links (
 entry TEXT PRIMARY KEY, device TEXT NOT NULL REFERENCES push_devices(id) ON DELETE CASCADE,
 game TEXT NOT NULL, round INTEGER NOT NULL, cutoff TEXT NOT NULL
);
CREATE INDEX push_owner ON push_links(device);
CREATE INDEX push_cutoff ON push_links(cutoff);
CREATE VIEW push_results AS
 SELECT l.entry,l.device,l.game,l.round,l.cutoff,coalesce(m.tier,0) tier FROM push_links l
 JOIN hall_outcomes o ON o.entry_id=l.entry LEFT JOIN hall_matches m ON m.entry_id=l.entry
 WHERE l.game='lotto645'
 UNION ALL
 SELECT l.entry,l.device,l.game,l.round,l.cutoff,o.tier FROM push_links l
 JOIN hall_retention_us_outcomes o ON o.entry_id=l.entry
 JOIN hall_retention_us_draws r ON r.game=l.game AND r.round=l.round AND r.cutoff=l.cutoff
 AND r.confirmed_at=o.draw_confirmed_at WHERE l.game IN ('powerball','mega');

-- Terminal rows keep only a deduplication key and delivery metadata.
CREATE TABLE push_jobs (
 key TEXT PRIMARY KEY, device TEXT REFERENCES push_devices(id) ON DELETE CASCADE,
 kind TEXT NOT NULL, game TEXT, round INTEGER, tier INTEGER, due INTEGER NOT NULL,
 expires INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending'
);
CREATE INDEX push_ready ON push_jobs(status,due);
CREATE INDEX push_target ON push_jobs(device);
CREATE INDEX push_history ON push_jobs(expires);
CREATE TRIGGER push_totals AFTER UPDATE OF status ON push_jobs
WHEN NEW.status IN ('accepted','failed') AND OLD.status='sending'
BEGIN
 UPDATE push_control SET accepted=accepted+(NEW.status='accepted'),failed=failed+(NEW.status='failed') WHERE id=1;
END;

CREATE TABLE push_daily (
 day_kst INTEGER PRIMARY KEY, registrations INTEGER NOT NULL
);
CREATE TRIGGER push_registered AFTER INSERT ON push_devices BEGIN
 INSERT INTO push_daily VALUES ((NEW.created+32400000)/86400000,1)
 ON CONFLICT(day_kst) DO UPDATE SET registrations=registrations+1;
END;
