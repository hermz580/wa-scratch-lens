# New Jersey loader for Scratchtastic

Reads the New Jersey Lottery's public scratch-off data and writes a file in the same shape as Washington's `data/latest.json`, so the app can show New Jersey with the same scores, verdicts and reasons. **Not live.** Nothing here is deployed or wired into the app.

The NJ Terms & Conditions page could not be read from here (see `DATA_REPORT.md` (g)). Read it before launch.

## Run it

Node 18 or newer, no installs.

```
node bin/run.mjs --out out/nj-latest.json             # live: JSON API, 1 list request + 1 request per active game, 1 s apart
node bin/run.mjs --fixtures fixtures --out x.json --now 2026-12-10T06:00:00Z   # offline, from the rendered pages saved Dec 10
node test/parse.mjs                                    # offline parser + shape test
node test/check-wa.mjs path/to/washington/latest.json  # proves the shared model still matches Washington
```

Options:

- `--prev old.json`: previous snapshot, used for events, tickets per day and days left.
- `--now ISO`: run as if it were this time.
- `--images`: put NJ ticket thumbnail URLs in `img`.

## Sources

All public: no sign-in, no key.

| What | Address |
| --- | --- |
| every scratch-off game (JSON; the site builds its Active/Ended/Expired tabs from it) | `https://www.njlottery.com/api/v1/instant-games/games/?size=1000` |
| one game (JSON) | `https://www.njlottery.com/api/v1/instant-games/games/<00000>` |
| Active tab (web page) | `https://www.njlottery.com/en-us/scratch-offs/active.html` |
| one game (web page) | `https://www.njlottery.com/en-us/scratch-offs/<00000>.html` |

**Important:** both web pages are filled in by the browser from the JSON, so a plain `fetch` of a page gets no numbers. The live loader (and a Worker) must use the JSON with `Accept: application/json`.

From here the JSON answered 406 or 500, because without that header it tries to send XML. The JSON readers (`parseGameList`, `parseGameJson`) follow the field names in njlottery.com's own page templates and are tested only on a hand-made object. **Run one live check before relying on them.** The offline run and the sample use the rendered pages, which are tested.

## Where each number comes from

| Field | Page (tested) | JSON (from the site's templates) |
| --- | --- | --- |
| game list | Active tab game cards | list entries where `launchDate <= now < disableDate − 365 days`. This is the site's own Active rule in `instantgames.js`. |
| `id`, `name` | "Game # 01851", banner title | `gameId`, `gameName` |
| `cost` | "TICKET PRICE $ 2.00" | `ticketPrice` / 100 (cents) |
| start date | `<time datetime="3/30/2024">` | `launchDate` |
| tier `total` | "Total Prizes" | `winningTickets` |
| tier `rem` | "PRIZES REMAINING" | `winningTickets − claimedTickets` for prizes of $600 and up, `winningTickets − paidTickets` below that (the site's own rule) |
| tier label / `value` | "Prize Amount" | `tierType` 1 → `prizeAmount` / 100. Otherwise `prizeDescription`. |
| `tickets_printed` | "Tickets Printed : 7,403,550" (exact) | `totalTicketsPrinted` |
| `odds` | **derived**: tickets printed ÷ total prizes, 2 decimals. NJ prints no overall-odds number. | same |
| `extra.stated_odds_1_in` | "On the average, better than 1 ticket in 5 wins a prize" | not in JSON |
| `extra.est_payout_pct` | "allocates approximately 63% of the gross receipts, net of free tickets, to prizes" | not in JSON |
| `source_updated` | **read time**, in Eastern time. No as-of time is published; `extra.source_updated_is_read_time` is true. | same |
| `img` | `/content/dam/portal/images/instant-games/<00000>/thumb-rc.png`. Only filled with `--images`. | same |

## Quirks

- **No overall odds.** `odds` is derived from the exact print run; `extra.odds_basis` says so. The game text's "better than 1 ticket in N" line is kept as `extra.stated_odds_1_in`.
- **Free tickets.** 60 of the 69 games have a "FREE $N TICKET" tier. Like Washington's non-cash prizes, these get `value: null`, so the return shows as "at least". `extra.free_tickets` keeps the face value, in case the app wants to count it.
- **Annuities are valued at the nominal total.**
  - `$1,000,000*`: the page footnote says it is paid as 25 yearly payments, with a lower cash option. The loader values it at 1,000,000 and keeps `per`, `years_counted` and `cash_option` in `extra.annuities`.
  - Two games (1985, 2001) mark a prize with `*` but give no terms.
  - `$10,000 A MONTH/LIF` (game 1948) is valued at the game's stated guaranteed minimum, $3,000,000, payable in 25 annual installments.
- **Remaining means not yet claimed.** The page says: "Any of the prizes listed below may have been purchased, but not yet claimed." Counts update daily.
- **The print run can grow.** For example, "Approximately 4.8 million ... tickets are initially planned" against "Tickets Printed 7,403,550" on game 1851. The loader uses Tickets Printed.
- **Fixtures** are trimmed copies of the rendered pages: the banner, prize table and game text are kept. Nothing else from the page is kept, including the page's map key, which is never used.

## Sample

`sample/nj-latest.json` holds all 69 active games, read Dec 10, 2026 between about 12:35 and 1:00 AM Eastern. The top pick that day was $5,000,000 Fortune ($30).

## Plugging it in

Same as the other loaders:

- `src/model.js` is the shared model, an identical copy of South Carolina's.
- `src/index.js` exports `loadNewJersey({ fetch, prev, now })` and returns `{ snapshot }`.
- Snapshots have `state: 'NJ'`.
