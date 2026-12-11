// Massachusetts State Lottery source for Scratchtastic.
// Reads only public data on masslottery.com and returns "raw games" for
// model.js. No dependencies: runs in Node 18+ and in a Cloudflare Worker.
//
// Sources (all public, no sign-in, no key):
//   LIST_URL        JSON list of every Mass Lottery game. Scratch games carry
//                   id, name, price, overall odds, start date and tags such as
//                   "Expiring Game".
//   prizesUrl(id)   JSON for one scratch game: every prize tier with prizes at
//                   start, paid and remaining, per-tier odds, and the print run
//                   ("Prize structure is based on the sale of approximately N
//                   tickets"). This is what the site's own game page loads.
//   gameUrl(ident)  the same game as a rendered web page. The parser for it is
//                   used for the saved fixtures (the JSON above is small enough
//                   that the reading tool would not save it to disk).

export const BASE = 'https://www.masslottery.com';
export const LIST_URL = BASE + '/api/v1/games';
export const prizesUrl = (id) => `${BASE}/api/v1/instant-game-prizes?gameID=${id}`;
export const gameUrl = (identifier) => `${BASE}/games/draw-and-instants/${identifier}`;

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
const num = (s) => { const t = String(s ?? '').replace(/,/g, '').match(/\d+(?:\.\d+)?/); return t ? parseFloat(t[0]) : null; };
/** "1 in 4.82" -> 4.82 */
const oneIn = (s) => num(String(s ?? '').match(/1\s*in\s*([\d,.]+)/i)?.[1]);

/** "10/27/2026" -> "2026-10-27" */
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
/** Read time shown the way Washington's source_updated reads, in Massachusetts time. */
export function readTimeLabel(now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', hour12: true })
    .formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.month}/${p.day}/${p.year} ${p.hour}:${p.minute} ${p.dayPeriod}`;
}

const PER_YEAR = { year: 1, month: 12, week: 52, day: 365 };
const EVERY = { yr: 'year', year: 'year', mo: 'month', month: 'month', wk: 'week', week: 'week', day: 'day' };
/** Years a "for life" prize is counted for. Mass Lottery's own prize data values
 *  "$1,000,000 A Year For Life" at $20,000,000 and its game list calls it
 *  "A Year For Life /Min 20 Yrs", so life prizes are counted as 20 years. */
export const LIFE_YEARS = 20;

/**
 * Prize label -> { value, annuity }.
 *   "$500"                          -> 500
 *   "$1,000,000 ($50K/YR/20YRS)"    -> 1000000 (the stated total; paid over 20 years)
 *   "$2,400,000 ($20K/MO/10YRS)"    -> 2400000
 *   "$1,000,000 A Year For Life"    -> 20000000 (20 years, as the Lottery's own JSON does)
 *   "$100/WK/LF"                    -> 104000 (100 x 52 x 20; same 20-year rule, our assumption)
 * Anything that is not money gets value null (non-cash), like Washington.
 */
export function prizeValue(label) {
  const s = text(label);
  let m = s.match(/^\$\s*([\d,]+(?:\.\d+)?)\s*(?:A|\/)\s*(YEAR|YR|MONTH|MO|WEEK|WK|DAY)\s*(?:\/|FOR)?\s*(LIFE|LF)\b/i);
  if (m) {
    const per = num(m[1]), every = EVERY[m[2].toLowerCase()];
    return { value: per * PER_YEAR[every] * LIFE_YEARS, annuity: { per, every, for: 'life', years_counted: LIFE_YEARS } };
  }
  m = s.match(/^\$\s*([\d,]+(?:\.\d+)?)\s*\(\s*\$?\s*([\d,.]+)\s*([KM])?\s*\/\s*(YR|YEAR|MO|MONTH|WK|WEEK)\s*\/\s*(\d+)\s*YRS?\s*\)/i);
  if (m) {
    const mult = { K: 1e3, M: 1e6 }[(m[3] ?? '').toUpperCase()] ?? 1;
    return { value: num(m[1]), annuity: { per: Math.round(num(m[2]) * mult), every: EVERY[m[4].toLowerCase()], for: `${m[5]} years`, years_counted: +m[5] } };
  }
  m = s.match(/^\$\s*([\d,]+(?:\.\d+)?)$/);
  return { value: m ? num(m[1]) : null, annuity: null };
}

/** Parses the games list JSON into the scratch games it holds. */
export function parseGameList(json) {
  const all = typeof json === 'string' ? JSON.parse(json) : json;
  if (!Array.isArray(all)) throw new Error('Massachusetts list: expected an array of games');
  const games = all.filter((g) => g.gameType === 'Scratch').map((g) => ({
    id: g.id,
    identifier: g.identifier,
    name: String(g.name ?? '').trim(),
    cost: typeof g.price === 'number' ? g.price : num(g.price),
    odds: oneIn(g.odds),
    start_date: g.startDate ?? null,
    top_prize: g.topPrize ?? null,
    top_prize_description: g.topPrizeDescription ?? null,
    tags: g.tags ?? [],
    tile_flag: g.tileFlag ?? null,
    expiring: (g.tags ?? []).includes('Expiring Game'),
    icon_url: g.icon?.url ? (g.icon.url.startsWith('//') ? 'https:' + g.icon.url : g.icon.url) : null,
    game_url: gameUrl(g.identifier),
  }));
  return { games, total: all.length };
}

/** Text of a Contentful rich-text node (used for prizeTierInfo). */
function richText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.value) return node.value;
  return (node.content ?? []).map(richText).join(' ');
}
// "Prize structure is based on the sale of approximately 8,064,000 tickets." (a few games omit "approximately")
const printRun = (s) => int(String(s ?? '').match(/sale of\s+(?:approximately\s+)?([\d,]+)\s+tickets/i)?.[1]) || null;

/** Top prize first: the tier the Lottery marks TOP, then by value. Non-cash last. */
function sortTiers(tiers) {
  return tiers.sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0) || (b.value ?? -1) - (a.value ?? -1));
}

/** Parses the per-game prizes JSON (prizesUrl). */
export function parsePrizes(json) {
  const d = typeof json === 'string' ? JSON.parse(json) : json;
  if (!d || !Array.isArray(d.prizeTiers)) throw new Error('Massachusetts prizes: no prizeTiers in response');
  const tiers = d.prizeTiers.map((t) => {
    const label = text(t.prizeDescription) || `$${Number(t.prizeAmount).toLocaleString('en-US')}`;
    const pv = prizeValue(label);
    // A plain money label always matches prizeAmount; keep prizeAmount if the label is odd.
    const value = pv.value ?? (/^\$/.test(label) && typeof t.prizeAmount === 'number' ? t.prizeAmount : null);
    return {
      label, value, total: t.totalPrizes, rem: t.prizesRemaining, claimed: t.paidPrizes,
      odds: oneIn(t.odds), top: t.type === 'TOP', annuity: pv.annuity, json_prize_amount: t.prizeAmount ?? null,
    };
  });
  return {
    id: d.massGameID,
    identifier: d.gameIdentifier ?? null,
    name: d.gameName ? String(d.gameName).trim() : null,
    cost: d.ticketCost ?? null,
    odds: oneIn(d.odds),
    start_date: d.startDate ?? null,
    est_payout_pct: null,
    tickets_printed: printRun(richText(d.prizeTierInfo?.text)),
    image_url: null,
    tiers: sortTiers(tiers),
  };
}

const banner = (html, label) => {
  const re = new RegExp(`banner__label">\\s*${label}\\s*<\\/span>\\s*<span[^>]*banner__value">([\\s\\S]*?)<\\/span>`, 'i');
  return text(html.match(re)?.[1] ?? '') || null;
};
const pText = (row, cls) => text(row.match(new RegExp(`class="${cls}"[^>]*>([\\s\\S]*?)<\\/p>`, 'i'))?.[1] ?? '');

/** Parses one rendered game page (gameUrl), or the trimmed copy in fixtures/pages. */
export function parseGamePage(html, url = null) {
  const identifier = html.match(/data-identifier="([^"]+)"/)?.[1] ?? url?.split('/').pop() ?? null;
  const cms = text(html.match(/<div class="cms-text">([\s\S]*?)<\/div>/i)?.[1] ?? '');
  const section = html.slice(Math.max(0, html.indexOf('game-prizes-remaining-game-name')));
  const tbody = section.match(/<tbody>([\s\S]*?)<\/tbody>/i)?.[1] ?? '';
  const tiers = [];
  for (const tr of tbody.split(/<tr[\s>]/i).slice(1)) {
    const label = pText(tr, 'game-prizes-remaining-prize-value');
    if (!label) continue;
    const pv = prizeValue(label);
    tiers.push({
      label, value: pv.value,
      total: int(pText(tr, 'game-prizes-remaining-start')),
      rem: int(pText(tr, 'game-prizes-remaining-remaining')),
      claimed: int(pText(tr, 'game-prizes-remaining-claimed')),
      odds: oneIn(pText(tr, 'game-prizes-remaining-prize-odds')),
      top: false, annuity: pv.annuity, json_prize_amount: null,
    });
  }
  // The page usually lists the top prize first, but games whose top prize is
  // gone may list it last, so sort by value (no TOP flag on the page).
  sortTiers(tiers);
  const plain = text(section);
  const payout = cms.match(/([\d.]+)\s*%\s*Est\.?\s*Payout/i);
  return {
    id: int(cms.match(/Game\s*#\s*(\d+)/i)?.[1]) || null,
    identifier,
    name: text(section.match(/game-prizes-remaining-game-name">([\s\S]*?)<\/span>/i)?.[1] ?? '') || null,
    cost: num(banner(html, 'Price')),
    odds: oneIn(plain.match(/Overall Odds:\s*1 in [\d,.]+/i)?.[0]) ?? oneIn(banner(html, 'Overall Odds')),
    start_date: usDate(cms.match(/Start Date:\s*([\d/]+)/i)?.[1]),
    est_payout_pct: payout ? parseFloat(payout[1]) : null,
    tickets_printed: printRun(plain),
    image_url: html.match(/<div class="cms-text">[\s\S]*?<img[^>]*src="([^"]+)"/i)?.[1] ?? null,
    tiers,
  };
}

async function getText(fetchImpl, url, accept = 'text/html,*/*') {
  const r = await fetchImpl(url, { headers: { 'User-Agent': 'Scratchtastic-data-loader (public scratch ticket data)', Accept: accept } });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r.text();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Picks the games to read: everything not tagged "Expiring Game", plus expiring
 *  games newest first (by start date, then id) up to maxExpiring. */
export function pickGames(games, { includeExpiring = true, maxExpiring = Infinity } = {}) {
  const live = games.filter((g) => !g.expiring);
  if (!includeExpiring) return live;
  const exp = games.filter((g) => g.expiring)
    .sort((a, b) => String(b.start_date ?? '').localeCompare(String(a.start_date ?? '')) || b.id - a.id)
    .slice(0, maxExpiring);
  const keep = new Set([...live, ...exp]);
  return games.filter((g) => keep.has(g));
}

/**
 * Fetches and assembles Massachusetts raw games.
 * opts.fetch            fetch implementation (global fetch by default; tests pass a fixture reader)
 * opts.source           'api' (default: the JSON the site itself loads) or 'pages' (rendered game pages)
 * opts.delayMs          pause between game requests (default 1000 ms, be polite)
 * opts.includeExpiring  read games tagged "Expiring Game" too (default true; they are still on sale)
 * opts.maxExpiring      at most this many expiring games, newest first (default all)
 * opts.hotlinkImages    put Mass Lottery game-tile URLs in `img` (default false)
 */
export async function loadMassachusettsRaw(opts = {}) {
  const f = opts.fetch ?? fetch;
  const now = opts.now ?? new Date();
  const source = opts.source ?? 'api';
  const errors = [];
  const list = parseGameList(await getText(f, LIST_URL, 'application/json'));
  const wanted = pickGames(list.games, opts);
  const asOf = readTimeLabel(now);
  const raw = [];
  for (const g of wanted) {
    let d;
    try {
      d = source === 'pages'
        ? parseGamePage(await getText(f, g.game_url), g.game_url)
        : parsePrizes(await getText(f, prizesUrl(g.id), 'application/json'));
      if (opts.delayMs !== 0) await sleep(opts.delayMs ?? 1000);
    } catch (e) { errors.push(`game ${g.id}: ${e.message}`); continue; }
    if (d.tiers.length < 1) { errors.push(`game ${g.id}: no prize tiers`); continue; }
    const odds = d.odds ?? g.odds;
    if (!odds) errors.push(`game ${g.id}: overall odds not found`);
    // Use the stated print run only if it agrees with overall odds x total prizes.
    // (Seen once: a game page carrying another game's print-run sentence.)
    let printed = d.tickets_printed;
    const winners = d.tiers.reduce((a, t) => a + t.total, 0);
    if (!printed) errors.push(`game ${g.id}: print run not found`);
    else if (odds && Math.abs(printed / (odds * winners) - 1) > 0.02) {
      errors.push(`game ${g.id}: stated print run ${printed} disagrees with overall odds x total prizes (${Math.round(odds * winners)}); print run not used`);
      printed = null;
    }
    const startDate = g.start_date ?? d.start_date;
    const annuities = d.tiers.filter((t) => t.annuity).map((t) => ({
      label: t.label, value_used: t.value, ...t.annuity,
      basis: t.annuity.for === 'life'
        ? `for life; counted as ${LIFE_YEARS} years of payments (nominal, not cash value)`
        : 'nominal total of the stated payments (not cash value)',
      ...(t.json_prize_amount != null ? { json_prize_amount: t.json_prize_amount } : {}),
    }));
    raw.push({
      id: g.id,
      name: g.name || d.name,
      cost: g.cost ?? d.cost,
      odds,
      tickets_printed: printed,
      img: opts.hotlinkImages ? g.icon_url : null,
      source_updated: asOf,
      tiers: d.tiers.map(({ label, value, total, rem }) => ({ label, value, total, rem })),
      extra: {
        state: 'MA',
        identifier: g.identifier,
        start_date: startDate,
        start_date_iso: easternMidnightIso(startDate),
        upcoming: !!startDate && new Date(easternMidnightIso(startDate)) > now,
        expiring: g.expiring,
        tags: g.tags,
        tile_flag: g.tile_flag,
        top_prize_odds: d.tiers[0]?.odds ?? null,
        tier_odds: d.tiers.map((t) => t.odds),
        tier_claimed: d.tiers.map((t) => t.claimed),
        stated_tickets_printed: d.tickets_printed,
        tickets_printed_basis: printed ? 'Prize structure is based on the sale of (approximately) this many tickets' : 'stated print run not used; model estimates it from overall odds x total prizes',
        est_payout_pct: d.est_payout_pct, // game page text only; often looks copied between games, so not used
        annuities,
        counts_are: 'exact: prizes at start, claimed and remaining (start = claimed + remaining)',
        source_updated_is_read_time: true,
        update_note: 'Every effort is made to update this information hourly',
        data_source: source,
        game_url: g.game_url,
        image_url: g.icon_url,
      },
    });
  }
  return { raw, errors, asOf, sourceUrl: LIST_URL, listCount: list.games.length };
}
