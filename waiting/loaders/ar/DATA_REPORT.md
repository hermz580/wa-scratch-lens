# Arkansas data report

Source: myarkansaslottery.com, public pages only. Read Dec 10, 2026 with the scraping service: 6 list pages, 65 game pages, the disclaimer page and the Play Responsibly page (73 requests). There was no bot check and no refusal. Direct requests from this sandbox were refused by the sandbox's own proxy, not by the site.

## Terms first

The disclaimer (https://www.myarkansaslottery.com/disclaimer) withholds the right to use "game names, and graphics ... or any of the copyrighted content of this website without prior written permission from an authorized representative of the OAL." Showing Arkansas game names needs that permission by this wording. See (g).

## (a) Fields Arkansas publishes per game

| Field | Published? | Where / note |
| --- | --- | --- |
| Ticket price | Yes | game page "price:" |
| Overall odds | Yes | game page "odds of winning:" (1 in 2.96 for Instant Million) |
| Print run | **No** | `printed` is estimated from odds × total winners, as for SC |
| Per-tier total AND remaining | Yes, every tier | "Total Prizes:" and "Estimated Prizes Remaining:", plus dollar amounts for both |
| Exact or estimated | **Estimated** | "All prizes remaining are estimated according to winning tickets that have already been claimed. The ASL is unable to determine how many winning tickets were lost or purchased but as of yet remain unclaimed." |
| Update time stamp | **No** | only "Prizes remaining are updated daily." `source_updated` is the time we read the pages (Central time), flagged with `extra.source_updated_is_read_time: true` |
| Top-prize odds | **No** | `extra.top_prize_odds: null` |
| Dates | Yes | "Launch Date:", "Last Sell Date:", "Last Redeem Date:" (often "To Be Determined") |
| Total money left | Yes | "Total Amount Remaining:" (`extra.total_amount_remaining`) |

## (b) Missing compared with South Carolina

- A "Last Updated" time stamp (we use the read time).
- Nothing else that the model uses. SC also has no print run and also estimates remaining counts. Arkansas adds the dollar columns, which the loader uses as a check.

## (c) Special prize types

- All tiers are cash amounts. No free-ticket or merchandise tiers on the 65 pages. No tier has `value: null`.
- **Second chance**: "Play It Again" entries are mentioned on every page ("Last Redeem Date is also the final Play It Again entry deadline for this game"). Not a prize tier.
- **Annuity**: two games have a $1,000,000 top prize, Instant Million and $1,000,000 Supreme. Their pages don't say how it is paid, and each page's linked rules PDF was not read. They are kept at the nominal amount, and nothing in `extra` marks them.
- **Multipliers** (200X, X50 Cash and so on): already counted in the prize amounts.

## (d) New app logic needed

1. **No update time.** `source_updated` is the read time. If the app shows "data as of", it should say "checked" for Arkansas (`extra.source_updated_is_read_time`).
2. **Ended games are still listed.** Games past their Last Sell Date are filtered out by date (8 on Dec 10). That needs today's date in Central time, which the loader handles.
3. **Two-tier games.** 872 and 926 ("$50 or $100!") have only 2 tiers, so the top-3 richness uses 2 tiers. The model runs fine; just be aware of it.
4. **Inflated remaining counts.** Because remaining counts include sold-but-uncashed tickets, the current return reads above launch (Instant Million 86% now against 77% at launch), and with the Washington-tuned thresholds Arkansas scores run high (top 5 between 92 and 100). The app may want an Arkansas-specific scale, or a note that Arkansas counts lag behind sales.

## (e) Games and as-of date

65 games listed. 57 on sale (8 past their 11/04/2026 Last Sell Date: 879, 871, 870, 869, 862, 861, 859, 854). All 57 are scored in `sample/ar-latest.json`. The pages were read 12/10/2026. The sample was built with `--now 2026-12-10T17:00:00Z`, so `source_updated` is `12/10/2026 11:00 AM` Central.

## (f) Problem-gambling helpline

**1-800-522-4700**, the National Council on Problem Gambling Helpline (call or text). Footer on every page: "Please play responsibly. For help, call or text the National Council on Problem Gambling Helpline at 1-800-522-4700, visit www.ncpgambling.org, or contact Gamblers Anonymous". The official page is https://www.myarkansaslottery.com/about/play-responsibly. It redirects to https://playershub.myarkansaslottery.com/ (help section), which says "National Problem Gambling Helpline 24/7 and Confidential Call or Text: 1-800-522-4700".

## (g) Terms read

https://www.myarkansaslottery.com/disclaimer:

> "The OAL reserves and protects its proprietary copyright and trademark rights in game names and graphics associated with ASL games and promotions. The OAL does not grant the right to use, copy or reproduce the ASL logo, game names, and graphics associated with OAL and ASL games and promotions, or any of the copyrighted content of this website without prior written permission from an authorized representative of the OAL."

Footer on every page: "OAL websites are not the final authority on games, winning numbers, jackpot amounts, or other information related to the Lottery."

This is a reading of the words, not legal advice. Prize counts are facts, but game names are named outright, so Arkansas should get written permission before it goes live.
