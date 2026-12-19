#!/usr/bin/env node
// Run the Indiana loader locally.
//   node bin/run.mjs --out out/in-latest.json                live fetch from hoosierlottery.com
//   node bin/run.mjs --fixtures ./fixtures --out x.json      offline, from saved pages
//   --prev old.json   previous snapshot (events, tickets/day, days left)
//   --now ISO         clock to use (offline runs)
//   --images          put Hoosier Lottery ticket art URLs in `img`
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadIndiana, parseList, LIST_URL, STATS_URL } from '../src/index.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const out = opt('--out') ?? 'out/in-latest.json';
const fixtures = opt('--fixtures');
const prevPath = opt('--prev');
const nowArg = opt('--now');

let fetchImpl = fetch;
if (fixtures) {
  // Fixture folder: list.html, stats.html, games/<gameId>.html.
  const listPath = join(fixtures, 'list.html');
  const byUrl = new Map(parseList(readFileSync(listPath, 'utf8')).current.map((g) => [g.game_url, join(fixtures, 'games', `${g.id}.html`)]));
  byUrl.set(LIST_URL, listPath);
  byUrl.set(STATS_URL, join(fixtures, 'stats.html'));
  fetchImpl = async (url) => {
    const p = byUrl.get(url);
    if (!p || !existsSync(p)) return new Response('not in fixtures', { status: 404 });
    return new Response(readFileSync(p, 'utf8'), { status: 200 });
  };
}

const { snapshot, incomplete } = await loadIndiana({
  fetch: fetchImpl,
  delayMs: fixtures ? 0 : 1500,
  hotlinkImages: args.includes('--images'),
  now: nowArg ? new Date(nowArg) : new Date(),
  prev: prevPath ? JSON.parse(readFileSync(prevPath, 'utf8')) : null,
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(snapshot, null, 1));
const ranked = snapshot.games.filter((g) => g.rank);
console.log(`Indiana: ${snapshot.game_count} games (${ranked.length} ranked), ${incomplete.length} left out for missing rules, as of ${snapshot.source_updated} -> ${out}`);
if (snapshot.errors.length) console.log('Notes:\n  ' + snapshot.errors.join('\n  '));
for (const g of ranked.slice(0, 5)) console.log(`  #${g.rank} ${g.name} ($${g.cost}) score ${g.score} ${g.verdict}`);
