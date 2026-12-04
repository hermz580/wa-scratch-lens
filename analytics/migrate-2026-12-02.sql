-- Adds the dimensions the detailed dashboard reads.
ALTER TABLE events ADD COLUMN visitor TEXT;
ALTER TABLE events ADD COLUMN room TEXT;
ALTER TABLE events ADD COLUMN game TEXT;
ALTER TABLE events ADD COLUMN depth INTEGER NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN external INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_events_visitor ON events(visitor);
