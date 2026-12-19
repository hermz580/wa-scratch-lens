# Michigan: data report

Pages read Dec 9-10, 2026 (Firecrawl, public pages only, about 122 page reads in all). State code `MI`.

## (a) What Michigan publishes per game

| Field | Published? | Where |
| --- | --- | --- |
| Price | yes | report card "Price: $10.00"; game page "Price $5.00" |
| Overall odds | yes | game page only ("Odds 1 in 4.02" / "Overall Odds: 1 in 3.83"); not on the report |
| Print run (tickets printed) | no | estimated by the model as odds × total winners |
| Per-tier total | yes | "START" column |
| Per-tier remaining | yes | "REMAINING" column |
| Exact or estimated counts | stated as unclaimed prizes: "Remaining prizes represent unclaimed prizes and include tickets that may or may not have already been sold." Whole numbers, no "estimated" label |
| Update time | yes | report: date and time ("Updated: Wed, Dec 9, 2026 at 3:20 AM"); game page: date only ("Updated December 9, 2026") |
| Top-prize odds | no | |
| Release date | yes | report card "Release Date: Nov 30, 2026" |
| Top prize | yes | game page "Win Up To" (kept as `extra.win_up_to`) |

## (b) Missing compared with South Carolina

- Top-prize odds.
- Last day to sell and last day to claim (no end dates at all), and no "no longer available" flag: every listed game is treated as on sale.
- Odds are not on the list page, so each game needs its own page read; for 14 of 105 games the www page was 404 and the api-host page was needed.
- Update time on game pages is a date without a time.

## (c) Special prize types

- None found. All 105 games' tiers in the report are plain dollar amounts (checked every PRIZE cell).
- Free tickets, merchandise, second-chance entries: not seen. The parser keeps any non-dollar label with `value: null`, as in Washington.
- Annuities: no game page or report text read says a prize is paid over time. Large top prizes exist (for example $6,000,000 WEALTH, $50; Hot Millions Multiplier, "Win Up To" $4,000,000) and are counted at face value. How Michigan pays them was not checked.
- Multipliers ("Bonus Multiplier", "Tripler"): appear only in game names; the tables list final dollar prizes, so nothing to handle.

## (d) Needs new app logic

1. **Odds can be missing.** When a game page can't be read, odds are null. The shared model then sets printed and est. remaining to 0 and rtp to 0, so the game would score as "skip". The loader skips such games by default (2 in the sample: 709, 732). If the app wants to show them, it needs an "odds unknown" state that doesn't rank or score them.
2. **No end dates.** The app can't say "last day to sell" for Michigan, and can't hide ended games by date. A game disappearing from the report is the only signal (the model's `retired` event).
3. **Counts include unsold tickets** (Michigan's own wording). Same idea as South Carolina's "estimated unclaimed", but the app's wording about counts should follow Michigan's.
4. **Terms wording** (see g): the app may need permission or a different approach before showing Michigan data in a commercial setting.

## (e) Sample

`sample/mi-latest.json`: **103 games** parsed (105 on the report), as of **Wed, Dec 9, 2026 at 3:20 AM** (report time). By price: $1: 6, $2: 15, $5: 28, $10: 25, $20: 19, $30: 5, $50: 5. 3 games have no top prize left.

## (f) Problem-gambling help

- **1-800-GAMBLER** (24/7 helpline; text 800GAM; live chat via the National Council on Problem Gambling), from the official page https://www.michiganlottery.com/confidential-help-and-support
- The site footer also reads: "If you or someone you know has a gambling problem, help is available. 1-800-270-7117" (footer of https://www.michiganlottery.com/games/0742-instore-instant-back-to-the-future).
- Responsible gaming page linked from the footer: https://www.michiganlottery.com/responsible-gaming (not read).

## (g) Site terms noticed

From https://www.michiganlottery.com/terms-of-use ("Effective May 25, 2018"):

> "You are granted limited permission to use the Services and content for their intended purposes only."

> "We own the copyrights, trademarks, service marks, trade dress, and other intellectual property rights to content on the Services. You may not reproduce, modify, create derivative works from, display, publish, distribute, or transmit the Services or content to or through any third party, nor sell, resell, or otherwise exploit the Services or content for any business purpose, without our express written consent."

> Prohibited uses include any that "imposes an unreasonable or disproportionately large load on our infrastructure".

Footer of every game page: "Every attempt is made to ensure the information displayed on this website is accurate. However, in the event of any discrepancies, the official records maintained by the Michigan Lottery shall prevail."

Not legal advice; no legal research was done.
