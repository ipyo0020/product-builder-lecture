CREATE TABLE security_settings (
  id INTEGER PRIMARY KEY CHECK (id=1),
  daily_requests INTEGER NOT NULL,
  daily_microusd INTEGER NOT NULL,
  dream_session_minute INTEGER NOT NULL,
  dream_ip_minute INTEGER NOT NULL,
  ad_session_ten_minutes INTEGER NOT NULL,
  ad_ip_ten_minutes INTEGER NOT NULL
);

INSERT INTO security_settings VALUES (1,1000,5000000,6,30,6,15);

CREATE TABLE security_rate (
  scope TEXT NOT NULL,
  subject TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  hits INTEGER NOT NULL,
  PRIMARY KEY (scope,subject,bucket)
);
CREATE INDEX security_rate_expires ON security_rate(expires);

CREATE TABLE security_jobs (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  lock_until INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  finished INTEGER NOT NULL DEFAULT 0,
  UNIQUE (session_id,fingerprint)
);
CREATE INDEX security_jobs_session ON security_jobs(session_id,finished,lock_until);
CREATE INDEX security_jobs_expires ON security_jobs(expires);

CREATE TABLE security_tokens (
  fingerprint TEXT PRIMARY KEY,
  expires INTEGER NOT NULL
);
CREATE INDEX security_tokens_expires ON security_tokens(expires);

CREATE TABLE security_usage (
  day TEXT PRIMARY KEY,
  requests INTEGER NOT NULL,
  microusd INTEGER NOT NULL
);

CREATE TABLE security_ad_permits (
  dream_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  permit_id TEXT NOT NULL UNIQUE,
  expires INTEGER NOT NULL
);
CREATE INDEX security_ad_expires ON security_ad_permits(expires);

CREATE TABLE hall_reveals (
  session_id TEXT PRIMARY KEY REFERENCES hall_rewards(session_id),
  game TEXT NOT NULL,
  numbers TEXT NOT NULL,
  special INTEGER,
  expires INTEGER NOT NULL
);
CREATE INDEX hall_reveals_expires ON hall_reveals(expires);

CREATE TABLE security_signals (
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  hits INTEGER NOT NULL,
  PRIMARY KEY (day,kind)
);
