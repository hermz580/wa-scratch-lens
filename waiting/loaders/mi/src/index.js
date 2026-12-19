// One call: Michigan public data -> Scratchtastic latest.json shape.
import { loadMichiganRaw } from './mi.js';
import { buildSnapshot } from './model.js';
export { parsePrizesRemaining, parseGamePage, LIST_URL, gameUrl, altGameUrl } from './mi.js';
export { deriveGame, buildSnapshot } from './model.js';

export async function loadMichigan(opts = {}) {
  const now = opts.now ?? new Date();
  const { raw, errors, asOf, sourceUrl } = await loadMichiganRaw({ ...opts, now });
  return { snapshot: buildSnapshot({ rawGames: raw, sourceUrl, sourceUpdated: asOf, prev: opts.prev ?? null, now, errors, state: 'MI' }) };
}
