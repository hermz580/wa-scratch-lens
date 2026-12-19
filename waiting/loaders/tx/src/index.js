// One call: Texas public data -> Scratchtastic latest.json shape.
import { loadTexasRaw } from './texas.js';
import { buildSnapshot } from './model.js';
export { parseGamesList, parseDetailsPage, parseCsv, LIST_URL, CSV_URL } from './texas.js';
export { deriveGame, buildSnapshot } from './model.js';

export async function loadTexas(opts = {}) {
  const now = opts.now ?? new Date();
  const { raw, errors, asOf, cache, sourceUrl } = await loadTexasRaw({ ...opts, now });
  const snapshot = buildSnapshot({ rawGames: raw, sourceUrl, sourceUpdated: asOf, prev: opts.prev ?? null, now, errors, state: 'TX' });
  return { snapshot, cache };
}
