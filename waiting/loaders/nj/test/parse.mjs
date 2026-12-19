// Offline test: parses the saved New Jersey pages (fixtures/, read Dec 10 2026)
// and checks the output has Scratchtastic's latest.json shape.
// Usage: node test/parse.mjs
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { parseActiveList, parseGamePage, parseGameJson, parseGameList, prizeValue, tabFor, loadNewJersey, ACTIVE_URL, LIST_URL, gameApiUrl } from '../src/index.js';

const fx = (n) => readFileSync(new URL(`../fixtures/${n}`, import.meta.url), 'utf8');

// Active tab (rendered).
const list = parseActiveList(fx('active.html'));
assert.equal(list.games.length, 69, 'list: 69 active games');
const g1851 = list.games.find((g) => g.id === 1851);
assert.equal(g1851.name, 'It Takes 2');
assert.equal(g1851.cost, 2);

// One game page.
const d = parseGamePage(fx('pages/01851.html'));
assert.equal(d.id, 1851);
assert.equal(d.name, 'It Takes 2');
assert.equal(d.cost, 2);
assert.equal(d.start_date, '2024-03-30');
assert.equal(d.tickets_printed, 7403550);
assert.equal(d.est_payout_pct, 63);
assert.equal(d.stated_odds_1_in, 5);
assert.equal(d.updated_daily, true);
assert.equal(d.tiers.length, 10);
assert.deepEqual(d.tiers[0], { label: '$10,000', value: 10000, total: 6, rem: 3, annuity: null, free_ticket: null });
assert.deepEqual(d.tiers[9], { label: 'FREE $2 TICKET', value: null, total: 740355, rem: 223066, annuity: null, free_ticket: 2 });

// Annuity prizes, valued at their nominal total with the terms kept.
const a = parseGamePage(fx('pages/01874.html')).tiers[0];
assert.equal(a.label, '$1,000,000*');
assert.equal(a.value, 1000000);
assert.deepEqual([a.annuity.per, a.annuity.years_counted, a.annuity.cash_option], [40000, 25, 602300]);
const life = parseGamePage(fx('pages/01948.html')).tiers[0];
assert.equal(life.label, '$10,000 A MONTH/LIF');
assert.equal(life.value, 3000000, 'stated guaranteed minimum');
assert.equal(prizeValue('$10,000 A MONTH/LIFE').value, 10000 * 12 * 25, 'no notes: 25 years');
assert.equal(prizeValue('FREE TICKET').value, null);

// JSON path. NOT a real response: a hand-made object using the field names in
// njlottery.com's own prize-chart and banner templates (the API would not answer
// with JSON from here). It mirrors game 1851's top and bottom tiers.
const synthetic = {
  gameId: '01851', gameName: 'It Takes 2', ticketPrice: 200, totalTicketsPrinted: 7403550,
  launchDate: Date.parse('2024-03-30T04:00:00Z'), disableDate: Date.parse('2028-03-30T04:00:00Z'),
  prizeTiers: [
    { tierNumber: 1, tierType: 2, prizeAmount: 200, prizeDescription: 'FREE $2 TICKET', winningTickets: 740355, paidTickets: 517289, claimedTickets: 517289 },
    { tierNumber: 2, tierType: 1, prizeAmount: 400, winningTickets: 296244, paidTickets: 210848, claimedTickets: 210848 },
    { tierNumber: 10, tierType: 1, prizeAmount: 1000000, winningTickets: 6, paidTickets: 2, claimedTickets: 3 },
  ],
};
const j = parseGameJson(synthetic);
assert.equal(j.id, 1851);
assert.equal(j.cost, 2);
assert.equal(j.tickets_printed, 7403550);
assert.equal(j.start_date, '2024-03-30');
assert.deepEqual(j.tiers.map(({ label, value, total, rem }) => ({ label, value, total, rem })), [
  { label: '$10,000', value: 10000, total: 6, rem: 3 }, // $600+: winning - claimed
  { label: '$4', value: 4, total: 296244, rem: 85396 }, // under $600: winning - paid
  { label: 'FREE $2 TICKET', value: null, total: 740355, rem: 223066 },
]);
const now = new Date('2026-12-10T06:00:00Z');
assert.equal(tabFor(synthetic, now), 'active');
assert.equal(tabFor({ ...synthetic, disableDate: Date.parse('2027-06-01T04:00:00Z') }, now), 'ended');
assert.equal(tabFor({ ...synthetic, disableDate: Date.parse('2026-06-01T04:00:00Z') }, now), 'expired');
assert.equal(parseGameList({ games: [synthetic] }, now).games[0].tab, 'active');
const apiFetch = async (url) => (url === LIST_URL ? new Response(JSON.stringify([{ ...synthetic, prizeTiers: undefined }])) : url === gameApiUrl(1851) ? new Response(JSON.stringify(synthetic)) : new Response('', { status: 404 }));
const api = (await loadNewJersey({ fetch: apiFetch, delayMs: 0, now })).snapshot;
assert.equal(api.game_count, 1);
assert.deepEqual(api.errors, []);
assert.equal(api.games[0].extra.data_source, 'api');

// Whole run from saved pages.
const pages = new Map(list.games.map((g) => [g.page_url, `pages/${String(g.id).padStart(5, '0')}.html`]));
pages.set(ACTIVE_URL, 'active.html');
const fetch = async (url) => (pages.has(url) ? new Response(fx(pages.get(url))) : new Response('', { status: 404 }));
const { snapshot } = await loadNewJersey({ fetch, source: 'pages', delayMs: 0, now });
assert.equal(snapshot.state, 'NJ');
assert.equal(snapshot.game_count, 69);
assert.deepEqual(snapshot.errors, []);
assert.deepEqual(Object.keys(snapshot), ['generated_at', 'state', 'source_url', 'source_updated', 'check_minutes', 'game_count', 'errors', 'games', 'events']);
for (const g of snapshot.games) {
  assert.ok(g.cost > 0 && g.odds > 1 && g.tiers.length >= 3, `game ${g.id} looks complete`);
  assert.ok(g.rtp > 0.3 && g.rtp < 1.2, `game ${g.id} return ${g.rtp} is plausible`);
  assert.ok(g.tiers.every((t) => t.rem <= t.total), `game ${g.id} remaining <= printed`);
  assert.ok(g.tiers.every((t) => (t.value ?? 0) <= (g.tiers[0].value ?? 0)), `game ${g.id} top prize first`);
}
console.log(`ok: ${list.games.length} active games listed, ${snapshot.game_count} parsed, top pick ${snapshot.games.find((g) => g.rank === 1).name}`);
