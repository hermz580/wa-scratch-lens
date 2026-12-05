# New Mexico loader for Scratchtastic

Reads the New Mexico Lottery's public scratchers page and writes a file in the same shape as Washington's `data/latest.json`. The "Update lottery data" workflow runs it with `--images` and writes `docs/data/nm.json`; see the main README.

## Why New Mexico is on the "won't object" list

Checked Dec 4, 2026. This is a reading of the site's own words, not legal advice; a lawyer's look before launch is still worth it.

- **Legal disclaimer & privacy policy** (nmlottery.com): an accuracy disclaimer plus "Altering of Forms: Unauthorized attempts to upload information or change information contained in this website ... are strictly prohibited." That line is about changing their site, not reusing its numbers. There is no clause about copying, reuse, scraping or needing permission.
- **robots.txt**: disallows only `/wp-admin/` and a podcast cache. The scratchers page is allowed.
- Still sensible: keep NM logos and ticket art off (images are off by default), credit the New Mexico Lottery, and read once or twice a day.

## Run it

Node 18 or newer, no installs. One request per run.

```
node bin/run.mjs --out out/nm-latest.json                  # live
node bin/run.mjs --fixtures fixtures --out x.json --now 2026-12-04T20:00:00Z   # offline, from the page saved Dec 4
node test/parse.mjs                                         # offline parser + shape test
node test/check-wa.mjs path/to/washington/latest.json       # proves the shared model still matches Washington
```

Options: `--prev old.json`, `--images`, `--now ISO`.

## Where each number comes from

Everything is on `https://www.nmlottery.com/games/scratchers/`: name, price, start date, game number, "Approximate overall odds of winning ... 1 in X", and a table per game with Prize, Approx. Odds, Approx. # of Prizes (`total`) and Approx. Prizes Remaining (`rem`).

Two things differ from Washington:

- **No "as of" time.** The page doesn't say when the counts were updated, so `source_updated` is the time the loader read it (New Mexico time) and `extra.source_updated_is_read_time` is true. The app should word it as "checked at", not "published at".
- **Free-ticket prizes.** 34 of the 60 games have a "$N FREE TICKET" tier. Like Washington's non-cash prizes, these get `value: null`, so the return shows as "at least" and those games score lower than their true value. If you'd rather count a free ticket at its face price, change `money()` in `src/nm.js`; that's a product choice.

## Sample

`sample/nm-latest.json`: 60 games from the Dec 4, 2026 page. Top pick that day: Sizzling Riches ($20).

## Plugging it in

`src/model.js` is the shared model (identical copy of the Texas one). `src/index.js` exports `loadNewMexico({ fetch, prev, now })` and returns `{ snapshot }`. The Texas `worker.example.js` works by swapping the import.
