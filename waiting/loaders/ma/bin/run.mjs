#!/usr/bin/env node
// Run the Massachusetts loader locally.
//   node bin/run.mjs --out out/ma-latest.json                 live fetch from masslottery.com (JSON)
//   node bin/run.mjs --fixtures ./fixtures --out x.json       offline, from saved pages
//   --prev old.json        previous snapshot (events, tickets/day, days left)
//   --now ISO              pretend it is this time (fixtures: the read time)
//   --max-expiring N       read at most N games tagged "Expiring Game", newest first
//   --no-expiring          skip games tagged "Expiring Game"
//   --pages                live, but read rendered game pages instead of the JSON
//   --images               put Mass Lottery game-tile URLs in `img`
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadMassachusetts, parseGameList, LIST_URL, prizesUrl } from '../src/index.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const out = opt('--out') ?? 'out/ma-latest.json';
const fixtures = opt('--fixtures');
const prevPath = opt('--prev');
const nowArg = opt('--now');
const maxExp = opt('--max-expiring');

let fetchImpl = fetch;
if (fixtures) {
  // Fixture folder: games.json, pages/<identifier>.html per game, api/<id>.json where saved.
  const listPath = join(fixtures, 'games.json');
  const byUrl = new Map();
  for (const g of parseGameList(readFileSync(listPath, 'utf8')).games) {
    byUrl.set(g.game_url, join(fixtures, 'pages', `${g.identifier}.html`));
    byUrl.set(prizesUrl(g.id), join(fixtures, 'api', `${g.id}.json`));
  }
  byUrl.set(LIST_URL, listPath);
  fetchImpl = async (url) => {
    const p = byUrl.get(url);
    if (!p || !existsSync(p)) return new Response('not in fixtures', { status: 404 });
    return new Response(readFileSync(p, 'utf8'), { status: 200 });
  };
}

const { snapshot } = await loadMassachusetts({
  fetch: fetchImpl,
  source: fixtures || args.includes('--pages') ? 'pages' : 'api',
  delayMs: fixtures ? 0 : 1000,
  includeExpiring: !args.includes('--no-expiring'),
  maxExpiring: maxExp != null ? +maxExp : Infinity,
  hotlinkImages: args.includes('--images'),
  now: nowArg ? new Date(nowArg) : new Date(),
  prev: prevPath ? JSON.parse(readFileSync(prevPath, 'utf8')) : null,
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(snapshot, null, 1));
const ranked = snapshot.games.filter((g) => g.rank);
console.log(`Massachusetts: ${snapshot.game_count} games (${ranked.length} ranked), read ${snapshot.source_updated} -> ${out}`);
if (snapshot.errors.length) console.log('Notes:\n  ' + snapshot.errors.join('\n  '));
for (const g of ranked.slice(0, 5)) console.log(`  #${g.rank} ${g.name} ($${g.cost}) score ${g.score} ${g.verdict}`);
