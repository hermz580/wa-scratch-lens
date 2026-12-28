-- Everything the alerts store holds. No name, email, location, IP address or time of sign-up.
CREATE TABLE devices (
  endpoint TEXT PRIMARY KEY,   -- the address the browser gives out for this device
  p256dh   TEXT NOT NULL,      -- the two keys that lock an alert so only this device can open it
  auth     TEXT NOT NULL,
  state    TEXT NOT NULL,
  sent     INTEGER NOT NULL    -- number of the last alert it got, so it never gets one twice
) WITHOUT ROWID;
CREATE INDEX due ON devices (state, sent);
-- One row per state: which games were already told about, and today's alert.
CREATE TABLE lists (state TEXT PRIMARY KEY, told TEXT NOT NULL, alert INTEGER NOT NULL, day TEXT, words TEXT);
