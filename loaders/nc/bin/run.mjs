#!/usr/bin/env node
// Run the North Carolina loader.
//   node bin/run.mjs --out out/nc.json                       live read of nclottery.com (one page)
//   node bin/run.mjs --fixture fixtures/prizes-remaining.html --out x.json --now 2026-12-15T22:00:00Z
//   --prev old.json   previous snapshot (events, tickets/day, days left)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { loadNorthCarolina } from '../src/index.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const out = opt('--out') ?? 'out/nc.json';
const fixture = opt('--fixture');
const prevPath = opt('--prev');
const nowArg = opt('--now');

const fetchImpl = fixture ? async () => new Response(readFileSync(fixture, 'utf8'), { status: 200 }) : fetch;
const { snapshot } = await loadNorthCarolina({
  fetch: fetchImpl,
  now: nowArg ? new Date(nowArg) : new Date(),
  prev: prevPath ? JSON.parse(readFileSync(prevPath, 'utf8')) : null,
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(snapshot, null, 1));
const ranked = snapshot.games.filter((g) => g.rank);
console.log(`North Carolina: ${snapshot.game_count} games (${ranked.length} ranked), claims through ${snapshot.source_updated} -> ${out}`);
if (snapshot.errors.length) console.log('Notes:\n  ' + snapshot.errors.join('\n  '));
for (const g of ranked.slice(0, 5)) console.log(`  #${g.rank} ${g.name} ($${g.cost}) score ${g.score} ${g.verdict}`);
