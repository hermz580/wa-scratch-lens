// Hoosier Lottery (Indiana) source for Scratchtastic.
// Reads only public pages on hoosierlottery.com and returns "raw games" for
// model.js. No dependencies: runs in Node 18+ and in a Cloudflare Worker.
//
// Sources (all public, no sign-in):
//   LIST_URL      game cards: "Current" tab (on sale) and "Closing" tab, with
//                 name, price, top prize, play type, second-chance flag, page link
//   STATS_URL     one table: game id, top prize, top prizes unclaimed / total,
//                 price, on-sale date, overall odds
//   game page     prize table (Prize Amount | Unclaimed | Total Winning Tickets),
//                 overall odds, price, sale date, reorder date, "Updated as of" time,
//                 link to the official rules PDF
//
// The catch: the game page lists only the larger prizes (roughly $30 and up; a $1
// game may show a single tier). The page itself says "The above table may not be
// inclusive of all prizes in the game." The full prize structure and the print
// quantity are only in each game's official rules PDF. A Worker can't read PDF
// text with plain fetch, so the prize structures are transcribed into
// fixtures/rules/<id>.md and compiled into src/in-rules.js (bin/build-rules.mjs).
// Tiers the page omits get an ESTIMATED remaining count (see estimateRemaining).

import { RULES } from './in-rules.js';

export const BASE = 'https://hoosierlottery.com';
export const LIST_URL = BASE + '/games/scratch-off/';
export const STATS_URL = BASE + '/games/scratch-off/scratch-off-stats/';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
export function text(html) {
  return String(html ?? '').replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z0-9]+);/gi, (m, e) => {
      if (ENT[e.toLowerCase()] !== undefined) return ENT[e.toLowerCase()];
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
      return m;
    })
    .replace(/\s+/g, ' ').trim();
}
const int = (s) => { const t = String(s ?? '').replace(/[^\d]/g, ''); return t ? parseInt(t, 10) : 0; };
const money = (s) => { const m = String(s ?? '').replace(/,/g, '').match(/\$\s*(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : null; };
const num = (s) => { const v = parseFloat(String(s ?? '').replace(/,/g, '')); return Number.isFinite(v) ? v : null; };
const label = (v) => '$' + v.toLocaleString('en-US');

/** "11/1/2022" -> "2022-11-01" */
export function usDate(s) {
  const m = String(s ?? '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : null;
}
/** Midnight Eastern for a YYYY-MM-DD date, as an ISO time in UTC. */
export function easternMidnightIso(ymd) {
  if (!ymd) return null;
  const [y, mo, d] = ymd.split('-').map(Number);
  const sunday = (month, n) => { const first = new Date(Date.UTC(y, month - 1, 1)).getUTCDay(); return 1 + ((7 - first) % 7) + 7 * (n - 1); };
  const dstStart = Date.UTC(y, 2, sunday(3, 2)), dstEnd = Date.UTC(y, 10, sunday(11, 1));
  const t = Date.UTC(y, mo - 1, d);
  const off = t >= dstStart && t < dstEnd ? 4 : 5;
  return `${ymd}T0${off}:00:00+00:00`;
}

const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i')); return m ? text(m[1]) : null; };

function cards(html) {
  const out = [];
  for (const m of html.matchAll(/<a\s[^>]*\bid="game-(\d+)"[^>]*>/gi)) {
    const tag = m[0];
    out.push({
      id: +m[1],
      name: attr(tag, 'data-name'),
      cost: num(attr(tag, 'data-price')),
      top_prize: num(attr(tag, 'data-prize')),
      play_type: attr(tag, 'data-play-type'),
      second_chance: attr(tag, 'data-second-chance') === 'true',
      game_url: attr(tag, 'href'),
    });
  }
  return out;
}

/**
 * Parses the scratch-off list page. Only the "Current" tab (tab-pane-0) counts as
 * on sale; the "Closing" tab (tab-pane-1) is returned separately. The page also
 * repeats cards in a "We think you'll enjoy" block, which is ignored.
 */
export function parseList(html) {
  const a = html.indexOf('id="tab-pane-0"');
  if (a < 0) throw new Error('Indiana list: "Current" tab not found');
  const b = html.indexOf('id="tab-pane-1"', a);
  const endAll = (() => { const i = html.indexOf('We think you', a); return i > 0 ? i : html.length; })();
  const current = cards(html.slice(a, b > 0 ? b : endAll));
  const closing = b > 0 ? cards(html.slice(b, endAll)) : [];
  const dedupe = (xs) => [...new Map(xs.map((g) => [g.id, g])).values()];
  return { current: dedupe(current), closing: dedupe(closing) };
}

/** Parses the Scratch-off Stats table: one row per game. */
export function parseStats(html) {
  const rows = [];
  for (const tr of html.split(/<tr[\s>]/i).slice(1)) {
    if (!/data-name="InstantGameId"/.test(tr)) continue;
    const c = (n) => { const m = tr.match(new RegExp(`<td[^>]*data-name="${n}"[^>]*>([\\s\\S]*?)<\\/td>`, 'i')); return m ? text(m[1]) : null; };
    rows.push({
      id: int(c('InstantGameId')),
      name: c('Name'),
      top_prize: money(c('TopPrize')),
      top_unclaimed: int(c('Unclaimed')),
      top_total: int(c('PrizeTotal')),
      cost: money(c('PricePoint')),
      start_date: usDate(c('ConsumerSalesStartDate')),
      odds: num(c('Odds')?.match(/1 in\s*([\d,.]+)/i)?.[1]),
    });
  }
  if (!rows.length) throw new Error('Indiana stats: no rows found');
  return rows;
}

/** "2:42 AM ET on 12/08/2026" -> "12/08/2026 2:42 AM" (Eastern), the SC/NM style. */
function updatedText(plain) {
  const m = plain.match(/Updated as of\s*(\d{1,2}:\d{2})\s*(AM|PM)\s*ET\s*on\s*(\d{1,2}\/\d{1,2}\/\d{4})/i);
  return m ? `${m[3]} ${m[1]} ${m[2].toUpperCase()}` : null;
}

/** Parses one game page. */
export function parseGamePage(html, url = null) {
  const plain = text(html);
  const table = html.match(/<table[^>]*prize-table[^>]*>([\s\S]*?)<\/table>/i)?.[1] ?? '';
  const tiers = [];
  for (const tr of (table.split(/<tbody/i)[1] ?? '').split(/<tr[\s>]/i).slice(1)) {
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => text(m[1]));
    if (tds.length < 3) continue;
    const value = /^\$/.test(tds[0]) ? money(tds[0]) : null; // non-cash prize -> null
    tiers.push({ label: value !== null ? label(value) : tds[0], value, total: int(tds[2]), rem: int(tds[1]) });
  }
  tiers.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const rulesHref = html.match(/<a[^>]*href="([^"]+)"[^>]*>\s*Download Official Rules\s*<\/a>/i)?.[1] ?? null;
  return {
    id: int(plain.match(/Game #\s*(\d+)/)?.[1]) || null,
    name: text(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '') || null,
    top_prize: money(plain.match(/Top Prize:\s*(\$[\d,]+)/i)?.[1]),
    cost: money(plain.match(/Ticket Price:\s*(\$[\d,.]+)/i)?.[1]),
    odds: num(plain.match(/Estimated Overall Odds:?\s*1 in\s*([\d,.]+)/i)?.[1]),
    sale_date: usDate(plain.match(/Sale Date:\s*([\d/]+)/i)?.[1]),
    reorder_date: (() => { const r = plain.match(/Reorder Date:\s*(None|[\d/]+)/i)?.[1]; return !r || /none/i.test(r) ? null : usDate(r); })(),
    last_updated: updatedText(plain),
    table_partial_note: /may not be inclusive of all prizes/i.test(plain),
    rules_url: rulesHref ? text(rulesHref) : null,
    image_url: text(html.match(/<img[^>]*src="([^"]*getmedia[^"]*_384x356[^"]*)"/i)?.[1] ?? '') || null,
    game_url: url,
    tiers,
  };
}

/**
 * Parses the prize structure of an official rules PDF, as text (a hand
 * transcription or a PDF-to-text dump with markdown table rows). When the rules
 * carry a reorder amendment, the LAST prize structure in the text wins.
 */
export function parseRulesText(src) {
  const s = String(src).replace(/\*/g, '');
  const at = s.lastIndexOf('PRIZE STRUCTURE');
  if (at < 0) throw new Error('rules: no PRIZE STRUCTURE');
  const body = s.slice(at);
  const tiers = [];
  let totalWinners = null, totalOdds = null;
  for (const line of body.split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 5) continue;
    const [, prize, odds, count] = cells;
    if (/^total$/i.test(prize)) { totalOdds = num(odds); totalWinners = int(count); continue; }
    const value = money(prize);
    if (value === null || !/\d/.test(count)) continue;
    tiers.push({ value, odds: num(odds), total: int(count) });
  }
  if (!tiers.length) throw new Error('rules: no prize rows');
  tiers.sort((a, b) => b.value - a.value);
  const printed = int(body.match(/print quantity:\s*([\d,]+)/i)?.[1] ?? body.match(/Based upon\s*([\d,]+)/i)?.[1]) || null;
  const sum = tiers.reduce((a, t) => a + t.total, 0);
  return {
    game: int(s.match(/Game Number\s*(\d+)/i)?.[1]) || null,
    name: s.match(/Game Number\s*\d+\s+(.+)/i)?.[1]?.replace(/\s*\(.*$/, '').trim() ?? null,
    printed,
    payout_pct: num(body.match(/Prize payout:\s*([\d.]+)%/i)?.[1]),
    odds: num(body.match(/Overall odds:\s*1 in\s*([\d,.]+)/i)?.[1]) ?? totalOdds,
    total_value: money(body.match(/Total value of all prizes:\s*(\$[\d,]+)/i)?.[1]),
    total_winners: totalWinners,
    winners_sum_ok: totalWinners == null || totalWinners === sum,
    amended: /AMENDMENT/i.test(s),
    annuity: (() => {
      const m = s.match(/prize of [^(]*\((\$[\d,]+)\) will be paid as an annuity over [a-z-]+ \((\d+)\) years, or as a lump sum payment of [^(]*\((\$[\d,]+)\)/i);
      if (!m) return null;
      const prize = money(m[1]);
      return { prize, years: +m[2], lump_sum: money(m[3]), count: tiers.find((t) => t.value === prize)?.total ?? 0 };
    })(),
    source_url: s.match(/Source:\s*(\S+)/)?.[1] ?? null,
    tiers,
  };
}

/**
 * Remaining counts for tiers the web page leaves out. The page's tiers give an
 * exact claimed share; we apply the same share to the omitted (smaller) tiers.
 * The top tier is left out of the basis when the page shows 3+ tiers, because a
 * handful of top prizes swings the ratio.
 */
export function estimateRemaining(pageTiers) {
  const basis = pageTiers.length >= 3 ? pageTiers.slice(1) : pageTiers;
  const tot = basis.reduce((a, t) => a + t.total, 0);
  const rem = basis.reduce((a, t) => a + t.rem, 0);
  return { ratio: tot > 0 ? rem / tot : null, basis: basis.map((t) => t.label) };
}

/**
 * Merges a game page with its rules into a full tier list. Returns
 * { tiers, estimated, basis, ratio } or { error }.
 */
export function mergeTiers(page, rules) {
  if (!rules) return { error: 'no saved rules (full prize list is only in the rules PDF; see bin/build-rules.mjs)' };
  if (rules.game !== page.id) return { error: `rules file is for game ${rules.game}, not ${page.id}` };
  if (!page.tiers.length) return { error: 'page shows no prize tiers' };
  const byValue = new Map(rules.tiers.map((t) => [t.value, t]));
  for (const t of page.tiers) {
    const r = byValue.get(t.value);
    if (!r) return { error: `page tier ${t.label} is not in the rules (rules out of date?)` };
    if (r.total !== t.total) return { error: `page tier ${t.label} total ${t.total} != rules ${r.total} (reorder not in saved rules?)` };
  }
  const { ratio, basis } = estimateRemaining(page.tiers);
  if (ratio == null) return { error: 'cannot estimate omitted tiers' };
  const onPage = new Map(page.tiers.map((t) => [t.value, t]));
  const estimated = [];
  const tiers = rules.tiers.map((r) => {
    const p = onPage.get(r.value);
    if (p) return { label: p.label, value: p.value, total: p.total, rem: p.rem };
    estimated.push(label(r.value));
    return { label: label(r.value), value: r.value, total: r.total, rem: Math.min(r.total, Math.round(r.total * ratio)) };
  });
  return { tiers, estimated, basis, ratio };
}

async function getText(fetchImpl, url) {
  const r = await fetchImpl(url, { headers: { 'User-Agent': 'Scratchtastic-data-loader (public scratch ticket data)', Accept: 'text/html,*/*' } });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r.text();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function toTime(s) {
  const m = String(s).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return 0;
  let h = +m[4] % 12; if (/pm/i.test(m[6] ?? '')) h += 12;
  return Date.UTC(+m[3], +m[1] - 1, +m[2], h, +m[5]);
}

/**
 * Fetches and assembles Indiana raw games.
 * opts.fetch           fetch implementation (global fetch by default; tests pass a fixture reader)
 * opts.delayMs         pause between game-page requests (default 1500 ms)
 * opts.rules           prize-structure map (default: the compiled src/in-rules.js)
 * opts.hotlinkImages   put Hoosier Lottery ticket art URLs in `img` (default false)
 *
 * On sale = in the stats table AND on the list page's "Current" tab. Games whose
 * rules aren't in the map are left out of `raw` and listed in `incomplete` + errors.
 */
export async function loadIndianaRaw(opts = {}) {
  const f = opts.fetch ?? fetch;
  const now = opts.now ?? new Date();
  const rulesMap = opts.rules ?? RULES;
  const errors = [];
  const list = parseList(await getText(f, LIST_URL));
  const stats = parseStats(await getText(f, STATS_URL));
  const cardById = new Map(list.current.map((c) => [c.id, c]));
  const closingIds = new Set(list.closing.map((c) => c.id));
  const raw = [], incomplete = [], updated = [];
  for (const s of stats) {
    const card = cardById.get(s.id);
    if (!card) {
      errors.push(`game ${s.id} ${s.name}: in the stats table but not on the list page's Current tab${closingIds.has(s.id) ? ' (it is under Closing)' : ''}; skipped`);
      continue;
    }
    let page;
    try {
      page = parseGamePage(await getText(f, card.game_url), card.game_url);
      if (opts.delayMs !== 0) await sleep(opts.delayMs ?? 1500);
    } catch (e) { errors.push(`game ${s.id}: ${e.message}`); continue; }
    if (page.id !== s.id) { errors.push(`game ${s.id}: page says game ${page.id}; skipped`); continue; }
    if (page.last_updated) updated.push(page.last_updated);
    const rules = rulesMap[String(s.id)] ?? null;
    const m = mergeTiers(page, rules);
    if (m.error) {
      errors.push(`game ${s.id} ${page.name ?? s.name}: ${m.error}; left out`);
      incomplete.push({ id: s.id, name: page.name ?? s.name, cost: page.cost ?? s.cost, reason: m.error, rules_url: page.rules_url, page_tiers: page.tiers });
      continue;
    }
    const cost = page.cost ?? s.cost ?? card.cost;
    if (s.cost && cost !== s.cost) errors.push(`game ${s.id}: page price ${cost} vs stats price ${s.cost}`);
    const top = m.tiers[0];
    const startDate = s.start_date ?? page.sale_date;
    raw.push({
      id: s.id,
      name: page.name ?? s.name,
      cost,
      odds: page.odds ?? s.odds ?? rules.odds,
      tickets_printed: rules.printed,
      img: opts.hotlinkImages ? page.image_url : null,
      source_updated: page.last_updated,
      tiers: m.tiers,
      extra: {
        state: 'IN',
        start_date: startDate,
        start_date_iso: easternMidnightIso(startDate),
        reorder_date: page.reorder_date,
        upcoming: !!startDate && new Date(easternMidnightIso(startDate)) > now,
        top_prize_odds: rules.tiers[0]?.odds ?? null,
        counts_are: 'unclaimed vs total winning tickets; exact (as reported) for tiers on the game page, estimated for tiers the page omits',
        page_tiers: page.tiers.map((t) => t.label),
        estimated_tiers: m.estimated,
        rem_estimate: { claimed_share_basis: m.basis, remaining_ratio: Number(m.ratio.toFixed(6)) },
        rules: { print_quantity: rules.printed, prize_payout_pct: rules.payout_pct, overall_odds: rules.odds, amended: rules.amended, pdf_url: rules.source_url },
        ...(rules.annuity ? { annuity: { ...rules.annuity, note: `${label(rules.annuity.prize)} top prize is paid as a ${rules.annuity.years}-year annuity or a ${label(rules.annuity.lump_sum)} lump sum; tiers use the nominal ${label(rules.annuity.prize)}` } } : {}),
        stats_top: { prize: s.top_prize, unclaimed: s.top_unclaimed, total: s.top_total, matches_page: top.value === s.top_prize && top.rem === s.top_unclaimed && top.total === s.top_total },
        play_type: card.play_type,
        second_chance: card.second_chance,
        game_url: card.game_url,
        image_url: page.image_url,
      },
    });
  }
  const asOf = updated.sort((a, b) => toTime(b) - toTime(a))[0] ?? null;
  return { raw, incomplete, errors, asOf, sourceUrl: STATS_URL, listCount: list.current.length, statsCount: stats.length };
}
