// Offline test for the California stub: it must refuse to produce data, and say why.
// Usage: node test/parse.mjs
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { loadCalifornia, SourceBlockedError, LIST_URL, gameUrl } from '../src/index.js';

assert.equal(LIST_URL, 'https://www.calottery.com/scratchers');
assert.equal(gameUrl(20, 'fire--ice-1758'), 'https://www.calottery.com/scratchers/$20/fire--ice-1758');

// What the site answered on Dec 10, 2026.
await assert.rejects(loadCalifornia({ fetch: async () => new Response('Forbidden', { status: 403 }) }), SourceBlockedError);
// Even a 200 must not produce made-up games.
await assert.rejects(loadCalifornia({ fetch: async () => new Response('<html></html>', { status: 200 }) }), /parser not written/);

// The shared model is the identical copy.
const here = readFileSync(new URL('../src/model.js', import.meta.url), 'utf8');
const sc = readFileSync(new URL('../../south-carolina-loader/src/model.js', import.meta.url), 'utf8');
assert.equal(here, sc, 'src/model.js matches the shared copy');
console.log('ok: California stub refuses cleanly (source blocked, no fixtures)');
