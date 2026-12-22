#!/usr/bin/env node
// Draw a Scratchtastic tile for every game a state lists, and remove tiles for games that left.
//   node tiles/build.mjs            every state with a data file
//   node tiles/build.mjs wa         one state (the Washington job runs this)
//   node tiles/build.mjs sc nm nc vt
// Tiles are drawn from the state, game number, price, top prize and theme words, so the same
// game always gets the same picture and an unchanged game rewrites nothing. A brand-new game
// gets its tile in the same run that first lists it.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tileSVG } from './art.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const SOURCES = { wa: 'data/latest.json', sc: 'data/sc.json', nm: 'data/nm.json', nc: 'data/nc.json', vt: 'data/vt.json' };
const wanted = process.argv.slice(2).filter(a => SOURCES[a]);
const states = wanted.length ? wanted : Object.keys(SOURCES);
let failed = 0;

for (const st of states) {
  const file = join(root, SOURCES[st]);
  if (!existsSync(file)) { console.log(`${st}: no data file, skipped`); continue; }
  let games;
  try { games = JSON.parse(readFileSync(file, 'utf8')).games || []; }
  catch (err) { console.error(`${st}: data unreadable, tiles left as they were (${err.message})`); failed++; continue; }
  const dir = join(root, 'tiles', st);
  mkdirSync(dir, { recursive: true });
  const keep = new Set();
  let written = 0;
  for (const g of games) {
    const id = String(g.id ?? '').replace(/[^0-9A-Za-z-]/g, '');
    if (!id) continue;
    keep.add(id + '.svg');
    // North Carolina's games are listed by number and price only: its name never reaches the generator.
    const svg = tileSVG({ state: st, id, cost: g.cost, top: g.top_value, name: st === 'nc' ? '' : g.name });
    const out = join(dir, id + '.svg');
    let old = null;
    try { old = readFileSync(out, 'utf8'); } catch { /* new game */ }
    if (old !== svg) { writeFileSync(out, svg); written++; }
  }
  let removed = 0;
  for (const f of readdirSync(dir)) if (f.endsWith('.svg') && !keep.has(f)) { unlinkSync(join(dir, f)); removed++; }
  console.log(`${st}: ${keep.size} tiles (${written} drawn, ${removed} removed)`);
}
process.exit(failed ? 1 : 0);
