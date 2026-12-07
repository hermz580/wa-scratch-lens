// South Carolina Education Lottery source for Scratchtastic.
// Reads only public pages on sceducationlottery.com and returns "raw games" for
// model.js. No dependencies: runs in Node 18+ and in a Cloudflare Worker.
//
// Sources (all public, no sign-in):
//   LIST_URL      every game with a price, start date, top prize, last day to
//                 sell, and a "No longer available to purchase" flag
//   gameUrl(id)   one game: every prize tier (prizes at start + estimated
//                 unclaimed), overall odds, top prize odds, "Last Updated" time

export const BASE = 'https://www.sceducationlottery.com';
export const LIST_URL = BASE + '/Games/PrizesRemaining';
export const gameUrl = (id) => `${BASE}/Games/InstantGame?gameId=${id}`;
export const imageUrl = (id) => `${BASE}/images/games/instantgames/${id}.jpg`;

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

/** "02/03/2026" -> "2026-02-03" */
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

const cell = (row, label) => {
  const m = row.match(new RegExp(`<td[^>]*data-th="${label}"[^>]*>([\\s\\S]*?)<\\/td>`, 'i'));
  return m ? text(m[1]) : null;
};

/** Parses the Prizes Remaining list: one entry per game, deduplicated. */
export function parsePrizesRemaining(html) {
  const start = html.indexOf('id="prizesremainingReport"');
  if (start < 0) throw new Error('South Carolina list: table not found');
  // Read the whole table (header rows have no game link), so it works with or without <tbody>.
  const body = html.slice(start, html.indexOf('</table>', start));
  const seen = new Map();
  for (const tr of body.split(/<tr[\s>]/i).slice(1)) {
    const link = tr.match(/InstantGame\?gameId=(\d+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    const id = +link[1];
    if (seen.has(id)) continue;
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => text(m[1]));
    seen.set(id, {
      id,
      name: text(link[2]).replace(/\s*\(#\s*\d+\s*\)\s*$/, '').trim(),
      available: !/not-available/.test(tr.slice(0, 80)) && !/No longer available/i.test(tr),
      cost: money(cell(tr, 'Ticket Price')),
      start_date: usDate(cell(tr, 'Start of Game')),
      // The site's data-th labels on the next two cells are shifted by one, so read them by position.
      top_prize: money(tds[3]),
      top_prizes_left: int(tds[4]),
      last_sell: usDate(cell(tr, 'Last Day to Sell Tickets')),
      last_claim: usDate(cell(tr, 'Last Day to Claim a Prize')),
      game_url: gameUrl(id),
    });
  }
  return { games: [...seen.values()] };
}

const info = (html, label) => {
  const m = html.match(new RegExp(`${label}:?\\s*<\\/p>\\s*<br\\s*\\/?>\\s*([^<]*)`, 'i'));
  return m ? text(m[1]) : null;
};

/** Parses one game page. */
export function parseGamePage(html, url = null) {
  const h1 = text(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '');
  const id = int(html.match(/\(GAME\s*#\s*(\d+)\)/i)?.[1] ?? url?.match(/gameId=(\d+)/)?.[1]) || null;
  const table = html.match(/<table[^>]*instant-table[^>]*>([\s\S]*?)<\/table>/i)?.[1] ?? '';
  const tiers = [];
  for (const tr of table.split(/<tr[\s>]/i).slice(1)) {
    const prize = cell(tr, 'Prize Amount By Prize Level');
    if (prize == null) continue;
    const value = /^\$/.test(prize) ? money(prize) : null; // non-cash prize -> null, like Washington
    tiers.push({
      label: value !== null ? '$' + value.toLocaleString('en-US') : prize,
      value,
      total: int(cell(tr, 'Number of Prizes at Start of Game')),
      rem: int(cell(tr, 'Estimated Number of Unclaimed Prizes')),
    });
  }
  tiers.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const plain = text(html);
  return {
    id,
    name: h1.replace(/\s*\(GAME\s*#\s*\d+\)\s*$/i, '').trim() || null,
    cost: money(info(html, 'Price')),
    start_date: usDate(info(html, 'Start of Game')),
    last_sell: usDate(info(html, 'Last Day to Sell')),
    last_claim: usDate(info(html, 'Last Day to Claim')),
    last_updated: info(html, 'Last Updated'),
    odds: parseFloat(plain.match(/Overall Odds:\s*1 in ([\d,.]+)/i)?.[1]?.replace(/,/g, '')) || null,
    top_prize_odds: int(plain.match(/Top Prize Odds:\s*1 in ([\d,]+)/i)?.[1]) || null,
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
 * Fetches and assembles South Carolina raw games.
 * opts.fetch           fetch implementation (global fetch by default; tests pass a fixture reader)
 * opts.delayMs         pause between game-page requests (default 1500 ms, be polite)
 * opts.includeEnded    also read games marked "No longer available to purchase" (default false)
 * opts.hotlinkImages   put SC ticket art URLs in `img` (default false)
 */
export async function loadSouthCarolinaRaw(opts = {}) {
  const f = opts.fetch ?? fetch;
  const now = opts.now ?? new Date();
  const errors = [];
  const list = parsePrizesRemaining(await getText(f, LIST_URL));
  const wanted = list.games.filter((g) => opts.includeEnded || g.available);
  const raw = [];
  const updated = [];
  for (const g of wanted) {
    let d;
    try {
      d = parseGamePage(await getText(f, g.game_url), g.game_url);
      if (opts.delayMs !== 0) await sleep(opts.delayMs ?? 1500);
    } catch (e) { errors.push(`game ${g.id}: ${e.message}`); continue; }
    if (!d.tiers.length) { errors.push(`game ${g.id}: no prize tiers`); continue; }
    if (!d.odds) errors.push(`game ${g.id}: overall odds not found`);
    if (d.last_updated) updated.push(d.last_updated);
    const startDate = g.start_date ?? d.start_date;
    raw.push({
      id: g.id,
      name: d.name ?? g.name,
      cost: g.cost ?? d.cost,
      odds: d.odds,
      tickets_printed: null,
      img: opts.hotlinkImages ? imageUrl(g.id) : null,
      source_updated: d.last_updated,
      tiers: d.tiers,
      extra: {
        state: 'SC',
        start_date: startDate,
        start_date_iso: easternMidnightIso(startDate),
        last_sell: g.last_sell ?? d.last_sell,
        last_claim: g.last_claim ?? d.last_claim,
        available: g.available,
        upcoming: !!startDate && new Date(easternMidnightIso(startDate)) > now,
        top_prize_odds: d.top_prize_odds,
        counts_are: 'estimated unclaimed prizes vs prizes at start of game',
        game_url: g.game_url,
        image_url: imageUrl(g.id),
      },
    });
  }
  // Newest "Last Updated" across pages (they share one daily refresh in practice).
  const asOf = updated.sort((a, b) => toTime(b) - toTime(a))[0] ?? null;
  return { raw, errors, asOf, sourceUrl: LIST_URL, listCount: list.games.length };
}
function toTime(s) {
  const m = String(s).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return 0;
  let h = +m[4] % 12; if (/pm/i.test(m[6] ?? '')) h += 12;
  return Date.UTC(+m[3], +m[1] - 1, +m[2], h, +m[5]);
}
