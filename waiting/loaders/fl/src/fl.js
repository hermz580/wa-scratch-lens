// Florida Lottery source for Scratchtastic.
// Reads only public pages on floridalottery.com and returns "raw games" for
// model.js. No dependencies: runs in Node 18+ and in a Cloudflare Worker.
//
// Sources (all public, no sign-in):
//   LIST_URL      "Top Remaining Prizes": every on-sale game with its ticket
//                 price, top prize and "X of Y" top prizes left (one row per
//                 top-prize level, so some games appear twice)
//   gameUrl(id)   one game: every prize tier with odds and "X of Y" prizes
//                 remaining, overall odds, launch / purchase-by / redeem-by
//
// IMPORTANT: both pages are drawn in the browser (Vue). A plain fetch of the
// address returns the page shell without the tables. The `fetch` you pass in
// must return the RENDERED HTML (a headless browser or a rendering service).
// The saved fixtures are rendered pages. See README "Live mode".

export const BASE = 'https://floridalottery.com';
export const LIST_URL = BASE + '/games/scratch-offs/top-remaining-prizes';
export const gameUrl = (id) => `${BASE}/games/scratch-offs/view?id=${id}`;
export const winnersPdfUrl = (id) => `https://files.floridalottery.com/exptkt/${id}_WinningTicketInformation.pdf`;

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
export function text(html) {
  return String(html ?? '').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z0-9]+);/gi, (m, e) => {
      if (ENT[e.toLowerCase()] !== undefined) return ENT[e.toLowerCase()];
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
      return m;
    })
    .replace(/\s+/g, ' ').trim();
}
const int = (s) => { const t = String(s ?? '').replace(/[^\d]/g, ''); return t ? parseInt(t, 10) : 0; };
const money = (s) => { const m = String(s ?? '').replace(/,/g, '').match(/\$\s*(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : null; };

/** "9/21/2026" -> "2026-09-21"; "TBD" -> null */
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

/** "$1,000 WK/LIFE", "$10,000/WK/LIFE" -> { per: 1000, every: 'week', for: 'life' } */
export function annuity(label) {
  const m = String(label).replace(/,/g, '').match(/\$\s*(\d+(?:\.\d+)?)\s*\/?\s*(WK|WEEK|MO|MONTH|YR|YEAR|DAY)\s*\/?\s*(LIFE|\d+\s*YEARS?)/i);
  if (!m) return null;
  const every = { wk: 'week', week: 'week', mo: 'month', month: 'month', yr: 'year', year: 'year', day: 'day' }[m[2].toLowerCase()];
  return { per: parseFloat(m[1]), every, for: /life/i.test(m[3]) ? 'life' : m[3].toLowerCase() };
}

/** Parses "Top Remaining Prizes": one entry per game (first row = highest top prize). */
export function parseTopRemaining(html) {
  const start = html.indexOf('cmp-topprizes');
  if (start < 0) throw new Error('Florida list: Top Remaining Prizes table not found (page not rendered?)');
  const body = html.slice(start, html.indexOf('</table>', start));
  const seen = new Map();
  for (const tr of body.split(/<tr[\s>]/i).slice(1)) {
    const link = tr.match(/view\?id=(\d+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    const id = +link[1];
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => text(m[1]));
    const rem = tds[1]?.match(/([\d,]+)\s*of\s*([\d,]+)/);
    const row = { prize: tds[0], value: money(tds[0]), rem: rem ? int(rem[1]) : null, total: rem ? int(rem[2]) : null };
    if (seen.has(id)) { seen.get(id).top_rows.push(row); continue; }
    seen.set(id, {
      id,
      name: text(link[2]).replace(/\s*\(#\s*\d+\s*\)\s*$/, '').trim(),
      cost: money(tds[2]),
      reordered: /\*/.test(tds[1] ?? ''), // "* Denotes games that have been reordered or delivered in more than one shipment"
      top_rows: [row],
      game_url: gameUrl(id),
    });
  }
  return { games: [...seen.values()] };
}

const infoItem = (html, title) => {
  const m = html.match(new RegExp(`cmp-infolist__item-title">\\s*${title}\\s*<\\/div>\\s*<div[^>]*cmp-infolist__item-description[^>]*>([\\s\\S]*?)<\\/div>`, 'i'));
  return m ? text(m[1]) : null;
};

/** Parses one rendered game page. */
export function parseGamePage(html, url = null) {
  const h1 = html.match(/<h1[^>]*cmp-header__title[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '';
  const id = int(text(h1.match(/<small[^>]*>([\s\S]*?)<\/small>/i)?.[1] ?? '')) || int(url?.match(/id=(\d+)/)?.[1]) || null;
  const name = text(h1.replace(/<small[\s\S]*?<\/small>/i, '')) || null;
  const table = html.match(/<table[^>]*>\s*<caption[^>]*>\s*Odds &amp; Prizes[\s\S]*?<\/table>/i)?.[0] ?? '';
  const tiers = [];
  for (const tr of table.split(/<tr[\s>]/i).slice(1)) {
    const th = tr.match(/<th[^>]*scope="row"[^>]*>([\s\S]*?)<\/th>/i);
    if (!th) continue;
    const prize = text(th[1]);
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => text(m[1]));
    const rt = tds[1]?.match(/([\d,]+)\s*of\s*([\d,]+)/);
    const ann = annuity(prize);
    const plainCash = /^\$\s*[\d,]+(\.\d+)?$/.test(prize);
    const value = plainCash ? money(prize) : null; // annuities and anything non-cash -> null
    tiers.push({
      label: plainCash ? '$' + value.toLocaleString('en-US') : prize,
      value,
      total: rt ? int(rt[2]) : 0,
      rem: rt ? int(rt[1]) : 0,
      odds: parseFloat((tds[0] ?? '').match(/1\s*-?\s*in\s*-?\s*([\d,.]+)/i)?.[1]?.replace(/,/g, '')) || null,
      annuity: ann,
    });
  }
  // Top prize first. The site already lists prizes from highest to lowest, and an annuity
  // ("$1,000 WK/LIFE", value null) sits in its true place at the top, so keep the site's order.
  // Only if the cash tiers are out of order (site change) do we sort them, annuities first.
  const cash = tiers.filter((t) => t.value !== null).map((t) => t.value);
  const ordered = cash.every((v, i) => i === 0 || v <= cash[i - 1]) ? tiers
    : [...tiers.filter((t) => t.value === null), ...tiers.filter((t) => t.value !== null).sort((a, b) => b.value - a.value)];
  const odds = infoItem(html, 'Overall Odds');
  const img = html.match(/cmp-header__media[\s\S]*?<img[^>]*src="([^"]+)"/i)?.[1] ?? null;
  return {
    id,
    name,
    top_prize: infoItem(html, 'Top Prize'),
    top_prizes_left: infoItem(html, 'Top Prizes Remaining') != null ? int(infoItem(html, 'Top Prizes Remaining')) : null,
    odds: parseFloat(odds?.match(/1\s*[:in-]+\s*([\d,.]+)/i)?.[1]?.replace(/,/g, '')) || null,
    launch_date: usDate(infoItem(html, 'Launch Date')),
    purchase_by: usDate(infoItem(html, 'Purchase By')),
    redeem_by: usDate(infoItem(html, 'Redeem By')),
    image_url: img,
    tiers: ordered,
  };
}

async function getText(fetchImpl, url) {
  const r = await fetchImpl(url, { headers: { 'User-Agent': 'Scratchtastic-data-loader (public scratch ticket data)', Accept: 'text/html,*/*' } });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r.text();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetches and assembles Florida raw games.
 * opts.fetch           fetch implementation that returns RENDERED HTML (tests pass a fixture reader)
 * opts.delayMs         pause between game-page requests (default 1500 ms, be polite)
 * opts.hotlinkImages   put Florida ticket art URLs in `img` (default false)
 * opts.now             Date used for "upcoming" and as the read time
 */
export async function loadFloridaRaw(opts = {}) {
  const f = opts.fetch ?? fetch;
  const now = opts.now ?? new Date();
  const errors = [];
  const list = parseTopRemaining(await getText(f, LIST_URL));
  const raw = [];
  for (const g of list.games) {
    let d;
    try {
      d = parseGamePage(await getText(f, g.game_url), g.game_url);
      if (opts.delayMs !== 0) await sleep(opts.delayMs ?? 1500);
    } catch (e) { errors.push(`game ${g.id}: ${e.message}`); continue; }
    if (!d.tiers.length) { errors.push(`game ${g.id}: no prize tiers (page not rendered?)`); continue; }
    if (!d.odds) errors.push(`game ${g.id}: overall odds not found`);
    if (!g.cost) errors.push(`game ${g.id}: ticket price not found`);
    const annuities = d.tiers.filter((t) => t.annuity).map((t) => ({
      label: t.label, per: t.annuity.per, every: t.annuity.every, for: t.annuity.for,
      // Not a published value. Given only so the app can choose to show one; the model counts the tier as non-cash.
      nominal_20_years: t.annuity.every === 'week' ? t.annuity.per * 52 * 20 : t.annuity.every === 'year' ? t.annuity.per * 20 : null,
    }));
    raw.push({
      id: g.id,
      name: d.name ?? g.name,
      cost: g.cost,
      odds: d.odds,
      tickets_printed: null,
      img: opts.hotlinkImages ? d.image_url : null,
      source_updated: null, // Florida shows no "last updated" time on these pages
      tiers: d.tiers.map(({ label, value, total, rem }) => ({ label, value, total, rem })),
      extra: {
        state: 'FL',
        start_date: d.launch_date,
        start_date_iso: easternMidnightIso(d.launch_date),
        last_sell: d.purchase_by, // null = "TBD" on the site
        last_claim: d.redeem_by,
        available: true, // the Top Remaining Prizes list only carries games on sale
        ending: !!d.purchase_by,
        upcoming: !!d.launch_date && new Date(easternMidnightIso(d.launch_date)) > now,
        reordered: g.reordered,
        top_prize_odds: d.tiers[0]?.odds ?? null,
        tier_odds: d.tiers.map((t) => t.odds),
        annuities,
        counts_are: 'prizes remaining (unclaimed) of prizes in the game, as shown "X of Y"; no update time is published',
        read_at: now.toISOString(),
        game_url: g.game_url,
        image_url: d.image_url,
        winners_pdf: winnersPdfUrl(g.id),
      },
    });
  }
  return { raw, errors, asOf: null, sourceUrl: LIST_URL, listCount: list.games.length };
}
