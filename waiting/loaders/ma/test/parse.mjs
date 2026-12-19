// Offline test: parses the saved Massachusetts data (fixtures/, read Dec 10 2026)
// and checks the output has Scratchtastic's latest.json shape.
// Usage: node test/parse.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { parseGameList, parsePrizes, parseGamePage, prizeValue, pickGames, loadMassachusetts, LIST_URL, prizesUrl } from '../src/index.js';

const fx = (n) => readFileSync(new URL(`../fixtures/${n}`, import.meta.url), 'utf8');

// Game list (the site's own JSON).
const list = parseGameList(fx('games.json'));
assert.equal(list.total, 177, 'list: 177 games of every kind');
assert.equal(list.games.length, 134, 'list: 134 scratch games');
assert.equal(list.games.filter((g) => g.expiring).length, 35, 'list: 35 tagged "Expiring Game"');
const g571 = list.games.find((g) => g.id === 571);
assert.equal(g571.name, 'JINGLE JUMBO BUCKS 100X');
assert.equal(g571.cost, 10);
assert.equal(g571.odds, 4.82);
assert.equal(g571.start_date, '2026-10-27');

// The saved pages are exactly the non-expiring games plus the 10 newest expiring ones.
const picked = pickGames(list.games, { maxExpiring: 10 });
assert.equal(picked.length, 109);
const saved = new Set(readdirSync(new URL('../fixtures/pages/', import.meta.url)).map((f) => f.replace(/\.html$/, '')));
assert.deepEqual(new Set(picked.map((g) => g.identifier)), saved, 'fixtures/pages matches pickGames(maxExpiring 10)');

// Prize labels, including annuities.
assert.deepEqual(prizeValue('$500'), { value: 500, annuity: null });
assert.equal(prizeValue('$1,000,000 ($50K/YR/20YRS)').value, 1000000);
assert.equal(prizeValue('$2,000,000 (100K/YR/20YRS)').value, 2000000);
assert.deepEqual(prizeValue('$2,400,000 ($20K/MO/10YRS)'), { value: 2400000, annuity: { per: 20000, every: 'month', for: '10 years', years_counted: 10 } });
assert.equal(prizeValue('$25,000,000 ($1.25M/YR/20YRS)').annuity.per, 1250000);
assert.equal(prizeValue('$1,000,000 A Year For Life').value, 20000000);
assert.equal(prizeValue('$100/WK/LF').value, 100 * 52 * 20);
assert.equal(prizeValue('FREE TICKET').value, null);

// One rendered game page.
const d = parseGamePage(fx('pages/jingle-jumbo-bucks-100x-2026.html'));
assert.equal(d.id, 571);
assert.equal(d.name, 'JINGLE JUMBO BUCKS 100X');
assert.equal(d.cost, 10);
assert.equal(d.odds, 4.82);
assert.equal(d.tickets_printed, 8064000);
assert.equal(d.start_date, '2026-10-27');
assert.equal(d.tiers.length, 12);
assert.deepEqual(d.tiers.map(({ label, value, total, rem }) => ({ label, value, total, rem }))[0], { label: '$2,500,000 ($125K/YR/20YRS)', value: 2500000, total: 3, rem: 2 });
assert.equal(d.tiers[0].odds, 2688000);
assert.ok(d.tiers.every((t) => t.total === t.claimed + t.rem), 'start = claimed + remaining on every tier');

// The per-game JSON (what the live loader reads) gives the same numbers as the page.
const j = parsePrizes(fx('api/433.json'));
const p = parseGamePage(fx('pages/433.html'));
assert.equal(j.tiers.length, 10);
assert.deepEqual(j.tiers[0].label, '$1,000,000 A Year For Life');
assert.equal(j.tiers[0].value, j.tiers[0].json_prize_amount, 'life prize valued as Mass Lottery values it (20 years)');
assert.equal(j.tickets_printed, 25200000);
assert.equal(j.odds, 4.1);
assert.equal(j.cost, 50);
const strip = (t) => ({ label: t.label, value: t.value, total: t.total, rem: t.rem });
assert.deepEqual(j.tiers.map(strip), p.tiers.map(strip), 'game 433: JSON and page agree tier by tier');
assert.equal(p.tickets_printed, j.tickets_printed);

// Live path (JSON), on the one game whose JSON is saved.
const one = JSON.stringify(JSON.parse(fx('games.json')).filter((g) => g.id === 433));
const apiFetch = async (url) => (url === LIST_URL ? new Response(one) : url === prizesUrl(433) ? new Response(fx('api/433.json')) : new Response('', { status: 404 }));
const api = (await loadMassachusetts({ fetch: apiFetch, delayMs: 0, now: new Date('2026-12-10T06:00:00Z') })).snapshot;
assert.equal(api.game_count, 1);
assert.deepEqual(api.errors, []);
assert.equal(api.games[0].printed, 25200000);
assert.equal(api.games[0].extra.data_source, 'api');

// Whole run from saved pages.
const pages = new Map(list.games.filter((g) => saved.has(g.identifier)).map((g) => [g.game_url, `pages/${g.identifier}.html`]));
pages.set(LIST_URL, 'games.json');
const fetch = async (url) => (pages.has(url) ? new Response(fx(pages.get(url))) : new Response('', { status: 404 }));
const { snapshot } = await loadMassachusetts({ fetch, source: 'pages', maxExpiring: 10, delayMs: 0, now: new Date('2026-12-10T06:00:00Z') });
assert.equal(snapshot.state, 'MA');
assert.equal(snapshot.game_count, 109);
assert.equal(snapshot.source_updated, '12/10/2026 1:00 AM');
assert.deepEqual(snapshot.errors, ['game 547: stated print run 16128000 disagrees with overall odds x total prizes (24192265); print run not used']);
assert.deepEqual(Object.keys(snapshot), ['generated_at', 'state', 'source_url', 'source_updated', 'check_minutes', 'game_count', 'errors', 'games', 'events']);
for (const g of snapshot.games) {
  assert.ok(g.cost > 0 && g.odds > 1 && g.tiers.length >= 3, `game ${g.id} looks complete`);
  assert.ok(g.launch_rtp > 0.3 && g.launch_rtp < 1.2, `game ${g.id} launch return ${g.launch_rtp} is plausible`);
  assert.ok(g.rtp > 0.3, `game ${g.id} return ${g.rtp} is plausible`);
  assert.ok(g.tiers.every((t) => t.rem <= t.total), `game ${g.id} remaining <= printed`);
  assert.ok(g.tiers.every((t) => (t.value ?? 0) <= (g.tiers[0].value ?? 0)), `game ${g.id} top prize first`);
}
// Nearly sold-out games with big unclaimed prizes model above 100% (counts are claims, not sales).
const hot = snapshot.games.filter((g) => g.rtp >= 1.2).map((g) => g.id).sort();
assert.deepEqual(hot, [340, 387, 413]);
console.log(`ok: ${list.games.length} scratch games listed, ${snapshot.game_count} parsed from pages, top pick ${snapshot.games.find((g) => g.rank === 1).name}`);
