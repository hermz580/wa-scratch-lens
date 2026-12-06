#!/usr/bin/env node
// node loaders/ny/bin/run.mjs --out docs/data/ny.json
// Reads New York's open scratch-off prize data and writes the prizes-left file.
// Exits non-zero, leaving --out untouched, if the source can't be read or looks wrong.
import { writeFileSync, readFileSync } from 'node:fs';
import { SOURCE_ROWS, SOURCE_META, buildSnapshot, problem } from '../src/ny.js';

const arg = (k) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : null; };
const out = arg('--out');
const fixture = arg('--fixture'); // offline run from a saved copy of the rows

async function getJson(url) {
  const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'scratchtastic-data-check' } });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

try {
  let rows, meta = {};
  if (fixture) rows = JSON.parse(readFileSync(fixture, 'utf8'));
  else {
    rows = await getJson(SOURCE_ROWS);
    try { meta = await getJson(SOURCE_META); } catch (e) { console.warn(`NY: no update time (${e.message})`); }
  }
  const snap = buildSnapshot(rows, { rowsUpdatedAt: meta.rowsUpdatedAt ?? null });
  const why = problem(snap);
  if (why) throw new Error(why);
  const json = JSON.stringify(snap);
  if (out) writeFileSync(out, json + '\n'); else process.stdout.write(json + '\n');
  console.error(`NY: ${snap.game_count} games, source updated ${snap.source_updated}`);
} catch (e) {
  console.error(`NY: rejected, ${e.message}`);
  process.exit(1);
}
