# WA Scratch Lens

A phone app that ranks every Washington Lottery scratch ticket by how good its *remaining* prize pool looks. It updates itself, flags new tickets, and can be shared with anyone as a link.

## Use it on a phone

The public app is [Scratchtastic](https://harpstarunlimited.com/scratchtastic/). To install it like an app:

- **iPhone:** open in Safari → Share → *Add to Home Screen*
- **Android:** open in Chrome → ⋮ → *Install app*

It works offline with the last data it loaded.

### Publishing and data refresh

A scheduled GitHub Action checks the official Washington Lottery feed four times a day (1:30, 7:30, 13:30 and 19:30 UTC). It commits fresh data when the source changes. The Cloudflare publish workflow uploads `docs/` to the existing `scratchtastic` Pages project after those runs and after changes to `main`.

The publish workflow requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in repository secrets (or the alternate names supported in the workflow). Check the publish job and the live `data/latest.json` timestamp to confirm an update reached the public site. A green data refresh alone does not establish that.

### South Carolina and New Mexico

Tabs at the top of the page switch between Washington, South Carolina and New Mexico (or open `?state=sc` / `?state=nm`). Each state has its own colors and its own saved settings, and every state keeps the same gold ticket scene. Washington still reads `data/latest.json`; the others read `data/sc.json` and `data/nm.json`.

The `states` job in the same "Update lottery data" workflow runs right after the Washington job, four times a day, even if Washington's check failed. It runs the Node loaders in `loaders/sc` and `loaders/nm` (no installs), checks each result with `loaders/check.mjs`, and only then replaces that state's file and writes its heartbeat (`data/robot-sc.json`, `data/robot-nm.json`). A state whose source can't be read keeps its last good data, and the app shows its check as stale. Ticket pictures link to each state's own ticket images, the same way Washington's do. Each state also has dated game pages (`docs/games/sc/`, `docs/games/nm/`) and a winning-store list. `python state_winners.py` reads South Carolina's claimed-winners report ($500+ claims, last three months) and the first page of New Mexico's winners list ($5,000+), keeps scratch games only, never stores a winner's name or home town, and keeps its own history in `data/winners-sc.json` and `data/winners-nm.json` so counts can reach past each state's window. It writes `data/hotspots-sc.json` and `data/hotspots-nm.json` in the same shape as Washington's. Neither state gives map positions, so map links search by address and "Near me" is hidden on those tabs. The `states` job runs it, then `python game_pages.py`, which builds every state's pages and the sitemap.

A manual run of the Cloudflare publish workflow on any branch other than `main` makes a preview deployment at `<branch>.scratchtastic.pages.dev` without touching the live site.

## What the app shows

- **Smart pick for your budget:** the best-scoring game you can afford, how many tickets to buy, and your simulated chance to end ahead.
- **Smart Score (0–100)** for every game:
  - *Payback (45%)* — estimated cents back per $1 on the unsold tickets.
  - *Drift (30%)* — payback now vs. at launch. Positive means big prizes are outlasting small ones.
  - *Big-prize share (25%)* — share of the top 3 prize tiers left vs. share of all winners left.
  - Games with every top prize gone get a 45% cut and are marked **Skip**.
- **New tickets:** games added in the last 30 days or barely sold. A "NEW TO YOU" tag marks games added since your last visit. Optional alerts fire while the app is open.
- **What changed:** new games, top prizes claimed, games retired.
- **Countdown timer** to the next automatic check. The app reloads fresh data by itself.
- **Game details:** prize table, odds now, sell-out estimate, and outcome simulation.
- **Winning stores:** top cities and stores for $600+ winners from WA's winners map, a 📍 Near me sort, and a feed of newly added winning stores. Each store's history is tracked so repeat winners are counted over time. Past winners don't change anyone's odds.
- **My results:** log what you spend and win (stored only on your phone) to see your real net.

## Honest limits

Every WA scratch game pays back less than $1 per $1 on average. The Smart Score finds the *better-value* games; it cannot predict a winning ticket or make play profitable.

### Probability Lab and crawlable reports

The Probability Lab on the main page uses visitor-entered hypothetical numbers. Its independent-draw and exact two-outcome session results come from `docs/probability.js`; its finite-pool comparison requires a known ticket count and number of prize tickets. None of those inputs are a live retailer inventory. The game detail view distinguishes any prize, break even on one ticket, profit on one ticket, and profit across a session. Unknown prize values remain unknown for a full expected-net calculation; the shown cash-only result is a floor.

`python game_pages.py` builds dated, static game reports, an alphabetical game index, and `docs/sitemap.xml` from the same `docs/data/latest.json` feed the app uses. The scheduled data workflow regenerates these files when it checks the source. Each report links to the official source and states that unclaimed prizes do not establish current ticket availability.

The results log uses browser local storage. This branch adds no collection of spending, winnings, or Lab inputs. Any future analytics should count only coarse page or feature use and must never transmit result entries, typed budgets, prize amounts, or personal identifiers. The HarpStar host route may have its own traffic logging, which is separate from this app.

## Run locally (optional)

Double-click `Start WA Scratch Lens.bat`, or:

```bash
python server.py
```

Open <http://127.0.0.1:8879>. The local server serves the same app from `docs/` and refreshes `docs/data/` every 30 minutes.

To rebuild data by hand: `python site_builder.py` (add `--force` to rewrite even if unchanged).

## Worker pipeline

- **Source Scout:** retrieves the official `explorer.aspx` embedded game dataset.
- **Game Analyst:** calculates affordable ticket count, prize-tier counts, probabilities, estimated return, and payout volatility.
- **Portfolio Planner:** allocates a budget for any-prize chance, expected payout, or top-prize chance.
- **Jackpot Sentinel:** ranks every game that still reports an available top prize.
- **Change Monitor:** compares each refresh with the prior local snapshot and produces alerts.
- **Quality Gate:** checks worker contracts and invariants before results are published.

## Important limitations

The site does not expose actual unsold retailer inventory. The app estimates remaining tickets as:

`published overall-odds denominator × reported remaining winning prizes`

This assumes winning and losing tickets deplete proportionally and that claims track sales. “Any prize” can include break-even prizes. Non-cash prizes without an official supported dollar value are marked incomplete and excluded from expected-value rankings. No result guarantees a win or profit.

## Verify

```bash
python -m unittest discover -s tests -v
node --check docs/app.js
node --test tests/test_probability.js
python game_pages.py
curl http://127.0.0.1:8879/api/health
```
