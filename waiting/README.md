# Waiting states (built, switched off)

Nothing in this folder is deployed. The site is `docs/`, and this folder does not touch it.
No workflow runs these loaders. Each state is switched on only after its lottery
gives written permission.

## Status (Dec 11, 2026)

| State | Loader | Status |
|---|---|---|
| TX | `loaders/tx` | permission letter not sent yet |
| FL | `loaders/fl` | asked Dec 6, no reply yet |
| CA | `loaders/ca` (stub) | asked Dec 7, no reply yet; site refuses automated reads |
| MA | `loaders/ma` | asked Dec 7, ticket received, no answer yet |
| NJ | `loaders/nj` | asked Dec 9, no reply yet |
| MI | `loaders/mi` | asked Dec 9, no reply yet |
| VA | `loaders/va` | Dec 10 reply: prefers players use valottery.com; no permission |
| IN | `loaders/in` | asked Dec 9, no reply yet |
| AR | `loaders/ar` | asked Dec 9, no reply yet |
| NC | none (no collecting) | Dec 10 reply: no automated or bulk downloads; no permission |
| MD | none (terms bar collecting) | asked Dec 9, no reply yet |
| CT | none (terms bar collecting) | request goes by web form |
| OR | none (no public feed) | request goes by web form |

## What is here

- `loaders/<code>/` one loader per state: `src/` parser + shared `model.js` (same scoring as WA),
  `bin/run.mjs`, `test/parse.mjs`, `README.md`, `DATA_REPORT.md` (what the state publishes,
  what it lacks, its terms and helpline).
  Saved page reads (`fixtures/`, `sample/`) and Indiana's compiled prize tables
  (`loaders/in/src/in-rules.js`, made by `bin/build-rules.mjs`) are kept out of this public repo,
  so the offline tests need those files restored before they run.
- `state-logic/state-logic.mjs` extra rules some states need, run after a loader:
  annuities at published cash value (VA, NJ, IN), a score cap when a nearly sold-out game
  shows more prize money left than tickets (MA, MI, VA), NJ free-ticket face values,
  IN estimated tiers, and a read time for states with no update time.
- `build/states.json` each state's colours, helpline and wording.
  `build/build.py docs <data dir> <out>` builds a private preview of every tab.

## Switching a state on (the day it says yes)

1. Move `waiting/loaders/<code>` to `loaders/<code>`, restore its fixtures, run it live once and check the output.
2. Add it to the `states` job in `update-data.yml`, then run state-logic on its output before `check.mjs`.
3. Move its entry from `build/states.json` into `docs/state.js` STATES, add its CSS block and tab button,
   and add its files to the release check in `deploy-cloudflare-pages.yml`.
4. The scrolling tab row and `waiting.js` go in once, with the first new state.
