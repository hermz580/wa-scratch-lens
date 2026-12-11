# Virginia loader for Scratchtastic

Reads the Virginia Lottery's public Scratcher pages and writes a file in the same shape as Washington's `data/latest.json`, so the app can show Virginia with the same scores, verdicts and reasons. **Not live.** Nothing here is deployed or wired into the app.

## Terms, read Dec 10, 2026

This is a reading of the site's own words, not legal advice. Quotes are in `DATA_REPORT.md` (g).

- **Terms and Conditions** (https://www.valottery.com/termsandconditions, "Last Updated: July 1, 2026"): without written consent, you agree not to "copy, reproduce, ... display, publish, distribute, transmit, or otherwise make the Lottery Website or Mobile App, their content ... available to or through any third party". This makes Virginia a "check before launch" state, not a "won't object" one.
- **robots.txt**: only a sitemap line (`https://cdn.valottery.com/handler/sitemap.xml`), nothing disallowed.

## Run it

Node 18 or newer, no installs.

```
node bin/run.mjs --out out/va-latest.json                  # live: list API + 1 page per game, 1.5 s apart (see "Live mode" below)
node bin/run.mjs --fixtures fixtures --out x.json --now 2026-12-10T17:00:00Z   # offline, from the pages saved Dec 9-10
node test/parse.mjs                                         # offline parser + shape test
```

Options: `--prev old.json` (events, tickets per day, days left), `--ended` (also keep games past their End Date or told to stop selling), `--images` (ticket art URLs in `img`), `--now ISO`.

## Sources

| Page | Address |
| --- | --- |
| Scratcher Search (list) | https://www.valottery.com/scratcher-search |
| List API the search page calls | `POST https://www.valottery.com/api/v1/scratchers` (form fields `page`, `totalPages`, `filters[...]`) |
| List by price, as a browser renders it | `https://www.valottery.com/scratcher-search?price=5` (1, 2, 5, 10, 20, 30, 50) and `?category=promotional` |
| Game page | `https://www.valottery.com/scratchers/{id}`, for example `/scratchers/2390` |

## Where each number comes from

| Field | Source |
| --- | --- |
| game list, "Closing Soon" tag | Scratcher Search tiles (fixtures: the rendered price pages) |
| `id` | game page address (the page `<title>` is sometimes another game's, so it is not used) |
| name | game page `<h2 class="title-display">` |
| price | game page "Ticket Price" |
| prize tiers: `total` | game page, "Winning Tickets At Start" |
| prize tiers: `rem` | game page, "Winning Tickets Unclaimed" |
| `odds` | game page, "Odds of Winning Overall: 1 in X" |
| `extra.top_prize_odds` | game page, "Odds of Winning Top Prize: 1 in X" |
| `extra.start_date`, `end_date`, `last_claim` | game page "Start Date", "End Date", "Last Claim Date" (the last two only on closing games) |
| `extra.told_to_stop_selling` | game page notice "All Top Prizes Claimed ... Retailers have been told to stop selling this ticket." |
| `extra.annuity` | game page footnote "*All $1,000,000 prizes will be paid in annual installments for 30 years. Cash value = $476,000." |
| `source_updated` | `null`: Virginia shows no update time |
| `printed` | estimated from odds × total winners, the same way Washington does it (Virginia doesn't state a print run) |

## Quirks

- **Ended games stay listed.** 20 listed games have an End Date already past (7/17/2026 or 10/9/2026) and 4 more are "told to stop selling". All 24 carry the "Closing Soon" tag. They are skipped by default (`--ended` keeps them, with `extra.available: false`).
- **Promotional ticket.** #2386 "A Win For Education" is $0 and "not for sale"; always skipped.
- **Annuity top prizes** are starred (`$1,000,000*`). The tier keeps its nominal value; `extra.annuity` holds years and cash value. One page (#2425) has the footnote but no star on the table; the loader matches the footnote's amount to the tier.
- Top prizes on tiles are abbreviated (`$1M*`, `$100K`); the loader reads amounts from the game page table, which is written out in full.

## Live mode (untested)

The list on `/scratcher-search` fills itself in the browser from the list API (`POST`). A plain `GET` of the page returns only the first 18 tiles. Live mode posts to the API as the site's own script does (field names from the site's tile template); this could not be tested from here, because the reading tool only does `GET`. If the API refuses, the loader falls back to the plain page's 18 tiles and says so in `errors`. Game pages are server-rendered and parse with plain `fetch`.

## Sample

`sample/va-latest.json`: 65 on-sale games from the Dec 10, 2026 pages (90 listed). Top pick that day: LIFE OF LUXURY ($20), an annuity game; see `DATA_REPORT.md` (d).

## Plugging it in

Same as the South Carolina loader: `src/model.js` is the shared model (identical copy), `src/index.js` exports `loadVirginia({ fetch, prev, now })` and returns `{ snapshot }`.
