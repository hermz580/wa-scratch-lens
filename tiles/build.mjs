#!/usr/bin/env node
// Draw Scratchtastic's own ticket art for every Washington game, and remove art for games that left.
//   node tiles/build.mjs
// Washington's Lottery asked that its ticket pictures come off Scratchtastic (Dec 2026), so the
// Washington tab shows these instead. Each picture is drawn from the game number, price, top prize
// and a few theme words in the name (tiles/ticket.mjs), so the same game always gets the same
// picture, an unchanged game rewrites nothing, and a new game gets its picture in the same run
// that first lists it. Other states keep what they show today.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ticketSVG } from './ticket.mjs';
import { ticketSVG_B } from './ticket_b.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const games = JSON.parse(readFileSync(join(root, 'data', 'latest.json'), 'utf8')).games || [];
// 'wa' is the art the site shows; 'wa-b' is a second direction kept only while Harp compares the two.
const SETS = { wa: ticketSVG, 'wa-b': ticketSVG_B };
for (const [dirName, draw] of Object.entries(SETS)) {
  const dir = join(root, 'tiles', dirName);
  mkdirSync(dir, { recursive: true });
  const keep = new Set();
  let written = 0;
  for (const g of games) {
    const id = String(g.id ?? '').replace(/[^0-9A-Za-z-]/g, '');
    if (!id) continue;
    keep.add(id + '.svg');
    const svg = draw({ id, cost: g.cost, top: g.top_value, topLabel: g.top_label, name: g.name });
    const out = join(dir, id + '.svg');
    let old = null;
    try { old = readFileSync(out, 'utf8'); } catch { /* new game */ }
    if (old !== svg) { writeFileSync(out, svg); written++; }
  }
  let removed = 0;
  for (const f of readdirSync(dir)) if (f.endsWith('.svg') && !keep.has(f)) { unlinkSync(join(dir, f)); removed++; }
  console.log(`${dirName}: ${keep.size} pictures (${written} drawn, ${removed} removed)`);
}
