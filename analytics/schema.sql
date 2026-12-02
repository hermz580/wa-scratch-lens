-- Scratchtastic clickstream. One row per anonymous event.
-- No IP addresses, no names, no accounts: a browser gets a random session id
-- that lives until the tab closes.
CREATE TABLE IF NOT EXISTS events (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  ts      INTEGER NOT NULL,          -- epoch milliseconds (client clock, clamped server-side)
  day     TEXT    NOT NULL,          -- YYYY-MM-DD in UTC, for cheap grouping
  session TEXT    NOT NULL,          -- random id, one per tab
  visitor TEXT,                      -- random id kept in localStorage (return visitors)
  kind    TEXT    NOT NULL,          -- view | click | hb (heartbeat) | end | scroll
  path    TEXT,                      -- page path, query stripped
  target  TEXT,                      -- click: visible label of what was clicked
  tag     TEXT,                      -- click: element type (a, button, summary...)
  href    TEXT,                      -- click: destination path for links
  value   INTEGER NOT NULL DEFAULT 0,-- hb/end: active seconds in the session so far
  ref     TEXT,                      -- referrer host (view only)
  country TEXT,
  region  TEXT,
  city    TEXT,
  tz      TEXT,
  device  TEXT,                      -- phone | tablet | desktop
  browser TEXT,
  os      TEXT,
  colo    TEXT,                      -- Cloudflare edge that served the event
  asn     TEXT,
  room    TEXT,                      -- Games | Odds | Live | Mine
  game    TEXT,                      -- game id when a game card or row was tapped
  depth   INTEGER NOT NULL DEFAULT 0,-- furthest scroll depth, percent
  external INTEGER NOT NULL DEFAULT 0,-- tapped a link that leaves the site
  meta    TEXT                       -- small JSON blob (viewport, lang, section...)
);

CREATE INDEX IF NOT EXISTS idx_events_ts      ON events(ts);
CREATE INDEX IF NOT EXISTS idx_events_session ON events(session);
CREATE INDEX IF NOT EXISTS idx_events_kind_ts ON events(kind, ts);
