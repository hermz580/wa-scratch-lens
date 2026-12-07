-- Which state's numbers the visitor is looking at (wa, sc, nm, ny).
ALTER TABLE events ADD COLUMN state TEXT;
CREATE INDEX IF NOT EXISTS idx_events_state ON events(state, ts);
