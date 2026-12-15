// Offline test: parses the saved North Carolina page and checks the output shape.
//   node loaders/nc/test/parse.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { parsePrizesRemaining, loadNorthCarolina } from '../src/index.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const html = readFileSync(here('../fixtures/prizes-remaining.html'), 'utf8');

const { games, claimsThrough } = parsePrizesRemaining(html);
assert.equal(games.length, 71, 'game count');
assert.equal(claimsThrough, '12/14/2026');
const g996 = games.find((g) => g.id === 996);
assert.ok(g996, 'game 996 present');
assert.equal(g996.cost, 10);
assert.deepEqual(g996.tiers[0], { label: '$1,000,000', value: 1000000, total: 5, rem: 3, odds: 1469394 });
assert.equal(g996.tickets_printed, 7346970); // 1,469,394 x 5
assert.match(g996.game_url, /^https:\/\/nclottery\.com\/scratch-off\/996\//);
for (const g of games) {
  assert.ok(g.cost > 0 && g.tiers.length > 1, `game ${g.id} incomplete`);
  for (const t of g.tiers) assert.ok(t.rem <= t.total, `game ${g.id}: more left than at start`);
}

const { snapshot } = await loadNorthCarolina({
  fetch: async () => new Response(html, { status: 200 }),
  now: new Date('2026-12-15T22:40:00Z'),
});
assert.equal(snapshot.state, 'NC');
assert.equal(snapshot.game_count, 71);
assert.equal(snapshot.source_updated, '12/14/2026');
for (const g of snapshot.games) {
  // North Carolina's condition: no game names, logos or ticket art.
  assert.equal(g.name, `Game #${g.id}`);
  assert.equal(g.img, null);
  assert.ok(g.odds > 1 && g.printed > 0 && g.rank > 0, `game ${g.id} not scored`);
}
assert.doesNotMatch(JSON.stringify(snapshot), /\.(png|jpe?g|svg)\b/i, 'no image links in the data');
console.log(`NC parse ok: ${snapshot.game_count} games, claims through ${snapshot.source_updated}`);
