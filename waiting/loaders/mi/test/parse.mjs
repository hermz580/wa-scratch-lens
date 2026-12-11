// Offline test: parses the saved Michigan Lottery pages (fixtures/, read Dec 9-10 2026)
// and checks the output has Scratchtastic's latest.json shape.
// Usage: node test/parse.mjs
import { readFileSync, existsSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { parsePrizesRemaining, parseGamePage, loadMichigan, LIST_URL, gameUrl, altGameUrl } from '../src/index.js';

const fxPath = (n) => new URL(`../fixtures/${n}`, import.meta.url);
const fx = (n) => readFileSync(fxPath(n), 'utf8');

const list = parsePrizesRemaining(fx('prizes-remaining.html'));
assert.equal(list.games.length, 105, 'list: 105 games');
assert.equal(list.shown, 105, 'list header: "Showing 105 game(s)"');
assert.equal(list.updated, 'Wed, Dec 9, 2026 at 3:20 AM');
assert.ok(list.games.every((g) => g.slug_number === g.id), 'link number = game number');
const g742 = list.games.find((g) => g.id === 742);
assert.equal(g742.name, 'Back To The Future');
assert.equal(g742.cost, 5);
assert.equal(g742.start_date, '2026-04-07');
assert.equal(g742.tiers.length, 8);
assert.deepEqual(g742.tiers[0], { label: '$500,000', value: 500000, total: 3, rem: 3 });
const g775 = list.games.find((g) => g.id === 775);
assert.equal(g775.slug, '0775-instore-instant-merry-&-bright%E2%84%A2', '&amp; in links is decoded');

// www page (Next.js)
const d = parseGamePage(fx('0742.html'), gameUrl(g742.slug));
assert.equal(d.odds, 4.02);
assert.equal(d.cost, 5);
assert.equal(d.win_up_to, 500000);
assert.equal(d.page_updated, '2026-12-09');
assert.deepEqual(d.tiers, g742.tiers);

// api.michiganlottery.com page (used when the www page answers 404)
const g783 = list.games.find((g) => g.id === 783);
const a = parseGamePage(fx('api-0783.html'), altGameUrl(g783.slug));
assert.equal(a.odds, 3.83);
assert.equal(a.cost, 10);
assert.equal(a.win_up_to, 999);
assert.equal(a.page_updated, '2026-12-09');
assert.deepEqual(a.tiers, g783.tiers);
assert.match(a.img, /448x640_Fullof999\.webp$/);

const pages = new Map([[LIST_URL, 'prizes-remaining.html']]);
for (const g of list.games) {
  const n = String(g.id).padStart(4, '0');
  pages.set(g.game_url, `${n}.html`);
  pages.set(g.alt_game_url, `api-${n}.html`);
}
const fetch = async (url) => (pages.has(url) && existsSync(fxPath(pages.get(url))) ? new Response(fx(pages.get(url))) : new Response('', { status: 404 }));
const now = new Date('2026-12-09T20:00:00Z');
const { snapshot } = await loadMichigan({ fetch, delayMs: 0, now });
assert.equal(snapshot.state, 'MI');
assert.equal(snapshot.game_count, 103, '105 listed, 2 without a game page are skipped');
assert.equal(snapshot.errors.length, 2);
assert.ok(snapshot.errors.every((e) => /^game (709|732): overall odds not found/.test(e)));
assert.deepEqual(Object.keys(snapshot), ['generated_at', 'state', 'source_url', 'source_updated', 'check_minutes', 'game_count', 'errors', 'games', 'events']);
for (const g of snapshot.games) {
  assert.ok(g.cost > 0 && g.odds > 1 && g.tiers.length >= 3, `game ${g.id} looks complete`);
  assert.ok(g.rtp > 0.3 && g.rtp < 1.3, `game ${g.id} return ${g.rtp} is plausible`);
  assert.ok(g.launch_rtp > 0.55 && g.launch_rtp < 0.85, `game ${g.id} launch return ${g.launch_rtp} is plausible`);
  assert.ok(g.tiers.every((t) => t.rem <= t.total), `game ${g.id} remaining <= printed`);
}

// --keep-no-odds keeps the two games, with odds null (the model then gives them rtp 0).
const kept = (await loadMichigan({ fetch, delayMs: 0, now, keepNoOdds: true })).snapshot;
assert.equal(kept.game_count, 105);
const g709 = kept.games.find((g) => g.id === 709);
assert.equal(g709.odds, null);
assert.equal(g709.extra.odds_missing, true);
console.log(`ok: ${list.games.length} listed, ${snapshot.game_count} parsed, top pick ${snapshot.games.find((g) => g.rank === 1).name}`);
