// Makes the key pair that signs alerts. Prints the public half; writes the private half to the file you name.
// Run it once: a new pair would cut off every device already signed up.
import {writeFileSync} from 'node:fs';
import {b64} from './push.mjs';
const file = process.argv[2];
if (!file) { console.error('Usage: node alerts/make-keys.mjs <file outside this repository for the private key>'); process.exit(1); }
const pair = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
const {kty, crv, x, y, d} = await crypto.subtle.exportKey('jwk', pair.privateKey);
writeFileSync(file, JSON.stringify({kty, crv, x, y, d}), {mode: 0o600, flag: 'wx'});
console.log(b64(await crypto.subtle.exportKey('raw', pair.publicKey)));
