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
// Mix a #rrggbb colour toward cream by k (0..1), to brighten scene tints a little.
function lift(hex, k) {
  const v = parseInt(hex.slice(1), 16), c = [v >> 16 & 255, v >> 8 & 255, v & 255], t = [240, 222, 170];
  return '#' + c.map((x, i) => Math.round(x + (t[i] - x) * k).toString(16).padStart(2, '0')).join('');
}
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
  const c = opt.includes('c');
  const base = u(o ? 'g' : c ? 'cc' : opt.includes('r') ? 'rr' : opt.includes('p') ? 'pp' : opt.includes('v') ? 'sv' : opt.includes('j') ? 'j' : 'f');
  return base + (opt.includes('n') ? '' : u(o || c ? 'hk' : 'h')) + `<use xlink:href="#${id}" class="${o ? 'xk' : 'x'}" clip-path="url(#sh)"/>` + u(o ? 'sk' : 's');
}
const txt = (x, y, size, s, cls, extra = '') => `<text x="${F(x)}" y="${F(y)}" font-family="${SERIF}" font-weight="700" font-size="${size}" text-anchor="middle" class="${cls}"${extra}>${esc(s)}</text>`;

// ---------------------------------------------------------------- engraved emblems (drawn around 0,0, ~110px)
// A gold coin: bright foil face, dark engraved rings and an embossed four-point star.
function goldCoin(x, y, r) {
  return `<circle cx="${F(x + 2)}" cy="${F(y + 2.5)}" r="${F(r)}" fill="#000" opacity=".45"/>` + E(circ(x, y, r), 'o') +
    `<circle cx="${F(x)}" cy="${F(y)}" r="${F(r * .78)}" fill="none" stroke="#3a2406" stroke-width="1.1"/>` +
    `<circle cx="${F(x)}" cy="${F(y)}" r="${F(r - 2.2)}" fill="none" stroke="#3a2406" stroke-width=".8" stroke-dasharray="1 1.6"/>` +
    P(star4(x, y, r * .52), '#5c3d05') + P(star4(x - .8, y - .8, r * .5), '#fff3c4', ' opacity=".9"') + K(`M${F(x - r * .72)} ${F(y - r * .3)}A${F(r * .8)} ${F(r * .8)} 0 0 1 ${F(x - r * .2)} ${F(y - r * .76)}`);
}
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

function brick(dx, dy) {
  let s = E(`M${-50 + dx} ${-6 + dy}L${6 + dx} ${-30 + dy}L${54 + dx} ${-10 + dy}L${-2 + dx} ${14 + dy}Z`, 'c') +
    E(`M${-50 + dx} ${-6 + dy}L${-2 + dx} ${14 + dy}V${40 + dy}L${-50 + dx} ${20 + dy}Z`, 'n') +
    E(`M${-2 + dx} ${14 + dy}L${54 + dx} ${-10 + dy}V${16 + dy}L${-2 + dx} ${40 + dy}Z`, 'n');
  let e = '';
  for (let k = 4; k < 26; k += 3.2) e += `M${-50 + dx} ${F(-6 + dy + k)}L${-2 + dx} ${F(14 + dy + k)}L${54 + dx} ${F(-10 + dy + k)}`;
  s += L(e);
  s += P(`M${-26.5 + dx} ${-16.1 + dy}L${-17.5 + dx} ${-19.9 + dy}L${30.5 + dx} ${0.1 + dy}V${26.1 + dy}L${21.5 + dx} ${29.9 + dy}V${3.9 + dy}Z`, 'url(#fo)', ' stroke="#040407" stroke-width=".8"');
  s += `<ellipse cx="${-12 + dx}" cy="${-8 + dy}" rx="13" ry="6" transform="rotate(-22 ${-12 + dx} ${-8 + dy})" fill="none" stroke="#0f5c4a" stroke-width="1.2"/>`;
  return s;
}

// Harpstar glyphs for the picture-card themes (never traditional deck figures): drawn in ink on
// cream card stock, about 26px across, around 0,0.
const GLYPHS = ['lotus', 'harp', 'star', 'pyramid', 'spiral', 'chevron', 'crown', 'gem'];
function glyph(k, c = '#1a130a', p = '#efe6cf') {
  switch (k) {
    case 'lotus': return [-56, -28, 0, 28, 56].map(a => `<ellipse cx="0" cy="-3" rx="4.3" ry="9.5" transform="rotate(${a} 0 8)" fill="${c}" stroke="${p}" stroke-width=".7"/>`).join('') + `<path d="M-12 10H12" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'harp': { let st = ''; for (const x of [-5.5, -1.5, 2.5, 6.5]) st += `M${x} ${F(-12.5 + Math.pow((x + 9) / 21, 2) * 8)}V${F(-6 + (12 - x) * .9)}`; return `<path d="M-9 12V-12Q2-17 6-9Q9-4 12-6L-6 12Z" fill="none" stroke="${c}" stroke-width="2.6" stroke-linejoin="round"/><path d="${st}" stroke="${c}" stroke-width="1"/><path d="M-12 13H6" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`; }
    case 'star': return P(star4(0, 0, 13.5, .2), c) + P(star4(9, -9, 3), c);
    case 'pyramid': return P('M-13 12V7H-9V2H-5V-3H-2V-8H2V-3H5V2H9V7H13V12Z', c) + P(star4(0, -12, 2.6), c);
    case 'spiral': { let d = ''; for (let i = 0; i <= 44; i++) { const a = i * .3, r = 1 + a * 1.15; d += `${i ? 'L' : 'M'}${F(r * Math.cos(a))} ${F(r * Math.sin(a))}`; } return `<path d="${d}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`; }
    case 'chevron': return `<path d="M-12-10L0-2L12-10M-12-1L0 7L12-1M-12 8L0 16L12 8" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 -3)"/>`;
    case 'crown': return P('M-12 7L-13.5-7L-6 0L0-11L6 0L13.5-7L12 7Z', c) + P(rect(-12, 8.5, 24, 3.6), c) + `<circle cx="0" cy="3" r="1.8" fill="${p}"/>`;
    default: return P('M-12-3L-7-10H7L12-3L0 12Z', c) + `<path d="M-12-3H12M-7-10L-3-3L0-10L3-3L7-10M-3-3L0 12L3-3" fill="none" stroke="${p}" stroke-width=".8"/>`;
  }
}

const EM = {
  coins: () => coinStack(-34, 44, 4) + coinStack(34, 46, 3) + goldCoin(0, -4, 34) + goldCoin(44, -32, 12),
  cash: () => {
    return brick(-14, -16) + brick(8, 14) + K('M-54 14L-4 -6') + G(star4(14, -2, 5));
  },
  coin1: () => goldCoin(0, 0, 34),
  brick: () => brick(0, 0),
  bag: (v = {}) => {
    const d = 'M-30 44C-52 44-54 12-36-6C-26-16-15-20-13-27L-22-42C-8-37 8-37 22-42L13-27C15-20 26-16 36-6C54 12 52 44 30 44Z';
    let s = E(d, 'j') + E('M-15-29Q0-22 15-29L14-21Q0-14-14-21Z', 'n') + P('M-15-29Q0-22 15-29L14-21Q0-14-14-21Z', 'url(#fo)', ' opacity=".9"');
    s += K('M-38 4C-42 16-38 30-28 38');
    if (v.eyes) {
      // friendly but premium: gold-stitched smiling eyes and grin, no teeth
      s += `<path d="M-20 6Q-12 -3-4 6M6 4Q14-5 22 4" fill="none" stroke="url(#fo)" stroke-width="3.2" stroke-linecap="round"/>` +
        `<path d="M-14 22Q0 33 14 22" fill="none" stroke="url(#fo)" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 2.2"/>` +
        `<circle cx="-22" cy="16" r="3.4" fill="#C9920F" opacity=".55"/><circle cx="24" cy="14" r="3.4" fill="#C9920F" opacity=".55"/>`;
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
    let s = g(0, -10, .62, EM.wingstar());
    s += E('M-34 52V44H-26V36H-18V28H18V36H26V44H34V52Z');
    s += ob(-44) + ob(44);
    s += E('M-12 22L-6 14H6L12 22L0 30Z', 'n') + L('M-12 22H12M-6 14L0 30L6 14');
    return s;
  },
  pyramid: () => {
    let s = `<path d="M-70 54H70" stroke="url(#gd)" stroke-width="1.2"/>`;
    for (let i = 0; i < 5; i++) {
      const w = 128 - i * 24, y = 54 - i * 15;
      s += `<path d="${rect(-w / 2 + 2, y - 15 + 2.5, w, 15)}" fill="#000" opacity=".4"/>` + E(rect(-w / 2, y - 15, w, 15), 'o') +
        P(rect(-w / 2, y - 15, w, 3), '#fff3c4', ' opacity=".55"') + `<path d="M${F(-w / 2 + 4)} ${y - 7.5}H${F(w / 2 - 4)}" stroke="#5c3d05" stroke-width=".6" stroke-dasharray="6 3"/>`;
    }
    s += P('M-9 54V-6H9V54Z', '#3a2406', ' opacity=".5"') + L('M-9 54V-6H9V54M-9 39H9M-9 24H9M-9 9H9');
    s += g(0, -24, .62, EM.crown());
    s += P(star4(-52, -30, 6) + star4(54, -18, 4.5) + star4(40, -50, 3.5), '#fff3c4');
    return s;
  },
  crown: () => `<path d="M-34 16L-38-18L-18 0L0-28L18 0L38-18L34 16ZM-34 16H34V26H-34Z" fill="#000" opacity=".45" transform="translate(2.5 3)"/>` + E('M-34 16L-38-18L-18 0L0-28L18 0L38-18L34 16Z', 'o') + E(rect(-34, 16, 68, 10), 'o') + K('M-30 12L-33-10') +
    [[-38, -18], [0, -28], [38, -18]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" class="g"/>`).join('') +
    `<circle cx="0" cy="21" r="3" class="q"/><circle cx="-18" cy="21" r="2.4" fill="#F0EEE9"/><circle cx="18" cy="21" r="2.4" fill="#F0EEE9"/>`,
  cards: (v, R) => {
    const card = (rot, x, y, letter, suit, red) => g(x, y, 1, E(rrect(-24, -34, 48, 68, 5), 'pn') +
      `<path d="${rrect(-20, -30, 40, 60, 3)}" class="l"/>` + txt(-14, -18, 11, letter, red ? 'r' : 'i') +
      g(0, 4, 1.25, P(suit(1), red ? '#7a1420' : '#0b0b10')) , rot);
    return card(-18, -26, 6, 'K', club, 0) + card(16, 26, 6, 'Q', heart, 1) + card(0, 0, -4, 'A', spade, 0) + P(star4(-50, 40, 7) + star4(52, -40, 5), 'url(#gv)');
  },
  gem: (v = {}) => {
    const brill = (c = '') => `<path d="M-50-9L-30-33H34L54-9L2 53Z" fill="#000" opacity=".45"/>` + E('M-52-12L-32-36H32L52-12L0 50Z', c) +
      L('M-52-12H52M-32-36L-18-12L0-36L18-12L32-36M-18-12L0 50L18-12M-52-12L0 50M52-12L0 50M-36-12L0 50M36-12L0 50') +
      P('M-32-36L-18-12L0-36Z', '#F0EEE9', ' opacity=".85"') + P('M0-36L18-12L32-36Z', '#1AB8A0', ' opacity=".55"') + P('M-52-12L-18-12L0 50Z', '#F0EEE9', ' opacity=".22"');
    let s;
    if (v.emerald) {
      s = E('M-30-42H30L44-28V28L30 42H-30L-44 28V-28Z', 'n') + P('M-30-42H30L44-28V28L30 42H-30L-44 28V-28Z', '#1AB8A0', ' opacity=".55"') +
        L('M-22-32H22L32-22V22L22 32H-22L-32 22V-22ZM-14-22H14L20-16V16L14 22H-14L-20 16V-16ZM-30-42L-14-22M30-42L14-22M44 28L20 16M-44 28L-20 16M44-28L20-16M-44-28L-20-16M30 42L14 22M-30 42L-14 22') +
        `<path d="M-14-22H14L20-16V16L14 22H-14L-20 16V-16Z" fill="#bff5ea" opacity=".55"/>` + P('M-30-42H30L22-32H-22Z', '#F0EEE9', ' opacity=".7"') + S('M-30-42H30L44-28V28L30 42H-30L-44 28V-28Z');
    } else if (v.top) {
      s = brill('v') + P('M-32-36L-18-12L0-36L18-12L32-36Z', '#ffffff', ' opacity=".55"') + P(star4(-20, -26, 8), '#fff');
    } else if (v.trio) {
      s = g(-44, 24, .52, brill('j')) + g(44, 24, .52, brill('j')) + g(0, -10, .9, brill('v')) + P(star4(-16, -38, 6) + star4(52, -12, 4), '#fff');
    } else s = brill();
    return s + K('M-26-30L-14-30');
  },
  seven: (v = {}) => {
    let s = '';
    if (v.arc) {
      s += E('M-40 54V44H-30V36H30V44H40V54Z', 'o') + goldCoin(0, 6, 30);
      for (let i = 0; i < 7; i++) { const a = Math.PI * (1.06 + i * .148), r = 64, sz = 6 + 5 * Math.sin(i * Math.PI / 6); s += P(star4(r * Math.cos(a), 6 + r * Math.sin(a), sz, .2), 'url(#gv)', ' stroke="#3a2406" stroke-width=".6"'); }
    } else {
      s += `<circle r="52" class="t" stroke-dasharray="1 2.4"/>` + goldCoin(0, 0, 32);
      for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 7; s += P(star4(52 * Math.cos(a), 52 * Math.sin(a), 9.5, .2), 'url(#gv)', ' stroke="#3a2406" stroke-width=".6"') + `<circle cx="${F(52 * Math.cos(a))}" cy="${F(52 * Math.sin(a))}" r="1.6" fill="#fff"/>`; }
    }
    return s;
  },
  multi: (v = {}) => {
    let s = `<circle r="56" class="t" stroke-dasharray="1 2.4"/>` + E(circ(0, 0, 48)) + `<circle r="40" class="l"/><circle r="36" class="l" stroke-dasharray="3 2"/>`;
    s += P('M-28-15L-24-19L-14-9L-4-19L0-15L-10-5L0 5L-4 9L-14-1L-24 9L-28 5L-18-5Z', 'url(#gv)', ' stroke="#040407" stroke-width="1"') +
      txt(15, 14, 46, String(v.n || 3), 'g', ' stroke="#040407" stroke-width="1.4"');
    return s;
  },
  play: () => {
    const tk = (x, y, rot, c) => g(x, y, 1, E(rrect(-17, -26, 34, 52, 3), 'pn') + P(rect(-13, -22, 26, 16), c) + `<path d="M-13 4H13M-13 10H13M-13 16H7" stroke="#7a5a1a" stroke-width="1"/>` + P(star4(0, -14, 4.5), '#ffe9a8'), rot);
    let s = tk(-44, 10, -22, '#0f5c4a') + tk(44, 10, 22, '#7a1420') + tk(-24, -2, -9, '#2e2a6a') + tk(24, -2, 9, '#8a5a0c');
    s += P(star4(0, 4, 60, .3), 'url(#gv)', ' stroke="#3a2406" stroke-width="1.2"') + E(circ(0, 4, 28)) + `<circle cx="0" cy="4" r="22" class="l"/>`;
    s += `<path d="M-8-9L14 4L-8 17Z" fill="#000" opacity=".5" transform="translate(1.5 1.5)"/>` + P('M-8-9L14 4L-8 17Z', 'url(#gv)', ' stroke="#3a2406" stroke-width=".8"') + K('M-6-5V12');
    s += g(38, 38, 1, E(circ(0, 0, 14), 'o') + `<circle r="10.5" fill="none" stroke="#3a2406" stroke-width=".8"/>` + `<text y="4.6" font-family="${SERIF}" font-weight="700" font-size="13" text-anchor="middle" fill="#2a1a04">+1</text>`);
    return s;
  },
  wingstar: () => {
    let s = '';
    for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) {
      const y = -10 + i * 7, len = 54 - i * 8;
      s += P(`M${sd * 14} ${y}Q${sd * (14 + len * .6)} ${y - 10 + i} ${sd * (14 + len)} ${y - 6 + i * 1.5}Q${sd * (14 + len * .55)} ${y + 3} ${sd * 14} ${y + 6}Z`, i % 2 ? 'url(#fo)' : 'url(#gv)', ' stroke="#3a2406" stroke-width=".7"');
    }
    s += `<circle r="40" fill="none" class="t" stroke-dasharray="1 2"/>` + P(star4(0, 0, 36, .16), 'url(#gv)', ' stroke="#3a2406" stroke-width="1.2"') + L('M0-32V32M-32 0H32') + `<circle r="3.4" fill="#fff"/>`;
    return s;
  },
  hourglass: () => {
    const glass = 'M-26-44H26C26-18 6-8 4 0C6 8 26 18 26 44H-26C-26 18-6 8-4 0C-6-8-26-18-26-44Z';
    let s = P(glass, '#bff5ea', ' opacity=".22"') + P('M-17-30H17C13-18 4-8 1.6-2H-1.6C-4-8-13-18-17-30Z', 'url(#gv)');
    s += `<path d="M0 0V30" stroke="#ffe27a" stroke-width="1.8" stroke-dasharray="2 2.2"/>`;
    for (const [x, y] of [[-14, 40], [0, 40], [14, 40], [-7, 33], [7, 33], [0, 26]]) s += `<ellipse cx="${x}" cy="${y}" rx="7.5" ry="3" fill="url(#gv)" stroke="#3a2406" stroke-width=".7"/>`;
    s += S(glass) + K('M-21-38C-21-20-8-10-4-4');
    s += E(rrect(-40, -56, 80, 11, 3), 'o') + E(rrect(-40, 45, 80, 11, 3), 'o') + E(rect(-37, -45, 5, 90), 'n') + E(rect(32, -45, 5, 90), 'n');
    return s;
  },
  lotusrise: () => {
    let s = '';
    const pet = (a, c, sc) => g(0, 40, sc, E('M0 0C-14-14-14-40 0-58C14-40 14-14 0 0Z', c) + L('M0-6V-50'), a);
    for (const a of [-72, 72]) s += pet(a, 'j', .82);
    for (const a of [-46, 46]) s += pet(a, 'j', .92);
    for (const a of [-20, 20]) s += pet(a, 'c', 1);
    s += pet(0, 'c', 1.05);
    s += E('M-34 44Q0 56 34 44Q0 50-34 44Z', 'n');
    s += goldCoin(0, -32, 16);
    for (let i = 0; i < 12; i++) { const a = Math.PI * (1.1 + i * .0727); s += P(star4(62 * Math.cos(a), -6 + 52 * Math.sin(a), 3.2), '#fff3c4'); }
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
    const size = 25, gap = 3, n = 4, w = n * size + (n - 1) * gap, x0 = -w / 2, y0 = -w / 2;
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
    s += `<path d="${rrect(x0 - 4, y0 - 2, w + 12, w + 12, 4)}" fill="#000" opacity=".45"/>` + E(rrect(x0 - 6, y0 - 6, w + 12, w + 12, 4), 'o');
    const tiles = {};
    let lets = '', s2 = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const x = x0 + c * (size + gap), y = y0 + r * (size + gap), blank = R() < (v.color ? .14 : .1);
      const fill = blank ? '#040407' : v.color ? cols[(r * 3 + c * 2 + (R() < .5 ? 1 : 0)) % 4] : '#efe6cf';
      tiles[fill] = (tiles[fill] || '') + rrect(x, y, size, size, 2);
      if (!blank) lets += `<text x="${F(x + size / 2)}" y="${F(y + size - 6.5)}">${R.pick(L8.split(''))}</text>`;
      if (!blank && R() < .18) s2 += `<text x="${F(x + 2.5)}" y="${F(y + 6.5)}">${1 + r * 4 + c}</text>`;
    }
    for (const [fl, d] of Object.entries(tiles)) s += `<path d="${d}" fill="${fl}" stroke="url(#gd)" stroke-width=".8"/>`;
    s += `<g font-family="${SERIF}" font-weight="700" font-size="15" text-anchor="middle" fill="#120d06">${lets}</g><g font-family="${SANS}" font-size="5" fill="#5a4520">${s2}</g>`;
    if (v.crab) s = g(0, -14, .84, s) + g(0, 66, 1, E('M-30 0C-30-18-16-26 0-26C16-26 30-18 30 0Z') +
      E('M-30-8C-46-12-50-28-40-34L-34-26L-40-24C-40-18-34-14-28-14Z', 'n') + E('M30-8C46-12 50-28 40-34L34-26L40-24C40-18 34-14 28-14Z', 'n') +
      `<path d="M-8-26V-34M8-26V-34" stroke="url(#fo)" stroke-width="2"/><circle cx="-8" cy="-36" r="4" fill="#F0EEE9" stroke="#040407"/><circle cx="8" cy="-36" r="4" fill="#F0EEE9" stroke="#040407"/><circle cx="-7.4" cy="-35.4" r="1.8" fill="#040407"/><circle cx="8.6" cy="-35.4" r="1.8" fill="#040407"/>`);
    return s;
  },
  golf: (v, R) => {
    let s = E('M-76 54Q-36 14 4 16Q46 16 76 54Z', 'j') + P('M-60 40Q-20 22 20 24', 'none', ' stroke="#bff5ea" stroke-width="1.6" opacity=".7"') + L('M-50 46Q0 30 50 46M-36 52Q0 40 36 52');
    s += `<ellipse cx="16" cy="28" rx="11" ry="3.6" fill="#040407" stroke="url(#fo)" stroke-width="1.2"/>`;
    s += `<path d="M16 28V-58" stroke="#040407" stroke-width="5" stroke-linecap="round"/><path d="M16 28V-58" stroke="url(#gv)" stroke-width="3" stroke-linecap="round"/>`;
    s += P('M18-58Q40-52 60-44Q40-36 18-30Z', '#F0EEE9', ' stroke="url(#fo)" stroke-width="2"') + P('M18-50Q34-46 46-44Q34-41 18-38Z', 'url(#gv)') + P(star4(16, -62, 6), 'url(#gv)');
    s += `<circle cx="-26" cy="26" r="13" fill="#F0EEE9" stroke="url(#fo)" stroke-width="2.2"/>`;
    for (const [x, y] of [[-30, 22], [-24, 20], [-20, 26], [-28, 29], [-22, 32], [-32, 27]]) s += `<circle cx="${x}" cy="${y}" r="1.3" fill="#9aa3ad"/>`;
    return s + K('M-34 20A13 13 0 0 1-26 13');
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
    const leaf = 'M0 0C-4-6-26-14-22-32C-19-43-3-41 0-31C3-41 19-43 22-32C26-14 4-6 0 0Z';
    s += `<path d="M2 4Q14 32 2 58" fill="none" stroke="#040407" stroke-width="7" stroke-linecap="round"/><path d="M2 4Q14 32 2 58" fill="none" stroke="url(#gv)" stroke-width="4" stroke-linecap="round"/>`;
    for (let i = 0; i < 4; i++) s += g(0, 0, 1, E(leaf, 'j') + P('M0-4C-3-10-18-16-16-30C-14-37-5-36-2-30Z', '#bff5ea', ' opacity=".35"') + L('M0-3V-28'), 45 + i * 90);
    s += `<circle r="6" class="g"/>` + K('M-24-14C-28-19-30-27-26-33');
    if (v.bolt) s += `<path d="M8-56L-26 4H-4L-16 56L28-10H6L20-56Z" fill="#000" opacity=".5" transform="translate(44 -22) scale(.55) translate(3 3)"/>` + g(44, -22, .55, E('M8-56L-26 4H-4L-16 56L28-10H6L20-56Z', 'o'));
    return s;
  },
  fire: (v = {}) => {
    const d = 'M0 52C-30 52-44 32-40 8C-38-8-26-16-24-32C-14-22-12-12-12-6C-8-20 0-38-4-56C14-44 26-24 24-4C30-10 32-18 30-26C42-12 46 10 40 26C34 44 20 52 0 52Z';
    const flame = E(d, 'r') + P('M0 52C-14 52-20 40-18 28C-16 16-8 10-6-2C2 8 4 14 4 20C10 14 12 8 12 2C20 14 22 28 16 40C12 48 6 52 0 52Z', 'url(#gv)', ' stroke="#040407" stroke-width=".8"') +
      P('M0 52C-6 52-8 46-7 40C-6 34-2 30-1 24C3 30 6 36 6 42C6 48 4 52 0 52Z', '#fff3c4') + K('M-34 6C-36-4-30-12-26-20');
    if (v.kind === 'ingots') {
      const bar = (x, y) => `<path d="M${x - 24} ${y + 14}L${x - 16} ${y}H${x + 16}L${x + 24} ${y + 14}Z" fill="#000" opacity=".4" transform="translate(2 2.5)"/>` + E(`M${x - 24} ${y + 14}L${x - 16} ${y}H${x + 16}L${x + 24} ${y + 14}Z`, 'o') + P(`M${x - 16} ${y}H${x + 16}L${x + 18} ${y + 3}H${x - 18}Z`, '#fff3c4', ' opacity=".7"') + P(star4(x, y + 8.5, 3.2), '#5c3d05');
      return g(0, -20, .74, flame) + bar(-26, 40) + bar(26, 40) + bar(0, 25);
    }
    if (v.kind === 'brick') return g(0, -14, .82, flame) + g(0, 30, .74, brick(0, 0));
    if (v.kind === 'brazier') {
      return g(0, -22, .78, flame) + `<path d="M-48 8H48L36 30H-36Z" fill="#000" opacity=".45" transform="translate(2 3)"/>` + E('M-48 8H48L36 30H-36Z', 'o') + P(rect(-48, 8, 96, 4), '#fff3c4', ' opacity=".6"') +
        `<path d="M-40 19H40" stroke="#3a2406" stroke-width="1.2" stroke-dasharray="7 4"/>` + E('M-16 30H16V38H26V46H34V54H-34V46H-26V38H-16Z', 'o') + P(star4(-30, 20, 3) + star4(30, 20, 3), '#3a2406');
    }
    return flame;
  },
  bolt: (v = {}) => {
    let s = E('M-62-26C-62-40-46-46-36-40C-30-54-8-56 0-44C8-56 32-54 36-40C48-46 64-36 58-24Z') + L('M-52-32H50M-44-38H40');
    const b = 'M8-36L-22 10H-2L-14 58L26 0H6L18-36Z';
    for (let i = 1; i < (v.n || 1); i++) s += g(i % 2 ? -40 : 40, 8, .55, E(b));
    s += `<path d="${b}" fill="#000" opacity=".5" transform="translate(3 3)"/>` + E(b, 'o') + K('M6-32L-16 6');
    return s;
  },
  bingo: (v = {}, R) => {
    if (v.kind === 'clock') return EM.clock({ watch: 1 }, R);
    if (v.kind === 'trio') {
      // three small daub cards fanned, each with a line of daubs
      const mini = (x, y, rot, line) => {
        let c = '', d = '';
        for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { const cx = -15 + k * 15, cy = -13 + r * 15; c += rrect(cx - 6.5, cy - 6.5, 13, 13, 1.5); if ((line === 0 && r === 1) || (line === 1 && r === k) || (line === 2 && k === 1)) d += circ(cx, cy, 5.4); }
        return g(x, y, 1, E(rrect(-25, -25, 50, 50, 4), 'o') + `<path d="${c}" fill="#efe6cf" stroke="#5c3d05" stroke-width=".6"/><path d="${d}" fill="#0f8a76"/>` + P(star4(0, 2, 4), '#5c3d05'), rot);
      };
      return mini(-38, 14, -14, 0) + mini(38, 14, 14, 2) + mini(0, -8, 0, 1);
    }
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
      let s = `<path d="${rrect(-48, -49, 100, 104, 4)}" fill="#000" opacity=".45"/>` + E(rrect(-50, -52, 100, 104, 4), 'o'), cells = '', dots = '', nums = '', st = '';
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
        const x = -46 + c * 18.5, y = -48 + r * 19.5;
        cells += rrect(x, y, 16.5, 17.5, 1.5);
        if (r === 2 && c === 2) st = star4(x + 8.25, y + 8.75, 7.5);
        else if (R() < .32) dots += circ(x + 8.25, y + 8.75, 6.4);
        else nums += `<text x="${F(x + 8.25)}" y="${F(y + 12.5)}">${1 + c * 15 + R.int(0, 14)}</text>`;
      }
      return s + `<path d="${cells}" fill="#efe6cf" stroke="url(#gd)" stroke-width=".6"/><path d="${dots}" fill="#0f8a76"/>` + P(st, '#C9920F', ' stroke="#5c3d05" stroke-width=".6"') +
        `<g font-family="${SERIF}" font-weight="700" font-size="9" text-anchor="middle" fill="#1a130a">${nums}</g>`;
    }
    // jackpot: three engraved balls
    const ball = (x, y, r, n) => E(circ(x, y, r)) + `<circle cx="${x}" cy="${y}" r="${F(r * .56)}" fill="#efe6cf" stroke="url(#fo)"/>` + txt(x, y + r * .22, F(r * .6), n, 'i') + K(`M${F(x - r * .7)} ${F(y - r * .3)}A${r} ${r} 0 0 1 ${F(x - r * .1)} ${F(y - r * .8)}`);
    return ball(-36, 24, 22, R.int(1, 75)) + ball(36, 26, 20, R.int(1, 75)) + ball(0, -10, 32, R.int(1, 75));
  },
  clock: (v = {}, R) => {
    const face = (r, ticks = 1) => {
      let tk = '';
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, w = i % 3 ? .82 : .74; tk += `M${F(r * w * Math.sin(a))} ${F(-r * w * Math.cos(a))}L${F(r * .92 * Math.sin(a))} ${F(-r * .92 * Math.cos(a))}`; }
      return `<circle r="${r}" fill="#efe6cf" stroke="url(#fo)" stroke-width="1.4"/>` + (ticks ? `<path d="${tk}" stroke="#1a130a" stroke-width="2"/>` : '');
    };
    const hands = (a, b, r) => `<path d="M0 0L${F(r * .72 * Math.sin(a))} ${F(-r * .72 * Math.cos(a))}M0 0L${F(r * .5 * Math.sin(b))} ${F(-r * .5 * Math.cos(b))}" stroke="#1a130a" stroke-width="3" stroke-linecap="round"/><circle r="3.4" class="g"/>`;
    if (v.watch) {
      // pocket watch whose face is a daub card
      let s = `<path d="M0-58C-30-70-52-52-60-30" fill="none" stroke="url(#gv)" stroke-width="2.4" stroke-dasharray="4 2.4"/>` + E(rrect(-7, -62, 14, 10, 3), 'o') + E(circ(0, -55, 5), 'o');
      s += `<circle cx="2" cy="4" r="50" fill="#000" opacity=".45"/>` + E(circ(0, 0, 50), 'o') + face(40, 0);
      let c = '', d = '';
      for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { const x = -20 + k * 20, y = -20 + r * 20; c += rrect(x - 8, y - 8, 16, 16, 2); if (r === 2 - k || R() < .25) d += circ(x, y, 6.5); }
      return s + `<path d="${c}" fill="none" stroke="#7a5a1a" stroke-width="1"/><path d="${d}" fill="#0f8a76"/>` + `<path d="M0 0L-12-26M0 0L18-6" stroke="#1a130a" stroke-width="2.6" stroke-linecap="round" opacity=".85"/><circle r="3" class="g"/>`;
    }
    if (v.bow) {
      // arched mantel clock with a ribbon bow
      let s = `<path d="M-46 56V-6A46 46 0 0 1 46-6V56Z" fill="#000" opacity=".45" transform="translate(2.5 3)"/>` + E('M-46 56V-6A46 46 0 0 1 46-6V56Z', 'o') + E(rect(-54, 48, 108, 10), 'o');
      s += g(0, -4, 1, face(34) + hands(-.5, 5.6, 34));
      s += P(rect(-30, 36, 60, 6), '#7a1420', ' stroke="url(#fo)"');
      s += g(0, -50, 1.1, P('M0 0C-20-18-32 4 0 0ZM0 0C20-18 32 4 0 0ZM0 0L-12 20L-5 17ZM0 0L12 20L5 17Z', '#9a2030', ' stroke="url(#gv)" stroke-width="1.2"') + `<circle r="3.6" class="g"/>`);
      return s;
    }
    // midnight dial rising from below
    return `<circle cy="64" r="64" fill="#000" opacity=".4"/>` + E(circ(0, 62, 62), 'o') + g(0, 62, 1, face(52) + hands(0, -.06, 52));
  },
  gift: (v = {}) => {
    const box = (x, y, w, h, c, rib = 'url(#gv)') => `<path d="${rect(x - w / 2 + 2.5, y - 9 + 3, w + 6, h + 9)}" fill="#000" opacity=".45"/>` + P(rect(x - w / 2, y, w, h), c, ' stroke="url(#gv)" stroke-width="2"') + P(rect(x - w / 2, y, w, h), 'url(#hd)', ' opacity=".35"') +
      P(rect(x - w / 2 - 3, y - 9, w + 6, 10), c, ' stroke="url(#gv)" stroke-width="1.8"') + P(rect(x - w / 2 - 3, y - 9, w + 6, 3), '#fff3c4', ' opacity=".4"') +
      P(rect(x - 4, y - 9, 8, h + 9), rib, ' stroke="#3a2406" stroke-width=".6"') + P(`M${x} ${y - 9}C${x - 18} ${y - 28} ${x - 26} ${y - 10} ${x} ${y - 9}ZM${x} ${y - 9}C${x + 18} ${y - 28} ${x + 26} ${y - 10} ${x} ${y - 9}Z`, rib, ' stroke="#3a2406" stroke-width=".8"');
    if (v.stack) return box(-34, 22, 48, 34, '#9a2030') + box(34, 14, 50, 42, '#128a78', '#F0EEE9') + box(0, -30, 42, 30, '#4a3a8a');
    return box(0, -4, 76, 56, '#9a2030');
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
    const leaf = (x, y, rot) => g(x, y, 1, E('M0 0C10-9 32-9 42 0C32 9 10 9 0 0Z', 'j') + P('M3-1C12-7 28-7 38-1Z', '#bff5ea', ' opacity=".45"') + L('M3 0H38'), rot);
    let s = `<path d="M0-48Q4-20 0 0M0 0Q-22 10-34 28M0 0Q22 10 34 28M0 0Q2 18 0 40" fill="none" stroke="#040407" stroke-width="6" stroke-linecap="round"/><path d="M0-48Q4-20 0 0M0 0Q-22 10-34 28M0 0Q22 10 34 28M0 0Q2 18 0 40" fill="none" stroke="url(#gv)" stroke-width="3.4" stroke-linecap="round"/>`;
    s += leaf(0, 0, 200) + leaf(0, 0, -20) + leaf(-34, 28, 150) + leaf(34, 28, 30) + leaf(0, 40, 80) + leaf(-16, 13, 232) + leaf(16, 13, -52);
    for (const [x, y, r] of [[-5, 4, 6], [5, 7, 5.6], [0, -3, 5.4], [-30, 26, 5.4], [-25, 33, 5], [31, 27, 5.4], [26, 33, 5], [2, 42, 5.4]]) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#F0EEE9" stroke="url(#gv)" stroke-width="1.4"/><circle cx="${F(x - r * .35)}" cy="${F(y - r * .35)}" r="${F(r * .3)}" fill="#fff"/>`;
    s += g(0, -50, 1.15, P('M0 0C-20-16-32 4 0 0ZM0 0C20-16 32 4 0 0ZM0 0L-11 20L-4 17ZM0 0L11 20L4 17Z', '#9a2030', ' stroke="url(#gv)" stroke-width="1.4"') + `<circle r="3.6" class="g"/>`);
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
    const burst = (x, y, r, col, n = 20) => {
      let d = '';
      for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; d += `M${F(x + r * .22 * Math.cos(a))} ${F(y + r * .22 * Math.sin(a))}L${F(x + r * .92 * Math.cos(a))} ${F(y + r * .92 * Math.sin(a))}`; }
      const id = 'fw' + (NID++).toString(36), dot = (rr, w, c) => `<circle cx="${F(x)}" cy="${F(y)}" r="${F(rr)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="0 ${F(2 * Math.PI * rr / n)}" transform="rotate(${F(180 / n)} ${F(x)} ${F(y)})"/>`;
      DEFS.push(`<path id="${id}" d="${d}"/>`);
      return `<use xlink:href="#${id}" stroke="#040407" stroke-width="3.6" stroke-linecap="round" opacity=".6"/><use xlink:href="#${id}" stroke="${col}" stroke-width="2" stroke-linecap="round"/>` + dot(r * 1.05, 3.6, col) + dot(r * .55, 2.2, '#fff6d0') + P(star4(x, y, r * .3), '#fff6d0');
    };
    let conf = '', conf2 = '';
    for (let i = 0; i < 26; i++) { const x = R.range(-78, 78), y = R.range(-70, 30), q = `M${F(x)} ${F(y)}l${F(R.range(2, 4))} ${F(R.range(-1.5, 1.5))}l${F(R.range(-1, 1))} ${F(R.range(2, 3.5))}l${F(R.range(-4, -2))} ${F(R.range(-1, 1))}Z`; if (i % 3) conf += q; else conf2 += q; }
    if (v.clock) {
      s += burst(-48, -40, 30, 'url(#gv)') + burst(46, -46, 26, '#1AB8A0') + burst(0, -62, 18, '#F0EEE9', 16);
      s += `<path d="${conf}" fill="url(#gv)"/><path d="${conf2}" fill="#1AB8A0"/>` + g(0, -2, .72, EM.clock({}, R));
      return s;
    }
    // full celebration: three big bursts over a stepped deco skyline, rocket trails and confetti
    s += `<path d="M-60 44Q-56 0-46-30M58 44Q56 4 48-34M4 30Q2 -10 0-52" fill="none" stroke="#F0EEE9" stroke-width="1.2" stroke-dasharray="3 3" opacity=".7"/>`;
    s += burst(-46, -32, 32, 'url(#gv)') + burst(48, -36, 28, '#1AB8A0') + burst(2, -56, 22, '#F0EEE9', 16);
    s += `<path d="${conf}" fill="url(#gv)"/><path d="${conf2}" fill="#1AB8A0"/>`;
    const sky = 'M-80 60V30H-66V18H-58V8H-44V22H-34V12H-26V0H-14V-10H14V0H26V12H34V22H44V8H58V18H66V30H80V60Z';
    s += `<path d="${sky}" fill="#000" opacity=".4" transform="translate(2 3)"/>` + E(sky);
    let w = '';
    for (const [x0, y0, cols, rows] of [[-62, 24, 2, 3], [-40, 28, 1, 2], [-22, 8, 2, 4], [-8, -4, 3, 6], [28, 18, 1, 3], [48, 14, 2, 4], [68, 34, 1, 2]]) for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) w += rect(x0 + a * 6, y0 + b * 7, 3, 3.6);
    s += P(w, '#ffe9a8', ' opacity=".85"');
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
    const tr = (x, y, s, c) => g(x, y, s, `<path d="${tree}" fill="#000" opacity=".45" transform="translate(2.5 3)"/>` + E(tree, c) + P('M0-52L-15-31H-8L-23-10H-14L-29 12H-5V-40Z', '#bff5ea', ' opacity=".18"') + L('M0-44V20M-10-24L0-16L10-24M-16-2L0 8L16-2'));
    let s = tr(-44, 10, .8, 'j') + tr(46, 6, .88, 'j') + tr(0, -10, 1.18, 'j');
    const foot = (x, y, r) => g(x, y, .72, P('M-8-8C-3-14 9-13 10-4C11 4 8 15 2 19C-4 22-11 18-11 9C-11 1-12-4-8-8Z', '#F0EEE9', ' stroke="url(#gv)" stroke-width="1.8"') +
      [[-8, -15, 3.4], [-2, -19, 3.8], [4.5, -19, 3.4], [9.5, -15.5, 3], [12.5, -10, 2.5]].map(([a, b, c]) => `<circle cx="${a}" cy="${b}" r="${c}" fill="#F0EEE9" stroke="url(#gv)" stroke-width="1.2"/>`).join(''), r);
    s += foot(-50, 50, -8) + foot(-12, 42, 10) + foot(30, 52, -6) + foot(66, 42, 12);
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
    // Picture-card games, drawn with Harpstar glyphs only. Seven layouts, and each game also gets its
    // own lead glyph, card band colour and arrangement, so no two editions look alike.
    const main = GLYPHS[v.g % 8], rest = GLYPHS.filter(k => k !== main);
    const pick = i => rest[(v.g * 3 + i * 2) % rest.length];
    const band = ['#7a1420', '#0f5c4a', '#2e2a6a', '#8a5a0c', '#1a4f6a'][v.c % 5];
    const card = (x, y, rot, k, sc = 1) => g(x, y, sc, `<path d="${rrect(-20, -28, 44, 64, 4)}" fill="#000" opacity=".45"/>` + E(rrect(-22, -32, 44, 64, 4), 'pn') +
      `<path d="${rrect(-18, -28, 36, 56, 2.5)}" fill="none" stroke="${band}" stroke-width="1.6"/>` + P(rect(-18, -28, 36, 9), band) + P(star4(0, -23.5, 3), '#ffe9a8') + g(0, 6, 1.1, glyph(k)), rot);
    const L7 = v.sub;
    if (L7 === 0) return card(-36, 10, -16, pick(0)) + card(36, 10, 16, pick(1)) + card(0, -2, 0, main, 1.12);
    if (L7 === 1) {
      // brass drum of glyph balls on a stepped stand
      let s = E('M-30 58H30V50H20V42H-20V50H-30Z', 'o') + `<path d="M-14 42L-6 26M14 42L6 26" stroke="url(#gv)" stroke-width="3.4"/>`;
      s += `<ellipse cx="0" cy="-6" rx="54" ry="34" fill="#040407" opacity=".6"/>`;
      const balls = [[-30, -8], [-12, 4], [8, -14], [26, 0], [-4, -26], [16, 14], [-24, 14]];
      balls.forEach(([x, y], i) => { s += g(x, y, 1, `<circle r="11" fill="#efe6cf" stroke="url(#gv)" stroke-width="1.4"/>` + g(0, 0, .55, glyph(i ? pick(i) : main))); });
      s += `<g fill="none" stroke="url(#gv)" stroke-width="2"><ellipse cx="0" cy="-6" rx="54" ry="34"/><ellipse cx="0" cy="-6" rx="18" ry="34"/><ellipse cx="0" cy="-6" rx="38" ry="34"/></g><path d="M-54-6H54" stroke="url(#gv)" stroke-width="1.2"/>`;
      return s + `<path d="M54-6H68V14" stroke="url(#gv)" stroke-width="3" fill="none"/>` + E(circ(68, 16, 5), 'o');
    }
    if (L7 === 2) {
      // one large glyph medallion ringed by small glyph pips
      let s = `<circle r="58" class="t" stroke-dasharray="1 2.2"/>` + `<circle cx="2" cy="3" r="44" fill="#000" opacity=".45"/>` + E(circ(0, 0, 44), 'o') + `<circle r="35" fill="#efe6cf" stroke="#3a2406" stroke-width="1.2"/>` + g(0, 2, 2.1, glyph(main));
      for (let i = 0; i < 8; i++) { const a = (i * 45 + 22.5) * Math.PI / 180; s += g(56 * Math.cos(a), 56 * Math.sin(a), 1, `<circle r="9.5" fill="${band}" stroke="url(#gv)" stroke-width="1.2"/>` + g(0, 0, .48, glyph(pick(i), '#F0EEE9', band))); }
      return s;
    }
    if (L7 === 3 && v.g % 2 === 0) return card(-26, -12, -10, pick(0), .8) + card(26, -14, 8, pick(1), .8) + card(-28, 34, 6, pick(2), .8) + card(28, 30, -8, main, .86) + g(0, 10, 1, P(star4(0, 0, 12, .2), 'url(#gv)', ' stroke="#3a2406" stroke-width=".8"'));
    if (L7 === 3) return card(-48, -14, -12, pick(0), .82) + card(-16, -4, -4, pick(1), .9) + card(16, 6, 4, pick(2), .98) + card(48, 16, 12, main, 1.06);
    if (L7 === 4) {
      let s = `<circle r="50" class="t" stroke-dasharray="1 2"/>`;
      for (let i = 0; i < 6; i++) { const a = (-90 + i * 60) * Math.PI / 180; s += card(50 * Math.cos(a), 50 * Math.sin(a), i * 60, pick(i), .58); }
      return s + `<circle cx="2" cy="3" r="27" fill="#000" opacity=".45"/>` + E(circ(0, 0, 27), 'o') + `<circle r="19" fill="#efe6cf" stroke="#3a2406"/>` + g(0, 1, 1.15, glyph(main));
    }
    if (L7 === 5 && v.g % 2) {
      // the lead card raised on a stepped plinth, glyph medallions either side
      const med = (x, k) => g(x, 26, 1, E('M-16 30V22H-10V16H10V22H16V30Z', 'o') + `<circle cy="-4" r="18" fill="${band}" stroke="url(#gv)" stroke-width="2"/>` + g(0, -4, .9, glyph(k, '#F0EEE9', band)));
      const side = rest.filter(k => k !== 'star');
      return E('M-36 56V46H-26V38H26V46H36V56Z', 'o') + card(0, -6, 0, main, 1.1) + med(-62, side[v.g % side.length]) + med(62, side[(v.g + 3) % side.length]);
    }
    if (L7 === 5) {
      // a row of upright cards along an arc, the lead card raised in the middle
      let s = E('M-80 56V48H80V56Z', 'o');
      [-64, -32, 32, 64].forEach((x, i) => { s += card(x, 18 + Math.abs(x) * .12, x * .22, pick(i), .78); });
      return s + card(0, 4, 0, main, 1.08);
    }
    // pointed pennants on a string over one tall lead card
    let s = `<path d="M-80-56Q0-36 80-56" fill="none" stroke="url(#gv)" stroke-width="1.4"/>`;
    const cols = [band, '#C9920F', '#0f5c4a', '#efe6cf', '#7a1420', '#2e2a6a'];
    for (let i = 0; i < 7; i++) {
      const x = -72 + i * 24, y = -56 + 20 * (1 - Math.pow(x / 80, 2));
      s += P(`M${F(x - 10)} ${F(y)}H${F(x + 10)}L${F(x)} ${F(y + 22)}Z`, cols[(i + v.c) % 6], ' stroke="url(#gv)" stroke-width=".8"') + P(star4(x, y + 7, 3.4), i % 2 ? '#040407' : '#ffe9a8');
    }
    if (v.c % 2) return s + card(-20, 24, -12, pick(0), .96) + card(22, 22, 10, main, 1.02) + g(-62, 36, .8, P(star4(0, 0, 9, .2), 'url(#gv)'));
    return s + card(0, 22, 0, main, 1.04) + g(-56, 34, .9, P(star4(0, 0, 9, .2), 'url(#gv)')) + g(56, 34, .9, P(star4(0, 0, 9, .2), 'url(#gv)'));
  },
};
EM.monster = () => EM.bag({ eyes: 1 });

// ---------------------------------------------------------------- themes from name words (name is never drawn)
// Each theme: hero, companions, background kinds, scene tint.
function themeFor(name, id, cost = 1) {
  const n = ' ' + String(name).toUpperCase().replace(/[^A-Z0-9$' ]/g, ' ') + ' ';
  const h = hash('sub' + id);
  const num = parseInt(id, 10) || h;
  const T = (hero, v = {}, bg = ['guil'], comp = null, tint = null) => ({ hero, v, bg, comp, tint });
  if (/LOTERIA/.test(n)) {
    const sub = hash('lot15:' + num) % 7, gl = (num * 5 + (num >> 3)) % 8;
    return T('loteria', { sub, g: gl, c: (num * 3 + sub) % 5 }, [['rays', 'stars'], ['guil'], ['rays'], ['stars', 'hh'], ['rays', 'stars'], ['rays', 'hh'], ['stars']][sub], null,
      ['#3a1c08', '#06302a', '#22123a', '#3a0a10', '#0c2440', '#2c1c08', '#0a2c22'][(num + sub) % 7]);
  }
  if (/S'?MORE/.test(n)) return T('campfire', {}, ['stars', 'hills'], null, '#2a1406');
  if (/CROSSWORD/.test(n)) return T('word', { cube: false, crab: /CRAB/.test(n), color: /COLOR/.test(n) }, /STELLAR/.test(n) ? ['stars', 'guil'] : /CRAB/.test(n) ? ['waves'] : ['hh', 'rays'], null, /STELLAR/.test(n) ? '#141c44' : /CRAB/.test(n) ? '#06303a' : '#123a30');
  if (/SLINGO|BINGO/.test(n)) {
    const ed = parseInt((n.match(/ (\d+)(ST|ND|RD|TH) /) || [])[1] || num, 10);
    const kind = /TIME/.test(n) ? 'clock' : /PIXEL/.test(n) ? 'pixel' : /JACKPOT/.test(n) ? 'balls' : ed % 2 ? 'trio' : 'grid';
    return T('bingo', { kind }, kind === 'trio' ? ['stars'] : ['guil'], /MONEY/.test(n) ? (kind === 'trio' ? [null, 'cash'] : ['bag', null]) : null,
      { clock: '#2a1a40', pixel: '#06282a', balls: '#3a0e18', trio: '#0c2440', grid: '#0b3a2c' }[kind]);
  }
  if (/FRENZY/.test(n)) return T('bolt', { n: cost >= 20 ? 3 : cost >= 10 ? 2 : 1 }, cost >= 30 ? ['rain', 'rays'] : ['rain'], cost >= 30 ? ['coin1', 'cash'] : null, ['#122040', '#181a40', '#221238', '#0a2030'][h % 4]);
  if (/STRUCK/.test(n)) return T('clover', { bolt: 1 }, ['rain', 'hills'], null, '#0c3a2a');
  if (/SEAHAWK/.test(n)) return T('constellation', { gold: 1 }, ['stars', 'guil'], null, '#26163a');
  if (/MILLIONAIRE/.test(n)) return T('pyramid', {}, ['rays', 'stars'], null, '#2a1e08');
  if (/FORTUNE/.test(n)) return T('treasury', {}, ['rays', 'guil'], ['bag', 'bag']);
  if (/EMERALD/.test(n)) return T('gem', { emerald: 1 }, ['caustic', 'guil'], null, '#063a28');
  if (/DIAMOND|GEM|DAZZL/.test(n)) return cost >= 20 ? T('gem', { trio: 1 }, ['caustic', 'stars'], null, '#2a1440') : T('gem', { top: 1 }, ['caustic', 'rays'], null, '#0c2a3a');
  if (/ 7 | 7S |SEVEN/.test(n)) return T('seven', { arc: !/ 7S /.test(n) }, / 7S /.test(n) ? ['rays'] : ['stars', 'guil'], null, / 7S /.test(n) ? '#3a0a10' : '#0c2440');
  if (/STREAK|COMET/.test(n)) return T('comet', {}, ['stars'], null, '#141c2c');
  if (/INFERNO|SIZZL| HOT |FIRE|BLAZ/.test(n)) {
    const kind = /SIZZL/.test(n) ? 'brazier' : / HOT /.test(n) ? 'brick' : 'ingots';
    return T('fire', { kind }, kind === 'ingots' ? ['embers', 'rays'] : ['embers'], kind === 'brazier' ? ['crown', 'gem'] : kind === 'brick' ? ['bag', null] : null, { brazier: '#3a1a06', brick: '#3a0616', ingots: '#3a0e08' }[kind]);
  }
  if (/HEIST|VAULT|BANK /.test(n)) return T('vault', {}, ['rays', 'plates'], ['cash', 'bag'], '#0e3628');
  if (/KEYS/.test(n)) return T('keys', {}, ['guil'], [null, 'bag'], '#1a2a3a');
  if (/CHICKEN|DINNER/.test(n)) return T('cloche', {}, ['stars', 'drape'], null, '#2a1010');
  if (/SASQUATCH|FOREST/.test(n)) return T('forest', {}, ['stars', 'hills'], null, '#0c2a1a');
  if (/MONSTER/.test(n)) return T('monster', {}, ['guil'], null, '#24143a');
  if (/MONEYBAG|BAG/.test(n)) return T('bag', {}, ['rays'], /MULTIPLIER/.test(n) ? ['multi2', 'cash'] : null, '#0e3a2a');
  if (/TIC TAC/.test(n)) return T('tictac', {}, ['hh'], ['multi3', null], '#0e2a3a');
  if (/WINTER|SNOW/.test(n)) return T('snowflake', {}, ['snow', 'hills'], /TRIPLER/.test(n) ? ['multi3', null] : null, '#0e2a3c');
  if (/EXTRA PLAY/.test(n)) return T('play', {}, ['rays', 'stars'], null, '#06302e');
  if (/DOUBLER|TRIPLE|MULTIPLIER/.test(n)) {
    const k = /TRIPLE/.test(n) ? 3 : /DOUBLER/.test(n) ? 2 : 5;
    return T('multi', { n: k }, ['rays'], /LUCKY|DOG/.test(n) ? ['clover', null] : /CASH|PAYOUT/.test(n) ? ['cash', 'bag'] : null, /LUCKY|DOG/.test(n) ? '#0c3a2a' : '#123040');
  }
  if (/HOLIDAY TREASURE|TREASURE/.test(n)) return T('chest', {}, ['snow'], ['gift', null], '#0a3024');
  if (/COUNTDOWN/.test(n)) return T('clock', { bow: 1 }, ['snow', 'guil'], ['gift', null], '#2a0e18');
  if (/MISTLE/.test(n)) return T('mistletoe', {}, ['snow', 'rays'], null, '#0c3022');
  if (/ELEPHANT|GIFT/.test(n)) return T('gift', { stack: 1 }, ['snow', 'rays'], null, '#182448');
  if (/SWEATER/.test(n)) return T('mug', {}, ['snow', 'knit'], null, '#2c1014');
  if (/HOLIDAY/.test(n)) return T('gift', {}, ['snow'], null, '#0a3024');
  if (/CELEBRAT|PARTY/.test(n) || /^ \d{4} $/.test(n)) return T('party', { clock: /^ \d{4} $/.test(n) }, ['stars'], null, /^ \d{4} $/.test(n) ? '#1a1640' : '#22123a');
  if (/POTION/.test(n)) return T('potion', {}, ['stars', 'shelf'], null, '#24123a');
  if (/POKER|CARD|BLACKJACK/.test(n)) return T('cards', {}, ['felt'], null, '#08301f');
  if (/GREEN|GOLF/.test(n)) return T('golf', {}, ['hills', 'rays'], null, '#0c3a20');
  if (/CARNIVAL/.test(n)) return T('carnival', {}, ['rays', 'stars'], null, '#2c1024');
  // "for life" games: a generic long-run prize picture, never the game's own clover or horseshoe
  if (/LIFE/.test(n)) return num % 2 ? T('lotusrise', {}, ['stars', 'guil'], null, '#26143a') : T('hourglass', {}, ['rays', 'stars'], null, '#0c2440');
  if (/LUCK|CLOVER|SHAMROCK/.test(n)) return T('clover', {}, ['hills'], null, '#0c3a2a');
  if (/PAYDAY/.test(n)) return T('coins', {}, ['rays'], ['cash', null], '#2a2008');
  if (/CASH|MONEY|BUCKS|RICHES|DOLLAR|PAYOUT/.test(n)) return T('cash', {}, ['rays', 'guil'], ['bag', 'coins'], '#0e3a2a');
  return T('wingstar', {}, ['rays', 'guil']);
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
  // any label that is not a dollar amount (LIFE, BRONCO and the like) prints as BIG PRIZE
  const prize = /^\$[\d,]+$/.test(lab) ? lab : Number(game.top) > 0 ? money(game.top) : 'BIG PRIZE';
  const priceTxt = '$' + (Number.isInteger(cost) ? cost : cost.toFixed(2));

  // grounds: alternate void black and deep jade, tinted per theme
  const jade = hash('g' + id) % 2 === 0;
  const tint = th.tint || (jade ? '#0e4434' : '#0c3428');
  const ground = jade ? ['#071a14', '#0b2c22', '#040407'] : ['#05070a', '#0a1713', '#040407'];

  // guilloche ring, used in the scene and the panel bezel
  let gq = '';
  for (let i = 0; i < 126; i++) { const a = i * Math.PI * 2 / 126, r = 58 + 6 * Math.cos(14 * a); gq += `${i ? ' ' : 'M'}${Math.round(r * Math.cos(a))} ${Math.round(r * Math.sin(a))}`; }

  const defs = `<linearGradient id="fo" x1="0" y1="0" x2="1" y2="1">${stopsXML(tier.stops)}</linearGradient>` +
    `<linearGradient id="gd" x1="0" y1="0" x2="1" y2="1">${stopsXML(TIERS[3].stops)}</linearGradient>` +
    `<linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d0"/><stop offset=".45" stop-color="#ffe27a"/><stop offset=".55" stop-color="#e0a91c"/><stop offset="1" stop-color="#9a6a0a"/></linearGradient>` +
    `<linearGradient id="svg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6f7882"/><stop offset=".45" stop-color="#ffffff"/><stop offset=".7" stop-color="#b5bdc5"/><stop offset="1" stop-color="#59616b"/></linearGradient>` +
    `<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ground[0]}"/><stop offset=".5" stop-color="${ground[1]}"/><stop offset="1" stop-color="${ground[2]}"/></linearGradient>` +
    `<radialGradient id="sc" cx=".5" cy=".55" r=".7"><stop offset="0" stop-color="${lift(tint, .3)}"/><stop offset=".6" stop-color="${tint}"/><stop offset="1" stop-color="#07090a"/></radialGradient>` +
    `<radialGradient id="bl"><stop offset="0" stop-color="#ffe27a" stop-opacity=".5"/><stop offset=".45" stop-color="#e0a91c" stop-opacity=".22"/><stop offset="1" stop-color="#C9920F" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="fl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#ffb03c"/><stop offset="1" stop-color="#c0300f"/></linearGradient>` +
    `<linearGradient id="cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbef"/><stop offset="1" stop-color="#f6ead0"/></linearGradient>` +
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

  const css = `<style>.f{fill:#1b140a}.cc{fill:#efe2c0}.pp{fill:#efe6cf}.sv{fill:url(#svg)}.h{fill:url(#hd);opacity:.85}.j{fill:#0d4a3b}.rr{fill:#5e1508}.hk{fill:url(#hdk);opacity:.5}.xk{fill:url(#hxk);opacity:.7}.sk{fill:none;stroke:#2a1a04;stroke-width:1.8;stroke-linejoin:round}.m{fill:none;stroke:${tier.stops[1]}}.x{fill:url(#hx)}.s{fill:none;stroke:url(#fo);stroke-width:2.3;stroke-linejoin:round;stroke-linecap:round}.l{fill:none;stroke:url(#gd);stroke-width:.8}.t{fill:none;stroke:#1AB8A0;stroke-width:.9}.k{fill:none;stroke:#fff3c4;stroke-width:.9;stroke-linecap:round;opacity:.85}.g{fill:url(#gv)}.q{fill:#1AB8A0}.i{fill:#14100a}.r{fill:#7a1420}</style>`;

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
    const fan = x => g(x, 36, 1, [-60, -30, 0, 30, 60].map(a => `<ellipse cx="0" cy="-8" rx="3.4" ry="8.5" transform="rotate(${a} 0 2)" fill="url(#gv)" stroke="#3a2406" stroke-width=".5"/>`).join('') + `<path d="M-9 3H9" stroke="#1AB8A0" stroke-width="1.2"/>`);
    head += fan(100) + fan(200);
  }
  const tablet = x => {
    const d = `M${x - 21} 46V24H${x - 16}V18H${x - 10}V12H${x + 10}V18H${x + 16}V24H${x + 21}V46Z`;
    return `<path d="${d}" fill="${t >= 4 ? '#06332d' : '#040407'}" stroke="url(#fo)" stroke-width="1.4"/><path d="M${x - 18} 43V27H${x - 13}V21H${x - 7}V15H${x + 7}V21H${x + 13}V27H${x + 18}V43Z" fill="none" ${t >= 4 ? 'stroke="#1AB8A0" stroke-width="1.3"' : 'class="l" opacity=".7"'}/>` +
      `<path d="${star4(x, 21, 3)}" fill="url(#fo)"/>` +
      `<text x="${x}" y="40" font-family="${SERIF}" font-weight="700" font-size="${priceTxt.length > 2 ? 14 : 16}" text-anchor="middle" fill="url(#gv)" stroke="#040407" stroke-width=".4">${priceTxt}</text>`;
  };
  head += tablet(36) + tablet(264);
  if (MARK) head += `<image x="124" y="12" width="52" height="31" xlink:href="data:image/png;base64,${MARK}"/>`;
  else head += P(star4(150, 28, 12), 'url(#gv)');
  head += `<text x="150" y="59.5" font-family="${SERIF}" font-weight="700" font-size="14.5" letter-spacing="2.4" text-anchor="middle" fill="#040407" opacity=".9">SCRATCHTASTIC</text>` +
    `<text x="150" y="58.5" font-family="${SERIF}" font-weight="700" font-size="14.5" letter-spacing="2.4" text-anchor="middle" fill="url(#gv)">SCRATCHTASTIC</text>` +
    `<text x="150" y="71" font-family="${SERIF}" font-style="italic" font-size="10.5" letter-spacing=".6" text-anchor="middle" fill="#1AB8A0">by Harpstar</text>`;
  head += `<path d="M72 67H110M190 67H228" class="m" stroke-width=".7"/>` + P(star4(68, 67, 2.6) + star4(232, 67, 2.6), 'url(#fo)');

  // ---- scene inside the arch
  let scene = `<g clip-path="url(#ar)"><rect x="14" y="76" width="272" height="164" fill="url(#sc)"/>` +
    `<rect x="14" y="76" width="272" height="164" fill="url(#hh)" opacity=".5"/>` + background(th.bg, R, th.tint);
  // soft gold bloom behind the hero
  scene += `<ellipse cx="150" cy="162" rx="96" ry="74" fill="url(#bl)"/>`;
  const compSlots = [[54, 204], [246, 204]];
  if (th.comp) th.comp.forEach((c, i) => {
    if (!c) return;
    const [x, y] = compSlots[i];
    const em = c === 'multi2' ? EM.multi({ n: 2 }) : c === 'multi3' ? EM.multi({ n: 3 }) : EM[c]({}, R);
    scene += g(x, y, c === 'coin1' ? .5 : .42, em);
  });
  const heroScale = { loteria: 1.1, word: .98, bingo: 1, cards: 1.05, multi: 1.05, party: 1.02, tictac: 1, pyramid: 1.02, gem: 1.06, mistletoe: 1.12, golf: 1.06, forest: 1.08, gift: 1.08, play: 1.02, hourglass: 1.08, lotusrise: 1.04, wingstar: 1.15 }[th.hero] || 1.06;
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
    `<path d="M39 243.5H261A5 5 0 0 0 266.5 249V275A5 5 0 0 0 261 280.5H39A5 5 0 0 0 33.5 275V249A5 5 0 0 0 39 243.5Z" fill="none" ${t >= 4 ? 'stroke="#1AB8A0" stroke-width="1.2"' : 'class="l" opacity=".6"'}/>`;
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
  frame += `<path d="M18 11H282V14H286V18H289V358L283 366L289 374V382H286V386H282V389H18V386H14V382H11V374L17 366L11 358V18H14V14H18Z" fill="none" ${t >= 4 ? 'stroke="#1AB8A0" stroke-width="1.6"' : 'class="l" opacity=".55"'}/>`;
  if (t >= 1) frame += P(star4(10.5, 200, 3.2) + star4(289.5, 200, 3.2), 'url(#fo)');
  if (t >= 3) {
    // Nile water chevrons running down both side margins
    frame += `<pattern id="zz" width="6" height="6" patternUnits="userSpaceOnUse" x="6" y="92"><path d="M0 0L5 3L0 6" fill="none" stroke="${t === 4 ? '#1AB8A0' : tier.stops[2]}" stroke-width="${t === 4 ? 1 : .8}"/></pattern><path d="M6 92h5v100h-5zM289 92h5v100h-5zM6 208h5v142h-5zM289 208h5v142h-5z" fill="url(#zz)" opacity=".85"/>`;
  }
  if (t === 4) frame += `<path d="${outline}" fill="none" stroke="#1AB8A0" stroke-width="1" transform="translate(150 200) scale(.968 .978) translate(-150 -200)"/>`;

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
  const order = spots.map((_, i) => [R(), i]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  const half = order.find(i => i % cols !== 0 && i % cols !== cols - 1);
  // full swipes are wider than a spot, so never pick two side by side
  const near = (a, b) => Math.floor(a / cols) === Math.floor(b / cols) && Math.abs(a - b) === 1;
  const picked = [half];
  for (const i of order) if (picked.length < 3 && !picked.some(p => p === i || near(p, i))) picked.push(i);
  const reveal = new Set(picked.slice(1));
  const rs = Math.min(sx, sy) * .46;
  spots.forEach(([x, y], i) => {
    if (reveal.has(i) || i === half) return;
    panel += `<circle cx="${F(x)}" cy="${F(y)}" r="${F(rs)}" fill="none" stroke="#5d666f" stroke-width=".8" stroke-dasharray="1.8 1.2"/>` + P(star4(x, y, rs * .45), '#7d8690', ' opacity=".7"');
  });
  // Scratched swipes: cream latex showing through a ragged hole in the silver, dark values that
  // read at thumbnail size. Every swipe stays inside its own spot, so no value meets the panel edge.
  const swipe = (x, y, w, h, ang) => {
    const pts = [], n = 28, ca = Math.cos(ang), sa = Math.sin(ang);
    for (let k = 0; k < n; k++) {
      const a = k * 2 * Math.PI / n, cx = Math.cos(a), cy = Math.sin(a);
      const j = R.range(.9, 1.04);
      const u = (w / 2) * Math.sign(cx) * Math.pow(Math.abs(cx), .4) * j, v = (h / 2) * Math.sign(cy) * Math.pow(Math.abs(cy), .7) * (k % 2 ? R.range(.86, .97) : 1);
      pts.push(`${F(x + u * ca - v * sa)} ${F(y + u * sa + v * ca)}`);
    }
    return 'M' + pts.join('L') + 'Z';
  };
  const INK = '#1a130a';
  const symbolAt = (x, y, v) => {
    if (v === 'star') return P(star4(x, y, Math.min(sy * .42, 10.5), .2), 'url(#gv)', ' stroke="#5c3d05" stroke-width=".8"');
    if (/^x\d$/.test(v)) return `<path d="M${F(x - 11)} ${F(y - 5)}l8 8m0-8l-8 8" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>` +
      `<text x="${F(x + 4.5)}" y="${F(y + 4.6)}" font-family="${SERIF}" font-weight="700" font-size="13" text-anchor="middle" fill="${INK}">${v.slice(1)}</text>`;
    const units = [...v].reduce((a, ch) => a + (ch === ',' ? .3 : ch === '$' ? .58 : .62), 0);
    const room = Math.min(sx * 1.24, 58) * .8;
    const fs = Math.max(12, Math.min(13, room / units));
    const tight = units * fs > room ? ` letter-spacing="-.5"` : '';
    return `<text x="${F(x)}" y="${F(y + fs * .36)}" font-family="${SERIF}" font-weight="700" font-size="${F(fs)}"${tight} text-anchor="middle" fill="${INK}">${esc(v)}</text>`;
  };
  const pick$ = () => money(R.pick(pool.length ? pool : [cost]));
  const vals = [pick$(), R() < .45 ? 'star' : pick$(), R() < .35 ? (cost >= 10 ? 'x5' : 'x2') : pick$()];
  if (vals[1] !== 'star' && vals[2] !== 'star' && R() < .3) vals[1] = cost >= 10 ? 'x5' : 'x2';
  DEFS.push(`<clipPath id="cz"><path d="${coat}"/></clipPath>`);
  let crA = '', crB = '';
  [...reveal, half].forEach((i, j) => {
    const [x, y] = spots[i];
    const isHalf = j === 2, w = isHalf ? sx - 4 : Math.min(sx * 1.24, 58), hh = sy - 3.5, ang = R.range(-.07, -.03);
    // keep a full swipe inside the coating: pull the end columns inward
    const xc = Math.min(Math.max(x, cx0 + w / 2 + 3), cx0 + cw - w / 2 - 3);
    const d = isHalf ? swipe(x - w * .2, y - .5, w * .56, hh * .9, ang) : swipe(xc, y, w, hh, ang);
    const cid = 'rv' + j;
    DEFS.push(`<clipPath id="${cid}"><path d="${d}"/></clipPath>`);
    panel += `<g clip-path="url(#cz)"><g clip-path="url(#${cid})"><rect x="${F((isHalf ? x : xc) - w / 2 - 3)}" y="${F(y - sy / 2)}" width="${F(w + 6)}" height="${F(sy)}" fill="url(#cr)"/>` +
      `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="2.4" transform="translate(.6 .9)"/>${symbolAt(isHalf ? x : xc, y, isHalf ? pick$() : vals[j])}</g>` +
      `<path d="${d}" fill="none" stroke="#9aa2ad" stroke-width="1.1"/></g>`;
    for (let k = 0; k < 4; k++) {
      const fx = (isHalf ? x : xc) + (R() < .5 ? -1 : 1) * (isHalf ? w * .12 : w * .5) + R.range(-2, 2), fy = y + R.range(-hh * .45, hh * .45);
      const q = `M${F(fx)} ${F(fy)}l${R.int(1, 2)} ${R.int(-1, 1)}l${R.int(-1, 1)} ${R.int(1, 2)}Z`;
      if (R() < .6) crA += q; else crB += q;
    }
  });
  panel += `<g clip-path="url(#cz)"><path d="${crA}" fill="#e6eaee"/><path d="${crB}" fill="#7f8790"/></g>`;
  // coin scuffs
  let sc = '';
  for (let k = 0; k < 3; k++) { const x = R.range(cx0 + 10, cx0 + cw - 40), y = R.range(cy0 + 6, cy0 + ch - 6); sc += `M${F(x)} ${F(y)}l${F(R.range(18, 34))} ${F(R.range(-5, 5))}`; }
  panel += `<path d="${sc}" stroke="#fff" stroke-width=".7" opacity=".5"/>`;

  // ---- tear line + footer stub
  let foot = `<path d="M15 366H285" class="m" stroke-width=".8" stroke-dasharray="2.4 2.2" opacity=".8"/>`;
  foot += `<text x="22" y="383.5" font-family="${SANS}" font-weight="700" font-size="7" letter-spacing="1.2" fill="#1AB8A0">GAME</text>` +
    `<text x="49" y="385" font-family="${SERIF}" font-weight="700" font-size="11.5" letter-spacing=".6" fill="url(#gv)">${esc(id)}</text>` +
    P(star4(62 + id.length * 7.6, 381, 3.4), 'url(#fo)') +
    `<text x="279" y="384.5" font-family="${SANS}" font-size="9" text-anchor="end" fill="#F0EEE9" opacity=".95">Scratchtastic art · not a ticket</text>`;

  const label = `Scratchtastic art for game #${id}, ${priceTxt}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 300 400" width="300" height="400" role="img" aria-label="${esc(label)}">` +
    `<title>${esc(label)}</title>` + css + `<defs>${defs}${DEFS.join('')}</defs>` + body + head + scene + prizeB + panel + foot + frame + `</svg>`;
}

export default ticketSVG_B;
