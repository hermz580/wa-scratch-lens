// One call: New Mexico public data -> Scratchtastic latest.json shape.
import { loadNewMexicoRaw } from './nm.js';
import { buildSnapshot } from './model.js';
export { parseScratchersPage, LIST_URL } from './nm.js';
export { deriveGame, buildSnapshot } from './model.js';

export async function loadNewMexico(opts = {}) {
  const now = opts.now ?? new Date();
  const { raw, errors, asOf, sourceUrl } = await loadNewMexicoRaw({ ...opts, now });
  return { snapshot: buildSnapshot({ rawGames: raw, sourceUrl, sourceUpdated: asOf, prev: opts.prev ?? null, now, errors, state: 'NM' }) };
}
