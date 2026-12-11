#!/usr/bin/env node
// Run the Michigan loader locally.
//   node bin/run.mjs --out out/mi-latest.json                live fetch from michiganlottery.com
//   node bin/run.mjs --fixtures ./fixtures --out x.json      offline, from saved pages
//   --prev old.json   previous snapshot (events, tickets/day, days left)
//   --now ISO         clock to use (for repeatable runs)
//   --keep-no-odds    keep games whose overall odds could not be read (odds null)
//   --images          put Michigan ticket art URLs in `img`
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadMichigan, parsePrizesRemaining, LIST_URL } from '../src/index.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const out = opt('--out') ?? 'out/mi-latest.json';
const fixtures = opt('--fixtures');
const prevPath = opt('--prev');
const nowArg = opt('--now');

let fetchImpl = fetch;
if (fixtures) {
  // Fixture folder: prizes-remaining.html, NNNN.html (www game page), api-NNNN.html (api game page).
  const listPath = join(fixtures, 'prizes-remaining.html');
  const byUrl = new Map([[LIST_URL, listPath]]);
  for (const g of parsePrizesRemaining(readFileSync(listPath, 'utf8')).games) {
    const n = String(g.id).padStart(4, '0');
    byUrl.set(g.game_url, join(fixtures, `${n}.html`));
    byUrl.set(g.alt_game_url, join(fixtures, `api-${n}.html`));
  }
  fetchImpl = async (url) => {
    const p = byUrl.get(url);
    if (!p || !existsSync(p)) return new Response('not in fixtures', { status: 404 });
    return new Response(readFileSync(p, 'utf8'), { status: 200 });
  };
}

const { snapshot } = await loadMichigan({
  fetch: fetchImpl,
  delayMs: fixtures ? 0 : 1500,
  keepNoOdds: args.includes('--keep-no-odds'),
  hotlinkImages: args.includes('--images'),
  now: nowArg ? new Date(nowArg) : new Date(),
  prev: prevPath ? JSON.parse(readFileSync(prevPath, 'utf8')) : null,
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(snapshot, null, 1));
const ranked = snapshot.games.filter((g) => g.rank);
console.log(`Michigan: ${snapshot.game_count} games (${ranked.length} ranked), as of ${snapshot.source_updated} -> ${out}`);
if (snapshot.errors.length) console.log('Notes:\n  ' + snapshot.errors.join('\n  '));
for (const g of ranked.slice(0, 5)) console.log(`  #${g.rank} ${g.name} ($${g.cost}) score ${g.score} ${g.verdict}`);
