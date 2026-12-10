#!/usr/bin/env node
// node loaders/vt/bin/run.mjs --out docs/data/vt.json
// Reads Vermont's public outstanding-prizes page and writes the top-prizes-left file.
// Exits non-zero, leaving --out untouched, if the page can't be read or looks wrong.
import { writeFileSync, readFileSync } from 'node:fs';
import { SOURCE_PAGE, parseRows, buildSnapshot, problem } from '../src/vt.js';

const arg = (k) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : null; };
const out = arg('--out');
const fixture = arg('--fixture'); // offline run from a saved copy of the page

try {
  let html;
  if (fixture) html = readFileSync(fixture, 'utf8');
  else {
    const res = await fetch(SOURCE_PAGE, { headers: { accept: 'text/html', 'user-agent': 'scratchtastic-data-check' } });
    if (!res.ok) throw new Error(`${SOURCE_PAGE} -> HTTP ${res.status}`);
    html = await res.text();
  }
  const snap = buildSnapshot(parseRows(html));
  const why = problem(snap);
  if (why) throw new Error(why);
  const json = JSON.stringify(snap);
  if (out) writeFileSync(out, json + '\n'); else process.stdout.write(json + '\n');
  console.error(`VT: ${snap.game_count} games, read ${snap.source_updated}`);
} catch (e) {
  console.error(`VT: rejected, ${e.message}`);
  process.exit(1);
}
