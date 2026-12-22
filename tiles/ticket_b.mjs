// Scratchtastic ticket art, direction B: "Harpstar Gold Foil".
//
// A luxe, engraved, Afrofuturist art-deco card: Void Black and deep jade grounds, gold foil
// linework, fine engraved hatching and guilloche instead of flat colour, a Kemetic-inspired
// stepped frame, and price tiers told by the foil (Nile teal, copper, silver, gold, royal gold,
// astral holo) and by how rich the frame ornament gets.
//
//   ticketSVG_B({ id: 1946, cost: 10, top: 250000, topLabel: '$250,000', name: 'TRIPLE CASH PAYOUT' })
//
// Rules this file keeps: the game's name is never drawn (theme words only pick a picture);
// nothing imitates a real ticket, brand, mascot, character or landmark; no barcodes, serials,
// validation boxes or lottery names; symbols are drawn as shapes, never font glyphs; system
// fonts only; the same game always gets the same card. Self-contained: no imports.

import { readFileSync } from 'node:fs';

let MARK = '';
try {
  MARK = readFileSync(new URL('./harpstar-mark.b64', import.meta.url), 'utf8').trim().replace(/^data:image\/png;base64,/, '');
} catch { MARK = ''; }

// ---------------------------------------------------------------- small helpers
function hash(text) {
  let h = 2166136261 >>> 0;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (lo, hi) => Math.floor(next.range(lo, hi + 1));
  next.pick = list => list[Math.floor(next() * list.length)];
  return next;
}
const F = n => +(+n).toFixed(1);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "'Trebuchet MS',Verdana,Arial,sans-serif";

// Four-point star (the star in Harp's mark), drawn as a path.
function star4(x, y, r, k = .17) {
  const i = r * k;
  return `M${F(x)} ${F(y - r)}Q${F(x + i)} ${F(y - i)} ${F(x + r)} ${F(y)}Q${F(x + i)} ${F(y + i)} ${F(x)} ${F(y + r)}Q${F(x - i)} ${F(y + i)} ${F(x - r)} ${F(y)}Q${F(x - i)} ${F(y - i)} ${F(x)} ${F(y - r)}Z`;
}
const circ = (x, y, r) => `M${F(x - r)} ${F(y)}a${F(r)} ${F(r)} 0 1 0 ${F(2 * r)} 0a${F(r)} ${F(r)} 0 1 0 ${F(-2 * r)} 0Z`;
const rect = (x, y, w, h) => `M${F(x)} ${F(y)}h${F(w)}v${F(h)}h${F(-w)}Z`;
const rrect = (x, y, w, h, r) => `M${F(x + r)} ${F(y)}h${F(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${F(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${F(-(w - 2 * r))}a${r} ${r} 0 0 1 ${-r} ${-r}v${F(-(h - 2 * r))}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const S = d => `<path class="s" d="${d}"/>`;          // foil outline
const L = d => `<path class="l" d="${d}"/>`;          // fine foil line
const T = d => `<path class="t" d="${d}"/>`;          // teal line
const K = d => `<path class="k" d="${d}"/>`;          // cream highlight
const G = d => `<path class="g" d="${d}"/>`;          // solid foil
const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const g = (x, y, s, body, rot = 0) => `<g transform="translate(${F(x)} ${F(y)})${rot ? ` rotate(${F(rot)})` : ''}${s !== 1 ? ` scale(${F(s * 100) / 100})` : ''}">${body}</g>`;

// Engraved shape: dark ground, fine gold hatch, dense cross-hatch on the shadow side (lower
// right, clipped by #sh in local space), then a foil outline. The path is stored once in defs.
let DEFS = [], NID = 0;
function E(d, opt = '') {
  const id = 'e' + (NID++).toString(36);
  DEFS.push(`<path id="${id}" d="${d}"/>`);
  const u = c => `<use xlink:href="#${id}" class="${c}"/>`;
  const o = opt.includes('o');
  const base = u(o ? 'g' : opt.includes('r') ? 'rr' : opt.includes('p') ? 'pp' : opt.includes('v') ? 'sv' : opt.includes('j') ? 'j' : 'f');
  return base + (opt.includes('n') ? '' : u(o ? 'hk' : 'h')) + `<use xlink:href="#${id}" class="${o ? 'xk' : 'x'}" clip-path="url(#sh)"/>` + u(o ? 'sk' : 's');
}
const txt = (x, y, size, s, cls, extra = '') => `<text x="${F(x)}" y="${F(y)}" font-family="${SERIF}" font-weight="700" font-size="${size}" text-anchor="middle" class="${cls}"${extra}>${esc(s)}</text>`;

// ---------------------------------------------------------------- engraved emblems (drawn around 0,0, ~110px)
function coin(x, y, r) {
  return E(circ(x, y, r)) + `<circle cx="${F(x)}" cy="${F(y)}" r="${F(r * .74)}" class="l"/>` +
    `<circle cx="${F(x)}" cy="${F(y)}" r="${F(r - 1.6)}" class="l" stroke-dasharray="1 1.6"/>` + G(star4(x, y, r * .5));
}
function coinStack(x, y, n, r = 13) {
  let s = '';
  for (let i = 0; i < n; i++) s += E(`M${F(x - r)} ${F(y - i * 5)}a${r} 4.5 0 0 0 ${2 * r} 0v-5a${r} 4.5 0 0 0 ${-2 * r} 0Z`, 'n') ;
  return s + `<ellipse cx="${F(x)}" cy="${F(y - n * 5)}" rx="${r}" ry="4.5" class="g"/><ellipse cx="${F(x)}" cy="${F(y - n * 5)}" rx="${r * .6}" ry="2.6" class="l"/>`;
}
const heart = s => { s = +s; const f = v => F(v * s); return `M0 ${8 * s}C${-13 * s} ${-2 * s} ${-12 * s} ${-12 * s} ${-5.5 * s} ${-12 * s}C${-2 * s} ${-12 * s} 0 ${-9 * s} 0 ${-7 * s}C0 ${-9 * s} ${2 * s} ${-12 * s} ${5.5 * s} ${-12 * s}C${12 * s} ${-12 * s} ${13 * s} ${-2 * s} 0 ${8 * s}Z`.replace(/-?\d+\.\d{2,}/g, m => F(m)); };
const spade = s => (`M0 ${-12 * s}C${13 * s} ${-1 * s} ${12 * s} ${7 * s} ${5 * s} ${7 * s}C${3 * s} ${7 * s} ${1.4 * s} ${5.5 * s} ${1 * s} ${4 * s}L${3 * s} ${11 * s}H${-3 * s}L${-1 * s} ${4 * s}C${-1.4 * s} ${5.5 * s} ${-3 * s} ${7 * s} ${-5 * s} ${7 * s}C${-12 * s} ${7 * s} ${-13 * s} ${-1 * s} 0 ${-12 * s}Z`).replace(/-?\d+\.\d{2,}/g, m => F(m));
const diamondS = s => `M0 ${-12 * s}L${9 * s} 0L0 ${12 * s}L${-9 * s} 0Z`;
const club = s => circ(0, -6 * s, 5 * s) + circ(-6 * s, 2 * s, 5 * s) + circ(6 * s, 2 * s, 5 * s) + `M-1.5 ${2 * s}L${-3 * s} ${11 * s}H${3 * s}L1.5 ${2 * s}Z`;

const EM = {
  coins: () => coinStack(-30, 40, 5) + coinStack(28, 44, 3) + coin(0, -4, 34) + coin(42, -30, 13),
  cash: () => {
    const brick = (dx, dy) => {
      let s = E(`M${-50 + dx} ${-6 + dy}L${6 + dx} ${-30 + dy}L${54 + dx} ${-10 + dy}L${-2 + dx} ${14 + dy}Z`) +
        E(`M${-50 + dx} ${-6 + dy}L${-2 + dx} ${14 + dy}V${40 + dy}L${-50 + dx} ${20 + dy}Z`, 'n') +
        E(`M${-2 + dx} ${14 + dy}L${54 + dx} ${-10 + dy}V${16 + dy}L${-2 + dx} ${40 + dy}Z`, 'n');
      let e = '';
      for (let k = 4; k < 26; k += 3.2) e += `M${-50 + dx} ${F(-6 + dy + k)}L${-2 + dx} ${F(14 + dy + k)}L${54 + dx} ${F(-10 + dy + k)}`;
      s += L(e);
      s += P(`M${-26.5 + dx} ${-16.1 + dy}L${-17.5 + dx} ${-19.9 + dy}L${30.5 + dx} ${0.1 + dy}V${26.1 + dy}L${21.5 + dx} ${29.9 + dy}V${3.9 + dy}Z`, 'url(#fo)', ' stroke="#040407" stroke-width=".8"');
      s += `<ellipse cx="${-12 + dx}" cy="${-8 + dy}" rx="13" ry="6" transform="rotate(-22 ${-12 + dx} ${-8 + dy})" class="t"/>`;
      return s;
    };
    return brick(-14, -16) + brick(8, 14) + K('M-54 14L-4 -6') + G(star4(14, -2, 5));
  },
  bag: (v = {}) => {
    const d = 'M-30 44C-52 44-54 12-36-6C-26-16-15-20-13-27L-22-42C-8-37 8-37 22-42L13-27C15-20 26-16 36-6C54 12 52 44 30 44Z';
    let s = E(d, 'j') + E('M-15-29Q0-22 15-29L14-21Q0-14-14-21Z', 'n') + P('M-15-29Q0-22 15-29L14-21Q0-14-14-21Z', 'url(#fo)', ' opacity=".9"');
    s += K('M-38 4C-42 16-38 30-28 38');
    if (v.eyes) {
      s += `<circle cx="-12" cy="4" r="10" fill="#F0EEE9" stroke="#040407"/><circle cx="13" cy="2" r="12" fill="#F0EEE9" stroke="#040407"/>` +
        `<circle cx="-9" cy="7" r="4.5" fill="#040407"/><circle cx="16" cy="6" r="5.2" fill="#040407"/>` +
        S('M-14 26Q0 34 14 26') + P('M-8 27.6l2 4 2-3.2 2 3.4 2-3.6', 'none', ' stroke="#F0EEE9" stroke-width="1.2"');
    } else {
      s += `<circle cx="0" cy="16" r="17" class="l"/>` + txt(0, 28, 32, '$', 'g', ' stroke="#040407" stroke-width="1"');
    }
    return s;
  },
  vault: () => {
    let s = E(rrect(-58, -50, 22, 100, 4), 'n') + E(circ(0, 0, 50)) + `<circle r="41" class="l"/>`;
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; s += `<circle cx="${F(45.5 * Math.cos(a))}" cy="${F(45.5 * Math.sin(a))}" r="1.9" class="g"/>`; }
    s += E(circ(0, 0, 30), 'n') + `<circle r="22" class="l" stroke-dasharray="2 2"/>`;
    let sp = '';
    for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + .3, c = Math.cos(a) * 27, d = Math.sin(a) * 27; sp += `M${F(-c)} ${F(-d)}L${F(c)} ${F(d)}`; }
    s += `<path d="${sp}" stroke="url(#fo)" stroke-width="4" stroke-linecap="round"/>`;
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .3; s += `<circle cx="${F(27 * Math.cos(a))}" cy="${F(27 * Math.sin(a))}" r="4" class="g"/>`; }
    return s + E(circ(0, 0, 9), 'n') + G(star4(0, 0, 6)) + K('M-34-36A50 50 0 0 1 10-49');
  },
  treasury: () => {
    const ob = x => E(`M${x - 8} 52L${x - 5} -34L${x} -48L${x + 5} -34L${x + 8} 52Z`) + L(`M${x} -40V44M${x - 5} -30H${x + 5}`) + G(star4(x, -54, 5));
    let s = `<circle cx="0" cy="-8" r="30" class="t" stroke-dasharray="1 2"/>` + E(circ(0, -8, 22)) + `<circle cx="0" cy="-8" r="15" class="l"/>` + G(star4(0, -8, 11));
    s += E('M-34 52V44H-26V36H-18V28H18V36H26V44H34V52Z');
    s += ob(-44) + ob(44);
    s += E('M-12 22L-6 14H6L12 22L0 30Z', 'n') + L('M-12 22H12M-6 14L0 30L6 14');
    return s;
  },
  summit: () => {
    let s = `<circle cx="6" cy="-6" r="40" class="t" stroke-dasharray="1 2"/>` + E(circ(6, -6, 28), 'n') + `<circle cx="6" cy="-6" r="20" class="l"/>`;
    s += E('M-66 52L-26 -2L-14 10L6 -30L30 0L40 -8L68 52Z');
    s += P('M-4 -14L6 -30L19 -14L13 -10L8 -17L2 -8Z', '#F0EEE9', ' opacity=".92"') + P('M-31 4L-26 -2L-19 5Z', '#F0EEE9', ' opacity=".8"');
    s += L('M-40 30L-26 18L-12 26L6 8L24 22L38 14L52 32');
    s += g(6, -48, .42, EM.crown());
    return s;
  },
  crown: () => E('M-34 16L-38-18L-18 0L0-28L18 0L38-18L34 16Z') + E(rect(-34, 16, 68, 10), 'n') +
    [[-38, -18], [0, -28], [38, -18]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" class="g"/>`).join('') +
    `<circle cx="0" cy="21" r="3" class="q"/><circle cx="-18" cy="21" r="2.4" fill="#F0EEE9"/><circle cx="18" cy="21" r="2.4" fill="#F0EEE9"/>`,
  cards: (v, R) => {
    const card = (rot, x, y, letter, suit, red) => g(x, y, 1, E(rrect(-24, -34, 48, 68, 5), 'pn') +
      `<path d="${rrect(-20, -30, 40, 60, 3)}" class="l"/>` + txt(-14, -18, 11, letter, red ? 'r' : 'i') +
      g(0, 4, 1.25, P(suit(1), red ? '#7a1420' : '#0b0b10')) , rot);
    return card(-18, -26, 6, 'K', club, 0) + card(16, 26, 6, 'Q', heart, 1) + card(0, 0, -4, 'A', spade, 0) + coinStack(-50, 56, 3, 10) + coinStack(50, 56, 4, 10);
  },
  gem: (v = {}) => {
    let s;
    if (v.emerald) {
      s = E('M-30-42H30L44-28V28L30 42H-30L-44 28V-28Z', 'n') + P('M-30-42H30L44-28V28L30 42H-30L-44 28V-28Z', '#1AB8A0', ' opacity=".28"') +
        L('M-22-32H22L32-22V22L22 32H-22L-32 22V-22ZM-14-22H14L20-16V16L14 22H-14L-20 16V-16ZM-30-42L-14-22M30-42L14-22M44 28L20 16M-44 28L-20 16M44-28L20-16M-44-28L-20-16M30 42L14 22M-30 42L-14 22') +
        `<path d="M-14-22H14L20-16V16L14 22H-14L-20 16V-16Z" fill="url(#hx)"/>`;
    } else {
      s = E('M-52-12L-32-36H32L52-12L0 50Z') +
        L('M-52-12H52M-32-36L-18-12L0-36L18-12L32-36M-18-12L0 50L18-12M-52-12L0 50M52-12L0 50M-36-12L0 50M36-12L0 50') +
        P('M-32-36L-18-12L0-36Z', '#F0EEE9', ' opacity=".35"') + P('M0-36L18-12L32-36Z', '#1AB8A0', ' opacity=".25"');
    }
    s += K('M-26-30L-14-30');
    if (v.num) s += E(circ(40, 34, 15), 'n') + `<circle cx="40" cy="34" r="11.5" class="l"/>` + txt(40, 41, 19, v.num, 'g');
    return s;
  },
  seven: (v = {}) => {
    const d = 'M-34-48H38V-34C14-8 4 18 2 48H-18C-16 18-4-10 16-32H-34Z';
    let s = `<path d="${d}" fill="#000" opacity=".55" transform="translate(4 4)"/>` + E(d, 'o') + K('M-30-44H32') + `<path d="M-28-41H30V-35C8-8-1 18-4 42" fill="none" stroke="#fff6d0" stroke-width=".7" opacity=".7"/>`;
    if (v.many) s = g(-48, 14, .45, E(d)) + g(48, 14, .45, E(d)) + s;
    return s;
  },
  multi: (v = {}) => {
    let s = `<circle r="56" class="t" stroke-dasharray="1 2.4"/>` + E(circ(0, 0, 48)) + `<circle r="40" class="l"/><circle r="36" class="l" stroke-dasharray="3 2"/>`;
    if (v.n === '+') s += P('M-22-6H22V6H-22ZM-6-22H6V22H-6Z', 'url(#gv)', ' stroke="#040407" stroke-width="1.2"');
    else s += P('M-28-15L-24-19L-14-9L-4-19L0-15L-10-5L0 5L-4 9L-14-1L-24 9L-28 5L-18-5Z', 'url(#gv)', ' stroke="#040407" stroke-width="1"') +
      txt(15, 14, 46, String(v.n || 3), 'g', ' stroke="#040407" stroke-width="1.4"');
    return s;
  },
  comet: () => {
    let t = '';
    for (let i = -3; i <= 3; i++) t += `M${F(18 + i * 1.5)} ${F(-16 + i * 3)}Q${F(-14 + i * 4)} ${F(2 + i * 2)} ${F(-64 + i * 3)} ${F(48 + i * 4)}`;
    return `<path d="${t}" fill="none" stroke="url(#svg)" stroke-width="1.1" stroke-linecap="round"/>` +
      `<path d="${star4(-30, 22, 4)}${star4(-48, 36, 3)}${star4(-6, 6, 3)}" fill="#e8ecf0"/>` +
      `<circle cx="24" cy="-20" r="24" class="t" stroke-dasharray="1 2"/>` +
      P(star4(24, -20, 30), 'url(#svg)', ' stroke="#040407" stroke-width="1"') + `<circle cx="24" cy="-20" r="5" fill="#fff"/>`;
  },
  word: (v = {}, R) => {
    const L8 = 'AEIRSTNLOUMHCDBGPKYW';
    let s = '';
    const size = 21, gap = 3, n = 4, w = n * size + (n - 1) * gap, x0 = -w / 2, y0 = -w / 2;
    const cols = ['#C9920F', '#1AB8A0', '#b8683a', '#efe6cf'];
    if (v.cube) {
      const top = 'M0-48L46-22L0 4L-46-22Z', lf = 'M-46-22L0 4V56L-46 30Z', rt = 'M46-22L0 4V56L46 30Z';
      s += E(lf, 'n') + E(rt) + P(top, '#efe6cf', ' stroke="url(#fo)" stroke-width="1.6"');
      let gl = '';
      for (let i = 1; i < 3; i++) {
        const t = i / 3;
        gl += `M${F(-46 * (1 - t))} ${F(-22 + 26 * t - 26 * (1 - t) * 0)}`;
      }
      // grid lines on the three faces
      let a = '', b = '';
      for (let i = 1; i < 3; i++) {
        const t = i / 3;
        a += `M${F(-46 + 46 * t)} ${F(-22 - 26 * t)}L${F(46 * t)} ${F(4 - 26 * t)}M${F(-46 + 46 * t)} ${F(-22 + 26 * t)}L${F(46 * t)} ${F(-48 + 26 * t)}`;
        b += `M${F(-46 + 46 * t)} ${F(-22 + 26 * t)}V${F(30 + 26 * t)}M-46 ${F(-22 + 52 * t)}L0 ${F(4 + 52 * t)}M${F(46 * t)} ${F(4 - 26 * t)}V${F(56 - 26 * t)}M46 ${F(-22 + 52 * t)}L0 ${F(4 + 52 * t)}`;
      }
      s += `<path d="${a}" stroke="#7a5a1a" stroke-width=".8"/>` + L(b);
      for (let i = 0; i < 3; i++) {
        const cx = -15 + i * 15, cy = -22 + (i - 1) * 0;
        s += `<text font-family="${SERIF}" font-weight="700" font-size="11" text-anchor="middle" class="i" transform="matrix(.87 .49 -.87 .49 ${F(cx)} ${F(cy - 2 + (i - 1) * -8.5)})" y="4">${R.pick(L8.split(''))}</text>`;
      }
      return s;
    }
    s += E(rrect(x0 - 6, y0 - 6, w + 12, w + 12, 4), 'n');
    const tiles = {};
    let lets = '', s2 = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const x = x0 + c * (size + gap), y = y0 + r * (size + gap), blank = R() < .22;
      const fill = blank ? '#040407' : v.color ? cols[(r * 3 + c * 2 + (R() < .5 ? 1 : 0)) % 4] : '#efe6cf';
      tiles[fill] = (tiles[fill] || '') + rrect(x, y, size, size, 2);
      if (!blank) lets += `<text x="${F(x + size / 2)}" y="${F(y + size - 5.5)}">${R.pick(L8.split(''))}</text>`;
      if (!blank && R() < .18) s2 += `<text x="${F(x + 2.5)}" y="${F(y + 6.5)}">${1 + r * 4 + c}</text>`;
    }
    for (const [fl, d] of Object.entries(tiles)) s += `<path d="${d}" fill="${fl}" stroke="url(#gd)" stroke-width=".8"/>`;
    s += `<g font-family="${SERIF}" font-weight="700" font-size="13" text-anchor="middle" fill="#120d06">${lets}</g><g font-family="${SANS}" font-size="5" fill="#5a4520">${s2}</g>`;
    if (v.crab) s = g(0, -14, .84, s) + g(0, 66, 1, E('M-30 0C-30-18-16-26 0-26C16-26 30-18 30 0Z') +
      E('M-30-8C-46-12-50-28-40-34L-34-26L-40-24C-40-18-34-14-28-14Z', 'n') + E('M30-8C46-12 50-28 40-34L34-26L40-24C40-18 34-14 28-14Z', 'n') +
      `<path d="M-8-26V-34M8-26V-34" stroke="url(#fo)" stroke-width="2"/><circle cx="-8" cy="-36" r="4" fill="#F0EEE9" stroke="#040407"/><circle cx="8" cy="-36" r="4" fill="#F0EEE9" stroke="#040407"/><circle cx="-7.4" cy="-35.4" r="1.8" fill="#040407"/><circle cx="8.6" cy="-35.4" r="1.8" fill="#040407"/>`);
    return s;
  },
  golf: (v, R) => {
    let s = E('M-70 52Q-30 22 0 24Q40 24 70 52Z') + L('M-50 44Q0 30 50 44M-36 50Q0 38 36 50');
    s += `<ellipse cx="12" cy="34" rx="9" ry="3" fill="#040407" stroke="url(#fo)"/>`;
    s += `<path d="M12 34V-50" class="m" stroke-width="2.2"/>` + P('M12-50Q30-46 46-40Q30-34 12-28Z', 'url(#gv)', ' stroke="#040407" stroke-width=".8"') + `<path d="M14-44Q28-41 38-40" class="k"/>`;
    s += E(circ(-24, 30, 8), 'v') + `<circle cx="-26" cy="28" r=".9" fill="#8a929b"/><circle cx="-22" cy="31" r=".9" fill="#8a929b"/><circle cx="-26" cy="33" r=".9" fill="#8a929b"/><circle cx="-21" cy="26.5" r=".9" fill="#8a929b"/>`;
    return s;
  },
  carnival: () => {
    let s = E('M-48 2V50H48V2Z', 'n');
    let st = '';
    for (let i = 0; i < 8; i += 2) st += rect(-48 + i * 12, 2, 12, 48);
    s += `<path d="${st}" fill="url(#hx)"/>` + L('M-36 2V50M-24 2V50M-12 2V50M0 2V50M12 2V50M24 2V50M36 2V50');
    s += E('M-54 4Q-24-6 0-46Q24-6 54 4Z');
    let sc = 'M-54 4';
    for (let i = 0; i < 9; i++) sc += `q6 9 12 0`;
    s += P(sc.replace('M-54 4', 'M-54 4') + 'V4Z', 'url(#fo)');
    s += P('M-10 50V26Q0 16 10 26V50Z', '#040407', ' stroke="url(#fo)"');
    s += `<path d="M0-46V-62" class="m" stroke-width="1.6"/>` + P('M0-62L16-58L0-53Z', '#1AB8A0');
    s += L('M-54 4L-74-24M54 4L74-24') + `<path d="M-74-24L-62-12L-66-4ZM74-24L62-12L66-4Z" class="g"/>`;
    return s;
  },
  clover: (v = {}) => {
    let s = '';
    if (v.shoe) s += g(v.flip ? -26 : 26, 18, .8, E('M-30-34C-42 8-26 40 0 40C26 40 42 8 30-34L17-34C25 4 14 27 0 27C-14 27-25 4-17-34Z') +
      [[-31, -20], [-30, -2], [-24, 14], [31, -20], [30, -2], [24, 14]].map(([x, y]) => `<circle cx="${F(x * .82)}" cy="${y}" r="2" fill="#040407" stroke="url(#fo)" stroke-width=".6"/>`).join(''), v.flip ? -14 : 14);
    const leaf = 'M0 0C-4-6-24-14-20-30C-17-40-3-38 0-29C3-38 17-40 20-30C24-14 4-6 0 0Z';
    s += `<path d="M2 4Q12 30 2 54" fill="none" stroke="url(#fo)" stroke-width="4" stroke-linecap="round"/>`;
    for (let i = 0; i < 4; i++) s += g(0, 0, 1, E(leaf, 'j') + L('M0-3V-26'), 45 + i * 90);
    s += `<circle r="5" class="g"/>` + K('M-22-14C-26-18-28-26-24-32');
    if (v.bolt) s += g(42, -26, .5, E('M8-56L-26 4H-4L-16 56L28-10H6L20-56Z'));
    return s;
  },
  fire: () => {
    const d = 'M0 52C-30 52-44 32-40 8C-38-8-26-16-24-32C-14-22-12-12-12-6C-8-20 0-38-4-56C14-44 26-24 24-4C30-10 32-18 30-26C42-12 46 10 40 26C34 44 20 52 0 52Z';
    return E(d, 'r') + P('M0 52C-14 52-20 40-18 28C-16 16-8 10-6-2C2 8 4 14 4 20C10 14 12 8 12 2C20 14 22 28 16 40C12 48 6 52 0 52Z', 'url(#gv)', ' stroke="#040407" stroke-width=".8"') +
      P('M0 52C-6 52-8 46-7 40C-6 34-2 30-1 24C3 30 6 36 6 42C6 48 4 52 0 52Z', '#fff3c4') + K('M-34 6C-36-4-30-12-26-20');
  },
  bolt: (v = {}) => {
    let s = E('M-62-26C-62-40-46-46-36-40C-30-54-8-56 0-44C8-56 32-54 36-40C48-46 64-36 58-24Z') + L('M-52-32H50M-44-38H40');
    const b = 'M8-36L-22 10H-2L-14 58L26 0H6L18-36Z';
    for (let i = 1; i < (v.n || 1); i++) s += g(i % 2 ? -40 : 40, 8, .55, E(b));
    s += `<path d="${b}" fill="#000" opacity=".5" transform="translate(3 3)"/>` + E(b, 'o') + K('M6-32L-16 6');
    return s;
  },
  bingo: (v = {}, R) => {
    if (v.kind === 'clock') return EM.clock();
    if (v.kind === 'pixel') {
      const m = ['00011000', '00011000', '00111100', '11111111', '11111111', '00111100', '00011000', '00011000'];
      let s = E(rrect(-50, -50, 100, 100, 4), 'n');
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const on = m[r][c] === '1';
        s += `<rect x="${-46 + c * 11.5}" y="${-46 + r * 11.5}" width="10" height="10" fill="${on ? ((r + c) % 3 ? '#C9920F' : '#ffe9a8') : (R() < .25 ? '#1AB8A0' : '#0c1512')}" ${on ? '' : 'opacity=".9"'}/>`;
      }
      return s;
    }
    if (v.kind === 'grid') {
      let s = E(rrect(-50, -52, 100, 104, 4), 'n'), cells = '', dots = '', nums = '', st = '';
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
        const x = -46 + c * 18.5, y = -48 + r * 19.5;
        cells += rrect(x, y, 16.5, 17.5, 1.5);
        if (r === 2 && c === 2) st = star4(x + 8.25, y + 8.75, 7.5);
        else if (R() < .32) dots += circ(x + 8.25, y + 8.75, 6.4);
        else nums += `<text x="${F(x + 8.25)}" y="${F(y + 12.5)}">${1 + c * 15 + R.int(0, 14)}</text>`;
      }
      return s + `<path d="${cells}" fill="#efe6cf" stroke="url(#gd)" stroke-width=".6"/><path d="${dots}" fill="#1AB8A0" opacity=".85"/>` + P(st, 'url(#gv)') +
        `<g font-family="${SERIF}" font-weight="700" font-size="9" text-anchor="middle" fill="#1a130a">${nums}</g>`;
    }
    // jackpot: three engraved balls
    const ball = (x, y, r, n) => E(circ(x, y, r)) + `<circle cx="${x}" cy="${y}" r="${F(r * .56)}" fill="#efe6cf" stroke="url(#fo)"/>` + txt(x, y + r * .22, F(r * .6), n, 'i') + K(`M${F(x - r * .7)} ${F(y - r * .3)}A${r} ${r} 0 0 1 ${F(x - r * .1)} ${F(y - r * .8)}`);
    return ball(-36, 24, 22, R.int(1, 75)) + ball(36, 26, 20, R.int(1, 75)) + ball(0, -10, 32, R.int(1, 75));
  },
  clock: (v = {}) => {
    let s = E(circ(0, 0, 50)) + `<circle r="42" fill="#efe6cf" stroke="url(#fo)" stroke-width="1.2"/><circle r="38" fill="none" stroke="#7a5a1a" stroke-width=".5"/>`;
    let tk = '';
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; tk += `M${F(34 * Math.sin(a))} ${F(-34 * Math.cos(a))}L${F(39 * Math.sin(a))} ${F(-39 * Math.cos(a))}`; }
    s += `<path d="${tk}" stroke="#1a130a" stroke-width="2"/>`;
    s += `<path d="M0 0L-2-30M0 0L3-22" stroke="#1a130a" stroke-width="3" stroke-linecap="round"/><circle r="3.4" class="g"/>`;
    if (v.bow) s += g(0, -54, 1, P('M0 0C-18-16-28 2 0 0ZM0 0C18-16 28 2 0 0Z', '#7a1420', ' stroke="url(#fo)"') + `<circle r="3" class="g"/>`);
    else s += E(rrect(-8, -60, 16, 8, 2), 'n') + E(circ(-38, -40, 9), 'n') + E(circ(38, -40, 9), 'n');
    return s;
  },
  gift: (v = {}) => {
    const box = (x, y, w, h, c) => E(rect(x - w / 2, y, w, h)) + P(rect(x - w / 2 - 3, y - 9, w + 6, 10), c, ' stroke="url(#fo)"') +
      P(rect(x - 3.5, y - 9, 7, h + 9), 'url(#fo)') + P(`M${x} ${y - 9}C${x - 16} ${y - 26} ${x - 24} ${y - 10} ${x} ${y - 9}ZM${x} ${y - 9}C${x + 16} ${y - 26} ${x + 24} ${y - 10} ${x} ${y - 9}Z`, 'url(#gv)', ' stroke="#040407" stroke-width=".6"');
    if (v.stack) return box(-30, 22, 40, 30, '#7a1420') + box(30, 16, 46, 36, '#0f5c4a') + box(0, -24, 36, 26, '#3a2a6a');
    return box(0, -4, 72, 54, '#7a1420');
  },
  chest: () => {
    let s = '';
    let rays = '';
    for (let i = 0; i < 11; i++) { const a = -Math.PI + .25 + i * .27; rays += `M0 -4L${F(70 * Math.cos(a))} ${F(-4 + 70 * Math.sin(a))}`; }
    s += `<path d="${rays}" stroke="#ffe9a8" stroke-width=".7" opacity=".55"/>`;
    s += E('M-46-2L-40-38Q0-52 40-38L46-2Z', 'n') + L('M-40-38Q0-52 40-38');
    s += coin(-16, -10, 9) + coin(8, -14, 10) + coin(24, -6, 8);
    s += E('M-48 0H48V44H-48Z') + E('M-48-2H48V8H-48Z', 'n');
    s += P('M-34-2V44H-26V-2ZM26-2V44H34V-2Z', 'url(#fo)');
    s += E(rrect(-7, 8, 14, 16, 2), 'n') + `<circle cy="14" r="2" fill="#040407"/>` + K('M-44 12V38');
    return s;
  },
  mistletoe: () => {
    const leaf = (x, y, rot) => g(x, y, 1, E('M0 0C8-6 26-6 34 0C26 6 8 6 0 0Z') + L('M2 0H30'), rot);
    let s = `<path d="M0-50Q4-20 0 0M0 0Q-20 10-30 26M0 0Q20 10 30 26M0 0Q2 18 0 36" fill="none" stroke="url(#fo)" stroke-width="2.4" stroke-linecap="round"/>`;
    s += leaf(0, 0, 200) + leaf(0, 0, -20) + leaf(-30, 26, 150) + leaf(30, 26, 30) + leaf(0, 36, 80) + leaf(-14, 12, 230) + leaf(14, 12, -50);
    for (const [x, y] of [[-4, 4], [4, 6], [0, -2], [-26, 24], [-22, 30], [27, 25], [23, 30], [2, 38]]) s += `<circle cx="${x}" cy="${y}" r="3.6" fill="#F0EEE9" stroke="url(#fo)" stroke-width=".8"/>`;
    s += g(0, -52, 1, P('M0 0C-20-16-30 4 0 0ZM0 0C20-16 30 4 0 0ZM0 0L-10 18L-4 16ZM0 0L10 18L4 16Z', '#7a1420', ' stroke="url(#fo)"') + `<circle r="3" class="g"/>`);
    return s;
  },
  snowflake: () => {
    let a = '';
    for (let i = 0; i < 6; i++) {
      const t = i * Math.PI / 3, c = Math.cos(t), s = Math.sin(t);
      const p = (u, v) => `${F(u * c - v * s)} ${F(u * s + v * c)}`;
      a += `M${p(8, 0)}L${p(50, 0)}M${p(24, 0)}L${p(34, -10)}M${p(24, 0)}L${p(34, 10)}M${p(36, 0)}L${p(44, -8)}M${p(36, 0)}L${p(44, 8)}`;
    }
    return `<path d="${a}" stroke="#040407" stroke-width="6" stroke-linecap="round"/><path d="${a}" stroke="url(#fo)" stroke-width="3.6" stroke-linecap="round"/><path d="${a}" stroke="#fff3c4" stroke-width=".8" opacity=".8"/>` +
      E('M0-10L8.7-5V5L0 10L-8.7 5V-5Z', 'n') + G(star4(0, 0, 5));
  },
  party: (v = {}, R) => {
    let s = '';
    const burst = (x, y, r, col) => {
      let d = '';
      const n = 18;
      for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; d += `M${F(x + r * .25 * Math.cos(a))} ${F(y + r * .25 * Math.sin(a))}L${F(x + r * Math.cos(a))} ${F(y + r * Math.sin(a))}`; }
      let dots = '';
      for (let i = 0; i < n; i++) { const a = (i + .5) * 2 * Math.PI / n; dots += circ(x + r * 1.08 * Math.cos(a), y + r * 1.08 * Math.sin(a), 1.3); }
      return `<path d="${d}" stroke="${col}" stroke-width="1.2" stroke-linecap="round"/><path d="${dots}" fill="${col}"/>`;
    };
    s += burst(-40, -28, 26, 'url(#fo)') + burst(42, -34, 22, '#1AB8A0') + burst(4, -50, 16, '#F0EEE9');
    if (v.clock) s += g(0, 18, .62, EM.clock());
    else {
      s += E('M-14 52L0-4L14 52Z') + L('M-7 24H7M-10 38H10') + G(star4(0, -10, 8));
      s += `<path d="M-60 40C-40 20-30 50-10 30M60 46C44 26 30 52 14 34" fill="none" stroke="#F0EEE9" stroke-width="1.2" stroke-dasharray="3 2"/>`;
    }
    return s;
  },
  tictac: (v, R) => {
    let s = `<path d="M-15-48V48M15-48V48M-48-15H48M-48 15H48" stroke="#040407" stroke-width="7" stroke-linecap="round"/><path d="M-15-48V48M15-48V48M-48-15H48M-48 15H48" stroke="url(#fo)" stroke-width="4" stroke-linecap="round"/>`;
    const cells = [-31, 0, 31];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const x = cells[c], y = cells[r];
      if (r === c) s += `<path d="M${x - 9} ${y - 9}L${x + 9} ${y + 9}M${x + 9} ${y - 9}L${x - 9} ${y + 9}" stroke="#ffe9a8" stroke-width="4" stroke-linecap="round"/>`;
      else if (R() < .55) s += `<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="#1AB8A0" stroke-width="3.4"/>`;
    }
    s += `<path d="M-42-42L42 42" stroke="#F0EEE9" stroke-width="1.4" stroke-dasharray="4 3"/>`;
    return s;
  },
  forest: (v, R) => {
    const tree = 'M0-52L15-31H8L23-10H14L29 12H5V26H-5V12H-29L-14-10H-23L-8-31H-15Z';
    let s = g(-40, 16, .7, E(tree)) + g(42, 12, .78, E(tree)) + g(0, -4, 1.05, E(tree) + L('M0-44V20M-10-24L0-16L10-24M-16-2L0 8L16-2'));
    const foot = (x, y, r) => g(x, y, .62, P('M-8-8C-3-14 9-13 10-4C11 4 8 15 2 19C-4 22-11 18-11 9C-11 1-12-4-8-8Z', '#040407', ' stroke="url(#gd)" stroke-width="1.6"') +
      `<path d="M-6-3C-2-6 5-6 6 0M-7 6C-3 3 4 3 5 9" fill="none" class="l"/>` +
      [[-8, -15, 3.4], [-2, -19, 3.8], [4.5, -19, 3.4], [9.5, -15.5, 3], [12.5, -10, 2.5]].map(([a, b, c]) => `<circle cx="${a}" cy="${b}" r="${c}" fill="#040407" stroke="url(#gd)" stroke-width="1.2"/>`).join(''), r);
    s += foot(-44, 50, -8) + foot(-6, 44, 10) + foot(36, 52, -6) + foot(70, 44, 12);
    return s;
  },
  constellation: (v, R) => {
    let s = `<ellipse rx="62" ry="18" transform="rotate(-18)" class="${v.gold ? 'l' : 't'}"/><ellipse rx="54" ry="24" transform="rotate(24)" class="l" stroke-dasharray="2 3"/>`;
    const pts = [[-58, -30], [-34, -42], [-12, -26], [22, -46], [48, -22], [40, 24], [-44, 30]];
    s += `<path d="M${pts.map(p => p.join(' ')).join('L')}" fill="none" stroke="${v.gold ? '#e6c879' : '#1AB8A0'}" stroke-width=".8" opacity=".8"/>`;
    s += pts.map(([x, y], i) => i % 2 ? `<circle cx="${x}" cy="${y}" r="2.4" fill="#F0EEE9"/>` : P(star4(x, y, 5), 'url(#gv)')).join('');
    s += P(star4(0, 2, 42, .14), 'url(#gv)', ' stroke="#040407" stroke-width="1.2"') + L('M0-40V44M-40 2H40') + `<path d="M0-40L6 2L0 44" fill="#040407" opacity=".25"/>` + `<circle cx="0" cy="2" r="4" fill="#fff"/>`;
    return s;
  },
  potion: (v, R) => {
    const d = 'M-8-48H8V-22C28-14 40 2 40 18C40 38 22 50 0 50C-22 50-40 38-40 18C-40 2-28-14-8-22Z';
    let s = E(d, 'n') + P('M-38 14C-20 20 20 8 38 14C40 36 22 48 0 48C-22 48-40 36-38 14Z', '#1AB8A0', ' opacity=".55"') +
      `<path d="M-38 14C-20 20 20 8 38 14C40 36 22 48 0 48C-22 48-40 36-38 14Z" fill="url(#hd)"/>` + S(d);
    s += E(rrect(-11, -58, 22, 12, 2), 'n') + K('M-30 6C-34 16-32 28-24 36');
    for (const [x, y, r] of [[-12, 28, 4], [8, 34, 3], [16, 22, 2.4], [-2, 18, 2], [6, 4, 2.6], [-4, -8, 1.8]]) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#F0EEE9" stroke-width=".8"/>`;
    s += P(star4(28, -30, 7), '#F0EEE9') + P(star4(-30, -24, 5), 'url(#gv)');
    return s;
  },
  keys: () => {
    const key = 'M-46 0a16 16 0 1 0 32 0a16 16 0 1 0-32 0ZM-14-4H44V4H40V14H34V8H30V14H24V4H-14Z';
    let s = g(0, 30, 1, E(rect(-56, -18, 112, 50), 'n') + `<rect x="-50" y="-12" width="100" height="38" fill="none" class="l"/><ellipse cx="0" cy="7" rx="14" ry="12" class="t"/>` + txt(0, 14, 18, '$', 'g'), -8);
    s += `<circle cx="-34" cy="-32" r="14" fill="none" stroke="url(#fo)" stroke-width="3"/>`;
    s += g(-24, -20, .9, E(key) + `<circle cx="-30" cy="0" r="6" fill="#040407" stroke="url(#fo)"/>`, 28);
    s += g(-30, -18, .78, E(key) + `<circle cx="-30" cy="0" r="6" fill="#040407" stroke="url(#fo)"/>`, 74);
    return s;
  },
  campfire: () => {
    const log = rot => g(0, 40, 1, E(rrect(-50, -7, 100, 14, 7)) + L('M-40-2H30M-30 3H40') + E(circ(50, 0, 7), 'n') + `<circle cx="50" cy="0" r="4" class="l"/><circle cx="50" cy="0" r="1.6" class="l"/>`, rot);
    let s = g(0, -6, .82, EM.fire());
    s += log(-14) + log(14);
    s += `<path d="M-70 10L-24-6M70 4L26-12" stroke="url(#fo)" stroke-width="2"/>` + P(rrect(-30, -12, 12, 9, 3), '#F0EEE9', ' transform="rotate(-20 -24 -8)"') + P(rrect(20, -18, 12, 9, 3), '#F0EEE9', ' transform="rotate(-18 26 -14)"');
    return s;
  },
  cloche: () => {
    let s = `<ellipse cx="0" cy="22" rx="40" ry="9" fill="#ffe9a8" opacity=".55"/>`;
    let rays = '';
    for (let i = 0; i < 9; i++) { const a = -Math.PI + .5 + i * .27; rays += `M0 22L${F(80 * Math.cos(a))} ${F(22 + 50 * Math.sin(a))}`; }
    s += `<path d="${rays}" stroke="#ffe9a8" stroke-width=".8" opacity=".6"/>`;
    s += E('M-62 30a62 10 0 1 0 124 0a62 10 0 1 0-124 0Z', 'v') + `<ellipse cx="0" cy="30" rx="52" ry="7" class="l"/>`;
    s += g(10, -6, 1, E('M-46 8C-46-34 46-34 46 8Z', 'v') + E(rrect(-48, 6, 96, 6, 3), 'n') + E(circ(0, -30, 6), 'v') + K('M-34-6C-32-20-22-28-10-30'), -14);
    return s;
  },
  mug: () => {
    let s = '';
    s += `<path d="M-14-30C-20-40-8-46-14-56M0-30C-6-40 6-46 0-56M14-30C8-40 20-46 14-56" fill="none" stroke="#F0EEE9" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>`;
    s += E('M26-6C48-6 48 30 26 30V20C36 20 36 4 26 4Z', 'n');
    s += E('M-34-24H28V34Q28 46 16 46H-22Q-34 46-34 34Z');
    let z = '';
    for (let i = 0; i < 9; i++) z += `${i ? 'L' : 'M'}${-34 + i * 7.75} ${i % 2 ? 2 : 8}`;
    let z2 = '';
    for (let i = 0; i < 9; i++) z2 += `${i ? 'L' : 'M'}${-34 + i * 7.75} ${i % 2 ? 14 : 20}`;
    s += `<path d="${z}${z2}" fill="none" stroke="#1AB8A0" stroke-width="2"/>` + P(rect(-34, -24, 62, 5), 'url(#fo)');
    return s;
  },
  loteria: (v, R) => {
    const icons = {
      sun: '<circle r="7" fill="#1a130a"/>' + `<path d="${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `M${F(9 * Math.cos(a))} ${F(9 * Math.sin(a))}L${F(14 * Math.cos(a))} ${F(14 * Math.sin(a))}`; }).join('')}" stroke="#1a130a" stroke-width="2"/>`,
      moon: P('M5-10.9A12 12 0 1 0 5 10.9A11.5 11.5 0 0 1 5-10.9Z', '#1a130a'),
      heart: P(heart(1.3), '#7a1420'),
      star: P(star4(0, 0, 14), '#1a130a'),
      lotus: [-48, -24, 0, 24, 48].map(a => `<ellipse cx="0" cy="-5" rx="4.6" ry="9" transform="rotate(${a} 0 6)" fill="#c97b4a" stroke="#4a220c" stroke-width=".8"/>`).join('') + P('M-13 7Q0 16 13 7Q0 11-13 7Z', '#0f5c4a') + '<circle cx="0" cy="5" r="2.4" fill="#C9920F"/>',
      bell: P('M-10 7C-10-3-8-12 0-12C8-12 10-3 10 7L13 10H-13Z', '#1a130a') + '<circle cx="0" cy="12.5" r="2.6" fill="#1a130a"/><path d="M0-12V-15" stroke="#1a130a" stroke-width="2"/>',
    };
    const keys = Object.keys(icons);
    const sub = v.sub;
    if (sub === 4) {
      let s = `<circle r="48" class="t" stroke-dasharray="1 2"/>`;
      const rot0 = R.pick([0, 30]); keys.forEach((ic, i) => { const a = (rot0 - 90 + i * 60) * Math.PI / 180; s += g(48 * Math.cos(a), 48 * Math.sin(a) + 2, .62, E(rrect(-15, -21, 30, 42, 3), 'pn') + g(0, 0, .85, icons[ic]), rot0 + i * 60); });
      return s + E(circ(0, 2, 26)) + `<circle cy="2" r="19" class="l"/>` + G(star4(0, 2, 14));
    }
    if (sub === 0) {
      const pick = [R.pick(keys), R.pick(keys), R.pick(keys)];
      const card = (x, y, rot, ic) => g(x, y, 1, E(rrect(-22, -32, 44, 64, 3), 'pn') + `<rect x="-18" y="-28" width="36" height="56" fill="none" stroke="url(#fo)" stroke-width=".8"/>` + g(0, -2, 1.1, icons[ic]), rot);
      return card(-30, 8, -14, pick[0]) + card(30, 8, 14, pick[1]) + card(0, -2, 0, pick[2]);
    }
    if (sub === 1) {
      let s = `<path d="M-30 56L-12 30M30 56L12 30M-40 56H40" stroke="url(#fo)" stroke-width="3" stroke-linecap="round"/>`;
      s += `<circle cy="-4" r="40" fill="#040407" opacity=".5"/>`;
      for (let i = 0; i < 7; i++) s += E(circ(R.range(-24, 24), R.range(-6, 24), 7), 'p');
      s += `<g fill="none" stroke="url(#fo)" stroke-width="1.2"><circle cy="-4" r="40"/><ellipse cy="-4" rx="40" ry="13"/><ellipse cy="-4" rx="13" ry="40"/><ellipse cy="-4" rx="28" ry="40"/><ellipse cy="-4" rx="40" ry="28"/></g>`;
      s += `<path d="M40-4H54V12" stroke="url(#fo)" stroke-width="2.4" fill="none"/>` + E(circ(54, 14, 4), 'n') + G(star4(0, -44, 6));
      return s;
    }
    if (sub === 2) {
      let s = E('M-36-44H36L54 48H-54Z', 'p') + `<path d="M-36-44H36L54 48H-54Z" fill="url(#hh)"/>`;
      let ln = '';
      for (let i = 1; i < 4; i++) { const t = i / 4; ln += `M${F(-36 + 72 * t)} -44L${F(-54 + 108 * t)} 48`; const y = -44 + 92 * t, hw = 36 + 18 * t; ln += `M${F(-hw)} ${F(y)}H${F(hw)}`; }
      s += `<path d="${ln}" stroke="#7a5a1a" stroke-width="1"/>`;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const t = (r + .5) / 4, y = -44 + 92 * t, hw = 36 + 18 * t, x = -hw + (c + .5) * hw / 2;
        if (R() < .42) s += `<circle cx="${F(x)}" cy="${F(y)}" r="${F(5 + 2 * t)}" fill="url(#fo)" stroke="#040407" stroke-width=".6"/>`;
        else s += g(x, y, .32 + .14 * t, icons[R.pick(keys)]);
      }
      return s;
    }
    let s = `<path d="M-70-50Q0-34 70-50" fill="none" stroke="url(#fo)" stroke-width="1"/>`;
    const cols = ['#C9920F', '#1AB8A0', '#7a1420', '#F0EEE9', '#b8683a'], off = R.int(0, 4);
    for (let i = 0; i < 6; i++) {
      const x = -60 + i * 24, y = -50 + 16 * (1 - Math.pow((x / 70), 2)) * 1;
      s += P(`M${F(x - 10)} ${F(y)}H${F(x + 10)}V${F(y + 20)}l-2.5 3-2.5-3-2.5 3-2.5-3-2.5 3-2.5-3-2.5 3-2.5-3Z`, cols[(i + off) % 5], ' opacity=".92"') +
        P(star4(x, y + 9, 4.5) + circ(x - 6, y + 4, 1.2) + circ(x + 6, y + 4, 1.2), '#040407');
    }
    s += E(circ(0, 14, 20)) + `<circle cy="14" r="13" class="l"/>` + G(star4(0, 14, 9));
    let rays = '';
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; rays += `M${F(24 * Math.cos(a))} ${F(14 + 24 * Math.sin(a))}L${F(32 * Math.cos(a))} ${F(14 + 32 * Math.sin(a))}`; }
    s += `<path d="${rays}" stroke="url(#fo)" stroke-width="1.6"/>`;
    s += `<path d="M-60 52H60" class="m" stroke-width="2"/>`;
    for (let i = 0; i < 6; i++) s += E(circ(-50 + i * 20, 44, 7.5), 'p');
    return s;
  },
  sundisc: () => {
    let s = `<circle r="50" class="t" stroke-dasharray="1 2"/>` + E(circ(0, 0, 40)) + `<circle r="32" class="l"/><circle r="26" class="l" stroke-dasharray="2 2"/>`;
    return s + P(star4(0, 0, 30, .15), 'url(#gv)', ' stroke="#040407"') + `<circle r="3" fill="#fff"/>`;
  },
};
EM.monster = () => EM.bag({ eyes: 1 });

// ---------------------------------------------------------------- themes from name words (name is never drawn)
// Each theme: hero, companions, background kinds, scene tint.
function themeFor(name, id, cost = 1) {
  const n = ' ' + String(name).toUpperCase().replace(/[^A-Z0-9$' ]/g, ' ') + ' ';
  const h = hash('sub' + id);
  const T = (hero, v = {}, bg = ['guil'], comp = null, tint = null) => ({ hero, v, bg, comp, tint });
  if (/LOTERIA/.test(n)) { const sub = (parseInt(id, 10) || h) % 5; return T('loteria', { sub }, [['rays', 'stars'], ['guil'], ['hh'], ['stars'], ['rays']][sub], null, ['#2a1406', '#04241f', '#1a0d2c', '#2a070b', '#0a1a2c', '#22140a'][(h >> 4) % 6]); }
  if (/S'?MORE/.test(n)) return T('campfire', {}, ['stars', 'hills'], null, '#1c0e05');
  if (/CROSSWORD/.test(n)) return T('word', { cube: /CUBE/.test(n), crab: /CRAB/.test(n), color: /COLOR/.test(n) }, /STELLAR/.test(n) ? ['stars', 'guil'] : /CRAB/.test(n) ? ['waves'] : ['hh'], null, /STELLAR/.test(n) ? '#0a0f2a' : /CRAB/.test(n) ? '#04222a' : null);
  if (/SLINGO|BINGO/.test(n)) return T('bingo', { kind: /TIME/.test(n) ? 'clock' : /PIXEL/.test(n) ? 'pixel' : /JACKPOT/.test(n) ? 'balls' : 'grid' }, ['guil'], /MONEY/.test(n) ? ['coins', 'coins'] : null);
  if (/FRENZY/.test(n)) return T('bolt', { n: cost >= 20 ? 3 : cost >= 10 ? 2 : 1 }, cost >= 30 ? ['rain', 'rays'] : ['rain'], cost >= 30 ? ['coins', 'coins'] : null, ['#0a1424', '#10122a', '#160c26', '#06141c'][h % 4]);
  if (/STRUCK/.test(n)) return T('clover', { bolt: 1 }, ['rain', 'hills']);
  if (/SEAHAWK/.test(n)) return T('constellation', { gold: 1 }, ['stars', 'guil'], null, '#1a0e24');
  if (/MILLIONAIRE/.test(n)) return T('summit', {}, ['rays', 'stars']);
  if (/FORTUNE/.test(n)) return T('treasury', {}, ['rays', 'guil'], ['coins', 'coins']);
  if (/EMERALD/.test(n)) return T('gem', { emerald: 1, num: (n.match(/ (\d)S /) || [])[1] }, ['caustic', 'guil'], null, '#03281c');
  if (/DIAMOND|GEM|DAZZL/.test(n)) return T('gem', { num: (n.match(/ (\d)S /) || [])[1] }, ['caustic', 'rays'], null, '#0a1a24');
  if (/ 7 | 7S |SEVEN/.test(n)) return T('seven', { many: / 7S /.test(n) }, ['rays'], / 7 /.test(n) ? ['clover', 'coins'] : null, '#24060a');
  if (/STREAK|COMET/.test(n)) return T('comet', {}, ['stars'], null, '#0c1018');
  if (/INFERNO|SIZZL| HOT |FIRE|BLAZ/.test(n)) return T('fire', {}, ['embers'], /SIZZL/.test(n) ? ['crown', 'coins'] : / HOT /.test(n) ? ['cash', 'bag'] : ['coins', 'coins'], ['#2a0906', '#260412', '#2a1204'][h % 3]);
  if (/HEIST|VAULT|BANK /.test(n)) return T('vault', {}, ['rays', 'plates'], ['cash', 'bag']);
  if (/KEYS/.test(n)) return T('keys', {}, ['guil'], ['coins', null]);
  if (/CHICKEN|DINNER/.test(n)) return T('cloche', {}, ['stars', 'drape']);
  if (/SASQUATCH|FOREST/.test(n)) return T('forest', {}, ['stars', 'hills'], null, '#06180f');
  if (/MONSTER/.test(n)) return T('monster', {}, ['guil'], ['coins', 'coins'], '#120a1e');
  if (/MONEYBAG|BAG/.test(n)) return T('bag', {}, ['rays'], /MULTIPLIER/.test(n) ? ['multi2', 'coins'] : ['coins', 'coins']);
  if (/TIC TAC/.test(n)) return T('tictac', {}, ['hh'], ['multi3', null]);
  if (/WINTER|SNOW/.test(n)) return T('snowflake', {}, ['snow', 'hills'], /TRIPLER/.test(n) ? ['multi3', null] : null, '#071a26');
  if (/DOUBLER|TRIPLE|MULTIPLIER|EXTRA PLAY/.test(n)) {
    const k = /EXTRA PLAY/.test(n) ? '+' : /TRIPLE/.test(n) ? 3 : /DOUBLER/.test(n) ? 2 : 5;
    return T('multi', { n: k }, ['rays'], /LUCKY|DOG/.test(n) ? ['clover', 'coins'] : /CASH|PAYOUT/.test(n) ? ['cash', 'coins'] : ['coins', 'coins']);
  }
  if (/HOLIDAY TREASURE|TREASURE/.test(n)) return T('chest', {}, ['snow'], ['gift', null], '#06201a');
  if (/COUNTDOWN/.test(n)) return T('clock', { bow: 1 }, ['snow', 'guil'], ['gift', null], '#06201a');
  if (/MISTLE/.test(n)) return T('mistletoe', {}, ['snow'], null, '#061c14');
  if (/ELEPHANT|GIFT/.test(n)) return T('gift', { stack: 1 }, ['snow', 'rays'], null, '#0c1424');
  if (/SWEATER/.test(n)) return T('mug', {}, ['snow', 'knit'], null, '#1c0a0c');
  if (/HOLIDAY/.test(n)) return T('gift', {}, ['snow'], null, '#06201a');
  if (/CELEBRAT|PARTY/.test(n) || /^ \d{4} $/.test(n)) return T('party', { clock: /^ \d{4} $/.test(n) }, ['stars'], null, '#0b0b1e');
  if (/POTION/.test(n)) return T('potion', {}, ['stars', 'shelf'], null, '#150a22');
  if (/POKER|CARD|BLACKJACK/.test(n)) return T('cards', {}, ['felt'], null, '#052119');
  if (/GREEN|GOLF/.test(n)) return T('golf', {}, ['hills', 'rays'], null, '#06200f');
  if (/CARNIVAL/.test(n)) return T('carnival', {}, ['rays', 'stars'], ['coins', 'coins'], '#1e0a16');
  if (/LIFE/.test(n)) return T('clover', { shoe: 1, flip: h % 2 }, h % 2 ? ['stars', 'hills'] : ['rays', 'hills'], h % 2 ? ['coins', null] : null);
  if (/LUCK|CLOVER|SHAMROCK/.test(n)) return T('clover', {}, ['hills']);
  if (/PAYDAY/.test(n)) return T('coins', {}, ['rays'], ['cash', null]);
  if (/CASH|MONEY|BUCKS|RICHES|DOLLAR|PAYOUT/.test(n)) return T('cash', {}, ['rays', 'guil'], ['coins', 'bag']);
  return T('sundisc', {}, ['rays', 'guil']);
}

// ---------------------------------------------------------------- price tiers (foil + ornament richness)
const TIERS = [
  { name: 'nile', stops: ['#0b4f45', '#1AB8A0', '#c8f7ee', '#1AB8A0', '#0a463d'] },
  { name: 'copper', stops: ['#4a220c', '#b06030', '#f6c49a', '#b8683a', '#4a220c'] },
  { name: 'silver', stops: ['#3e444c', '#9aa3ad', '#ffffff', '#aab3bd', '#3e444c'] },
  { name: 'gold', stops: ['#5c3d05', '#C9920F', '#ffe9a8', '#C9920F', '#5c3d05'] },
  { name: 'royal', stops: ['#4a3004', '#d4a017', '#fff4c8', '#e0a91c', '#4a3004'] },
  { name: 'astral', stops: ['#8a5f0c', '#ffe9a8', '#1AB8A0', '#9b7bff', '#ffe9a8', '#C9920F'] },
];
const tierOf = c => c >= 50 ? 5 : c >= 30 ? 4 : c >= 20 ? 3 : c >= 10 ? 2 : c >= 3 ? 1 : 0;
const stopsXML = st => st.map((c, i) => `<stop offset="${F(i / (st.length - 1))}" stop-color="${c}"/>`).join('');

// ---------------------------------------------------------------- scene backgrounds (inside the arch)
function background(kinds, R, tint) {
  let s = '';
  for (const k of kinds) {
    if (k === 'rays') {
      s += `<circle cx="150" cy="160" r="95" fill="none" stroke="#C9920F" stroke-width="190" stroke-dasharray=".5 13.07" opacity=".4"/>`;
    } else if (k === 'guil') {
      s += `<g transform="translate(150 158)" fill="none" stroke="#C9920F" stroke-width=".6" opacity=".55"><use xlink:href="#gq"/><use xlink:href="#gq" transform="rotate(8.6)"/><use xlink:href="#gq" transform="rotate(17.1)"/><use xlink:href="#gq" transform="scale(.74) rotate(4)" stroke="#1AB8A0"/><use xlink:href="#gq" transform="scale(.74) rotate(17)" stroke="#1AB8A0"/></g>`;
    } else if (k === 'stars' || k === 'snow') {
      let d = '', st = '';
      for (let i = 0; i < 26; i++) d += circ(R.range(22, 278), R.range(84, 228), k === 'snow' ? R.range(.8, 1.8) : R.range(.4, 1.1));
      for (let i = 0; i < 5; i++) st += star4(R.range(26, 274), R.range(92, 200), R.range(2.5, 5));
      s += `<path d="${d}" fill="${k === 'snow' ? '#F0EEE9' : '#ffe9a8'}" opacity=".75"/><path d="${st}" fill="url(#gv)"/>`;
    } else if (k === 'hh') {
      s += `<rect x="14" y="76" width="272" height="160" fill="url(#hx)" opacity=".25"/>`;
    } else if (k === 'hills') {
      s += `<path d="M14 214Q70 186 130 204T286 196V236H14Z" fill="#040407" stroke="url(#gd)" stroke-width=".8"/><path d="M14 214Q70 186 130 204T286 196V236H14Z" fill="url(#hd)" opacity=".5"/>`;
    } else if (k === 'waves' || k === 'rain' || k === 'embers' || k === 'caustic' || k === 'plates' || k === 'drape' || k === 'shelf' || k === 'felt' || k === 'knit') {
      if (k === 'waves') {
        let d = '';
        for (let j = 0; j < 6; j++) { const y = 186 + j * 8; d += `M14 ${y}`; for (let x = 14; x < 290; x += 24) d += `q6 -4 12 0t12 0`; }
        s += `<path d="${d}" fill="none" stroke="#1AB8A0" stroke-width=".8" opacity=".6"/>`;
      } else if (k === 'rain') {
        let d = '';
        for (let i = 0; i < 34; i++) { const x = R.range(20, 290), y = R.range(80, 220); d += `M${F(x)} ${F(y)}l-5 12`; }
        s += `<path d="${d}" stroke="#9fd8ff" stroke-width=".7" opacity=".45"/>`;
      } else if (k === 'embers') {
        let d = '';
        for (let i = 0; i < 26; i++) d += circ(R.range(22, 278), R.range(84, 228), R.range(.6, 1.6));
        s += `<path d="${d}" fill="#ff9a3c" opacity=".8"/><path d="M14 236Q150 150 286 236Z" fill="#ff6a1a" opacity=".12"/>`;
      } else if (k === 'caustic') {
        let d = '';
        for (let i = 0; i < 10; i++) { const x = R.range(20, 280), y = R.range(86, 226); d += `M${F(x)} ${F(y)}l${F(R.range(-30, 30))} ${F(R.range(-20, 20))}`; }
        s += `<path d="${d}" stroke="#bff5ea" stroke-width=".6" opacity=".45"/>`;
      } else if (k === 'plates') {
        let d = '';
        for (let x = 14; x < 290; x += 34) d += `M${x} 76V236`;
        s += `<path d="${d}M14 156H286" stroke="#C9920F" stroke-width=".6" opacity=".4"/>`;
        let r = '';
        for (let x = 22; x < 290; x += 34) for (const y of [150, 162]) r += circ(x, y, 1.2);
        s += `<path d="${r}" fill="#C9920F" opacity=".55"/>`;
      } else if (k === 'drape') {
        let d = '';
        for (let x = 14; x < 290; x += 14) d += `M${x} 76Q${x + 7} 150 ${x} 236`;
        s += `<path d="${d}" stroke="#7a1420" stroke-width="1.2" fill="none" opacity=".55"/>`;
      } else if (k === 'shelf') {
        s += `<path d="M14 206H286" class="m" stroke-width="1.4"/>`;
        for (const x of [36, 62, 238, 262]) s += `<path d="M${x - 6} 206V${196}Q${x - 6} 186 ${x - 2} 184V178H${x + 2}V184Q${x + 6} 186 ${x + 6} 196V206Z" fill="none" stroke="#1AB8A0" stroke-width=".9" opacity=".7"/>`;
      } else if (k === 'felt') {
        s += `<ellipse cx="150" cy="250" rx="170" ry="70" fill="none" stroke="#C9920F" stroke-width="1" opacity=".5"/><ellipse cx="150" cy="250" rx="150" ry="58" fill="none" stroke="#1AB8A0" stroke-width=".6" stroke-dasharray="3 3" opacity=".5"/>`;
      } else if (k === 'knit') {
        let d = '';
        for (let j = 0; j < 2; j++) { d += `M14 ${222 + j * 8}`; for (let x = 14; x < 286; x += 8) d += `l4 -4 4 4`; }
        s += `<path d="${d}" fill="none" stroke="#C9920F" stroke-width="1.4" opacity=".6"/>`;
      }
    }
  }
  return s;
}

// ---------------------------------------------------------------- the card
export function ticketSVG_B(game = {}) {
  DEFS = []; NID = 0;
  const id = String(game.id ?? '');
  const cost = Math.max(1, Number(game.cost) || 1);
  const name = String(game.name || '');
  const R = rng(hash(`B|${id}|${cost}|${game.top}|${name}`));
  const t = tierOf(cost);
  const tier = TIERS[t];
  const th = themeFor(name, id, cost);

  // prize line: never a brand word
  const lab = String(game.topLabel || '').trim();
  let prize = /^\$[\d,]+$/.test(lab) ? lab : Number(game.top) > 0 ? money(game.top) : /^LIFE$/i.test(lab) ? 'FOR LIFE' : 'BIG PRIZE';
  if (/^LIFE$/i.test(lab)) prize = 'FOR LIFE';
  const priceTxt = '$' + (Number.isInteger(cost) ? cost : cost.toFixed(2));

  // grounds: alternate void black and deep jade, tinted per theme
  const jade = hash('g' + id) % 2 === 0;
  const tint = th.tint || (jade ? '#0b3a2c' : '#0a2a22');
  const ground = jade ? ['#071a14', '#0b2c22', '#040407'] : ['#05070a', '#0a1713', '#040407'];

  // guilloche ring, used in the scene and the panel bezel
  let gq = '';
  for (let i = 0; i < 126; i++) { const a = i * Math.PI * 2 / 126, r = 58 + 6 * Math.cos(14 * a); gq += `${i ? ' ' : 'M'}${Math.round(r * Math.cos(a))} ${Math.round(r * Math.sin(a))}`; }

  const defs = `<linearGradient id="fo" x1="0" y1="0" x2="1" y2="1">${stopsXML(tier.stops)}</linearGradient>` +
    `<linearGradient id="gd" x1="0" y1="0" x2="1" y2="1">${stopsXML(TIERS[3].stops)}</linearGradient>` +
    `<linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d0"/><stop offset=".45" stop-color="#ffe27a"/><stop offset=".55" stop-color="#e0a91c"/><stop offset="1" stop-color="#9a6a0a"/></linearGradient>` +
    `<linearGradient id="svg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6f7882"/><stop offset=".45" stop-color="#ffffff"/><stop offset=".7" stop-color="#b5bdc5"/><stop offset="1" stop-color="#59616b"/></linearGradient>` +
    `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ground[0]}"/><stop offset=".5" stop-color="${ground[1]}"/><stop offset="1" stop-color="${ground[2]}"/></linearGradient>` +
    `<radialGradient id="sc" cx=".5" cy=".55" r=".65"><stop offset="0" stop-color="${tint}"/><stop offset="1" stop-color="#040407"/></radialGradient>` +
    `<linearGradient id="si" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#8e979f"/><stop offset=".2" stop-color="#e3e7eb"/><stop offset=".38" stop-color="#b5bdc5"/><stop offset=".52" stop-color="#f6f8fa"/><stop offset=".72" stop-color="#a7afb8"/><stop offset=".88" stop-color="#d6dbe0"/><stop offset="1" stop-color="#8a929b"/></linearGradient>` +
    `<pattern id="hd" width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V2.6" stroke="#C9920F" stroke-width=".55"/></pattern>` +
    `<pattern id="hdk" width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V2.6" stroke="#3a2406" stroke-width=".6"/></pattern>` +
    `<pattern id="hxk" width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><path d="M0 0V2.2M0 0H2.2" stroke="#3a2406" stroke-width=".55"/></pattern>` +
    `<pattern id="hx" width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><path d="M0 0V2.2M0 0H2.2" stroke="#C9920F" stroke-width=".5"/></pattern>` +
    `<pattern id="hh" width="4" height="2" patternUnits="userSpaceOnUse"><path d="M0 .5H4" stroke="#7a5a1a" stroke-width=".5"/></pattern>` +
    `<pattern id="hw" width="16" height="4" patternUnits="userSpaceOnUse"><path d="M0 2Q4 0 8 2T16 2" fill="none" stroke="#7d8690" stroke-width=".45"/></pattern>` +
    `<clipPath id="sh"><path d="M210-200L-200 210L400 400Z"/></clipPath>` +
    `<clipPath id="ar"><path d="M18 236V122A132 40 0 0 1 282 122V236Z"/></clipPath>` +
    (th.bg.includes('guil') ? `<path id="gq" d="${gq}Z"/>` : '');

  const css = `<style>.f{fill:#07090b}.pp{fill:#efe6cf}.sv{fill:url(#svg)}.h{fill:url(#hd);opacity:.75}.j{fill:#0d4a3b}.rr{fill:#5e1508}.hk{fill:url(#hdk);opacity:.5}.xk{fill:url(#hxk);opacity:.7}.sk{fill:none;stroke:#2a1a04;stroke-width:1.4;stroke-linejoin:round}.m{fill:none;stroke:${tier.stops[1]}}.x{fill:url(#hx)}.s{fill:none;stroke:url(#fo);stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}.l{fill:none;stroke:url(#gd);stroke-width:.8}.t{fill:none;stroke:#1AB8A0;stroke-width:.9}.k{fill:none;stroke:#fff3c4;stroke-width:.9;stroke-linecap:round;opacity:.85}.g{fill:url(#gv)}.q{fill:#1AB8A0}.i{fill:#14100a}.r{fill:#7a1420}</style>`;

  // ---- card outline: stepped deco corners, V notches at the tear line
  const outline = 'M16 4H284V10H290V16H296V360L289 366L296 372V384H290V390H284V396H16V390H10V384H4V372L11 366L4 360V16H10V10H16Z';
  let body = `<path d="${outline}" fill="url(#bg)"/>`;
  // astral: star field over the whole body
  if (t >= 5) body += `<pattern id="sf" width="37" height="29" patternUnits="userSpaceOnUse"><g fill="#ffe9a8"><circle cx="5" cy="7" r=".7"/><circle cx="22" cy="3" r=".45"/><circle cx="30" cy="19" r=".8"/><circle cx="13" cy="24" r=".5"/></g></pattern><path d="${outline}" fill="url(#sf)" opacity=".75"/>`;
  // body engraving: fine horizontal lines, like a banknote ground
  body += `<rect x="8" y="8" width="284" height="356" fill="url(#hh)" opacity=".35"/>`;

  // ---- header: sun-crown (astral), price tablets, brand lockup
  let head = '';
  if (t >= 5) {
    let d = '';
    for (let i = -3; i <= 3; i++) for (const side of [0, Math.PI]) { const a = side + i * .07; d += `M${F(150 + 34 * Math.cos(a))} ${F(28 + 34 * Math.sin(a))}L${F(150 + 64 * Math.cos(a))} ${F(28 + 64 * Math.sin(a))}`; }
    head += `<path d="${d}" stroke="#ffe9a8" stroke-width=".7" opacity=".75"/>`;
  }
  const tablet = x => {
    const d = `M${x - 21} 46V24H${x - 16}V18H${x - 10}V12H${x + 10}V18H${x + 16}V24H${x + 21}V46Z`;
    return `<path d="${d}" fill="#040407" stroke="url(#fo)" stroke-width="1.4"/><path d="M${x - 18} 43V27H${x - 13}V21H${x - 7}V15H${x + 7}V21H${x + 13}V27H${x + 18}V43Z" fill="none" class="l" opacity=".7"/>` +
      `<path d="${star4(x, 21, 3)}" fill="url(#fo)"/>` +
      `<text x="${x}" y="40" font-family="${SERIF}" font-weight="700" font-size="${priceTxt.length > 2 ? 14 : 16}" text-anchor="middle" fill="url(#gv)" stroke="#040407" stroke-width=".4">${priceTxt}</text>`;
  };
  head += tablet(36) + tablet(264);
  if (MARK) head += `<image x="124" y="12" width="52" height="31" xlink:href="data:image/png;base64,${MARK}"/>`;
  else head += P(star4(150, 28, 12), 'url(#gv)');
  head += `<text x="150" y="59.5" font-family="${SERIF}" font-weight="700" font-size="14.5" letter-spacing="2.4" text-anchor="middle" fill="#040407" opacity=".9">SCRATCHTASTIC</text>` +
    `<text x="150" y="58.5" font-family="${SERIF}" font-weight="700" font-size="14.5" letter-spacing="2.4" text-anchor="middle" fill="url(#gv)">SCRATCHTASTIC</text>` +
    `<text x="150" y="70" font-family="${SERIF}" font-style="italic" font-size="9" letter-spacing=".8" text-anchor="middle" fill="#1AB8A0">by Harpstar</text>`;
  head += `<path d="M72 66H112M188 66H228" class="m" stroke-width=".7"/>` + P(star4(68, 66, 2.6) + star4(232, 66, 2.6), 'url(#fo)');

  // ---- scene inside the arch
  let scene = `<g clip-path="url(#ar)"><rect x="14" y="76" width="272" height="164" fill="url(#sc)"/>` +
    `<rect x="14" y="76" width="272" height="164" fill="url(#hh)" opacity=".5"/>` + background(th.bg, R, th.tint);
  // sun disc behind hero
  scene += `<circle cx="150" cy="160" r="56" fill="${th.tint || '#0f3d30'}" opacity=".55"/><circle cx="150" cy="160" r="62" fill="none" stroke="url(#gd)" stroke-width=".6" stroke-dasharray="1 2.2"/>`;
  const compSlots = [[54, 204], [246, 204]];
  if (th.comp) th.comp.forEach((c, i) => {
    if (!c) return;
    const [x, y] = compSlots[i];
    const em = c === 'multi2' ? EM.multi({ n: 2 }) : c === 'multi3' ? EM.multi({ n: 3 }) : EM[c](c === 'gift' ? {} : {}, R);
    scene += g(x, y, .42, em);
  });
  const heroScale = { loteria: 1.12, word: .95, bingo: .92, cards: 1, multi: 1.02, party: 1, tictac: .95 }[th.hero] || 1;
  scene += g(150, 160, heroScale, EM[th.hero](th.v, R));
  // glints
  let gl = '';
  for (let i = 0; i < 4; i++) gl += star4(R.range(40, 260), R.range(96, 150), R.range(2, 4.2));
  scene += `<path d="${gl}" fill="#fff6d0" opacity=".9"/></g>`;
  // arch frame
  scene += `<path d="M18 236V122A132 40 0 0 1 282 122V236Z" fill="none" stroke="url(#fo)" stroke-width="2.2"/>` +
    `<path d="M22 236V123A128 37 0 0 1 278 123V236" fill="none" class="l" opacity=".75"/>`;
  if (t >= 2) scene += `<path d="M14 238V120A136 43 0 0 1 286 120V238" fill="none" stroke="url(#fo)" stroke-width="1.2" stroke-dasharray="0 3.2" stroke-linecap="round"/>`;

  // ---- top prize cartouche
  const cart = 'M37 240H263A7 7 0 0 0 270 247V277A7 7 0 0 0 263 284H37A7 7 0 0 0 30 277V247A7 7 0 0 0 37 240Z';
  let prizeB = `<path d="${cart}" fill="#040407" stroke="url(#fo)" stroke-width="1.8"/>` +
    `<path d="M39 243.5H261A5 5 0 0 0 266.5 249V275A5 5 0 0 0 261 280.5H39A5 5 0 0 0 33.5 275V249A5 5 0 0 0 39 243.5Z" fill="none" class="l" opacity=".6"/>`;
  prizeB += `<text x="150" y="254" font-family="${SANS}" font-weight="700" font-size="7.5" letter-spacing="4" text-anchor="middle" fill="#1AB8A0">TOP PRIZE</text>` +
    `<path d="M92 251H112M188 251H208" stroke="#1AB8A0" stroke-width=".6"/>`;
  const ps = Math.min(27, Math.floor(200 / (prize.length * .64)));
  const pa = `x="150" font-family="${SERIF}" font-weight="700" font-size="${ps}" letter-spacing="1" text-anchor="middle"`;
  prizeB += `<text ${pa} y="278.5" fill="#000" opacity=".7">${esc(prize)}</text>` +
    `<text ${pa} y="277" fill="url(#gv)" stroke="#3a2406" stroke-width=".5">${esc(prize)}</text>` +
    `<text ${pa} y="277" fill="url(#hh)" opacity=".55">${esc(prize)}</text>`;
  // cartouche end ornaments: star (low), lotus fans (royal+)
  const orn = x => t >= 4
    ? g(x, 262, 1, P('M0 8C-3 2-3-4 0-10C3-4 3 2 0 8ZM0 8C-6 5-9-1-9-6C-4-4-1 1 0 8ZM0 8C6 5 9-1 9-6C4-4 1 1 0 8Z', 'url(#fo)') + `<path d="M-9 10H9" class="m"/>`)
    : P(star4(x, 262, 6), 'url(#fo)');
  prizeB += orn(20) + orn(280);

  // ---- tier ornament on the frame
  let frame = `<path d="${outline}" fill="none" stroke="url(#fo)" stroke-width="${F(2.2 + t * .35)}"/>`;
  frame += `<path d="M18 11H282V14H286V18H289V358L283 366L289 374V382H286V386H282V389H18V386H14V382H11V374L17 366L11 358V18H14V14H18Z" fill="none" class="l" opacity=".55"/>`;
  if (t >= 1) frame += P(star4(24, 24, 4) + star4(276, 24, 4) + star4(24, 357, 4) + star4(276, 357, 4), 'url(#fo)');
  if (t >= 3) {
    // Nile water chevrons running down both side margins
    frame += `<pattern id="zz" width="6" height="6" patternUnits="userSpaceOnUse" x="6" y="92"><path d="M0 0L5 3L0 6" fill="none" stroke="${tier.stops[2]}" stroke-width=".8"/></pattern><path d="M6 92h5v258h-5zM289 92h5v258h-5z" fill="url(#zz)" opacity=".85"/>`;
  }
  if (t >= 4) frame += `<path d="M22 18H278V22H282V26H285V354" fill="none" stroke="#1AB8A0" stroke-width=".6" opacity=".6"/><path d="M278 18H22V22H18V26H15V354" fill="none" stroke="#1AB8A0" stroke-width=".6" opacity=".6"/>`;

  // ---- scratch panel: one continuous silver coating with an engraved wave guilloche
  const px = 24, py = 290, pw = 252, ph = 70;
  const oct = (x, y, w, h, c) => `M${x + c} ${y}H${x + w - c}L${x + w} ${y + c}V${y + h - c}L${x + w - c} ${y + h}H${x + c}L${x} ${y + h - c}V${y + c}Z`;
  let panel = `<path d="${oct(px, py, pw, ph, 8)}" fill="#040407" stroke="url(#fo)" stroke-width="1.6"/>` +
    `<path d="${oct(px + 3, py + 3, pw - 6, ph - 6, 6)}" fill="none" stroke="#1AB8A0" stroke-width=".6" opacity=".7"/>`;
  panel += `<text x="150" y="${py + 11}" font-family="${SANS}" font-weight="700" font-size="6.6" letter-spacing="3" text-anchor="middle" fill="url(#gv)">SCRATCH TO REVEAL</text>` +
    P(star4(82, py + 8.6, 2.6) + star4(218, py + 8.6, 2.6), 'url(#fo)');
  const cx0 = px + 8, cy0 = py + 15, cw = pw - 16, ch = ph - 21;
  const coat = oct(cx0, cy0, cw, ch, 4);
  panel += `<path d="${coat}" fill="url(#si)"/><path d="${coat}" fill="url(#hw)"/>`;
  // embossed Harpstar star watermark on the coating
  panel += P(star4(150, cy0 + ch / 2, 17, .14), '#ffffff', ' opacity=".28"') + P(star4(150.8, cy0 + ch / 2 + .8, 17, .14), 'none', ' stroke="#6f7882" stroke-width=".6" opacity=".6"');
  const cols = t >= 2 ? 5 : 4, rows = 2;
  const sx = cw / cols, sy = ch / rows;
  const pool = [1, 2, 5, 10, 20, 50, 100, 500].map(m => m * cost).filter(v => v < (Number(game.top) || Infinity) && v <= 5000);
  const spots = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) spots.push([cx0 + sx * (c + .5), cy0 + sy * (r + .5)]);
  const order = spots.map((_, i) => i).sort(() => R() - .5);
  const reveal = new Set(order.slice(0, 2)), half = order[2];
  const rs = Math.min(sx, sy) * .46;
  spots.forEach(([x, y], i) => {
    if (reveal.has(i) || i === half) return;
    panel += `<circle cx="${F(x)}" cy="${F(y)}" r="${F(rs)}" fill="none" stroke="#5d666f" stroke-width=".8" stroke-dasharray="1.8 1.2"/>` + P(star4(x, y, rs * .45), '#7d8690', ' opacity=".7"');
  });
  const blob = (x, y, r, ox = 0) => {
    let d = '';
    for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, rr = r * R.range(.82, 1.18); d += `${k ? 'L' : 'M'}${F(x + ox + rr * Math.cos(a) * 1.55)} ${F(y + rr * Math.sin(a))}`; }
    return d + 'Z';
  };
  let ci = 0;
  const symbolAt = (x, y, v) => v === 'x2' ? `<text x="${F(x)}" y="${F(y + 3.6)}" font-family="${SERIF}" font-weight="700" font-size="10" text-anchor="middle" fill="url(#gv)">x2</text>`
    : v === 'star' ? P(star4(x, y, rs * .62), 'url(#gv)')
    : `<text x="${F(x)}" y="${F(y + 3.4)}" font-family="${SERIF}" font-weight="700" font-size="${String(v).length > 4 ? 7.5 : String(v).length > 3 ? 8.5 : 10}" text-anchor="middle" fill="url(#gv)">${esc(v)}</text>`;
  const vals = [money(R.pick(pool.length ? pool : [cost])), R() < .5 ? 'star' : money(R.pick(pool.length ? pool : [cost])), R() < .3 ? 'x2' : money(cost)];
  [...reveal, half].forEach((i, j) => {
    const [x, y] = spots[i];
    const d = j < 2 ? blob(x, y, rs * 1.05) : blob(x, y, rs * .8, -rs * .6);
    const cid = 'rv' + (ci++);
    DEFS.push(`<clipPath id="${cid}"><path d="${d}"/></clipPath>`);
    panel += `<path d="${d}" fill="#6f7882" transform="translate(.8 .9)" opacity=".6"/>` +
      `<g clip-path="url(#${cid})"><rect x="${F(x - 30)}" y="${F(y - 20)}" width="60" height="40" fill="#08080a"/><rect x="${F(x - 30)}" y="${F(y - 20)}" width="60" height="40" fill="url(#hd)" opacity=".35"/>${symbolAt(x, y, vals[j])}</g>` +
      `<path d="${d}" fill="none" stroke="#e8ecf0" stroke-width=".6"/>`;
    // crumbs
    let cr = '';
    for (let k = 0; k < 6; k++) { const a = R.range(0, 6.28), rr = rs * R.range(1.3, 1.9); cr += rect(x + Math.cos(a) * rr * 1.2, y + Math.sin(a) * rr * .8, R.range(.8, 2), R.range(.8, 1.8)); }
    panel += `<path d="${cr}" fill="#5f6770" opacity=".75"/>`;
  });
  // coin scuffs
  let sc = '';
  for (let k = 0; k < 3; k++) { const x = R.range(cx0 + 10, cx0 + cw - 40), y = R.range(cy0 + 6, cy0 + ch - 6); sc += `M${F(x)} ${F(y)}l${F(R.range(18, 34))} ${F(R.range(-5, 5))}`; }
  panel += `<path d="${sc}" stroke="#fff" stroke-width=".7" opacity=".5"/>`;

  // ---- tear line + footer stub
  let foot = `<path d="M15 366H285" class="m" stroke-width=".8" stroke-dasharray="2.4 2.2" opacity=".8"/>`;
  foot += `<text x="22" y="384.5" font-family="${SERIF}" font-style="italic" font-size="8" fill="#1AB8A0">No.</text>` +
    `<text x="37" y="385" font-family="${SERIF}" font-weight="700" font-size="11.5" letter-spacing=".6" fill="url(#gv)">${esc(id)}</text>` +
    P(star4(84, 381, 3.4), 'url(#fo)') +
    `<text x="279" y="384" font-family="${SANS}" font-size="7.5" text-anchor="end" fill="#d9cfb8" opacity=".9">Scratchtastic art · not a ticket</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 300 400" width="300" height="400">` +
    css + `<defs>${defs}${DEFS.join('')}</defs>` + body + head + scene + prizeB + panel + foot + frame + `</svg>`;
}

export default ticketSVG_B;
