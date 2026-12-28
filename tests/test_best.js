const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const B = require('../docs/best.js');
const Session = require('../docs/session.js');

const DOCS = path.join(__dirname, '..', 'docs');
const read = f => fs.readFileSync(path.join(DOCS, f), 'utf8');
const load = f => JSON.parse(read(`data/${f}`)).games;
const FULL = {wa: 'latest.json', sc: 'sc.json', nm: 'nm.json', nc: 'nc.json'}, PART = {ny: 'ny.json', vt: 'vt.json'};
const chance = g => g.tiers.filter(t => t.value != null && t.value > g.cost).reduce((s, t) => s + t.p, 0);

test('the headline measure is the chance a prize beats the ticket price, on every game', () => {
  for (const [code, f] of Object.entries(FULL)) for (const g of load(f)) {
    assert.ok(Math.abs(chance(g) - g.p_profit) < 1e-4, `${code} ${g.id}`);
    assert.ok(g.rtp < 1 && B.loss(g) > 0, `${code} ${g.id} pays back less than it costs`);
  }
});

test('best odds are in the right order, within the price limit, and never on the don\'t get list', () => {
  for (const [code, f] of Object.entries(FULL)) {
    const games = load(f), gone = new Set(B.dontGet(games).map(g => g.id));
    for (const max of [null, ...new Set(games.map(g => g.cost))]) {
      const list = B.byChance(games, max), p = B.picks(games, max);
      list.slice(1).forEach((g, i) => assert.ok(list[i].p_profit >= g.p_profit, code));
      for (const g of list) assert.ok(!gone.has(g.id) && (max == null || g.cost <= max), `${code} ${g.id}`);
      if (!p) continue;
      assert.equal(p.chance, list[0]);
      assert.equal(p.back.rtp, Math.max(...list.map(g => g.rtp)), code);
      assert.equal(B.loss(p.cheap), Math.min(...list.map(B.loss)), code);
    }
  }
});

test('the don\'t get list is every game with no top prizes left, and only those', () => {
  for (const f of [...Object.values(FULL), ...Object.values(PART)]) {
    const games = load(f), want = games.filter(g => g.tiers[0].rem === 0).map(g => String(g.id)).sort((a, b) => a - b);
    assert.deepEqual(B.dontGet(games).map(g => String(g.id)), want, f);
  }
});

test('the three biggest prizes come first, and gone levels are counted', () => {
  for (const f of [...Object.values(FULL), ...Object.values(PART)]) for (const g of load(f)) {
    const v = g.tiers.map(t => t.value).filter(x => x != null);
    assert.deepEqual(v, [...v].sort((a, b) => b - a), `${f} ${g.id}`);
    assert.equal(B.levels(g).length, Math.min(3, g.tiers.length));
  }
  const g = rems => ({tiers: rems.map((rem, i) => ({label: '$' + (9 - i), rem}))});
  assert.deepEqual(B.alsoGone([g([0, 0, 0, 5]), g([0, 0, 2]), g([0, 1, 0]), g([0]), g([0, 0])]), {second: 3, third: 1});
  assert.match(B.three(g([0, 3])), /All gone[\s\S]*3 left/);
});

test('ten people always add up, agree with the headline, and never flatter a game', () => {
  for (const [code, f] of Object.entries(FULL)) for (const g of load(f)) {
    const sim = Session.exactSession(g.tiers, g.cost, 1);
    assert.ok(Math.abs(sim.ahead - g.p_profit) < 1e-4, `${code} ${g.id} one ticket ahead`);
    assert.ok(Math.abs(1 - sim.nothing - 1 / g.odds) < 1e-3, `${code} ${g.id} any prize`);
    for (const of of [10, 100]) {
      const c = B.crowd(sim, of);
      assert.equal(c.ahead + c.unknown + c.back + c.some + c.nothing, of);
      for (const k of ['ahead', 'unknown', 'back', 'some', 'nothing']) assert.ok(c[k] >= 0, `${code} ${g.id} ${k}`);
      assert.ok(c.ahead <= sim.ahead * of + 1e-6 && of - c.nothing <= (1 - sim.nothing) * of + 1e-6);
    }
    const line = B.tenLine(sim), n = B.crowd(sim);
    assert.doesNotMatch(line, /undefined|NaN/); assert.ok(line.includes(n.ahead ? `${n.ahead} come` : 'fewer than 1'), line);
  }
  assert.match(B.noPeople({name: 'New York'}), /doesn't publish the odds/);
});

test('states without odds are not ranked', () => {
  for (const f of Object.values(PART)) assert.equal(B.hasOdds(load(f)), false);
  for (const f of Object.values(FULL)) assert.equal(B.hasOdds(load(f)), true);
});

test('days and rounding', () => {
  assert.equal(B.day('12/27/2026 12:25:05 AM'), 'Dec 27');
  assert.equal(B.in100(0.2392), 'About 23 in 100');
  assert.equal(B.in100(0.004), 'Fewer than 1 in 100');
  assert.equal(B.percent(0.2392), '23%');
});

test('every page has the pieces and loads them', () => {
  for (const [page, up] of [['index.html', ''], ['ny/index.html', '../'], ['vt/index.html', '../']]) {
    const html = read(page);
    for (const id of ['finder', 'best-odds', 'dont-get', 'side-alerts', 'keep']) assert.equal(html.split(`id="${id}"`).length, 2, `${page} ${id}`);
    for (const f of ['best', 'extras']) { assert.ok(html.includes(`"${up}${f}.css"`)); assert.ok(html.includes(`"${up}${f}.js"`)); }
  }
});
