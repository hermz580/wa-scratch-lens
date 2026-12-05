// Offline test: parses the saved South Carolina pages (fixtures/, read Dec 4 2026)
// and checks the output has Scratchtastic's latest.json shape.
// Usage: node test/parse.mjs
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { parsePrizesRemaining, parseGamePage, loadSouthCarolina, LIST_URL, gameUrl } from '../src/index.js';

const fx = (n) => readFileSync(new URL(`../fixtures/${n}`, import.meta.url), 'utf8');

const list = parsePrizesRemaining(fx('PrizesRemaining.html'));
assert.equal(list.games.length, 55, 'list: 55 games');
assert.equal(list.games.filter((g) => g.available).length, 41, 'list: 41 on sale');
const g1690 = list.games.find((g) => g.id === 1690);
assert.equal(g1690.name, '$200,000 Payday');
assert.equal(g1690.cost, 5);
assert.equal(g1690.start_date, '2026-08-04');

const d = parseGamePage(fx('1690.html'), gameUrl(1690));
assert.equal(d.id, 1690);
assert.equal(d.odds, 3.95);
assert.equal(d.top_prize_odds, 600000);
assert.equal(d.last_updated, '12/04/2026 11:00 AM');
assert.equal(d.tiers.length, 12);
assert.deepEqual(d.tiers[0], { label: '$200,000', value: 200000, total: 5, rem: 1 });

const pages = new Map(list.games.map((g) => [g.game_url, `${g.id}.html`]));
pages.set(LIST_URL, 'PrizesRemaining.html');
const fetch = async (url) => (pages.has(url) ? new Response(fx(pages.get(url))) : new Response('', { status: 404 }));
const { snapshot } = await loadSouthCarolina({ fetch, delayMs: 0, now: new Date('2026-12-04T20:00:00Z') });
assert.equal(snapshot.state, 'SC');
assert.equal(snapshot.game_count, 41);
assert.deepEqual(snapshot.errors, []);
assert.deepEqual(Object.keys(snapshot), ['generated_at', 'state', 'source_url', 'source_updated', 'check_minutes', 'game_count', 'errors', 'games', 'events']);
for (const g of snapshot.games) {
  assert.ok(g.cost > 0 && g.odds > 1 && g.tiers.length >= 3, `game ${g.id} looks complete`);
  assert.ok(g.rtp > 0.3 && g.rtp < 1.2, `game ${g.id} return ${g.rtp} is plausible`);
  assert.ok(g.tiers.every((t) => t.rem <= t.total), `game ${g.id} remaining <= printed`);
}
console.log(`ok: ${list.games.length} listed, ${snapshot.game_count} on sale parsed, top pick ${snapshot.games.find((g) => g.rank === 1).name}`);
