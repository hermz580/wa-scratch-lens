// Example only, NOT deployed: how the Texas loader could run on a schedule in a
// Cloudflare Worker and write data/texas/latest.json for the Pages site to read.
//
// wrangler.toml sketch:
//   name = "scratchtastic-texas"
//   main = "worker.example.js"
//   compatibility_date = "2026-11-01"
//   [triggers] crons = ["15 14 * * *"]        # once a day, after Texas posts claims
//   [[r2_buckets]] binding = "DATA" bucket_name = "scratchtastic-data"
//
// Keep it off until TDLR has given written permission (see README).
import { loadTexas } from './src/index.js';

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(run(env));
  },
  // Lets you trigger a dry run by hand: GET /run returns the JSON without saving.
  async fetch(req, env) {
    if (new URL(req.url).pathname !== '/run') return new Response('ok');
    const { snapshot } = await loadTexas({ delayMs: 1500, cache: await readJson(env, 'texas/cache.json') ?? {} });
    return Response.json(snapshot);
  },
};

async function run(env) {
  const prev = await readJson(env, 'texas/latest.json');
  const cache = (await readJson(env, 'texas/cache.json')) ?? {};
  const { snapshot, cache: nextCache } = await loadTexas({ prev, cache, delayMs: 1500 });
  if (snapshot.game_count < 20) throw new Error(`Texas load looks wrong (${snapshot.game_count} games); keeping yesterday's file`);
  await env.DATA.put('texas/latest.json', JSON.stringify(snapshot), { httpMetadata: { contentType: 'application/json' } });
  await env.DATA.put('texas/cache.json', JSON.stringify(nextCache));
}

async function readJson(env, key) {
  const obj = await env.DATA.get(key);
  return obj ? obj.json() : null;
}
