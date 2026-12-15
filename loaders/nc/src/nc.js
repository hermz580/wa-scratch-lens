// North Carolina Education Lottery source for Scratchtastic.
// Reads one public page on nclottery.com (Prizes Remaining) and returns "raw games"
// for model.js. No dependencies: runs in Node 18+ and in a Cloudflare Worker.
//
// North Carolina's own conditions (Adam Owens, Director of Corporate Communication,
// NC Education Lottery, by email Dec 10 and Dec 14 2026 and by phone Dec 15 2026):
//   - the lottery's trademarks are not allowed, and game names count as their property,
//     so this loader never keeps a game's name, logo or ticket art: games are shown by
//     game number and ticket price only;
//   - the app must say it is not affiliated with the NC Education Lottery.
//
// The page lists every game on sale with, for each prize level: the value, the odds
// at printing ("1 in X"), prizes at the start of the game and prizes not yet claimed.
// Claims are counted through the date printed under the tables.

export const BASE = 'https://nclottery.com';
export const LIST_URL = BASE + '/scratch-off-prizes-remaining';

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
const num = (s) => { const t = String(s ?? '').replace(/[^\d.]/g, ''); return t ? parseFloat(t) : null; };
const money = (s) => { const m = String(s ?? '').replace(/,/g, '').match(/\$\s*(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : null; };
const span = (row, cls) => { const m = row.match(new RegExp(`class="${cls}"[^>]*>([\\s\\S]*?)<\\/span>`, 'i')); return m ? text(m[1]) : null; };

/**
 * Parses the Prizes Remaining page. Returns { games, claimsThrough }.
 * Each game: { id, cost, game_url, tickets_printed, odds, tiers, reordered }.
 * A game's name is never read: only its number, price and official link.
 */
export function parsePrizesRemaining(html) {
  const parts = String(html).split(/<div class="box cloudfx databox\b/i).slice(1);
  if (!parts.length) throw new Error('North Carolina list: no game tables found');
  const games = [];
  const seen = new Set();
  for (const box of parts) {
    const headEnd = box.search(/<\/thead>/i);
    const head = headEnd > 0 ? box.slice(0, headEnd) : box.slice(0, 4000);
    const id = int(head.match(/Game Number:\s*<\/b>\s*(\d+)/i)?.[1]);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const priceClass = box.match(/^[^"]*\bprice_(\d+(?:\.\d+)?)/)?.[1];
    // The official page for this game. nclottery.com sends /scratch-off/<number>/<anything>
    // to the right game page, so the link carries only the game number and no game name.
    const href = `${BASE}/scratch-off/${id}/game`;
    const table = box.slice(0, Math.max(0, box.indexOf('</table>')) || box.length);
    const body = table.match(/<tbody[^>]*>([\s\S]*)/i)?.[1] ?? '';
    const tiers = [];
    let reordered = /reorder/i.test(table);
    for (const tr of body.split(/<tr[\s>]/i).slice(1)) {
      const prize = span(tr, 'PrizeValue');
      if (prize == null) continue;
      const value = /^\$/.test(prize) ? money(prize) : null; // non-cash prize -> null, like Washington
      const total = int(span(tr, 'PrizeCount'));
      let rem = int(span(tr, 'PrizeCountRemaining'));
      if (rem > total) { reordered = true; rem = total; } // a reorder can raise counts; never show more left than at start
      tiers.push({ label: value !== null ? '$' + value.toLocaleString('en-US') : prize, value, total, rem, odds: num(span(tr, 'OriginalOdds')) });
    }
    tiers.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    // Each level's printed odds x its prize count is the game's print run. The odds are
    // rounded on the page, so the level with the fewest prizes gives the most exact run.
    const exact = tiers.filter((t) => t.odds && t.total).sort((a, b) => a.total - b.total || b.odds - a.odds)[0];
    const printed = exact ? Math.round(exact.odds * exact.total) : null;
    const winners = tiers.reduce((a, t) => a + t.total, 0);
    games.push({
      id,
      cost: priceClass ? parseFloat(priceClass) : null,
      game_url: href,
      tickets_printed: printed,
      odds: printed && winners ? Math.round((printed / winners) * 100) / 100 : null,
      tiers,
      reordered,
    });
  }
  const claimsThrough = text(String(html).match(/not yet claimed through\s*<b>([^<]*)<\/b>/i)?.[1] ?? '') || null;
  return { games, claimsThrough };
}

async function getText(fetchImpl, url) {
  const r = await fetchImpl(url, { headers: { 'User-Agent': 'Scratchtastic-data-loader (public scratch ticket data; harpstarunlimited.com/scratchtastic)', Accept: 'text/html,*/*' } });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return r.text();
}

/** Fetches the one public page and assembles North Carolina raw games. */
export async function loadNorthCarolinaRaw(opts = {}) {
  const f = opts.fetch ?? fetch;
  const errors = [];
  const list = parsePrizesRemaining(await getText(f, LIST_URL));
  const raw = [];
  for (const g of list.games) {
    if (!g.tiers.length) { errors.push(`game ${g.id}: no prize tiers`); continue; }
    if (!g.cost) { errors.push(`game ${g.id}: ticket price not found`); continue; }
    if (!g.odds) errors.push(`game ${g.id}: odds not found`);
    if (g.reordered) errors.push(`game ${g.id}: prize count raised by a reorder`);
    raw.push({
      id: g.id,
      // Game names are the lottery's trademarks, so the app shows only the number.
      name: `Game #${g.id}`,
      cost: g.cost,
      odds: g.odds,
      tickets_printed: g.tickets_printed,
      img: null, // no ticket art or logos
      source_updated: list.claimsThrough,
      tiers: g.tiers.map(({ label, value, total, rem }) => ({ label, value, total, rem })),
      extra: {
        state: 'NC',
        tier_odds: g.tiers.map((t) => t.odds),
        counts_are: 'prizes not yet claimed vs prizes at start of game',
        printed_from: 'printed odds x prize count at each level',
        game_url: g.game_url ?? LIST_URL,
      },
    });
  }
  return { raw, errors, asOf: list.claimsThrough, sourceUrl: LIST_URL, listCount: list.games.length };
}
