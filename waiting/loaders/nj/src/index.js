import { loadNewJerseyRaw } from './nj.js';
import { buildSnapshot } from './model.js';

export { parseActiveList, parseGamePage, parseGameList, parseGameJson, prizeValue, tabFor, LIST_URL, ACTIVE_URL, gameApiUrl, pageUrl } from './nj.js';
export { deriveGame, buildSnapshot } from './model.js';

/** loadNewJersey({ fetch, prev, now, ... }) -> { snapshot } in Scratchtastic's latest.json shape. */
export async function loadNewJersey(opts = {}) {
  const now = opts.now ?? new Date();
  const { raw, errors, asOf, sourceUrl } = await loadNewJerseyRaw({ ...opts, now });
  return { snapshot: buildSnapshot({ rawGames: raw, sourceUrl, sourceUpdated: asOf, prev: opts.prev ?? null, now, errors, state: 'NJ' }) };
}
