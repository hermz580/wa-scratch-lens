// One call: Florida public data -> Scratchtastic latest.json shape.
import { loadFloridaRaw } from './fl.js';
import { buildSnapshot } from './model.js';
export { parseTopRemaining, parseGamePage, annuity, LIST_URL, gameUrl } from './fl.js';
export { deriveGame, buildSnapshot } from './model.js';

/** opts.fetch must return rendered HTML (see README "Live mode"). */
export async function loadFlorida(opts = {}) {
  const now = opts.now ?? new Date();
  const { raw, errors, asOf, sourceUrl } = await loadFloridaRaw({ ...opts, now });
  return { snapshot: buildSnapshot({ rawGames: raw, sourceUrl, sourceUpdated: asOf, prev: opts.prev ?? null, now, errors, state: 'FL' }) };
}
