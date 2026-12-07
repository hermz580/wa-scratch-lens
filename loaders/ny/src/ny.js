// New York: prizes left, from the state's open data.
// Source: data.ny.gov dataset nzqa-7unk, "Scratch-Off Game Daily Prize Status
// Report" (New York State Gaming Commission). OPEN-NY terms allow any use.
// The dataset lists prizes paid, unpaid and total for each prize level, but no
// ticket price and no overall odds, so New York gets a prizes-left view only:
// no returns, scores or verdicts are worked out from it.

export const SOURCE_ROWS = 'https://data.ny.gov/resource/nzqa-7unk.json?$limit=50000';
export const SOURCE_META = 'https://data.ny.gov/api/views/nzqa-7unk.json';
export const SOURCE_PAGE = 'https://data.ny.gov/Government-Finance/Scratch-Off-Game-Daily-Prize-Status-Report/nzqa-7unk';

const num = (s) => Number(String(s).replace(/[$,\s]/g, ''));
const K = (s) => { const m = /^([\d.]+)\s*K$/i.exec(String(s).replace(/[$,\s]/g, '')); return m ? Number(m[1]) * 1000 : num(s); };

/**
 * Read one prize label. value is a cash amount when the label gives one (an
 * annuity counts at its nominal total), otherwise null. rank orders prizes
 * from biggest to smallest, including ones with no cash value.
 */
export function parsePrize(raw) {
  const label = String(raw ?? '').trim();
  const s = label.toUpperCase().replace(/\s+/g, '');
  let m;
  if ((m = /^\$([\d,]+)$/.exec(s))) { const v = num(m[1]); return { label, value: v, rank: v, kind: 'cash' }; }
  if ((m = /^\$([\d,]+)\/(?:YR|YEAR)\/(\d+)(?:YRS?|YEARS?)?$/.exec(s))) {
    const v = num(m[1]) * Number(m[2]); return { label, value: v, rank: v, kind: 'annuity' };
  }
  if ((m = /^\$([\d,]+)\/(?:WK|WEEK)\/LIFE$/.exec(s))) {
    return { label, value: null, rank: num(m[1]) * 52 * 20, kind: 'life' };
  }
  if ((m = /^JACKPOT\(\$([\d,.]+K?)\/(?:YR|YEAR)\/(\d+)/.exec(s))) {
    return { label, value: null, rank: K(m[1]) * Number(m[2]), kind: 'jackpot' };
  }
  if (s === 'LIFE' || s.includes('LIFE')) return { label, value: null, rank: 1e9, kind: 'life' };
  if (/FP$|FREE/.test(s)) return { label, value: null, rank: 0, kind: 'free' };
  return { label, value: null, rank: -1, kind: 'other' };
}

/** "12/6/2026 3:33:13 AM" in New York time, the format the app's status line reads. */
export function nyStamp(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true,
  }).formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.month}/${p.day}/${p.year} ${p.hour}:${p.minute}:${p.second} ${p.dayPeriod}`;
}

const BIG = 1000; // a "big prize" is $1,000 or more, or any annuity or life prize

/** Group the dataset's rows into games. rows: [{game_number, game_name, paid, unpaid, total, prize_amount}] */
export function buildSnapshot(rows, { rowsUpdatedAt = null, now = new Date() } = {}) {
  const byGame = new Map();
  for (const r of rows) {
    const id = String(r.game_number ?? '').trim();
    if (!id) continue;
    const total = Number(r.total), rem = Number(r.unpaid), paid = Number(r.paid);
    if (!(total > 0) || !Number.isFinite(rem) || !Number.isFinite(paid)) continue;
    const p = parsePrize(r.prize_amount);
    if (!byGame.has(id)) byGame.set(id, { id, name: String(r.game_name ?? '').trim(), tiers: [] });
    byGame.get(id).tiers.push({ label: p.label, value: p.value, kind: p.kind, rank: p.rank, total, rem: Math.max(0, rem), paid: Math.max(0, paid) });
  }
  const games = [];
  for (const g of byGame.values()) {
    g.tiers.sort((a, b) => b.rank - a.rank);
    const top = g.tiers[0];
    const sum = (f, k) => g.tiers.filter(f).reduce((s, t) => s + t[k], 0);
    const isBig = (t) => (t.value != null && t.value >= BIG) || t.kind === 'annuity' || t.kind === 'life' || t.kind === 'jackpot';
    const prizes_total = sum(() => true, 'total'), prizes_rem = sum(() => true, 'rem');
    const big_total = sum(isBig, 'total'), big_rem = sum(isBig, 'rem');
    games.push({
      id: g.id, name: g.name,
      top_label: top.label, top_kind: top.kind, top_rem: top.rem, top_total: top.total,
      prizes_total, prizes_rem, claimed_pct: prizes_total ? 1 - prizes_rem / prizes_total : 0,
      big_total, big_rem,
      tiers: g.tiers.map(({ rank, ...t }) => t),
    });
  }
  games.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const updated = rowsUpdatedAt ? new Date(rowsUpdatedAt * 1000) : now;
  return {
    generated_at: now.toISOString(),
    state: 'NY',
    mode: 'prizes',
    source_url: SOURCE_PAGE,
    source_updated: nyStamp(updated),
    check_minutes: [30],
    game_count: games.length,
    games,
  };
}

/** Sanity gate before new data replaces the last good file. Returns a reason, or null if fine. */
export function problem(snap, minGames = 10) {
  if (snap.state !== 'NY') return 'wrong state';
  if (!Array.isArray(snap.games) || snap.games.length < minGames) return `only ${snap.games?.length ?? 0} games`;
  if (snap.game_count !== snap.games.length) return 'game_count does not match games';
  for (const g of snap.games) {
    if (!g.id || !g.name || !g.tiers.length) return `game ${g.id ?? '?'} is incomplete`;
    if (g.tiers.some((t) => t.rem > t.total)) return `game ${g.id} has more unpaid than total prizes`;
  }
  return null;
}
