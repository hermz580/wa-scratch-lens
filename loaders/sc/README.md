# South Carolina loader for Scratchtastic

Reads the South Carolina Education Lottery's public scratch-off pages and writes a file in the same shape as Washington's `data/latest.json`, so the app can show South Carolina with the same scores, verdicts and reasons. The "Update lottery data" workflow runs it with `--images` and writes `docs/data/sc.json`; see the main README.

## Why South Carolina is on the "won't object" list

Checked Dec 4, 2026. This is a reading of the site's own words, not legal advice; a lawyer's look before launch is still worth it.

- **Terms** (sceducationlottery.com, Terms & Conditions / Privacy): covers privacy, cookies, links and an accuracy disclaimer: "Information presented on SCEL's website and/or App is collected, organized, and provided for the convenience of the user." There is no clause about copying, reuse, scraping or needing permission.
- **robots.txt**: none (the address returns 404), so nothing is disallowed.
- Still sensible: keep the SC logo and ticket art off (images are off by default), say the data comes from the SC Education Lottery, and keep requests gentle (one pass a day is plenty; the site updates once a day around 11 AM Eastern).

## Run it

Node 18 or newer, no installs.

```
node bin/run.mjs --out out/sc-latest.json                 # live: 1 list page + 1 page per on-sale game, 1.5 s apart
node bin/run.mjs --fixtures fixtures --out x.json --now 2026-12-04T20:00:00Z   # offline, from the pages saved Dec 4
node test/parse.mjs                                        # offline parser + shape test
node test/check-wa.mjs path/to/washington/latest.json      # proves the shared model still matches Washington
```

Options: `--prev old.json` (events, tickets per day, days left), `--ended` (also read games marked "No longer available to purchase"), `--images` (ticket art URLs in `img`).

## Where each number comes from

| Field | Source |
| --- | --- |
| game list, price, start date, last day to sell / claim, on sale or not | `/Games/PrizesRemaining` |
| prize tiers: `total` | game page, "Number of Prizes at Start of Game" |
| prize tiers: `rem` | game page, "Estimated Number of Unclaimed Prizes" |
| `odds` | game page, "Overall Odds: 1 in X" |
| `source_updated` | game page, "Last Updated" (for example `12/04/2026 11:00 AM`) |
| `printed` | estimated from odds × total winners, the same way Washington does it (SC doesn't state a print run) |

The list page mislabels two columns (its "Number of … Top Prizes" cell holds the top prize value), so the loader reads those two cells by position.

## Sample

`sample/sc-latest.json`: 41 on-sale games from the Dec 4, 2026 pages (14 more are listed as no longer for sale and are skipped). Top pick that day: Winning Spree ($10).

## Plugging it in

Same as the Texas loader: `src/model.js` is the shared model (identical copy), `src/index.js` exports `loadSouthCarolina({ fetch, prev, now })` and returns `{ snapshot }`. The Texas `worker.example.js` works with this loader by swapping the import. In the app, pick the data file by state and swap the Washington wording.
