// Michigan Lottery source for Scratchtastic.
// Reads only public pages on michiganlottery.com and returns "raw games" for
// model.js. No dependencies: runs in Node 18+ and in a Cloudflare Worker.
//
// Sources (all public, no sign-in):
//   LIST_URL        every instant game on sale: name, game number, price, release
//                   date, and every prize tier (prizes at start + unclaimed), plus
//                   one "Updated: Wed, Dec 9, 2026 at 3:20 AM" time for the report
//   gameUrl(slug)   one game on www.michiganlottery.com: overall odds, price,
//                   "Win Up To", the same prize table, "Updated December 9, 2026"
//   altGameUrl(slug) the same game on api.michiganlottery.com (the link the list
//                   page itself uses): "Overall Odds: 1 in X". Used when the www
//                   page answers 404, which happens for the newest games.

export const BASE = 'https://www.michiganlottery.com';
export const ALT_BASE = 'https://api.michiganlottery.com';
export const LIST_URL = ALT_BASE + '/resources/instant-games-prizes-remaining';
export const gameUrl = (slug) => `${BASE}/games/${slug}`;
export const altGameUrl = (slug) => `${ALT_BASE}/games/${slug}`;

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
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/** "Nov 30, 2026" or "December 9, 2026" -> "2026-11-30"; "12/09/2026" -> "2026-12-09" */
export function anyDate(s) {
  const str = String(s ?? '');
  let m = str.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),\s*(\d{4})/);
  if (m && MONTHS[m[1].toLowerCase()]) return `${m[3]}-${String(MONTHS[m[1].toLowerCase()]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  m = str.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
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

/** Prize rows that use data-title="PRIZE" / "REMAINING" / "START" (list page and api game page). */
function dataTitleTiers(html) {
  const tiers = [];
  for (const tr of html.split(/<tr[\s>]/i).slice(1)) {
    const c = (label) => { const m = tr.match(new RegExp(`<td[^>]*data-title="${label}[^"]*"[^>]*>([\\s\\S]*?)<\\/td>`, 'i')); return m ? text(m[1]) : null; };
    const prize = c('PRIZE');
    if (prize == null) continue; // header row or TOTAL row
    tiers.push(tier(prize, c('START'), c('REMAINING')));
  }
  return sortTiers(tiers);
}
function tier(prize, total, rem) {
  // Every Michigan prize seen is a plain dollar amount; anything else is kept as non-cash (value null).
  const value = /^\$[\d,]+(\.\d+)?$/.test(prize.trim()) ? money(prize) : null;
  return { label: value !== null ? '$' + value.toLocaleString('en-US') : prize, value, total: int(total), rem: int(rem) };
}
const sortTiers = (t) => t.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

/** Parses the Prizes Remaining report: one entry per game card. */
export function parsePrizesRemaining(html) {
  const updated = text(html.match(/class="last-updated-time"[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? '').replace(/^Updated:\s*/i, '') || null;
  const shown = int(html.match(/Showing\s+(\d+)\s+game/i)?.[1]) || null;
  const cards = html.split(/<div class="prizes-remaining-card">/i).slice(1);
  if (!cards.length) throw new Error('Michigan list: no game cards found');
  const games = [];
  const seen = new Set();
  for (const card of cards) {
    const href = card.match(/href="https?:\/\/[^"]*\/games\/([^"]+)"/i)?.[1];
    const id = int(card.match(/Game Number:\s*(\d+)/i)?.[1]) || int(href?.slice(0, 4)) || null;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const slug = href ? href.replace(/&amp;/g, '&') : null;
    games.push({
      id,
      slug,
      slug_number: slug ? int(slug.slice(0, 4)) : null,
      name: text(card.match(/<p class="game-title">([\s\S]*?)<\/p>/i)?.[1]) || null,
      cost: money(card.match(/<p class="game-price">([\s\S]*?)<\/p>/i)?.[1]),
      start_date: anyDate(text(card.match(/<p class="game-release-date">([\s\S]*?)<\/p>/i)?.[1])),
      img: card.match(/<img[^>]*src="(https:\/\/images\.ctfassets\.net[^"]+)"/i)?.[1] ?? null,
      tiers: dataTitleTiers(card.match(/<tbody>([\s\S]*?)<\/tbody>/i)?.[1] ?? ''),
      game_url: slug ? gameUrl(slug) : null,
      alt_game_url: slug ? altGameUrl(slug) : null,
    });
  }
  return { games, updated, shown };
}

/** Parses one game page, from either host (www Next.js page or the api.michiganlottery.com page). */
export function parseGamePage(html, url = null) {
  const plain = text(html);
  const h1 = text(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '');
  // www: Odds<!-- --> <span>1 in 4.02</span>   api: Overall Odds: 1 in 3.83
  const odds = parseFloat(plain.match(/\bOdds:?\s*1 in ([\d,]+(?:\.\d+)?)/i)?.[1]?.replace(/,/g, '')) || null;
  const updatedRaw = plain.match(/\bUpdated\s+([A-Z][a-z]+ \d{1,2}, \d{4})/)?.[1] ?? plain.match(/last updated (\d{1,2}\/\d{1,2}\/\d{4})/i)?.[1] ?? null;
  // www page: a plain <table> under the Prizes Remaining tab; api page: data-title cells.
  let tiers = dataTitleTiers(html);
  if (!tiers.length) {
    const body = html.match(/<table[^>]*>[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/i)?.[1] ?? '';
    for (const tr of body.split(/<tr[\s>]/i).slice(1)) {
      const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => text(m[1]));
      if (tds.length >= 3 && /^\$/.test(tds[0])) tiers.push(tier(tds[0], tds[2], tds[1])); // Prize | Remaining | Start
    }
    tiers = sortTiers(tiers);
  }
  return {
    id: int(url?.match(/\/games\/(\d{4})-/)?.[1]) || null,
    name: h1 || null,
    cost: money(plain.match(/Price:?\s*(\$[\d,.]+)/i)?.[1]),
    odds,
    win_up_to: money(plain.match(/(?:Win Up To|Top Prize:?)\s*(\$[\d,.]+)/i)?.[1]),
    page_updated: anyDate(updatedRaw),
    // api page: the game logo has its own class (a promo banner image comes first); www page: first image is the ticket art.
    img: html.match(/<img[^>]*class="game-card-logo-image"[^>]*src="(https:\/\/images\.ctfassets\.net[^"?]+)/i)?.[1]
      ?? html.match(/<img[^>]*src="(https:\/\/images\.ctfassets\.net[^"?]+)/i)?.[1] ?? null,
    tiers,
  };
}

async function getText(fetchImpl, url) {
  const r = await fetchImpl(url, { headers: { 'User-Agent': 'Scratchtastic-data-loader (public scratch ticket data)', Accept: 'text/html,*/*' } });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r.text();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetches and assembles Michigan raw games.
 * opts.fetch          fetch implementation (global fetch by default; tests pass a fixture reader)
 * opts.delayMs        pause between game-page requests (default 1500 ms, be polite)
 * opts.keepNoOdds     keep games whose overall odds could not be read (odds null; see DATA_REPORT.md)
 * opts.hotlinkImages  put Michigan ticket art URLs in `img` (default false)
 */
export async function loadMichiganRaw(opts = {}) {
  const f = opts.fetch ?? fetch;
  const now = opts.now ?? new Date();
  const errors = [];
  const list = parsePrizesRemaining(await getText(f, LIST_URL));
  if (list.shown && list.shown !== list.games.length) errors.push(`list says ${list.shown} games, parsed ${list.games.length}`);
  const raw = [];
  for (const g of list.games) {
    if (!g.tiers.length) { errors.push(`game ${g.id}: no prize tiers on the list`); continue; }
    if (g.slug_number && g.slug_number !== g.id) errors.push(`game ${g.id}: link number ${g.slug_number} differs from game number`);
    let d = null;
    const tried = [];
    for (const url of [g.game_url, g.alt_game_url].filter(Boolean)) {
      try {
        const page = parseGamePage(await getText(f, url), url);
        if (opts.delayMs !== 0) await sleep(opts.delayMs ?? 1500);
        if (page.odds) { d = { ...page, url }; break; }
        tried.push(`${url}: no odds on page`);
      } catch (e) { tried.push(e.message); if (opts.delayMs !== 0) await sleep(opts.delayMs ?? 1500); }
    }
    if (!d) {
      errors.push(`game ${g.id}: overall odds not found (${tried.join('; ')})${opts.keepNoOdds ? '' : ', skipped'}`);
      if (!opts.keepNoOdds) continue;
    }
    const img = g.img ?? d?.img ?? null;
    raw.push({
      id: g.id,
      name: g.name ?? d?.name,
      cost: g.cost ?? d?.cost,
      odds: d?.odds ?? null,
      tickets_printed: null,
      img: opts.hotlinkImages ? img : null,
      source_updated: list.updated,
      tiers: g.tiers,
      extra: {
        state: 'MI',
        start_date: g.start_date,
        start_date_iso: easternMidnightIso(g.start_date),
        available: true,
        upcoming: !!g.start_date && new Date(easternMidnightIso(g.start_date)) > now,
        odds_missing: !d,
        win_up_to: d?.win_up_to ?? null,
        page_updated: d?.page_updated ?? null,
        counts_are: 'unclaimed prizes (include tickets that may or may not have been sold) vs prizes at start',
        game_url: d?.url ?? g.game_url,
        image_url: img,
      },
    });
  }
  return { raw, errors, asOf: list.updated, sourceUrl: LIST_URL, listCount: list.games.length };
}
