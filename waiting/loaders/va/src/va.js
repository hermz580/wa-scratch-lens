// Virginia Lottery source for Scratchtastic.
// Reads only public pages on valottery.com and returns "raw games" for
// model.js. No dependencies: runs in Node 18+ and in a Cloudflare Worker.
//
// Sources (all public, no sign-in):
//   API_URL       the JSON list the Scratcher Search page itself loads (POST, form
//                 fields page / filters). Live discovery. Not tested from here:
//                 the reading tool used to build this loader can only GET.
//   PRICE_LIST_URLS + PROMO_LIST_URL
//                 the Scratcher Search page filtered by price / category, as a
//                 browser renders it (one page each, every tile). Fixture mode
//                 uses these saved pages. A plain GET returns only the first 18
//                 tiles, because the page fills itself from API_URL.
//   gameUrl(id)   one game: every prize tier ("Winning Tickets At Start" and
//                 "Winning Tickets Unclaimed"), overall odds, top prize odds,
//                 price, start date, end date and last claim date when set, the
//                 "All Top Prizes Claimed ... stop selling" notice, and the
//                 annuity footnote with its cash value

export const BASE = 'https://www.valottery.com';
export const LIST_URL = BASE + '/scratcher-search';
export const API_URL = BASE + '/api/v1/scratchers';
export const PRICES = [1, 2, 5, 10, 20, 30, 50];
export const PRICE_LIST_URLS = PRICES.map((p) => `${LIST_URL}?price=${p}`);
export const PROMO_LIST_URL = `${LIST_URL}?category=promotional`;
export const gameUrl = (id) => `${BASE}/scratchers/${id}`;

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

/** "8/5/2025" -> "2025-08-05" */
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

/** Parses a rendered Scratcher Search page: one entry per tile. */
export function parseTileList(html) {
  const games = [];
  for (const tile of html.split(/<a class="scratcher-tile"/i).slice(1)) {
    const id = int(tile.match(/\/scratchers\/(\d+)"/)?.[1]) || null;
    if (!id) continue;
    games.push({
      id,
      name: text(tile.match(/class="title-display"[^>]*>([\s\S]*?)<small/i)?.[1]) || null,
      cost: money(tile.match(/class="price-display"[^>]*>([\s\S]*?)<\/span>/i)?.[1]),
      closing_soon: /category-display[^>]*>\s*Closing Soon/i.test(tile),
      top_prize: text(tile.match(/class="top-prize-display"[^>]*>([\s\S]*?)<\/dd>/i)?.[1]) || null,
      game_url: gameUrl(id),
    });
  }
  return { games, pages: int(html.match(/data-page="(\d+)"[^>]*>\d+<\/a><\/li>\s*<li><button id="pager-next"/i)?.[1]) + 1 };
}

/** Parses one JSON page from API_URL ({ data: [{ GameID, Title, TicketPrice, TopPrize, IsClosingSoon }], totalPages, currentPage }). */
export function parseApiPage(json) {
  const games = (json?.data ?? []).map((r) => ({
    id: int(r.GameID) || null,
    name: r.Title ?? null,
    cost: typeof r.TicketPrice === 'number' ? r.TicketPrice : money(r.TicketPrice),
    closing_soon: !!r.IsClosingSoon,
    top_prize: r.TopPrize ?? null,
    game_url: gameUrl(int(r.GameID)),
  })).filter((g) => g.id);
  return { games, totalPages: int(json?.totalPages), currentPage: int(json?.currentPage) };
}

const dd = (html, cls) => { const m = html.match(new RegExp(`<dd class="${cls}"[^>]*>([\\s\\S]*?)<\\/dd>`, 'i')); return m ? text(m[1]) : null; };

/** Parses one game page. */
export function parseGamePage(html, url = null) {
  // The page <title> is sometimes another game's; the h2 and the address are reliable.
  const h2 = html.match(/<h2 class="title-display"[^>]*>([\s\S]*?)<\/h2>/i)?.[1] ?? '';
  const id = int(url?.match(/\/scratchers\/(\d+)/)?.[1]) || int(h2.match(/#\s*(\d+)/)?.[1]) || null;
  const oddsHtml = html.match(/<p class="odds-display"[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? '';
  const oddsText = text(oddsHtml);
  const table = html.match(/<table[^>]*scratcher-prize-table[^>]*>([\s\S]*?)<\/table>/i)?.[1] ?? '';
  const tiers = [];
  for (const tr of (table.match(/<tbody>([\s\S]*?)<\/tbody>/i)?.[1] ?? '').split(/<tr[\s>]/i).slice(1)) {
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => text(m[1]));
    if (tds.length < 3) continue;
    const label = tds[0];
    const isCash = /^\$[\d,]+(\.\d+)?\*?$/.test(label);
    const value = isCash ? money(label) : null; // non-cash prize -> null, like Washington
    tiers.push({ label: isCash ? '$' + value.toLocaleString('en-US') : label, value, total: int(tds[1]), rem: int(tds[2]), annuity: /\*$/.test(label) });
  }
  tiers.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const plain = text(html);
  // "*All $1,000,000 prizes will be paid in annual installments for 30 years. Cash value = $476,000."
  // [^*] keeps the match after the last asterisk (the game blurb often says "win up to $1,000,000*!" first).
  const ann = plain.match(/\*\s*(?:All\s+)?([^*]{1,120}?)\s+prizes will be paid in annual installments for (\d+) years\.?\s*Cash value\s*=\s*\$([\d,]+)/i);
  const annuity = ann ? { prize: ann[1].trim(), years: +ann[2], cash_value: int(ann[3]) } : null;
  if (annuity) {
    // Nominal amount: "$1,000,000" or the "($6,000,000)" in "$200,000 a year for 30 years ($6,000,000)".
    annuity.nominal = money(annuity.prize.match(/\(\s*\$[\d,]+\s*\)/)?.[0] ?? annuity.prize);
    for (const t of tiers) if (t.value === annuity.nominal) t.annuity = true; // some pages leave the star off the table
  }
  return {
    id,
    name: text(h2.replace(/<small[\s\S]*$/i, '')) || null,
    cost: money(dd(html, 'ticket-price-display')),
    odds: num(oddsText.match(/Overall:\s*1 in ([\d,.]+)/i)?.[1]),
    top_prize_odds: num(oddsText.match(/Top Prize:\s*1 in ([\d,.]+)/i)?.[1]),
    top_prize: dd(html, 'top-prize-display'),
    start_date: usDate(dd(html, 'start-date-display')),
    end_date: usDate(dd(html, 'end-date-display')),
    last_claim: usDate(dd(html, 'last-claim-date-display')),
    all_top_claimed: /All Top Prizes Claimed/i.test(plain),
    stop_selling: /told to stop selling/i.test(plain),
    not_for_sale: /\bnot for sale\b/i.test(plain),
    annuity,
    image_url: html.match(/(https:\/\/[^"'\s]*\/scratcher-unscratched\/\d+_unscratched\.jpg)/i)?.[1] ?? null,
    tiers,
  };
}

const UA = 'Scratchtastic-data-loader (public scratch ticket data)';
async function getText(fetchImpl, url) {
  const r = await fetchImpl(url, { headers: { 'User-Agent': UA, Accept: 'text/html,*/*' } });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r.text();
}
async function postApi(fetchImpl, page) {
  // Same form fields the site's own script sends (jQuery $.post): page, totalPages, filters.
  const body = new URLSearchParams({ page: String(page), totalPages: '0', 'filters[categories][]': 'all' });
  const r = await fetchImpl(API_URL, {
    method: 'POST',
    headers: { 'User-Agent': UA, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' },
    body: body.toString(),
  });
  if (!r.ok) throw new Error(`POST ${API_URL} page ${page} -> HTTP ${r.status}`);
  return r.json();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Finds the games on the Scratcher Search list. */
async function discover(f, opts, errors) {
  const byId = new Map();
  const add = (gs) => { for (const g of gs) if (!byId.has(g.id)) byId.set(g.id, g); };
  if (opts.discovery === 'rendered-lists') {
    for (const url of [...PRICE_LIST_URLS, PROMO_LIST_URL]) {
      try { add(parseTileList(await getText(f, url)).games); } catch (e) { errors.push(`list ${url}: ${e.message}`); }
    }
    return [...byId.values()];
  }
  try {
    for (let page = 0, total = 1; page < total && page < 30; page++) {
      const p = parseApiPage(await postApi(f, page));
      add(p.games);
      total = p.totalPages || 1;
      if (opts.delayMs !== 0) await sleep(opts.delayMs ?? 1500);
    }
    if (byId.size) return [...byId.values()];
    errors.push('list API returned no games');
  } catch (e) { errors.push(`list API: ${e.message}`); }
  // Fallback: the plain page (first 18 tiles only).
  add(parseTileList(await getText(f, LIST_URL)).games);
  errors.push(`fell back to ${LIST_URL}: only the first page of tiles (${byId.size} games)`);
  return [...byId.values()];
}

/**
 * Fetches and assembles Virginia raw games.
 * opts.fetch          fetch implementation (global fetch by default; tests pass a fixture reader)
 * opts.discovery      'api' (default, POST the list API) or 'rendered-lists' (saved, browser-rendered list pages)
 * opts.delayMs        pause between requests (default 1500 ms, be polite)
 * opts.includeEnded   also keep games past their End Date, told to stop selling, or not for sale (default false)
 * opts.hotlinkImages  put Virginia ticket art URLs in `img` (default false)
 */
export async function loadVirginiaRaw(opts = {}) {
  const f = opts.fetch ?? fetch;
  const now = opts.now ?? new Date();
  const errors = [];
  const listed = await discover(f, opts, errors);
  const raw = [];
  for (const g of listed) {
    let d;
    try {
      d = parseGamePage(await getText(f, g.game_url), g.game_url);
      if (opts.delayMs !== 0) await sleep(opts.delayMs ?? 1500);
    } catch (e) { errors.push(`game ${g.id}: ${e.message}`); continue; }
    if (!d.tiers.length) { errors.push(`game ${g.id}: no prize tiers`); continue; }
    if (!d.odds) errors.push(`game ${g.id}: overall odds not found`);
    const cost = d.cost || g.cost;
    const ended = !!d.end_date && new Date(easternMidnightIso(d.end_date)) <= now;
    const available = !ended && !d.stop_selling && !d.not_for_sale && cost > 0;
    if (!available && !opts.includeEnded) continue;
    if (!(cost > 0)) { errors.push(`game ${g.id}: price is $0 (promotional), skipped`); continue; }
    raw.push({
      id: g.id,
      name: d.name ?? g.name,
      cost,
      odds: d.odds,
      tickets_printed: null,
      img: opts.hotlinkImages ? d.image_url : null,
      source_updated: null, // Virginia game pages carry no "last updated" time
      tiers: d.tiers.map(({ label, value, total, rem }) => ({ label, value, total, rem })),
      extra: {
        state: 'VA',
        start_date: d.start_date,
        start_date_iso: easternMidnightIso(d.start_date),
        end_date: d.end_date,
        last_claim: d.last_claim,
        available,
        closing_soon: g.closing_soon || !!d.end_date,
        all_top_prizes_claimed: d.all_top_claimed,
        told_to_stop_selling: d.stop_selling,
        upcoming: !!d.start_date && new Date(easternMidnightIso(d.start_date)) > now,
        top_prize_odds: d.top_prize_odds,
        // Starred prizes are paid over years; the tier value stays the nominal total.
        annuity_tiers: d.tiers.filter((t) => t.annuity).map((t) => t.label),
        annuity: d.annuity,
        values_are: d.annuity ? 'nominal (annuity tiers counted at their advertised total, not cash value)' : 'cash',
        counts_are: 'winning tickets unclaimed vs winning tickets at start',
        game_url: g.game_url,
        image_url: d.image_url,
      },
    });
  }
  return { raw, errors, asOf: null, sourceUrl: LIST_URL, listCount: listed.length };
}
