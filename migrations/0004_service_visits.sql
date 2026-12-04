CREATE TABLE service_visit_daily (
  day TEXT PRIMARY KEY,
  visitors INTEGER NOT NULL CHECK (visitors >= 0)
) WITHOUT ROWID;

CREATE TABLE service_visit_dedup (
  day TEXT NOT NULL,
  digest TEXT NOT NULL,
  PRIMARY KEY (day,digest)
) WITHOUT ROWID;

CREATE TRIGGER service_visit_count_once
AFTER INSERT ON service_visit_dedup
BEGIN
  INSERT INTO service_visit_daily(day,visitors) VALUES (NEW.day,1)
    ON CONFLICT(day) DO UPDATE SET visitors=visitors+1;

  -- Keep the prior day for requests that were already in flight at midnight.
  -- The daily aggregate remains after these short-lived deduplication keys expire.
  DELETE FROM service_visit_dedup WHERE day<date(NEW.day,'-1 day');
END;
