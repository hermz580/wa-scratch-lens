# Florida loader for Scratchtastic

Reads the Florida Lottery's public scratch-off pages and writes a file in the same shape as Washington's `data/latest.json`, so the app can show Florida with the same scores, verdicts and reasons. **Not live.** Nothing here is deployed or wired into the app.

## Before launch: read the terms

Checked Dec 10, 2026. This is a reading of the site's own words, not legal advice.

- **Terms of Use** (https://floridalottery.com/terms-of-use), "Copyright": "All content included on this site is the property of the Florida Lottery or its affiliates and is protected by copyright law. You may not produce, publish, transmit, distribute, display, modify, create derivative works from, or exploit in any way, in whole or in part, any of the contents of this site or any related software without the prior written consent of the Florida Lottery or unless authorized under these Terms and Conditions."
- "Trademarks": game names, graphics and logos "may not be used without the prior written permission of the Florida Lottery."
- **robots.txt**: `User-agent: *` / `Disallow:` (nothing disallowed).
- So, unlike South Carolina, Florida is **not** on the "won't object" list. Ask the Florida Lottery for written consent (or have a lawyer look) before showing Florida data in the app. Keep ticket art off (images are off by default).

## Run it

Node 18 or newer, no installs.

```
node bin/run.mjs --fixtures fixtures --out x.json --now 2026-12-10T17:00:00Z   # offline, from the pages saved Dec 10
node test/parse.mjs                                        # offline parser + shape test
node test/check-wa.mjs path/to/washington/latest.json      # proves the shared model still matches Washington
```

Options: `--prev old.json` (events, tickets per day, days left), `--images` (ticket art URLs in `img`).

### Live mode needs a renderer

floridalottery.com builds both tables in the browser (Vue). A plain `fetch` of either address returns the page shell with no prize data, and this sandbox's network refuses the host anyway, so the fixtures were read through a rendering scraper. To run live, pass `loadFlorida({ fetch })` a function that returns the **rendered** HTML for a URL (a headless browser, or a rendering service). The page's data comes from a back-end call; this loader does not use it, because it would mean taking a key or token out of the site's own page.

Requests per run: 1 list page + 1 page per game (78 on Dec 10), 1.5 s apart by default.

## Where each number comes from

| Field | Source |
| --- | --- |
| game list (on-sale games only), `cost` | `/games/scratch-offs/top-remaining-prizes`, "Ticket Price" column |
| prize tiers: `total` | game page `/games/scratch-offs/view?id=N`, "Prizes Remaining" column, the `Y` in "X of Y" |
| prize tiers: `rem` | same cell, the `X` in "X of Y" |
| per-tier odds (`extra.tier_odds`, `extra.top_prize_odds`) | game page, "Odds of Winning" column, "1-in-N" |
| `odds` | game page header, "Overall Odds 1:3.38" |
| `extra.start_date` | game page, "Launch Date" |
| `extra.last_sell`, `extra.last_claim` | game page, "Purchase By" / "Redeem By" (the site shows "TBD" until a game is ending, which becomes `null`) |
| `extra.reordered` | list page, a `*` after the top-prize count ("games that have been reordered or have been delivered to the Florida Lottery in more than one shipment") |
| `source_updated` | **none**: Florida shows no update time; it is `null`, and `extra.read_at` holds the time we read the page |
| `printed` | estimated from odds x total winners, the same way Washington does it (Florida doesn't state a print run) |

## Quirks

- Some $20 to $50 games have two top-prize levels (for example $25,000,000 and $1,000,000), so they appear twice on the list page. The loader keeps one game and records both rows in `top_rows` (parser output only).
- Week-for-life games (#1599 to #1602) list the top prize as "$1,000 WK/LIFE" etc. That tier gets `value: null` (so the return is shown as "at least"), stays first, and `extra.annuities` holds the weekly amount plus a 20-year nominal figure for display only. Florida's pages don't state a guaranteed term or a cash value.
- Reordered games (`*`): the "Y" counts grow when a new shipment arrives, so `sold_pct` and `drift` can jump on that day.
- The fixtures are trimmed copies of the rendered pages (the scratch-off component only; scripts, page header/footer and SVG icons removed) to keep the folder at ~1 MB. `fixtures/full/1646.rendered.html` is one untrimmed rendered page; the test proves both parse the same.

## Sample

`sample/fl-latest.json`: 78 on-sale games read Dec 10, 2026 (8 of them end sales on Dec 18, 2026). Top pick that day: 100X The Cash ($10).

## Plugging it in

Same as the South Carolina loader: `src/model.js` is the shared model (identical copy), `src/index.js` exports `loadFlorida({ fetch, prev, now })` and returns `{ snapshot }`, with `state: 'FL'`. The Texas `worker.example.js` works by swapping the import, once the `fetch` it passes returns rendered HTML.
