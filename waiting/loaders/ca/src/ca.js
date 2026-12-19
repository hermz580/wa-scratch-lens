// California Lottery source for Scratchtastic: NOT BUILT (source refused).
//
// On Dec 10, 2026 www.calottery.com answered HTTP 403 Forbidden to ordinary
// requests for both the Scratchers list and a game page. The only way past it
// was a "stealth" proxy, which is going around the site's refusal, so no pages
// were saved and no parser was written. See DATA_REPORT.md.
//
// This file keeps the addresses and the loader's place in the pattern, and
// fails loudly instead of returning made-up data. When California gives
// permission or an official feed, write parseList()/parseGamePage() against
// real saved pages, the same way the South Carolina and Florida loaders do.

export const BASE = 'https://www.calottery.com';
export const LIST_URL = BASE + '/scratchers'; // game cards + "Top Prizes Remaining" + "End of Game Info"
export const gameUrl = (price, slug) => `${BASE}/scratchers/$${price}/${slug}`; // e.g. /scratchers/$20/fire--ice-1758

export class SourceBlockedError extends Error {}

/**
 * Tries the list page once and stops. Never returns games.
 * opts.fetch  fetch implementation (global fetch by default)
 */
export async function loadCaliforniaRaw(opts = {}) {
  const f = opts.fetch ?? fetch;
  const r = await f(LIST_URL, { headers: { 'User-Agent': 'Scratchtastic-data-loader (public scratch ticket data)', Accept: 'text/html,*/*' } });
  if (r.status === 401 || r.status === 403 || r.status === 429) {
    throw new SourceBlockedError(`calottery.com refused the request (HTTP ${r.status}). Do not route around it; ask the California Lottery for access or a feed.`);
  }
  if (!r.ok) throw new Error(`${LIST_URL} -> HTTP ${r.status}`);
  throw new Error("California parser not written: no page could be read without going around the site's refusal, so there are no fixtures to build it against. See DATA_REPORT.md.");
}
