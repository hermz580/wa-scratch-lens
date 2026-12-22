// Scratchtastic original tile art.
//
// Every game gets its own picture, drawn in code from facts the site already has: the state,
// the game number, the price, the top prize and (except North Carolina) a few theme words in
// the game's name. Nothing here traces or imitates a real ticket, logo or trademark, and no
// game name is ever written onto a tile. The same game always gets the same picture.
//
//   tileSVG({ state: 'wa', id: '1946', cost: 10, name: 'TRIPLE CASH PAYOUT', top: 250000 })
//
// Layers, back to front: state-coloured backdrop, a seeded background pattern, sunburst rays,
// sparkles, a medallion, the theme emblem, a foil sheen, the number-and-price band, and a frame
// whose finish follows the price (satin, bronze, silver, gold, platinum, holographic).

export const VERSION = 1;

// ---------------------------------------------------------------- seeded randomness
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
const r1 = n => Math.round(n * 10) / 10;

// ---------------------------------------------------------------- colour
function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min, s = l > .5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}
function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
}
function shade(hex, dh = 0, ds = 0, dl = 0) { const [h, s, l] = hexToHsl(hex); return hsl(h + dh, s + ds, l + dl); }

// Each state's own colours, matching its tab. Two or three moods per state for variety.
const PALETTES = {
  wa: [ // jade
    { bg0: '#05140f', bg1: '#0f3d30', accent: '#4fbf98', accent2: '#b8f0d8', glow: '#7fe0bb' },
    { bg0: '#061611', bg1: '#134a3a', accent: '#3fae8a', accent2: '#e6c879', glow: '#9cf0cf' },
    { bg0: '#04110d', bg1: '#0c3428', accent: '#5fd0a6', accent2: '#d9fff0', glow: '#68d6ae' },
  ],
  sc: [ // indigo and silver
    { bg0: '#070b1a', bg1: '#1b2a5c', accent: '#bcd3ff', accent2: '#d7dbe3', glow: '#9fb8ff' },
    { bg0: '#080a1c', bg1: '#25226a', accent: '#a9b8ff', accent2: '#e6e9f0', glow: '#c3ceff' },
    { bg0: '#060a17', bg1: '#162651', accent: '#d2dcf0', accent2: '#8fa7e8', glow: '#b6c9ff' },
  ],
  nm: [ // adobe red and turquoise
    { bg0: '#1c0905', bg1: '#6e2a18', accent: '#5fd9c9', accent2: '#e98a5a', glow: '#7ff0e0' },
    { bg0: '#190805', bg1: '#7f3320', accent: '#3fc6b6', accent2: '#f2b27a', glow: '#6ae8d8' },
    { bg0: '#1a0b07', bg1: '#5d2416', accent: '#7be6d8', accent2: '#d8653b', glow: '#9ff6ea' },
  ],
  nc: [ // Carolina blue
    { bg0: '#060d1a', bg1: '#173055', accent: '#7bafd4', accent2: '#e9eef5', glow: '#a8d0ee' },
    { bg0: '#070e1c', bg1: '#1d3b66', accent: '#94c3e6', accent2: '#cfdcea', glow: '#bfe0f7' },
    { bg0: '#050b16', bg1: '#122847', accent: '#6aa2cc', accent2: '#f4d58d', glow: '#9cc9ea' },
  ],
  vt: [ // forest and maple
    { bg0: '#04100a', bg1: '#123726', accent: '#f0844b', accent2: '#9fd3a8', glow: '#ffb07a' },
    { bg0: '#050f0a', bg1: '#173f2a', accent: '#e86a3a', accent2: '#f3d27a', glow: '#ff9b66' },
    { bg0: '#06110b', bg1: '#0f2f20', accent: '#f6a04d', accent2: '#c7e8c0', glow: '#ffc07f' },
  ],
};
const FALLBACK_PALETTE = PALETTES.wa;

// Frame and foil finish by ticket price.
function finishFor(cost, pal) {
  if (cost >= 50) return { key: 'holo', tier: 5, stops: ['#ff8fd2', '#ffe27a', '#8affc1', '#7fd4ff', '#c39bff', '#ff8fd2'], ink: '#ffffff' };
  if (cost >= 30) return { key: 'platinum', tier: 4, stops: ['#8b97a8', '#ffffff', '#c9d3df', '#f4f7fb', '#7f8b9c'], ink: '#f4f7fb' };
  if (cost >= 20) return { key: 'gold', tier: 3, stops: ['#8a6418', '#ffe08a', '#c99a2e', '#fff3c4', '#9b7420'], ink: '#ffe08a' };
  if (cost >= 10) return { key: 'silver', tier: 2, stops: ['#6d7684', '#f2f5f9', '#a9b2bf', '#ffffff', '#7a8494'], ink: '#eef2f7' };
  if (cost >= 3) return { key: 'bronze', tier: 1, stops: ['#6b4220', '#e0a96d', '#9a6434', '#f3c896', '#7a4b24'], ink: '#f3c896' };
  return { key: 'satin', tier: 0, stops: [shade(pal.accent, 0, -10, -22), pal.accent2, pal.accent, pal.accent2, shade(pal.accent, 0, -10, -25)], ink: pal.accent2 };
}

// ---------------------------------------------------------------- theme words
// Generic everyday ideas only: coins, gems, flames, snowflakes. A name only ever picks a theme;
// it is never drawn.
const THEMES = [
  ['holiday', /holiday|santa|christmas|xmas|merry|jingle|elf|noel|sleigh|reindeer|gift|present|stocking|ornament|season|festive|winter wonder|ho ho/],
  ['snow', /snow|ice|frozen|frost|chill|cool|blizzard|polar|winter|arctic/],
  ['fire', /fire|hot|blaze|sizzl|burn|flame|inferno|heat|scorch|red hot|spicy|chili/],
  ['bolt', /frenzy|blitz|bolt|electric|thunder|storm|power|blast|boom|dynamite|wild|rush|surge|zap|turbo/],
  ['gem', /diamond|gem|jewel|emerald|ruby|sapphire|crystal|platinum|dazzl|sparkl|bling|pearl/],
  ['seven', /\b7s?\b|seven|777/],
  ['multi', /multiplier|\bx\s?\d+|\d+\s?x\b|times|doubler|double|triple|\bx\b/],
  ['word', /crossword|cashword|word|letter|scrabble/],
  ['bingo', /bingo|slingo|keno|loteria/],
  ['cards', /poker|card|blackjack|21\b|ace|deck|hand/],
  ['clover', /lucky|luck|clover|shamrock|irish|fortune|charm|horseshoe/],
  ['vault', /heist|vault|safe|bank|robber|locker/],
  ['chest', /treasure|chest|pirate|booty|loot|doubloon/],
  ['crown', /king|queen|royal|crown|regal|supreme|majest|emperor|prince|throne/],
  ['party', /celebrat|party|fiesta|confetti|birthday|anniversar|250th|cheers/],
  ['shield', /america|usa|liberty|freedom|eagle|patriot|red white|independence/],
  ['star', /star|galaxy|cosmic|space|rocket|astro|lunar|moon|planet|orbit|meteor/],
  ['wheel', /wheel|spin|show|game show|price is|carnival|arcade/],
  ['heart', /heart|love|valentine|sweet|cupid|romance/],
  ['fruit', /cherry|cherries|fruit|lemon|berry|peach|melon|grape/],
  ['bag', /\bbag|sack|stash/],
  ['bars', /gold|golden|nugget|bullion|ingot/],
  ['trophy', /million|jackpot|mega|max|extreme|xtreme|huge|giant|ultimate|grand|big|champion|winner/],
  ['cash', /cash|money|dollar|buck|payout|pay|rich|riches|\$|bill|stack|green|bank|wealth|profit|instant/],
  ['dice', /dice|roll|craps|casino|vegas/],
];
const GENERIC = ['coins', 'cash', 'gem', 'star', 'crown', 'trophy', 'clover', 'bars', 'rosette', 'compass', 'prism', 'constellation', 'bolt', 'vault', 'party'];
const ABSTRACT = ['rosette', 'compass', 'prism', 'constellation'];

export function themeFor({ state, name, cost, top }, rand) {
  // North Carolina's games are listed by number and price only, so the name is never read there.
  if (state !== 'nc') {
    const text = String(name || '').toLowerCase();
    for (const [key, pattern] of THEMES) if (pattern.test(text)) return key;
  }
  // No theme word: pick from generic ideas, nudged by the price and the top prize.
  if ((top || 0) >= 1e6 && rand() < .45) return rand.pick(['trophy', 'crown', 'vault', 'bars']);
  if (cost >= 30 && rand() < .35) return rand.pick(['gem', 'crown', 'prism']);
  if (cost <= 2 && rand() < .35) return rand.pick(['clover', 'coins', 'star']);
  return rand() < .4 ? rand.pick(ABSTRACT) : rand.pick(GENERIC);
}

// ---------------------------------------------------------------- shape helpers
function starPath(cx, cy, outer, inner, points = 5, rot = -90) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer, a = (rot + i * 180 / points) * Math.PI / 180;
    pts.push(`${r1(cx + r * Math.cos(a))},${r1(cy + r * Math.sin(a))}`);
  }
  return 'M' + pts.join('L') + 'Z';
}
function burstPath(cx, cy, outer, inner, points) { return starPath(cx, cy, outer, inner, points, -90); }
function polar(r, deg) { const a = deg * Math.PI / 180; return [r1(r * Math.cos(a)), r1(r * Math.sin(a))]; }
const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "'Trebuchet MS',Verdana,Arial,sans-serif";

// ---------------------------------------------------------------- emblems
// Each draws around (0,0) inside roughly a 150px square. `c` holds the paint for this tile.
const EMBLEMS = {
  coins(c, R) {
    const coin = (x, y, r, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})">
<ellipse cx="0" cy="${r1(r * .12)}" rx="${r}" ry="${r}" fill="${c.dark}"/>
<circle r="${r}" fill="url(#mt)"/><circle r="${r1(r * .8)}" fill="none" stroke="${c.dark}" stroke-width="2" opacity=".55"/>
<circle r="${r1(r * .8)}" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="2 4" opacity=".5"/>
<path d="${starPath(0, 0, r * .48, r * .2)}" fill="${c.dark}" opacity=".75"/>
<ellipse cx="${r1(-r * .35)}" cy="${r1(-r * .4)}" rx="${r1(r * .3)}" ry="${r1(r * .12)}" fill="#fff" opacity=".45" transform="rotate(-35 ${r1(-r * .35)} ${r1(-r * .4)})"/></g>`;
    const stack = [0, 1, 2, 3, 4].map(i => `<ellipse cx="0" cy="${46 - i * 7}" rx="34" ry="9" fill="url(#mt)" stroke="${c.dark}" stroke-width="1.2"/>`).join('');
    return `<g transform="translate(-34 4)">${stack}</g>${coin(30, 20, 30, R.range(-20, 20))}${coin(-8, -18, 38, R.range(-15, 15))}`;
  },
  cash(c, R) {
    const note = (rot, dx, dy, o) => `<g transform="translate(${dx} ${dy}) rotate(${rot})" opacity="${o}">
<rect x="-62" y="-32" width="124" height="64" rx="6" fill="url(#em)" stroke="${c.light}" stroke-width="1.5"/>
<rect x="-55" y="-25" width="110" height="50" rx="4" fill="none" stroke="${c.light}" stroke-width="1" stroke-dasharray="3 2" opacity=".7"/>
<circle r="18" fill="${c.dark}" opacity=".55"/><circle r="18" fill="none" stroke="${c.light}" stroke-width="1.2"/>
<text y="9" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="26" fill="${c.light}">$</text>
<circle cx="-42" cy="0" r="6" fill="none" stroke="${c.light}" opacity=".6"/><circle cx="42" cy="0" r="6" fill="none" stroke="${c.light}" opacity=".6"/></g>`;
    return note(-20, -8, 12, .75) + note(8, 6, 4, .9) + note(R.range(-8, 2), 0, -8, 1) +
      `<rect x="-14" y="-40" width="28" height="64" rx="3" fill="url(#mt)" opacity=".95" transform="rotate(-4)"/>`;
  },
  gem(c) {
    return `<g filter="url(#glow)"><path d="M-58,-18 L-34,-46 L34,-46 L58,-18 L0,56 Z" fill="url(#em)" opacity=".35"/></g>
<path d="M-58,-18 L-34,-46 L34,-46 L58,-18 L0,56 Z" fill="url(#em)" stroke="${c.light}" stroke-width="2"/>
<path d="M-58,-18 L58,-18 M-34,-46 L-18,-18 L0,-46 L18,-18 L34,-46 M-18,-18 L0,56 L18,-18 M-58,-18 L0,56 L58,-18" fill="none" stroke="${c.light}" stroke-width="1.2" opacity=".75"/>
<path d="M-34,-46 L-18,-18 L-58,-18 Z" fill="#fff" opacity=".35"/><path d="M0,-46 L18,-18 L-18,-18 Z" fill="#fff" opacity=".18"/>
<path d="M18,-18 L58,-18 L0,56 Z" fill="${c.dark}" opacity=".35"/>
<path d="${starPath(48, -48, 12, 3, 4)}" fill="#fff"/><path d="${starPath(-52, 30, 8, 2, 4)}" fill="#fff" opacity=".8"/>`;
  },
  seven(c) {
    return `<path d="${burstPath(0, 0, 72, 54, 16)}" fill="url(#em)" opacity=".9"/>
<path d="${burstPath(0, 0, 60, 50, 16)}" fill="none" stroke="${c.light}" stroke-width="1.5" opacity=".6"/>
<text x="3" y="40" text-anchor="middle" font-family="${SERIF}" font-weight="900" font-size="112" fill="${c.dark}" opacity=".6">7</text>
<text y="36" text-anchor="middle" font-family="${SERIF}" font-weight="900" font-size="112" fill="url(#mt)" stroke="${c.dark}" stroke-width="2">7</text>
<path d="${starPath(-46, -44, 10, 3, 4)}" fill="#fff"/><path d="${starPath(50, 40, 7, 2, 4)}" fill="#fff" opacity=".8"/>`;
  },
  multi(c, R, g) {
    const m = String(g.name || '').match(/(?:x\s?(\d+))|(?:(\d+)\s?(?:x|times)\b)/i);
    const n = g.state === 'nc' ? '' : (m ? (m[1] || m[2]) : (/triple/i.test(g.name) ? '3' : /double|doubler/i.test(g.name) ? '2' : ''));
    const label = n ? `×${n}` : '×';
    const size = n.length >= 3 ? 33 : n.length === 2 ? 44 : 64;
    return `<path d="${burstPath(0, 0, 76, 52, 14)}" fill="url(#mt)" stroke="${c.dark}" stroke-width="1.5"/>
<path d="${burstPath(0, 0, 64, 50, 14)}" fill="url(#em)" opacity=".9"/>
<circle r="48" fill="${c.dark}"/><circle r="48" fill="none" stroke="url(#mt)" stroke-width="4"/>
<circle r="41" fill="none" stroke="${c.light}" stroke-width="1" stroke-dasharray="2 4" opacity=".7"/>
<text y="${r1(size * .35)}" text-anchor="middle" font-family="${SERIF}" font-weight="900" font-size="${size}" fill="#fff" stroke="${c.accent}" stroke-width="1">${label}</text>`;
  },
  word(c, R) {
    const letters = 'SCRATCHTASTICWINLUCKYGOLDSTAR';
    let cells = '';
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      if (R() < .22) continue;
      const x = -60 + col * 30, y = -60 + row * 30;
      const hit = R() < .3;
      cells += `<rect x="${x}" y="${y}" width="27" height="27" rx="3" fill="${hit ? 'url(#mt)' : c.light}" opacity="${hit ? 1 : .92}"/>` +
        `<text x="${x + 13.5}" y="${y + 20}" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="16" fill="${c.dark}">${letters[R.int(0, letters.length - 1)]}</text>`;
    }
    return `<rect x="-66" y="-66" width="132" height="132" rx="8" fill="${c.dark}" opacity=".7"/>${cells}`;
  },
  bingo(c, R) {
    const ball = (x, y, r, n, col) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${col}"/>
<circle r="${r1(r * .58)}" fill="#fff"/><text y="${r1(r * .22)}" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="${r1(r * .6)}" fill="${c.dark}">${n}</text>
<ellipse cx="${r1(-r * .4)}" cy="${r1(-r * .45)}" rx="${r1(r * .28)}" ry="${r1(r * .14)}" fill="#fff" opacity=".55" transform="rotate(-35 ${r1(-r * .4)} ${r1(-r * .45)})"/></g>`;
    return ball(-34, 22, 32, R.int(1, 75), c.accent) + ball(36, 26, 28, R.int(1, 75), c.accent2) + ball(2, -26, 38, R.int(1, 75), 'url(#mt)');
  },
  cards(c, R) {
    const suits = ['♠', '♥', '♦', '♣'];
    const card = (rot, s, v) => `<g transform="rotate(${rot}) translate(0 -6)">
<rect x="-34" y="-50" width="68" height="96" rx="7" fill="#fbf7ec" stroke="${c.dark}" stroke-width="1.5"/>
<rect x="-28" y="-44" width="56" height="84" rx="4" fill="none" stroke="url(#mt)" stroke-width="1.5"/>
<text x="-22" y="-26" font-family="${SERIF}" font-weight="700" font-size="16" fill="${s === '♥' || s === '♦' ? '#b3262e' : '#1b1b22'}">${v}</text>
<text y="18" text-anchor="middle" font-family="${SERIF}" font-size="44" fill="${s === '♥' || s === '♦' ? '#b3262e' : '#1b1b22'}">${s}</text></g>`;
    const vals = ['A', 'K', 'Q', 'J', '10'];
    return [-24, 0, 24].map((rot, i) => `<g transform="translate(${i * 4 - 4} 10)">${card(rot, suits[(R.int(0, 3) + i) % 4], vals[R.int(0, 4)])}</g>`).join('');
  },
  clover(c) {
    const leaf = deg => { const [x, y] = polar(26, deg); return `<g transform="translate(${x} ${y}) rotate(${deg + 90})"><path d="M0,22 C-30,0 -26,-30 0,-14 C26,-30 30,0 0,22 Z" fill="url(#em)" stroke="${c.light}" stroke-width="1.5"/><path d="M0,18 L0,-10" stroke="${c.light}" stroke-width="1.2" opacity=".6"/></g>`; };
    return `<path d="M4,16 C14,40 10,58 24,70" fill="none" stroke="${c.dark}" stroke-width="7" stroke-linecap="round"/>
<path d="M4,16 C14,40 10,58 24,70" fill="none" stroke="url(#em)" stroke-width="4" stroke-linecap="round"/>
${[-135, -45, 45, 135].map(leaf).join('')}<circle r="8" fill="url(#mt)"/>`;
  },
  vault(c) {
    const spokes = [0, 60, 120, 180, 240, 300].map(d => { const [x, y] = polar(30, d); return `<line x1="0" y1="0" x2="${x}" y2="${y}" stroke="url(#mt)" stroke-width="6" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="5" fill="url(#mt)"/>`; }).join('');
    const bolts = Array.from({ length: 12 }, (_, i) => { const [x, y] = polar(60, i * 30); return `<circle cx="${x}" cy="${y}" r="3.2" fill="${c.light}" opacity=".85"/>`; }).join('');
    return `<circle r="70" fill="${c.dark}"/><circle r="66" fill="url(#em)"/><circle r="66" fill="none" stroke="url(#mt)" stroke-width="5"/>
${bolts}<circle r="46" fill="${c.dark}" opacity=".55"/><circle r="46" fill="none" stroke="${c.light}" stroke-width="1.5" stroke-dasharray="2 5"/>
${spokes}<circle r="12" fill="url(#mt)" stroke="${c.dark}" stroke-width="2"/>`;
  },
  chest(c) {
    return `<path d="M-64,-6 C-64,-46 64,-46 64,-6 Z" fill="url(#em)" stroke="${c.dark}" stroke-width="2"/>
<rect x="-64" y="-6" width="128" height="64" rx="4" fill="url(#em)" stroke="${c.dark}" stroke-width="2"/>
<rect x="-70" y="-10" width="140" height="10" rx="3" fill="url(#mt)"/>
<rect x="-52" y="-40" width="10" height="98" fill="url(#mt)" opacity=".9"/><rect x="42" y="-40" width="10" height="98" fill="url(#mt)" opacity=".9"/>
<rect x="-12" y="-2" width="24" height="28" rx="4" fill="url(#mt)" stroke="${c.dark}" stroke-width="1.5"/><circle cy="10" r="4" fill="${c.dark}"/>
<g filter="url(#glow)"><ellipse cy="-14" rx="44" ry="8" fill="#ffe9a6" opacity=".7"/></g>
<path d="${starPath(-30, -44, 9, 3, 4)}" fill="#fff"/><path d="${starPath(34, -50, 7, 2, 4)}" fill="#fff"/>`;
  },
  crown(c) {
    const jewels = [-40, 0, 40].map((x, i) => `<circle cx="${x}" cy="22" r="${i === 1 ? 8 : 6}" fill="${i === 1 ? c.accent : c.accent2}" stroke="${c.dark}" stroke-width="1.5"/>`).join('');
    return `<path d="M-66,36 L-74,-30 L-38,4 L0,-52 L38,4 L74,-30 L66,36 Z" fill="url(#mt)" stroke="${c.dark}" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M-60,30 L-64,-14 L-38,12 L0,-36 L38,12 L64,-14 L60,30 Z" fill="none" stroke="#fff" stroke-width="1.2" opacity=".5"/>
<rect x="-70" y="34" width="140" height="18" rx="4" fill="url(#mt)" stroke="${c.dark}" stroke-width="2"/>
${jewels}<circle cx="-74" cy="-34" r="7" fill="url(#mt)"/><circle cx="74" cy="-34" r="7" fill="url(#mt)"/><circle cy="-58" r="9" fill="url(#mt)"/>`;
  },
  trophy(c) {
    return `<path d="M-46,-56 L46,-56 C46,-10 30,14 0,20 C-30,14 -46,-10 -46,-56 Z" fill="url(#mt)" stroke="${c.dark}" stroke-width="2"/>
<path d="M-46,-46 C-76,-46 -74,-6 -36,0" fill="none" stroke="url(#mt)" stroke-width="7"/><path d="M46,-46 C76,-46 74,-6 36,0" fill="none" stroke="url(#mt)" stroke-width="7"/>
<rect x="-8" y="18" width="16" height="22" fill="url(#mt)"/><rect x="-34" y="40" width="68" height="16" rx="3" fill="url(#mt)" stroke="${c.dark}" stroke-width="1.5"/>
<rect x="-26" y="44" width="52" height="8" rx="2" fill="${c.dark}" opacity=".35"/>
<path d="${starPath(0, -26, 20, 8)}" fill="${c.dark}" opacity=".55"/>
<path d="M-34,-50 C-34,-20 -24,-4 -12,4" fill="none" stroke="#fff" stroke-width="3" opacity=".45" stroke-linecap="round"/>`;
  },
  party(c, R) {
    const fw = (x, y, r, col, n) => `<g transform="translate(${x} ${y})">${Array.from({ length: n }, (_, i) => { const [ex, ey] = polar(r, i * 360 / n); const [mx, my] = polar(r * .35, i * 360 / n); return `<line x1="${mx}" y1="${my}" x2="${ex}" y2="${ey}" stroke="${col}" stroke-width="2.5" stroke-linecap="round"/><circle cx="${ex}" cy="${ey}" r="2.6" fill="${col}"/>`; }).join('')}<circle r="4" fill="#fff"/></g>`;
    return fw(-24, -18, 46, c.light, 14) + fw(34, 18, 34, c.accent2, 12) + fw(-34, 40, 22, 'url(#mt)', 10);
  },
  shield(c) {
    const stars = [-30, -10, 10, 30].map(x => `<path d="${starPath(x, -34, 6, 2.5)}" fill="#fff"/>`).join('');
    const stripes = [0, 1, 2, 3].map(i => `<rect x="-52" y="${-14 + i * 16}" width="104" height="8" fill="${c.light}" opacity=".85"/>`).join('');
    return `<path d="M-58,-56 L58,-56 L58,4 C58,40 26,60 0,70 C-26,60 -58,40 -58,4 Z" fill="url(#em)" stroke="url(#mt)" stroke-width="5"/>
<clipPath id="sh"><path d="M-52,-50 L52,-50 L52,4 C52,36 22,54 0,63 C-22,54 -52,36 -52,4 Z"/></clipPath>
<g clip-path="url(#sh)"><rect x="-52" y="-50" width="104" height="30" fill="${c.dark}" opacity=".7"/>${stripes}</g>${stars}`;
  },
  star(c, R) {
    const orbit = `<ellipse rx="76" ry="22" fill="none" stroke="url(#mt)" stroke-width="2.5" transform="rotate(${R.range(-28, -12)})"/>`;
    return `<g filter="url(#glow)"><path d="${starPath(0, 0, 62, 26)}" fill="${c.glow}" opacity=".5"/></g>
<path d="${starPath(0, 0, 62, 26)}" fill="url(#mt)" stroke="${c.dark}" stroke-width="2"/>
<path d="${starPath(0, 0, 34, 14)}" fill="${c.dark}" opacity=".35"/>${orbit}
<circle cx="${r1(R.range(50, 66))}" cy="${r1(R.range(-26, -12))}" r="6" fill="${c.accent2}"/><path d="${starPath(-58, -46, 7, 2, 4)}" fill="#fff"/>`;
  },
  wheel(c, R) {
    const n = R.pick([8, 10, 12]);
    let seg = '';
    for (let i = 0; i < n; i++) {
      const [x1, y1] = polar(66, i * 360 / n), [x2, y2] = polar(66, (i + 1) * 360 / n);
      seg += `<path d="M0,0 L${x1},${y1} A66,66 0 0 1 ${x2},${y2} Z" fill="${i % 2 ? c.accent : (i % 3 ? c.accent2 : c.light)}" opacity="${i % 2 ? .95 : .85}"/>`;
    }
    const pegs = Array.from({ length: n }, (_, i) => { const [x, y] = polar(66, i * 360 / n); return `<circle cx="${x}" cy="${y}" r="3.5" fill="url(#mt)"/>`; }).join('');
    return `<circle r="72" fill="url(#mt)"/><g transform="rotate(${R.range(0, 360)})">${seg}</g>${pegs}
<circle r="16" fill="url(#mt)" stroke="${c.dark}" stroke-width="2"/><path d="M0,-86 L-11,-66 L11,-66 Z" fill="url(#mt)" stroke="${c.dark}" stroke-width="1.5"/>`;
  },
  heart(c) {
    return `<g filter="url(#glow)"><path d="M0,56 C-70,6 -64,-58 0,-28 C64,-58 70,6 0,56 Z" fill="${c.glow}" opacity=".45"/></g>
<path d="M0,56 C-70,6 -64,-58 0,-28 C64,-58 70,6 0,56 Z" fill="url(#em)" stroke="url(#mt)" stroke-width="4"/>
<path d="M-30,-30 C-46,-26 -48,-6 -38,6" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>`;
  },
  fruit(c) {
    const cherry = (x, y) => `<circle cx="${x}" cy="${y}" r="26" fill="#c5283d" stroke="#5c0f1a" stroke-width="2"/><ellipse cx="${x - 9}" cy="${y - 9}" rx="7" ry="4" fill="#fff" opacity=".55" transform="rotate(-35 ${x - 9} ${y - 9})"/>`;
    return `<path d="M-26,30 C-20,-10 0,-40 10,-56 M28,34 C24,-4 16,-36 10,-56" fill="none" stroke="#3c6b2a" stroke-width="5" stroke-linecap="round"/>
<path d="M10,-56 C30,-74 58,-62 60,-48 C40,-40 22,-44 10,-56 Z" fill="#4d9a3a" stroke="#2c5a20" stroke-width="1.5"/>${cherry(-26, 30)}${cherry(28, 34)}`;
  },
  bag(c) {
    return `<path d="M-22,-40 C-34,-58 -14,-62 0,-52 C14,-62 34,-58 22,-40 Z" fill="url(#em)" stroke="${c.dark}" stroke-width="2"/>
<path d="M-22,-40 C-72,-6 -66,62 0,62 C66,62 72,-6 22,-40 Z" fill="url(#em)" stroke="${c.dark}" stroke-width="2"/>
<rect x="-26" y="-44" width="52" height="9" rx="4" fill="url(#mt)"/>
<text y="30" text-anchor="middle" font-family="${SERIF}" font-weight="900" font-size="58" fill="url(#mt)" stroke="${c.dark}" stroke-width="1.5">$</text>
<path d="M-40,-4 C-50,14 -48,36 -36,48" fill="none" stroke="#fff" stroke-width="4" opacity=".35" stroke-linecap="round"/>`;
  },
  bars(c) {
    const bar = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-30,10 L-22,-10 L22,-10 L30,10 Z" fill="url(#mt)" stroke="${c.dark}" stroke-width="1.5"/><path d="M-22,-10 L22,-10 L18,-4 L-18,-4 Z" fill="#fff" opacity=".45"/></g>`;
    return bar(-31, 34) + bar(31, 34) + bar(0, 14) + bar(-31, -2) + bar(31, -2) + bar(0, -22) +
      `<path d="${starPath(40, -42, 10, 3, 4)}" fill="#fff"/><path d="${starPath(-44, -30, 7, 2, 4)}" fill="#fff"/>`;
  },
  fire(c) {
    return `<g filter="url(#glow)"><path d="M0,64 C-52,60 -60,8 -30,-22 C-30,0 -18,6 -12,2 C-26,-30 -6,-60 10,-72 C6,-40 40,-30 44,6 C50,40 30,62 0,64 Z" fill="#ff7a2f" opacity=".55"/></g>
<path d="M0,64 C-52,60 -60,8 -30,-22 C-30,0 -18,6 -12,2 C-26,-30 -6,-60 10,-72 C6,-40 40,-30 44,6 C50,40 30,62 0,64 Z" fill="#ff6a2b"/>
<path d="M0,62 C-32,58 -36,24 -16,4 C-14,18 -4,22 2,18 C-6,-4 8,-26 18,-34 C18,-14 36,-2 34,24 C32,46 20,60 0,62 Z" fill="#ffb238"/>
<path d="M2,60 C-16,56 -18,36 -6,24 C-2,34 6,36 10,30 C8,18 14,10 20,6 C24,22 28,32 24,44 C20,54 12,60 2,60 Z" fill="#fff1a8"/>`;
  },
  snow(c) {
    const arm = deg => `<g transform="rotate(${deg})"><line x1="0" y1="0" x2="0" y2="-66" stroke="${c.light}" stroke-width="5" stroke-linecap="round"/>
<path d="M0,-26 L-14,-38 M0,-26 L14,-38 M0,-44 L-12,-54 M0,-44 L12,-54" stroke="${c.light}" stroke-width="4" stroke-linecap="round"/>
<circle cy="-66" r="4" fill="#fff"/></g>`;
    return `<g filter="url(#glow)"><circle r="44" fill="${c.glow}" opacity=".35"/></g>${[0, 60, 120, 180, 240, 300].map(arm).join('')}
<path d="${starPath(0, 0, 18, 8, 6)}" fill="url(#mt)"/>`;
  },
  holiday(c, R) {
    if (R() < .5) {
      return `<rect x="-56" y="-20" width="112" height="78" rx="5" fill="url(#em)" stroke="${c.dark}" stroke-width="2"/>
<rect x="-62" y="-36" width="124" height="22" rx="4" fill="url(#em)" stroke="${c.dark}" stroke-width="2"/>
<rect x="-9" y="-36" width="18" height="94" fill="url(#mt)"/><rect x="-62" y="-29" width="124" height="8" fill="url(#mt)" opacity=".85"/>
<path d="M0,-36 C-36,-74 -52,-40 0,-36 C52,-40 36,-74 0,-36 Z" fill="url(#mt)" stroke="${c.dark}" stroke-width="1.5"/>
<path d="${starPath(-44, 30, 7, 2, 4)}" fill="#fff" opacity=".8"/><path d="${starPath(42, 4, 6, 2, 4)}" fill="#fff" opacity=".8"/>`;
    }
    return `<path d="M0,-70 C10,-70 10,-56 0,-56" fill="none" stroke="url(#mt)" stroke-width="3"/>
<rect x="-12" y="-58" width="24" height="14" rx="2" fill="url(#mt)"/>
<circle cy="4" r="56" fill="url(#em)" stroke="${c.dark}" stroke-width="2"/>
<path d="M-54,-6 C-20,8 20,8 54,-6 M-52,20 C-18,34 18,34 52,20" fill="none" stroke="url(#mt)" stroke-width="5"/>
${[-30, 0, 30].map(x => `<path d="${starPath(x, 7, 6, 2.5)}" fill="#fff"/>`).join('')}
<ellipse cx="-22" cy="-24" rx="14" ry="7" fill="#fff" opacity=".45" transform="rotate(-35 -22 -24)"/>`;
  },
  bolt(c) {
    return `<g filter="url(#glow)"><path d="M14,-76 L-40,8 L-6,8 L-20,76 L42,-12 L6,-12 Z" fill="${c.glow}" opacity=".6"/></g>
<path d="M14,-76 L-40,8 L-6,8 L-20,76 L42,-12 L6,-12 Z" fill="url(#mt)" stroke="${c.dark}" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M8,-56 L-26,2" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/>`;
  },
  dice(c, R) {
    const pips = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
    const die = (x, y, rot, n) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-30" y="-30" width="60" height="60" rx="11" fill="#fbf7ec" stroke="${c.dark}" stroke-width="2"/>${pips[n].map(([px, py]) => `<circle cx="${px * 15}" cy="${py * 15}" r="5.5" fill="${c.dark}"/>`).join('')}</g>`;
    return die(-26, 12, -16, R.int(1, 6)) + die(30, -12, 14, R.int(1, 6));
  },
  rosette(c, R) {
    const petals = R.pick([8, 10, 12, 16]);
    let out = '';
    for (let i = 0; i < petals; i++) out += `<ellipse rx="16" ry="58" fill="url(#em)" opacity=".55" stroke="${c.light}" stroke-width="1" transform="rotate(${i * 180 / petals})"/>`;
    for (let i = 0; i < petals; i++) out += `<ellipse rx="9" ry="36" fill="url(#mt)" opacity=".7" transform="rotate(${i * 180 / petals + 90 / petals})"/>`;
    return out + `<circle r="18" fill="${c.dark}" stroke="url(#mt)" stroke-width="3"/><path d="${starPath(0, 0, 12, 5)}" fill="url(#mt)"/>`;
  },
  compass(c, R) {
    const big = starPath(0, 0, 72, 14, 4, -90), small = starPath(0, 0, 50, 10, 4, -45);
    return `<circle r="60" fill="none" stroke="url(#mt)" stroke-width="3"/><circle r="52" fill="none" stroke="${c.light}" stroke-width="1" stroke-dasharray="1 5"/>
<path d="${small}" fill="url(#em)" stroke="${c.light}" stroke-width="1"/><path d="${big}" fill="url(#mt)" stroke="${c.dark}" stroke-width="1.5"/>
<path d="M0,-72 L14,0 L0,0 Z M72,0 L0,14 L0,0 Z M0,72 L-14,0 L0,0 Z M-72,0 L0,-14 L0,0 Z" fill="${c.dark}" opacity=".3"/><circle r="7" fill="${c.dark}"/>`;
  },
  prism(c) {
    const hex = Array.from({ length: 6 }, (_, i) => polar(66, i * 60 - 90).join(',')).join(' ');
    const inner = Array.from({ length: 6 }, (_, i) => polar(30, i * 60 - 90).join(',')).join(' ');
    const spokes = Array.from({ length: 6 }, (_, i) => { const [x, y] = polar(66, i * 60 - 90), [ix, iy] = polar(30, i * 60 - 90); return `<line x1="${ix}" y1="${iy}" x2="${x}" y2="${y}" stroke="${c.light}" stroke-width="1.2" opacity=".75"/>`; }).join('');
    const tris = Array.from({ length: 6 }, (_, i) => { const a = polar(66, i * 60 - 90), b = polar(66, i * 60 - 30), ia = polar(30, i * 60 - 90), ib = polar(30, i * 60 - 30); return `<path d="M${a} L${b} L${ib} L${ia} Z" fill="${i % 2 ? '#fff' : c.dark}" opacity="${i % 2 ? .16 : .22}"/>`; }).join('');
    return `<g filter="url(#glow)"><polygon points="${hex}" fill="${c.glow}" opacity=".35"/></g><polygon points="${hex}" fill="url(#em)" stroke="url(#mt)" stroke-width="3"/>
${tris}${spokes}<polygon points="${inner}" fill="url(#mt)" opacity=".9"/>`;
  },
  constellation(c, R) {
    const pts = Array.from({ length: 7 }, () => [r1(R.range(-62, 62)), r1(R.range(-56, 56))]);
    pts.sort((a, b) => a[0] - b[0]);
    const lines = pts.slice(1).map((p, i) => `<line x1="${pts[i][0]}" y1="${pts[i][1]}" x2="${p[0]}" y2="${p[1]}" stroke="${c.light}" stroke-width="1.5" opacity=".7"/>`).join('');
    const stars = pts.map(([x, y], i) => `<path d="${starPath(x, y, i % 3 ? 7 : 11, i % 3 ? 2.5 : 3.5, 4)}" fill="${i % 3 ? '#fff' : 'url(#mt)'}"/>`).join('');
    return `<circle r="70" fill="${c.dark}" opacity=".5"/><circle r="70" fill="none" stroke="url(#mt)" stroke-width="2"/>${lines}${stars}`;
  },
};

// ---------------------------------------------------------------- background patterns
const PATTERNS = {
  guilloche(c, R) {
    let out = '';
    const n = R.int(10, 16), rx = R.range(90, 140), ry = R.range(30, 60);
    for (let i = 0; i < n; i++) out += `<ellipse cx="150" cy="180" rx="${r1(rx)}" ry="${r1(ry)}" transform="rotate(${r1(i * 180 / n)} 150 180)"/>`;
    return `<g fill="none" stroke="${c.light}" stroke-width=".8" opacity=".16">${out}</g>`;
  },
  lattice(c, R) {
    const step = R.int(18, 28);
    let d = '';
    for (let x = -400; x < 700; x += step) d += `M${x},0 L${x + 400},400 M${x},400 L${x + 400},0 `;
    return `<path d="${d}" stroke="${c.light}" stroke-width=".7" opacity=".1"/>`;
  },
  confetti(c, R) {
    let out = '';
    const cols = [c.light, c.accent2, '#fff', c.glow];
    for (let i = 0; i < 46; i++) {
      const x = r1(R.range(8, 292)), y = r1(R.range(8, 300)), w = r1(R.range(3, 7)), h = r1(R.range(6, 12));
      out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="${R.pick(cols)}" opacity="${r1(R.range(.15, .4))}" transform="rotate(${r1(R.range(0, 180))} ${r1(x + w / 2)} ${r1(y + h / 2)})"/>`;
    }
    return out;
  },
  waves(c, R) {
    let out = '';
    const amp = R.range(5, 10), len = R.range(36, 60);
    for (let y = 20; y < 320; y += 16) {
      let d = `M-10,${y}`;
      for (let x = -10; x <= 310; x += len / 2) d += ` Q${r1(x + len / 4)},${r1(y + ((x / (len / 2)) % 2 ? amp : -amp))} ${r1(x + len / 2)},${y}`;
      out += `<path d="${d}"/>`;
    }
    return `<g fill="none" stroke="${c.light}" stroke-width=".8" opacity=".12">${out}</g>`;
  },
  halftone(c, R) {
    let out = '';
    const step = R.int(14, 18);
    for (let y = 8; y < 310; y += step) for (let x = 8 + ((y / step) % 2) * step / 2; x < 300; x += step) {
      const dist = Math.hypot(x - 150, y - 180) / 200;
      const r = r1(Math.max(.4, 3.4 * dist));
      out += `<circle cx="${r1(x)}" cy="${y}" r="${r}"/>`;
    }
    return `<g fill="${c.light}" opacity=".14">${out}</g>`;
  },
  ripple(c, R) {
    let out = '';
    for (let r = 24; r < 260; r += R.int(12, 18)) out += `<circle cx="150" cy="180" r="${r}"/>`;
    return `<g fill="none" stroke="${c.light}" stroke-width=".9" opacity=".12">${out}</g>`;
  },
  starfield(c, R) {
    let out = '';
    for (let i = 0; i < 60; i++) out += `<circle cx="${r1(R.range(4, 296))}" cy="${r1(R.range(4, 306))}" r="${r1(R.range(.4, 1.8))}" opacity="${r1(R.range(.2, .8))}"/>`;
    return `<g fill="#fff">${out}</g>`;
  },
};

// ---------------------------------------------------------------- the tile
function money(cost) {
  const n = Number(cost) || 0;
  return '$' + (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(2));
}
function esc(text) { return String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]); }

export function tileSVG(game) {
  const state = String(game.state || 'wa').toLowerCase();
  const id = String(game.id).replace(/[^0-9A-Za-z-]/g, '');
  const cost = Number(game.cost) || 0;
  const R = rng(hash(`${state}:${id}:v${VERSION}`));
  const base = R.pick(PALETTES[state] || FALLBACK_PALETTE);
  // A small per-game shift keeps neighbouring tiles from looking identical.
  const dh = R.range(-9, 9), dl = R.range(-3, 3);
  const pal = {
    bg0: shade(base.bg0, dh, 0, dl * .3), bg1: shade(base.bg1, dh, 0, dl),
    accent: shade(base.accent, dh * .6), accent2: base.accent2, glow: base.glow,
  };
  const fin = finishFor(cost, pal);
  const theme = game.theme || themeFor({ state, name: game.name, cost, top: Number(game.top) || 0 }, R);
  const c = {
    accent: pal.accent, accent2: pal.accent2, glow: pal.glow,
    light: shade(pal.accent, 0, -6, 22), dark: shade(pal.bg0, 0, 0, 2),
  };
  const pattern = PATTERNS[R.pick(Object.keys(PATTERNS))](c, R);
  const rays = R.int(10, 22);
  const rayTurn = R.range(0, 360 / rays);
  let rayPath = '';
  for (let i = 0; i < rays; i++) {
    const a = rayTurn + i * 360 / rays, w = 180 / rays * .55;
    const [x1, y1] = polar(330, a - w), [x2, y2] = polar(330, a + w);
    rayPath += `M150,180 L${r1(150 + x1)},${r1(180 + y1)} L${r1(150 + x2)},${r1(180 + y2)} Z `;
  }
  const sparkleCount = 5 + fin.tier * 3;
  let sparkles = '';
  for (let i = 0; i < sparkleCount; i++) {
    const x = R.range(22, 278), y = R.range(36, 300);
    if (Math.hypot(x - 150, y - 180) < 96) continue;
    const s = R.range(3, 7 + fin.tier);
    sparkles += `<path d="${starPath(r1(x), r1(y), r1(s), r1(s * .28), 4)}" opacity="${r1(R.range(.45, .95))}"/>`;
  }
  const emblemTurn = r1(R.range(-7, 7));
  // The medallion's edge: plain ring, scalloped, or eight-sided, picked per game.
  const edge = R.pick(['ring', 'scallop', 'octagon']);
  const edgeD = edge === 'scallop' ? burstPath(150, 180, 96, 89, 28)
    : edge === 'octagon' ? 'M' + Array.from({ length: 8 }, (_, i) => polar(96, i * 45 + 22.5)).map(([x, y]) => `${r1(150 + x)},${r1(180 + y)}`).join('L') + 'Z'
      : null;
  const medal = edgeD
    ? `<path d="${edgeD}" fill="url(#md)" stroke="url(#fr)" stroke-width="${r1(3 + fin.tier * .6)}" stroke-linejoin="round"/>`
    : `<circle cx="150" cy="180" r="92" fill="url(#md)"/><circle cx="150" cy="180" r="92" fill="none" stroke="url(#fr)" stroke-width="${r1(3 + fin.tier * .6)}"/>`;
  const emblem = (EMBLEMS[theme] || EMBLEMS.rosette)(c, R, { ...game, state });
  const frameStops = fin.stops.map((col, i) => `<stop offset="${r1(i / (fin.stops.length - 1) * 100)}%" stop-color="${col}"/>`).join('');
  const sheen = fin.tier >= 2
    ? `<path d="M${r1(R.range(-80, 40))},400 L${r1(R.range(140, 200))},0 L${r1(R.range(220, 260))},0 L${r1(R.range(40, 110))},400 Z" fill="url(#sh2)" opacity="${fin.tier >= 4 ? .55 : .38}"/>`
    : '';
  const holo = fin.key === 'holo'
    ? `<rect width="300" height="400" fill="url(#fr)" opacity=".13" style="mix-blend-mode:screen"/>` : '';
  const ornaments = fin.tier >= 3
    ? [[24, 24], [276, 24], [24, 376], [276, 376]].map(([x, y]) => `<path d="${starPath(x, y, 8 + fin.tier, 3, 4)}" fill="url(#fr)" stroke="${c.dark}" stroke-width=".8"/>`).join('')
    : fin.tier >= 1 ? [[24, 24], [276, 24], [24, 376], [276, 376]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="url(#fr)"/>`).join('') : '';
  const innerFrame = fin.tier >= 4 ? `<rect x="19" y="19" width="262" height="362" rx="13" fill="none" stroke="url(#fr)" stroke-width="1.5" opacity=".85"/>` : '';
  const label = `Scratchtastic art for game #${esc(id)}, ${esc(money(cost))}`;
  const priceText = money(cost);
  const priceSize = priceText.length > 5 ? 30 : 36;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400" role="img" aria-label="${label}" data-theme="${theme}">
<title>${label}</title>
<defs>
<radialGradient id="bg" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="${pal.bg1}"/><stop offset="1" stop-color="${pal.bg0}"/></radialGradient>
<linearGradient id="fr" x1="0" y1="0" x2="1" y2="1">${frameStops}</linearGradient>
<linearGradient id="mt" x1="0" y1="0" x2="1" y2="1">${frameStops}</linearGradient>
<linearGradient id="em" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.light}"/><stop offset=".55" stop-color="${pal.accent}"/><stop offset="1" stop-color="${shade(pal.accent, 0, 0, -24)}"/></linearGradient>
<linearGradient id="sh2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="md" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="${shade(pal.bg1, 0, 0, 10)}"/><stop offset="1" stop-color="${pal.bg0}"/></radialGradient>
<linearGradient id="band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal.bg0}" stop-opacity="0"/><stop offset=".35" stop-color="${pal.bg0}" stop-opacity=".88"/><stop offset="1" stop-color="${pal.bg0}"/></linearGradient>
<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
<clipPath id="card"><rect x="6" y="6" width="288" height="388" rx="18"/></clipPath>
</defs>
<g clip-path="url(#card)">
<rect width="300" height="400" fill="url(#bg)"/>
${pattern}
<path d="${rayPath}" fill="${c.light}" opacity=".07"/>
<g fill="#fff">${sparkles}</g>
<g filter="url(#glow)"><circle cx="150" cy="180" r="92" fill="${c.glow}" opacity=".22"/></g>
${medal}
<circle cx="150" cy="180" r="84" fill="none" stroke="${c.light}" stroke-width="1" stroke-dasharray="${fin.tier >= 3 ? '1 4' : '3 6'}" opacity=".55"/>
<g transform="translate(150 180) rotate(${emblemTurn}) scale(1.08)">${emblem}</g>
${sheen}${holo}
<rect y="300" width="300" height="100" fill="url(#band)"/>
<line x1="34" y1="328" x2="266" y2="328" stroke="url(#fr)" stroke-width="1" opacity=".6"/>
<text x="34" y="368" font-family="${SERIF}" font-weight="700" font-size="28" fill="${c.light}" letter-spacing="1">#${esc(id)}</text>
<text x="266" y="370" text-anchor="end" font-family="${SERIF}" font-weight="900" font-size="${priceSize}" fill="${fin.key === 'holo' ? 'url(#fr)' : fin.tier ? fin.ink : c.light}" stroke="${c.dark}" stroke-width=".8">${esc(priceText)}</text>
<text x="150" y="40" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="10" letter-spacing="3" fill="${c.light}" opacity=".8">SCRATCHTASTIC · ${esc(state.toUpperCase())}</text>
</g>
<rect x="9" y="9" width="282" height="382" rx="16" fill="none" stroke="url(#fr)" stroke-width="${fin.tier >= 3 ? 7 : 5}"/>
${innerFrame}${ornaments}
</svg>
`;
}

export function tilePath(state, id) { return `tiles/${state}/${String(id).replace(/[^0-9A-Za-z-]/g, '')}.svg`; }
