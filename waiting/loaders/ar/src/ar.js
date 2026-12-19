// Arkansas Scholarship Lottery source for Scratchtastic.
// Reads only public pages on myarkansaslottery.com and returns "raw games" for
// model.js. No dependencies: runs in Node 18+ and in a Cloudflare Worker.
//
// Sources (all public, no sign-in):
//   listUrl(n)    instant game list, 12 games a page (?page=0..5 on Dec 10 2026);
//                 name and page link only (no price, no dates)
//   game page     game number, last sell / last redeem / launch dates, ticket price,
//                 overall odds, and the prize table: Tier Prize Description | Total
//                 Prizes in Game per Tier | Estimated Prizes Remaining per Tier |
//                 Total Prize Amount | Estimated Prize Amount Remaining
//
// The pages give no update time ("Prizes remaining are updated daily"), no print
// run and no top-prize odds. source_updated is therefore the time we read them.

export const BASE = 'https://www.myarkansaslottery.com';
export const LIST_URL = BASE + '/games/instant';
export const listUrl = (n) => (n ? `${LIST_URL}?page=${n}` : LIST_URL);
export const imageUrl = (id) => `${BASE}/sites/default/files/instant/front/ar-${id}-front.jpg`;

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

/** "9/29/2026" -> "2026-09-29" */
export function usDate(s) {
  const m = String(s ?? '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : null;
}
/** Midnight Central for a YYYY-MM-DD date, as an ISO time in UTC. */
export function centralMidnightIso(ymd) {
  if (!ymd) return null;
  const [y, mo, d] = ymd.split('-').map(Number);
  const sunday = (month, n) => { const first = new Date(Date.UTC(y, month - 1, 1)).getUTCDay(); return 1 + ((7 - first) % 7) + 7 * (n - 1); };
  const dstStart = Date.UTC(y, 2, sunday(3, 2)), dstEnd = Date.UTC(y, 10, sunday(11, 1));
  const t = Date.UTC(y, mo - 1, d);
  const off = t >= dstStart && t < dstEnd ? 5 : 6;
  return `${ymd}T0${off}:00:00+00:00`;
}
/** A Date as "12/10/2026 11:00 AM" in Arkansas (Central) time, the SC/NM style. */
export function centralStamp(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', hour12: true })
    .formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.month}/${p.day}/${p.year} ${p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()}`;
}

/** Parses one list page: game links and the highest page number in the pager. */
export function parseListPage(html) {
  const games = [];
  const seen = new Set();
  for (const m of html.matchAll(/<h2>\s*<a href="([^"]+\/games\/[^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h2>/gi)) {
    const url = text(m[1]);
    if (seen.has(url)) continue;
    seen.add(url);
    games.push({ name: text(m[2]), game_url: url });
  }
  const pages = [...html.matchAll(/\/games\/instant\?page=(\d+)/g)].map((m) => +m[1]);
  return { games, lastPage: pages.length ? Math.max(...pages) : 0 };
}

const field = (html, cls) => {
  const m = html.match(new RegExp(`field-name-${cls}[\\s\\S]*?<div class="field-item(?: [^"]*)?">([\\s\\S]*?)<\\/div>`, 'i'));
  return m ? text(m[1]) : null;
};
const dateLabel = (html, lbl) => {
  const m = html.match(new RegExp(`<label>\\s*${lbl}:?(?:<sup>\\*<\\/sup>)?\\s*<\\/label>\\s*<span>([^<]*)<\\/span>`, 'i'));
  return m ? text(m[1]) : null;
};
const cellBy = (tr, title) => {
  const m = tr.match(new RegExp(`<td[^>]*data-cell-title="${title}:?"[^>]*>([\\s\\S]*?)<\\/td>`, 'i'));
  return m ? text(m[1]) : null;
};

/** Parses one game page. */
export function parseGamePage(html, url = null) {
  const table = html.match(/<table[^>]*table-instant-game-data[^>]*>([\s\S]*?)<\/table>/i)?.[1] ?? '';
  const tiers = [];
  for (const tr of (table.split(/<tbody/i)[1] ?? '').split(/<tr[\s>]/i).slice(1)) {
    const desc = cellBy(tr, 'Tier Prize Description');
    if (desc == null) continue;
    // "1,000.00" is a cash amount; anything else (a merchandise prize, say) is non-cash -> null.
    const value = /^\$?\s*[\d,]+(\.\d+)?$/.test(desc) ? num(desc.replace('$', '')) : null;
    tiers.push({
      label: value !== null ? '$' + value.toLocaleString('en-US', { maximumFractionDigits: 2 }) : desc,
      value,
      total: int(cellBy(tr, 'Total Prizes')),
      rem: int(cellBy(tr, 'Estimated Prizes Remaining')),
      amount_total: num(cellBy(tr, 'Total Prize Amount')),
      amount_rem: num(cellBy(tr, 'Estimated Prize Amount Remaining')),
    });
  }
  tiers.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const lastSell = dateLabel(html, 'Last Sell Date');
  const lastRedeem = dateLabel(html, 'Last Redeem Date');
  const plain = text(html);
  return {
    id: int(field(html, 'field-game-number')) || null,
    name: text(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '') || null,
    cost: money(field(html, 'field-ticket-price')),
    prize_range: field(html, 'field-prize-range'),
    odds: num(field(html, 'field-game-odds')?.match(/1 in\s*([\d,.]+)/i)?.[1]),
    last_sell: usDate(lastSell),
    last_sell_text: lastSell,
    last_redeem: usDate(lastRedeem),
    last_redeem_text: lastRedeem,
    launch_date: usDate(dateLabel(html, 'Launch Date')),
    total_amount_remaining: num(plain.match(/Total Amount Remaining:\s*([\d,.]+)/i)?.[1]),
    rules_url: text(html.match(/<a[^>]*href="([^"]+\.pdf)"[^>]*>\s*Official Rules/i)?.[1] ?? '') || null,
    game_url: url,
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
 * Fetches and assembles Arkansas raw games.
 * opts.fetch           fetch implementation (global fetch by default; tests pass a fixture reader)
 * opts.delayMs         pause between requests (default 1500 ms)
 * opts.includeEnded    keep games whose Last Sell Date has passed (default false)
 * opts.hotlinkImages   put Arkansas ticket art URLs in `img` (default false)
 * opts.maxPages        list pages to read at most (default 20)
 */
export async function loadArkansasRaw(opts = {}) {
  const f = opts.fetch ?? fetch;
  const now = opts.now ?? new Date();
  const pause = async () => { if (opts.delayMs !== 0) await sleep(opts.delayMs ?? 1500); };
  const errors = [];
  const first = parseListPage(await getText(f, listUrl(0)));
  const listed = [...first.games];
  const last = Math.min(first.lastPage, (opts.maxPages ?? 20) - 1);
  for (let n = 1; n <= last; n++) {
    await pause();
    try { listed.push(...parseListPage(await getText(f, listUrl(n))).games); } catch (e) { errors.push(`list page ${n}: ${e.message}`); }
  }
  const games = [...new Map(listed.map((g) => [g.game_url, g])).values()];
  const today = centralStamp(now).replace(/^(\d\d)\/(\d\d)\/(\d{4}).*/, '$3-$1-$2');
  const raw = [];
  const ended = [];
  const readAt = centralStamp(now);
  for (const g of games) {
    let d;
    try {
      await pause();
      d = parseGamePage(await getText(f, g.game_url), g.game_url);
    } catch (e) { errors.push(`${g.name}: ${e.message}`); continue; }
    if (!d.id) { errors.push(`${g.name}: no game number on page`); continue; }
    if (!d.tiers.length) { errors.push(`game ${d.id}: no prize tiers`); continue; }
    if (!d.odds) errors.push(`game ${d.id}: overall odds not found`);
    if (!d.cost) { errors.push(`game ${d.id}: ticket price not found`); continue; }
    if (d.last_sell && d.last_sell < today && !opts.includeEnded) { ended.push({ id: d.id, name: d.name, last_sell: d.last_sell }); continue; }
    // The page also gives dollar amounts per tier; they should equal value x count.
    for (const t of d.tiers) {
      if (t.value !== null && t.amount_rem !== null && Math.abs(t.value * t.rem - t.amount_rem) > 0.01) errors.push(`game ${d.id}: tier ${t.label} amount remaining ${t.amount_rem} != ${t.value} x ${t.rem}`);
    }
    raw.push({
      id: d.id,
      name: d.name ?? g.name,
      cost: d.cost,
      odds: d.odds,
      tickets_printed: null,
      img: opts.hotlinkImages ? imageUrl(d.id) : null,
      source_updated: readAt,
      tiers: d.tiers.map(({ label, value, total, rem }) => ({ label, value, total, rem })),
      extra: {
        state: 'AR',
        start_date: d.launch_date,
        start_date_iso: centralMidnightIso(d.launch_date),
        last_sell: d.last_sell,
        last_sell_text: d.last_sell_text,
        last_redeem: d.last_redeem,
        upcoming: !!d.launch_date && new Date(centralMidnightIso(d.launch_date)) > now,
        prize_range: d.prize_range,
        total_amount_remaining: d.total_amount_remaining,
        counts_are: 'estimated prizes remaining (from claims) vs total prizes in game; all win combinations of one amount are merged into one row',
        source_updated_is_read_time: true,
        top_prize_odds: null,
        rules_url: d.rules_url,
        game_url: g.game_url,
        image_url: imageUrl(d.id),
      },
    });
  }
  if (ended.length) errors.push(`${ended.length} listed games are past their Last Sell Date and were left out: ${ended.map((e) => `${e.id} (${e.last_sell})`).join(', ')}`);
  return { raw, errors, ended, asOf: readAt, sourceUrl: LIST_URL, listCount: games.length };
}
