# Virginia: data report

Pages read Dec 9-10, 2026 (Firecrawl, public pages only, about 112 page reads in all). State code `VA`.

## (a) What Virginia publishes per game

| Field | Published? | Where |
| --- | --- | --- |
| Price | yes | game page "Ticket Price $20"; list tile |
| Overall odds | yes | game page "Odds of Winning Overall: 1 in 3.44" |
| Print run (tickets printed) | no | estimated by the model as odds × total winners |
| Per-tier total | yes | "Winning Tickets At Start" |
| Per-tier remaining | yes | "Winning Tickets Unclaimed" |
| Exact or estimated counts | whole numbers labelled "Unclaimed"; no "estimated" label and no note on whether unsold tickets are included |
| Update time | **no** | no "last updated" date or time anywhere on game or list pages |
| Top-prize odds | yes | game page "Odds of Winning Top Prize: 1 in 408,000" |
| Start date | yes | "Start Date" |
| End date / last claim date | only on closing games | "End Date", "Last Claim Date" |
| Annuity terms | yes, in a footnote | "*All $1,000,000 prizes will be paid in annual installments for 30 years. Cash value = $476,000." |

## (b) Missing compared with South Carolina

- Update time (South Carolina shows "Last Updated"). `source_updated` is `null`.
- A complete server-rendered list: the full list comes from a `POST` API; a plain `GET` shows 18 of about 90 tiles.
- A clear "no longer for sale" flag: Virginia keeps ended games on the list (see d).

## (c) Special prize types

- **Annuities:** 23 of 89 listed games have a starred top prize paid over 10 or 30 years; 18 of the 65 on sale. Counted at nominal total (for example `$1,000,000`, value 1000000). `extra.annuity` = `{ prize, years, cash_value, nominal }`, `extra.annuity_tiers` lists the starred tiers, `extra.values_are` notes it. Examples: "$200,000 a year for 30 years ($6,000,000)", cash $3,114,000 (#2368); "$5,000 a month for 10 years ($600,000)", cash $489,600 (#2357, ended).
- Free tickets, merchandise, second-chance entries: none in any table (every prize label read is a dollar amount, some starred). Any other label would get `value: null`.
- Multipliers ("50X The Money", "Tripler"): names only; tables list final dollar prizes.
- Promotional ticket #2386 ($0, "not for sale"): skipped.

## (d) Needs new app logic

1. **No update time.** `source_updated` is `null`. The app must fall back to `generated_at` (the time the loader ran) and say so, or show no "as of" time.
2. **Annuities inflate the score.** Nominal values push annuity games to the top: the top 7 picks in the sample are all annuity games. The #1 pick's return is 1.064 at nominal value and about 0.863 if its remaining top prize is counted at cash value. The app needs a choice: count annuity tiers at cash value (`extra.annuity.cash_value`), or flag them. The shared model is unchanged.
3. **Ended games stay listed.** 20 games past their End Date and 4 told to stop selling (all top prizes claimed) are still on the list; the loader skips them by default. The app may want a "closing: last day to claim" view using `extra.end_date` / `extra.last_claim`.
4. **Top prize gone = pulled from sale.** Virginia tells retailers to stop selling once all top prizes are claimed, so on-sale games always have a top prize left and the model's 0.55 penalty never applies.
5. **Terms wording** (see g): permission may be needed before showing Virginia data.

## (e) Sample

`sample/va-latest.json`: **65 on-sale games** (90 listed: 20 past End Date, 4 told to stop selling, 1 promotional), pages read **Dec 10, 2026** (no publisher time; `generated_at` 2026-12-10T17:00:00Z). By price: $1: 6, $2: 6, $5: 18, $10: 12, $20: 11, $30: 7, $50: 5.

## (f) Problem-gambling help

- **The Virginia Problem Gambling Helpline: 888-532-3500** ("Call / text / chat", "Free and Confidential"; written 1-888-532-3500 in the page's Q&A), from the official page https://www.valottery.com/playingmatters/playresponsibly

## (g) Site terms noticed

From https://www.valottery.com/termsandconditions ("Last Updated: July 1, 2026"):

> "Without Our express written consent, You agree not to: ·copy, reproduce, modify, translate, create derivative works from, display, publish, distribute, transmit, or otherwise make the Lottery Website or Mobile App, their content, an Account, or any aspect thereof available to or through any third party; ... ·sell, assign, sublicense, lease, or otherwise exploit the Lottery Website or Mobile App, their content, an Account, or any aspect thereof"

The same page says the Lottery owns or licenses "the rights to all content appearing on the Lottery Website or Mobile App, which includes, but is not limited to, images, pictures, graphics, photographs, animations, videos, music, audio, text, code, software, format, presentation, and organization."

The site footer also links a "Legal Disclaimer" PDF (not read). robots.txt has no disallow lines.

Not legal advice; no legal research was done.
