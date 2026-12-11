#!/usr/bin/env node
// Run the New Jersey loader locally.
//   node bin/run.mjs --out out/nj-latest.json                 live fetch from njlottery.com (JSON API)
//   node bin/run.mjs --fixtures ./fixtures --out x.json       offline, from saved rendered pages
//   --prev old.json   previous snapshot (events, tickets/day, days left)
//   --now ISO         pretend it is this time (fixtures: the read time)
//   --images          put NJ ticket thumbnail URLs in `img`
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadNewJersey, parseActiveList, ACTIVE_URL } from '../src/index.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const out = opt('--out') ?? 'out/nj-latest.json';
const fixtures = opt('--fixtures');
const prevPath = opt('--prev');
const nowArg = opt('--now');

let fetchImpl = fetch;
if (fixtures) {
  // Fixture folder: active.html (Active tab) plus pages/<00000>.html per game page.
  const listPath = join(fixtures, 'active.html');
  const byUrl = new Map(parseActiveList(readFileSync(listPath, 'utf8')).games.map((g) => [g.page_url, join(fixtures, 'pages', `${String(g.id).padStart(5, '0')}.html`)]));
  byUrl.set(ACTIVE_URL, listPath);
  fetchImpl = async (url) => {
    const p = byUrl.get(url);
    if (!p || !existsSync(p)) return new Response('not in fixtures', { status: 404 });
    return new Response(readFileSync(p, 'utf8'), { status: 200 });
  };
}

const { snapshot } = await loadNewJersey({
  fetch: fetchImpl,
  source: fixtures ? 'pages' : 'api',
  delayMs: fixtures ? 0 : 1000,
  hotlinkImages: args.includes('--images'),
  now: nowArg ? new Date(nowArg) : new Date(),
  prev: prevPath ? JSON.parse(readFileSync(prevPath, 'utf8')) : null,
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(snapshot, null, 1));
const ranked = snapshot.games.filter((g) => g.rank);
console.log(`New Jersey: ${snapshot.game_count} games (${ranked.length} ranked), read ${snapshot.source_updated} -> ${out}`);
if (snapshot.errors.length) console.log('Notes:\n  ' + snapshot.errors.join('\n  '));
for (const g of ranked.slice(0, 5)) console.log(`  #${g.rank} ${g.name} ($${g.cost}) score ${g.score} ${g.verdict}`);
