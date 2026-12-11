// Texas Lottery source for Scratchtastic.
// Reads only public pages on texaslottery.com and returns "raw games" for
// model.js. No dependencies: runs in Node 18+ and in a Cloudflare Worker.
//
// Sources (all public, no sign-in):
//   LIST_URL     every active game, its start date, price, closing-soon flag
//                and the link to its details page
//   details page every prize tier (printed + claimed), overall odds, the
//                stated print run, pack size, as-of date, game PDFs
//   CSV_URL      "All Levels" CSV: every tier for every game in one file, plus
//                each game's close date. Optional: see README (it turned away
//                our automated test fetch, so the loader never depends on it).

export const BASE = 'https://www.texaslottery.com/export/sites/lottery/Games/Scratch_Offs/';
export const LIST_URL = BASE + 'all.html';
export const CSV_URL = BASE + 'scratchoff.csv';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
export function text(html) {
  return html.replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z0-9]+);/gi, (m, e) => {
      if (ENT[e.toLowerCase()] !== undefined) return ENT[e.toLowerCase()];
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
      return m;
    })
    .replace(/\s+/g, ' ').trim();
}
const int = (s) => { const t = String(s ?? '').replace(/[^\d]/g, ''); return t ? parseInt(t, 10) : 0; }; // "---" -> 0
const money = (s) => { const m = String(s).replace(/,/g, '').match(/\$?\s*(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : null; };
const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };

/** "06/16/25" or "06/16/2025" -> "2025-06-16" */
export function usDate(s) {
  const m = String(s ?? '').match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (!m) return null;
  const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
  return `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
}
/** "December 2, 2026" -> "2026-12-02" */
export function longDate(s) {
  const m = String(s ?? '').match(/([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/);
  if (!m || !MONTHS[m[1].toLowerCase()]) return null;
  return `${m[3]}-${String(MONTHS[m[1].toLowerCase()]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
}

/** Parses all.html into one entry per game (the table also repeats the top 3 tiers). */
export function parseGamesList(html) {
  const asOf = longDate(html.match(/Prizes Claimed as of ([^<]+)</)?.[1]);
  const body = html.slice(html.indexOf('<tbody'), html.lastIndexOf('</tbody>'));
  const games = [];
  for (const tr of body.split(/<tr[\s>]/i).slice(1)) {
    const link = tr.match(/href="([^"]*details\.html[^"]*)"[^>]*>\s*(\d+)\s*</i) || tr.match(/<a[^>]*title="View details for Game Number (\d+)"[^>]*href="([^"]+)"/i);
    if (!link) continue;
    const [href, id] = link[1].includes('details') ? [link[1], link[2]] : [link[2], link[1]];
    const cells = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => text(m[1]));
    games.push({
      id: +id,
      details_url: new URL(href, BASE).href,
      start_date: usDate(cells[1]),
      cost: money(cells[2]),
      closing_soon: cells[3]?.includes('*') ?? false,
      name: cells[4] || null,
    });
  }
  return { asOf, games };
}

/** Parses one game's details page. */
export function parseDetailsPage(html, url = null) {
  const head = text(html.match(/<h2>\s*Game No\.([\s\S]*?)<\/h2>/i)?.[1] ?? '');
  const hm = head.match(/^(\d+)\s*-\s*(.+)$/);
  const tableHtml = html.match(/Prizes Printed\s*<\/h3>([\s\S]*?)<\/table>/i)?.[1] ?? '';
  const tiers = [];
  for (const row of tableHtml.split(/<tr[\s>]/i).slice(1)) {
    const td = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => text(m[1]));
    if (td.length < 3) continue;
    const value = /^\$/.test(td[0]) ? money(td[0]) : null; // non-cash prize -> null, like Washington
    const total = int(td[1]);
    const claimed = int(td[2]);
    tiers.push({ label: td[0], value, total, claimed, rem: Math.max(0, total - claimed) });
  }
  const plain = text(html);
  const features = [...(html.match(/Game Features[\s\S]*?<\/ul>/i)?.[0] ?? '').matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => text(m[1])).filter(Boolean);
  const docs = {};
  for (const m of html.matchAll(/href="([^"]*Documents\/scratchoffs\/[^"]+\.pdf)"[^>]*>([^<]+)</gi)) docs[text(m[2]).toLowerCase().replace(/\s+/g, '_')] = new URL(m[1], BASE).href;
  return {
    id: hm ? +hm[1] : null,
    name: hm ? hm[2].trim() : null,
    cost: money(html.match(/alt="\$(\d+) Dollar Game"/i)?.[1] ?? ''),
    odds: parseFloat(plain.match(/odds of winning any prize in .*? are 1 in ([\d.]+)/i)?.[1]) || null,
    tickets_printed: int(plain.match(/approximately ([\d,]+)\*? tickets/i)?.[1]) || null,
    as_of: longDate(plain.match(/Prizes Claimed as of ([A-Za-z]+ \d{1,2}, \d{4})/i)?.[1]),
    pack_size: int(features.find((f) => /pack size/i.test(f))) || null,
    guaranteed_per_pack: money(features.find((f) => /guaranteed/i.test(f)) ?? '') ,
    features,
    docs,
    image_url: html.match(/src="([^"]*Images\/scratchoffs\/\d+_img1\.[a-z]+)"/i)?.[1] ?? null,
    details_url: url,
    tiers,
  };
}

/**
 * Parses the All Levels CSV. Column names seen on the file:
 * "Game Number","Game Name","Game Close Date","Ticket Price","Prize Level",
 * "Total Prizes in Level","Prizes Claimed" (preceded by a title line with the as-of date).
 * Columns are found by name, so a reorder doesn't break it.
 */
export function parseCsv(csv) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (q) { if (c === '"' && csv[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && csv[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }

  const asOf = usDate(rows.find((r) => /as of/i.test(r.join(' ')))?.join(' '));
  const hi = rows.findIndex((r) => r.some((c) => /game number/i.test(c)));
  if (hi < 0) throw new Error('Texas CSV: header row not found');
  const h = rows[hi].map((c) => c.trim().toLowerCase());
  const col = (re) => h.findIndex((c) => re.test(c));
  const C = { id: col(/game number/), name: col(/game name/), close: col(/close/), price: col(/price/),
    level: col(/prize level|prize amount/), total: col(/total|in level|printed/), claimed: col(/claimed/) };
  if ([C.id, C.level, C.total, C.claimed].some((x) => x < 0)) throw new Error('Texas CSV: missing columns ' + JSON.stringify(h));

  const games = new Map();
  for (const r of rows.slice(hi + 1)) {
    const id = int(r[C.id]);
    if (!id) continue;
    if (!games.has(id)) games.set(id, { id, name: r[C.name]?.trim() ?? null, close_date: usDate(r[C.close]), cost: money(r[C.price] ?? ''), tiers: [] });
    const lvl = (r[C.level] ?? '').trim();
    const total = int(r[C.total]); const claimed = int(r[C.claimed]);
    // Prize Level is read as a dollar amount; if Texas ever sends a level number instead,
    // `value_is_amount` lets the caller fall back to the details page.
    games.get(id).tiers.push({ level: lvl, value: money(lvl), total, claimed, rem: Math.max(0, total - claimed) });
  }
  for (const g of games.values()) g.tiers.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  return { asOf, games };
}

async function getText(fetchImpl, url) {
  const r = await fetchImpl(url, { headers: { 'User-Agent': 'Scratchtastic-data-loader (public scratch ticket data)', Accept: 'text/html,text/csv,*/*' } });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r.text();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetches and assembles Texas raw games.
 * opts.fetch       fetch implementation (global fetch by default; tests pass a fixture reader)
 * opts.cache       { [id]: parsedDetails } from the last run: odds, print run and docs never
 *                  change, so with the CSV only new games need a details fetch
 * opts.useCsv      try the All Levels CSV first for prize counts (default true)
 * opts.delayMs     pause between details-page requests (default 1500 ms, be polite)
 * opts.hotlinkImages  put Texas ticket art in `img` (default false: needs TDLR permission)
 */
export async function loadTexasRaw(opts = {}) {
  const f = opts.fetch ?? fetch;
  const errors = [];
  const now = opts.now ?? new Date();
  const list = parseGamesList(await getText(f, LIST_URL));

  let csv = null;
  if (opts.useCsv !== false) {
    try { csv = parseCsv(await getText(f, CSV_URL)); }
    catch (e) { errors.push(`csv: ${e.message}`); }
  }

  const cache = { ...(opts.cache ?? {}) };
  const raw = [];
  for (const g of list.games) {
    let d = cache[g.id];
    const c = csv?.games.get(g.id);
    const csvUsable = c && c.tiers.length && c.tiers.every((t) => t.value !== null);
    if (!d || !csvUsable) {
      try {
        d = parseDetailsPage(await getText(f, g.details_url), g.details_url);
        if (opts.delayMs !== 0) await sleep(opts.delayMs ?? 1500);
      } catch (e) { errors.push(`game ${g.id}: ${e.message}`); if (!d) continue; }
      cache[g.id] = { ...d, tiers: undefined }; // keep the static parts only
    }
    const tiers = (csvUsable ? c.tiers : d.tiers).map((t) => ({
      label: t.value !== null ? '$' + t.value.toLocaleString('en-US') : (t.label ?? t.level), value: t.value, total: t.total, rem: t.rem }));
    if (!tiers.length) { errors.push(`game ${g.id}: no prize tiers`); continue; }
    const upcoming = !!g.start_date && new Date(g.start_date + 'T00:00:00-06:00') > now;
    raw.push({
      id: g.id,
      name: d.name ?? g.name,
      cost: g.cost ?? d.cost,
      odds: d.odds,
      tickets_printed: d.tickets_printed,
      img: opts.hotlinkImages ? d.image_url : null,
      source_updated: (csvUsable ? csv.asOf : d.as_of) ?? list.asOf,
      tiers,
      extra: {
        state: 'TX',
        start_date: g.start_date,
        start_date_iso: g.start_date ? `${g.start_date}T06:00:00+00:00` : null, // midnight Central
        close_date: c?.close_date ?? null,
        closing_soon: g.closing_soon,
        upcoming,
        tickets_printed_stated: d.tickets_printed,
        odds_basis: 'end of production prize structure',
        pack_size: d.pack_size,
        guaranteed_per_pack: d.guaranteed_per_pack,
        features: d.features,
        image_url: d.image_url,
        details_url: g.details_url,
        docs: d.docs,
        tiers_from: csvUsable ? 'csv' : 'details',
      },
    });
  }
  return { raw, errors, asOf: list.asOf, cache, sourceUrl: LIST_URL };
}
