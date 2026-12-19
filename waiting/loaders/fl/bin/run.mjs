#!/usr/bin/env node
// Run the Florida loader locally.
//   node bin/run.mjs --fixtures ./fixtures --out x.json --now 2026-12-10T17:00:00Z   offline, from saved rendered pages
//   node bin/run.mjs --out out/fl-latest.json        live (needs a fetch that returns RENDERED html, see README)
//   --prev old.json   previous snapshot (events, tickets/day, days left)
//   --images          put Florida ticket art URLs in `img`
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadFlorida, parseTopRemaining, LIST_URL } from '../src/index.js';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const out = opt('--out') ?? 'out/fl-latest.json';
const fixtures = opt('--fixtures');
const prevPath = opt('--prev');
const nowArg = opt('--now');

let fetchImpl = fetch;
if (fixtures) {
  // Fixture folder: TopRemainingPrizes.html plus <gameId>.html per game page (rendered HTML).
  const listPath = join(fixtures, 'TopRemainingPrizes.html');
  const byUrl = new Map(parseTopRemaining(readFileSync(listPath, 'utf8')).games.map((g) => [g.game_url, join(fixtures, `${g.id}.html`)]));
  byUrl.set(LIST_URL, listPath);
  fetchImpl = async (url) => {
    const p = byUrl.get(url);
    if (!p || !existsSync(p)) return new Response('not in fixtures', { status: 404 });
    return new Response(readFileSync(p, 'utf8'), { status: 200 });
  };
} else {
  console.log('Live mode: floridalottery.com draws its tables in the browser. A plain fetch gets an empty shell;');
  console.log('swap fetchImpl for a renderer (headless browser) that returns the rendered HTML. See README.');
}

const { snapshot } = await loadFlorida({
  fetch: fetchImpl,
  delayMs: fixtures ? 0 : 1500,
  hotlinkImages: args.includes('--images'),
  now: nowArg ? new Date(nowArg) : new Date(),
  prev: prevPath ? JSON.parse(readFileSync(prevPath, 'utf8')) : null,
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(snapshot, null, 1));
const ranked = snapshot.games.filter((g) => g.rank);
console.log(`Florida: ${snapshot.game_count} games (${ranked.length} ranked), read ${nowArg ?? 'now'} (site shows no update time) -> ${out}`);
if (snapshot.errors.length) console.log('Notes:\n  ' + snapshot.errors.join('\n  '));
for (const g of ranked.slice(0, 5)) console.log(`  #${g.rank} ${g.name} ($${g.cost}) score ${g.score} ${g.verdict}`);
