ALTER TABLE hall_stories ADD COLUMN publication_scope TEXT NOT NULL DEFAULT 'summary'
  CHECK (publication_scope IN ('summary','full'));
ALTER TABLE hall_stories ADD COLUMN public_summary TEXT;

DROP TRIGGER hall_entries_immutable;

CREATE TRIGGER hall_entries_immutable
BEFORE UPDATE OF id,game,round,cutoff,numbers,special,generated_at,revealed_at,interpretation_at,
  algorithm_version,literature_version,reward_verified ON hall_entries
BEGIN
  SELECT RAISE(ABORT, 'immutable entry');
END;

CREATE TRIGGER hall_entries_detach_only
BEFORE UPDATE OF session_id,consent_at ON hall_entries
WHEN OLD.session_id GLOB 'anonymous:*'
  OR NEW.session_id NOT GLOB 'anonymous:*'
  OR NEW.consent_at IS NOT NULL
  OR NOT EXISTS (
    SELECT 1 FROM hall_rewards WHERE session_id=NEW.session_id AND provider_event=NEW.session_id
  )
BEGIN
  SELECT RAISE(ABORT, 'immutable entry ownership');
END;
