// Web Push without a library: RFC 8291 (encryption), RFC 8188 (aes128gcm) and RFC 8292 (VAPID), on WebCrypto.
const te = new TextEncoder();
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const un64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const EC = {name: 'ECDH', namedCurve: 'P-256'};

async function hkdf(salt, ikm, info, length) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name: 'HKDF', hash: 'SHA-256', salt, info}, key, length * 8));
}
/** test: fixed keys and salt, so the RFC's own example can be checked. */
export async function encrypt(text, {p256dh, auth}, test) {
  const ua = un64(p256dh), pair = test?.pair || await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)), salt = test?.salt || crypto.getRandomValues(new Uint8Array(16));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, EC, false, [])}, pair.privateKey, 256));
  const ikm = await hkdf(un64(auth), shared, join(te.encode('WebPush: info\0'), ua, as), 32);
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: nonce}, key, join(te.encode(text), Uint8Array.of(2))));
  return join(salt, Uint8Array.of(0, 0, 16, 0), Uint8Array.of(as.length), as, sealed);
}

/** Signs once per push service and reuses it for the batch. */
export function signer(privateJwk, publicKey, subject, now = Date.now()) {
  const made = new Map();
  let key;
  return origin => {
    if (!made.has(origin)) made.set(origin, (async () => {
      key ||= crypto.subtle.importKey('jwk', JSON.parse(privateJwk), {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
      const head = b64(te.encode(JSON.stringify({typ: 'JWT', alg: 'ES256'}))) + '.' + b64(te.encode(JSON.stringify({aud: origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject})));
      const sig = await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, await key, te.encode(head));
      return `vapid t=${head}.${b64(sig)}, k=${publicKey}`;
    })());
    return made.get(origin);
  };
}

export async function send(device, payload, {sign, ttl, send: go = fetch}) {
  const body = await encrypt(JSON.stringify(payload), device);
  return go(device.endpoint, {method: 'POST', body, redirect: 'manual', headers: {
    'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(ttl), urgency: 'low', topic: 'changes', authorization: await sign(new URL(device.endpoint).origin)}});
}
