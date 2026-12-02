# Scratchtastic visitor log

Anonymous usage counts for the Scratchtastic site: what people view, what they
tap, how long they stay, and roughly where they are.

Live endpoints:

- Collector: `https://scratchtastic-analytics.hermanharp.workers.dev/collect`
- Dashboard: `https://scratchtastic-analytics.hermanharp.workers.dev/`

## What is recorded

| Field | Source | Notes |
| --- | --- | --- |
| session | random id in `sessionStorage` | one per tab, dies with the tab |
| kind | client | `view`, `click`, `hb` (heartbeat), `end`, `scroll` |
| path | client | query and hash stripped |
| target / tag / href | client | visible label, element type, link destination |
| active seconds | client | 5-second visible-time ticks, sent with heartbeats |
| country / region / city | Cloudflare edge | from the request, no geolocation API |
| device / browser / OS | user agent | phone, tablet, desktop |
| referrer | client | host only (`internal` for same-site moves) |
| colo / asn | Cloudflare edge | which edge answered, network owner |

Not recorded: IP addresses, names, emails, typed input, cookies, cross-site ids.
`?notrack=1` or `localStorage.setItem('st-off','1')` turns it off for a browser.
Known bots are dropped server-side.

## Files

- `analytics/schema.sql` — D1 table
- `analytics/src/worker.js` — collector, stats API, CSV export, auth
- `analytics/src/dashboard.js` — the page served at `/`
- `analytics/wrangler.toml` — worker + D1 binding
- `docs/track.js` — the client snippet the site loads

## Deploy

```bash
cd analytics
npx wrangler d1 execute scratchtastic-analytics --remote --file=schema.sql
npx wrangler deploy
```

The dashboard and `/api/stats` need the `STATS_TOKEN` worker secret:

```bash
npx wrangler secret put STATS_TOKEN
```

The token is stored locally at
`%LOCALAPPDATA%\hermes\secrets\scratchtastic-stats-token.txt`. The dashboard
asks for it once and keeps it in that browser's `localStorage`.

## Read the data by hand

```bash
TOKEN=$(cat "$LOCALAPPDATA/hermes/secrets/scratchtastic-stats-token.txt")
curl -H "Authorization: Bearer $TOKEN" \
  "https://scratchtastic-analytics.hermanharp.workers.dev/api/stats?days=7" | python -m json.tool
curl -H "Authorization: Bearer $TOKEN" \
  "https://scratchtastic-analytics.hermanharp.workers.dev/api/export?days=7" > scratchtastic-7d.csv
```

`days` accepts 1–90. D1 keeps rows indefinitely; delete old rows with
`DELETE FROM events WHERE ts < <epoch-ms>` when the table grows.

## Free-tier headroom

D1 free tier allows 100k rows written and 5M rows read per day. A visit with
20 taps writes ~25 rows, so the ceiling is roughly 4,000 heavy visits a day.
