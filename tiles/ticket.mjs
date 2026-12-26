// Scratchtastic ticket art for the Washington tab.
//
// Each game gets an original picture in the general shape of a scratch ticket: the Scratchtastic
// by Harpstar lockup (with Harp's Harpstar Unlimited mark) across the top where a ticket's own
// brand would sit, a price medallion, a layered theme scene, a top-prize ribbon, a tear line,
// one continuous silver scratch coating with a few swipes already scratched away, and a footer
// with the game number. It is drawn in code from the game number, price, top prize and a few
// theme words in the name. It copies no real ticket, logo or lettering, the game's name is never
// written on it, and its footer says it is Scratchtastic art, not a ticket.
//
//   ticketSVG({ id: '1946', cost: 10, top: 250000, topLabel: '$250,000', name: 'TRIPLE CASH PAYOUT' })

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ART from './art.mjs';

const { hash, rng, r1, shade, starPath, burstPath, polar, money, esc, finishFor, EMBLEMS, themeFor, bingoLook, variantOf, SERIF, SANS } = ART;

export const TICKET_VERSION = 2;

// Harp's Harpstar Unlimited mark (harp, infinity loop and four-point star), from his brand files.
const MARK = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'harpstar-mark.b64'), 'utf8').trim();

const VOID = '#040407', GOLD = '#C9920F', TEAL = '#1AB8A0', CLOUD = '#F0EEE9';
// Lining figures for prizes and prices (Georgia's old-style figures drop below the line).
// Words are filled with a flat gold, not a gradient: Safari draws gradient-filled SVG text through a
// low-resolution mask, so a gradient made the top prize and the name blurry at thumbnail size.
const WORD_GOLD = '#f7d567';
const NUM = "'Palatino Linotype','Book Antiqua',Palatino,'Times New Roman',serif";
const VERD = 'Verdana,Geneva,sans-serif';

// ---------------------------------------------------------------- colour helpers
function lightness(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  return (Math.max(r, g, b) + Math.min(r, g, b)) * 50;
}
const toL = (hex, L, ds = 0) => shade(hex, 0, ds, L - lightness(hex));
const star4 = (x, y, r, k = .3) => starPath(r1(x), r1(y), r1(r), r1(r * k), 4);

// ---------------------------------------------------------------- scenes
// sky top, sky bottom, highlight, backdrop kind, flags: r = light rays, p = coin spill (money only)
const S = (sky0, sky1, hi, kind, flags = '') => ({ sky0, sky1, hi, kind, rays: flags.includes('r'), pile: flags.includes('p') });
const SCENES = {
  cash: S('#08301f', '#1d7a55', '#ffd34d', 'vaultwall', 'p'),
  keys: S('#0a2c2a', '#1f6f63', '#ffd34d', 'vaultwall', 'p'),
  bag: S('#04170f', '#14583f', '#ffd34d', 'dark', 'rp'),
  coins: S('#0a2a3a', '#1f8a7a', '#ffd34d', 'dusk', 'p'),
  bars: S('#2a1a08', '#8a5a1c', '#fff0a0', 'stone', 'r'),
  vault: S('#101218', '#4a5060', '#ffd34d', 'steel'),
  chest: S('#040f24', '#164a72', '#ffe9a8', 'sea', 'p'),
  fire: S('#220402', '#c8381a', '#ffcf3a', 'embers'),
  seven: S('#031a1c', '#127a6e', '#ffd34d', 'stage', 'r'),
  multi: S('#0a0618', '#3a1d6a', '#ffe14d', 'glowfield', 'r'),
  gem: S('#0e0628', '#5a2cb8', '#7ff3ff', 'cave'),
  bolt: S('#060820', '#2d3aa8', '#ffe14d', 'storm'),
  clover: S('#0a3a1c', '#3aa650', '#ffd34d', 'hills'),
  crown: S('#0e0620', '#3e1a6a', '#ffd34d', 'curtain'),
  trophy: S('#08061e', '#2c2a8a', '#ffd34d', 'arena'),
  star: S('#030722', '#16246e', '#ffe14d', 'ceiling'),
  constellation: S('#0c0418', '#40205e', '#ffe14d', 'ceiling'),   // plum, never a team's navy
  comet: S('#02041a', '#1c2a64', '#e8f0ff', 'comet'),
  party: S('#08041e', '#3a1a7a', '#5ff0ff', 'fireworks'),
  wheel: S('#220312', '#c0244a', '#ffe14d', 'curtain', 'r'),
  word: S('#0a2a22', '#1a5a48', '#f2c14e', 'paper'),
  bingo: S('#3a1204', '#e0601c', '#ffe14d', 'fiesta'),
  cards: S('#03200f', '#147a48', '#ffffff', 'felt'),
  dice: S('#03200f', '#147a48', '#ffffff', 'felt'),
  potion: S('#080420', '#3c1c8a', '#7fffb0', 'lab'),
  heart: S('#1c0410', '#7a1a3a', '#ffe08a', 'rose'),
  fruit: S('#220e04', '#8a4a1c', '#7fe07f', 'crate'),
  holiday: S('#061230', '#22508e', '#ffd34d', 'snownight', 'r'),
  snow: S('#08244a', '#5aaee0', '#ffffff', 'ice'),
  shield: S('#0e0c34', '#2e3a8a', '#ffd34d', 'dusk2'),
  rosette: S('#04201a', '#1f7a62', '#ffd34d', 'kemetic'),
  compass: S('#061830', '#1f5a8a', '#ffd34d', 'kemetic'),
  prism: S('#120830', '#4a3cb0', '#7ff3ff', 'kemetic'),
  campfire: S('#030812', '#1c2a3a', '#ffb84a', 'campfire'),
  forest: S('#06201f', '#2e7a6a', '#ffd34d', 'forest', 'p'),
  cloche: S('#160406', '#6a1a1e', '#ffd34d', 'dining'),
  summit: S('#0c0820', '#b8622a', '#ffe08a', 'dunes', 'r'),
  hourglass: S('#02181a', '#127a6e', '#ffe08a', 'kemetic', 'r'),
  treasury: S('#03100c', '#0f4a3a', '#ffd34d', 'temple', 'rp'),
};
// Second looks for a few themes, so two games on the same theme don't share a palette or
// a composition. v is 0 or 1 from the game number; skies stay violet-black, Nile Teal or jade.
const ALT_SCENES = {
  multi: (v, name) => /extra play|plus/.test(name) ? { sky0: VOID, sky1: '#127a6e', kind: 'kemetic' } : v ? { sky0: '#031a1c', sky1: '#0f6a62' } : {},
  seven: v => v ? { sky0: '#0a0620', sky1: '#34216e', kind: 'kemetic' } : {},
  gem: (v, name) => !/\b[2-9]s\b/.test(name) ? { sky0: '#050a24', sky1: '#1f3a8a', kind: 'kemetic' } : v ? { sky0: '#02181a', sky1: '#0f6a62', kind: 'dusk' } : {},
  hourglass: v => v ? { sky0: '#0a0618', sky1: '#3a1d6a', kind: 'ceiling', rays: false } : {},
  holiday: (v, name) => /countdown/.test(name) ? { sky0: '#08061e', sky1: '#2a2a7a' } : {},
};

// Midground props: smaller theme pieces placed off-centre behind the hero.
const COMPANIONS = {
  cash: ['cash', 'cash'], keys: ['coins'], bag: ['bag', 'bag'], coins: ['coins', 'coins'], bars: ['bars'],
  vault: ['bars'], chest: ['gem'], fire: [], seven: [], multi: ['multi'], gem: [],
  bolt: ['bolt', 'bolt'], clover: ['clover', 'clover'], crown: ['gem'], trophy: ['star'], star: [], constellation: [],
  comet: [], party: ['party'], wheel: [], word: [], bingo: [], cards: ['dice'], dice: ['cards'], potion: ['potion'],
  heart: ['heart', 'heart'], fruit: ['fruit'], holiday: ['holiday'], snow: ['snow', 'snow'], shield: ['star'],
  rosette: [], compass: [], prism: [], campfire: [], forest: [], cloche: ['coins'], summit: [], treasury: [], hourglass: [],
};
// A few games get a different prop because of a theme word in the name (the name is never drawn).
const NAME_PROPS = [
  [/inferno/, ['coins', 'bag']], [/riches/, ['bars']], [/red hot money/, ['cash']],
  [/struck/, ['bolt']], [/treasure/, ['snow']], [/lucky dog/, ['clover']], [/moneybag/, ['coins']], [/monster/, ['coins']],
  [/mistle/, []], [/countdown/, ['snow']], [/extra play/, []],
  [/wishes/, ['multi']], [/sweater/, []], [/tic tac/, []],
];

// ---------------------------------------------------------------- backdrop pieces
const X0 = 14, X1 = 286, Y0 = 54, Y1 = 206, W = X1 - X0;

const rd = Math.round;
function ridge(yb, amp, step, R, jag = true) {
  let d = `M${X0},${Y1}L${X0},${rd(yb + R.range(-amp, amp))}`;
  for (let x = X0; x < X1; ) {
    const nx = Math.min(X1, rd(x + step * R.range(.6, 1.4)));
    const y = rd(yb + R.range(-amp, amp));
    d += jag ? `L${rd((x + nx) / 2)},${rd(yb - amp * R.range(.4, 1.3))}L${nx},${y}` : `Q${rd((x + nx) / 2)},${rd(yb - amp * R.range(.2, 1.1))} ${nx},${y}`;
    x = nx;
  }
  return `${d}L${X1},${Y1}Z`;
}
function trees(yb, n, hMin, hMax, R, x0 = X0, x1 = X1) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = rd(x0 + (x1 - x0) * (i + R.range(.1, .9)) / n), h = rd(R.range(hMin, hMax)), w = h * .32, y = rd(yb + R.range(-3, 3));
    const a = rd(h * .38), b = rd(h * .32);
    // one evergreen in relative steps: three tiers up the left side, down the right
    d += `M${rd(x - w)},${y}l${rd(w * .6)},-${a}h-${rd(w * .3)}l${rd(w * .45)},-${b}h-${rd(w * .2)}l${rd(w * .45)},-${h - a - b}l${rd(w * .45)},${h - a - b}h-${rd(w * .2)}l${rd(w * .45)},${b}h-${rd(w * .3)}l${rd(w * .6)},${a}Z`;
  }
  return d;
}
function dots(n, R, y0, y1, rMax, col = '#fff') {
  const d = ['', ''];
  for (let i = 0; i < n; i++) d[R() < .65 ? 0 : 1] += `M${r1(R.range(X0, X1))},${r1(R.range(y0, y1))}h0`;
  return `<path d="${d[0]}" stroke="${col}" stroke-width="${r1(rMax * .9)}" stroke-linecap="round"/><path d="${d[1]}" stroke="${col}" stroke-width="${r1(rMax * 1.9)}" stroke-linecap="round"/>`;
}
const flakes = (n, R, y0, y1, o = .8) => `<g opacity="${o}">${dots(n, R, y0, y1, 2.2)}</g>`;
function confetti(n, R, cols, y0 = Y0, y1 = Y1) {
  const d = cols.map(() => '');
  for (let i = 0; i < n; i++) { const a = R.range(0, Math.PI); d[R.int(0, cols.length - 1)] += `M${r1(R.range(X0, X1))},${r1(R.range(y0, y1))}l${r1(5 * Math.cos(a))},${r1(5 * Math.sin(a))}`; }
  return `<g stroke-width="2.6" opacity=".85">${cols.map((col, i) => d[i] ? `<path d="${d[i]}" stroke="${col}"/>` : '').join('')}</g>`;
}
function shafts(c, R, n = 3) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = R.range(40, 260), w = R.range(14, 30), sk = R.range(-50, 50);
    s += `<path d="M${r1(x)},${Y0} L${r1(x + w)},${Y0} L${r1(x + w + sk + 20)},${Y1} L${r1(x + sk - 20)},${Y1} Z" fill="${c.hi}" opacity=".07"/>`;
  }
  return s;
}
function coinPile(R, n = 9) {
  // one coin drawn at unit size and reused, scaled, for every coin in the pile
  let out = `<defs><g id="pc"><ellipse rx="1" ry=".5" cy=".18" fill="#5a3c08"/><ellipse rx="1" ry=".5" fill="url(#coin)"/><ellipse rx=".64" ry=".3" fill="none" stroke="#a8761c" stroke-width=".08"/></g></defs>`;
  const coin = (x, y, r) => `<use href="#pc" transform="translate(${x} ${y}) scale(${r})"/>`;
  const side = R() < .5;
  for (let i = 0; i < n; i++) {
    const t = i / n, x = r1(side ? 18 + t * 110 + R.range(-6, 6) : 282 - t * 110 + R.range(-6, 6));
    out += coin(x, r1(R.range(186, 200) - (1 - t) * 6), r1(R.range(10, 15) * (1.2 - t * .3)));
  }
  return out;
}

// The scene's back plane. Returns [background, foreground].
function backdrop(kind, c, R, cost) {
  const dk = toL(c.sky0, 5), dk2 = toL(c.sky0, 9), mid = shade(c.sky1, 0, -20, -14);
  switch (kind) {
    case 'vaultwall': {
      let w = '';
      for (let i = 0; i < 5; i++) w += `M${X0},${70 + i * 9} q17,-6 34,0 t34,0 t34,0 t34,0 t34,0 t34,0 t34,0 t34,0 `;
      return [`<path d="M80,${Y0}V178M150,${Y0}V178M220,${Y0}V178" stroke="#000" stroke-width="2" opacity=".18"/><path d="M81,${Y0}V178M151,${Y0}V178M221,${Y0}V178" stroke="#fff" stroke-width=".8" opacity=".08"/>
<path d="${w}" fill="none" stroke="${c.hi}" stroke-width=".7" opacity=".14"/><circle cx="${R.pick([46, 254])}" cy="92" r="22" fill="none" stroke="${c.hi}" stroke-width=".8" opacity=".14"/>
<rect x="${X0}" y="176" width="${W}" height="30" fill="${dk}" opacity=".7"/><rect x="${X0}" y="176" width="${W}" height="1.5" fill="${c.hi}" opacity=".3"/>`, ''];
    }
    case 'dark':
      return [`<ellipse cx="150" cy="190" rx="150" ry="22" fill="#000" opacity=".35"/>${shafts(c, R, 2)}`, ''];
    case 'dusk':
      return [`<ellipse cx="150" cy="168" rx="170" ry="30" fill="${c.hi}" opacity=".16"/><path d="${ridge(168, 8, 40, R, false)}" fill="${mid}" opacity=".7"/>`, ''];
    case 'stone': {
      let d = '';
      for (let y = Y0 + 6, row = 0; y < Y1; y += 16, row++) {
        d += `M${X0},${y}H${X1}`;
        for (let x = X0 + (row % 2) * 17; x < X1; x += 34) d += `M${x},${y}v16`;
      }
      let lit = '';
      for (let i = 0; i < 7; i++) lit += `<rect x="${X0 + R.int(0, 7) * 34 + (R() < .5 ? 0 : 17)}" y="${Y0 + 6 + R.int(0, 7) * 16}" width="34" height="16" fill="#fff" opacity="${r1(R.range(.03, .08))}"/>`;
      return [`${lit}<path d="${d}" stroke="#000" stroke-width="1.4" opacity=".32"/>`, dots(26, R, 160, 200, 1.4, '#ffe08a')];
    }
    case 'steel': {
      let d = '', rv = '';
      for (let x = X0 + 45; x < X1; x += 60) { d += `M${x},${Y0}V${Y1}`; for (let y = Y0 + 8; y < Y1; y += 14) rv += `M${x - 5},${y}h.1M${x + 5},${y}h.1`; }
      for (let y = Y0 + 50; y < Y1; y += 50) d += `M${X0},${y}H${X1}`;
      return [`<path d="${d}" stroke="#000" stroke-width="2" opacity=".35"/><path d="${rv}" stroke="#c9d0da" stroke-width="2.6" stroke-linecap="round" opacity=".45"/>`,
        `<path d="M110,${Y1} L190,${Y1} L250,150 L50,150 Z" fill="${c.hi}" opacity=".12"/>`];
    }
    case 'sea': {
      const mx = R.pick([60, 240]);
      return [`${dots(30, R, Y0, 120, 1.1)}<circle cx="${mx}" cy="86" r="14" fill="#fff6d0" opacity=".9"/><circle cx="${mx + 5}" cy="82" r="13" fill="${c.sky0}" opacity=".25"/>
<path d="M${mx - 50},140 q20,-22 40,-8 q14,-14 34,8 Z" fill="${mid}" opacity=".8"/><rect x="${X0}" y="140" width="${W}" height="66" fill="${shade(c.sky1, 0, 0, -12)}"/>
<path d="M${mx - 3},142 h6 l2,40 h-10 Z" fill="#fff6d0" opacity=".25"/>
${[150, 164, 178].map((y, i) => `<path d="M${X0},${y} q15,-6 30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 V${Y1} H${X0} Z" fill="${shade(c.sky1, 0, 0, -16 - i * 7)}"/>`).join('')}`,
        `<path d="M${X0},${Y1} V176 q14,-14 30,-6 q12,-8 22,6 L74,${Y1} Z M${X1},${Y1} V172 q-16,-12 -34,-2 q-14,-6 -22,10 L226,${Y1} Z" fill="${dk}"/><path d="M60,${Y1} q80,-22 180,0 Z" fill="#c9a26a" opacity=".55"/>`];
    }
    case 'embers': {
      let h = '';
      for (let i = 0; i < 4; i++) h += `<path d="M${r1(R.range(20, 200))},${r1(R.range(80, 150))} q20,-10 40,0 t40,0" fill="none" stroke="${c.hi}" stroke-width="1.2" opacity=".14"/>`;
      return [`<ellipse cx="150" cy="210" rx="170" ry="60" fill="#ffb238" opacity=".32"/>${h}`, dots(22, R, Y0 + 10, 200, 1.8, '#ffcf3a') + `<path d="M${X0},${Y1} V186 q40,-10 80,4 q60,-12 120,0 q40,-8 72,-6 V${Y1} Z" fill="${dk}"/>`];
    }
    case 'stage':
      return [`<path d="${Array.from({ length: 14 }, (_, i) => `M${X0 + i * 20 + 10},${Y0}V160`).join('')}" stroke="#000" stroke-width="5" opacity=".18"/>
<ellipse cx="150" cy="178" rx="128" ry="18" fill="${shade(c.sky1, 0, 0, 6)}" opacity=".55"/><path d="M120,${Y0} L180,${Y0} L240,178 L60,178 Z" fill="#fff" opacity=".08"/>`,
        `<rect x="${X0}" y="190" width="${W}" height="16" fill="${dk}"/><rect x="${X0}" y="190" width="${W}" height="1.5" fill="${c.hi}" opacity=".5"/>`];
    case 'glowfield': {
      let r = '';
      for (let i = 1; i < 7; i++) r += `<circle cx="150" cy="124" r="${i * 26}" fill="none" stroke="${c.hi}" stroke-width="${7 - i}" opacity=".07"/>`;
      return [r, confetti(14, R, [c.hi, '#5ff0ff', '#ffffff', '#1AB8A0'])];
    }
    case 'cave': {
      let g = '', st = '';
      for (let i = 0; i < 8; i++) { const x = R.range(X0, X1), h = R.range(30, 80); g += `M${r1(x - 8)},${Y1} L${r1(x + R.range(-6, 6))},${r1(Y1 - h)} L${r1(x + 9)},${Y1} Z`; }
      for (let x = X0; x < X1; x += R.int(18, 30)) st += `M${x},${Y0} l${R.int(6, 12)},${R.int(10, 26)} l${R.int(6, 12)},-${R.int(10, 26)}Z`;
      return [`<path d="${g}" fill="${c.hi}" opacity=".16"/><path d="${st}" fill="${dk}" opacity=".8"/><path d="M${X0},120 q30,-8 60,0 t60,0 t60,0 t60,0 t60,0" fill="none" stroke="${c.hi}" stroke-width="1" opacity=".18"/>`,
        `<path d="M${X0},${Y1} L${X0},150 L30,170 L38,140 L52,${Y1} Z M${X1},${Y1} L${X1},160 L270,140 L262,176 L246,${Y1} Z" fill="${dk}"/><path d="M30,170 L38,140 L36,172 Z M270,140 L262,176 L266,160Z" fill="${c.hi}" opacity=".35"/>`];
    }
    case 'storm': {
      const dark = cost >= 30 ? .55 : cost >= 20 ? .4 : cost >= 10 ? .25 : .12;
      let cl = '', rain = '';
      for (let row = 0; row < 3; row++) for (let x = X0 - 20; x < X1 + 20; x += R.int(40, 60)) cl += `<ellipse cx="${x}" cy="${Y0 + 6 + row * 12}" rx="${R.int(30, 46)}" ry="${R.int(12, 18)}" fill="${shade(c.sky0, 0, -10, 6 + row * 6)}"/>`;
      for (let i = 0; i < 40; i++) { const x = r1(R.range(X0, X1)), y = r1(R.range(Y0 + 30, Y1)); rain += `M${x},${y}l-3,9`; }
      return [`${cl}<rect x="${X0}" y="${Y0}" width="${W}" height="${Y1 - Y0}" fill="#000" opacity="${dark}"/><path d="M${R.int(40, 250)},${Y0 + 30} l-8,22 l7,0 l-10,26" fill="none" stroke="#fff" stroke-width="1" opacity=".35"/>`,
        `<path d="${rain}" stroke="#cfe0ff" stroke-width=".8" opacity=".35"/><path d="${ridge(192, 4, 30, R, false)}" fill="${dk}"/>`];
    }
    case 'hills': {
      const arc = ['#ff5a5a', '#ffa64d', '#ffe14d', '#6ee07a', '#5ab4ff', '#9a7aff'].map((col, i) => `<path d="M${40 + i * 6},170 A${110 - i * 6},${96 - i * 6} 0 0 1 ${260 - i * 6},170" fill="none" stroke="${col}" stroke-width="6.5"/>`).join('');
      let g = '';
      for (let x = X0; x < X1; x += 4) g += `M${x},${Y1} l${R.int(-2, 3)},-${R.int(6, 16)}`;
      const sx = R.pick([64, 236]);
      const sky = c.n % 2 === 0 ?   // rainbow on even game numbers, sunny sky on odd ones
        `<g opacity=".5">${arc}</g><ellipse cx="${300 - sx}" cy="76" rx="26" ry="8" fill="#fff" opacity=".5"/>`
        : `<circle cx="${sx}" cy="84" r="34" fill="${c.hi}" opacity=".18"/><circle cx="${sx}" cy="84" r="16" fill="#fff6d0" opacity=".85"/><ellipse cx="${300 - sx}" cy="80" rx="30" ry="8" fill="#fff" opacity=".45"/><ellipse cx="${300 - sx + 18}" cy="74" rx="16" ry="7" fill="#fff" opacity=".45"/>`;
      return [`${sky}
<path d="${ridge(150, 10, 60, R, false)}" fill="${shade(c.sky1, 0, -10, -6)}" opacity=".8"/><path d="${ridge(172, 8, 50, R, false)}" fill="${shade(c.sky1, 0, 0, -16)}"/>`,
        `<path d="${g}" stroke="${toL(c.sky0, 8)}" stroke-width="2.4" stroke-linecap="round"/>`];
    }
    case 'curtain': {
      const drape = shade(c.sky1, 0, 10, -14), fold = (x, dir) => `M${x},${Y0 + 20} C${x + dir * 10},100 ${x + dir * 4},150 ${x + dir * 12},${Y1}`;
      return [`<path d="M150,${Y0} L80,${Y1} L220,${Y1} Z" fill="#fff" opacity=".1"/><ellipse cx="150" cy="190" rx="90" ry="12" fill="#fff" opacity=".14"/>
<path d="M${X0},${Y0} L${X0},${Y1} C40,160 50,100 74,${Y0} Z M${X1},${Y0} L${X1},${Y1} C260,160 250,100 226,${Y0} Z" fill="${drape}"/>
<path d="${fold(30, 1)}${fold(48, 1)}${fold(270, -1)}${fold(252, -1)}" fill="none" stroke="#000" stroke-width="2" opacity=".25"/>
<path d="M${X0},${Y0} H${X1} V${Y0 + 16} C230,${Y0 + 30} 70,${Y0 + 30} ${X0},${Y0 + 16} Z" fill="${shade(drape, 0, 0, -6)}"/><path d="M${X0},${Y0 + 16} C70,${Y0 + 30} 230,${Y0 + 30} ${X1},${Y0 + 16}" fill="none" stroke="url(#mt)" stroke-width="2.5"/>`,
        dots(8, R, 186, 200, 2.4, c.hi)];
    }
    case 'arena': {
      let crowd = '';
      for (let x = X0; x < X1; x += 6) crowd += `M${x + R.int(0, 2)},${160 - R.int(0, 6)}h.1`;
      return [`<path d="M${X0},${Y0} L60,${Y0} L190,178 L130,178 Z M${X1},${Y0} L240,${Y0} L110,178 L170,178 Z" fill="#fff" opacity=".07"/>
<path d="${crowd}" stroke="${mid}" stroke-width="7" stroke-linecap="round" opacity=".6"/><rect x="${X0}" y="164" width="${W}" height="42" fill="${dk2}"/><ellipse cx="150" cy="182" rx="70" ry="10" fill="${c.hi}" opacity=".18"/>
<rect x="118" y="168" width="64" height="20" rx="2" fill="${shade(c.sky1, 0, -20, -6)}"/><rect x="112" y="186" width="76" height="8" rx="2" fill="${shade(c.sky1, 0, -20, -12)}"/><rect x="118" y="168" width="64" height="2" fill="${c.hi}" opacity=".5"/>`,
        confetti(12, R, [c.hi, '#1AB8A0', '#5ff0ff', '#ffffff'], Y0, 170)];
    }
    case 'ceiling':
    case 'comet': {
      let g = '';
      const cell = 'M0,-3.6L.9,-.9L3.6,0L.9,.9L0,3.6L-.9,.9L-3.6,0L-.9,-.9Z';
      if (kind === 'ceiling') g = `<pattern id="tc" width="22" height="44" patternUnits="userSpaceOnUse" x="${X0 - 1}" y="${Y0 + 12}"><path d="${cell}" transform="translate(11 0)"/><path d="${cell}" transform="translate(0 22)"/><path d="${cell}" transform="translate(22 22)"/><path d="${cell}" transform="translate(11 44)"/></pattern>`;
      const ring = `<ellipse cx="150" cy="124" rx="112" ry="26" fill="none" stroke="${c.hi}" stroke-width="1" opacity=".35" transform="rotate(-12 150 124)"/>`;
      return kind === 'ceiling'
        ? [`${g}<rect x="${X0}" y="${Y0}" width="${W}" height="${Y1 - Y0}" fill="url(#tc)" opacity=".42"/>${ring}`, dots(18, R, 150, 200, .9, '#ffe08a')]
        : [`${dots(60, R, Y0, Y1, 1.1)}<ellipse cx="${R.int(80, 220)}" cy="100" rx="120" ry="34" fill="#7a8aff" opacity=".1" transform="rotate(-18 150 100)"/>`, `<path d="${ridge(186, 6, 34, R, false)}" fill="${dk}"/>`];
    }
    case 'fireworks': {
      let fw = '';
      for (let i = 0; i < 3; i++) {
        const x = 50 + i * 100 + R.range(-20, 20), y = R.range(76, 110), r = R.range(18, 30), col = R.pick([c.hi, '#1AB8A0', '#ffe14d', '#8affc1']);
        let d = '';
        for (let a = 0; a < 360; a += 24) { const [dx, dy] = polar(r, a), [ex, ey] = polar(r * .45, a); d += `M${r1(x + ex)},${r1(y + ey)}L${r1(x + dx)},${r1(y + dy)}`; }
        fw += `<path d="${d}" stroke="${col}" stroke-width="1.4" stroke-linecap="round" opacity=".75"/>`;
      }
      let sky = '';
      for (let x = X0; x < X1; x += R.int(14, 24)) { const h = R.int(12, 40); sky += `M${x},${Y1}V${Y1 - h}h${R.int(12, 22)}V${Y1}Z`; }
      return [`${dots(24, R, Y0, 130, 1)}${fw}<path d="${sky}" fill="${dk2}"/>`, confetti(14, R, [c.hi, '#1AB8A0', '#ffe14d', '#ffffff'])];
    }
    case 'paper': {
      const L = 'ABCDEFGHIJKLMNOPRSTUVWY'.split('');
      let t = '';
      for (let i = 0; i < 7; i++) {
        const x = r1(R() < .5 ? R.range(24, 80) : R.range(220, 274)), y = r1(R.range(66, 186)), a = R.int(-25, 25);
        t += `<g transform="translate(${x} ${y}) rotate(${a})" opacity=".55"><rect x="-8" y="-8" width="16" height="16" rx="2" fill="#f3ecd6"/><text y="5" text-anchor="middle" class="g" font-weight="700" font-size="12" fill="${VOID}">${R.pick(L)}</text></g>`;
      }
      return [`<pattern id="gp" width="16" height="16" patternUnits="userSpaceOnUse" x="${X0 + 8}" y="${Y0 + 8}"><path d="M0,0V16M0,0H16" stroke="${c.hi}" stroke-width=".6" opacity=".14"/></pattern><rect x="${X0}" y="${Y0}" width="${W}" height="${Y1 - Y0}" fill="url(#gp)"/>${t}`, ''];
    }
    case 'fiesta': {
      let b = '';
      for (const y of [Y0 + 14, Y0 + 30]) {
        b += `<path d="M${X0},${y} Q150,${y + 52} ${X1},${y}" fill="none" stroke="#000" stroke-width="1" opacity=".4"/>`;
        for (let i = 1; i < 12; i++) { const t = i / 12, x = X0 + W * t, yy = y + 52 * t * (1 - t); b += `<circle cx="${r1(x)}" cy="${r1(yy + 3)}" r="2.6" fill="${R.pick([c.hi, '#ffffff', '#1AB8A0', '#8affc1'])}" opacity=".9"/>`; }
      }
      const glow = [40, 110, 190, 260].map(x => `<circle cx="${x + R.int(-10, 10)}" cy="${R.int(120, 150)}" r="${R.int(8, 14)}" fill="${c.hi}" opacity=".14"/>`).join('');
      return [`${b}${glow}<path d="M${X0},178 Q150,166 ${X1},178 V${Y1} H${X0}Z" fill="${toL(c.sky0, 7)}"/><path d="M${X0},178 Q150,166 ${X1},178" fill="none" stroke="url(#mt)" stroke-width="1.5" opacity=".7"/>`, confetti(10, R, [c.hi, '#ffffff', '#8affc1'])];
    }
    case 'felt': {
      let ch = '';
      for (const [x, n, col] of [[R.pick([40, 50]), R.int(3, 6), '#c8242c'], [R.pick([250, 260]), R.int(2, 5), '#1a4ab0']]) for (let i = 0; i < n; i++) ch += `<ellipse cx="${x}" cy="${170 - i * 4}" rx="13" ry="5" fill="${col}" stroke="#fff" stroke-width="1.2" stroke-dasharray="3 3"/>`;
      return [`<ellipse cx="150" cy="120" rx="150" ry="80" fill="#fff" opacity=".07"/><path d="M${X0},${Y0 + 14} C80,${Y0 + 40} 220,${Y0 + 40} ${X1},${Y0 + 14}" fill="none" stroke="#3a2410" stroke-width="10"/><path d="M${X0},${Y0 + 20} C80,${Y0 + 46} 220,${Y0 + 46} ${X1},${Y0 + 20}" fill="none" stroke="url(#mt)" stroke-width="2"/>${ch}`,
        `<g transform="translate(${R.pick([34, 266])} 204)"><ellipse rx="22" ry="9" fill="#e8e0c8" stroke="${VOID}" stroke-width="1"/><ellipse rx="15" ry="6" fill="none" stroke="#c8242c" stroke-width="2.4" stroke-dasharray="4 3"/></g>`];
    }
    case 'lab': {
      let b = '';
      for (const y of [92, 140]) {
        b += `<rect x="${X0}" y="${y}" width="${W}" height="3" fill="${dk}"/>`;
        for (let x = X0 + 6; x < X1 - 10; x += R.int(16, 26)) { const h = R.int(10, 22), w = R.int(7, 12); b += `<path d="M${x},${y} v-${h} h${w} v${h} Z M${r1(x + w / 2 - 1.5)},${y - h} v-5 h3 v5Z" fill="${dk2}" opacity=".85"/>`; }
      }
      return [`<ellipse cx="150" cy="150" rx="110" ry="60" fill="${c.hi}" opacity=".12"/>${b}`, `<g opacity=".7">${dots(14, R, 150, 200, 3, c.hi)}</g>`];
    }
    case 'rose': {
      let p = '';
      for (let i = 0; i < 12; i++) { const x = r1(R.range(X0, X1)), y = r1(R.range(Y0, Y1)); p += `<ellipse cx="${x}" cy="${y}" rx="4" ry="2.4" fill="${c.hi}" opacity="${r1(R.range(.3, .7))}" transform="rotate(${R.int(0, 180)} ${x} ${y})"/>`; }
      return [`<ellipse cx="150" cy="124" rx="140" ry="80" fill="#fff" opacity=".08"/>`, p];
    }
    case 'crate': {
      let s = '';
      for (let y = Y0; y < Y1; y += 18) s += `<rect x="${X0}" y="${y}" width="${W}" height="16" fill="${shade(c.sky1, 0, -10, R.range(-10, 2))}"/>`;
      return [s, `<rect x="${X0}" y="182" width="${W}" height="24" fill="${dk2}"/><path d="M${X0},182H${X1}M40,182v24M150,182v24M260,182v24" stroke="#000" stroke-width="1.5" opacity=".5"/>`];
    }
    case 'snownight':
      return [`${dots(20, R, Y0, 120, .9)}<path d="${trees(160, 9, 24, 44, R)}" fill="${mid}" opacity=".8"/><path d="${ridge(168, 6, 40, R, false)}" fill="#dfeaf6" opacity=".9"/>`,
        `${flakes(30, R, Y0, Y1)}<path d="M${X0},${Y1} V184 q50,-14 100,-2 q70,-12 172,4 V${Y1} Z" fill="#f4f8ff"/>`];
    case 'ice': {
      let ic = '';
      for (let x = X0 + 4; x < X1; x += R.int(10, 18)) ic += `M${x},${Y0} l3,${R.int(8, 22)} l3,-${R.int(8, 22)}Z`;
      return [`<path d="${ic}" fill="#fff" opacity=".55"/><path d="${ridge(160, 10, 60, R, false)}" fill="#d6e8fb" opacity=".7"/>`, `${flakes(26, R, Y0, Y1, .9)}<path d="M${X0},${Y1} V180 q60,-16 120,0 q80,-14 152,2 V${Y1} Z" fill="#eef6ff"/>`];
    }
    case 'dusk2': {
      const leaf = (x, s) => Array.from({ length: 6 }, (_, i) => `<ellipse cx="${x + s * i * 3}" cy="${186 - i * 14}" rx="9" ry="3.6" fill="${GOLD}" opacity=".5" transform="rotate(${s * (-40 + i * 4)} ${x + s * i * 3} ${186 - i * 14})"/>`).join('');
      return [`<ellipse cx="150" cy="200" rx="180" ry="40" fill="${c.hi}" opacity=".18"/>${leaf(40, -1)}${leaf(260, 1)}`, ''];
    }
    case 'kemetic': {
      let d = '';
      for (let i = 1; i < 6; i++) { const w = i * 26, h = i * 15; d += `M${150 - w},${Y1}V${r1(Y1 - h * .33)}H${r1(150 - w * .66)}V${r1(Y1 - h * .66)}H${r1(150 - w * .33)}V${Y1 - h}H${r1(150 + w * .33)}V${r1(Y1 - h * .66)}H${r1(150 + w * .66)}V${r1(Y1 - h * .33)}H${150 + w}V${Y1}`; }
      return [`<path d="${d}" fill="none" stroke="${c.hi}" stroke-width="1" opacity=".22"/>${dots(16, R, Y0, 110, 1, '#ffe08a')}`, ''];
    }
    case 'campfire':
      return [`${dots(36, R, Y0, 120, 1)}<path d="${trees(170, 12, 40, 70, R)}" fill="${toL(c.sky1, 12)}"/><ellipse cx="150" cy="200" rx="130" ry="34" fill="${c.hi}" opacity=".28"/>`,
        `<path d="${trees(212, 2, 90, 110, R, X0 - 20, X0 + 30)}${trees(212, 2, 90, 110, R, X1 - 30, X1 + 20)}" fill="${VOID}"/>${dots(12, R, 120, 190, 1.4, '#ffcf3a')}`];
    case 'forest': {
      let fp = '';
      for (let i = 0; i < 5; i++) {
        const t = i / 4, x = r1(70 + t * 150 + (i % 2 ? 10 : -10)), y = r1(194 - t * 40), s = r1(1 - t * .55);
        fp += `<g transform="translate(${x} ${y}) scale(${s}) rotate(${-60 + (i % 2) * 8})" fill="${dk}" opacity=".55"><ellipse rx="11" ry="6"/><circle cx="13" cy="-4" r="2.4"/><circle cx="14" cy="1" r="2.2"/><circle cx="13" cy="5" r="2"/><circle cx="11" cy="8" r="1.7"/></g>`;
      }
      return [`<circle cx="${R.pick([70, 230])}" cy="86" r="16" fill="${c.hi}" opacity=".35"/><path d="${trees(128, 14, 24, 40, R)}" fill="${shade(c.sky1, 0, -20, 6)}" opacity=".6"/>
<path d="${trees(150, 10, 34, 56, R)}" fill="${shade(c.sky1, 0, -10, -10)}"/><rect x="${X0}" y="148" width="${W}" height="58" fill="${shade(c.sky1, 0, -10, -18)}"/><rect x="${X0}" y="140" width="${W}" height="14" fill="#fff" opacity=".08"/>${fp}`,
        `<path d="${trees(214, 1, 120, 130, R, X0 - 30, X0 + 20)}${trees(214, 1, 120, 130, R, X1 - 20, X1 + 30)}" fill="${VOID}" opacity=".9"/>`];
    }
    case 'dining':
      return [`<rect x="${X0}" y="136" width="${W}" height="2" fill="${c.hi}" opacity=".3"/><path d="${Array.from({ length: 9 }, (_, i) => `M${X0 + 15 + i * 30},138V170`).join('')}" stroke="#000" stroke-width="2" opacity=".2"/>
<ellipse cx="150" cy="124" rx="120" ry="60" fill="${c.hi}" opacity=".12"/>`,
        `<path d="M${X0},172 H${X1} V${Y1} H${X0} Z" fill="#efe6d2"/><path d="M${X0},172 H${X1}" stroke="${c.hi}" stroke-width="1.5"/><path d="${Array.from({ length: 10 }, (_, i) => `M${X0 + i * 30},172 l-8,34`).join('')}" stroke="#c8b898" stroke-width="1"/>`];
    case 'dunes':   // low sand dunes at dawn: no peak, no landmark
      return [`<circle cx="150" cy="150" r="64" fill="${c.hi}" opacity=".2"/><circle cx="150" cy="150" r="36" fill="#fff0c0" opacity=".45"/><path d="${ridge(166, 7, 80, R, false)}" fill="${shade(c.sky1, 0, -20, -16)}"/><path d="${ridge(182, 5, 60, R, false)}" fill="${toL(c.sky0, 12)}"/>`,
        `<path d="M${X0},${Y1} V190 q60,-14 120,-3 q70,-12 152,2 V${Y1} Z" fill="${toL(c.sky0, 8)}"/><path d="M${X0},190 q60,-14 120,-3 q70,-12 152,2" fill="none" stroke="${c.hi}" stroke-width="1" opacity=".45"/>`];
    case 'papel': {   // rows of cut-paper flags, each with a four-point star cut out
      let f = '';
      const cols = [c.hi, '#fff6d0', TEAL, shade(c.sky1, 0, 0, 22)];
      [[Y0 + 1, 9], [Y0 + 22, 8]].forEach(([y, n], row) => {
        const w = W / n - 4;
        f += `<path d="M${X0},${y} H${X1}" stroke="#000" stroke-width="1" opacity=".35"/>`;
        for (let i = 0; i < n; i++) f += `<g transform="translate(${r1(X0 + i * (w + 4) + 2 + row * 6)} ${y})"><path d="M0,0 H${r1(w)} V16 L${r1(w * .75)},13 L${r1(w / 2)},16 L${r1(w * .25)},13 L0,16Z" fill="${cols[(i + row) % 4]}" opacity=".5"/><path d="${star4(w / 2, 7, 3.6)}" fill="${c.sky0}" opacity=".7"/></g>`;
      });
      return [`${f}<ellipse cx="150" cy="150" rx="130" ry="50" fill="${c.hi}" opacity=".1"/>`, `<path d="M${X0},182 Q150,172 ${X1},182 V${Y1} H${X0}Z" fill="${toL(c.sky0, 7)}"/><path d="M${X0},182 Q150,172 ${X1},182" fill="none" stroke="url(#mt)" stroke-width="1.5" opacity=".7"/>`];
    }
    case 'pixels': {
      let d = '';
      for (let i = 0; i < 44; i++) d += `M${X0 + R.int(0, 33) * 8},${Y0 + R.int(0, 18) * 8}h6v6h-6z`;
      return [`<path d="${d}" fill="${c.hi}" opacity=".13"/>`, `<rect x="${X0}" y="190" width="${W}" height="16" fill="${toL(c.sky0, 6)}"/><rect x="${X0}" y="190" width="${W}" height="1.2" fill="${c.hi}" opacity=".4"/>`];
    }
    case 'temple': {
      let py = 'M60,176';
      for (let i = 0; i < 6; i++) py += `V${176 - (i + 1) * 12}H${60 + (i + 1) * 13}`;
      py += `H${240 - 6 * 13}`;
      for (let i = 5; i >= 0; i--) py += `V${176 - i * 12}H${240 - i * 13}`;
      return [`${dots(30, R, Y0, 110, 1, '#ffe08a')}<path d="${py}Z" fill="${shade(c.sky1, 0, -10, -10)}" opacity=".7"/><rect x="${X0}" y="176" width="${W}" height="30" fill="${dk}"/>`, ''];
    }
    default: return ['', ''];
  }
}

// ---------------------------------------------------------------- scratch panel
const DENOMS = [1, 2, 3, 4, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 250, 500, 1000, 2500, 5000];
function spotLabel(kind, x, y, s) {
  if (kind === 'star') return `<path d="${starPath(r1(x), r1(y), r1(s * .5), r1(s * .15), 4)}" fill="${GOLD}" stroke="${VOID}" stroke-width=".8"/>`;
  if (kind === 'diamond') return `<path d="M${r1(x)},${r1(y - s * .45)} L${r1(x + s * .34)},${r1(y)} L${r1(x)},${r1(y + s * .45)} L${r1(x - s * .34)},${r1(y)} Z" fill="#1a8a6e" stroke="${VOID}" stroke-width=".8"/><path d="M${r1(x - s * .34)},${r1(y)} H${r1(x + s * .34)}" stroke="#b8f0d8" stroke-width=".6"/>`;
  // a multiplier: the times sign drawn as two strokes, then the digit
  const k = s * .17;
  return `<path d="M${r1(x - s * .42 - k)},${r1(y - k)} l${r1(2 * k)},${r1(2 * k)} m0,-${r1(2 * k)} l-${r1(2 * k)},${r1(2 * k)}" stroke="${VOID}" stroke-width="${r1(s * .09)}" stroke-linecap="round"/><text x="${r1(x + s * .12)}" y="${r1(y + s * .26)}" font-size="${r1(s * .72)}">${kind.slice(1)}</text>`;
}
function capsule(cx, cy, L, T, ang, R) {
  const pts = [], a = ang * Math.PI / 180, hx = (L - T) / 2, r = T / 2;
  for (let side = 0; side < 2; side++) for (let j = 0; j <= 4; j++) {
    const t = -Math.PI / 2 + j * Math.PI / 4 + side * Math.PI, ox = side ? -hx : hx;
    const rr = r * R.range(.82, 1.12), px = ox + rr * Math.cos(t), py = rr * Math.sin(t);
    pts.push(`${r1(cx + px * Math.cos(a) - py * Math.sin(a))},${r1(cy + px * Math.sin(a) + py * Math.cos(a))}`);
  }
  return 'M' + pts.join('L') + 'Z';
}

// a short swipe with a torn, uneven edge (for the half-scratched spot)
function ragged(cx, cy, L, T, ang, R) {
  const pts = [], a = ang * Math.PI / 180, hx = (L - T) / 2, r = T / 2;
  for (let side = 0; side < 2; side++) for (let j = 0; j <= 8; j++) {
    const t = -Math.PI / 2 + j * Math.PI / 8 + side * Math.PI, ox = side ? -hx : hx;
    const rr = r * R.range(.7, 1.15), px = ox + rr * Math.cos(t) + R.range(-1.2, 1.2), py = rr * Math.sin(t);
    pts.push(`${r1(cx + px * Math.cos(a) - py * Math.sin(a))},${r1(cy + px * Math.sin(a) + py * Math.cos(a))}`);
  }
  return 'M' + pts.join('L') + 'Z';
}

function scratchPanel(R, cost, fin, topValue, words = true) {
  const x = 26, y = 278, w = 248, h = 76;
  const cols = cost >= 20 ? 5 : cost >= 5 ? 4 : 3, rows = cost >= 10 ? 3 : 2;
  const pad = 6, gx = 5, gy = 5;
  const sw = (w - 2 * pad - gx * (cols - 1)) / cols, sh = (h - 2 * pad - gy * (rows - 1)) / rows;
  const maxMult = cost >= 30 ? 100 : cost >= 10 ? 50 : cost >= 3 ? 30 : 20;
  let pool = DENOMS.filter(d => d >= cost && d <= cost * maxMult && (!topValue || d < topValue)).map(d => '$' + d.toLocaleString('en-US'));
  if (!pool.length) pool = ['$1', '$2', '$5'];
  const total = cols * rows, nScr = Math.min(total - 2, R.int(2, 3 + Math.ceil(fin.tier / 2)));
  const order = Array.from({ length: total }, (_, i) => [R(), i]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  const scratched = order.slice(0, nScr), half = order[nScr];
  const bag = [...pool].sort(() => 0).map(v => [R(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const labels = scratched.map((_, j) => bag[j % bag.length]);
  labels[R.int(0, labels.length - 1)] = R.pick(['x2', 'x5', 'star', 'diamond']);
  const es = r1(Math.min(sh, sw) * .2);
  let spots = '', defs = '', reveal = '', emb = '', edge = '', crumbA = '', crumbB = '', shav = '';
  const covered = [];   // centres of spots still under the coating
  for (let i = 0; i < total; i++) {
    const sx = x + pad + (i % cols) * (sw + gx), sy = y + pad + Math.floor(i / cols) * (sh + gy);
    const mx = sx + sw / 2, my = sy + sh / 2, si = Math.min(sh, sw);
    spots += `M${r1(sx)},${r1(sy)}h${r1(sw)}v${r1(sh)}h-${r1(sw)}z`;
    const k = scratched.indexOf(i);
    if (k < 0 && i !== half) {
      emb += `<use href="#es" x="${r1(mx / es)}" y="${r1(my / es)}"/>`;
      covered.push([sx, sy]);
      continue;
    }
    // A scratched spot: one swipe sized so the whole value sits inside it (never cut by its edge),
    // plus a thinner stroke or two for texture. The half-scratched spot (one per card) gets one
    // short ragged swipe, with flecks of coating left over the value.
    const isHalf = i === half;
    const label = isHalf ? R.pick(pool) : labels[k];
    const ang = isHalf ? R.range(-18, -12) : R.range(-8, -3), sa = Math.abs(Math.sin(ang * Math.PI / 180));
    const dollar = label.startsWith('$');
    const em = dollar ? [...label].reduce((n, ch) => n + (ch === ',' ? .35 : .68), 0) : 1.15;
    let fs = Math.min(sh * .6, sw * .72 / em), T = 0, L = 0;
    for (let tries = 0; tries < 8; tries++) {
      const wt = dollar ? fs * em : si * (label === 'star' || label === 'diamond' ? 1 : 1.15), ht = dollar ? fs * .78 : si * .95;
      T = (ht + wt * sa) / .74 + 2; L = wt + T * .95 + 3;
      if (T <= sh + 3 && L <= sw + 7) break;
      fs *= .9; if (!dollar) break;
    }
    T = Math.min(T, sh + 3); L = Math.min(L, sw + 7);
    let d = '', flecks = '';
    if (isHalf) {
      const cx = sx + sw * R.range(.3, .4), cy = sy + sh * R.range(.34, .44);
      d = ragged(cx, cy, sw * R.range(.5, .6), Math.max(7, sh * R.range(.46, .54)), ang, R);
      for (let f = 0; f < 4; f++) { const fx = r1(cx + R.range(-sw * .2, sw * .2)), fy = r1(cy + R.range(-sh * .2, sh * .2)); flecks += `M${fx},${fy}l${r1(R.range(1.5, 3.5))},${r1(R.range(-1, 1))}l${r1(R.range(-1, 1))},${r1(R.range(1.5, 3))}l-2,-.6Z`; }
    } else {
      d = capsule(mx, my, L, T, ang, R);
      for (let j = 0, n = 1; j < n; j++) d += capsule(mx + R.range(-sw * .06, sw * .06), my + (j ? 1 : -1) * T * R.range(.18, .28), L * R.range(.8, .95), T * R.range(.5, .62), ang + R.range(-3, 3), R);
    }
    const cx0 = mx, cy0 = my, ex = Math.cos(ang * Math.PI / 180) * L / 2, ey = Math.sin(ang * Math.PI / 180) * L / 2;
    for (let f = 0; f < 3; f++) {
      const s = R() < .5 ? 1 : -1, fx = r1(cx0 + s * ex * R.range(1.02, 1.2) + R.range(-2, 2)), fy = r1(cy0 + s * ey * R.range(1, 1.3) + R.range(-3, 3));
      const q = `M${fx},${fy}l${R.int(1, 3)},${R.int(-1, 1)}l${R.int(-1, 1)},${R.int(1, 2)}Z`;
      if (R() < .6) crumbA += q; else crumbB += q;
    }
    defs += `<path id="q${i}" d="${d}"/>${isHalf ? `<clipPath id="k${i}"><use href="#q${i}"/></clipPath>` : ''}<clipPath id="c${i}"><rect x="${r1(sx - 2.5)}" y="${r1(sy - 2.5)}" width="${r1(sw + 5)}" height="${r1(sh + 5)}"/></clipPath>`;
    edge += `<use href="#q${i}" clip-path="url(#c${i})"/>`;
    fs = r1(fs);
    const ink = dollar
      ? `<text x="${r1(mx)}" y="${r1(my + fs * .34)}" font-size="${fs}">${esc(label)}</text>`
      : spotLabel(label, mx, my, si);
    // a full spot's value sits wholly inside its swipe, so only the half spot needs clipping to it
    reveal += isHalf
      ? `<g clip-path="url(#c${i})"><g clip-path="url(#k${i})"><use href="#q${i}" fill="url(#dm)"/>${ink}<path d="${flecks}" fill="#b5bdc5" stroke="#7f8790" stroke-width=".3"/><use href="#q${i}" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="2" transform="translate(.6 .9)"/></g></g>`
      : `<g clip-path="url(#c${i})"><use href="#q${i}" fill="url(#dm)"/>${ink}</g>`;
  }
  // curled shavings resting on the coating, only on spots that are still covered
  for (let s = 0, n = Math.min(covered.length, R.int(1, 2)); s < n; s++) {
    const [cx, cy] = covered[R.int(0, covered.length - 1)];
    const sx = r1(cx + R.range(2, sw - 12)), sy = r1(cy + R.range(4, sh - 3)), a = R.int(-40, 40);
    const p = 'M0,0q5,-6 10,-1q-2,4 -4,2q-1,-3 -6,-1Z';
    shav += `<g transform="translate(${sx} ${sy}) rotate(${a})"><path d="${p}" fill="#000" opacity=".25" transform="translate(.8 1.2)"/><path d="${p}" fill="#e6eaee" stroke="#7f8790" stroke-width=".4"/></g>`;
  }
  // coin scuffs across the coating
  let scuff = '';
  for (let s = 0, n = R.int(2, 3); s < n; s++) { const ax = R.range(x + 10, x + w * .5), ay = R.range(y + 8, y + h - 8); scuff += `M${r1(ax)},${r1(ay)}q${r1(R.range(20, 40))},${r1(R.range(-8, 8))} ${r1(R.range(50, 90))},${r1(R.range(-14, 14))}`; }
  return `<defs>${defs}</defs>
<rect x="20" y="262" width="260" height="98" rx="8" fill="${VOID}" stroke="url(#fr)" stroke-width="2"/><rect x="22.5" y="264.5" width="255" height="93" rx="6" fill="none" stroke="${TEAL}" stroke-width="1" opacity=".6"/>
${words ? '<text x="151.2" y="273.4" text-anchor="middle" class="sb" font-size="7.5" letter-spacing="2.5" fill="#f2c14e">SCRATCH TO REVEAL</text>' : ''}
<path d="${star4(78, 270.6, 3.4)}${star4(222, 270.6, 3.4)}" fill="#f2c14e"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="url(#sv)" filter="url(#grain)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="url(#cp)"/>
<path d="${spots}" fill="none" stroke="#6f7782" stroke-width=".6" stroke-dasharray="2 1.5"/>
<path id="es" d="M0,-1L.3,-.3L1,0L.3,.3L0,1L-.3,.3L-1,0L-.3,-.3Z"/>
<g fill="#000" opacity=".18" transform="translate(.5 .6) scale(${es})"><g id="eg">${emb}</g></g><use href="#eg" fill="#fff" opacity=".6" transform="scale(${es})"/>
<path d="${scuff}" fill="none" stroke="#fff" stroke-width=".7" opacity=".35"/>
<g fill="none" stroke="#9aa2ad" stroke-width="1.6">${edge}</g>
<g text-anchor="middle" class="n" fill="${VOID}">${reveal}</g>
<path d="${crumbA}" fill="#c9cfd6"/><path d="${crumbB}" fill="#7f8790"/>${shav}
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1"/>`;
}

// ---------------------------------------------------------------- card edge
// The card: rounded corners and a notch either side at the tear line.
// Perforated top and bottom edges: a small round bite every 8px, cut into the outline itself.
function outlinePath() {
  let d = 'M18,6H20.2q1.8,3.6 3.6,0';
  for (let x = 30; x <= 278; x += 8) d += 'h4.4q1.8,3.6 3.6,0';
  d += 'H282Q294,6 294,18V249A7,7 0 0 0 294,263V382Q294,394 282,394H279.8q-1.8,-3.6 -3.6,0';
  for (let x = 270; x >= 22; x -= 8) d += 'h-4.4q-1.8,-3.6 -3.6,0';
  return d + 'H18Q6,394 6,382V263A7,7 0 0 0 6,249V18Q6,6 18,6Z';
}
const OUTLINE = outlinePath();
// The inside of the frame: the card inset by the frame width, notches included.
function innerPath(k) {
  const r = Math.max(4, 12 - k), dy = r1(Math.sqrt((7 + k) ** 2 - k * k)), a = 6 + k, b = 294 - k, t = 6 + k, u = 394 - k, n = 7 + k;
  return `M${a + r},${t}H${b - r}Q${b},${t} ${b},${t + r}V${256 - dy}A${n},${n} 0 0 0 ${b},${r1(256 + dy)}V${u - r}Q${b},${u} ${b - r},${u}H${a + r}Q${a},${u} ${a},${u - r}V${r1(256 + dy)}A${n},${n} 0 0 0 ${a},${r1(256 - dy)}V${t + r}Q${a},${t} ${a + r},${t}Z`;
}

// Stepped "pyramid" frieze: a row of three-step blocks.
function steps(x0, x1, yb, h = 2) {
  let d = `M${x0},${yb}`;
  for (let x = x0; x + 12 <= x1; x += 12) d += `v-${h}h2v-${h}h2v-${h}h4v${h}h2v${h}h2v${h}`;
  return d + 'Z';
}
// Crest for the $50 finish: the Harpstar four-point star with stepped, geometric wings.
function crest() {
  let w = '';
  for (let i = 0; i < 4; i++) {
    const y = r1(1.5 + i * 3.2), len = 30 - i * 5;
    w += `M141,${y}L${141 - len},${r1(y + 1)}L${144 - len},${r1(y + 3)}L141,${r1(y + 3)}Z`;
    w += `M159,${y}L${159 + len},${r1(y + 1)}L${156 + len},${r1(y + 3)}L159,${r1(y + 3)}Z`;
  }
  return `<path d="${w}" fill="url(#fr)" stroke="${VOID}" stroke-width=".6"/><path d="${star4(150, 7.5, 11.5, .26)}" fill="url(#pz)" stroke="${VOID}" stroke-width="1" stroke-linejoin="round"/><path d="${star4(150, 7.5, 4, .3)}" fill="#fff6d0"/>`;
}
const lotus = (x, y) => `<path transform="translate(${x} ${y})" d="M0,-5C2,-2 2,1 0,3C-2,1 -2,-2 0,-5ZM0,3C-3,1 -5,-1 -5,-3C-3,-2 -1,0 0,3ZM0,3C3,1 5,-1 5,-3C3,-2 1,0 0,3Z" fill="${GOLD}" opacity=".8"/>`;

// ---------------------------------------------------------------- the words
// What the card says, for a page that lays the words over the art as live text (so Chromo Shift can
// recolour them). Same rules as the drawn card: docs/tiles/card.js must agree with this.
export function cardWords(game) {
  const id = String(game.id).replace(/[^0-9A-Za-z-]/g, '');
  const price = money(Number(game.cost) || 0), prize = prizeText(game);
  const digits = /^\$[\d,]+$/.test(prize);
  const em = digits ? [...prize].reduce((n, ch) => n + (ch === ',' ? .35 : .7), 0) : prize.length * .74;
  return { id, price, priceSize: price.length > 2 ? 14.5 : 19, prize, prizeSize: Math.min(44, Math.floor(242 / em)) };
}

// ---------------------------------------------------------------- the ticket
function prizeText(game) {
  const label = String(game.topLabel || '').trim();
  if (/^\$[\d,]+$/.test(label)) return label;
  if (!label && Number(game.top) > 0) return money(game.top);
  return 'BIG PRIZE';   // any other label (a yearly prize, a vehicle brand) is never printed
}

export function ticketSVG(game, { words = true } = {}) {
  const W = t => (words ? t : '');   // the words, left out when the page lays them over the art as live text
  const id = String(game.id).replace(/[^0-9A-Za-z-]/g, '');
  const cost = Number(game.cost) || 0;
  const R = rng(hash(`ticket:wa:${id}:v${TICKET_VERSION}`));
  const theme = game.theme || themeFor({ state: 'wa', name: game.name, cost, top: Number(game.top) || 0 }, R);
  const name = String(game.name || '').toLowerCase();
  const sc = { ...(SCENES[theme] || SCENES.coins) };
  if (theme === 'bingo') { const look = bingoLook({ name: game.name, id }); Object.assign(sc, { sky0: look.sky[0], sky1: look.sky[1], hi: look.hi, kind: look.back }); }
  if (ALT_SCENES[theme]) Object.assign(sc, ALT_SCENES[theme](variantOf(theme, id), name));
  let dh = R.range(-8, 8), dl = 0;
  if (theme === 'bolt') { dh = { 5: -26, 10: 0, 20: 28, 30: 52 }[cost] ?? dh; dl = cost >= 30 ? -3 : cost <= 5 ? 4 : 0; }
  const c = { sky0: shade(sc.sky0, dh, 0, dl), sky1: shade(sc.sky1, dh, 0, dl), hi: sc.hi, n: parseInt(id, 10) || 0 };
  Object.assign(c, { accent: shade(c.sky1, 0, 10, 6), accent2: c.hi, glow: c.hi, light: shade(c.sky1, 0, 0, 30), dark: toL(c.sky0, 8), ink: VOID });
  const fin = finishFor(cost, { accent: '#4fbf98', accent2: '#b8f0d8' });
  const tier = fin.tier;
  // $30 platinum is cool and teal-veined so it never reads as a second $10 silver
  const stops = fin.key === 'satin' ? ['#2f8f70', '#b8f0d8', '#4fbf98', '#b8f0d8', '#2f8f70']
    : fin.key === 'platinum' ? ['#3f7f82', '#eafcff', '#7fd0c4', '#ffffff', '#2f7a78'] : fin.stops;
  const frameStops = stops.map((col, i) => `<stop offset="${r1(i / (stops.length - 1))}" stop-color="${col}"/>`).join('');
  const frameW = [4, 4.5, 5, 6, 6, 7][tier], inner = innerPath(frameW), tx = r1(7 + frameW);
  const gameArgs = { ...game, id, state: 'wa' };
  const emblem = key => (EMBLEMS[key] || EMBLEMS.rosette)(c, R, gameArgs);

  // ---- scene planes: background, rays, midground props, haze, bloom, hero, foreground, glints
  const [bg, fg] = backdrop(sc.kind, c, R, cost);
  let rays = '';
  if (sc.rays) {
    const n = R.int(14, 22), t = R.range(0, 360 / n);
    let d = '';
    for (let i = 0; i < n; i++) { const a = t + i * 360 / n, w = 180 / n * .5, [x1, y1] = polar(260, a - w), [x2, y2] = polar(260, a + w); d += `M150,124L${r1(150 + x1)},${r1(124 + y1)}L${r1(150 + x2)},${r1(124 + y2)}Z`; }
    rays = `<path d="${d}" fill="${c.hi}" opacity=".1"/>`;
  }
  // neutral ids, so no theme word (which can echo a game name) sits in the file
  const eidMap = new Map(), eid = k => (eidMap.has(k) || eidMap.set(k, 'e' + eidMap.size), eidMap.get(k));
  let props = COMPANIONS[theme] || [];
  for (const [re, list] of NAME_PROPS) if (re.test(name)) { props = list; break; }
  props = props.filter(k => EMBLEMS[k]).slice(0, 2);
  const lay = props.length > 1
    ? R.pick([[[60, 150, .5], [244, 104, .4]], [[58, 104, .4], [242, 150, .52]], [[62, 146, .46], [236, 152, .56]]])
    : [[R.pick([60, 240]), 150, .52]];
  const mid = props.map((k, i) => {
    const [px, py, s] = lay[i];   // never mirrored: props can carry numerals and letters
    return `<use href="#${eid(k)}" transform="translate(${px} ${py}) scale(${s}) rotate(${R.int(-14, 14)})"/>`;
  }).join('');
  const heroX = 150 + (props.length === 1 ? (lay[0][0] < 150 ? 8 : -8) : 0);
  const hero = `<use href="#${eid(theme)}" transform="translate(${heroX} 124) rotate(${r1(R.range(-4, 4))}) scale(.64)"/>`;
  // each picture is drawn once and reused, so a prop that matches the hero costs nothing extra
  const art = [...new Set([theme, ...props])].map(k => `<g id="${eid(k)}">${emblem(k)}</g>`).join('\n');
  let glints = '';
  for (let i = 0, n = R.int(3, 6); i < n; i++) glints += `<use href="#es" transform="translate(${rd(R.range(26, 274))} ${rd(R.range(62, 186))}) scale(${r1(R.range(3, 7))})"/>`;
  const pile = sc.pile ? coinPile(R, theme === 'treasury' ? 7 : 9) : '';

  // ---- top prize
  const big = prizeText(game);
  const digits = /^\$[\d,]+$/.test(big);
  // sized for the widest common serif figures, so it stays inside the ribbon whatever font draws it
  const em = digits ? [...big].reduce((n, ch) => n + (ch === ',' ? .35 : .7), 0) : big.length * .74;
  const bigSize = Math.min(44, Math.floor(242 / em));
  const ribbonDark = toL(c.sky0, Math.min(lightness(c.sky0), 14), -10);
  const pt = `class="n" font-size="${bigSize}"${digits ? '' : ' letter-spacing="1"'}`;

  const priceText = money(cost);
  const pSize = priceText.length > 2 ? 14.5 : 19;
  const label = `Scratchtastic art for game #${esc(id)}, ${esc(priceText)}`;

  // ---- price-tier finishes
  let under = '', over = '';
  if (tier === 1) { // bronze: L-brackets framing the scratch panel's corners
    const b = (x, y, sx, sy) => `M${x + sx * 10},${y}H${x}V${y + sy * 10}`;
    over += `<path d="${b(16, 258, 1, 1)}${b(284, 258, -1, 1)}${b(16, 364, 1, -1)}${b(284, 364, -1, -1)}" fill="none" stroke="url(#fr)" stroke-width="1.5"/>`;
  }
  // inner hairlines stop above the footer, so nothing runs through the disclaimer
  const hair = (k, r) => `M${k},368V${k + r}Q${k},${k} ${k + r},${k}H${300 - k - r}Q${300 - k},${k} ${300 - k},${k + r}V368`;
  if (tier >= 2) under += `<path d="${hair(16, 6)}" fill="none" stroke="#f2f5f9" stroke-width="1" opacity="${tier >= 3 ? .35 : .6}"/>`;
  if (tier >= 4) under += `<path d="${hair(15, 7)}${hair(18, 5)}" fill="none" stroke="url(#fr)" stroke-width=".8"/>`;
  if (fin.key === 'platinum') under += `<path d="${hair(20, 4)}" fill="none" stroke="${TEAL}" stroke-width="1.2" opacity=".85"/>`;
  if (tier >= 2) { const r = tier >= 3 ? 8 : 6; over += `<path d="${star4(20, 262, r, .26)}${star4(280, 262, r, .26)}${star4(20, 360, r, .26)}${star4(280, 360, r, .26)}" fill="url(#fr)" stroke="${VOID}" stroke-width=".6"/>`; }
  const frieze = tier >= 3 ? `<path d="${steps(22, 278, 60)}" fill="url(#pz)" opacity=".55"/>` : '';
  const footFrieze = tier >= 3 ? `<path d="${steps(60, 240, 367, 1.4)}" fill="${GOLD}" opacity=".5"/>` : '';
  const sweep = tier === 4 ? `<path d="M${R.int(110, 190)},54h40l-90,152h-40Z" fill="#fff" opacity=".3"/>` : '';
  const holo = tier === 5 ? `<g clip-path="url(#cd)"><rect width="300" height="400" fill="url(#hs)" opacity=".08"/></g>` : '';
  const tails = tier >= 4 ? lotus(19, 226) + lotus(281, 226) : '';
  const ribbonEdge = tier === 5 ? 'url(#fr)' : 'url(#mt)';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400" role="img" aria-label="${label}">
<title>${label}</title>
<defs>
<style>.n{font-family:${NUM};font-weight:900}.s,.sb{font-family:${SANS}}.sb,.v{font-weight:700}.g{font-family:${SERIF}}.v{font-family:${VERD}}</style>
<path id="ol" d="${OUTLINE}"/>
<clipPath id="cd"><path d="${inner}"/></clipPath>
<clipPath id="scene"><rect x="14" y="54" width="272" height="152" rx="8"/></clipPath>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky0}"/><stop offset="1" stop-color="${c.sky1}"/></linearGradient>
<linearGradient id="fr" x1="0" y1="0" x2="1" y2="1">${frameStops}</linearGradient>
<linearGradient id="mt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a87414"/><stop offset=".3" stop-color="#ffe08a"/><stop offset=".55" stop-color="#e0aa2e"/><stop offset=".8" stop-color="#fff3c4"/><stop offset="1" stop-color="#b8862b"/></linearGradient>
<linearGradient id="pz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d0"/><stop offset=".45" stop-color="#ffe27a"/><stop offset=".55" stop-color="#f2c14e"/><stop offset="1" stop-color="${GOLD}"/></linearGradient>
<linearGradient id="em" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.light}"/><stop offset=".55" stop-color="${c.accent}"/><stop offset="1" stop-color="${shade(c.accent, 0, 0, -26)}"/></linearGradient>
<linearGradient id="sl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7fb"/><stop offset=".45" stop-color="#b5bdc5"/><stop offset=".7" stop-color="#e9edf1"/><stop offset="1" stop-color="#7f8994"/></linearGradient>
<radialGradient id="coin" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#f2c14e"/><stop offset="1" stop-color="#b8862b"/></radialGradient>
<radialGradient id="bl"><stop offset="0" stop-color="${c.hi}" stop-opacity=".55"/><stop offset=".5" stop-color="${c.hi}" stop-opacity=".16"/><stop offset="1" stop-color="${c.hi}" stop-opacity="0"/></radialGradient>
<radialGradient id="vg" cx=".5" cy=".45" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
<linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f3d30"/><stop offset="1" stop-color="#06160f"/></linearGradient>
<linearGradient id="hd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${VOID}"/><stop offset="1" stop-color="#0b1f18"/></linearGradient>
<linearGradient id="rb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ribbonDark}"/><stop offset="1" stop-color="${VOID}"/></linearGradient>
<linearGradient id="sv" x1="0" y1=".42" x2="1" y2=".58"><stop offset="0" stop-color="#8e979f"/><stop offset=".18" stop-color="#dfe4e8"/><stop offset=".35" stop-color="#b5bdc5"/><stop offset=".5" stop-color="#f4f6f8"/><stop offset=".7" stop-color="#a7afb8"/><stop offset=".85" stop-color="#d0d6db"/><stop offset="1" stop-color="#8a929b"/></linearGradient>
<pattern id="cp" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0,4L4,0M0,8L8,0M0,12L12,0M4,12L12,4M8,12L12,8" stroke="#fff" stroke-width=".5" opacity=".2"/><path d="${star4(6, 6, 2.2)}" fill="#6f7882" opacity=".3"/></pattern>
<pattern id="dm" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#fbf6e6"/><path d="M2.5,.8L4.2,2.5L2.5,4.2L.8,2.5Z" fill="#e9dfc3"/></pattern>
${tier === 5 ? `<pattern id="hs" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">${fin.stops.slice(0, 6).map((col, i) => `<rect x="${i * 6}" width="6" height="36" fill="${col}"/>`).join('')}</pattern>` : ''}
<clipPath id="ph"><rect x="0" y="190" width="300" height="${r1(236 - bigSize * .36 - 190)}"/></clipPath>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="${R.int(1, 99)}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .45  0 0 0 0 .47  0 0 0 0 .5  0 0 0 .5 0" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in" result="gi"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gi"/></feMerge></filter>
<ellipse id="g0" cx="150" cy="310" rx="136" ry="44" transform="rotate(7.5 150 310)"/>
${art}
</defs>
<use href="#ol" fill="url(#fr)"/><path d="${inner}" fill="url(#body)"/><path d="${inner}" fill="none" stroke="${VOID}" stroke-width=".8" opacity=".6"/>
${holo}
<g clip-path="url(#cd)"><rect x="6" y="6" width="288" height="46" fill="url(#hd)"/><rect x="6" y="51.5" width="288" height="1" fill="${GOLD}"/>
<g stroke="#4fbf98" stroke-width=".5" fill="none" opacity="${tier >= 4 ? .18 : .14}"><g id="g3"><g id="g2"><g id="g1"><ellipse cx="150" cy="310" rx="136" ry="44"/><use href="#g0"/></g><use href="#g1" transform="rotate(15 150 310)"/></g><use href="#g2" transform="rotate(30 150 310)"/></g><use href="#g3" transform="rotate(60 150 310)"/><use href="#g3" transform="rotate(120 150 310)"/></g></g>
${under}
<g clip-path="url(#scene)">
<rect x="14" y="54" width="272" height="152" fill="url(#sky)"/>
${bg}${rays}
${mid ? `<g opacity=".92">${mid}</g><rect x="14" y="54" width="272" height="152" fill="${c.sky0}" opacity=".2"/>` : ''}
<circle cx="${heroX}" cy="124" r="78" fill="url(#bl)"/>
${hero}
${fg}${pile}
<g fill="#fff" opacity=".9">${glints}</g>
${sweep}
<rect x="14" y="54" width="272" height="152" fill="url(#vg)"/>
</g>
<rect x="14.5" y="54.5" width="271" height="151" rx="8" fill="none" stroke="${tier >= 3 ? GOLD : VOID}" stroke-width="${tier >= 3 ? 1.5 : 1}" opacity="${tier >= 3 ? 1 : .6}"/>
${frieze}${over}
<path d="M24,203H${tx}L${tx + 6.5},225.5L${tx},248H24ZM276,203H${300 - tx}L${293.5 - tx},225.5L${300 - tx},248H276Z" fill="${toL(ribbonDark, 4)}" stroke="${ribbonEdge}" stroke-width="1.2"/>
<path d="M20,244L26,248L26,244ZM280,244L274,248L274,244Z" fill="${VOID}"/>${tails}
<rect x="20" y="198" width="260" height="46" fill="url(#rb)"/><path d="M20,199H280M20,243H280" stroke="${ribbonEdge}" stroke-width="2"/>
<rect x="112" y="190" width="76" height="14" rx="3" fill="${VOID}" stroke="${GOLD}" stroke-width="1"/>
${W(`<text x="151.5" y="200" text-anchor="middle" class="sb" font-size="8.5" letter-spacing="3" fill="${CLOUD}">TOP PRIZE</text>`)}
${W(`<g ${pt}><text x="150" y="238.5" text-anchor="middle" fill="${VOID}" opacity=".6">${esc(big)}</text>
<text x="150" y="236" text-anchor="middle" fill="${WORD_GOLD}" stroke="${VOID}" stroke-width="3" paint-order="stroke" stroke-linejoin="round">${esc(big)}</text>
<text x="150" y="236" text-anchor="middle" fill="none" stroke="#fff8dc" stroke-width=".5" opacity=".45" clip-path="url(#ph)">${esc(big)}</text></g>`)}
<path d="M14,256H286" stroke="#b8f0d8" stroke-width=".5" stroke-dasharray="3 3" opacity=".5"/>
${scratchPanel(R, cost, fin, Number(game.top) || 0, words)}
${footFrieze}
<image x="15" y="15" width="47" height="28" href="data:image/png;base64,${MARK}"/>
${W(`<text x="66" y="33.4" class="g" font-weight="700" font-size="15" letter-spacing="1.6" fill="${VOID}" opacity=".85">SCRATCHTASTIC</text>
<text x="65" y="32" class="g" font-weight="700" font-size="15" letter-spacing="1.6" fill="${WORD_GOLD}">SCRATCHTASTIC</text>
<text x="66" y="45.5" class="g" font-style="italic" font-size="11" letter-spacing=".6" fill="${TEAL}">by Harpstar</text>
<text x="20" y="384" class="s" fill="#b8f0d8"><tspan font-size="7" letter-spacing="2" opacity=".75">GAME </tspan><tspan class="v" font-size="11" fill="${CLOUD}">#${esc(id)}</tspan></text>
<text x="280" y="384" text-anchor="end" class="s" font-size="9" fill="${CLOUD}" opacity=".9">Scratchtastic art · not a ticket</text>`)}
<use href="#ol" fill="none" stroke="${VOID}" stroke-width=".6" opacity=".5"/>
<g transform="translate(265 31)"><path d="${burstPath(0, 0, 25, 21.5, 16)}" fill="url(#fr)" stroke="${VOID}" stroke-width="1"/><circle r="17.5" fill="${VOID}"/><circle r="17.5" fill="none" stroke="${fin.key === 'platinum' ? TEAL : GOLD}" stroke-width="1" stroke-dasharray="1.5 2"/>
${W(`<text y="${pSize === 19 ? 6.6 : 5.2}" text-anchor="middle" class="n" font-size="${pSize}" fill="#fff3c4">${esc(priceText)}</text>`)}</g>
${tier === 5 ? crest() : ''}
</svg>
`;
}
