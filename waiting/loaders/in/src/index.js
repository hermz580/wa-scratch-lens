// One call: Indiana (Hoosier Lottery) public data -> Scratchtastic latest.json shape.
import { loadIndianaRaw } from './in.js';
import { buildSnapshot } from './model.js';
export { parseList, parseStats, parseGamePage, parseRulesText, mergeTiers, estimateRemaining, LIST_URL, STATS_URL } from './in.js';
export { RULES } from './in-rules.js';
export { deriveGame, buildSnapshot } from './model.js';

export async function loadIndiana(opts = {}) {
  const now = opts.now ?? new Date();
  const { raw, errors, asOf, sourceUrl, incomplete } = await loadIndianaRaw({ ...opts, now });
  const snapshot = buildSnapshot({ rawGames: raw, sourceUrl, sourceUpdated: asOf, prev: opts.prev ?? null, now, errors, state: 'IN' });
  return { snapshot, incomplete };
}
