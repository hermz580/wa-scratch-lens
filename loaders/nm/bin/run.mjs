#!/usr/bin/env node
// Run the New Mexico loader locally.
//   node bin/run.mjs --out out/nm-latest.json                live fetch (one request) from nmlottery.com
//   node bin/run.mjs --fixtures ./fixtures --out x.json      offline, from the saved page
//   --prev old.json   previous snapshot (events, tickets/day, days left)
//   --images          put NM ticket art URLs in `img`
//   --now ISO         pretend the read happened at this time (for fixtures)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadNewMexico, LIST_URL } from '../src/index.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const out = opt('--out') ?? 'out/nm-latest.json';
const fixtures = opt('--fixtures');
const prevPath = opt('--prev');
const nowArg = opt('--now');

let fetchImpl = fetch;
if (fixtures) {
  const p = join(fixtures, 'scratchers.html');
  fetchImpl = async (url) => (url === LIST_URL && existsSync(p) ? new Response(readFileSync(p, 'utf8')) : new Response('not in fixtures', { status: 404 }));
}

const { snapshot } = await loadNewMexico({
  fetch: fetchImpl,
  hotlinkImages: args.includes('--images'),
  now: nowArg ? new Date(nowArg) : new Date(),
  prev: prevPath ? JSON.parse(readFileSync(prevPath, 'utf8')) : null,
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(snapshot, null, 1));
const ranked = snapshot.games.filter((g) => g.rank);
console.log(`New Mexico: ${snapshot.game_count} games (${ranked.length} ranked), read ${snapshot.source_updated} -> ${out}`);
if (snapshot.errors.length) console.log('Notes:\n  ' + snapshot.errors.join('\n  '));
for (const g of ranked.slice(0, 5)) console.log(`  #${g.rank} ${g.name} ($${g.cost}) score ${g.score} ${g.verdict}`);
