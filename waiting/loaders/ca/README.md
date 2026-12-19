# California loader for Scratchtastic (blocked: not built)

Meant to read the California Lottery's public Scratchers pages and write a file in the same shape as Washington's `data/latest.json`. **It does not produce data.** On Dec 10, 2026 www.calottery.com answered **HTTP 403 Forbidden** to ordinary requests for both the Scratchers list and a game page, so no pages were saved, no parser was written, and there is no sample. Getting past the 403 would have meant a disguised ("stealth") proxy, which is going around the site's refusal.

What is here keeps California's place in the pattern so it can be finished quickly once access is sorted out:

- `src/model.js`: the shared model (identical copy; the test checks it).
- `src/ca.js`: the source addresses and a loader that tries the list page once and throws `SourceBlockedError` on 401/403/429, or a plain "parser not written" error otherwise. It never returns made-up games.
- `src/index.js`: `loadCalifornia({ fetch, prev, now })`, same signature as the other loaders (currently always throws).
- `bin/run.mjs`, `test/parse.mjs`, `test/check-wa.mjs`.
- `fixtures/` and `sample/` are empty on purpose.

## Run it

```
node test/parse.mjs     # offline: proves the stub refuses cleanly and model.js is the shared copy
node bin/run.mjs        # tries the list page once, prints why there is no data
```

## Source addresses

| What | URL |
| --- | --- |
| list: game cards, "Top Prizes Remaining", "End of Game Info" | https://www.calottery.com/scratchers |
| one game | https://www.calottery.com/scratchers/$PRICE/SLUG-GAMEID (e.g. `/scratchers/$20/fire--ice-1758`) |

## Ways forward

1. Ask the California Lottery for permission and the right way in (an official feed or file, or allow-listing a polite crawler).
2. Once pages can be read without going around anything, save the list page and each game page in `fixtures/`, then write `parseList()` and `parseGamePage()` in `src/ca.js` against them, following `../florida-loader/src/fl.js`.

See DATA_REPORT.md for what is known about California's data.
