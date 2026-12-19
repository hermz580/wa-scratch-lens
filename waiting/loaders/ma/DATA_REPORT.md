# Massachusetts data report

Source: masslottery.com, public JSON and pages, read Dec 10, 2026. Sample: `sample/ma-latest.json`.

## (a) Published per game

| Field | Published? | Where / notes |
| --- | --- | --- |
| price | yes | games list `price` |
| overall odds | yes | games list `odds` "1 in X". The game page shows the same as "Overall Odds". |
| print run | yes, approximate | "Prize structure is based on the sale of approximately N tickets". A few games drop "approximately". One game (547) states a wrong number. |
| per-tier total | yes, exact | `totalPrizes` / "N Start" |
| per-tier remaining | yes, exact | `prizesRemaining` / "N Remaining" |
| per-tier claimed | yes, exact | `paidPrizes` / "N Claimed". Start = claimed + remaining on every tier. |
| exact or estimated counts | exact | Counts are claims, not sales: remaining prizes may already be sold. |
| update timestamp | **no** | The page only says "Every effort is made to update this information hourly". |
| top-prize odds | yes | Every tier has its own odds, top tier included. |
| start date | yes | `startDate`, or "Start Date: M/D/YYYY" on the page |
| last day to sell / claim | no | Not in the game data. Claim deadlines for closing games appear only as text on the Legal Notice page. |
| est. payout | page text only | "NN.NN% Est. Payout". Unreliable: 80.20% appears on 22 games and 14 pages leave it blank. Not used. |

## (b) Missing compared with South Carolina

- The "Last Updated" time. `source_updated` is the read time, and `extra.source_updated_is_read_time` is true.
- Last day to sell and last day to claim.
- An explicit on-sale or not-on-sale flag. MA lists only current games and tags some "Expiring Game" (tile flag "Ending Soon").

MA gives more than SC in three places: a stated print run, claimed counts, and per-tier odds.

## (c) Special prize types

The sample has no free-ticket or merchandise prizes, so no tier has `value: null`.

It has 91 annuity tiers in 55 of its 109 games. Each is valued at its nominal total and listed in `extra.annuities` with `per`, `every`, `for`, `years_counted` and `basis`.

| Label form | Tiers | Value used |
| --- | --- | --- |
| `$X ($YK/YR/20YRS)` | 85 | X (the stated total) |
| `$2,400,000 ($20K/MO/10YRS)` | 1 | 2,400,000 |
| `$1,000,000 A Year For Life` | 1 | 20,000,000. This is Mass Lottery's own `prizeAmount`; the game list says "/Min 20 Yrs". |
| `$N/WK/LF` (week for life) | 4 | N × 52 × 20. This applies the same 20-year rule and is **our assumption**: the game list gives only the weekly amount. |

Valuing annuities at the nominal total, not the cash value, makes modeled returns a few points higher than the Lottery's own payout figures.

## (d) Needs new app logic

1. **No as-of time.** Show "checked at" (read time), and note that the site says it updates hourly.
2. **Claims-based counts inflate nearly sold-out games.** In the sample, three games model above 100% current return. Each has 94–99.6% of its prizes claimed but one or two big annuity prizes unclaimed:
   - 340 Fabulous Fortune: 210%
   - 387 Billion Dollar Extravaganza: 181%
   - 413 $4,000,000 Bonus Loot: 161%

   413 ranks #1 and 340 ranks #3. The app needs a cap or demotion when most prizes are claimed. The model already adds an "N% of winning prizes reported claimed" reason above 90%, but it does not change the score.
3. **"Expiring Game" (35 of 134 scratch games).** These are still on sale. Decide whether to rank them, label them, or hide them. `extra.expiring` marks them.
4. **Annuity valuation.** Nominal totals are used (see (c)). If the app wants cash value, MA does not publish it.
5. **Print-run check.** The loader drops a stated print run that disagrees with odds × total prizes by more than 2%. This happened once, for game 547, and is noted in `errors`.

## (e) Sample

109 games, read Dec 10, 2026, about 12:30–12:50 AM Eastern. The sample was built with `--now 2026-12-10T06:00:00Z`, so `source_updated` reads "12/10/2026 1:00 AM".

The live list has 134 scratch games. 25 "Expiring Game" ones are not in the fixtures because of the request budget; a live run reads them.

## (f) Problem-gambling helpline

**Massachusetts Problem Gambling Helpline: (800) 327-5050.** Free, confidential, 24/7.

- Read in the masslottery.com site footer, on the saved game page `https://www.masslottery.com/games/draw-and-instants/jingle-jumbo-bucks-100x-2026`: "Massachusetts Problem Gambling Helpline (800)-327-5050".
- Official state page (Department of Public Health, Office of Problem Gambling Services): https://www.mass.gov/orgs/office-of-problem-gambling-services. This page lists "Massachusetts Problem Gambling Helpline (800) 327-5050". I read it in a search excerpt of that page, not a full page read.
- mass.gov also says to call or text "GAMB" to 800-327-5050.

## (g) Terms noticed

The following was noted, not researched or interpreted.

https://www.masslottery.com/about/legal-notice:

> **Restrictions on use** - This site is owned and operated by the Massachusetts State Lottery Commission, and contains material which is derived in whole or in part from material supplied by vendors and is protected by international copyright and trademark laws. You may not modify, copy, reproduce, republish, upload, post, transmit or distribute in any way any material from this site including code and software. You may download material from this site for your personal, non-commercial use only, provided you keep intact all copyright and other proprietary notices.

The same page also has an "as is" disclaimer: "The Lottery does not warrant or make any representations regarding the use or the results of the use of the materials in this site ... in terms of their correctness, accuracy, timeliness, reliability or otherwise."
