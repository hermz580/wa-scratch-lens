# Alerts that arrive with the app closed

Nothing here is deployed. No workflow reads this folder, and `API` and `KEY` in `docs/alerts.js` are empty, so the live site shows no alerts button. A branch preview shows the button, says real alerts aren't on yet, and can put one example on the device.

## What someone gets

One alert a day at most for the state they picked, between 10 AM and 6 PM in that state's time, listing every game that is new or has run out of top prizes since the last one. North Carolina's use game numbers and prices only. The existing "Alert me" button is unchanged.

## How it works

`worker.mjs` is a small Cloudflare Worker that runs once a minute. It reads the lists the site already publishes, remembers what it has told people about, writes one alert when something changed, and sends it to five devices a minute. It doesn't touch the site, its data or its refresh job. A list that is over 48 hours old, missing many games, or suddenly out of top prizes everywhere is ignored.

`schema.sql` is everything it stores: the device's address and keys from the browser, the state, and the number of the last alert it got. Turning alerts off deletes that row. A device that turned them off in its own settings is deleted the next time an alert is tried.

## To switch it on

These need the owner's yes first.

1. A D1 database: `wrangler d1 create scratchtastic-alerts-preview`, put its id in `wrangler.toml`, then run `schema.sql` on it with `--remote`.
2. A key pair: `node alerts/make-keys.mjs <file outside the repository>`. The printed half goes in `VAPID_PUBLIC` and in `KEY`. The file goes in with `wrangler secret put VAPID_PRIVATE` and is then deleted.
3. The Worker: `wrangler deploy` from this folder. Put its address in `API`.
4. For the live site later: a second Worker, database and key pair with the live site's origin in `ORIGINS`, and `connect-src` allowed for the Worker's address if the live page sets one.

Cost: built to stay inside Cloudflare's free plan, which allows 100,000 requests a day, 10 ms of work per run, 5 schedules per account and 5 GB in D1. That covers about 2,400 devices in a day's eight hours. Past that, raise `BATCH` on the Workers Paid plan, which starts at $5 a month.

## Tests

`node --test tests/test_alerts.mjs` (Node 22.13 or later).
