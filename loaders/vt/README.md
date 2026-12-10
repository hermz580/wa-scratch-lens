# Vermont loader: top prizes left from the state's own page

Source: the Vermont Lottery's public outstanding-prizes page,
https://vtlottery.com/games/instant-tickets/outstanding-prizes (one request).
The site's only terms are a one-line accuracy disclaimer
(vtlottery.com/about/disclaimer, checked Dec 10, 2026) and robots.txt leaves
/games/ open. No logos or ticket art are used.

For each game the page lists ticket price, game number, name, its **top prize
levels** (usually $500 and up) with how many of each are unclaimed, total dollars
unclaimed, the state's "% sold" and the number of tickets printed. It has **no
smaller prizes, no starting prize counts and no odds**, so Vermont gets its own
top-prizes page (`docs/vt/`, sharing New York's prizes-left layout) instead of
the scored view: top prizes unclaimed, price, % sold and the listed prize levels.
No returns, scores or verdicts.

Vermont posts no update time, so `source_updated` is the read time
(`source_time_is_read: true`).

```
node bin/run.mjs --out ../../docs/data/vt.json                      # live source
node bin/run.mjs --fixture fixtures/outstanding-2026-12-10.html     # offline
node test/parse.mjs
```
