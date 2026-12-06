# New York loader: prizes left from state open data

Source: New York State open data, dataset `nzqa-7unk`, "Scratch-Off Game Daily
Prize Status Report" (New York State Gaming Commission), posted daily. The
OPEN-NY Terms of Use let anyone use state open data for any purpose, with no
attribution or approval needed. Logos and trademarks aren't covered, so the page
uses none.

The dataset gives, for each game and prize level, prizes paid, unpaid and total.
It has **no ticket price and no overall odds**, and the NY Lottery's own website
is personal use only, so those can't be filled in from there. New York therefore
gets its own prizes-left page (`docs/ny/`) instead of the scored view the other
states use: top prizes unclaimed, share of prizes claimed, big prizes unclaimed,
and the full prize table. No returns, scores or verdicts.

```
node bin/run.mjs --out ../../docs/data/ny.json   # live source
node bin/run.mjs --fixture fixtures/rows.json    # offline (rejects: only 3 games)
node test/parse.mjs
```

Annuity prizes ("$100,000/YR/20YRS") count at their nominal total for sorting.
For-life, jackpot and free-play prizes have no cash value in the file; they are
ranked for ordering only.
