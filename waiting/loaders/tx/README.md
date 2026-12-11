# Scratchtastic Texas loader

Reads the Texas Lottery's public scratch-off pages and writes a `latest.json` in the same shape Scratchtastic already uses for Washington. Nothing here is deployed or wired into the live site.

**Before this goes live:** Texas's site terms say its content "may not be used or reproduced without the prior express written permission of the Texas Department of Licensing and Regulation (TDLR)" (texaslottery.com, Misc/copyright.html). Get that permission in writing first. Ticket art and the "Texas Lottery" name and logo are covered too, so images are off by default.

## Run it

Needs Node 18 or newer. No packages to install.

```bash
node bin/run.mjs --out out/texas-latest.json
```

- `--prev out/old.json`: the previous snapshot. Gives events (top prize claimed, new game, retired), tickets per day and days left.
- `--cache path.json`: where the details-page cache lives. Defaults to next to `--out`.
- `--no-csv`: skip Texas's All Levels CSV and read each game's details page.
- `--images`: put Texas ticket art URLs in `img`. Only once TDLR says yes.
- `--fixtures dir`: run offline from saved pages (`all.html`, `<game number>.html`, optional `scratchoff.csv`).

First run reads the game list plus about 80 details pages, 1.5 seconds apart (about 2 minutes). After that, the cache means only new games are fetched.

Check that the shared model still matches Scratchtastic's own Washington numbers:

```bash
node test/check-wa.mjs path/to/washington/latest.json
# 59 Washington games, 1180 field checks, 0 mismatches
```

## Files

- `src/texas.js`: fetches and parses Texas pages and the CSV.
- `src/model.js`: the state-neutral math (return, drift, richness, odds, score, verdict, reasons, events). Matches Washington exactly.
- `src/index.js`: one call, `loadTexas({ prev, cache, fetch, delayMs })` returns `{ snapshot, cache }`. Plain `fetch`, no Node APIs, so it runs in a Worker.
- `bin/run.mjs`: the local command above.
- `worker.example.js`: sketch of a daily Cloudflare Worker cron writing to R2. Example only.
- `sample/texas-latest.json`: real output from all 80 Texas games, data as of 2026-12-02.

## How it would plug in

1. Write the file to `data/tx/latest.json` (from the existing deploy workflow, or the Worker example).
2. In `app.js`, pick the data file by state and swap the Washington wording: "WA Lottery published", "New WA scratch tickets", "WA source timestamp", "Reported directly by Washington's Lottery", and the "PT" suffix.
3. `sourceLabel()` expects `"M/D/YYYY h:mm:ss AM"`. Texas gives only a date, so `source_updated` is `"2026-12-02"`. Either teach `sourceLabel()` to show a bare date, or ask the loader to emit `"12/2/2026"`.
4. `hotspots.json` (retailer hot spots) is not covered for Texas.

## Where the data comes from

| Field | Texas source |
|---|---|
| id, name, cost, start date, closing soon | all.html game list |
| tiers: value, total, rem | details page "No. in Game" minus "No. Prizes Claimed" (or the CSV) |
| odds | details page "1 in X.XX" |
| printed | details page "approximately N tickets" (within 0.15% of the odds estimate) |
| source_updated | details page "as of" date |

Texas gives more than Washington: stated print run, start and close dates, closing-soon flag, pack size, guaranteed prizes per pack, game PDFs and features. These sit in each game's `extra` object, so the app can ignore them.

Texas gives less: no time of day on the update, and `tickets_per_day` / `days_left` stay empty until there is a previous snapshot.

## Known gaps

- The All Levels CSV turned away automated fetches during testing. Its layout was checked only from an indexed copy, so the loader treats it as optional and falls back to details pages. A synthetic CSV in that layout gave identical results.
- Three games starting Dec 14 are listed as `upcoming` and not ranked.
