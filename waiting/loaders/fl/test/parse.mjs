// Offline test: parses the saved Florida pages (fixtures/, rendered pages read Dec 10 2026)
// and checks the output has Scratchtastic's latest.json shape.
// Usage: node test/parse.mjs
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { parseTopRemaining, parseGamePage, annuity, loadFlorida, LIST_URL, gameUrl } from '../src/index.js';

const fx = (n) => readFileSync(new URL(`../fixtures/${n}`, import.meta.url), 'utf8');

const list = parseTopRemaining(fx('TopRemainingPrizes.html'));
assert.equal(list.games.length, 78, 'list: 78 games');
const g1646 = list.games.find((g) => g.id === 1646);
assert.equal(g1646.name, '$2,000,000 SPECTACULAR');
assert.equal(g1646.cost, 10);
const g1590 = list.games.find((g) => g.id === 1590);
assert.equal(g1590.top_rows.length, 2, 'two top-prize rows for a $50 game');
assert.ok(list.games.find((g) => g.id === 1623).reordered, '* marks a reordered game');

// Trimmed fixture and the full rendered page parse the same.
const d = parseGamePage(fx('1646.html'), gameUrl(1646));
assert.deepEqual(parseGamePage(fx('full/1646.rendered.html')), d);
assert.equal(d.id, 1646);
assert.equal(d.name, '$2,000,000 Spectacular');
assert.equal(d.odds, 3.38);
assert.equal(d.launch_date, '2026-09-21');
assert.equal(d.purchase_by, null, 'TBD -> null');
assert.equal(d.tiers.length, 14);
assert.deepEqual(d.tiers[0], { label: '$2,000,000', value: 2000000, total: 6, rem: 3, odds: 2233700, annuity: null });
assert.deepEqual(d.tiers[13], { label: '$10', value: 10, total: 1116763, rem: 654224, odds: 12, annuity: null });

// Week-for-life annuity tier: value null, kept on top.
const w = parseGamePage(fx('1602.html'));
assert.equal(w.tiers[0].label, '$10,000/WK/LIFE');
assert.equal(w.tiers[0].value, null);
assert.deepEqual(annuity('$1,000 WK/LIFE'), { per: 1000, every: 'week', for: 'life' });
const ending = parseGamePage(fx('5048.html'));
assert.equal(ending.purchase_by, '2026-12-18');
assert.equal(ending.redeem_by, '2027-02-16');

const pages = new Map(list.games.map((g) => [g.game_url, `${g.id}.html`]));
pages.set(LIST_URL, 'TopRemainingPrizes.html');
const fetch = async (url) => (pages.has(url) ? new Response(fx(pages.get(url))) : new Response('', { status: 404 }));
const { snapshot } = await loadFlorida({ fetch, delayMs: 0, now: new Date('2026-12-10T17:00:00Z') });
assert.equal(snapshot.state, 'FL');
assert.equal(snapshot.game_count, 78);
assert.equal(snapshot.source_updated, null, 'Florida publishes no update time');
assert.deepEqual(snapshot.errors, []);
assert.deepEqual(Object.keys(snapshot), ['generated_at', 'state', 'source_url', 'source_updated', 'check_minutes', 'game_count', 'errors', 'games', 'events']);
for (const g of snapshot.games) {
  assert.ok(g.cost > 0 && g.odds > 1 && g.tiers.length >= 3, `game ${g.id} looks complete`);
  assert.ok(g.rtp > 0.3 && g.rtp < 1.2, `game ${g.id} return ${g.rtp} is plausible`);
  assert.ok(g.tiers.every((t) => t.rem <= t.total), `game ${g.id} remaining <= printed`);
}
const life = snapshot.games.filter((g) => g.rtp_is_floor).map((g) => g.id).sort();
assert.deepEqual(life, [1599, 1600, 1601, 1602], 'only the week-for-life games have a non-cash (annuity) tier');
console.log(`ok: ${list.games.length} listed, ${snapshot.game_count} on sale parsed, top pick ${snapshot.games.find((g) => g.rank === 1).name}`);
