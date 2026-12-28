// Alerts that arrive with the app closed: the words, what counts as a change, when it may go out, and the sender end to end
// against a real SQL store and a stand-in push service that opens each alert with the device's own keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {encrypt, b64, un64} from '../alerts/push.mjs';
import {changes, local, open, secondsLeft, message, STATES} from '../alerts/plan.mjs';
import worker, {tick, readDevice} from '../alerts/worker.mjs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const game = (id, top_rem, more) => ({id, name: 'GAME ' + id, cost: 5, top_rem, ...more});
const list = (games, at) => ({generated_at: new Date(at).toISOString(), games});
const NOON = Date.parse('2026-12-28T20:00:00Z');   // noon in Washington

test('words: facts only, bundled, and North Carolina by number and price', () => {
  const m = message('wa', {gone: [1, 2, 3, 4].map(i => game(i, 0)), fresh: [game(9, 3)]});
  assert.equal(m.title, 'Washington scratch games: 5 changes');
  assert.equal(m.body, 'Top prizes gone: #1 GAME 1, #2 GAME 2, #3 GAME 3 and 1 more.\nNew: #9 GAME 9.');
  assert.equal(message('nc', {gone: [game(951, 0, {name: 'SECRET NAME'})]}).body, 'Top prizes gone: #951 ($5).');
  assert.equal(message('wa', {}), null);
  assert.doesNotMatch(read('docs/alerts.js'), /\b(buy|win|lucky|hurry|chance)\b/i);
  const state = read('docs/state.js');
  for (const [code, s] of Object.entries(STATES)) {
    const block = state.slice(state.indexOf(`    ${code}: {`)); assert.ok(block.slice(0, 400).includes(`name: '${s.name}'`), code);
    assert.ok(block.slice(0, 700).includes(s.zone), code + ' zone');
    assert.equal(!!s.numbersOnly, block.slice(0, block.indexOf('\n    },')).includes('numbersOnly: true'), code + ' numbers only');
  }
});

test('changes: quiet the first time, told once, and never from a broken or old list', () => {
  const base = [1, 2, 3, 4, 5, 6].map(i => game(i, i === 1 ? 0 : 2)), first = changes(null, list(base, NOON), NOON);
  assert.deepEqual([first.gone, first.fresh], [[], []]);
  const next = base.map(g => g.id === 2 ? game(2, 0) : g).concat(game(7, 4), game(8, 0));
  const c = changes(first.after, list(next, NOON), NOON);
  assert.deepEqual([c.gone.map(g => g.id), c.fresh.map(g => g.id)], [[2], [7]]);
  const again = changes(c.after, list(next.filter(g => g.id !== 2), NOON), NOON), back = changes(again.after, list(next, NOON), NOON);
  assert.deepEqual([back.gone, back.fresh], [[], []]);
  assert.equal(changes(first.after, list(base.slice(0, 3), NOON), NOON), null);
  assert.equal(changes(first.after, list(base, NOON - 72 * 3600e3), NOON), null);
  assert.equal(changes({n: 20, seen: [], gone: []}, list(Array.from({length: 20}, (_, i) => game(i, 0)), NOON), NOON), null);
  assert.equal(changes(first.after, {games: null}, NOON), null);
});

test('hours: 10 AM to 6 PM in the state\'s own time, summer and winter', () => {
  const at = (z, s) => local(z, Date.parse(s));
  assert.equal(open(at('America/Los_Angeles', '2026-12-28T17:59:00Z')), false);
  assert.equal(open(at('America/Los_Angeles', '2026-12-28T18:00:00Z')), true);
  assert.equal(open(at('America/New_York', '2026-07-01T13:59:00Z')), false);
  assert.equal(open(at('America/New_York', '2026-07-01T14:00:00Z')), true);
  assert.equal(open(at('America/New_York', '2026-07-01T22:00:00Z')), false);
  assert.equal(secondsLeft(at('America/New_York', '2026-07-01T21:30:00Z')), 1800);
});

test('encryption matches the example in RFC 8291', async () => {
  const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', d = 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', raw = un64(pub);
  const jwk = {kty: 'EC', crv: 'P-256', x: b64(raw.slice(1, 33)), y: b64(raw.slice(33)), d}, ec = {name: 'ECDH', namedCurve: 'P-256'};
  const pair = {privateKey: await crypto.subtle.importKey('jwk', jwk, ec, false, ['deriveBits']), publicKey: await crypto.subtle.importKey('raw', raw, ec, true, [])};
  const out = await encrypt('When I grow up, I want to be a watermelon', {p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg'}, {pair, salt: un64('DGv6ra1nlYgDCS1FRnbzlw')});
  assert.equal(b64(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

// ---------- the whole sender ----------
const store = () => {
  const db = new DatabaseSync(':memory:'); db.exec(read('alerts/schema.sql'));
  const prepare = sql => { const st = db.prepare(sql); let a = []; const o = {bind: (...v) => { a = v; return o; }, first: async () => st.get(...a) ?? null, run: async () => st.run(...a), all: async () => ({results: st.all(...a)})}; return o; };
  return {db, prepare, rows: () => db.prepare('SELECT * FROM devices').all()};
};
async function phone(n, host = 'fcm.googleapis.com') {
  const pair = await crypto.subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, true, ['deriveBits']), pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  return {pair, pub, auth, subscription: {endpoint: `https://${host}/send/${n}`, keys: {p256dh: b64(pub), auth: b64(auth)}}};
}
async function unlock(p, sealed) {
  const te = new TextEncoder(), salt = sealed.slice(0, 16), as = sealed.slice(21, 86), cat = (...x) => Uint8Array.from(x.flatMap(y => [...y]));
  const kdf = async (s, ikm, info, len) => new Uint8Array(await crypto.subtle.deriveBits({name: 'HKDF', hash: 'SHA-256', salt: s, info}, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), len * 8));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({name: 'ECDH', public: await crypto.subtle.importKey('raw', as, {name: 'ECDH', namedCurve: 'P-256'}, false, [])}, p.pair.privateKey, 256));
  const ikm = await kdf(p.auth, shared, cat(te.encode('WebPush: info\0'), p.pub, as), 32);
  const key = await crypto.subtle.importKey('raw', await kdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']);
  const open = new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: await kdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12)}, key, sealed.slice(86)));
  assert.equal(open.at(-1), 2); return JSON.parse(new TextDecoder().decode(open.slice(0, -1)));
}
const SITE = 'https://site.example', call = (env, method, body, origin = SITE) => worker.fetch(new Request('https://alerts.example/device', {method, headers: {origin, 'content-type': 'application/json'}, body: body && JSON.stringify(body)}), env).then(r => r.status);
async function setup() {
  const DB = store(), k = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
  return {DB, k, DATA: 'https://data.example', ORIGINS: SITE, SITE: 'https://site.example/app', VAPID_PRIVATE: JSON.stringify(await crypto.subtle.exportKey('jwk', k.privateKey)), VAPID_PUBLIC: b64(await crypto.subtle.exportKey('raw', k.publicKey))};
}
/** Run every minute between two times, like the real schedule does. */
const minutes = async (env, from, to, go) => { for (let t = from; t < to; t += 60e3) await tick(env, t, go); };

test('sender: sign up, one bundled alert, one a day, none at night, and turning off removes the device', async () => {
  const env = await setup(), phones = await Promise.all(Array.from({length: 23}, (_, i) => phone(i))), sent = [];
  let games = [1, 2, 3, 4, 5, 6].map(i => game(i, 2)), dead = '', now = 0;
  const go = async (url, o) => {
    if (String(url).startsWith(env.DATA)) return Response.json(String(url).endsWith('/latest.json') ? list(games, now) : list([game(1, 1)], now));
    if (url === dead) return new Response(null, {status: 410});
    sent.push({url, now, headers: o.headers, body: o.body}); return new Response(null, {status: 201});
  };
  const day = async (d, h1, h2) => { for (now = Date.parse(d) + h1 * 3600e3; now < Date.parse(d) + h2 * 3600e3; now += 60e3) await tick(env, now, go); };
  for (const p of phones) assert.equal(await call(env, 'POST', {subscription: p.subscription, state: 'wa'}), 204);
  assert.deepEqual(Object.keys(env.DB.rows()[0]).sort(), ['auth', 'endpoint', 'p256dh', 'sent', 'state']);
  await day('2026-12-28T00:00:00Z', 18, 26);                        // the first day it only learns the list
  assert.equal(sent.length, 0);
  games = games.map(g => g.id < 3 ? game(g.id, 0) : g); await day('2026-12-29T00:00:00Z', 2, 18);   // 6 PM to 10 AM: nothing
  assert.equal(sent.length, 0);
  await day('2026-12-29T00:00:00Z', 18, 19);   // five a minute, so 23 devices take five minutes
  assert.equal(sent.length, 23); assert.equal(new Set(sent.map(s => s.url)).size, 23);
  const got = await unlock(phones[0], sent.find(s => s.url === phones[0].subscription.endpoint).body);
  assert.deepEqual(got, {state: 'wa', title: 'Washington scratch games: 2 changes', body: 'Top prizes gone: #1 GAME 1, #2 GAME 2.'});
  const h = sent[0].headers, [, jwt, k] = h.authorization.match(/^vapid t=(.+), k=(.+)$/), [a, b, sig] = jwt.split('.');
  assert.equal(k, env.VAPID_PUBLIC); assert.ok(+h.ttl <= 8 * 3600);
  assert.ok(await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, env.k.publicKey, un64(sig), new TextEncoder().encode(a + '.' + b)));
  assert.equal(JSON.parse(new TextDecoder().decode(un64(b))).aud, 'https://fcm.googleapis.com');
  games = games.concat(game(7, 5)); await day('2026-12-29T00:00:00Z', 19, 40);   // later that day and overnight: held
  assert.equal(sent.length, 23);
  assert.equal(await call(env, 'DELETE', {endpoint: phones[1].subscription.endpoint}), 204); assert.equal(env.DB.rows().length, 22);
  dead = phones[2].subscription.endpoint; await day('2026-12-30T00:00:00Z', 18, 26);
  assert.equal(sent.length, 23 + 21); assert.equal(env.DB.rows().length, 21);    // the one turned off in the phone's settings is gone too
  assert.match((await unlock(phones[0], sent.at(-1).url === phones[0].subscription.endpoint ? sent.at(-1).body : sent.slice(23).find(s => s.url === phones[0].subscription.endpoint).body)).body, /^New: #7 GAME 7\.$/);
  await day('2026-12-31T00:00:00Z', 18, 26); assert.equal(sent.length, 44);      // nothing changed, nothing sent
  for (const s of sent) assert.ok(open(local('America/Los_Angeles', s.now)));
});

test('sender: turns away other sites, made-up addresses and unknown states', async () => {
  const env = await setup(), p = await phone(1), body = {subscription: p.subscription, state: 'wa'};
  assert.equal(await call(env, 'POST', body, 'https://elsewhere.example'), 403);
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://example.com/x', 'https://fcm.googleapis.com.example.com/x', 'https://fcm.googleapis.com:8443/x', 'https://127.0.0.1/x']) assert.equal(await call(env, 'POST', {...body, subscription: {...p.subscription, endpoint}}), 400, endpoint);
  assert.equal(await call(env, 'POST', {...body, state: 'tx'}), 400); assert.equal(await call(env, 'POST', {...body, state: 'constructor'}), 400); assert.equal(await call(env, 'GET'), 405);
  for (const host of ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com', 'wns2-by3p.notify.windows.com']) assert.ok(readDevice({...body, subscription: {...p.subscription, endpoint: `https://${host}/x`}}), host);
  assert.equal(await call(env, 'POST', body), 204); assert.equal(await call(env, 'POST', {...body, state: 'nc'}), 204);
  assert.deepEqual(env.DB.rows().map(r => r.state), ['nc']);
});

test('service worker: shows the alert, shows something even if it is garbled, and opens the right state', async () => {
  const on = {}, shown = [], opened = [];
  const self = {addEventListener: (k, f) => { on[k] = f; }, registration: {scope: SITE + '/app/', showNotification: async (t, o) => { shown.push({t, ...o}); }}, clients: {matchAll: async () => [], openWindow: async u => { opened.push(u); }}};
  vm.runInNewContext(read('docs/sw.js'), {self, URL, caches: {}, location: {origin: SITE}, String});
  const fire = async (k, e) => { let p; on[k]({...e, waitUntil: x => { p = x; }}); await p; };
  await fire('push', {data: {json: () => ({state: 'nm', title: 'New Mexico scratch games: 1 change', body: 'Top prizes gone: #608.'})}});
  await fire('push', {data: {json: () => { throw new Error('garbled'); }}}); await fire('push', {data: null});
  assert.deepEqual(shown.map(s => [s.t, s.body, s.tag]), [['New Mexico scratch games: 1 change', 'Top prizes gone: #608.', 'changes-nm'], ['Scratchtastic', 'A scratch game list changed.', 'changes-'], ['Scratchtastic', 'A scratch game list changed.', 'changes-']]);
  for (const state of ['nm', 'vt', 'https://elsewhere.example', undefined]) await fire('notificationclick', {notification: {close() {}, data: {state}}});
  assert.deepEqual(opened, ['./?state=nm', 'vt/', './', './']);
});

test('nothing is switched on: no address, no key, and no workflow deploys the sender', () => {
  assert.match(read('docs/alerts.js'), /const API = '', KEY = '';/);
  for (const f of ['deploy-cloudflare-pages.yml', 'update-data.yml']) assert.doesNotMatch(read('.github/workflows/' + f), /alerts\/|scratchtastic-alerts/);
});
