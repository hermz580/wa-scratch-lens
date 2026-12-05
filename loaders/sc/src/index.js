// One call: South Carolina public data -> Scratchtastic latest.json shape.
import { loadSouthCarolinaRaw } from './sc.js';
import { buildSnapshot } from './model.js';
export { parsePrizesRemaining, parseGamePage, LIST_URL, gameUrl } from './sc.js';
export { deriveGame, buildSnapshot } from './model.js';

export async function loadSouthCarolina(opts = {}) {
  const now = opts.now ?? new Date();
  const { raw, errors, asOf, sourceUrl } = await loadSouthCarolinaRaw({ ...opts, now });
  return { snapshot: buildSnapshot({ rawGames: raw, sourceUrl, sourceUpdated: asOf, prev: opts.prev ?? null, now, errors, state: 'SC' }) };
}
