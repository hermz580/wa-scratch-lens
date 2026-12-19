#!/usr/bin/env node
// Run the Arkansas loader locally.
//   node bin/run.mjs --out out/ar-latest.json                live fetch from myarkansaslottery.com
//   node bin/run.mjs --fixtures ./fixtures --out x.json      offline, from saved pages
//   --prev old.json   previous snapshot (events, tickets/day, days left)
//   --now ISO         clock to use (offline runs; also the "as of" time, since the site gives none)
//   --ended           keep games whose Last Sell Date has passed
//   --images          put Arkansas ticket art URLs in `img`
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadArkansas, parseListPage, listUrl } from '../src/index.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const out = opt('--out') ?? 'out/ar-latest.json';
const fixtures = opt('--fixtures');
const prevPath = opt('--prev');
const nowArg = opt('--now');

/** Fixture file name for a game page: the URL's last segment, non [A-Za-z0-9-] -> "_". */
export const fixtureName = (url) => url.split('/').pop().replace(/[^A-Za-z0-9-]/g, '_') + '.html';

let fetchImpl = fetch;
if (fixtures) {
  // Fixture folder: list-<n>.html (n = 0..), games/<slug>.html.
  const byUrl = new Map();
  for (const f of readdirSync(fixtures).filter((n) => /^list-\d+\.html$/.test(n))) {
    const n = +f.match(/\d+/)[0];
    byUrl.set(listUrl(n), join(fixtures, f));
    for (const g of parseListPage(readFileSync(join(fixtures, f), 'utf8')).games) byUrl.set(g.game_url, join(fixtures, 'games', fixtureName(g.game_url)));
  }
  fetchImpl = async (url) => {
    const p = byUrl.get(url);
    if (!p || !existsSync(p)) return new Response('not in fixtures', { status: 404 });
    return new Response(readFileSync(p, 'utf8'), { status: 200 });
  };
}

const { snapshot } = await loadArkansas({
  fetch: fetchImpl,
  delayMs: fixtures ? 0 : 1500,
  includeEnded: args.includes('--ended'),
  hotlinkImages: args.includes('--images'),
  now: nowArg ? new Date(nowArg) : new Date(),
  prev: prevPath ? JSON.parse(readFileSync(prevPath, 'utf8')) : null,
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(snapshot, null, 1));
const ranked = snapshot.games.filter((g) => g.rank);
console.log(`Arkansas: ${snapshot.game_count} games (${ranked.length} ranked), read ${snapshot.source_updated} Central -> ${out}`);
if (snapshot.errors.length) console.log('Notes:\n  ' + snapshot.errors.join('\n  '));
for (const g of ranked.slice(0, 5)) console.log(`  #${g.rank} ${g.name} ($${g.cost}) score ${g.score} ${g.verdict}`);
