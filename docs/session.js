/* Exact session outcomes for buying n tickets of one game.
 *
 * Replaces the old 3,000-run Monte Carlo. Every probability here is computed
 * exactly by convolving the per-ticket prize distribution n times, so:
 *   - results never change between page loads,
 *   - a rare prize is never reported as "not observed" (its mass is kept),
 *   - prizes with an unknown cash value are tracked as their own outcome
 *     instead of being silently counted as $0.
 *
 * Model assumption (stated in the UI): each ticket is an independent draw with
 * the given per-ticket probabilities. That is an approximation of a finite,
 * unknown pool of unsold tickets, not a measurement of it.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ScratchSession = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  const MAX_TICKETS = 500;          // exact work stays well under ~50 ms
  const WORK_BUDGET = 4e7;          // n × cap × tiers multiply-adds
  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };

  /**
   * @param {{p:number, value:number|null}[]} tiers per-ticket probabilities
   * @param {number} price ticket price in dollars
   * @param {number} n tickets bought (integer, 0..MAX_TICKETS)
   */
  function exactSession(tiers, price, n) {
    if (!(price > 0) || !Number.isInteger(n) || n < 0 || n > MAX_TICKETS || !Array.isArray(tiers)) {
      throw new RangeError('Invalid session inputs');
    }
    const known = [], toCents = x => Math.round(x * 100);
    let pUnknown = 0, pAny = 0, meanKnown = 0;
    for (const t of tiers) {
      if (!(t.p >= 0) || t.p > 1) throw new RangeError('Invalid probability');
      if (!t.p) continue;
      pAny += t.p;
      if (t.value == null) { pUnknown += t.p; continue; }
      if (!(t.value >= 0)) throw new RangeError('Invalid prize value');
      known.push({p: t.p, cents: toCents(t.value)});
      meanKnown += t.p * t.value;
    }
    if (pAny > 1 + 1e-9) throw new RangeError('Prize probabilities exceed one');
    const pLose = Math.max(0, 1 - pAny);

    // Work in the largest money unit that divides the price and every prize.
    const unit = known.reduce((g, k) => k.cents ? gcd(g, k.cents) : g, toCents(price));
    const step = known.map(k => ({p: k.p, u: k.cents / unit}));
    const spentU = n * toCents(price) / unit;
    // Track exact totals up to 5× the spend; everything above is one bucket.
    let cap = 5 * spentU, bigExact = true;
    if (n * cap * (step.length + 1) > WORK_BUDGET) {
      cap = Math.max(spentU + 1, Math.floor(WORK_BUDGET / (n * (step.length + 1))));
      bigExact = cap >= 5 * spentU;
    }
    const size = cap + 1;

    // A: sessions with no unknown-value prize so far. B: at least one.
    let A = new Float64Array(size), B = new Float64Array(size);
    A[0] = 1;
    for (let i = 0; i < n; i++) {
      const nA = new Float64Array(size), nB = new Float64Array(size);
      for (let j = 0; j < size; j++) {
        const a = A[j], b = B[j];
        if (!a && !b) continue;
        nA[j] += a * pLose;
        nB[j] += b * (pLose + pUnknown) + a * pUnknown;
        for (const s of step) {
          const k = Math.min(cap, j + s.u);
          nA[k] += a * s.p;
          nB[k] += b * s.p;
        }
      }
      A = nA; B = nB;
    }

    const sum = (arr, lo, hi) => { let s = 0; for (let j = lo; j <= hi && j < size; j++) s += arr[j]; return s; };
    const bigU = 5 * spentU;
    const res = {
      n, spent: n * price, exact: true, model: 'independent',
      nothing: A[0],
      some: n ? sum(A, 1, spentU - 1) : 0,
      back: n ? (spentU < size ? A[spentU] : 0) : 0,
      ahead: n ? sum(A, spentU + 1, cap) : 0,
      unknown: sum(B, 0, cap),                 // got ≥1 prize whose cash value is unknown
      mean: n * meanKnown,
      meanIsFloor: pUnknown > 0,
      big: n && bigExact ? sum(A, bigU, cap) + sum(B, bigU, cap) : null,
    };
    res.even = res.back + res.ahead;
    // "Ahead" can only be bounded when unknown prizes exist: they might be worth a lot.
    res.aheadHigh = res.ahead + res.unknown;

    // Cash quantiles over all sessions (unknown prizes contribute $0 cash).
    const cdf = q => {
      let acc = 0;
      for (let j = 0; j < size; j++) { acc += A[j] + B[j]; if (acc >= q - 1e-12) return {value: j * unit / 100, atLeast: j === cap && cap > 0}; }
      return {value: cap * unit / 100, atLeast: true};
    };
    const p10 = cdf(0.1), med = cdf(0.5), p90 = cdf(0.9);
    Object.assign(res, {p10: p10.value, median: med.value, p90: p90.value, p90AtLeast: p90.atLeast});
    return res;
  }

  /** At least one success in n independent tries. */
  function atLeastOne(p, n) { return n && p ? -Math.expm1(n * Math.log1p(-p)) : 0; }

  return {exactSession, atLeastOne, MAX_TICKETS};
});
