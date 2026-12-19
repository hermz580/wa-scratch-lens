// New Jersey Lottery source for Scratchtastic.
// Reads only public data on njlottery.com and returns "raw games" for
// model.js. No dependencies: runs in Node 18+ and in a Cloudflare Worker.
//
// Sources (all public, no sign-in, no key):
//   LIST_URL        JSON list of scratch-off games; the site's own Active /
//                   Ended / Expired tabs are built from it in the browser.
//   gameApiUrl(id)  JSON for one game: prize tiers (winningTickets,
//                   paidTickets, claimedTickets), totalTicketsPrinted, launch
//                   and disable dates, ticket price in cents.
//   pageUrl(id)     the game's web page. Its prize table is filled in by the
//                   browser from the JSON above, so a plain fetch of the page
//                   has no numbers; parseGamePage reads a rendered copy (the
//                   saved fixtures).
//   ACTIVE_URL      the Active tab, also filled in by the browser.
//
// The two JSON readers follow the field names in njlottery.com's own page
// templates; they have not been run against a live response (from here the
// API answered 406/500 because it picks XML unless the request asks for JSON).

export const BASE = 'https://www.njlottery.com';
export const LIST_URL = BASE + '/api/v1/instant-games/games/?size=1000';
export const gameApiUrl = (id) => `${BASE}/api/v1/instant-games/games/${pad(id)}`;
export const ACTIVE_URL = BASE + '/en-us/scratch-offs/active.html';
export const pageUrl = (id) => `${BASE}/en-us/scratch-offs/${pad(id)}.html`;
export const imageUrl = (id) => `${BASE}/content/dam/portal/images/instant-games/${pad(id)}/thumb-rc.png`;
export const pad = (id) => String(id).padStart(5, '0');

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", rsquo: '’', ldquo: '“', rdquo: '”', reg: '®' };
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
const num = (s) => { const t = String(s ?? '').replace(/,/g, '').match(/\d+(?:\.\d+)?/); return t ? parseFloat(t[0]) : null; };
const money = (s) => { const m = String(s ?? '').replace(/,/g, '').match(/\$\s*(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : null; };

/** "3/30/2024" -> "2024-03-30" */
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
/** Read time shown the way Washington's source_updated reads, in New Jersey time. */
export function readTimeLabel(now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', hour12: true })
    .formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.month}/${p.day}/${p.year} ${p.hour}:${p.minute} ${p.dayPeriod}`;
}
/** Eastern calendar date of a time (epoch ms, ISO string, or Date). */
function easternYmd(t) {
  const d = t instanceof Date ? t : new Date(typeof t === 'string' && /^\d+$/.test(t) ? +t : t);
  if (isNaN(d)) return null;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

const PER_YEAR = { year: 1, month: 12, week: 52, day: 365 };
/** Years New Jersey counts a "for life" prize: its rules give a guaranteed minimum
 *  paid in 25 annual installments. Used only if the page's own minimum isn't found. */
export const LIFE_YEARS = 25;

/**
 * Prize label -> { value, annuity, free_ticket }.
 *   "$500"                  -> 500
 *   "$1,000,000*"           -> 1000000 (nominal; the * note says 25 yearly payments, with a lower cash option)
 *   "$10,000 A MONTH/LIF"   -> the game's stated guaranteed minimum ($3,000,000), else 10,000 x 12 x 25
 *   "FREE $5 TICKET"        -> null (non-cash), free_ticket: 5
 * notes: the game's own text (footnotes), used to read annuity terms.
 */
export function prizeValue(label, notes = '') {
  const s = text(label);
  if (/free/i.test(s) && /ticket/i.test(s)) return { value: null, annuity: null, free_ticket: money(s) };
  let m = s.match(/^\$\s*([\d,]+(?:\.\d+)?)\s*(?:A|\/)\s*(YEAR|YR|MONTH|MO|WEEK|WK|DAY)\s*(?:\/|FOR)?\s*(LIFE?|LF)\b/i);
  if (m) {
    const per = num(m[1]);
    const every = { yr: 'year', year: 'year', mo: 'month', month: 'month', wk: 'week', week: 'week', day: 'day' }[m[2].toLowerCase()];
    const min = money(String(notes).match(/guaranteed minimum prize:?\s*(\$[\d,]+)/i)?.[1]);
    const years = int(String(notes).match(/payable in (\d+) annual installments/i)?.[1]) || LIFE_YEARS;
    return {
      value: min ?? per * PER_YEAR[every] * years,
      annuity: { per, every, for: 'life', years_counted: years, basis: min ? 'stated guaranteed minimum' : `${years} years of payments (assumed)` },
      free_ticket: null,
    };
  }
  m = s.match(/^\$\s*([\d,]+(?:\.\d+)?)\s*(\*?)$/);
  if (!m) return { value: null, annuity: null, free_ticket: null };
  const value = num(m[1]);
  if (!m[2]) return { value, annuity: null, free_ticket: null };
  // "*The $1,000,000 prize will be paid in 25 annual gross installments of $40,000 each ...
  //  a Cash Option ... gross cash value of $602,300"
  const note = String(notes).match(new RegExp(`\\*\\s*The \\$${m[1].replace(/,/g, ',?')} prize will be paid in (\\d+) annual[^.]*?installments of (\\$[\\d,]+)[\\s\\S]*?cash value of (\\$[\\d,]+)`, 'i'));
  return {
    value,
    annuity: note
      ? { per: money(note[2]), every: 'year', for: `${note[1]} years`, years_counted: +note[1], cash_option: money(note[3]), basis: 'nominal total of the stated payments' }
      : { per: null, every: null, for: null, years_counted: null, cash_option: null, basis: 'marked * on the page; terms not found' },
    free_ticket: null,
  };
}

/** "1 ticket in 5" style line from the game text. */
function gameText(html) {
  const planned = html.match(/Approximately\s+([\d.,]+\s*(?:million)?)[^<]*?initially planned/i)?.[1] ?? null;
  const pct = num(html.match(/approximately\s+([\d.]+)%\s+of the gross receipts/i)?.[1]);
  const oneIn = num(html.match(/better than 1 ticket in ([\d.]+) wins/i)?.[1]);
  return { initially_planned: planned ? text(planned) : null, est_payout_pct: pct, stated_odds_1_in: oneIn };
}

/** Parses the rendered Active tab: one entry per game card. */
export function parseActiveList(html) {
  const cards = html.split(/<div class="catalog-item"/i).slice(1);
  const seen = new Map();
  for (const c of cards) {
    const id = c.match(/scratch-offs\/(\d{5})\.html/)?.[1];
    if (!id || seen.has(+id)) continue;
    seen.set(+id, {
      id: +id,
      name: text(c.match(/<h4[^>]*>([\s\S]*?)<\/h4>/i)?.[1] ?? '') || null,
      cost: num(c.match(/data-price="([\d.]+)"/)?.[1]),
      page_url: pageUrl(id),
    });
  }
  if (!seen.size) throw new Error('New Jersey list: no game cards (page not rendered?)');
  return { games: [...seen.values()] };
}

const td = (row, title) => text(row.match(new RegExp(`<td[^>]*title="${title}"[^>]*>([\\s\\S]*?)<\\/td>`, 'i'))?.[1] ?? '');

/** Parses one rendered game page (pageUrl), or the trimmed copy in fixtures/pages. */
export function parseGamePage(html, url = null) {
  const h2 = text(html.match(/<div class="instants-info">\s*<h2[^>]*>([\s\S]*?)<\/h2>/i)?.[1] ?? '');
  const id = int(html.match(/Game\s*#\s*(\d+)/i)?.[1] ?? url?.match(/(\d{5})\.html/)?.[1]) || null;
  const table = html.match(/<table class="table--prizes-remain">([\s\S]*?)<\/table>/i)?.[1] ?? '';
  const notes = text(html.slice(html.indexOf('</table>')));
  const tiers = [];
  for (const tr of table.split(/<tr[\s>]/i).slice(1)) {
    const label = td(tr, 'Prize Amount');
    if (!label) continue;
    const pv = prizeValue(label, notes);
    tiers.push({ label, value: pv.value, total: int(td(tr, 'Total Prizes')), rem: int(td(tr, 'PRIZES REMAINING')), annuity: pv.annuity, free_ticket: pv.free_ticket });
  }
  tiers.sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const start = usDate(html.match(/<time datetime="([^"]+)"/i)?.[1]);
  return {
    id,
    name: h2.replace(/\s*-\s*\$\s*[\d.,]+\s*$/, '').trim() || null,
    cost: money(html.match(/TICKET PRICE\s*<\/h5>\s*<div[^>]*>([\s\S]*?)<\/div>/i)?.[1]),
    start_date: start,
    disable_date: null,
    tickets_printed: int(html.match(/id="totalTicketsPrinted"[^>]*>([\s\S]*?)<\/td>/i)?.[1]) || null,
    updated_daily: /Prizes remaining are updated daily/i.test(html),
    ...gameText(html),
    tiers,
  };
}

/** Pulls the games array out of a list response (wrapper not confirmed; accepts the usual shapes). */
function gamesArray(d) {
  if (Array.isArray(d)) return d;
  for (const k of ['games', 'instantGames', 'content', 'data', 'items']) if (Array.isArray(d?.[k])) return d[k];
  const any = Object.values(d ?? {}).find(Array.isArray);
  if (any) return any;
  throw new Error('New Jersey list: no games array in response');
}
const toMs = (t) => (t == null ? null : typeof t === 'number' ? t : /^\d+$/.test(String(t)) ? +t : Date.parse(t));

/** The site's own tab rule (instantgames.js): Active while launchDate <= now < disableDate - 365 days. */
export function tabFor(g, now = new Date()) {
  const n = now.getTime(), launch = toMs(g.launchDate), disable = toMs(g.disableDate);
  if (launch == null || disable == null || isNaN(launch) || isNaN(disable)) return 'unknown';
  if (launch <= n && n < disable - 365 * 86400000) return 'active';
  if (disable - 365 * 86400000 <= n && n < disable) return 'ended';
  if (launch > n) return 'upcoming';
  return 'expired';
}

/** Parses the games list JSON into game entries with their tab. */
export function parseGameList(json, now = new Date()) {
  const d = typeof json === 'string' ? JSON.parse(json) : json;
  return { games: gamesArray(d).map((g) => ({ id: int(g.gameId), name: g.gameName ?? null, tab: tabFor(g, now), json: g, page_url: pageUrl(int(g.gameId)) })) };
}

/** Parses one game's JSON (gameApiUrl, or a list entry that already has prizeTiers). */
export function parseGameJson(json) {
  const g = typeof json === 'string' ? JSON.parse(json) : json;
  const one = Array.isArray(g) ? g[0] : g?.prizeTiers ? g : gamesArray(g)[0];
  if (!one || !Array.isArray(one.prizeTiers)) throw new Error('New Jersey game: no prizeTiers in response');
  const tiers = [...one.prizeTiers]
    .sort((a, b) => (b.prizeAmount ?? 0) - (a.prizeAmount ?? 0) || (b.tierNumber ?? 0) - (a.tierNumber ?? 0))
    .map((t) => {
      // Same display rule as the site: tierType 1 is cash shown as prizeAmount/100;
      // anything else shows prizeDescription (free tickets, annuities "$1,000,000*").
      const label = t.tierType == 1 ? `$${(t.prizeAmount / 100).toLocaleString('en-US')}` : text(t.prizeDescription);
      const pv = t.tierType == 1 ? { value: t.prizeAmount / 100, annuity: null, free_ticket: null } : prizeValue(label);
      // Same remaining rule as the site: claims for $600+ are counted when claimed, smaller ones when paid.
      const rem = t.prizeAmount >= 60000 ? t.winningTickets - t.claimedTickets : t.winningTickets - t.paidTickets;
      return { label, value: pv.value, total: t.winningTickets, rem, annuity: pv.annuity ? { ...pv.annuity, json_prize_amount_cents: t.prizeAmount } : null, free_ticket: pv.free_ticket };
    });
  tiers.sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const ymd = (t) => (toMs(t) == null ? null : easternYmd(toMs(t)));
  return {
    id: int(one.gameId),
    name: one.gameName ?? null,
    cost: typeof one.ticketPrice === 'number' ? one.ticketPrice / 100 : null,
    start_date: ymd(one.launchDate),
    disable_date: ymd(one.disableDate),
    tickets_printed: one.totalTicketsPrinted ?? null,
    updated_daily: null,
    initially_planned: null, est_payout_pct: null, stated_odds_1_in: null,
    tiers,
  };
}

async function getText(fetchImpl, url, accept = 'text/html,*/*') {
  const r = await fetchImpl(url, { headers: { 'User-Agent': 'Scratchtastic-data-loader (public scratch ticket data)', Accept: accept } });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r.text();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetches and assembles New Jersey raw games.
 * opts.fetch           fetch implementation (global fetch by default; tests pass a fixture reader)
 * opts.source          'api' (default: the JSON the site itself loads) or 'pages' (rendered pages)
 * opts.delayMs         pause between game requests (default 1000 ms, be polite)
 * opts.hotlinkImages   put NJ ticket thumbnail URLs in `img` (default false)
 */
export async function loadNewJerseyRaw(opts = {}) {
  const f = opts.fetch ?? fetch;
  const now = opts.now ?? new Date();
  const source = opts.source ?? 'api';
  const errors = [];
  const asOf = readTimeLabel(now);
  let wanted;
  if (source === 'pages') wanted = parseActiveList(await getText(f, ACTIVE_URL)).games;
  else wanted = parseGameList(await getText(f, LIST_URL, 'application/json'), now).games.filter((g) => g.tab === 'active');
  const raw = [];
  for (const g of wanted) {
    let d;
    try {
      if (source === 'pages') d = parseGamePage(await getText(f, g.page_url), g.page_url);
      else d = g.json?.prizeTiers ? parseGameJson(g.json) : parseGameJson(await getText(f, gameApiUrl(g.id), 'application/json'));
      if (opts.delayMs !== 0) await sleep(opts.delayMs ?? 1000);
    } catch (e) { errors.push(`game ${g.id}: ${e.message}`); continue; }
    if (!d.tiers.length) { errors.push(`game ${g.id}: no prize tiers`); continue; }
    if (!d.tickets_printed) errors.push(`game ${g.id}: tickets printed not found`);
    const winners = d.tiers.reduce((a, t) => a + t.total, 0);
    // New Jersey prints no overall-odds number; tickets printed / total prizes gives it.
    const odds = d.tickets_printed && winners ? Math.round((d.tickets_printed / winners) * 100) / 100 : null;
    const startDate = d.start_date;
    raw.push({
      id: g.id,
      name: d.name ?? g.name,
      cost: d.cost ?? g.cost,
      odds,
      tickets_printed: d.tickets_printed,
      img: opts.hotlinkImages ? imageUrl(g.id) : null,
      source_updated: asOf,
      tiers: d.tiers.map(({ label, value, total, rem }) => ({ label, value, total, rem })),
      extra: {
        state: 'NJ',
        game_number: pad(g.id),
        start_date: startDate,
        start_date_iso: easternMidnightIso(startDate),
        disable_date: d.disable_date,
        upcoming: !!startDate && new Date(easternMidnightIso(startDate)) > now,
        odds_basis: 'derived: tickets printed / total prizes (New Jersey publishes no overall-odds number)',
        stated_odds_1_in: d.stated_odds_1_in, // "better than 1 ticket in N wins a prize"
        initially_planned: d.initially_planned,
        est_payout_pct: d.est_payout_pct, // "allocates approximately N% of the gross receipts, net of free tickets, to prizes"
        top_prize_odds: d.tiers[0]?.total ? Math.round(d.tickets_printed / d.tiers[0].total) : null,
        annuities: d.tiers.filter((t) => t.annuity).map((t) => ({ label: t.label, value_used: t.value, ...t.annuity })),
        free_tickets: d.tiers.filter((t) => t.free_ticket != null || /free/i.test(t.label)).map((t) => ({ label: t.label, face_value: t.free_ticket })),
        counts_are: 'exact: total prizes and prizes remaining; remaining counts prizes not yet claimed, so some may be sold already',
        source_updated_is_read_time: true,
        update_note: 'Prizes remaining are updated daily',
        data_source: source,
        game_url: pageUrl(g.id),
        image_url: imageUrl(g.id),
      },
    });
  }
  return { raw, errors, asOf, sourceUrl: source === 'pages' ? ACTIVE_URL : LIST_URL, listCount: wanted.length };
}
