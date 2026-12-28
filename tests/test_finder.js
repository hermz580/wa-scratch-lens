const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {match, prices, drawing} = require('../docs/finder.js');

const DOCS = path.join(__dirname, '..', 'docs');
const load = f => JSON.parse(fs.readFileSync(path.join(DOCS, 'data', f), 'utf8')).games;
const STATES = {wa: 'latest.json', sc: 'sc.json', nm: 'nm.json', nc: 'nc.json', ny: 'ny.json', vt: 'vt.json'};
const ids = r => r.games.map(g => String(g.id));
const G = [
  {id: 1970, name: 'WASHINGTON MILLIONAIRE', cost: 30, top_rem: 1},
  {id: 1971, name: '$250,000 LOTERIA 8TH EDITION', cost: 10, top_rem: 1},
  {id: 2018, name: '2027', cost: 1, top_rem: 3},
  {id: 2027, name: 'SILVER STREAK', cost: 5, top_rem: 0},
  {id: 1995, name: "IT'S TIME TO SLINGO®", cost: 3, top_rem: 2},
];

test('every live game is found first by its full number, hidden or not', () => {
  for (const [code, file] of Object.entries(STATES)) {
    for (const g of load(file)) {
      for (const typed of [String(g.id), `#${g.id}`, `Game #${g.id}`, ` ${g.id} `]) {
        const r = match(load(file), typed, {numbersOnly: code === 'nc'});
        assert.equal(String(r.exact?.id), String(g.id), `${code} ${typed}`);
      }
    }
  }
});

test('every live game with a name is found by that name', () => {
  for (const [code, file] of Object.entries(STATES)) {
    if (code === 'nc') continue;
    const games = load(file);
    for (const g of games) assert.ok(ids(match(games, g.name)).includes(String(g.id)), `${code} ${g.name}`);
  }
});

test('part of a number lists numbers that start with it before others', () => {
  assert.deepEqual(ids(match(G, '197')), ['1970', '1971']);
  assert.deepEqual(ids(match(G, '27')), ['2027']);
});

test('digits that are both a number and a name find both, the number first', () => {
  assert.deepEqual(ids(match(G, '2027')), ['2027', '2018']);
});

test('names ignore case, accents, commas, dollar signs and marks', () => {
  assert.deepEqual(ids(match(G, 'lotería')), ['1971']);
  assert.deepEqual(ids(match(G, '250000')), ['1971']);
  assert.deepEqual(ids(match(G, '$250,000 lot')), ['1971']);
  assert.deepEqual(ids(match(G, 'its time slingo')), ['1995']);
});

test('one wrong letter is offered as a guess, not a match', () => {
  for (const typo of ['slingoo', 'slimgo', 'silngo', 'milionaire']) {
    const r = match(G, typo);
    assert.equal(r.how, 'close', typo); assert.equal(r.games.length, 1, typo); assert.equal(r.exact, null);
  }
});

test('a wrong number or nonsense finds nothing', () => {
  assert.equal(match(G, '9999').how, 'none');
  assert.equal(match(G, 'zzzzz').how, 'none');
});

test('a long ticket number points at the game it starts with', () => {
  for (const typed of ['1970-000123-0-045', '1970 000123 045', '19700001230045']) {
    const r = match(G, typed);
    assert.equal(r.how, 'long', typed); assert.deepEqual(ids(r), ['1970'], typed);
  }
  const nc = load('nc.json'), small = nc.find(g => String(g.id).length === 2);
  assert.deepEqual(ids(match(nc, `0${small.id}-123456-012`, {numbersOnly: true})), [String(small.id)]);
  assert.equal(match(nc, `0${small.id}`, {numbersOnly: true}).exact, small);
});

test('North Carolina is never searched by words', () => {
  const nc = load('nc.json');
  for (const typed of ['game', 'cash', 'lucky']) assert.equal(match(nc, typed, {numbersOnly: true}).games.length, 0);
  const state = fs.readFileSync(path.join(DOCS, 'state.js'), 'utf8');
  assert.equal(state.split('numbersOnly: true').length, 2);
  assert.ok(state.indexOf('numbersOnly: true') > state.indexOf("code: 'nc'") && state.indexOf('numbersOnly: true') < state.indexOf("code: 'ny'"));
});

test('price buttons are the prices the state sells; New York publishes none', () => {
  assert.deepEqual(prices(G), [1, 3, 5, 10, 30]);
  assert.deepEqual(prices(load('ny.json')), []);
});

test('each state page has the search and loads it, and the help drawing names no lottery', () => {
  for (const [page, at] of [['index.html', ''], ['ny/index.html', '../'], ['vt/index.html', '../']]) {
    const html = fs.readFileSync(path.join(DOCS, page), 'utf8');
    assert.ok(html.includes('id="finder"') && html.includes(`src="${at}finder.js"`) && html.includes(`href="${at}finder.css"`), page);
    assert.ok(html.indexOf('id="finder"') < html.indexOf('gold-ticket-scene.png'), `${page}: search sits above the scene`);
  }
  assert.ok(!/lottery|washington|carolina|mexico|york|vermont/i.test(drawing(4, true)));
});
