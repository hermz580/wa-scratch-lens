// One call: North Carolina public data -> Scratchtastic latest.json shape.
import { loadNorthCarolinaRaw } from './nc.js';
import { buildSnapshot } from './model.js';
export { parsePrizesRemaining, LIST_URL } from './nc.js';
export { deriveGame, buildSnapshot } from './model.js';

export async function loadNorthCarolina(opts = {}) {
  const now = opts.now ?? new Date();
  const { raw, errors, asOf, sourceUrl } = await loadNorthCarolinaRaw({ ...opts, now });
  return { snapshot: buildSnapshot({ rawGames: raw, sourceUrl, sourceUpdated: asOf, prev: opts.prev ?? null, now, errors, state: 'NC' }) };
}
