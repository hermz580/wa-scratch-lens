# Florida data report

Read Dec 10, 2026 from floridalottery.com (about 88 page reads: scratch-offs and list pages, games-ending, 78 game pages, terms, play-responsibly, robots.txt; all public, no sign-in, no block or human check met).

## (a) What Florida publishes per game

| Field | Published? | Where |
| --- | --- | --- |
| Ticket price | Yes | list page "Ticket Price" (the game page doesn't state it plainly) |
| Overall odds | Yes | game page "Overall Odds 1:3.38" |
| Print run | **No** | estimated as odds x total winners, like Washington |
| Per-tier total AND remaining | Yes, both | game page "Prizes Remaining", e.g. "3 of 6" |
| Exact or estimated? | Not stated. Counts are whole numbers with no "estimated" label; the page adds: "Prizes, including the top prizes, may be unavailable at time of ticket purchase due to prior sale or other causes occurring in the normal course of business." | game page |
| Update time stamp | **No** | none on the list or game pages |
| Top-prize odds | Yes, and every tier's odds | game page "Odds of Winning", "1-in-2233700" |
| Start date | Yes | "Launch Date" |
| Last day to sell / claim | Only for ending games | "Purchase By" / "Redeem By" ("TBD" otherwise) |

## (b) Missing compared with South Carolina

- No "Last Updated" time stamp (SC has one per game page). `source_updated` is `null`; `extra.read_at` records when we read it.
- Last day to sell / claim only once a game is ending (SC lists them for every game).
- Nothing else is missing. Florida has more than SC in one respect: odds for every tier.

## (c) Special prize types and how they are handled

- **Week-for-life annuities**: 4 games, #1599 ($1,000 WK/LIFE), #1600 ($2,500), #1601 ($5,000), #1602 ($10,000/WK/LIFE), each the top tier. There is no nominal total for "life", so the tier gets `value: null` (return shown as "at least"), stays first, and `extra.annuities` gives `{per, every:'week', for:'life', nominal_20_years}`. The 20-year figure is a display aid only, not a published value; Florida's pages state no guaranteed term or cash option.
- **Multiple top-prize levels** (e.g. $25,000,000 and $1,000,000 on $50 games): both are ordinary cash tiers; the list page repeats the game, the loader de-duplicates.
- **Reordered games** (`*` on the list, 9 games): counts include later shipments. Kept as published; `extra.reordered: true`.
- **Multipliers** ("5X", "300X" symbols): only in the how-to-play text; the prize table already lists the resulting amounts. Nothing to do.
- **Second-chance** ("Bonus Play" promotions, e.g. "Enter your eligible non-winning tickets ... for a chance to win up to $20,000"): text only, not a prize tier; not counted.
- **Free tickets / merchandise**: none seen in the 78 games.

## (d) Needs new app logic

1. **Rendered pages.** Both tables are drawn in the browser. A live job needs a headless browser or rendering service; plain fetch returns no data. (The page's back-end call was not used, since that would mean lifting a key or token from the site's page.)
2. **No as-of time.** The app should show "read at" time for Florida instead of the state's update time, and can't tell when Florida last refreshed.
3. **Annuity top prizes.** Decide whether to keep them as non-cash (current: return is a floor) or give them a value (e.g. 20-year nominal from `extra.annuities`).
4. **Reordered games.** Totals can grow overnight; `tickets_per_day` / `days_left` can look odd on that day.
5. Optional: per-tier odds would allow a better printed-ticket estimate (tier odds x tier total) than the shared model's odds x all winners.

## (e) Sample

78 games on sale (78 ranked, 0 upcoming), read 2026-12-10. 8 games end sales 2026-12-18 (#5048, #5060, #1562, #1567, #1569, #1581, #1582, #1629). Prices $1, $2, $3, $5, $10, $20, $30, $50. Tiers per game: 3 to 23. 11 games show 0 top prizes left. Florida publishes no update time, so this is the read date, not an as-of date.

## (f) Problem-gambling helpline

"Florida's Dedicated Problem Gambling Helpline", phone **(833) 752-9947** (website playwise.org), read on https://floridalottery.com/play-responsibly. The same page also lists the National Problem Gambling Helpline 1-800-MY-RESET and Gamblers Anonymous (855) 222-5542.

## (g) Terms

https://floridalottery.com/terms-of-use, "Copyright": "All content included on this site is the property of the Florida Lottery or its affiliates and is protected by copyright law. You may not produce, publish, transmit, distribute, display, modify, create derivative works from, or exploit in any way, in whole or in part, any of the contents of this site or any related software without the prior written consent of the Florida Lottery or unless authorized under these Terms and Conditions."

"Trademarks": "The name "Florida Lottery," all other lottery and game names, and the graphics and logos displayed on this website are the property of the Florida Lottery and may not be used without the prior written permission of the Florida Lottery."

robots.txt (https://floridalottery.com/robots.txt) disallows nothing. The copyright clause is the one to clear (written consent) before launch.
