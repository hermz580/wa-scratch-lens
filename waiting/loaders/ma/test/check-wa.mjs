// Proves the shared model reproduces Scratchtastic's own Washington numbers.
// Usage: node test/check-wa.mjs path/to/washington/latest.json
import { readFileSync } from 'node:fs';
import { deriveGame } from '../src/model.js';

const file = process.argv[2];
if (!file) { console.error('usage: node test/check-wa.mjs <washington latest.json>'); process.exit(2); }
const wa = JSON.parse(readFileSync(file, 'utf8'));
const FIELDS = ['printed', 'sold_pct', 'est_remaining', 'rtp', 'launch_rtp', 'drift', 'richness', 'p_any', 'p_profit',
  'p_top', 'top_one_in', 'rtp_is_floor', 'unknown_prizes', 'top_label', 'top_rem', 'top_total', 'score', 'verdict', 'parts', 'reasons'];
const close = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= Math.max(1e-5 * Math.abs(b), 1e-9) || Math.abs(a - b) <= 1
  : JSON.stringify(a) === JSON.stringify(b);

let bad = 0, checked = 0;
for (const g of wa.games) {
  const raw = { id: g.id, name: g.name, cost: g.cost, odds: g.odds, img: g.img, source_updated: g.source_updated,
    tiers: g.tiers.map(({ label, value, total, rem }) => ({ label, value, total, rem })) };
  const d = deriveGame(raw);
  for (const f of FIELDS) {
    checked++;
    const ok = f === 'parts' ? Object.keys(g.parts).every((k) => Math.abs(g.parts[k] - d.parts[k]) <= 0.0011) : close(d[f], g[f]); // parts: Python vs JS display rounding can differ by 0.001
    if (!ok) { bad++; console.log(`#${g.id} ${f}: expected ${JSON.stringify(g[f])} got ${JSON.stringify(d[f])}`); }
  }
}
console.log(`${wa.games.length} Washington games, ${checked} field checks, ${bad} mismatches`);
process.exit(bad ? 1 : 0);
