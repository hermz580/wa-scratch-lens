# North Carolina loader for Scratchtastic

Reads the NC Education Lottery's public **Prizes Remaining** page (one page, every game on sale) and writes a file in the same shape as Washington's `data/latest.json`, so the app can show North Carolina with the same scores, odds and prizes-left views. The "Update lottery data" workflow runs it four times a day and writes `docs/data/nc.json`; a failed read keeps the last good file.

## North Carolina's conditions

Adam Owens, Director of Corporate Communication at the NC Education Lottery, wrote on Dec 10 and Dec 14, 2026 that the lottery's trademarks are not allowed (game names count as their property) and that the site's data is public information. On a call with Herman Harp on Dec 15, 2026 he said showing the data is OK as long as the app says it is not affiliated with the lottery. So:

- Games are shown by **game number and ticket price only** (`name` is always `Game #<number>`). The loader never reads a game's name.
- **No logos and no ticket art** (`img` is always `null`). The saved test page has names and images stripped.
- The NC tab shows a visible "not affiliated with or endorsed by the North Carolina Education Lottery" line, North Carolina's own problem gambling helpline, and links back to each game's page on nclottery.com.

## Run it

Node 18 or newer, no installs.

```
node bin/run.mjs --out out/nc.json                                       # live: one request to nclottery.com
node bin/run.mjs --fixture fixtures/prizes-remaining.html --out x.json --now 2026-12-15T22:40:00Z
node test/parse.mjs                                                      # offline parser + shape test
```

Option: `--prev old.json` (events, tickets per day, days left).

## Where each number comes from

| Field | Source |
| --- | --- |
| game number, price | each table's heading and its `price_N` class |
| prize tiers: `total`, `rem` | "Total" and "Remaining" columns (prizes not yet claimed) |
| `printed` | each level's printed odds × its prize count (they agree; the level with the fewest prizes is used, since its rounding matters least) |
| `odds` | printed ÷ all prizes at start |
| `source_updated` | "shows prizes not yet claimed through MM/DD/YYYY" under the tables |
| `extra.game_url` | the official game page link from the table heading |

If a reorder ever shows more prizes left than at the start, the count is capped at the start count and the game gets a note in `errors`.
