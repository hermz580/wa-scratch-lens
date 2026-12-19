# California data report

## Block (read this first)

On Dec 10, 2026 www.calottery.com refused ordinary requests:

- `https://www.calottery.com/scratchers` -> HTTP 403 Forbidden
- `https://www.calottery.com/scratchers/$20/fire--ice-1758` -> HTTP 403 Forbidden
- Direct requests from this sandbox were also refused by its own network proxy.

The scraping service's first read of the list page succeeded only because the service switched by itself to a disguised ("stealth") proxy. When the same page was asked for over its ordinary proxy, it got the 403. Since a stealth proxy goes around the site's refusal, I stopped there: no fixtures were saved from it, no game pages were read, and no parser was written. The site's Terms of Use could not be read for the same reason.

So the loader is a stub that fails loudly. Nothing below comes from saved data. The notes on fields are what that one auto-escalated read of the list page showed, given only so the app team knows what to expect. Check them again once access is legitimate.

## (a) Fields California shows (from that one list-page read; game pages not read)

| Field | Seen? | Note |
| --- | --- | --- |
| Ticket price | Yes | list grouped by price ($1 to $40); price is also in each game's URL |
| Overall odds | Yes | game cards: "Odds of winning any prize: 1 in 3.43" |
| Print run | Unknown | game pages not read |
| Per-tier total AND remaining | Top tier only on the list ("Prizes Remaining 5 of 5"); the list says "Select the Game Name to view all prizes remaining for that game", so per-tier counts appear to be on game pages (not read) |
| Exact or estimated | Unknown | |
| Update time stamp | Yes | "Last Updated Dec 9, 2026 5:36:09 a.m." on the Top Prizes Remaining table |
| Top-prize odds | Unknown | game pages not read |
| End dates | Yes, for ending games | "End of Game Info": retail sales end date, 2nd Chance entry deadline / last day to claim |

## (b) Missing compared with South Carolina

Cannot be settled without the game pages. If game pages carry per-tier counts and odds like the list suggests, California would match SC.

## (c) Special prize types

Seen on the list: "Set For Life" games whose top prize is an annuity (card: "Top Prize $20,000 a month for 25 Years!"; the top-prize table shows that game's top prize as "$6,000,000", i.e. the nominal total). Under the agreed rule this would be a cash tier at the nominal total with `extra` noting the annuity. 2nd Chance entries exist for all games (not prize tiers). Others unknown.

## (d) New app logic

- Nothing can be modeled until access is sorted out.
- Possible later: the list shows games still listed after "Retail Sales End Date" (in "End of Game Info"), so ended games would need filtering by that date.

## (e) Sample

None. The list read showed "Showing 1 to 12 of 60 Results" (60 games) and "Last Updated Dec 9, 2026 5:36:09 a.m.", but nothing was saved or parsed.

## (f) Problem-gambling helpline

California Problem Gambling Helpline, **1-800-GAMBLER (1-800-426-2537)**, 24/7; text "SUPPORT" to 53342; chat 800gambler.chat. Read on the California Department of Public Health, Office of Problem Gambling page: https://www.cdph.ca.gov/Programs/OPG/Pages/helpline-numbers.aspx

## (g) Terms

Not read: calottery.com returned 403 to ordinary requests, so its Terms of Use page was not attempted further.
