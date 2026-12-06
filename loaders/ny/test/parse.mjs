// node loaders/ny/test/parse.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePrize, buildSnapshot, problem, nyStamp } from '../src/ny.js';

const p = (s) => parsePrize(s);
assert.deepEqual([p('$1').value, p('$1,000').value, p('$10000000').value], [1, 1000, 10000000]);
assert.equal(p('$100,000/YR/20YRS').value, 2000000);
assert.equal(p('$150000/Yr/20Yrs').value, 3000000);
assert.equal(p('$10,000/WEEK/LIFE').value, null);
assert.equal(p('$10,000/WEEK/LIFE').kind, 'life');
assert.ok(p('$10,000/WEEK/LIFE').rank > p('$1000000').rank);
assert.equal(p('JACKPOT ($500K/YR/20').rank, 10000000);
assert.equal(p('Jackpot ($250K/YR/20').kind, 'jackpot');
assert.equal(p('Take 5FP').kind, 'free');
assert.equal(p('LIFE').kind, 'life');
assert.equal(nyStamp(new Date('2026-12-06T08:33:13Z')), '12/6/2026 3:33:13 AM');

const rows = JSON.parse(readFileSync(new URL('../fixtures/rows.json', import.meta.url), 'utf8'));
const snap = buildSnapshot(rows, { rowsUpdatedAt: 1796545993, now: new Date('2026-12-06T18:00:00Z') });
assert.equal(snap.state, 'NY');
assert.equal(snap.game_count, 3);
const life = snap.games.find((g) => g.id === '1690');
assert.equal(life.tiers.length, 3, 'zero-total tier dropped');
assert.equal(life.top_label, '$5,000/WEEK/LIFE');
assert.deepEqual([life.top_rem, life.top_total], [1, 4]);
assert.deepEqual([life.big_rem, life.big_total], [21, 64]);
const loose = snap.games.find((g) => g.id === '1708');
assert.equal(loose.top_rem, 0, 'all top prizes claimed');
assert.equal(loose.tiers.at(-1).kind, 'free');
const jack = snap.games.find((g) => g.id === '1632');
assert.equal(jack.top_kind, 'jackpot');
assert.ok(!('rank' in jack.tiers[0]));
assert.equal(problem(snap, 3), null);
assert.match(problem(snap), /only 3 games/);
console.log('NY parse: ok');
