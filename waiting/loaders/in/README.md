# Indiana loader for Scratchtastic

Reads the Hoosier Lottery's public scratch-off pages and writes a file in the same shape as Washington's `data/latest.json`, so the app can show Indiana with the same scores, verdicts and reasons. **Not live.** Nothing here is deployed or wired into the app.

**Read DATA_REPORT.md first.** Indiana's game pages list only the larger prizes, so this loader also needs each game's prize structure from its official rules PDF (`fixtures/rules/`, compiled into `src/in-rules.js`). Lower-tier remaining counts are estimated.

## Terms: Indiana is NOT on the "won't object" list

Checked Dec 10, 2026. This is a reading of the site's own words, not legal advice.

- **Terms** (https://hoosierlottery.com/terms-and-conditions): "This website and the materials on or accessible via it may not be copied, distributed, published, licensed, used or reproduced in any way (save to the extent strictly necessary for, and for the purposes of, accessing and using this website) without the express written consent of the Lottery". The rights it lists include "database right". The same page says: "Information from the website ... should always be verified before relying upon it." and "This website is intended for use by residents of the state of Indiana."
- Every page footer: "Although every effort is made to ensure the accuracy of HoosierLottery.com information, mistakes can occur. In the event of any discrepancies, Indiana state laws and lottery regulations prevail."
- robots.txt was not checked.
- Before launch, get written consent from the Hoosier Lottery, or a lawyer's view. Keep the logo and ticket art off (images are off by default) and credit the Hoosier Lottery as the source.

## Run it

Node 18 or newer, no installs.

```
node bin/run.mjs --out out/in-latest.json                  # live: list + stats + 1 page per on-sale game, 1.5 s apart (about 70 requests)
node bin/run.mjs --fixtures fixtures --out x.json --now 2026-12-10T17:00:00Z   # offline, from the saved pages
node test/parse.mjs                                         # offline parser + shape test
node bin/build-rules.mjs                                    # recompile src/in-rules.js after adding fixtures/rules/<id>.md
```

Options: `--prev old.json` (events, tickets per day, days left), `--images` (ticket art URLs in `img`).

## Where each number comes from

| Field | Source |
| --- | --- |
| on-sale list, price, top prize, play type, second-chance flag, page link | list page `/games/scratch-off/`, "Current" tab only |
| game id, on-sale date, top prize unclaimed / total, odds | `/games/scratch-off/scratch-off-stats/` |
| prize tiers on the page: `total`, `rem` | game page table: "Total Winning Tickets", "Unclaimed" (larger prizes only) |
| every tier's `total`, `tickets_printed` (`printed`) | official rules PDF: "PRIZE STRUCTURE" table and "Based upon print quantity" (via `src/in-rules.js`) |
| `rem` for tiers the page leaves out | **estimated**: tier total × the remaining share of the page's tiers (top tier left out of that share when the page shows 3+ tiers). Listed in `extra.estimated_tiers` |
| `odds` | game page, "Estimated Overall Odds: 1 in X" |
| `source_updated` | game page, "Updated as of 2:42 AM ET on 12/08/2026" -> `12/08/2026 2:42 AM` (Eastern) |
| `extra.top_prize_odds` | rules PDF, top tier's "ODDS 1 IN" |

On sale = in the stats table **and** on the Current tab. A game is scored only when its rules are in `src/in-rules.js` and every tier the page shows matches the rules total exactly. Otherwise it is left out, listed in `errors`, and returned in `incomplete` from `loadIndiana()`.

## Quirks

- The page table is partial and says so: "The above table may not be inclusive of all prizes in the game." Most pages start at about $30; the $1 game 2564 shows only its $50 tier.
- Reorders: rules PDFs can carry an "AMENDMENT" with a new prize structure for a bigger print run (2626 does). Copy the amended table; the last PRIZE STRUCTURE in a file wins. The loader refuses a game whose page totals don't match its saved rules, which catches a reorder that hasn't been copied yet.
- The PDF linked from 2597's page is named `2598-Double-The-Money...pdf`, but its text is for game 2597. `build-rules` checks the game number in every file.
- 2646 ($1 Million Fortune): the $1,000,000 prizes are paid as a 20-year annuity or a $663,391 lump sum. Tiers keep the nominal $1,000,000; `extra.annuity` says so. The rules' "total value" counts the lump sum, so its payout (73.96%) is below our nominal launch return.
- The stats table and the game pages are refreshed at slightly different times. For 4 games the top-tier unclaimed count differs by a few (`extra.stats_top.matches_page`). The game page wins.
- 2570 HOOSIER DREAMS is in the stats table but has no card or page; it is skipped.
- The list page repeats cards in a "We think you'll enjoy" block. The parser ignores it, and it reads the "Closing" tab separately (16 games, none of them in the stats table).

## Sample

`sample/in-latest.json`: 43 scored games from pages showing "Updated as of 2:42 AM ET on 12/08/2026" (run with `--now 2026-12-10T17:00:00Z`). 68 games are on sale. The other 25 have no saved rules yet and are listed in `errors`. Top pick: RUBY 7s ($5).

## Plugging it in

Same as the South Carolina loader: `src/model.js` is the shared model (identical copy), `src/index.js` exports `loadIndiana({ fetch, prev, now })` and returns `{ snapshot, incomplete }`. A Worker can run the HTML part with plain fetch. The rules map has to be refreshed outside the Worker, by hand or by a server job that turns PDFs into text, whenever Indiana launches or reorders a game.
