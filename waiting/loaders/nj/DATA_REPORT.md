# New Jersey data report

Source: njlottery.com, public rendered pages, read Dec 10, 2026. Sample: `sample/nj-latest.json`.

## (a) Published per game

| Field | Published? | Where / notes |
| --- | --- | --- |
| price | yes | "TICKET PRICE $ 2.00"; JSON `ticketPrice` in cents |
| overall odds | **no number** | Only marketing text: "On the average, better than 1 ticket in N wins a prize". `odds` = tickets printed ÷ total prizes (derived). |
| print run | yes, exact | "Tickets Printed : 7,403,550"; JSON `totalTicketsPrinted`. It can exceed the "initially planned" figure. |
| per-tier total | yes, exact | "Total Prizes"; JSON `winningTickets` |
| per-tier remaining | yes, exact | "PRIZES REMAINING". It counts prizes not yet claimed: "Any of the prizes listed below may have been purchased, but not yet claimed." |
| per-tier claimed / paid | JSON only | `claimedTickets`, `paidTickets` (not on the page) |
| exact or estimated counts | exact counts, claims-based | |
| update timestamp | **no** | The page says only "Prizes remaining are updated daily". |
| top-prize odds | **no** | Derivable as tickets printed ÷ top-tier total (`extra.top_prize_odds`). |
| start date | yes | `<time datetime>`; JSON `launchDate` |
| end date | JSON only | `disableDate`, which decides the Active/Ended/Expired tab. Not on the game page. |
| payout % | text | "allocates approximately N% of the gross receipts, net of free tickets, to prizes" |

## (b) Missing compared with South Carolina

- An overall-odds number. `odds` is derived; `extra.odds_basis` says so.
- Top-prize odds. These are derived.
- The "Last Updated" time. `source_updated` is the read time, and `extra.source_updated_is_read_time` is true.
- Last day to sell and last day to claim. The JSON has `disableDate`; the page has neither.

NJ gives more than SC in one place: an exact print run.

## (c) Special prize types

- **Free tickets.** 60 of the 69 games have one: "FREE $N TICKET", and in game 1965 "FREE TICKET" with no amount. These get `value: null`, so those games show `rtp_is_floor` ("at least"). `extra.free_tickets` keeps the face value.
- **Annuities.** There are 15 tiers in 15 games, each valued at its nominal total and listed in `extra.annuities`.
  - 14 are `$X*`, for example `$1,000,000*`, valued at X.
    - 12 have a footnote such as "paid in 25 annual gross installments of $40,000 each ... gross cash value of $602,300". `per`, `years_counted` and `cash_option` are kept.
    - 2 (games 1985 and 2001) have no terms on the page.
  - 1 is `$10,000 A MONTH/LIF` (game 1948, Win For Life!), valued at the game's stated "guaranteed minimum prize: $3,000,000, payable in 25 annual installments".

## (d) Needs new app logic

1. **Derived odds.** The app should not present `odds` as an official NJ figure. If it shows any odds text, the NJ wording is "better than 1 in N" (`extra.stated_odds_1_in`).
2. **Free tickets as null.** Most NJ games show "at least" returns and score lower than their true value. Counting a free ticket at its face price would be a product choice; the data for it is in `extra.free_tickets`.
3. **No as-of time; daily updates.** Show "checked at". Reading more than once a day adds nothing.
4. **The live path needs JSON.** Pages are filled in by the browser. A Worker must call the JSON API with `Accept: application/json`. The JSON readers follow the site's own templates but have not been run against a live response. Check them once.
5. **Active rule.** Live, a game is active while `launchDate <= now < disableDate − 365 days`, which is the site's own rule.
6. **Remaining rule (JSON).** Prizes of $600 and up count as remaining until claimed; smaller ones until paid. This is the site's own rule.

## (e) Sample

69 games (all on the Active tab), read Dec 10, 2026, about 12:35–1:00 AM Eastern. The sample was built with `--now 2026-12-10T06:00:00Z`, so `source_updated` reads "12/10/2026 1:00 AM".

## (f) Problem-gambling helpline

**1-800-GAMBLER** (on a phone keypad: 1-800-426-2537), run by the Council on Compulsive Gambling of New Jersey.

- Read in the njlottery.com site footer, on the saved page `https://www.njlottery.com/en-us/scratch-offs/01851.html`: "If you or someone you know has a gambling problem, call 1800-GAMBLER® or visit www.800gambler.org".
- Official page: https://www.njlottery.com/en-us/playingresponsibly/rg-resources.html ("Get Help"). It lists "Council on Compulsive Gambling of NJ ... Phone: 1-800-GAMBLER". I read it in a search excerpt of that page, not a full page read.

## (g) Terms noticed

The Terms & Conditions page, https://www.njlottery.com/content/portal/en/lottery/termsconditions.html (linked in the site footer), returned HTTP 406 to the page reader twice, so it was **not read**.

Noticed on every page footer (for example the saved page above):

> The New Jersey Lottery makes every effort to ensure the accuracy of the information contained on this website. In the event of a discrepancy, official records will prevail.

On each game page:

> Odds and number of winners may vary based on sales, distribution and claims.
