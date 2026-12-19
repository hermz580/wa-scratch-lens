// One call: California public data -> Scratchtastic latest.json shape.
// Not built: calottery.com refuses ordinary requests (see DATA_REPORT.md). Always throws.
import { loadCaliforniaRaw } from './ca.js';
import { buildSnapshot } from './model.js';
export { LIST_URL, gameUrl, SourceBlockedError } from './ca.js';
export { deriveGame, buildSnapshot } from './model.js';

export async function loadCalifornia(opts = {}) {
  const now = opts.now ?? new Date();
  const { raw, errors, asOf, sourceUrl } = await loadCaliforniaRaw({ ...opts, now });
  return { snapshot: buildSnapshot({ rawGames: raw, sourceUrl, sourceUpdated: asOf, prev: opts.prev ?? null, now, errors, state: 'CA' }) };
}
