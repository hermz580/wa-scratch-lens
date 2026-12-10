// Vermont: top prizes left, from the Vermont Lottery's public outstanding-prizes page.
// Source: https://vtlottery.com/games/instant-tickets/outstanding-prizes
// The site's only terms are a one-line accuracy disclaimer (vtlottery.com/about/disclaimer),
// and robots.txt leaves /games/ open.
// The page lists, for each game: ticket price, game number, name, its top prize
// levels with how many of each are unclaimed, total dollars unclaimed, the state's
// "% sold" and the number of tickets printed. It does not list smaller prizes,
// prize totals at the start, or odds, so Vermont gets a top-prizes-only view:
// no returns, scores or win chances are worked out from it.

export const SOURCE_PAGE = 'https://vtlottery.com/games/instant-tickets/outstanding-prizes';

const num = (s) => Number(String(s ?? '').replace(/[$,%\s]/g, ''));
const text = (s) => String(s ?? '')
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').trim();
const lines = (s) => String(s ?? '').split(/<br\s*\/?>/i).map(text).filter(Boolean);

/** "12/10/2026 9:25:00 AM" in Eastern time. Vermont posts no update time, so this is the read time. */
export function etStamp(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true,
  }).formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.month}/${p.day}/${p.year} ${p.hour}:${p.minute}:${p.second} ${p.dayPeriod}`;
}

/** Pull the rows out of the page's one table. Cells are matched by their headers attribute, not position. */
export function parseRows(html) {
  const table = /<table[^>]*id="tblData"[^>]*>([\s\S]*?)<\/table>/i.exec(html);
  if (!table) throw new Error('prize table not found');
  const body = /<tbody[^>]*>([\s\S]*?)<\/tbody>/i.exec(table[1]);
  if (!body) throw new Error('prize table has no body');
  const rows = [];
  for (const tr of body[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cell = {};
    for (const td of tr[1].matchAll(/<td[^>]*headers="([^"]+)"[^>]*>([\s\S]*?)<\/td>/gi)) cell[td[1]] = td[2];
    const href = /href="([^"]+)"/i.exec(cell['view-title-table-column'] || '');
    rows.push({
      price: text(cell['view-field-price-table-column']),
      id: text(cell['view-field-game-id-table-column']),
      name: text(cell['view-title-table-column']),
      url: href ? href[1] : null,
      prizes: lines(cell['view-field-all-top-prizes-table-column']),
      unclaimed: lines(cell['view-field-amount-unclaimed-table-column']),
      total_unclaimed: text(cell['view-field-total-unclaimed-table-column']),
      pct_sold: text(cell['view-field-of-tickets-sold-table-column']),
      tickets: text(cell['view-field-number-of-tickets-table-column']),
    });
  }
  return rows;
}

const BIG = 1000; // a "big prize" is $1,000 or more

export function buildSnapshot(rows, { now = new Date() } = {}) {
  const games = [];
  const seen = new Set();
  for (const r of rows) {
    const id = r.id;
    const cost = num(r.price);
    if (!id || !r.name || !(cost > 0) || seen.has(id)) continue;
    if (!r.prizes.length || r.prizes.length !== r.unclaimed.length) continue; // a row whose prize and count columns don't line up is skipped, not guessed
    const tiers = r.prizes.map((label, i) => ({ label, value: num(label), rem: Math.max(0, Math.trunc(num(r.unclaimed[i]))) }))
      .filter((t) => t.value > 0 && Number.isFinite(t.rem));
    if (!tiers.length) continue;
    tiers.sort((a, b) => b.value - a.value);
    seen.add(id);
    const sold = num(r.pct_sold);
    const tickets = num(r.tickets);
    const unclaimed = num(r.total_unclaimed);
    games.push({
      id, name: r.name, cost,
      url: r.url && /^https:\/\/(www\.)?vtlottery\.com\//.test(r.url) ? r.url : null,
      top_label: tiers[0].label, top_value: tiers[0].value, top_rem: tiers[0].rem,
      listed_rem: tiers.reduce((s, t) => s + t.rem, 0),
      big_rem: tiers.filter((t) => t.value >= BIG).reduce((s, t) => s + t.rem, 0),
      levels_left: tiers.filter((t) => t.rem > 0).length,
      unclaimed_dollars: Number.isFinite(unclaimed) ? unclaimed : null,
      sold_pct: Number.isFinite(sold) && sold >= 0 && sold <= 100 ? sold / 100 : null,
      tickets: Number.isFinite(tickets) && tickets > 0 ? tickets : null,
      tiers,
    });
  }
  games.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return {
    generated_at: now.toISOString(),
    state: 'VT',
    mode: 'top-prizes',
    source_url: SOURCE_PAGE,
    source_updated: etStamp(now),
    source_time_is_read: true,
    game_count: games.length,
    games,
  };
}

/** Sanity gate before new data replaces the last good file. Returns a reason, or null if fine. */
export function problem(snap, minGames = 10) {
  if (snap.state !== 'VT') return 'wrong state';
  if (!Array.isArray(snap.games) || snap.games.length < minGames) return `only ${snap.games?.length ?? 0} games`;
  if (snap.game_count !== snap.games.length) return 'game_count does not match games';
  for (const g of snap.games) {
    if (!g.id || !g.name || !(g.cost > 0) || !g.tiers.length) return `game ${g.id ?? '?'} is incomplete`;
  }
  return null;
}
