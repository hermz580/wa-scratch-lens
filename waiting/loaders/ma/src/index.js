import { loadMassachusettsRaw } from './ma.js';
import { buildSnapshot } from './model.js';

export { parseGameList, parsePrizes, parseGamePage, prizeValue, pickGames, LIST_URL, prizesUrl, gameUrl } from './ma.js';
export { deriveGame, buildSnapshot } from './model.js';

/** loadMassachusetts({ fetch, prev, now, ... }) -> { snapshot } in Scratchtastic's latest.json shape. */
export async function loadMassachusetts(opts = {}) {
  const now = opts.now ?? new Date();
  const { raw, errors, asOf, sourceUrl } = await loadMassachusettsRaw({ ...opts, now });
  return { snapshot: buildSnapshot({ rawGames: raw, sourceUrl, sourceUpdated: asOf, prev: opts.prev ?? null, now, errors, state: 'MA' }) };
}
