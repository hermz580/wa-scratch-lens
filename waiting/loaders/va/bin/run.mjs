#!/usr/bin/env node
// Run the Virginia loader locally.
//   node bin/run.mjs --out out/va-latest.json                live fetch from valottery.com (list API + game pages)
//   node bin/run.mjs --fixtures ./fixtures --out x.json      offline, from saved pages
//   --prev old.json   previous snapshot (events, tickets/day, days left)
//   --now ISO         clock to use (for repeatable runs)
//   --ended           also keep games past their End Date, told to stop selling, or not for sale
//   --images          put Virginia ticket art URLs in `img`
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadVirginia, PRICE_LIST_URLS, PROMO_LIST_URL } from '../src/index.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const out = opt('--out') ?? 'out/va-latest.json';
const fixtures = opt('--fixtures');
const prevPath = opt('--prev');
const nowArg = opt('--now');

let fetchImpl = fetch;
if (fixtures) {
  // Fixture folder: list-price-N.html and list-promotional.html (browser-rendered
  // Scratcher Search pages), plus NNNN.html per game page.
  const byUrl = new Map();
  PRICE_LIST_URLS.forEach((u) => byUrl.set(u, join(fixtures, `list-price-${u.split('=')[1]}.html`)));
  byUrl.set(PROMO_LIST_URL, join(fixtures, 'list-promotional.html'));
  fetchImpl = async (url) => {
    const m = url.match(/\/scratchers\/(\d+)$/);
    const p = m ? join(fixtures, `${m[1]}.html`) : byUrl.get(url);
    if (!p || !existsSync(p)) return new Response('not in fixtures', { status: 404 });
    return new Response(readFileSync(p, 'utf8'), { status: 200 });
  };
}

const { snapshot } = await loadVirginia({
  fetch: fetchImpl,
  discovery: fixtures ? 'rendered-lists' : 'api',
  delayMs: fixtures ? 0 : 1500,
  includeEnded: args.includes('--ended'),
  hotlinkImages: args.includes('--images'),
  now: nowArg ? new Date(nowArg) : new Date(),
  prev: prevPath ? JSON.parse(readFileSync(prevPath, 'utf8')) : null,
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(snapshot, null, 1));
const ranked = snapshot.games.filter((g) => g.rank);
console.log(`Virginia: ${snapshot.game_count} games (${ranked.length} ranked), as of ${snapshot.source_updated ?? '(no time published)'} -> ${out}`);
if (snapshot.errors.length) console.log('Notes:\n  ' + snapshot.errors.join('\n  '));
for (const g of ranked.slice(0, 5)) console.log(`  #${g.rank} ${g.name} ($${g.cost}) score ${g.score} ${g.verdict}`);
