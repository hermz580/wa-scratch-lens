# Indiana data report

Source: hoosierlottery.com, public pages only. Read Dec 8 to 10, 2026 with the scraping service: the list page, the stats page, 68 game pages, 43 rules PDFs and the terms page (114 requests). There was no bot check and no refusal. Direct requests from this sandbox were refused by the sandbox's own proxy, not by the site.

## Terms first

The terms page (https://hoosierlottery.com/terms-and-conditions) says: "This website and the materials on or accessible via it may not be copied, distributed, published, licensed, used or reproduced in any way (save to the extent strictly necessary for, and for the purposes of, accessing and using this website) without the express written consent of the Lottery or, if applicable, its licensor." Its list of rights covers "database right". That is a likely blocker for showing Indiana numbers without written consent. See (g).

## (a) Fields Indiana publishes per game

| Field | Published? | Where / note |
| --- | --- | --- |
| Ticket price | Yes | list card `data-price`, game page |
| Overall odds | Yes | game page: "Estimated Overall Odds: 1 in 3.67" (2453); also in the rules PDF |
| Print run | Yes, PDF only | rules PDF: "Based upon print quantity: 3,626,200". Amended when a game is reordered |
| Per-tier total AND remaining | **Partly** | game page "Total Winning Tickets" / "Unclaimed", for the larger prizes only ("The above table may not be inclusive of all prizes in the game."). All tiers with totals (no remaining) are in the rules PDF |
| Exact or estimated | As reported for page tiers; **estimated by us** for tiers the page leaves out | Indiana does not call its counts estimates. Unclaimed counts still include tickets that were sold and not cashed |
| Update time stamp | Yes | game page: "Updated as of 2:42 AM ET on 12/08/2026" |
| Top-prize odds | Yes, PDF only | rules PDF, top tier's "ODDS 1 IN" (`extra.top_prize_odds`) |
| Start date | Yes | stats table / game page "Sale Date" |
| End dates | No | the list has a "Closing" tab (16 games) with no dates |

## (b) Missing compared with South Carolina

- Remaining counts for the lower tiers (SC gives every tier). We fill them in as an estimate: each missing tier gets the same remaining share as the page tiers. Listed in `extra.estimated_tiers`, with the basis in `extra.rem_estimate`.
- Last-day-to-sell and last-day-to-claim dates.
- Indiana has two things SC lacks: a real print run (so `printed` is exact, not estimated) and top-prize odds.

## (c) Special prize types

- **Annuity**: 2646 $1 Million Fortune. "Each prize of one million dollars ($1,000,000) will be paid as an annuity over twenty (20) years, or as a lump sum payment of six hundred sixty-three thousand, three hundred and ninety-one dollars ($663,391)." Kept at the nominal $1,000,000. `extra.annuity` holds the years, lump sum and a note.
- **Multipliers** ("50X", "Multiplier" games): already counted in the prize amounts. Nothing extra is needed.
- **Second chance**: 4 scored games have the list card's second-chance flag (`extra.second_chance`). It is not a prize tier.
- **Free tickets / merchandise**: none in the 43 rules files read. No tier has `value: null`.

## (d) New app logic needed

1. **A rules step outside the Worker.** Full prize lists and print runs are only in PDFs. They are copied by hand into `fixtures/rules/<id>.md` and compiled by `node bin/build-rules.mjs` (it checks the game number, the print run, that the prizes add up to the Total row, and the total value). New games show up without rules until someone adds them. Today 25 of 68 games are waiting and are left out (listed in `errors`; `loadIndiana()` also returns them as `incomplete`).
2. **Reorders.** If a page's tier totals stop matching the saved rules (a reorder with an amended structure), the game is refused with an error until the rules file is updated. 2626 already runs on its Amendment #1 numbers.
3. **Estimated lower tiers.** The app could show estimated rows differently. They are listed in `extra.estimated_tiers`.
4. **Annuity.** If the app ever shows "cash value", use `extra.annuity.lump_sum`. The rules' own payout figure for 2646 (73.96%) counts the lump sum.
5. Small: the stats page and the game pages are refreshed at different times. For 4 games the top-prize unclaimed count differs a little (`extra.stats_top.matches_page`). The game page is used.

## (e) Games and as-of date

68 games on sale: in the stats table and on the "Current" tab. 2570 HOOSIER DREAMS is in the stats table with no page, so it is skipped. 43 are scored in `sample/in-latest.json`. Data is "Updated as of 2:42 AM ET on 12/08/2026" (`source_updated` `12/08/2026 2:42 AM`). The sample was built with `--now 2026-12-10T17:00:00Z`.

## (f) Problem-gambling helpline

**1-800-994-8448**. Footer on every hoosierlottery.com page: "Problem Gambling? Call 1-800-994-8448 or Chat Now" and "Problem Gambling Helpline: 1-800-994-8448". Official page: https://hoosierlottery.com/positive-play/ (resources at https://hoosierlottery.com/positive-play/responsible-gaming-resources/). Those two pages are linked from the footer but were not opened.

## (g) Terms read

https://hoosierlottery.com/terms-and-conditions:

> "The Intellectual Property Rights in this website and the materials on or accessible via it belong to the Lottery or its licensors. For these purposes, "Intellectual Property Rights" includes the following: any patent, trademark, trade name, service mark, service name, copyright, design right, database right, trade secret and other confidential information. This website and the materials on or accessible via it may not be copied, distributed, published, licensed, used or reproduced in any way (save to the extent strictly necessary for, and for the purposes of, accessing and using this website) without the express written consent of the Lottery or, if applicable, its licensor."

> "Information from the website ... should always be verified before relying upon it."

> "This website is intended for use by residents of the state of Indiana."

Footer on every page: "In the event of any discrepancies, Indiana state laws and lottery regulations prevail."

The rules PDFs are under `/getmedia/` on the same site and come under the same terms. This is a reading of the words, not legal advice. Indiana should get written consent, or a lawyer's view, before it goes live.
