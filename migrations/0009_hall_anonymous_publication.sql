CREATE TABLE hall_anonymous_publications (
  entry_id TEXT PRIMARY KEY,
  public_id TEXT NOT NULL UNIQUE,
  owner_key TEXT NOT NULL UNIQUE,
  game TEXT NOT NULL CHECK (game IN ('lotto645','powerball','mega')),
  state TEXT NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending','processing','rejected','published','hidden')),
  theme TEXT CHECK (theme IN ('water','journey','nature','flight','change','calm')),
  lease_until TEXT,
  claim TEXT,
  CHECK ((state='published')=(theme IS NOT NULL))
);

CREATE INDEX hall_anonymous_state ON hall_anonymous_publications(state,lease_until,entry_id);

-- Only newly issued entries under the new notice are enrolled by application code.
