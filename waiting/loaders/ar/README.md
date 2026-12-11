# Arkansas loader for Scratchtastic

Reads the Arkansas Scholarship Lottery's public instant-game pages and writes a file in the same shape as Washington's `data/latest.json`, so the app can show Arkansas with the same scores, verdicts and reasons. **Not live.** Nothing here is deployed or wired into the app.

See DATA_REPORT.md for what Arkansas does and doesn't publish.

## Terms: Arkansas is NOT on the "won't object" list

Checked Dec 10, 2026. This is a reading of the site's own words, not legal advice.

- **Disclaimer** (https://www.myarkansaslottery.com/disclaimer): "The OAL does not grant the right to use, copy or reproduce the ASL logo, game names, and graphics associated with OAL and ASL games and promotions, or any of the copyrighted content of this website without prior written permission from an authorized representative of the OAL."
- Every page footer: "OAL websites are not the final authority on games, winning numbers, jackpot amounts, or other information related to the Lottery."
- robots.txt was not checked.
- Showing game names needs permission by that wording. Ask the OAL (Office of the Arkansas Lottery) before launch, or get a lawyer's view. Keep the logo and ticket art off (images are off by default) and credit the Arkansas Scholarship Lottery.

## Run it

Node 18 or newer, no installs.

```
node bin/run.mjs --out out/ar-latest.json                  # live: 6 list pages + 1 page per listed game, 1.5 s apart (about 71 requests)
node bin/run.mjs --fixtures fixtures --out x.json --now 2026-12-10T17:00:00Z   # offline, from the pages saved Dec 10
node test/parse.mjs                                         # offline parser + shape test
```

Options: `--prev old.json` (events, tickets per day, days left), `--ended` (keep games past their Last Sell Date), `--images` (ticket art URLs in `img`).

## Where each number comes from

| Field | Source |
| --- | --- |
| game list | `/games/instant` and `?page=1..5` (12 games a page; the last page number comes from the pager) |
| game number, price, odds, prize range | game page: "Game No.", "price:", "odds of winning:", "Prize range:" |
| launch date, last sell / last redeem date | game page: "Launch Date:", "Last Sell Date:", "Last Redeem Date:" (often "To Be Determined") |
| prize tiers: `total`, `rem` | game page table: "Total Prizes:" / "Estimated Prizes Remaining:" per "Tier Prize Description:", plus "Total Prize Amount:" / "Estimated Prize Amount Remaining:" |
| `odds` | game page, "odds of winning: 1 in X" |
| `printed` | **estimated** from odds × total winners, the same way Washington and South Carolina do it (Arkansas doesn't state a print run) |
| `source_updated` | **the time we read the pages**, in Central time (`12/10/2026 11:00 AM`). Arkansas shows no update time, only "Prizes remaining are updated daily." `extra.source_updated_is_read_time` is `true` |
| `extra.total_amount_remaining` | game page, "Total Amount Remaining: 11,918,120.00" |

On sale = listed, and the Last Sell Date is today or later (or "To Be Determined").

## Quirks

- Remaining counts are estimates built from claims: "All prizes remaining are estimated according to winning tickets that have already been claimed. The ASL is unable to determine how many winning tickets were lost or purchased but as of yet remain unclaimed." Sold-but-uncashed tickets therefore still count as remaining, which pushes the current return up (Instant Million: 86% now against 77% at launch). Scores run high for that reason. SC's counts are estimates in the same way.
- "All win combinations for each prize amount have been combined into the same prize tier row." So every tier is one prize amount.
- The list still shows games whose Last Sell Date has passed (8 on Dec 10, all 11/04/2026). They are left out and named in one entry in `errors`. `--ended` keeps them.
- Two games, 872 and 926 ("$50 or $100!"), have only 2 tiers.
- The loader checks each row: prize × remaining count must equal "Estimated Prize Amount Remaining". A mismatch is added to `errors` (the game is kept). The offline test also checks that the rows add up to "Total Amount Remaining". All 65 saved pages pass both checks.
- Three page addresses have ® or ™ in them. Their fixtures are saved under the URL-encoded name with every character other than letters, digits and `-` turned into `_` (for example `snowman-slingo_C2_AE.html`). `fixtureName()` in `bin/run.mjs` does the mapping.
- No top-prize odds and no print run on the pages. Each game page links a rules PDF, which was not read.

## Sample

`sample/ar-latest.json`: 57 games on sale, read Dec 10, 2026 (run with `--now 2026-12-10T17:00:00Z`). Top pick: Instant Million ($20).

## Plugging it in

Same as the South Carolina loader: `src/model.js` is the shared model (identical copy), `src/index.js` exports `loadArkansas({ fetch, prev, now })` and returns `{ snapshot }`. A Worker can run all of it with plain fetch.
