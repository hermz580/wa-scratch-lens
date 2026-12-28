// The sender: a small Cloudflare Worker with its own D1 store. NOT set up yet: see README.md.
// It reads the lists the site already publishes and never touches the site, its data or its refresh job.
import {STATES, local, open, secondsLeft, changes, message} from './plan.mjs';
import {send, signer, un64} from './push.mjs';

const BATCH = 5;           // per minute, about 7 ms of work: inside the free plan. About 2,400 devices in a day's eight hours.
const MOST = 20000;        // devices kept, so nobody can fill the store
const SERVICES = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)?push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];

/** Only a real browser push address with real keys gets in, so this can't be used to call other sites. */
export function readDevice(body) {
  const s = body?.subscription, state = body?.state;
  try {
    const u = new URL(s.endpoint), p = un64(s.keys.p256dh), a = un64(s.keys.auth);
    if (u.protocol !== 'https:' || u.port || u.username || s.endpoint.length > 1000 || !SERVICES.some(r => r.test(u.hostname))) return null;
    if (p.length !== 65 || p[0] !== 4 || a.length !== 16 || !Object.hasOwn(STATES, state)) return null;
    return {endpoint: u.href, p256dh: s.keys.p256dh, auth: s.keys.auth, state};
  } catch { return null; }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin'), ok = (env.ORIGINS || '').split(',').includes(origin);
    const reply = status => new Response(null, {status, headers: ok ? {'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST, DELETE', 'access-control-allow-headers': 'content-type', vary: 'origin'} : {}});
    if (new URL(req.url).pathname !== '/device') return reply(404);
    if (!ok) return reply(403);
    if (req.method === 'OPTIONS') return reply(204);
    if (req.method !== 'POST' && req.method !== 'DELETE') return reply(405);
    let body;
    try { const t = await req.text(); if (t.length > 3000) return reply(413); body = JSON.parse(t); } catch { return reply(400); }
    if (req.method === 'POST') {
      const d = readDevice(body);
      if (!d) return reply(400);
      const known = await env.DB.prepare('SELECT state FROM devices WHERE endpoint = ?').bind(d.endpoint).first();
      if (!known && (await env.DB.prepare('SELECT COUNT(*) AS n FROM devices').first()).n >= MOST) return reply(503);
      // A device starts from the newest alert, so it never gets one from before it signed up.
      await env.DB.prepare(`INSERT INTO devices (endpoint, p256dh, auth, state, sent) VALUES (?1, ?2, ?3, ?4, COALESCE((SELECT alert FROM lists WHERE state = ?4), 0))
        ON CONFLICT (endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, sent = CASE WHEN devices.state = excluded.state THEN devices.sent ELSE excluded.sent END, state = excluded.state`)
        .bind(d.endpoint, d.p256dh, d.auth, d.state).run();
      return reply(204);
    }
    if (typeof body?.endpoint !== 'string') return reply(400);
    await env.DB.prepare('DELETE FROM devices WHERE endpoint = ?').bind(body.endpoint).run();
    return reply(204);
  },

  async scheduled(event, env) { await tick(env, event.scheduledTime); }
};

/** Once a minute: maybe check one state's list, then send one small batch. go stands in for fetch in tests. */
export async function tick(env, now, go = (u, o) => fetch(u, o)) {
  const codes = Object.keys(STATES), check = codes[Math.floor(now / 60e3) % 15];   // each state every 15 minutes
  if (check) {
    const t = local(STATES[check].zone, now);
    const row = await env.DB.prepare('SELECT * FROM lists WHERE state = ?').bind(check).first();
    // One alert a day at most: once today's is written, later changes wait for tomorrow and go out together.
    if (open(t) && row?.day !== t.day) {
      const r = await go(`${env.DATA}/${check === 'wa' ? 'latest' : check}.json`), data = r.ok ? await r.json() : null;
      const c = changes(row ? JSON.parse(row.told) : null, data, now), m = c && message(check, c);
      if (c && !row) await env.DB.prepare('INSERT INTO lists (state, told, alert, day, words) VALUES (?, ?, 0, NULL, NULL)').bind(check, JSON.stringify(c.after)).run();
      else if (m) await env.DB.prepare('UPDATE lists SET told = ?, alert = alert + 1, day = ?, words = ? WHERE state = ?').bind(JSON.stringify(c.after), t.day, JSON.stringify(m), check).run();
    }
  }
  for (const code of codes) {
    const t = local(STATES[code].zone, now);
    if (!open(t)) continue;
    const {results} = await env.DB.prepare('SELECT d.*, l.alert, l.words FROM devices d JOIN lists l ON l.state = d.state WHERE d.state = ? AND l.day = ? AND d.sent < l.alert LIMIT ?').bind(code, t.day, BATCH).all();
    if (!results.length) continue;
    const sign = signer(env.VAPID_PRIVATE, env.VAPID_PUBLIC, env.SITE, now), ttl = secondsLeft(t);
    await Promise.all(results.map(async d => {
      let status = 0;
      try { status = (await send(d, JSON.parse(d.words), {sign, ttl, send: go})).status; } catch { /* try again next minute */ }
      if (status === 404 || status === 410) await env.DB.prepare('DELETE FROM devices WHERE endpoint = ?').bind(d.endpoint).run();   // turned off on the device
      else if (status && status !== 429 && status < 500) await env.DB.prepare('UPDATE devices SET sent = ? WHERE endpoint = ?').bind(d.alert, d.endpoint).run();
    }));
    return;
  }
}
