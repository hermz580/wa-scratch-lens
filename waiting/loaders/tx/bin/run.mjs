#!/usr/bin/env node
// Run the Texas loader locally.
//   node bin/run.mjs --out out/texas-latest.json            live fetch from texaslottery.com
//   node bin/run.mjs --fixtures ./fixtures --out x.json      offline, from saved pages
//   --prev old.json   previous snapshot (events, tickets/day, days left)
//   --no-csv          skip the All Levels CSV, use details pages only
//   --images          put Texas ticket art URLs in `img` (only once TDLR permits it)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadTexas, parseGamesList, LIST_URL, CSV_URL } from '../src/index.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const out = opt('--out') ?? 'out/texas-latest.json';
const fixtures = opt('--fixtures');
const prevPath = opt('--prev');
const cachePath = opt('--cache') ?? join(dirname(out), 'texas-cache.json');

let fetchImpl = fetch;
if (fixtures) {
  // Fixture folder: all.html, optional scratchoff.csv, and <game number>.html per details page.
  const listHtml = readFileSync(join(fixtures, 'all.html'), 'utf8');
  const byUrl = new Map(parseGamesList(listHtml).games.map((g) => [g.details_url, join(fixtures, `${g.id}.html`)]));
  byUrl.set(LIST_URL, join(fixtures, 'all.html'));
  byUrl.set(CSV_URL, join(fixtures, 'scratchoff.csv'));
  fetchImpl = async (url) => {
    const p = byUrl.get(url);
    if (!p || !existsSync(p)) return new Response('not in fixtures', { status: 404 });
    return new Response(readFileSync(p, 'utf8'), { status: 200 });
  };
}

const { snapshot, cache } = await loadTexas({
  fetch: fetchImpl,
  delayMs: fixtures ? 0 : 1500,
  useCsv: !args.includes('--no-csv'),
  hotlinkImages: args.includes('--images'),
  prev: prevPath ? JSON.parse(readFileSync(prevPath, 'utf8')) : null,
  cache: existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, 'utf8')) : {},
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(snapshot, null, 1));
writeFileSync(cachePath, JSON.stringify(cache));
const ranked = snapshot.games.filter((g) => g.rank);
console.log(`Texas: ${snapshot.game_count} games (${ranked.length} on sale), as of ${snapshot.source_updated} -> ${out}`);
if (snapshot.errors.length) console.log('Notes:\n  ' + snapshot.errors.join('\n  '));
for (const g of ranked.slice(0, 5)) console.log(`  #${g.rank} ${g.name} ($${g.cost}) score ${g.score} ${g.verdict}`);
