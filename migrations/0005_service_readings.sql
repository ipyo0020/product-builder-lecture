CREATE TABLE service_reading_totals (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  completed INTEGER NOT NULL DEFAULT 0 CHECK (completed >= 0)
);

INSERT INTO service_reading_totals (id, completed) VALUES (1, 0);
