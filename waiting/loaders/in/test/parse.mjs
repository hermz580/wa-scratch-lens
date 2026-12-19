// Offline test: parses the saved Indiana pages (fixtures/, read Dec 8-10 2026,
// site data "Updated as of 2:42 AM ET on 12/08/2026") plus the transcribed rules,
// and checks the output has Scratchtastic's latest.json shape.
// Usage: node test/parse.mjs
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { parseList, parseStats, parseGamePage, parseRulesText, mergeTiers, RULES, loadIndiana, LIST_URL, STATS_URL } from '../src/index.js';

const fx = (n) => readFileSync(new URL(`../fixtures/${n}`, import.meta.url), 'utf8');

// List page: 68 on the "Current" tab, 16 under "Closing"; the repeated
// "We think you'll enjoy" cards are not counted.
const list = parseList(fx('list.html'));
assert.equal(list.current.length, 68, 'list: 68 current');
assert.equal(list.closing.length, 16, 'list: 16 closing');
assert.deepEqual(list.current.find((g) => g.id === 2453), {
  id: 2453, name: '$10,000 LOADED!', cost: 20, top_prize: 10000, play_type: 'Number Match|Scratch-off', second_chance: false,
  game_url: 'https://hoosierlottery.com/games/scratch-off/10000-loaded',
});

const stats = parseStats(fx('stats.html'));
assert.equal(stats.length, 69, 'stats: 69 rows (68 current + HOOSIER DREAMS, which has no page)');
assert.deepEqual(stats.find((s) => s.id === 2453), { id: 2453, name: 'LOADED $10,000', top_prize: 10000, top_unclaimed: 57, top_total: 200, cost: 20, start_date: '2022-11-01', odds: 3.67 });

const d = parseGamePage(fx('games/2453.html'));
assert.equal(d.id, 2453);
assert.equal(d.name, 'LOADED $10,000');
assert.equal(d.cost, 20);
assert.equal(d.odds, 3.67);
assert.equal(d.sale_date, '2022-11-01');
assert.equal(d.reorder_date, null);
assert.equal(d.last_updated, '12/08/2026 2:42 AM');
assert.equal(d.table_partial_note, true);
assert.equal(d.tiers.length, 7, 'page lists 7 of the 8 tiers (the $20 tier is missing)');
assert.deepEqual(d.tiers[0], { label: '$10,000', value: 10000, total: 200, rem: 57 });
assert.ok(!d.tiers.some((t) => t.value === 20));

// Rules: transcribed prize structures, compiled into src/in-rules.js.
assert.equal(Object.keys(RULES).length, 43);
assert.equal(RULES['2453'].printed, 4159350);
assert.equal(RULES['2453'].tiers.length, 8);
assert.equal(RULES['2626'].amended, true, '2626 uses the reorder amendment');
assert.equal(RULES['2626'].printed, 6115900);
assert.equal(RULES['2597'].game, 2597, 'PDF named 2598 is really game 2597');
assert.deepEqual(RULES['2646'].annuity, { prize: 1000000, years: 20, lump_sum: 663391, count: 3 });
const r = parseRulesText(fx('rules/2564.md'));
assert.equal(r.tiers.length, 5);
assert.equal(r.winners_sum_ok, true);

// Merge: page tiers keep exact counts, omitted tiers get the page's remaining share.
const page2564 = parseGamePage(fx('games/2564.html'));
assert.equal(page2564.tiers.length, 1, 'the $1 game shows only its $50 tier');
const m = mergeTiers(page2564, RULES['2564']);
assert.equal(m.tiers.length, 5);
assert.deepEqual(m.estimated, ['$10', '$5', '$2', '$1']);
assert.equal(m.tiers[0].rem, page2564.tiers[0].rem);
assert.equal(m.tiers[4].rem, Math.round(747877 * m.ratio));
// A page total that disagrees with the rules (e.g. an unrecorded reorder) is refused.
assert.match(mergeTiers({ ...page2564, tiers: [{ label: '$50', value: 50, total: 1, rem: 1 }] }, RULES['2564']).error, /!= rules/);
assert.match(mergeTiers(page2564, null).error, /no saved rules/);

// Whole loader through a fixture fetch.
const pages = new Map(list.current.map((g) => [g.game_url, `games/${g.id}.html`]));
pages.set(LIST_URL, 'list.html');
pages.set(STATS_URL, 'stats.html');
const fetch = async (url) => (pages.has(url) ? new Response(fx(pages.get(url))) : new Response('', { status: 404 }));
const { snapshot, incomplete } = await loadIndiana({ fetch, delayMs: 0, now: new Date('2026-12-10T17:00:00Z') });
assert.equal(snapshot.state, 'IN');
assert.equal(snapshot.game_count, 43);
assert.equal(incomplete.length, 25, '25 on-sale games have no saved rules yet');
assert.equal(snapshot.errors.length, 26, '25 without rules + HOOSIER DREAMS (no page)');
assert.equal(snapshot.source_updated, '12/08/2026 2:42 AM');
assert.deepEqual(Object.keys(snapshot), ['generated_at', 'state', 'source_url', 'source_updated', 'check_minutes', 'game_count', 'errors', 'games', 'events']);
for (const g of snapshot.games) {
  assert.ok(g.cost > 0 && g.odds > 1 && g.tiers.length >= 3, `game ${g.id} looks complete`);
  assert.ok(g.rtp > 0.3 && g.rtp < 1.2, `game ${g.id} return ${g.rtp} is plausible`);
  assert.ok(g.tiers.every((t) => t.rem <= t.total), `game ${g.id} remaining <= printed`);
  assert.equal(g.printed, RULES[String(g.id)].printed, `game ${g.id} uses the rules print quantity`);
  // Launch return from the full prize list matches the rules' payout (annuity game: nominal vs cash value).
  const gap = Math.abs(g.launch_rtp * 100 - g.extra.rules.prize_payout_pct);
  assert.ok(gap < (g.extra.annuity ? 2 : 0.05), `game ${g.id} launch return ${g.launch_rtp} vs payout ${g.extra.rules.prize_payout_pct}%`);
}
console.log(`ok: ${list.current.length} on sale, ${snapshot.game_count} scored, ${incomplete.length} waiting for rules, top pick ${snapshot.games.find((g) => g.rank === 1).name}`);
