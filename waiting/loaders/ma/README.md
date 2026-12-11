# Massachusetts loader for Scratchtastic

Reads the Massachusetts State Lottery's public scratch-ticket data and writes a file in the same shape as Washington's `data/latest.json`, so the app can show Massachusetts with the same scores, verdicts and reasons. **Not live.** Nothing here is deployed or wired into the app.

Before launch, read the "Restrictions on use" clause quoted in `DATA_REPORT.md` (g). It is about copying material from the site, so the owner or a lawyer should weigh it. This README gives no view on it.

## Run it

Node 18 or newer, no installs.

```
node bin/run.mjs --out out/ma-latest.json            # live: 1 list request + 1 JSON request per scratch game, 1 s apart
node bin/run.mjs --fixtures fixtures --out x.json --now 2026-12-10T06:00:00Z --max-expiring 10   # offline, from the data saved Dec 10
node test/parse.mjs                                   # offline parser + shape test
node test/check-wa.mjs path/to/washington/latest.json # proves the shared model still matches Washington
```

Options:

- `--prev old.json`: previous snapshot, used for events, tickets per day and days left.
- `--now ISO`: run as if it were this time.
- `--max-expiring N`: read at most N games tagged "Expiring Game", newest first.
- `--no-expiring`: skip those games entirely.
- `--pages`: live, but read the rendered game pages instead of the JSON.
- `--images`: put Mass Lottery game-tile URLs in `img`.

The live loader uses plain `fetch` with `Accept: application/json`, so it can also run in a Cloudflare Worker.

## Sources

All public: no sign-in, no key. The site's own pages load these same addresses.

| What | Address |
| --- | --- |
| every game (scratch and draw) | `https://www.masslottery.com/api/v1/games` |
| one scratch game's prize table | `https://www.masslottery.com/api/v1/instant-game-prizes?gameID=<id>` |
| the same game as a web page | `https://www.masslottery.com/games/draw-and-instants/<identifier>` |

## Where each number comes from

| Field | Source |
| --- | --- |
| game list, `id`, `name`, `cost`, start date, "Expiring Game" / "New Game" tags | games list: `id`, `name`, `price`, `startDate`, `tags` (only `gameType: "Scratch"` is kept) |
| `odds` | games list `odds` "1 in 4.82". This is the same number as "Overall Odds" on the game page. |
| prize tiers: `total` | prizes JSON `totalPrizes` (page: "N Start") |
| prize tiers: `rem` | prizes JSON `prizesRemaining` (page: "N Remaining") |
| claimed per tier (`extra.tier_claimed`) | prizes JSON `paidPrizes` (page: "N Claimed"). Start = claimed + remaining exactly. |
| per-tier odds (`extra.tier_odds`), top prize odds | prizes JSON `odds` per tier (page: "1 in X odds") |
| `tickets_printed` | "Prize structure is based on the sale of approximately N tickets" (prizes JSON `prizeTierInfo`, or the page). It is used only if it agrees with odds × total prizes within 2%. |
| tier `value` | prize label. See Quirks for annuities. |
| `source_updated` | **read time**, in Eastern time. The site shows no as-of time; `extra.source_updated_is_read_time` is true. |
| `img` | games list `icon.url` (game tile). Only filled with `--images`. |

## Quirks

- **No as-of time.** The site only says "Every effort is made to update this information hourly." The app should word `source_updated` as "checked at", not "published at".
- **Annuity prizes are valued at their nominal total.** Each one is listed in `extra.annuities`.
  - `$1,000,000 ($50K/YR/20YRS)` counts as 1,000,000.
  - `$2,400,000 ($20K/MO/10YRS)` counts as 2,400,000.
  - `$1,000,000 A Year For Life` counts as 20,000,000. Mass Lottery's own prize JSON gives this value, and its game list says "/Min 20 Yrs".
  - `$100/WK/LF` counts as 100 × 52 × 20 = 104,000. This applies the same 20-year rule; it is our assumption, not a published figure.
- **Counts are claims.** "Remaining" means not yet claimed, and some of those tickets may already be sold. Near the end of a game, a few big unclaimed prizes push the model's current return above 100%. See `DATA_REPORT.md` (d).
- **"Expiring Game".** 35 of the 134 scratch games carry this tag (tile flag "Ending Soon"). They are still listed and still on sale, so they are read by default. `extra.expiring` marks them.
- **One bad print run.** The saved page for game 547 carries a print-run sentence that cannot be right: it would mean a $10 game paying out 120%. Its overall odds give a sensible print run, so the loader drops the stated number, the model estimates it from the odds, and a note goes into `errors`.
- **"Est. Payout" text** (game pages only) is kept in `extra.est_payout_pct` but not used. The same figure, 80.20%, appears on 22 different games, and 14 pages leave the number blank.
- **Tier order.** The page usually lists the top prize first, but some games whose top prize is gone list it last. The JSON comes in tier-number order. Both are sorted by value, so the top prize is first.
- **Fixtures are rendered pages.** The per-game JSON was too small for the page reader to save to disk, so the offline run reads trimmed copies of the rendered game pages (`fixtures/pages/`). The one JSON that was saved (`fixtures/api/433.json`) matches its page exactly, tier by tier, and the test checks this.

## Sample

`sample/ma-latest.json` holds 109 games read Dec 10, 2026 between about 12:30 and 12:50 AM Eastern: all 99 scratch games not tagged "Expiring Game", plus the 10 newest expiring ones. The other 25 expiring games were not saved because of the request budget; a live run reads all 134. The top pick in the sample is $4,000,000 Bonus Loot ($10), which is a nearly sold-out game. Read (d) in `DATA_REPORT.md` before trusting that pick.

## Plugging it in

Same as the other loaders:

- `src/model.js` is the shared model, an identical copy of South Carolina's.
- `src/index.js` exports `loadMassachusetts({ fetch, prev, now })` and returns `{ snapshot }`.
- Snapshots have `state: 'MA'`.
