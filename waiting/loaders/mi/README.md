# Michigan loader for Scratchtastic

Reads the Michigan Lottery's public instant-game pages and writes a file in the same shape as Washington's `data/latest.json`, so the app can show Michigan with the same scores, verdicts and reasons. **Not live.** Nothing here is deployed or wired into the app.

## Terms, read Dec 10, 2026

This is a reading of the site's own words, not legal advice. Quotes and gaps are in `DATA_REPORT.md` (g).

- **Terms of Use** (https://www.michiganlottery.com/terms-of-use, effective May 25, 2018): grants "limited permission to use the Services and content for their intended purposes only", and has an Intellectual Property clause that forbids reproducing, publishing or exploiting the content "for any business purpose, without our express written consent." There is also a load clause (no "unreasonable or disproportionately large load"). This makes Michigan a "check before launch" state, not a "won't object" one.
- **robots.txt**: not read.
- Footer: "in the event of any discrepancies, the official records maintained by the Michigan Lottery shall prevail."

## Run it

Node 18 or newer, no installs.

```
node bin/run.mjs --out out/mi-latest.json                  # live: 1 list page + 1 page per game, 1.5 s apart (see "Live mode" below)
node bin/run.mjs --fixtures fixtures --out x.json --now 2026-12-09T20:00:00Z   # offline, from the pages saved Dec 9-10
node test/parse.mjs                                         # offline parser + shape test
```

Options: `--prev old.json` (events, tickets per day, days left), `--keep-no-odds` (keep games whose odds could not be read, with `odds: null`), `--images` (ticket art URLs in `img`), `--now ISO`.

## Sources

| Page | Address |
| --- | --- |
| Prizes Remaining report (all games) | https://api.michiganlottery.com/resources/instant-games-prizes-remaining |
| Game page (www, Next.js) | `https://www.michiganlottery.com/games/{slug}`, for example `/games/0742-instore-instant-back-to-the-future` |
| Game page (api host, fallback) | `https://api.michiganlottery.com/games/{slug}`, the link the report itself uses |

The slug comes from the report's own link for each game (`&amp;` decoded). It can hold `$`, `&`, `'`, `!`, commas, `%20` and `%E2%84%A2` (TM), so it is used exactly as linked.

## Where each number comes from

| Field | Source |
| --- | --- |
| game list, `id` ("Game Number"), name, price, release date | Prizes Remaining report, one card per game |
| prize tiers: `total` | report, "START" column |
| prize tiers: `rem` | report, "REMAINING" column ("unclaimed prizes and include tickets that may or may not have already been sold") |
| `odds` | game page: www "Odds 1 in X", or api host "Overall Odds: 1 in X" |
| `source_updated` | report, "Updated: Wed, Dec 9, 2026 at 3:20 AM" (one time for all games) |
| `extra.page_updated` | game page, "Updated December 9, 2026" (date only) |
| `extra.win_up_to` | game page, "Win Up To" / "Top Prize:" |
| `printed` | estimated from odds × total winners, the same way Washington does it (Michigan doesn't state a print run) |

Tiers come from the report, not the game pages, so every game shares one refresh time. The game pages show the same table, but a few were refreshed a day earlier (`page_updated` 2026-12-08), so their counts can differ slightly.

## Quirks

- The www game page answers 404 for some games, mostly the newest. The loader then tries the same slug on api.michiganlottery.com. In the saved set, 12 games came from the api host; 2 (709, 732) had no www page and their api page was not read (fetch budget), so they are skipped with a note. `--keep-no-odds` keeps them with `odds: null`. In the sample, the note for those two says "HTTP 404" for the api address too: that is the fixture reader saying the page isn't saved, not the site.
- Michigan publishes no top-prize odds, no last day to sell and no last day to claim.
- Every prize in the saved report is a plain dollar amount. A non-dollar label would be kept with `value: null`.

## Live mode (untested)

The saved pages were read with a browser-rendering tool, because this sandbox can't reach the site directly. The www game pages are server-rendered (the odds and prize table are in the HTML), so plain `fetch` should work for them. The Prizes Remaining report and the api-host game pages are React pages: plain `fetch` may get an empty shell. Check this before going live; if it is empty, the report needs a rendered fetch or the JSON it loads.

## Sample

`sample/mi-latest.json`: 103 games from the Dec 9, 2026 report (105 listed, 2 skipped for missing odds). Top pick that day: 100X ($20).

## Plugging it in

Same as the South Carolina loader: `src/model.js` is the shared model (identical copy), `src/index.js` exports `loadMichigan({ fetch, prev, now })` and returns `{ snapshot }`.
