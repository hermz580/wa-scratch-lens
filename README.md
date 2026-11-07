# WA Scratch Lens

A phone app that ranks every Washington Lottery scratch ticket by how good its *remaining* prize pool looks. It updates itself, flags new tickets, and can be shared with anyone as a link.

## Use it on a phone

The repo is private, so the app is hosted on Cloudflare Pages. Once it's set up (below), it lives at:

**https://wa-scratch-lens.pages.dev/** (or whatever project name you pick in Cloudflare)

Send that link to anyone. To install it like an app:

- **iPhone:** open in Safari → Share → *Add to Home Screen*
- **Android:** open in Chrome → ⋮ → *Install app*

It works offline with the last data it loaded.

### One-time setup (repo owner)

GitHub Pages doesn't work on private repos on a free plan, so the site is hosted on Cloudflare Pages, which builds straight from this repo. No API tokens or GitHub secrets are needed. The robot commits fresh data to `main`, and Cloudflare redeploys on every push.

1. Create a free Cloudflare account → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Authorize the Cloudflare GitHub app and give it access to **only this repo** (works for private repos).
3. Pick `wa-scratch-lens`, branch `main`. Leave **Build command** empty and set **Build output directory** to `docs`. Save and Deploy.
4. Your link is `https://<project-name>.pages.dev/`. `docs/_headers` already sets the CORS headers for the data feed.

#### Alternative: make the repo public and use GitHub Pages

This needs the workflow's deploy jobs restored (`actions/upload-pages-artifact` + `actions/deploy-pages`, as on `main` before the Cloudflare change).

Before making this repository public, review its full Git history and verify that no private keys, tokens, passwords, personal data, or confidential files have ever been committed. `.gitignore` only protects against future accidental additions; it cannot remove existing secrets from Git history. Rotate and revoke any exposed credentials before changing visibility.

1. In repository **Settings → General → Danger Zone**, change visibility to **Public** only after completing the security review. (Public visibility exposes the entire accessible Git history.)
2. In repository **Settings → Pages**, enable Pages and choose **Build and deployment → Source: GitHub Actions**. Do **not** select "Deploy from a branch".
3. Under **Actions → Update lottery data**, run the workflow once. Check both the update and deploy jobs and open the published site to verify fresh data and app assets.

Keep any Cloudflare Worker scheduler separate: it may trigger the data-update workflow, but it does not replace the website deployment.

Scheduled GitHub Actions currently run four times daily (1:30, 7:30, 13:30 and 19:30 UTC); additional Cloudflare-triggered runs require a separately deployed and configured Worker.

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
curl http://127.0.0.1:8879/api/health
```
