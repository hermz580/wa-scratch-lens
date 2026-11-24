const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {exactSession, atLeastOne, MAX_TICKETS} = require('../docs/session.js');

const near = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);
const total = r => r.nothing + r.some + r.back + r.ahead + r.unknown;

// Brute force: enumerate every ordered outcome of n tickets.
function brute(tiers, price, n) {
  const outs = [...tiers.filter(t => t.p > 0), {p: 1 - tiers.reduce((s, t) => s + t.p, 0), value: 0, lose: true}];
  const r = {nothing: 0, some: 0, back: 0, ahead: 0, unknown: 0};
  const spent = n * price;
  (function rec(i, cash, prob, unk, any) {
    if (i === n) {
      if (unk) r.unknown += prob;
      else if (cash === 0 && !any) r.nothing += prob;
      else if (cash < spent) r.some += prob;
      else if (cash === spent) r.back += prob;
      else r.ahead += prob;
      return;
    }
    for (const o of outs) rec(i + 1, cash + (o.value || 0), prob * o.p, unk || o.value == null, any || !o.lose);
  })(0, 0, 1, false, false);
  return r;
}

test('blueprint fixture: p=.25, n=4 → 68.359375% at least one prize', () => {
  near(atLeastOne(0.25, 4), 0.68359375);
  near(atLeastOne(0.25, 1), 0.25);
  const r = exactSession([{p: 0.25, value: 10}], 5, 4);
  near(1 - r.nothing, 0.68359375);
});

test('break-even prize is money back, never profit', () => {
  const r = exactSession([{p: 1, value: 10}], 10, 1);
  near(r.back, 1); near(r.ahead, 0);
});

test('four $10 tickets, one $20 prize: a "win" that is still a loss', () => {
  // Exactly one ticket of four pays $20 with probability 4·p·(1-p)^3.
  const p = 0.1, r = exactSession([{p, value: 20}], 10, 4);
  near(r.some, 4 * p * (1 - p) ** 3);   // won $20 on $40: down $20
  near(r.back, 6 * p * p * (1 - p) ** 2);
});

test('matches brute-force enumeration on a multi-tier game', () => {
  const tiers = [{p: 0.001, value: 500}, {p: 0.02, value: 20}, {p: 0.08, value: 5}, {p: 0.15, value: 2}];
  for (const n of [1, 2, 3, 5]) {
    const e = exactSession(tiers, 2, n), b = brute(tiers, 2, n);
    for (const k of ['nothing', 'some', 'back', 'ahead']) near(e[k], b[k], 1e-12);
    near(total(e), 1, 1e-12);
  }
});

test('unknown prize value stays unknown, never silently $0', () => {
  const tiers = [{p: 0.01, value: null}, {p: 0.2, value: 5}];
  const e = exactSession(tiers, 5, 3), b = brute(tiers, 5, 3);
  near(e.unknown, b.unknown); near(e.unknown, atLeastOne(0.01, 3));
  near(e.ahead, b.ahead); assert.equal(e.meanIsFloor, true);
  near(e.aheadHigh, e.ahead + e.unknown);
});

test('a one-in-a-million prize is kept, not "not observed"', () => {
  const r = exactSession([{p: 1e-6, value: 1e6}, {p: 0.2, value: 2}], 1, 1);
  near(r.big, 1e-6, 1e-15);
  assert.ok(r.ahead > 0.2);
});

test('deterministic: identical inputs give identical outputs', () => {
  const tiers = [{p: 0.05, value: 100}, {p: 0.2, value: 10}];
  assert.deepEqual(exactSession(tiers, 10, 7), exactSession(tiers, 10, 7));
});

test('rejects invalid inputs instead of guessing', () => {
  assert.throws(() => exactSession([{p: 0.7, value: 1}, {p: 0.7, value: 2}], 1, 1));
  assert.throws(() => exactSession([], 0, 1));
  assert.throws(() => exactSession([], 1, MAX_TICKETS + 1));
});

test('every live game: outcomes sum to 1 and mean matches the tier table', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../docs/data/latest.json'), 'utf8'));
  for (const g of data.games) {
    const n = Math.min(MAX_TICKETS, Math.floor(100 / g.cost));
    const t0 = Date.now(), r = exactSession(g.tiers, g.cost, n);
    assert.ok(Date.now() - t0 < 500, `${g.name} too slow`);
    near(total(r), 1, 1e-9);
    near(r.mean, n * g.tiers.reduce((s, t) => s + t.p * (t.value ?? 0), 0), 1e-6);
    assert.equal(r.meanIsFloor, g.tiers.some(t => t.value == null && t.p > 0));
  }
});

test('worst-case size ($1 game, 500 tickets) stays fast and exact', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../docs/data/latest.json'), 'utf8'));
  const g = data.games.find(x => x.cost === 1);
  const t0 = Date.now(), r = exactSession(g.tiers, 1, 500);
  assert.ok(Date.now() - t0 < 1500); near(total(r), 1, 1e-9); assert.notEqual(r.big, null);
});
