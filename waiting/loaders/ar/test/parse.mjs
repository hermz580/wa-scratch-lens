// Offline test: parses the saved Arkansas pages (fixtures/, read Dec 10 2026)
// and checks the output has Scratchtastic's latest.json shape.
// Usage: node test/parse.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { parseListPage, parseGamePage, centralStamp, loadArkansas, listUrl } from '../src/index.js';

const fx = (n) => readFileSync(new URL(`../fixtures/${n}`, import.meta.url), 'utf8');
const fixtureName = (url) => url.split('/').pop().replace(/[^A-Za-z0-9-]/g, '_') + '.html';

const p0 = parseListPage(fx('list-0.html'));
assert.equal(p0.games.length, 12);
assert.equal(p0.lastPage, 5);
assert.deepEqual(p0.games[0], { name: '$200,000 Bonus', game_url: 'https://www.myarkansaslottery.com/games/200000-bonus-0' });
const listed = [0, 1, 2, 3, 4, 5].flatMap((n) => parseListPage(fx(`list-${n}.html`)).games);
assert.equal(listed.length, 65, '65 games listed over 6 pages');

const d = parseGamePage(fx('games/1000-rollout.html'));
assert.equal(d.id, 917);
assert.equal(d.name, '$1,000 Rollout!');
assert.equal(d.cost, 5);
assert.equal(d.odds, 3.7);
assert.equal(d.launch_date, '2026-09-29');
assert.equal(d.last_sell, null);
assert.equal(d.last_sell_text, 'To Be Determined');
assert.equal(d.tiers.length, 6);
assert.deepEqual(d.tiers[0], { label: '$1,000', value: 1000, total: 1510, rem: 1041, amount_total: 1510000, amount_rem: 1041000 });

// Every saved page: dollar columns agree with value x count, and the tier amounts add up
// to the page's "Total Amount Remaining".
for (const f of readdirSync(new URL('../fixtures/games/', import.meta.url))) {
  const g = parseGamePage(fx(`games/${f}`));
  assert.ok(g.id && g.cost && g.odds && g.tiers.length >= 2, `${f} parsed`);
  assert.ok(g.tiers.every((t) => t.value !== null), `${f}: all prizes are cash`);
  const sum = g.tiers.reduce((a, t) => a + t.amount_rem, 0);
  assert.ok(Math.abs(sum - g.total_amount_remaining) < 0.01, `${f}: tiers add up to Total Amount Remaining`);
  assert.ok(g.tiers.every((t) => Math.abs(t.value * t.rem - t.amount_rem) < 0.01 && Math.abs(t.value * t.total - t.amount_total) < 0.01), `${f}: amounts = value x count`);
}

assert.equal(centralStamp(new Date('2026-12-10T17:00:00Z')), '12/10/2026 11:00 AM');

const pages = new Map();
for (let n = 0; n <= 5; n++) {
  pages.set(listUrl(n), `list-${n}.html`);
  for (const g of parseListPage(fx(`list-${n}.html`)).games) pages.set(g.game_url, `games/${fixtureName(g.game_url)}`);
}
const fetch = async (url) => (pages.has(url) ? new Response(fx(pages.get(url))) : new Response('', { status: 404 }));
const { snapshot } = await loadArkansas({ fetch, delayMs: 0, now: new Date('2026-12-10T17:00:00Z') });
assert.equal(snapshot.state, 'AR');
assert.equal(snapshot.game_count, 57, '65 listed - 8 past their Last Sell Date (11/04/2026)');
assert.equal(snapshot.errors.length, 1);
assert.match(snapshot.errors[0], /^8 listed games are past their Last Sell Date/);
assert.equal(snapshot.source_updated, '12/10/2026 11:00 AM');
assert.deepEqual(Object.keys(snapshot), ['generated_at', 'state', 'source_url', 'source_updated', 'check_minutes', 'game_count', 'errors', 'games', 'events']);
for (const g of snapshot.games) {
  // "$50 or $100" games (872, 926) really have only two prize tiers.
  assert.ok(g.cost > 0 && g.odds > 1 && g.tiers.length >= ([872, 926].includes(g.id) ? 2 : 3), `game ${g.id} looks complete`);
  assert.ok(g.rtp > 0.3 && g.rtp < 1.2, `game ${g.id} return ${g.rtp} is plausible`);
  assert.ok(g.launch_rtp > 0.5 && g.launch_rtp < 0.85, `game ${g.id} launch return ${g.launch_rtp} is plausible`);
  assert.ok(g.tiers.every((t) => t.rem <= t.total), `game ${g.id} remaining <= printed`);
}
const { snapshot: all } = await loadArkansas({ fetch, delayMs: 0, includeEnded: true, now: new Date('2026-12-10T17:00:00Z') });
assert.equal(all.game_count, 65);
console.log(`ok: ${listed.length} listed, ${snapshot.game_count} on sale parsed, top pick ${snapshot.games.find((g) => g.rank === 1).name}`);
