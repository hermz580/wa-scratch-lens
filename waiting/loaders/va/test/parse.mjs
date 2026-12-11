// Offline test: parses the saved Virginia Lottery pages (fixtures/, read Dec 9-10 2026)
// and checks the output has Scratchtastic's latest.json shape.
// Usage: node test/parse.mjs
import { readFileSync, existsSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { parseTileList, parseApiPage, parseGamePage, loadVirginia, PRICE_LIST_URLS, PROMO_LIST_URL, gameUrl } from '../src/index.js';

const fxPath = (n) => new URL(`../fixtures/${n}`, import.meta.url);
const fx = (n) => readFileSync(fxPath(n), 'utf8');

// Rendered list pages: every price page shows all its games on one page.
const counts = { 1: 10, 2: 11, 5: 26, 10: 15, 20: 13, 30: 9, 50: 5 };
let listed = 0, closing = 0;
for (const [p, n] of Object.entries(counts)) {
  const l = parseTileList(fx(`list-price-${p}.html`));
  assert.equal(l.games.length, n, `$${p} list: ${n} games`);
  assert.ok(l.games.every((g) => g.cost === +p), `$${p} list: every tile is $${p}`);
  listed += n; closing += l.games.filter((g) => g.closing_soon).length;
}
assert.equal(listed, 89);
assert.equal(closing, 24, '24 tiles say Closing Soon');
assert.deepEqual(parseTileList(fx('list-promotional.html')).games.map((g) => g.id), [2386]);
const plain = parseTileList(fx('list.html'));
assert.equal(plain.games.length, 18, 'plain list page: first 18 tiles only');
assert.equal(plain.pages, 6);

// API page shape (field names from the site's own tile template; not fetched from here).
const api = parseApiPage({ data: [{ GameID: 2390, Title: 'Payday Tripler', TicketPrice: 20, TopPrize: '$1M*', IsClosingSoon: true }], totalPages: 6, currentPage: 0 });
assert.deepEqual(api.games[0], { id: 2390, name: 'Payday Tripler', cost: 20, closing_soon: true, top_prize: '$1M*', game_url: gameUrl(2390) });
assert.equal(api.totalPages, 6);

// One game page with an annuity top prize, all top prizes claimed, told to stop selling.
const d = parseGamePage(fx('2390.html'), gameUrl(2390));
assert.equal(d.id, 2390);
assert.equal(d.name, 'Payday Tripler');
assert.equal(d.cost, 20);
assert.equal(d.odds, 3.44);
assert.equal(d.top_prize_odds, 408000);
assert.equal(d.start_date, '2026-02-03');
assert.equal(d.end_date, null);
assert.equal(d.all_top_claimed, true);
assert.equal(d.stop_selling, true);
assert.deepEqual(d.annuity, { prize: '$1,000,000', years: 30, cash_value: 476000, nominal: 1000000 });
assert.equal(d.tiers.length, 10);
assert.deepEqual(d.tiers[0], { label: '$1,000,000', value: 1000000, total: 3, rem: 0, annuity: true });

// Page <title> says another game; h2 and address win.
assert.equal(parseGamePage(fx('2374.html'), gameUrl(2374)).id, 2374);
// End Date and Last Claim Date.
const e = parseGamePage(fx('2199.html'), gameUrl(2199));
assert.equal(e.end_date, '2026-10-09');
assert.equal(e.last_claim, '2027-04-07');
// Annuity paid monthly, star on the table.
assert.deepEqual(parseGamePage(fx('2368.html'), gameUrl(2368)).annuity, { prize: '$200,000 a year for 30 years ($6,000,000)', years: 30, cash_value: 3114000, nominal: 6000000 });
// Promotional ticket: $0, not for sale.
const promo = parseGamePage(fx('2386.html'), gameUrl(2386));
assert.equal(promo.cost, 0);
assert.equal(promo.not_for_sale, true);

const pages = new Map();
PRICE_LIST_URLS.forEach((u) => pages.set(u, `list-price-${u.split('=')[1]}.html`));
pages.set(PROMO_LIST_URL, 'list-promotional.html');
const fetch = async (url) => {
  const m = url.match(/\/scratchers\/(\d+)$/);
  const n = m ? `${m[1]}.html` : pages.get(url);
  return n && existsSync(fxPath(n)) ? new Response(fx(n)) : new Response('', { status: 404 });
};
const now = new Date('2026-12-10T17:00:00Z');
const { snapshot } = await loadVirginia({ fetch, discovery: 'rendered-lists', delayMs: 0, now });
assert.equal(snapshot.state, 'VA');
assert.equal(snapshot.game_count, 65, '90 listed: 20 past End Date, 4 more told to stop selling, 1 promotional');
assert.deepEqual(snapshot.errors, []);
assert.equal(snapshot.source_updated, null, 'Virginia publishes no update time');
assert.deepEqual(Object.keys(snapshot), ['generated_at', 'state', 'source_url', 'source_updated', 'check_minutes', 'game_count', 'errors', 'games', 'events']);
for (const g of snapshot.games) {
  assert.ok(g.cost > 0 && g.odds > 1 && g.tiers.length >= 3, `game ${g.id} looks complete`);
  assert.ok(g.rtp > 0.3 && g.rtp < 1.7, `game ${g.id} return ${g.rtp} is plausible`);
  assert.ok(g.launch_rtp > 0.55 && g.launch_rtp < 0.9, `game ${g.id} launch return ${g.launch_rtp} is plausible`);
  assert.ok(g.tiers.every((t) => t.rem <= t.total), `game ${g.id} remaining <= printed`);
  assert.ok(g.extra.available && !g.extra.closing_soon, `game ${g.id} is on sale`);
}
const g2425 = snapshot.games.find((g) => g.id === 2425);
assert.deepEqual(g2425.extra.annuity_tiers, ['$1,000,000'], 'annuity tier found from the footnote when the table has no star');

const all = (await loadVirginia({ fetch, discovery: 'rendered-lists', delayMs: 0, now, includeEnded: true })).snapshot;
assert.equal(all.game_count, 89);
assert.deepEqual(all.errors, ['game 2386: price is $0 (promotional), skipped']);
console.log(`ok: ${listed + 1} listed, ${snapshot.game_count} on sale parsed, top pick ${snapshot.games.find((g) => g.rank === 1).name}`);
