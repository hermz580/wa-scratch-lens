// New Mexico Lottery source for Scratchtastic.
// Reads one public page on nmlottery.com and returns "raw games" for model.js.
// No dependencies: runs in Node 18+ and in a Cloudflare Worker.
//
// Source (public, no sign-in):
//   LIST_URL  every current scratcher on one page: name, price, start date,
//             game number, overall odds, and a full prize table (prize,
//             approx. odds, approx. # of prizes, approx. prizes remaining).
//             The page shows no "as of" date, so the read time stands in.

export const BASE = 'https://www.nmlottery.com';
export const LIST_URL = BASE + '/games/scratchers/';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', trade: '™', reg: '®' };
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
const money = (s) => { const m = String(s ?? '').replace(/,/g, '').match(/^\s*\$\s*(\d+(?:\.\d+)?)\s*$/); return m ? parseFloat(m[1]) : null; };
const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };

/** "December 1, 2026" -> "2026-12-01" */
export function longDate(s) {
  const m = String(s ?? '').match(/([A-Za-z]+)\.?\s+(\d{1,2}),?\s*(\d{4})/);
  if (!m || !MONTHS[m[1].toLowerCase()]) return null;
  return `${m[3]}-${String(MONTHS[m[1].toLowerCase()]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
}
/** Midnight Mountain time for a YYYY-MM-DD date, as an ISO time in UTC. */
export function mountainMidnightIso(ymd) {
  if (!ymd) return null;
  const [y, mo, d] = ymd.split('-').map(Number);
  const sunday = (month, n) => { const first = new Date(Date.UTC(y, month - 1, 1)).getUTCDay(); return 1 + ((7 - first) % 7) + 7 * (n - 1); };
  const t = Date.UTC(y, mo - 1, d);
  const off = t >= Date.UTC(y, 2, sunday(3, 2)) && t < Date.UTC(y, 10, sunday(11, 1)) ? 6 : 7;
  return `${ymd}T0${off}:00:00+00:00`;
}
/** Read time shown the way Washington's source_updated reads, in New Mexico time. */
export function readTimeLabel(now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', hour12: true })
    .formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.month}/${p.day}/${p.year} ${p.hour}:${p.minute} ${p.dayPeriod}`;
}

/** Parses the scratchers page into one entry per game. */
export function parseScratchersPage(html) {
  const found = int(html.match(/Found\s+(\d+)\s+Results/i)?.[1]) || null;
  const blocks = html.split(/<div class="filter-block"/i).slice(1);
  const games = [];
  const errors = [];
  for (const b of blocks) {
    const id = int(b.match(/Game Number:\s*<\/strong>\s*(\d+)/i)?.[1]);
    const name = text(b.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i)?.[1] ?? '');
    if (!id) { errors.push(`block "${name}": no game number`); continue; }
    const table = b.match(/<table[^>]*class="data"[^>]*>([\s\S]*?)<\/table>/i)?.[1] ?? '';
    const tiers = [];
    for (const tr of (table.split(/<tbody/i)[1] ?? table).split(/<tr[\s>]/i).slice(1)) {
      const td = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => text(m[1]));
      if (td.length < 4) continue;
      const value = money(td[0]); // non-cash prize -> null, like Washington
      tiers.push({ label: value !== null ? '$' + value.toLocaleString('en-US') : td[0], value, total: int(td[2]), rem: int(td[3]), tier_odds: parseFloat(td[1].replace(/,/g, '')) || null });
    }
    tiers.sort((a, b2) => (b2.value ?? 0) - (a.value ?? 0));
    const plain = text(b);
    games.push({
      id,
      name,
      cost: money(text(b.match(/<p class="price"[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? '')),
      top_prize_text: text(b.match(/<p class="top-prize"[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? '').replace(/^Top Prize:\s*/i, '') || null,
      start_date: longDate(b.match(/Start Date:\s*<\/strong>\s*([^<]+)/i)?.[1]),
      odds: parseFloat(plain.match(/overall odds[^:]*?:\s*1 in ([\d,.]+)/i)?.[1]?.replace(/,/g, '').replace(/\.$/, '')) || null,
      is_new: /class="new active"/i.test(b),
      image_url: b.match(/<img[^>]*src="([^"]+)"/i)?.[1] ?? null,
      tiers,
    });
  }
  return { found, games, errors };
}

async function getText(fetchImpl, url) {
  const r = await fetchImpl(url, { headers: { 'User-Agent': 'Scratchtastic-data-loader (public scratch ticket data)', Accept: 'text/html,*/*' } });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r.text();
}

/**
 * Fetches and assembles New Mexico raw games (one request).
 * opts.fetch           fetch implementation (global fetch by default; tests pass a fixture reader)
 * opts.hotlinkImages   put NM ticket art URLs in `img` (default false)
 */
export async function loadNewMexicoRaw(opts = {}) {
  const f = opts.fetch ?? fetch;
  const now = opts.now ?? new Date();
  const page = parseScratchersPage(await getText(f, LIST_URL));
  const errors = [...page.errors];
  if (page.found && page.found !== page.games.length) errors.push(`page says ${page.found} results, parsed ${page.games.length}`);
  const asOf = readTimeLabel(now);
  const raw = [];
  for (const g of page.games) {
    if (!g.tiers.length) { errors.push(`game ${g.id}: no prize table`); continue; }
    if (!g.odds) errors.push(`game ${g.id}: overall odds not found`);
    raw.push({
      id: g.id,
      name: g.name,
      cost: g.cost,
      odds: g.odds,
      tickets_printed: null,
      img: opts.hotlinkImages ? g.image_url : null,
      source_updated: asOf,
      tiers: g.tiers.map(({ label, value, total, rem }) => ({ label, value, total, rem })),
      extra: {
        state: 'NM',
        start_date: g.start_date,
        start_date_iso: mountainMidnightIso(g.start_date),
        upcoming: !!g.start_date && new Date(mountainMidnightIso(g.start_date)) > now,
        top_prize_text: g.top_prize_text,
        marked_new: g.is_new,
        tier_odds: g.tiers.map((t) => t.tier_odds),
        source_updated_is_read_time: true,
        image_url: g.image_url,
      },
    });
  }
  return { raw, errors, asOf, sourceUrl: LIST_URL };
}
