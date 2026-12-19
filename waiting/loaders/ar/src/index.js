// One call: Arkansas Scholarship Lottery public data -> Scratchtastic latest.json shape.
import { loadArkansasRaw } from './ar.js';
import { buildSnapshot } from './model.js';
export { parseListPage, parseGamePage, centralStamp, LIST_URL, listUrl } from './ar.js';
export { deriveGame, buildSnapshot } from './model.js';

export async function loadArkansas(opts = {}) {
  const now = opts.now ?? new Date();
  const { raw, errors, asOf, sourceUrl } = await loadArkansasRaw({ ...opts, now });
  return { snapshot: buildSnapshot({ rawGames: raw, sourceUrl, sourceUpdated: asOf, prev: opts.prev ?? null, now, errors, state: 'AR' }) };
}
