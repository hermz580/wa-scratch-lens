#!/usr/bin/env node
// Sanity gate before a state's new data replaces the last good file.
//   node loaders/check.mjs path/to/new.json SC
import { readFileSync } from 'node:fs';

const [path, state] = process.argv.slice(2);
const MIN_GAMES = 10;
const fail = (why) => { console.error(`${state}: rejected, ${why}`); process.exit(1); };

let d;
try { d = JSON.parse(readFileSync(path, 'utf8')); } catch (e) { fail(`not valid JSON (${e.message})`); }
if (d.state !== state) fail(`state is ${d.state}, expected ${state}`);
if (!Array.isArray(d.games) || d.games.length < MIN_GAMES) fail(`only ${d.games?.length ?? 0} games`);
if (d.game_count !== d.games.length) fail('game_count does not match games');
if (!d.generated_at || Number.isNaN(Date.parse(d.generated_at))) fail('no generated_at');
for (const g of d.games) {
  if (!g.id || !g.name || !(g.cost > 0) || !Array.isArray(g.tiers) || !g.tiers.length) fail(`game ${g.id ?? '?'} is incomplete`);
}
const withArt = d.games.filter((g) => g.img).length;
console.log(`${state}: ${d.games.length} games ok, ${withArt} with ticket art`);
