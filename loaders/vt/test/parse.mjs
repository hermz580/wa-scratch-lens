// node loaders/vt/test/parse.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRows, buildSnapshot, problem, etStamp } from '../src/vt.js';

assert.equal(etStamp(new Date('2026-12-10T14:21:54Z')), '12/10/2026 9:21:54 AM');

const html = readFileSync(new URL('../fixtures/outstanding-2026-12-10.html', import.meta.url), 'utf8');
const rows = parseRows(html);
assert.equal(rows.length, 91);
const snap = buildSnapshot(rows, { now: new Date('2026-12-10T14:21:54Z') });
assert.equal(snap.state, 'VT');
assert.equal(snap.mode, 'top-prizes');
assert.equal(snap.game_count, 91);
assert.equal(problem(snap), null);

const vip = snap.games.find((g) => g.id === '1905');
assert.equal(vip.name, 'VIP Club');
assert.equal(vip.cost, 30);
assert.deepEqual(vip.tiers.map((t) => t.value), [150000, 30000, 10000, 5000, 1000, 500]);
assert.deepEqual(vip.tiers.map((t) => t.rem), [3, 5, 12, 15, 106, 73]);
assert.deepEqual([vip.top_rem, vip.big_rem, vip.listed_rem, vip.levels_left], [3, 141, 214, 6]);
assert.equal(vip.sold_pct, 0.1);
assert.equal(vip.unclaimed_dollars, 4281100);
assert.equal(vip.tickets, 210000);

const gone = snap.games.find((g) => g.id === '1843'); // "X": every listed prize claimed
assert.equal(gone.top_rem, 0);
assert.equal(gone.levels_left, 0);

const amp = snap.games.find((g) => g.id === '1878');
assert.equal(amp.name, 'Fire & Ice Cashword!');

// A row whose prize and count columns don't line up is dropped, not guessed.
const bad = buildSnapshot([{ ...rows[0], unclaimed: ['1', '2'] }]);
assert.equal(bad.game_count, 0);
assert.match(problem(bad), /only 0 games/);
assert.throws(() => parseRows('<html></html>'), /table not found/);
console.log('VT parse: ok');
