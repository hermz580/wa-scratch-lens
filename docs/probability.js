/* Pure educational probability utilities. Inputs are hypothetical unless a caller
   explicitly supplies a named, dated source. No rounded odds are exact inventory. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ScratchProbability = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  const valid = x => Number.isFinite(x) && x >= 0;
  function categories(tiers, price) {
    if (!valid(price) || price <= 0 || !Array.isArray(tiers)) throw new RangeError('Valid price and tiers required');
    const result = {any: 0, breakEven: 0, profit: 0, lossPrize: 0, unknown: 0, expectedPayout: 0, expectedNet: null};
    for (const tier of tiers) {
      if (!valid(tier.p) || tier.p > 1) throw new RangeError('Invalid probability');
      result.any += tier.p;
      if (tier.value == null) { result.unknown += tier.p; continue; }
      if (!valid(tier.value)) throw new RangeError('Invalid prize value');
      result.expectedPayout += tier.p * tier.value;
      if (tier.value > price) result.profit += tier.p;
      else if (tier.value === price) result.breakEven += tier.p;
      else result.lossPrize += tier.p;
    }
    if (result.any > 1 + 1e-8) throw new RangeError('Prize probabilities exceed one');
    result.expectedNet = result.unknown ? null : result.expectedPayout - price;
    return result;
  }
  function independentAtLeastOne(p, draws) {
    if (!valid(p) || p > 1 || !Number.isInteger(draws) || draws < 0) throw new RangeError('Invalid model inputs');
    return -Math.expm1(draws * Math.log1p(-p));
  }
  function finiteAtLeastOne(winners, population, draws) {
    if (![winners, population, draws].every(Number.isInteger) || winners < 0 || population < 0 || draws < 0 || winners > population || draws > population) throw new RangeError('Invalid finite pool');
    if (!draws || !winners) return 0;
    let none = 1;
    for (let i = 0; i < draws; i++) none *= (population - winners - i) / (population - i);
    return 1 - Math.max(0, none);
  }
  // Exact binomial session for a two-outcome teaching example.
  function simpleSession(p, draws, ticketPrice, prize) {
    if (!valid(ticketPrice) || ticketPrice <= 0 || !valid(prize) || !Number.isInteger(draws) || draws < 0 || draws > 500 || !valid(p) || p > 1) throw new RangeError('Invalid session inputs');
    let distribution = [1];
    for (let i = 0; i < draws; i++) {
      const next = Array(i + 2).fill(0);
      distribution.forEach((mass, k) => { next[k] += mass * (1 - p); next[k + 1] += mass * p; });
      distribution = next;
    }
    const spent = draws * ticketPrice;
    return {
      any: 1 - distribution[0],
      breakEven: distribution.reduce((s, mass, wins) => s + (wins * prize === spent ? mass : 0), 0),
      profit: distribution.reduce((s, mass, wins) => s + (wins * prize > spent ? mass : 0), 0),
      expectedNet: draws * (p * prize - ticketPrice),
      distribution
    };
  }
  // Full prize-ladder sessions live in session.js (exactSession): one engine, bounded work.
  return {categories, independentAtLeastOne, finiteAtLeastOne, simpleSession};
});
