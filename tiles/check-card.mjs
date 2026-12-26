#!/usr/bin/env node
// The page's live card words (docs/tiles/card.js) must say exactly what the drawn card says (tiles/ticket.mjs).
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { cardWords } from './ticket.mjs';
const docs = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const ctx = { window: {} };
vm.runInNewContext(readFileSync(join(docs, 'tiles', 'card.js'), 'utf8'), ctx);
const games = JSON.parse(readFileSync(join(docs, 'data', 'latest.json'), 'utf8')).games || [];
let bad = 0;
for (const g of games) {
  const a = JSON.stringify(ctx.window.ScratchCard.words(g));
  const b = JSON.stringify(cardWords({ id: g.id, cost: g.cost, top: g.top_value, topLabel: g.top_label, name: g.name }));
  if (a !== b) { bad++; console.error(`game ${g.id}: page ${a} vs drawing ${b}`); }
}
if (bad) process.exit(1);
console.log(`card words agree for ${games.length} games`);
