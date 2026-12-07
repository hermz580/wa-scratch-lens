// Scratchtastic game model: turns raw prize tiers into the exact game shape
// that data/latest.json uses for Washington today (rtp, drift, richness,
// score, verdict, reasons, events...). State-agnostic, so every new state
// loader only has to produce "raw games" and hand them to buildSnapshot().
//
// Formulas were reverse-engineered from the live Washington latest.json
// (59 games, Dec 3 2026) and reproduce its score, verdict, parts, rtp,
// richness and probabilities exactly. See test/check-wa.mjs.

/** Round to 6 significant figures, like the Washington pipeline does. */
export function sig6(x) {
  if (x === null || x === undefined || !Number.isFinite(x)) return x ?? null;
  if (x === 0) return 0;
  return Number(x.toPrecision(6));
}
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const round3 = (x) => Math.round(x * 1000) / 1000;

export function moneyLabel(v) {
  if (v === null || v === undefined) return null;
  const whole = Math.round(v) === v;
  return '$' + v.toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
}

/**
 * Raw game (what a state loader produces):
 * { id, name, cost, odds, tickets_printed?, img?, source_updated,
 *   tiers: [{ label, value (number|null for non-cash), total, rem }],  // top prize first
 *   extra?: {...state-specific fields, kept under the game's "extra" key} }
 */
export function deriveGame(raw) {
  const T = raw.tiers;
  const cost = raw.cost;
  const st = T.reduce((a, t) => a + t.total, 0);
  const sr = T.reduce((a, t) => a + t.rem, 0);

  // Washington estimates tickets printed as odds x total winners, rounded to 10.
  // If a state states its print run (Texas does), we keep that instead.
  const printedEst = raw.odds ? Math.round((raw.odds * st) / 10) * 10 : null;
  const printed = raw.tickets_printed ?? printedEst;
  const soldPct = st ? 1 - sr / st : 0; // share of winning prizes already claimed
  const er = Math.round(printed * (1 - soldPct)); // est. tickets left
  const unknown = T.filter((t) => t.value === null).map((t) => t.label);

  // Cross-check for tickets left, from the small cash tiers only (prizes worth no more than
  // the ticket). They are cashed quickly, so their unclaimed share tracks sales better than
  // the all-tier share. Display range only: the score still uses the all-tier estimate.
  const small = T.filter((t) => t.value !== null && t.value <= cost);
  const smallTot = small.reduce((a, t) => a + t.total, 0);
  const smallRem = small.reduce((a, t) => a + t.rem, 0);
  const erSmall = smallTot > 0 && printed ? Math.round(printed * smallRem / smallTot) : null;
  const erPair = erSmall === null ? [er] : [er, erSmall];
  // A free ticket pays a ticket's price when played: count it at face value, as a labeled assumption.
  const freeRem = T.filter((t) => t.value === null && /free\s+ticket/i.test(t.label)).reduce((a, t) => a + t.rem, 0);

  const valRem = T.reduce((a, t) => a + (t.value ?? 0) * t.rem, 0);
  const valTot = T.reduce((a, t) => a + (t.value ?? 0) * t.total, 0);
  const rtp = er > 0 ? valRem / (er * cost) : 0;
  const launchRtp = printed > 0 ? valTot / (printed * cost) : 0;
  const drift = rtp - launchRtp;

  // "Richness": share of the top three tiers still in the pool vs at launch (counts).
  const top3 = T.slice(0, 3);
  const b_rem = top3.reduce((a, t) => a + t.rem, 0);
  const b_tot = top3.reduce((a, t) => a + t.total, 0);
  const richness = sr > 0 && b_tot > 0 ? (b_rem / sr) / (b_tot / st) : 0;

  const top = T[0];
  const p = (n) => (er > 0 ? n / er : 0);
  const pAny = p(sr);
  const rtpWithFree = er > 0 && freeRem > 0 ? (valRem + freeRem * cost) / (er * cost) : null;
  const topRem = top?.rem ?? 0;
  const topRange = er > 0 && topRem >= 1 && topRem <= 3 ? [Math.round(er / (topRem + 1)), Math.round(er / Math.max(topRem - 1, 0.5))] : null;
  const pProfit = p(T.filter((t) => t.value !== null && t.value > cost).reduce((a, t) => a + t.rem, 0));

  // Parts and score use the 6-significant-figure values, as the source does.
  const vPart = clamp01((sig6(rtp) - 0.55) / 0.3);
  const dPart = clamp01(0.5 + sig6(drift) * 12.5);
  const rPart = clamp01(0.5 + (sig6(richness) - 1) * 1.25);
  const parts = { value: round3(vPart), drift: round3(dPart), richness: round3(rPart) };
  let rawScore = 100 * (0.45 * vPart + 0.30 * dPart + 0.25 * rPart);
  // No top prize left on the report: Washington scales the score by 0.55.
  if ((T[0]?.rem ?? 0) === 0) rawScore *= 0.55;
  const score = Math.round(rawScore);
  const verdict = score >= 70 ? 'best' : score >= 55 ? 'good' : score >= 40 ? 'fair' : 'skip';

  const g = {
    id: raw.id,
    name: raw.name,
    cost,
    img: raw.img ?? null,
    odds: raw.odds,
    printed,
    sold_pct: sig6(soldPct),
    est_remaining: er,
    est_remaining_low: Math.min(...erPair),
    est_remaining_high: Math.max(...erPair),
    p_any_is_published: true,
    rtp_with_free: sig6(rtpWithFree),
    free_ticket_assumed_value: rtpWithFree === null ? null : cost,
    top_one_in_range: topRange,
    rtp: sig6(rtp),
    launch_rtp: sig6(launchRtp),
    drift: sig6(drift),
    rtp_is_floor: unknown.length > 0,
    rtp_is_approx: raw.tickets_printed == null && raw.odds == null,
    unknown_prizes: unknown,
    richness: sig6(richness),
    top_label: top?.label ?? null,
    top_value: top?.value ?? null,
    top_rem: top?.rem ?? 0,
    top_total: top?.total ?? 0,
    p_any: sig6(pAny),
    p_profit: sig6(pProfit),
    p_top: sig6(p(top?.rem ?? 0)),
    top_one_in: top && top.rem > 0 ? sig6(er / top.rem) : null,
    tiers: T.map((t) => ({ label: t.label, value: t.value, total: t.total, rem: t.rem, p: sig6(p(t.rem)) })),
    source_updated: raw.source_updated,
    score,
    verdict,
    reasons: [],
    parts,
    tickets_per_day: null,
    days_left: null,
    first_seen: null,
    is_new: false,
    rank: null,
  };
  g.reasons = reasonsFor(g);
  if (raw.extra) g.extra = raw.extra;
  return g;
}

/** Plain-language reasons, same wording and thresholds as Washington. */
export function reasonsFor(g) {
  const r = [];
  r.push(`Modeled cash return: ${g.rtp_is_floor ? 'at least' : 'about'} ${Math.round(g.rtp * 100)}¢ per $1 (long-run average)`);
  if (g.drift >= 0.015) r.push(`Remaining pool is richer than at launch (+${(g.drift * 100).toFixed(1)} pts)`);
  else if (g.drift <= -0.015) r.push(`Remaining pool is weaker than at launch (${(g.drift * 100).toFixed(1)} pts)`);
  if (g.richness >= 1.1) r.push(`Big prizes over-represented: ${g.richness.toFixed(2)}× their fair share`);
  else if (g.richness > 0 && g.richness < 0.8) r.push(`Big prizes under-represented: ${g.richness.toFixed(2)}× their fair share`);
  if (g.top_rem === 1) r.push('Report shows 1 unclaimed top prize; it may already be sold');
  else if (g.top_rem === 0) r.push('Report shows 0 unclaimed top prizes; live inventory is unknown');
  if (g.sold_pct >= 0.9) r.push(`${Math.round(g.sold_pct * 100)}% of winning prizes reported claimed; ticket sales are unknown`);
  if (g.rtp_is_floor) r.push('Includes non-cash prizes not counted in the return');
  return r;
}

const DAY = 86400000;

/**
 * Builds the full latest.json-shaped snapshot.
 * prev: the previous snapshot (same shape) or null — used for first_seen,
 * tickets_per_day / days_left and the events feed, exactly like Washington.
 */
export function buildSnapshot({ rawGames, sourceUrl, sourceUpdated, prev = null, now = new Date(), errors = [], state }) {
  const nowIso = now.toISOString().replace(/\.\d{3}Z$/, '+00:00');
  const prevById = new Map((prev?.games ?? []).map((g) => [g.id, g]));
  const events = [];
  const games = rawGames.map(deriveGame);

  for (const g of games) {
    const old = prevById.get(g.id);
    // first_seen: a state's own start date wins; otherwise first time we saw it.
    g.first_seen = g.extra?.start_date_iso ?? old?.first_seen ?? (prev ? nowIso : null);
    g.is_new = !!g.first_seen && now - new Date(g.first_seen) <= 30 * DAY && now >= new Date(g.first_seen);

    if (old && prev?.generated_at) {
      const days = (now - new Date(prev.generated_at)) / DAY;
      const sold = (old.est_remaining ?? 0) - g.est_remaining;
      if (days > 0.5 && sold >= 0) {
        // Smooth with the old rate so one noisy day doesn't swing it.
        const today = sold / days;
        g.tickets_per_day = Math.round(old.tickets_per_day ? 0.5 * old.tickets_per_day + 0.5 * today : today);
      } else g.tickets_per_day = old.tickets_per_day ?? null;
      g.days_left = g.tickets_per_day > 0 ? Math.round(g.est_remaining / g.tickets_per_day) : null;

      const claimed = (old.top_rem ?? 0) - g.top_rem;
      if (claimed > 0) {
        events.push({
          t: nowIso, kind: g.top_rem === 0 ? 'top_gone' : 'top_claimed', id: g.id, name: g.name, cost: g.cost,
          message: `${claimed} top prize${claimed > 1 ? 's' : ''} (${g.top_label}) claimed — ${g.top_rem} of ${g.top_total} left`,
        });
      }
    } else if (prev && !old) {
      events.push({ t: nowIso, kind: 'new_game', id: g.id, name: g.name, cost: g.cost,
        message: `New ${moneyLabel(g.cost)} ticket: ${g.name} — top prize ${g.top_label}` });
    }
  }
  if (prev) {
    const ids = new Set(games.map((g) => g.id));
    for (const old of prev.games) if (!ids.has(old.id)) {
      events.push({ t: nowIso, kind: 'retired', id: old.id, name: old.name, cost: old.cost,
        message: `${old.name} was removed from the active list` });
    }
  }

  // Rank games that are on sale; games whose sales start later stay unranked.
  const onSale = games.filter((g) => !g.extra?.upcoming).sort((a, b) => b.score - a.score);
  onSale.forEach((g, i) => { g.rank = i + 1; });
  games.sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || b.cost - a.cost);

  return {
    generated_at: nowIso,
    state,
    source_url: sourceUrl,
    source_updated: sourceUpdated,
    check_minutes: [30],
    game_count: games.length,
    errors,
    games,
    events: [...events, ...(prev?.events ?? [])].slice(0, 40),
  };
}
