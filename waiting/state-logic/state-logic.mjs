// Scratchtastic state logic: the extra rules some states' data needs before the app shows it.
// Runs after a state loader, on its snapshot. Washington, SC and NM don't need it.
//   node state-logic.mjs in.json out.json
// Rules (each only fires when the state's data calls for it):
//  1. Annuity at cash value: when the state publishes a lump-sum / cash option (VA, NJ, IN),
//     the return uses that instead of the nominal total. Nominal stays in extra.
//  2. Thin pool guard: when most prizes are claimed, unclaimed big prizes (often sold, not yet cashed)
//     make the modeled return look huge (MA showed 210%). If 85%+ of prizes are claimed and the
//     return is over 100% or 15+ points over launch, the score is capped at 54 ("fair") and a reason says why.
//  3. Free-ticket tiers with their own face value (NJ "FREE $30 TICKET"): rtp_with_free uses each
//     tier's face value, for the app's "up to" line. The main return still counts them as $0.
//  4. Estimated lower tiers (IN): a reason line says which counts are estimates.
//  5. Closing games: a reason line with the last day to sell when the state gives one.
//  6. No state update time (FL, VA): source_updated becomes the read time in the app's format.
import { readFileSync, writeFileSync } from 'node:fs';
import { deriveGame } from './model.js';

const money = (v) => '$' + Math.round(v).toLocaleString('en-US');
function appTime(iso, zone) {
  const d = new Date(iso);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.month}/${p.day}/${p.year} ${p.hour}:${p.minute} ${p.dayPeriod}`;
}
const ZONES = { FL: 'America/New_York', VA: 'America/New_York', MA: 'America/New_York', NJ: 'America/New_York', MI: 'America/Detroit', IN: 'America/Indiana/Indianapolis', AR: 'America/Chicago', TX: 'America/Chicago' };

function cashOptions(g) {
  const ex = g.extra || {}, out = [];
  if (ex.annuity && (ex.annuity.cash_value || ex.annuity.lump_sum)) out.push({ nominal: ex.annuity.nominal ?? ex.annuity.prize, cash: ex.annuity.cash_value ?? ex.annuity.lump_sum });
  for (const a of ex.annuities || []) if (a.cash_option && a.value_used) out.push({ nominal: a.value_used, cash: a.cash_option });
  return out;
}

export function applyStateLogic(snap) {
  const zone = ZONES[snap.state] || 'America/New_York';
  const notes = [];
  if (!snap.source_updated) {
    const read = snap.games[0]?.extra?.read_at || snap.generated_at;
    snap.source_updated = appTime(read, zone);
    snap.source_updated_is_read_time = true;
    notes.push('no state update time: read time used');
  }
  snap.games = snap.games.map((g) => {
    const cash = cashOptions(g);
    const tiers = g.tiers.map((t) => {
      const c = cash.find((o) => t.value != null && Number(o.nominal) === t.value);
      return c ? { ...t, value: c.cash, nominal_value: t.value } : { ...t };
    });
    const raw = { id: g.id, name: g.name, cost: g.cost, odds: g.odds, tickets_printed: g.printed, img: g.img, source_updated: g.source_updated || snap.source_updated, tiers, extra: g.extra };
    const n = deriveGame(raw);
    for (const k of ['tickets_per_day', 'days_left', 'first_seen', 'is_new']) n[k] = g[k];
    n.tiers.forEach((t, i) => { if (tiers[i].nominal_value) t.nominal_value = tiers[i].nominal_value; });
    const extraReasons = [];
    if (cash.length && n.tiers.some((t) => t.nominal_value)) extraReasons.push('Annuity prizes counted at their published cash value, not the advertised total');
    const thin = n.sold_pct >= 0.85 && (n.rtp > 1 || n.drift > 0.15);
    if (thin) {
      n.score = Math.min(n.score, 54); n.verdict = n.score >= 40 ? 'fair' : 'skip'; n.thin_pool = true;
      extraReasons.push(`${Math.round(n.sold_pct * 100)}% of prizes claimed: big unclaimed prizes may already be sold, so this game isn't ranked high`);
    }
    const free = g.extra?.free_tickets;
    if (free?.length && n.est_remaining > 0) {
      const known = n.tiers.reduce((s, t) => s + (t.value ?? 0) * t.rem, 0);
      const freeVal = n.tiers.reduce((s, t) => { const f = free.find((x) => x.label === t.label); return s + (f ? f.face_value * t.rem : 0); }, 0);
      n.rtp_with_free = Number(((known + freeVal) / (n.est_remaining * n.cost)).toPrecision(6));
    }
    if (g.extra?.estimated_tiers?.length) extraReasons.push(`Unclaimed counts for ${g.extra.estimated_tiers.join(', ')} prizes are estimated; the state shows only bigger prizes`);
    const last = g.extra?.last_sell || g.extra?.end_date || g.extra?.close_date;
    if (last && (g.extra?.ending || g.extra?.closing_soon || g.extra?.expiring)) extraReasons.push(`Stops selling ${last}`);
    n.reasons = [...n.reasons, ...extraReasons];
    return n;
  });
  const onSale = snap.games.filter((g) => !g.extra?.upcoming).sort((a, b) => b.score - a.score);
  snap.games.forEach((g) => { g.rank = null; });
  onSale.forEach((g, i) => { g.rank = i + 1; });
  snap.games.sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || b.cost - a.cost);
  snap.state_logic = { applied: true, notes };
  return snap;
}

if (process.argv[1]?.endsWith('state-logic.mjs') && process.argv[3]) {
  const snap = applyStateLogic(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  writeFileSync(process.argv[3], JSON.stringify(snap));
  const top = snap.games.slice(0, 3).map((g) => `${g.name} ${g.score}`).join(' | ');
  console.log(`${snap.state}: ${snap.game_count} games, thin ${snap.games.filter((g) => g.thin_pool).length}, cash-valued ${snap.games.filter((g) => g.tiers.some((t) => t.nominal_value)).length} · top: ${top}`);
}
