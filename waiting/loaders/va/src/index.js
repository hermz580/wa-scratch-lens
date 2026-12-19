// One call: Virginia public data -> Scratchtastic latest.json shape.
import { loadVirginiaRaw } from './va.js';
import { buildSnapshot } from './model.js';
export { parseTileList, parseApiPage, parseGamePage, LIST_URL, API_URL, PRICE_LIST_URLS, PROMO_LIST_URL, gameUrl } from './va.js';
export { deriveGame, buildSnapshot } from './model.js';

export async function loadVirginia(opts = {}) {
  const now = opts.now ?? new Date();
  const { raw, errors, asOf, sourceUrl } = await loadVirginiaRaw({ ...opts, now });
  return { snapshot: buildSnapshot({ rawGames: raw, sourceUrl, sourceUpdated: asOf, prev: opts.prev ?? null, now, errors, state: 'VA' }) };
}
