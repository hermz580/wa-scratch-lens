// Offline test: parses the saved New Mexico scratchers page (fixtures/, read Dec 4 2026)
// and checks the output has Scratchtastic's latest.json shape.
// Usage: node test/parse.mjs
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { parseScratchersPage, loadNewMexico, LIST_URL } from '../src/index.js';

const html = readFileSync(new URL('../fixtures/scratchers.html', import.meta.url), 'utf8');
const page = parseScratchersPage(html);
assert.equal(page.found, 60);
assert.equal(page.games.length, 60);
assert.deepEqual(page.errors, []);
const g = page.games.find((x) => x.id === 619);
assert.equal(g.name, 'Diamonds & Gold');
assert.equal(g.cost, 5);
assert.equal(g.odds, 3.5);
assert.equal(g.start_date, '2026-12-01');
assert.equal(g.tiers.length, 8);
assert.deepEqual(g.tiers[0], { label: '$25,000', value: 25000, total: 3, rem: 3, tier_odds: 176280 });

const fetch = async (url) => (url === LIST_URL ? new Response(html) : new Response('', { status: 404 }));
const { snapshot } = await loadNewMexico({ fetch, now: new Date('2026-12-04T20:00:00Z') });
assert.equal(snapshot.state, 'NM');
assert.equal(snapshot.game_count, 60);
assert.deepEqual(snapshot.errors, []);
assert.equal(snapshot.source_updated, '12/04/2026 1:00 PM');
assert.deepEqual(Object.keys(snapshot), ['generated_at', 'state', 'source_url', 'source_updated', 'check_minutes', 'game_count', 'errors', 'games', 'events']);
for (const x of snapshot.games) {
  assert.ok(x.cost > 0 && x.odds > 1 && x.tiers.length >= 3, `game ${x.id} looks complete`);
  assert.ok(x.rtp > 0.3 && x.rtp < 1.2, `game ${x.id} return ${x.rtp} is plausible`);
  assert.ok(x.tiers.every((t) => t.rem <= t.total), `game ${x.id} remaining <= printed`);
}
console.log(`ok: ${snapshot.game_count} games parsed, top pick ${snapshot.games.find((x) => x.rank === 1).name}`);
