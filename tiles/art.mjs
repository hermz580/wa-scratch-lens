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
//
// LEGACY_THEMES and LEGACY_EMBLEMS are what the small square tiles (tileSVG) are drawn from for
// every state. They are frozen so South Carolina, New Mexico, North Carolina and Vermont keep their
// pictures exactly as they are. THEMES and EMBLEMS below are the Washington ticket art.
const LEGACY_THEMES = [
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
// Washington ticket themes. Order matters: the first match wins. A few names are steered on
// purpose so the picture stays generic (a team name becomes a constellation, a vehicle prize
// becomes keys and cash, a cartoon name becomes plain letter tiles).
const THEMES = [
  ['constellation', /seahawk/],
  ['treasury', /million fortune|treasury/],
  ['summit', /millionaire|summit|peak|mountain|alpine/],
  ['campfire', /s'?more|campfire|camp fire|bonfire|marshmallow/],
  ['forest', /sasquatch|bigfoot|forest|timber|evergreen|woods/],
  ['cloche', /chicken dinner|dinner|feast|banquet/],
  ['keys', /\bkeys?\b/],
  ['comet', /streak|comet/],
  ['hourglass', /for life|lifetime/],   // never a clover: a coin hourglass instead
  ['party', /^\s*20\d\d\s*$|celebrat|party|fiesta|confetti|birthday|anniversar|250th|cheers|new year/],
  ['holiday', /holiday|santa|christmas|xmas|merry|jingle|elf|noel|sleigh|reindeer|gift|present|stocking|ornament|season|festive|winter wonder|ho ho|mistle|elephant|countdown|wishes|sweater/],
  ['snow', /snow|ice|frozen|frost|chill|cool|blizzard|polar|winter|arctic/],
  ['fire', /fire|hot|blaze|sizzl|burn|flame|inferno|heat|scorch|red hot|spicy|chili/],
  ['bolt', /frenzy|blitz|bolt|electric|thunder|storm|power|blast|boom|dynamite|wild|rush|surge|zap|turbo/],
  ['potion', /potion|magic|spell|wizard|witch|brew|elixir/],
  ['gem', /diamond|gem|jewel|emerald|ruby|sapphire|crystal|platinum|dazzl|sparkl|bling|pearl/],
  ['seven', /\b7s?\b|seven|777/],
  ['word', /crossword|cashword|word|letter|scrabble|cube/],
  ['bag', /moneybag|money bag|\bbags?\b|sack|stash|monster/],
  ['multi', /multiplier|\bx\s?\d+|\d+\s?x\b|times|doubler|double|triple|tic tac|extra play|\bx\b/],
  ['bingo', /bingo|slingo|keno|loteria|pixel/],
  ['cards', /poker|card|blackjack|21\b|ace|deck|hand/],
  ['clover', /lucky|luck|clover|shamrock|irish|fortune|charm|horseshoe|for the green/],
  ['vault', /heist|vault|safe|bank|robber|locker/],
  ['chest', /treasure|chest|pirate|booty|loot|doubloon/],
  ['crown', /king|queen|royal|crown|regal|supreme|majest|emperor|prince|throne/],
  ['shield', /america|usa|liberty|freedom|eagle|patriot|red white|independence/],
  ['star', /star|galaxy|cosmic|space|rocket|astro|lunar|moon|planet|orbit|meteor/],
  ['wheel', /wheel|spin|show|game show|price is|carnival|arcade/],
  ['heart', /heart|love|valentine|sweet|cupid|romance/],
  ['fruit', /cherry|cherries|fruit|lemon|berry|peach|melon|grape/],
  ['bars', /gold|golden|nugget|bullion|ingot/],
  ['trophy', /million|jackpot|mega|max|extreme|xtreme|huge|giant|ultimate|grand|big|champion|winner/],
  ['cash', /cash|money|dollar|buck|payout|pay|rich|riches|\$|bill|stack|green|bank|wealth|profit|instant/],
  ['dice', /dice|roll|craps|casino|vegas/],
];
const GENERIC = ['coins', 'cash', 'gem', 'star', 'crown', 'trophy', 'clover', 'bars', 'rosette', 'compass', 'prism', 'constellation', 'bolt', 'vault', 'party'];
const ABSTRACT = ['rosette', 'compass', 'prism', 'constellation'];

function pickTheme(themes, { state, name, cost, top }, rand) {
  // North Carolina's games are listed by number and price only, so the name is never read there.
  if (state !== 'nc') {
    const text = String(name || '').toLowerCase();
    for (const [key, pattern] of themes) if (pattern.test(text)) return key;
  }
  // No theme word: pick from generic ideas, nudged by the price and the top prize.
  if ((top || 0) >= 1e6 && rand() < .45) return rand.pick(['trophy', 'crown', 'vault', 'bars']);
  if (cost >= 30 && rand() < .35) return rand.pick(['gem', 'crown', 'prism']);
  if (cost <= 2 && rand() < .35) return rand.pick(['clover', 'coins', 'star']);
  return rand() < .4 ? rand.pick(ABSTRACT) : rand.pick(GENERIC);
}
// Washington ticket art.
export function themeFor(game, rand) { return pickTheme(THEMES, game, rand); }
// The square tiles every state uses (kept as they were).
function legacyThemeFor(game, rand) { return pickTheme(LEGACY_THEMES, game, rand); }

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
const LEGACY_EMBLEMS = {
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
  potion(c, R) {
    const bubbles = Array.from({ length: 6 }, () => `<circle cx="${r1(R.range(-22, 22))}" cy="${r1(R.range(-4, 40))}" r="${r1(R.range(2, 6))}" fill="#fff" opacity=".55"/>`).join('');
    return `<g filter="url(#glow)"><circle cy="22" r="46" fill="${c.glow}" opacity=".45"/></g>
<path d="M-14,-58 L14,-58 L14,-24 C44,-12 56,16 48,40 C40,62 20,70 0,70 C-20,70 -40,62 -48,40 C-56,16 -44,-12 -14,-24 Z" fill="#ffffff" opacity=".18" stroke="url(#mt)" stroke-width="3"/>
<path d="M-46,24 C-30,14 30,34 46,20 C48,44 32,66 0,66 C-32,66 -48,48 -46,24 Z" fill="url(#em)"/>${bubbles}
<rect x="-18" y="-70" width="36" height="14" rx="4" fill="url(#mt)"/><path d="M-30,-4 C-40,10 -42,30 -34,44" fill="none" stroke="#fff" stroke-width="4" opacity=".5" stroke-linecap="round"/>
<path d="${starPath(36, -44, 9, 3, 4)}" fill="#fff"/><path d="${starPath(-40, -34, 6, 2, 4)}" fill="#fff" opacity=".8"/>`;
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

// ---------------------------------------------------------------- Washington ticket emblems
// Richer, layered heroes for the ticket art: each object gets a soft dark outline, a thin warm
// rim light along its top-left edge and inner detail, so it still reads as a clear silhouette at
// 150px. Symbols are drawn as shapes, never as font glyphs. Anything a game's name asks for
// (a numeral on a gem, a multiplier badge) is drawn from the name's words; the name itself never is.
const RIM = '#fff6d0', INK = '#040407';
const kid = s => 'k' + hash(s).toString(36);
const C = (x, y, r) => `M${r1(x - r)},${r1(y)}a${r1(r)},${r1(r)} 0 1 0 ${r1(2 * r)},0a${r1(r)},${r1(r)} 0 1 0 ${r1(-2 * r)},0Z`;
const E = (x, y, rx, ry) => `M${r1(x - rx)},${r1(y)}a${r1(rx)},${r1(ry)} 0 1 0 ${r1(2 * rx)},0a${r1(rx)},${r1(ry)} 0 1 0 ${r1(-2 * rx)},0Z`;
const RR = (x, y, w, h, r) => `M${r1(x + r)},${r1(y)}h${r1(w - 2 * r)}a${r},${r} 0 0 1 ${r},${r}v${r1(h - 2 * r)}a${r},${r} 0 0 1 ${-r},${r}h${r1(2 * r - w)}a${r},${r} 0 0 1 ${-r},${-r}v${r1(2 * r - h)}a${r},${r} 0 0 1 ${r},${-r}Z`;
const P = pts => 'M' + pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join('L') + 'Z';
// soft dark outline, the fill, and the rim light on the top-left edge
function lit(d, fill, o = 4, rim = 1.6) {
  // the shape is written once (inside its clip path) and reused, which keeps each card small
  const id = kid(d);
  return `<clipPath id="${id}"><path id="${id}d" d="${d}"/></clipPath>` +
    (o ? `<use href="#${id}d" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="${o}" stroke-linejoin="round"/>` : '') +
    `<use href="#${id}d" fill="${fill}"/>` +
    (rim ? `<g clip-path="url(#${id})"><use href="#${id}d" transform="translate(${rim} ${rim})" fill="none" stroke="${RIM}" stroke-width="1.5" opacity=".9"/></g>` : '');
}
// a cheap rim light for a rounded rectangle: just its left and top edges
const rimRect = (x, y, w, h, r) => `<path d="M${r1(x + 1)},${r1(y + h - r)} V${r1(y + r)} Q${r1(x + 1)},${r1(y + 1)} ${r1(x + r)},${r1(y + 1)} H${r1(x + w - r)}" fill="none" stroke="${RIM}" stroke-width="1.2" opacity=".85"/>`;
// rim light along a circle's top-left quarter
const rimArc = r => { const [x1, y1] = polar(r - 1, 165), [x2, y2] = polar(r - 1, 285); return `<path d="M${x1},${y1} A${r1(r - 1)},${r1(r - 1)} 0 0 1 ${x2},${y2}" fill="none" stroke="${RIM}" stroke-width="1.5" opacity=".9"/>`; };
const glint = (x, y, s, o = 1) => `<path d="${starPath(r1(x), r1(y), s, r1(s * .24), 4)}" fill="#fff" opacity="${o}"/>`;
// a soft light behind something: a radial fade, so it looks right even where blur filters are ignored
const bloom = (x, y, r, col, o = .5) => { const id = 'bl' + kid(col + o); return `<radialGradient id="${id}"><stop offset="0" stop-color="${col}" stop-opacity="${o}"/><stop offset=".45" stop-color="${col}" stop-opacity="${r1(o * .55)}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient><circle cx="${x}" cy="${y}" r="${r1(r * 1.35)}" fill="url(#${id})"/>`; };
function crossPts(s, t, rot) {
  const p = [[t, -s], [t, -t], [s, -t], [s, t], [t, t], [t, s], [-t, s], [-t, t], [-s, t], [-s, -t], [-t, -t], [-t, -s]];
  const a = rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  return p.map(([x, y]) => [x * ca - y * sa, x * sa + y * ca]);
}
const timesD = (x, y, s) => P(crossPts(s, s * .26, 45).map(([a, b]) => [a + x, b + y]));
const plusD = (x, y, s) => P(crossPts(s, s * .3, 0).map(([a, b]) => [a + x, b + y]));
// how many times a multiplier game multiplies, from its name's words
function multOf(g) {
  const name = String(g.name || '');
  if (g.state === 'nc') return '';
  const m = name.match(/(?:x\s?(\d+))|(?:(\d+)\s?(?:x|times)\b)/i);
  return m ? (m[1] || m[2]) : /tripler|triple|trio/i.test(name) ? '3' : /doubler|double/i.test(name) ? '2' : '';
}
// a gold coin seen face on, with its edge showing
function coin(x, y, r, mark = 'star') {
  const t = r1(r * .15);
  const face = mark === '$' ? `<text y="${r1(r * .36)}" text-anchor="middle" font-family="${SERIF}" font-weight="900" font-size="${r1(r * 1.05)}" fill="#a8761c">$</text>`
    : `<path d="${starPath(0, 0, r * .52, r * .16, 4)}" fill="#a8761c"/><path d="${starPath(-.6, -.6, r * .46, r * .13, 4)}" fill="#ffe9a0" opacity=".6"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)})"><path d="${C(t, t * .5, r)}" fill="#8a5a12" stroke="${INK}" stroke-opacity=".55" stroke-width="3"/><circle r="${r}" fill="url(#coin)"/>${rimArc(r)}` +
    `<circle r="${r1(r * .8)}" fill="none" stroke="#b07d1e" stroke-width="${r1(Math.max(.8, r * .07))}"/>${face}</g>`;
}
// a stack of coins seen from the side
function stack(x, y, n, rx) {
  const ry = r1(rx * .34), h = 5.5, top = r1(-(n - 1) * h);
  let edges = '', shine = '';
  for (let i = 0; i < n; i++) { const yy = r1(-i * h); edges += `M${-rx},${r1(yy + h)}a${rx},${ry} 0 0 0 ${2 * rx},0`; shine += `M${-rx},${r1(yy + h * .55)}a${rx},${ry} 0 0 0 ${2 * rx},0`; }
  const body = `M${-rx},${top} V${h} a${rx},${ry} 0 0 0 ${2 * rx},0 V${top} Z`;
  return `<g transform="translate(${x} ${y})"><path d="${body}" fill="#b8862b" stroke="${INK}" stroke-opacity=".55" stroke-width="4" stroke-linejoin="round"/><path d="${body}" fill="#c3902d"/><path d="${edges}" fill="none" stroke="#7a5410" stroke-width=".9" opacity=".7"/><path d="${shine}" fill="none" stroke="#ffe08a" stroke-width=".7" opacity=".6"/>${lit(E(0, top, rx, ry), 'url(#coin)', 0, 1)}<ellipse cy="${top}" rx="${r1(rx * .62)}" ry="${r1(ry * .6)}" fill="none" stroke="#b07d1e" stroke-width=".9"/></g>`;
}
// a flat banknote (original design: guilloche ring, four-point star, no portrait, no country)
function note(w, h, fill = '#3f9a6a', ink = '#d9f5e4') {
  const x = -w / 2, y = -h / 2;
  return `${lit(RR(x, y, w, h, 4), fill, 3, 0)}${rimRect(x, y, w, h, 4)}<rect x="${r1(x + 5)}" y="${r1(y + 5)}" width="${w - 10}" height="${h - 10}" rx="3" fill="none" stroke="${ink}" stroke-width="1" stroke-dasharray="3 1.6" opacity=".7"/>` +
    `<circle r="${r1(h * .3)}" fill="none" stroke="${ink}" stroke-width="1.2" opacity=".85"/><circle r="${r1(h * .22)}" fill="${INK}" opacity=".18"/>` +
    `<path d="${starPath(0, 0, h * .2, h * .07, 4)}" fill="${ink}"/><circle cx="${r1(x + h * .4)}" cy="0" r="${r1(h * .12)}" fill="none" stroke="${ink}" opacity=".6"/><circle cx="${r1(-x - h * .4)}" cy="0" r="${r1(h * .12)}" fill="none" stroke="${ink}" opacity=".6"/>`;
}
// card-suit shapes, drawn (never typed)
const SUIT = {
  heart: (x, y, s) => `M${r1(x)},${r1(y + s)} C${r1(x - s * 1.6)},${r1(y)} ${r1(x - s * .9)},${r1(y - s * 1.3)} ${r1(x)},${r1(y - s * .45)} C${r1(x + s * .9)},${r1(y - s * 1.3)} ${r1(x + s * 1.6)},${r1(y)} ${r1(x)},${r1(y + s)}Z`,
  diamond: (x, y, s) => P([[x, y - s * 1.15], [x + s * .8, y], [x, y + s * 1.15], [x - s * .8, y]]),
  spade: (x, y, s) => `M${r1(x)},${r1(y - s)} C${r1(x + s * 1.6)},${r1(y)} ${r1(x + s * .9)},${r1(y + s * 1.2)} ${r1(x + s * .1)},${r1(y + s * .5)} L${r1(x + s * .4)},${r1(y + s * 1.1)} L${r1(x - s * .4)},${r1(y + s * 1.1)} L${r1(x - s * .1)},${r1(y + s * .5)} C${r1(x - s * .9)},${r1(y + s * 1.2)} ${r1(x - s * 1.6)},${r1(y)} ${r1(x)},${r1(y - s)}Z`,
  club: (x, y, s) => `${C(x, y - s * .5, s * .48)}${C(x - s * .55, y + s * .18, s * .48)}${C(x + s * .55, y + s * .18, s * .48)}M${r1(x - s * .14)},${r1(y)} L${r1(x - s * .4)},${r1(y + s * 1.1)} L${r1(x + s * .4)},${r1(y + s * 1.1)} L${r1(x + s * .14)},${r1(y)}Z`,
};
const flame = (k = 1, cols = ['#ff5a1f', '#ff9a2b', '#ffd24a', '#fff6c8']) => {
  const layers = [
    'M0,60 C-50,58 -58,10 -30,-20 C-30,2 -18,8 -12,4 C-26,-28 -6,-58 12,-72 C8,-40 42,-28 46,8 C52,42 30,60 0,60Z',
    'M0,58 C-34,56 -38,22 -18,2 C-15,16 -6,20 0,16 C-8,-6 6,-30 18,-40 C18,-18 36,-4 34,22 C32,44 20,58 0,58Z',
    'M2,57 C-18,54 -20,34 -8,22 C-4,32 4,34 9,28 C7,16 13,7 20,2 C25,18 28,30 24,42 C20,52 12,57 2,57Z',
    'M3,56 C-6,54 -8,44 -2,38 C1,43 5,44 8,40 C9,46 12,50 9,53 C7,55 5,56 3,56Z',
  ];
  return `<g transform="scale(${k})">${lit(layers[0], cols[0], 4)}${layers.slice(1).map((d, i) => `<path d="${d}" fill="${cols[i + 1]}"/>`).join('')}</g>`;
};
// the Harpstar four-point star as a small gold shape
const hstar = (x, y, s, fill = 'url(#mt)') => lit(starPath(x, y, s, s * .3, 4), fill, 2.5, s >= 10 ? 1 : 0);

// a theme's second look: 0 or 1, from the game number
const pickBy = (key, n) => Math.floor(rng(hash(key))() * n);
const variantOf = (theme, id) => pickBy(`${theme}:look:${id}`, 2);
// a small fan of gold lotus petals (s = -1 mirrors it)
const lotusFan = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s} 1)">${[-44, -16, 12].map(a => `<g transform="rotate(${a})">${lit('M0,0 C-8,-10 -7,-26 0,-36 C7,-26 8,-10 0,0Z', 'url(#mt)', 2.5, 0)}<path d="M0,-4 V-28" stroke="#fff6d0" stroke-width=".8" opacity=".6"/></g>`).join('')}</g>`;
// Harpstar glyphs for picture cards, drawn about 44px across. Original shapes only: none is a
// traditional card figure, and none is a religious symbol.
const spiralD = (() => { let d = ''; for (let i = 0; i <= 44; i++) { const t = i / 44 * Math.PI * 4.2, r = 2 + i * .42; d += `${i ? 'L' : 'M'}${r1(r * Math.cos(t))},${r1(r * Math.sin(t))}`; } return d; })();
const GLYPH = {
  lotus: f => lit('M0,-21 C8,-12 8,3 0,11 C-8,3 -8,-12 0,-21Z M-2,11 C-10,7 -19,0 -21,-11 C-12,-9 -5,-2 -2,11Z M2,11 C10,7 19,0 21,-11 C12,-9 5,-2 2,11Z M-17,15 H17 L13,20 H-13Z', f, 2.5, 1),
  harp: f => { const d = 'M-12,20 V-17 C-6,-26 4,-10 15,-19 L-7,20 Z'; return `<path d="${d}" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="7" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${f}" stroke-width="4" stroke-linejoin="round"/><path d="M-7,-18 V18 M-2,-17 V9 M3,-14 V0 M8,-14 V-8" stroke="${f}" stroke-width="1.3"/>`; },
  star4: f => lit(starPath(0, 0, 22, 6, 4), f, 2.5, 1),
  pyramid: f => lit(P([[-21, 18], [-21, 10], [-14, 10], [-14, 2], [-7, 2], [-7, -6], [-2, -6], [-2, -14], [2, -14], [2, -6], [7, -6], [7, 2], [14, 2], [14, 10], [21, 10], [21, 18]]), f, 2.5, 1) + `<path d="${starPath(0, -21, 5, 1.4, 4)}" fill="${f}"/>`,
  spiral: f => `<path d="${spiralD}" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="6.5" stroke-linecap="round"/><path d="${spiralD}" fill="none" stroke="${f}" stroke-width="3.6" stroke-linecap="round"/>`,
  chevron: f => lit([-12, 0, 12].map(y => `M-18,${y - 8} L0,${y + 2} L18,${y - 8} L18,${y - 2} L0,${y + 8} L-18,${y - 2}Z`).join(''), f, 2.5, 1),
  crown: f => lit('M-18,8 L-21,-12 L-9,-2 L0,-18 L9,-2 L21,-12 L18,8 Z M-19,10 H19 V17 H-19Z', f, 2.5, 1),
  gem: f => lit('M-18,-6 L-10,-16 L10,-16 L18,-6 L0,18 Z', f, 2.5, 1) + `<path d="M-18,-6 H18 M-10,-16 L-5,-6 L0,18 L5,-6 L10,-16" fill="none" stroke="#fff6d0" stroke-width="1" opacity=".7"/>`,
};

// Loteria, bingo and slingo looks. A Loteria game never gets a board with markers or a
// traditional figure: it gets one of six card scenes with Harpstar glyphs. Each game also gets
// one of seven palettes, so games that share a scene still look different.
const BINGO_PALS = [
  { sky: ['#03201e', '#138078'], hi: '#ffe14d', cards: ['#0f5a52', '#13706a', '#0c4a52', '#1a6a7a'], balls: ['#f2c14e', '#c8263a', '#e9e4d4', '#ff9a2b'] },
  { sky: ['#0c0618', '#3a1d6a'], hi: '#f2c14e', cards: ['#3a1d6a', '#4a2a8a', '#2a1450', '#5a3aa0'], balls: ['#1AB8A0', '#f2c14e', '#e9e4d4', '#ff9a2b'] },
  { sky: ['#2a1004', '#a8501c'], hi: '#ffe14d', cards: ['#7a2e10', '#9a4214', '#5a2008', '#3a1a08'], balls: ['#1AB8A0', '#fff3c4', '#c8263a', '#f2c14e'] },
  { sky: ['#04140f', '#1a6a50'], hi: '#f2c14e', cards: ['#14583f', '#1f7a5a', '#0f3d30', '#2a8a6a'], balls: ['#f2c14e', '#c8263a', '#e9e4d4', '#7a3ce0'] },
  { sky: ['#060a24', '#24307a'], hi: '#ffd34d', cards: ['#1c2a6a', '#2a3a8a', '#141e50', '#3a4aa0'], balls: ['#f2c14e', '#1AB8A0', '#e9e4d4', '#c8263a'] },
  { sky: ['#1c040a', '#6a1428'], hi: '#ffd34d', cards: ['#6a1428', '#8a2034', '#4a0c1c', '#3a0814'], balls: ['#f2c14e', '#1AB8A0', '#e9e4d4', '#ff9a2b'] },
  { sky: ['#0a0704', '#5a3a10'], hi: '#ffe08a', cards: ['#3a2410', '#5a3a14', '#2a1808', '#14583f'], balls: ['#1AB8A0', '#f2c14e', '#e9e4d4', '#c8263a'] },
];
const LOTERIA_LAYS = ['fan', 'arch', 'row', 'ring', 'deck', 'cage'];
const BINGO_LAYS = ['cage', 'daub', 'rack', 'reel'];
const BINGO_BACK = { fan: 'fiesta', arch: 'papel', row: 'kemetic', ring: 'ceiling', deck: 'dusk', cage: 'arena', daub: 'glowfield', rack: 'fiesta', reel: 'stage', pixel: 'pixels' };
function bingoLook(g) {
  const name = String(g.name || '').toLowerCase(), id = String(g.id ?? '');
  const lays = /pixel/.test(name) ? ['pixel'] : /loteria/.test(name) ? LOTERIA_LAYS : BINGO_LAYS;
  const lay = lays[pickBy(`bingo-look:19153:${id}`, lays.length)];
  return { lay, back: BINGO_BACK[lay], ...BINGO_PALS[pickBy(`bingo-pal:19153:${id}`, BINGO_PALS.length)] };
}

const WA_EMBLEMS = {
  coins(c, R) {
    return `${bloom(0, 4, 50, '#ffd34d', .35)}${stack(-46, 34, 7, 22)}${stack(48, 38, 4, 20)}${stack(-14, 46, 3, 18)}
${coin(6, -4, 44)}<path d="M-22,-34 A40,40 0 0 1 20,-42" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45"/>
${glint(36, -42, 9)}${glint(-40, -30, 6, .8)}`;
  },
  cash(c, R, g) {
    // a banded brick of bills, seen from above at an angle
    const M = (x, y) => [r1(.74 * x + .62 * y), r1(-.26 * x + .42 * y - 14)];
    const H = 26, mx = `matrix(.74 -.26 .62 .42 0 -14)`;
    const p1 = M(-50, -24), p2 = M(50, -24), p3 = M(50, 24), p4 = M(-50, 24);
    const dn = ([x, y]) => [x, y + H];
    const left = P([p1, p4, dn(p4), dn(p1)]), right = P([p4, p3, dn(p3), dn(p4)]);
    let edges = '';
    for (let i = 3; i < H; i += 3) edges += `<path d="M${p1[0]},${p1[1] + i} L${p4[0]},${p4[1] + i} L${p3[0]},${p3[1] + i}" fill="none" stroke="#2f6e4c" stroke-width=".8" opacity=".55"/>`;
    const b1 = M(-9, 24), b2 = M(9, 24);
    const band = `<path d="${P([b1, b2, dn(b2), dn(b1)])}" fill="url(#mt)"/><g transform="${mx}"><rect x="-9" y="-24" width="18" height="48" fill="url(#mt)"/><rect x="-9" y="-24" width="18" height="48" fill="none" stroke="#7a5410" stroke-width="1"/></g>`;
    const fan = [-26, -10, 8].map((rot, i) => `<g transform="translate(${-14 + i * 16} ${-34 + i * 3}) rotate(${rot + R.range(-3, 3)})">${note(84, 40, i === 1 ? '#4aab78' : '#3a8f62')}</g>`).join('');
    return `${bloom(0, -6, 60, '#ffd34d', .3)}${fan}
<path d="${P([p1, p2, p3, dn(p3), dn(p4), dn(p1)])}" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="4" stroke-linejoin="round"/>
<path d="${left}" fill="#e3f1e2"/><path d="${right}" fill="#cfe6d2"/>${edges}
${lit(P([p1, p2, p3, p4]), '#46a674', 0)}<g transform="${mx}"><rect x="-44" y="-19" width="88" height="38" rx="2" fill="none" stroke="#d9f5e4" stroke-width="1.2" stroke-dasharray="3 1.6" opacity=".75"/><circle r="11" fill="none" stroke="#d9f5e4" stroke-width="1.4"/><path d="${starPath(0, 0, 8, 2.6, 4)}" fill="#d9f5e4"/></g>
${band}${coin(-54, 44, 13)}${coin(58, 40, 11)}${glint(50, -40, 8)}`;
  },
  bag(c, R, g) {
    const name = String(g.name || '').toLowerCase();
    const sack = 'M-20,-36 C-70,-8 -66,58 0,58 C66,58 70,-8 20,-36 Z';
    const neck = 'M-20,-36 C-32,-52 -24,-62 -8,-54 C-2,-64 8,-64 12,-54 C26,-62 34,-50 20,-36 Z';
    let face = `<g transform="translate(0 16)"><circle r="23" fill="#7a5410" opacity=".35"/><circle r="21" fill="none" stroke="url(#mt)" stroke-width="2.5"/><text y="12" text-anchor="middle" font-family="${SERIF}" font-weight="900" font-size="34" fill="url(#mt)" stroke="${INK}" stroke-width="1" stroke-opacity=".6">$</text></g>`;
    if (/monster/.test(name)) {
      // a friendly bag with gold-stitched smiling eyes and a stitched grin: embroidery, not a cartoon
      const stitch = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="${INK}" stroke-opacity=".45" stroke-width="${w + 2}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="url(#mt)" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="4 2.2"/>`;
      face = `${stitch('M-30,6 Q-19,-8 -8,6')}${stitch('M8,6 Q19,-8 30,6')}${stitch('M-18,24 Q0,40 18,24', 2.4)}
<circle cx="-30" cy="18" r="6" fill="#ffd34d" opacity=".22"/><circle cx="30" cy="18" r="6" fill="#ffd34d" opacity=".22"/>${hstar(0, -20, 7)}`;
    }
    let badge = '';
    if (/multipl/.test(name)) {
      // a gold multiplier medallion hung from the tie on a short cord
      badge = `<path d="M18,-38 C34,-30 40,-20 42,-8" fill="none" stroke="url(#mt)" stroke-width="2"/><g transform="translate(50 8) rotate(10) scale(1.3)">${lit(burstPath(0, 0, 24, 20, 18), 'url(#mt)', 3)}<circle r="16" fill="url(#coin)"/><circle r="13" fill="none" stroke="#a8761c" stroke-width="1" stroke-dasharray="1.4 1.8"/>
<path d="${timesD(1, 1, 9)}" fill="#fff6d0" opacity=".7"/><path d="${timesD(0, 0, 9)}" fill="#7a5410"/></g>`;
    }
    return `${bloom(0, 10, 56, '#ffd34d', .3)}${lit(sack, 'url(#em)', 4)}
<path d="M-38,-6 C-50,14 -48,38 -34,50" fill="none" stroke="#fff" stroke-width="4" opacity=".3" stroke-linecap="round"/>
<path d="M30,-14 C40,6 42,26 36,44 M-4,40 C6,46 18,46 28,40" fill="none" stroke="${INK}" stroke-width="2" opacity=".25" stroke-linecap="round"/>
<path d="M44,-6 C56,14 56,36 44,52" fill="none" stroke="#fff6d0" stroke-width="2" opacity=".55" stroke-linecap="round"/>
${lit(neck, 'url(#em)', 3)}${lit(RR(-25, -41, 50, 9, 4), 'url(#mt)', 3, 1)}<path d="M18,-38 C30,-34 34,-24 30,-16" fill="none" stroke="url(#mt)" stroke-width="3" stroke-linecap="round"/>
${face}${badge}${coin(-50, 50, 12)}${coin(48, 54, 10)}${glint(-46, -40, 8)}`;
  },
  bars(c) {
    const bar = (x, y) => `<g transform="translate(${x} ${y})">${lit('M-30,10 L-22,-10 L22,-10 L30,10 Z', 'url(#mt)', 3.5, 0)}<path d="M-29,9 L-21.5,-9 H21" fill="none" stroke="${RIM}" stroke-width="1.3"/><path d="M-22,-10 L22,-10 L18,-4 L-18,-4 Z" fill="#fff" opacity=".4"/><path d="M-30,10 L30,10 L27,4 L-27,4Z" fill="#7a5410" opacity=".35"/><path d="${starPath(0, 2, 4, 1.3, 4)}" fill="#7a5410" opacity=".6"/></g>`;
    return bloom(0, 10, 56, '#ffd34d', .35) + bar(-31, 40) + bar(31, 40) + bar(0, 20) + bar(-31, 4) + bar(31, 4) + bar(0, -16) + bar(-15.5, -36) + bar(15.5, -36) + glint(40, -44, 10) + glint(-46, -24, 7);
  },
  gem(c, R, g) {
    // a cut gem. Never a numeral on it: a "9s" or "8s" game gets that many small gems instead
    const name = String(g.name || '').toLowerCase();
    const count = Number((name.match(/\b([2-9])s\b/) || [])[1] || 0);
    const pal = /emerald/.test(name) ? ['#c8ffe0', '#1fbf74', '#0b5a35'] : /ruby/.test(name) ? ['#ffd0d8', '#e0284a', '#6a0a1c'] : /diamond/.test(name) ? ['#ffffff', '#bfe8ff', '#5a8ab8'] : null;
    const gid = pal ? `gem-${pal[1].slice(1)}` : '';
    const fill = pal ? `url(#${gid})` : 'url(#em)';
    const defs = pal ? `<linearGradient id="${gid}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset=".5" stop-color="${pal[1]}"/><stop offset="1" stop-color="${pal[2]}"/></linearGradient>` : '';
    const out = 'M-64,-16 L-38,-46 L38,-46 L64,-16 L0,60 Z';
    const facets = `<path d="M-38,-46 L-22,-16 L-64,-16Z M0,-46 L22,-16 L-22,-16Z M38,-46 L64,-16 L22,-16Z" fill="#fff" opacity=".28"/>
<path d="M-22,-16 L0,-46 L22,-16Z" fill="#fff" opacity=".12"/><path d="M-64,-16 L-22,-16 L0,60Z" fill="#fff" opacity=".2"/><path d="M22,-16 L64,-16 L0,60Z" fill="${INK}" opacity=".32"/><path d="M-22,-16 L22,-16 L0,60Z" fill="${INK}" opacity=".1"/>
<path d="M-64,-16 L64,-16 M-38,-46 L-22,-16 L0,-46 L22,-16 L38,-46 M-22,-16 L0,60 L22,-16 M-64,-16 L0,60 L64,-16" fill="none" stroke="#fff" stroke-width="1" opacity=".55"/>`;
    const stone = `${lit(out, fill, 4)}${facets}${glint(50, -50, 13)}${glint(-56, 30, 8, .85)}${glint(-20, -36, 5, .9)}<path d="M-58,-18 L-38,-42" stroke="#fff" stroke-width="2.5" opacity=".7" stroke-linecap="round"/>`;
    if (g.plain) return `${defs}${bloom(0, 0, 60, pal ? pal[1] : c.glow, .5)}${stone}`;
    const small = (x, y, s) => `<g transform="translate(${r1(x)} ${r1(y)}) scale(${s})">${lit('M-12,-3 L-7,-9 L7,-9 L12,-3 L0,12 Z', fill, 2.5, 0)}<path d="M-12,-3 H12 M-7,-9 L-3,-3 L0,12 L3,-3 L7,-9" fill="none" stroke="#fff" stroke-width=".8" opacity=".6"/></g>`;
    let extra = '';
    if (count) {
      if (variantOf('gem', g.id)) {
        // a necklace of small gems draped in front, on a gold chain
        let chain = 'M-86,-30', beads = '';
        for (let i = 0; i <= count + 1; i++) {
          const t = i / (count + 1), x = -86 + 172 * t, y = -30 + 112 * 4 * t * (1 - t) * .82;
          chain += ` L${r1(x)},${r1(y)}`;
          if (i > 0 && i <= count) beads += small(x, y, .78);
        }
        extra = `<path d="${chain}" fill="none" stroke="${INK}" stroke-opacity=".5" stroke-width="4"/><path d="${chain}" fill="none" stroke="url(#mt)" stroke-width="2" stroke-dasharray="3 1.4"/>${beads}`;
      } else {
        // a crown-shaped arc of small gems above the stone
        for (let i = 0; i < count; i++) { const [x, y] = polar(86, 196 + i * 148 / (count - 1)); extra += small(x, y + 16, i % 2 ? .62 : .8); }
      }
      return `${defs}${bloom(0, 0, 64, pal ? pal[1] : c.glow, .5)}${lit(E(0, 64, 70, 9), 'url(#mt)', 3, 1)}${stone}${extra}`;
    }
    // no count: the stone throws beams of light
    let beams = '';
    [['#fff6d0', -150], ['#7fe0d0', -118], ['#ffe14d', -62], ['#ffffff', -30]].forEach(([col, a]) => { const [x1, y1] = polar(150, a - 4), [x2, y2] = polar(150, a + 4); beams += `<path d="M0,10 L${x1},${y1} L${x2},${y2}Z" fill="${col}" opacity=".22"/>`; });
    return `${defs}${beams}${bloom(0, 0, 66, pal ? pal[1] : c.glow, .55)}${stone}${glint(-70, -40, 7, .9)}${glint(72, 20, 6, .85)}`;
  },
  seven(c, R, g) {
    // seven Harpstar stars around a gold coin. The numeral itself is never drawn
    if (variantOf('seven', g.id)) {
      // an arc of seven stars over a coin standing on a stepped plinth
      let stars = '';
      for (let i = 0; i < 7; i++) { const [x, y] = polar(84, 198 + i * 24); stars += hstar(x, y + 12, i === 3 ? 15 : i % 2 ? 10 : 12.5); }
      const plinth = P([[-64, 66], [-64, 56], [-48, 56], [-48, 46], [-32, 46], [-32, 38], [32, 38], [32, 46], [48, 46], [48, 56], [64, 56], [64, 66]]);
      return `${bloom(0, 0, 62, '#ffe08a', .45)}${lit(plinth, 'url(#mt)', 4)}<path d="M0,38 L32,38 L32,46 L48,46 L48,56 L64,56 L64,66 L0,66Z" fill="#7a5410" opacity=".25"/>${coin(0, -2, 40)}${stars}`;
    }
    // a ring of seven stars, alternating sizes, around a big coin
    let ring = '', lines = '';
    for (let i = 0; i < 7; i++) {
      const a = -90 + i * 360 / 7, [x, y] = polar(70, a), [lx, ly] = polar(50, a);
      lines += `M${lx},${ly}L${x},${y}`;
      ring += i % 2 ? hstar(x, y, 9) : hstar(x, y, 13);
    }
    return `${bloom(0, 0, 66, c.glow, .45)}<circle r="70" fill="none" stroke="url(#mt)" stroke-width="1.4" stroke-dasharray="2 4" opacity=".8"/><path d="${lines}" stroke="#fff6d0" stroke-width="1" opacity=".5"/>${coin(0, 0, 44)}${ring}${glint(-62, -58, 7, .9)}`;
  },
  multi(c, R, g) {
    const name = String(g.name || '').toLowerCase();
    const n = multOf(g), plus = /extra play|plus/.test(name);
    if (plus) {
      // a gold play disc with a little "+1" tag, in front of two fanned mini tickets
      const mini = (rot, x, col) => `<g transform="translate(${x} -6) rotate(${rot})">${lit(RR(-28, -40, 56, 80, 5), col, 4)}<path d="M-24,-36 H24" stroke="#fff6d0" stroke-width="1.6" stroke-dasharray="1.6 2.4" opacity=".8"/>
<rect x="-20" y="4" width="40" height="22" rx="3" fill="url(#sl)" stroke="${INK}" stroke-opacity=".4"/>${glint(-6, 15, 5, .9)}<path d="${starPath(0, -16, 9, 2.6, 4)}" fill="url(#mt)"/></g>`;
      return `${bloom(0, 4, 72, c.glow, .45)}<g transform="scale(1.22)">${mini(-20, -30, '#0f5a52')}${mini(16, 30, '#14583f')}
<g transform="translate(0 18)">${lit(C(0, 0, 40), 'url(#mt)', 4)}<circle r="32" fill="#0b2a26"/><circle r="32" fill="none" stroke="#fff6d0" stroke-width="1" opacity=".5"/>${lit('M-11,-19 L21,0 L-11,19 Z', 'url(#mt)', 2.5, 1)}</g>
<g transform="translate(40 -14)">${lit(C(0, 0, 17), '#fff3c4', 3, 1)}<circle r="14" fill="none" stroke="#a8761c" stroke-width="1"/><text y="6" text-anchor="middle" font-family="${SERIF}" font-weight="900" font-size="16" fill="${INK}">+1</text></g></g>
${glint(-66, -56, 9)}${glint(66, 52, 6, .85)}`;
    }
    const disc = (k, x = 0, y = 0) => {
      const mark = n ? `<path d="${timesD(n.length > 1 ? -24 : -17, 0, 13)}" fill="#fff3c4"/><text x="${n.length > 1 ? 12 : 13}" y="${n.length > 1 ? 13 : 19}" text-anchor="middle" font-family="${SERIF}" font-weight="900" font-size="${n.length > 1 ? 36 : 52}" fill="#fff3c4" stroke="${INK}" stroke-width="1" stroke-opacity=".5">${n}</text>`
        : `<path d="${timesD(0, 0, 28)}" fill="#fff3c4"/>`;
      return `<g transform="translate(${x} ${y}) scale(${k})">${lit(burstPath(0, 0, 70, 54, 16), 'url(#mt)', 4)}<path d="${burstPath(0, 0, 60, 52, 16)}" fill="url(#em)"/>
${lit(C(0, 0, 44), INK, 0)}<circle r="44" fill="none" stroke="url(#mt)" stroke-width="4"/><circle r="37" fill="none" stroke="#fff6d0" stroke-width="1" stroke-dasharray="1.5 3.5" opacity=".7"/>${mark}</g>`;
    };
    if (/tic tac/.test(name)) {
      // a 3x3 board of drawn X and O marks with the multiplier disc over its corner
      let marks = '';
      const seq = 'XOXOXXOXO';
      for (let i = 0; i < 9; i++) {
        const x = -40 + (i % 3) * 30, y = -34 + Math.floor(i / 3) * 30;
        marks += seq[i] === 'X' ? `<path d="${timesD(x, y, 10)}" fill="#fff3c4"/>` : `<circle cx="${x}" cy="${y}" r="8.5" fill="none" stroke="url(#mt)" stroke-width="4"/>`;
      }
      return `<g transform="rotate(-8)">${lit(RR(-62, -56, 104, 104, 8), c.dark, 4)}<path d="M-25,-50 V42 M5,-50 V42 M-56,-19 H36 M-56,11 H36" stroke="url(#em)" stroke-width="3" stroke-linecap="round"/>${marks}
<path d="M-50,-34 L30,26" stroke="#ffd34d" stroke-width="3" opacity=".8" stroke-linecap="round"/></g>${disc(.56, 42, 30)}${glint(-56, -52, 8)}`;
    }
    const clover = /lucky/.test(name) ? `<g transform="translate(-50 40) rotate(-20) scale(.42)">${WA_EMBLEMS.clover(c, R, { name: '' })}</g>` : '';
    return disc(1) + clover + glint(-52, -48, 10) + glint(56, 44, 7, .85);
  },
  word(c, R, g) {
    const name = String(g.name || '').toLowerCase();
    const letters = 'SCRATCHTASTICWINLUCKYGOLDSTAR';
    const rainbow = ['#ff5a5a', '#ffa64d', '#ffd84d', '#5fd07a', '#4fb4ff', '#9a7aff', '#1AB8A0'];
    const tile = (x, y, w, col, ch, flat) => `<g transform="translate(${r1(x)} ${r1(y)})">${flat ? '' : `<rect x="0" y="2.5" width="${w}" height="${w}" rx="3" fill="${INK}" opacity=".45"/>`}<rect width="${w}" height="${w}" rx="3" fill="${col}"/>${flat ? '' : `${rimRect(0, 0, w, w, 3)}<rect x="1.5" y="${r1(w - 3)}" width="${w - 3}" height="2" rx="1" fill="${INK}" opacity=".18"/>`}` +
      `<text x="${r1(w / 2)}" y="${r1(w * .72)}" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="${r1(w * .58)}" fill="${INK}">${ch}</text></g>`;
    if (/cube/.test(name)) {
      // an isometric cube whose three faces are letter tiles
      const face = (m, tint) => { let t = ''; for (let i = 0; i < 9; i++) t += tile((i % 3) * 22, Math.floor(i / 3) * 22, 20, i % 4 === 0 ? 'url(#mt)' : tint, letters[R.int(0, letters.length - 1)], true); return `<g transform="${m}">${t}</g>`; };
      return `${bloom(0, 0, 60, c.glow, .4)}<path d="M0,-66 L57,-33 L57,33 L0,66 L-57,33 L-57,-33Z" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="5" stroke-linejoin="round"/>
${face('matrix(.866 .5 -.866 .5 0 -66)', '#f3ead2')}${face('matrix(.866 .5 0 1 -57 -33)', '#d9ccaa')}${face('matrix(.866 -.5 0 1 0 0)', '#bfae86')}${glint(52, -54, 10)}`;
    }
    let cells = '';
    const crab = /crab/.test(name), stellar = /stellar|star/.test(name), block = /color|colour|block/.test(name);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      if (R() < .18) continue;
      const hit = R() < .28;
      const fill = block ? rainbow[(row * 4 + col + R.int(0, 6)) % rainbow.length] : hit ? 'url(#mt)' : (stellar ? '#e9e4ff' : '#f3ead2');
      cells += tile(-58 + col * 29.5, -60 + row * 29.5, 26, fill, letters[R.int(0, letters.length - 1)]);
    }
    let back = '';
    if (stellar) for (let i = 0; i < 9; i++) back += glint(R.range(-74, 74), R.range(-66, 66), R.range(3, 8), R.range(.5, 1));
    let front = '';
    if (crab) {
      // an original little crab peeking over the bottom edge
      const claw = s => `<g transform="scale(${s} 1)"><path d="M30,44 C44,30 48,16 42,6" fill="none" stroke="#c2401f" stroke-width="6" stroke-linecap="round"/>${lit('M36,8 C30,-6 44,-18 56,-10 C50,-6 48,0 52,4 C58,2 62,-2 62,-8 C70,4 60,18 46,16 C40,16 36,12 36,8Z', '#ff6a3a', 3, 1)}</g>`;
      front = `<g transform="translate(0 52)">${claw(1)}${claw(-1)}${lit('M-34,30 C-34,6 34,6 34,30 Z', '#ff6a3a', 4)}<path d="M-26,26 C-16,18 16,18 26,26" fill="none" stroke="#c2401f" stroke-width="2"/>
<path d="M-10,12 L-12,-2 M10,12 L12,-2" stroke="#c2401f" stroke-width="3"/><circle cx="-12" cy="-4" r="6" fill="#fff"/><circle cx="12" cy="-4" r="6" fill="#fff"/><circle cx="-11" cy="-3" r="3" fill="#141418"/><circle cx="13" cy="-3" r="3" fill="#141418"/><path d="M-6,20 C-2,24 2,24 6,20" fill="none" stroke="#7a1a0a" stroke-width="1.6" stroke-linecap="round"/></g>`;
    }
    return `${back}<g transform="rotate(${r1(R.range(-6, 6))})">${lit(RR(-66, -68, 132, 132, 9), c.dark, 4)}<rect x="-61" y="-63" width="122" height="122" rx="6" fill="none" stroke="url(#mt)" stroke-width="1.5" opacity=".8"/>${cells}</g>${front}${glint(60, -62, 9)}`;
  },
  cards(c, R) {
    const kinds = ['spade', 'heart', 'diamond', 'club'];
    const card = (rot, k, v) => {
      const red = k === 'heart' || k === 'diamond', col = red ? '#c8263a' : '#18181f';
      return `<g transform="rotate(${rot}) translate(0 -8)">${lit(RR(-34, -50, 68, 96, 7), '#fbf7ec', 4)}<rect x="-29" y="-45" width="58" height="86" rx="4" fill="none" stroke="url(#mt)" stroke-width="1.3"/>
<text x="-22" y="-26" font-family="${SERIF}" font-weight="700" font-size="17" fill="${col}">${v}</text><path d="${SUIT[k](-17, -14, 5)}" fill="${col}"/>
${lit(SUIT[k](0, 6, 17), col, 0, 1)}</g>`;
    };
    const vals = ['A', 'K', 'Q', 'J', '10'];
    const s0 = R.int(0, 3);
    const chips = [[-50, 50, '#c8263a'], [-30, 56, '#1AB8A0'], [52, 52, '#18181f']].map(([x, y, col]) => `<g transform="translate(${x} ${y})">${lit(E(0, 0, 15, 6), col, 3, 1)}<ellipse rx="10" ry="3.8" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/></g>`).join('');
    return `${bloom(0, 0, 56, '#ffffff', .2)}${[-26, 0, 26].map((rot, i) => `<g transform="translate(${i * 6 - 6} 8)">${card(rot, kinds[(s0 + i) % 4], i === 2 ? 'A' : vals[R.int(1, 4)])}</g>`).join('')}${chips}${glint(56, -54, 9)}`;
  },
  clover(c, R, g) {
    const leaf = deg => { const [x, y] = polar(24, deg); return `<g transform="translate(${x} ${y}) rotate(${deg + 90})">${lit('M0,24 C-34,2 -30,-34 0,-16 C30,-34 34,2 0,24 Z', g.leaf || 'url(#clover-leaf)', 4)}<path d="M0,20 L0,-10 M0,6 L-10,-6 M0,6 L10,-6" stroke="#fff" stroke-width="1.2" opacity=".45" fill="none"/></g>`; };
    const bolt = /struck|bolt|storm/.test(String(g.name || '').toLowerCase())
      ? `<g transform="translate(46 -40) rotate(14) scale(.5)">${lit('M14,-76 L-40,8 L-6,8 L-20,76 L42,-12 L6,-12 Z', 'url(#mt)', 5)}</g>` : '';
    return `<linearGradient id="clover-leaf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ff0a0"/><stop offset=".55" stop-color="#2fb456"/><stop offset="1" stop-color="#14703a"/></linearGradient>${bloom(0, 0, 56, c.glow, .4)}${bolt}<path d="M4,18 C14,42 10,58 26,70" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="10" stroke-linecap="round"/>
<path d="M4,18 C14,42 10,58 26,70" fill="none" stroke="#2fb456" stroke-width="6" stroke-linecap="round"/>
${[-135, -45, 45, 135].map(leaf).join('')}${lit(C(0, 0, 8), 'url(#mt)', 3, 1)}${glint(-50, -50, 9)}${glint(56, 30, 6, .85)}`;
  },
  vault(c) {
    // a round vault door swung ajar, gold light spilling from the gap
    const spokes = [0, 120, 240].map(d => { const [x, y] = polar(26, d); return `<line x1="0" y1="0" x2="${x}" y2="${y}" stroke="url(#mt)" stroke-width="6" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="5" fill="url(#mt)" stroke="${INK}" stroke-opacity=".5"/>`; }).join('');
    const bolts = Array.from({ length: 10 }, (_, i) => { const [x, y] = polar(50, i * 36); return `<circle cx="${r1(x * .8)}" cy="${y}" r="3" fill="#dfe4e8" stroke="${INK}" stroke-opacity=".5" stroke-width=".8"/>`; }).join('');
    return `${lit(C(-18, 0, 62), '#1a1a22', 4)}<circle cx="-18" r="54" fill="#ffd34d" opacity=".9"/>${bloom(-18, 0, 54, '#ffe9a6', .9)}
${[0, 1, 2].map(i => `<path d="M${-58 + i * 14},${-34 + i * 6} L${-46 + i * 14},${-28 + i * 6} L${-46 + i * 14},${-8 + i * 6} L${-58 + i * 14},${-14 + i * 6}Z" fill="url(#mt)" stroke="#7a5410" stroke-width=".8"/>`).join('')}
${coin(-44, 30, 11)}${coin(-22, 38, 9)}
<g transform="translate(26 0)"><path d="${E(4, 0, 46, 62)}" fill="#3a3f4a" stroke="${INK}" stroke-opacity=".55" stroke-width="4"/>${lit(E(0, 0, 46, 62), 'url(#sl)', 0)}<ellipse rx="38" ry="52" fill="none" stroke="#6f7782" stroke-width="2"/>${bolts}
<g transform="scale(.8 1)">${spokes}<circle r="10" fill="url(#mt)" stroke="${INK}" stroke-opacity=".6" stroke-width="2"/></g></g>
<rect x="-84" y="-12" width="10" height="26" rx="3" fill="#6f7782" stroke="${INK}" stroke-opacity=".5"/>${glint(-40, -52, 10)}${glint(-62, 18, 6, .8)}`;
  },
  chest(c) {
    return `${bloom(0, -20, 54, '#ffe9a6', .8)}<path d="M-52,-14 L-30,-80 L30,-80 L52,-14Z" fill="#fff2b0" opacity=".28"/>
${lit('M-62,-28 C-62,-66 62,-66 62,-28 L56,-20 L-56,-20 Z', '#6a3a1a', 4)}<path d="M-50,-30 C-50,-56 50,-56 50,-30" fill="none" stroke="url(#mt)" stroke-width="4"/>
<ellipse cy="-14" rx="56" ry="10" fill="#ffd34d"/>${coin(-24, -18, 10)}${coin(4, -22, 11)}${coin(28, -16, 9)}
${lit(RR(-64, -10, 128, 66, 5), '#7a4422', 4)}${[-8, 8, 24, 40].map(y => `<path d="M-60,${y} H60" stroke="#4a2410" stroke-width="1.2" opacity=".6"/>`).join('')}
${lit(RR(-70, -14, 140, 10, 3), 'url(#mt)', 3, 1)}${lit(RR(-54, -12, 10, 68, 2), 'url(#mt)', 0, 1)}${lit(RR(44, -12, 10, 68, 2), 'url(#mt)', 0, 1)}
${lit(RR(-12, -4, 24, 28, 4), 'url(#mt)', 3, 1)}<path d="M0,6 m-4,0 a4,4 0 1 1 8,0 l-2,10 h-4 Z" fill="${INK}"/>${glint(-34, -50, 10)}${glint(36, -58, 7)}`;
  },
  crown(c) {
    const body = 'M-66,30 L-74,-30 L-38,4 L0,-52 L38,4 L74,-30 L66,30 Z';
    const jewel = (x, y, r, col) => `${lit(C(x, y, r), col, 2.5, 1)}<circle cx="${r1(x - r * .35)}" cy="${r1(y - r * .35)}" r="${r1(r * .3)}" fill="#fff" opacity=".7"/>`;
    return `${bloom(0, 0, 60, '#ffd34d', .35)}${lit(body, 'url(#mt)', 4)}<path d="M-60,26 L-64,-14 L-38,12 L0,-36 L38,12 L64,-14 L60,26 Z" fill="none" stroke="#fff" stroke-width="1.2" opacity=".45"/>
<path d="M0,-52 L38,4 L66,30 L0,30Z" fill="#7a5410" opacity=".2"/>${lit(RR(-72, 28, 144, 22, 5), 'url(#mt)', 4)}<path d="M-66,39 H66" stroke="#7a5410" stroke-width="1" opacity=".5" stroke-dasharray="2 3"/>
${jewel(-42, 39, 6, '#1AB8A0')}${jewel(0, 39, 8, '#c8263a')}${jewel(42, 39, 6, '#1AB8A0')}${jewel(0, -8, 7, '#1AB8A0')}
${lit(C(-74, -34, 7), 'url(#mt)', 3, 1)}${lit(C(74, -34, 7), 'url(#mt)', 3, 1)}${hstar(0, -62, 12)}${glint(-50, -50, 8)}`;
  },
  trophy(c) {
    const cup = 'M-46,-56 L46,-56 C46,-10 30,14 0,20 C-30,14 -46,-10 -46,-56 Z';
    return `${bloom(0, -10, 56, '#ffd34d', .35)}<path d="M-46,-46 C-78,-46 -76,-4 -36,0 M46,-46 C78,-46 76,-4 36,0" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="11"/><path d="M-46,-46 C-78,-46 -76,-4 -36,0 M46,-46 C78,-46 76,-4 36,0" fill="none" stroke="url(#mt)" stroke-width="7"/>
${lit(cup, 'url(#mt)', 4)}<path d="M0,-56 L46,-56 C46,-10 30,14 0,20Z" fill="#7a5410" opacity=".2"/>${lit(RR(-8, 18, 16, 22, 2), 'url(#mt)', 3, 1)}${lit(RR(-36, 38, 72, 18, 3), 'url(#mt)', 4)}
<rect x="-26" y="43" width="52" height="8" rx="2" fill="${INK}" opacity=".35"/>${hstar(0, -24, 18)}<path d="M-34,-50 C-34,-20 -24,-4 -12,4" fill="none" stroke="#fff" stroke-width="3" opacity=".45" stroke-linecap="round"/>${glint(48, -60, 9)}`;
  },
  fire(c, R, g) {
    const money = /cash|money|rich|dollar/.test(String(g.name || '').toLowerCase());
    let sparks = '';
    for (let i = 0; i < 7; i++) sparks += `<circle cx="${r1(R.range(-60, 60))}" cy="${r1(R.range(-70, 10))}" r="${r1(R.range(1.2, 2.8))}" fill="${R.pick(['#ffd24a', '#fff6c8', '#ff9a2b'])}"/>`;
    return `${bloom(0, 10, 58, '#ff7a2f', .55)}${flame(1.05)}${money ? coin(0, 40, 18, '$') : ''}${sparks}`;
  },
  bolt(c, R, g) {
    // the big bolt splits into coins. Price sets how wild it gets: one clean bolt at $5, a side fork
    // at $10, two forks and more coins at $20, a trio of bolts in a ring of sparks at $30+
    const tier = g.cost >= 30 ? 3 : g.cost >= 20 ? 2 : g.cost >= 10 ? 1 : 0;
    const main = 'M14,-74 L-38,6 L-6,6 L-18,62 L40,-14 L6,-14 Z';
    const fork = (x, y, rot, k) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})">${lit('M0,0 L-14,26 L-4,26 L-16,54 L12,16 L2,16 L9,0Z', 'url(#mt)', 3.5, 1.2)}</g>`;
    const forks = tier === 1 ? fork(-36, 4, 24, 1.1) : tier === 2 ? fork(-36, 4, 24, 1.05) + fork(38, -14, -34, .95) : '';
    const twin = tier === 3 ? `<g transform="translate(40 4) scale(-.6 .6) rotate(-12)">${lit(main, 'url(#mt)', 6)}</g><g transform="translate(-44 8) scale(.5) rotate(-20)">${lit(main, 'url(#mt)', 7)}</g>` : '';
    const coins = [[-24, 66, 11], [6, 70, 9], [-48, 58, 8], [26, 60, 7], [-64, 40, 6]].slice(0, 1 + tier + (tier > 1 ? 1 : 0)).map(([x, y, r]) => coin(x, y, r)).join('');
    let ring = '';
    if (tier === 3) for (let i = 0; i < 10; i++) { const [x, y] = polar(72, i * 36 + 8); ring += glint(x, y, 4, .85); }
    const sparks = Array.from({ length: 2 + tier * 2 }, () => { const [x, y] = polar(R.range(44, 70), R.range(0, 360)); return `<path d="M${x},${y} l${r1(R.range(-6, 6))},${r1(R.range(4, 9))} l${r1(R.range(2, 5))},0 l${r1(R.range(-4, 4))},${r1(R.range(5, 9))}" fill="none" stroke="#fff6c8" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>`; }).join('');
    return `${bloom(0, 0, 52 + tier * 7, c.glow, .5 + tier * .06)}${ring}${sparks}${twin}${forks}${lit(main, 'url(#mt)', 5)}<path d="M8,-56 L-26,2" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/>
<path d="M6,-14 L40,-14 L-18,62 Z" fill="#7a5410" opacity=".18"/>${coins}${glint(-44, -48, 9)}${glint(48, 30, 7, .8)}`;
  },
  party(c, R, g) {
    const year = /^\s*20\d\d\s*$/.test(String(g.name || ''));
    const fw = (x, y, r, col, n) => `<g transform="translate(${x} ${y})"><path d="${Array.from({ length: n }, (_, i) => { const a = i * 360 / n; const [ex, ey] = polar(r, a), [mx, my] = polar(r * .35, a); return `M${mx},${my}L${ex},${ey}`; }).join('')}" stroke="${col}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="${r1(r * .4)} 3 2 3"/>${Array.from({ length: n }, (_, i) => { const [ex, ey] = polar(r * 1.08, i * 360 / n); return `<circle cx="${ex}" cy="${ey}" r="2.2" fill="${col}"/>`; }).join('')}${glint(0, 0, 7)}</g>`;
    if (year) {
      // fireworks over a clock at midnight
      const ticks = Array.from({ length: 12 }, (_, i) => { const [x1, y1] = polar(34, i * 30), [x2, y2] = polar(i % 3 ? 30 : 27, i * 30); return `<path d="M${x1},${y1} L${x2},${y2}" stroke="${INK}" stroke-width="${i % 3 ? 1.5 : 3}"/>`; }).join('');
      return `${fw(-44, -40, 30, '#ffd34d', 12)}${fw(46, -46, 26, '#5ff0ff', 11)}${fw(56, 6, 16, '#7fe0d0', 9)}${bloom(0, 18, 46, '#ffe9a6', .4)}
<g transform="translate(0 20)">${lit(C(0, 0, 46), 'url(#mt)', 4)}${lit(C(0, 0, 38), '#fff8e6', 0)}${ticks}<path d="M0,0 L0,-26" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M0,0 L2,-33" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><circle r="3.5" fill="url(#mt)" stroke="${INK}"/>
${hstar(0, -54, 9)}</g>`;
    }
    return `${fw(-26, -18, 46, c.light, 14)}${fw(36, 16, 34, '#ffd34d', 12)}${fw(-34, 42, 22, '#5ff0ff', 10)}${fw(48, -48, 16, '#7fe0d0', 8)}`;
  },
  star(c, R) {
    const d = starPath(0, 0, 64, 20, 4);
    return `${bloom(0, 0, 60, c.glow, .55)}<ellipse rx="80" ry="22" fill="none" stroke="${INK}" stroke-opacity=".4" stroke-width="5" transform="rotate(-18)"/><ellipse rx="80" ry="22" fill="none" stroke="url(#mt)" stroke-width="2.5" transform="rotate(-18)"/>
${lit(d, 'url(#mt)', 4)}<path d="M0,-64 L6,-6 L64,0 L0,0Z M0,64 L-6,6 L-64,0 L0,0Z" fill="#7a5410" opacity=".28"/><path d="M0,-64 L-6,-6 L-64,0" fill="none" stroke="#fff" stroke-width="1" opacity=".5"/>
<path d="M-76,6 A80,22 0 0 0 76,-6" transform="rotate(-18)" fill="none" stroke="url(#mt)" stroke-width="2.5"/>${lit(C(62, -34, 7), c.accent2, 2.5, 1)}${glint(-56, -48, 8)}${glint(48, 50, 6, .8)}`;
  },
  constellation(c, R) {
    // gold tomb-ceiling stars and a constellation that traces the Harpstar four-point star
    const pts = [[0, -66], [16, -16], [66, 0], [16, 16], [0, 66], [-16, 16], [-66, 0], [-16, -16]].map(([x, y]) => [r1(x + R.range(-4, 4)), r1(y + R.range(-4, 4))]);
    const path = 'M' + pts.map(p => p.join(',')).join('L') + 'Z';
    let field = '';
    for (let i = 0; i < 14; i++) { const a = R.range(0, 360), r = R.range(30, 80); const [x, y] = polar(r, a); field += `<path d="${starPath(x, y, 3, 1, 4)}" fill="#e6c879" opacity="${r1(R.range(.35, .8))}"/>`; }
    return `${field}${bloom(0, 0, 40, c.glow, .45)}<path d="${path}" fill="${c.glow}" opacity=".08"/><path d="${path}" fill="none" stroke="#fff6d0" stroke-width="1.6" opacity=".75" stroke-dasharray="5 3"/>
<path d="M${pts[0]} L${pts[4]} M${pts[2]} L${pts[6]}" stroke="#fff6d0" stroke-width=".8" opacity=".35"/>
${pts.map(([x, y], i) => i % 2 ? glint(x, y, 6, .9) : hstar(x, y, 11)).join('')}${bloom(0, 0, 14, '#fff', .8)}${hstar(0, 0, 16)}`;
  },
  wheel(c, R) {
    const n = R.pick([10, 12]);
    const cols = ['#c8263a', '#ffd34d', '#1AB8A0', '#fff3c4', '#7a3ce0', '#ff7a2f'];
    let seg = '';
    for (let i = 0; i < n; i++) {
      const [x1, y1] = polar(56, i * 360 / n), [x2, y2] = polar(56, (i + 1) * 360 / n);
      seg += `<path d="M0,0 L${x1},${y1} A56,56 0 0 1 ${x2},${y2} Z" fill="${cols[i % cols.length]}" stroke="${INK}" stroke-opacity=".3"/>`;
    }
    const bulbs = Array.from({ length: 16 }, (_, i) => { const [x, y] = polar(64, i * 22.5); return `<circle cx="${x}" cy="${y}" r="3.2" fill="${i % 2 ? '#fff6d0' : '#ffd34d'}"/>`; }).join('');
    return `${bloom(0, -6, 60, '#ffd34d', .35)}${lit('M-30,58 L30,58 L14,30 L-14,30Z', 'url(#mt)', 4)}${lit(C(0, -6, 70), 'url(#mt)', 4)}
<g transform="translate(0 -6) rotate(${r1(R.range(0, 360))})">${seg}</g><g transform="translate(0 -6)">${bulbs}<circle r="56" fill="none" stroke="${INK}" stroke-opacity=".35" stroke-width="2"/>${lit(C(0, 0, 13), 'url(#mt)', 3)}${hstar(0, 0, 7, '#fff3c4')}</g>
${lit('M0,-62 L-12,-84 L12,-84 Z', 'url(#mt)', 3, 1)}${glint(-62, -60, 8)}`;
  },
  heart(c) {
    const d = 'M0,56 C-70,6 -64,-58 0,-28 C64,-58 70,6 0,56 Z';
    return `${bloom(0, 0, 56, c.glow, .5)}${lit(d, 'url(#em)', 4)}<path d="M0,56 C70,6 64,-58 0,-28 Z" fill="${INK}" opacity=".18"/><path d="M0,42 C-48,6 -46,-40 0,-16 C46,-40 48,6 0,42Z" fill="none" stroke="url(#mt)" stroke-width="2.5"/>
<path d="M-32,-32 C-46,-26 -48,-6 -38,6" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>${glint(48, -44, 9)}`;
  },
  snow(c) {
    // one arm drawn once and turned six ways
    const arm = 'M0,0 L0,-64 M0,-24 L-14,-36 M0,-24 L14,-36 M0,-42 L-11,-52 M0,-42 L11,-52';
    const turn = from => [60, 120, 180, 240, 300].map(d => `<use href="#sfa" transform="rotate(${d})"/>`).join('') + (from ? '<use href="#sfa"/>' : '');
    const tips = [0, 60, 120, 180, 240, 300].map(d => { const [x, y] = polar(64, d - 90); return `M${x},${y}h.1`; }).join('');
    return `${bloom(0, 0, 46, c.glow, .45)}<g fill="none" stroke-linecap="round"><g stroke="${INK}" stroke-opacity=".5" stroke-width="8"><path id="sfa" d="${arm}"/>${turn(false)}</g><g stroke="#f4fbff" stroke-width="4.5">${turn(true)}</g><path d="${tips}" stroke="#fff" stroke-width="8"/></g>${lit(C(0, 0, 13), 'url(#mt)', 3)}<path d="${starPath(0, 0, 9, 2.6, 4)}" fill="#7a5410"/>`;
  },
  holiday(c, R, g) {
    const name = String(g.name || '').toLowerCase();
    const mult = multOf(g);
    const badge = mult ? `<g transform="translate(48 -44) rotate(10)">${lit(burstPath(0, 0, 24, 19, 14), 'url(#mt)', 3)}<circle r="15" fill="${INK}"/><path d="${timesD(-6, 0, 6)}" fill="#fff3c4"/><text x="6" y="7" text-anchor="middle" font-family="${SERIF}" font-weight="900" font-size="20" fill="#fff3c4">${mult}</text></g>` : '';
    if (/sweater/.test(name)) {
      // a steaming mug wearing a knit zig-zag band
      let zig = 'M-38,8';
      for (let x = -38; x < 38; x += 8) zig += ` L${x + 4},${-2} L${x + 8},8`;
      let zig2 = 'M-38,26';
      for (let x = -38; x < 38; x += 8) zig2 += ` L${x + 4},${16} L${x + 8},26`;
      const steam = [-16, 0, 16].map((x, i) => `<path d="M${x},-44 C${x - 10},-56 ${x + 10},-62 ${x},-76" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="${.5 - i * .08}"/>`).join('');
      return `${bloom(0, 0, 54, '#ffcf8a', .4)}${steam}<path d="M38,-20 C70,-20 70,30 38,30" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="14"/><path d="M38,-20 C70,-20 70,30 38,30" fill="none" stroke="url(#em)" stroke-width="9"/>
${lit('M-42,-36 L42,-36 L36,48 C34,56 -34,56 -36,48 Z', 'url(#em)', 4)}<ellipse cy="-36" rx="42" ry="7" fill="#5a2a14"/><ellipse cy="-36" rx="36" ry="4.5" fill="#8a4a24"/>
<rect x="-40" y="-6" width="80" height="36" fill="#c8263a"/><path d="${zig}" fill="none" stroke="#fff6d0" stroke-width="3"/><path d="${zig2}" fill="none" stroke="#fff6d0" stroke-width="3"/>
${[-28, -12, 4, 20].map(x => `<path d="${starPath(x + 4, 12, 3, 1, 4)}" fill="#ffd34d"/>`).join('')}${glint(-50, -50, 8)}${badge}`;
    }
    const gift = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${lit(RR(-52, -18, 104, 72, 5), 'url(#em)', 4)}${lit(RR(-58, -34, 116, 20, 4), 'url(#em)', 4)}
<rect x="-52" y="-14" width="104" height="6" fill="${INK}" opacity=".2"/>${lit(RR(-9, -34, 18, 88, 1), 'url(#mt)', 0, 1)}
<path d="M0,-34 C-38,-72 -54,-38 0,-34 C54,-38 38,-72 0,-34 Z" fill="url(#mt)" stroke="${INK}" stroke-opacity=".55" stroke-width="2.5"/><path d="M0,-34 C-30,-60 -40,-40 -6,-35" fill="none" stroke="#fff6d0" stroke-width="1.2"/>
<path d="M0,-34 L-14,-12 M0,-34 L14,-10" stroke="url(#mt)" stroke-width="6" stroke-linecap="round"/>${lit(C(0, -34, 6), 'url(#mt)', 2, 1)}
${[-34, 28].map(px => `<path d="${starPath(px, 16, 6, 2, 4)}" fill="#fff6d0" opacity=".8"/>`).join('')}</g>`;
    if (/treasure/.test(name)) return `${bloom(0, 0, 58, '#ffd34d', .4)}${gift(-14, -6, .86)}<g transform="translate(46 38) scale(.42)">${WA_EMBLEMS.chest(c, R, g)}</g>${glint(52, -50, 9)}${badge}`;
    if (/mistle/.test(name)) {
      // a mistletoe bundle hanging from a gold bow on a ribbon
      const leaf = (rot, len, col) => `<g transform="rotate(${rot})"><path d="M0,0 C${r1(-len * .32)},${r1(len * .3)} ${r1(-len * .26)},${r1(len * .86)} 0,${len} C${r1(len * .26)},${r1(len * .86)} ${r1(len * .32)},${r1(len * .3)} 0,0Z" fill="${col}" stroke="${INK}" stroke-opacity=".5" stroke-width="1.6"/><path d="M0,5 V${len - 7}" stroke="#d8f0c0" stroke-width="1" opacity=".55"/></g>`;
      const cols = ['#2f8f50', '#3fa862', '#24733f'];
      const leaves = [-78, -52, -26, 0, 26, 52, 78].map((a, i) => leaf(a, 52 - Math.abs(a) * .12, cols[i % 3])).join('');
      const berries = [[-12, 4], [-4, 10], [-14, 13], [9, 6], [15, 12], [6, 14], [0, 22]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.2" fill="#f4f6f8" stroke="${INK}" stroke-opacity=".45"/><circle cx="${x - 1.6}" cy="${y - 1.6}" r="1.4" fill="#fff"/>`).join('');
      const bow = `<path d="M0,0 C-34,-26 -46,8 0,0 Z M0,0 C34,-26 46,8 0,0 Z" fill="url(#mt)" stroke="${INK}" stroke-opacity=".55" stroke-width="2.5"/><path d="M0,0 L-16,26 L-8,28 Z M0,0 L16,26 L8,28 Z" fill="url(#mt)" stroke="${INK}" stroke-opacity=".5" stroke-width="1.5"/>${lit(C(0, 0, 6), 'url(#mt)', 2, 1)}`;
      return `${bloom(0, 10, 58, c.glow, .4)}<path d="M0,-84 V-44" stroke="url(#mt)" stroke-width="3"/><g transform="translate(0 -26) scale(1.4)">${leaves}${berries}</g><g transform="translate(0 -44) scale(1.2)">${bow}</g>${glint(-58, -46, 8)}${glint(56, 40, 6, .85)}${badge}`;
    }
    if (/countdown/.test(name)) {
      // a snow globe on a gold base: a little evergreen and a gold star inside, snow drifting
      let snowIn = '';
      for (let i = 0; i < 16; i++) { const [x, y] = polar(R.range(6, 40), R.range(0, 360)); snowIn += `M${x},${r1(y - 8)}h.1`; }
      const tree = P([[0, -30], [14, -10], [7, -10], [18, 8], [9, 8], [22, 26], [-22, 26], [-9, 8], [-18, 8], [-7, -10], [-14, -10]]);
      return `${bloom(0, -4, 62, '#e8fbff', .4)}${lit('M-40,40 L40,40 L48,64 L-48,64 Z', 'url(#mt)', 4)}<path d="M-44,52 H44" stroke="#7a5410" stroke-width="1.2" stroke-dasharray="2 2.5"/>${hstar(-28, 52, 4)}${hstar(28, 52, 4)}
<circle cy="-8" r="50" fill="#0b2a4a" opacity=".55"/>${lit(E(0, 34, 36, 7), '#f4f8ff', 0, 1)}<g transform="translate(0 6)">${lit(tree, '#2f8f50', 3, 1)}<rect x="-4" y="26" width="8" height="6" fill="#5a3a1a"/></g>${hstar(0, -32, 9)}
<path d="${snowIn}" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><circle cy="-8" r="50" fill="none" stroke="${INK}" stroke-opacity=".5" stroke-width="4"/><circle cy="-8" r="50" fill="none" stroke="#e8fbff" stroke-width="1.6" opacity=".9"/>
<path d="M-34,-34 A42,42 0 0 1 -6,-50" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/>${glint(38, -46, 8)}${glint(-56, 20, 6, .85)}${badge}`;
    }
    if (R() < .45) {
      // a glass ornament
      const sprig = '';
      return `${bloom(0, 6, 56, c.glow, .45)}<path d="M0,-74 C12,-74 12,-58 0,-58" fill="none" stroke="url(#mt)" stroke-width="3"/>${lit(RR(-13, -62, 26, 15, 2), 'url(#mt)', 3, 1)}
${lit(C(0, 6, 56), 'url(#em)', 4)}<path d="M-54,-6 C-20,8 20,8 54,-6 M-52,22 C-18,36 18,36 52,22" fill="none" stroke="url(#mt)" stroke-width="6"/>
${[-30, 0, 30].map(x => `<path d="${starPath(x, 8, 7, 2.2, 4)}" fill="#fff6d0"/>`).join('')}<path d="M28,40 C40,30 48,14 48,0" fill="none" stroke="${INK}" stroke-width="5" opacity=".18"/>
<ellipse cx="-24" cy="-22" rx="15" ry="7" fill="#fff" opacity=".45" transform="rotate(-35 -24 -22)"/>${sprig}${glint(50, -50, 8)}${badge}`;
    }
    return `${bloom(0, 4, 58, c.glow, .45)}${gift(0, 4, 1)}${glint(54, -50, 8)}${badge}`;
  },
  potion(c, R) {
    const flask = 'M-14,-56 L14,-56 L14,-22 C44,-10 56,18 48,40 C40,62 20,70 0,70 C-20,70 -40,62 -48,40 C-56,18 -44,-10 -14,-22 Z';
    const bubbles = Array.from({ length: 7 }, () => `<circle cx="${r1(R.range(-26, 26))}" cy="${r1(R.range(10, 56))}" r="${r1(R.range(2, 6))}" fill="#fff" opacity=".6"/>`).join('');
    const rise = Array.from({ length: 4 }, (_, i) => `<circle cx="${r1(R.range(-10, 10))}" cy="${-66 - i * 9}" r="${r1(4 - i * .7)}" fill="${c.glow}" opacity=".7"/>`).join('');
    return `${bloom(0, 24, 54, c.glow, .6)}${lit(flask, 'rgba(255,255,255,.16)', 4)}
<path d="M-47,26 C-30,16 30,34 47,20 C50,44 32,66 0,66 C-32,66 -50,48 -47,26 Z" fill="url(#em)"/><path d="M-47,26 C-30,16 30,34 47,20" fill="none" stroke="#fff" stroke-width="1.5" opacity=".6"/>${bubbles}
${lit(RR(-18, -70, 36, 16, 4), '#8a5a2a', 3)}<rect x="-20" y="-58" width="40" height="5" rx="2" fill="url(#mt)"/>
<path d="M-32,-2 C-42,12 -44,32 -36,46" fill="none" stroke="#fff" stroke-width="4.5" opacity=".5" stroke-linecap="round"/>${rise}${glint(38, -40, 9)}${glint(-42, -30, 6, .8)}`;
  },
  dice(c, R) {
    const pips = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
    const die = (x, y, rot, n) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-27" y="-24" width="60" height="60" rx="11" fill="#c9c2ae"/>${lit(RR(-30, -30, 60, 60, 11), '#fbf7ec', 4)}${pips[n].map(([px, py]) => `<circle cx="${px * 15}" cy="${py * 15}" r="5.5" fill="${INK}"/>`).join('')}</g>`;
    const lines = [-1, 0, 1].map(i => `<path d="M${-74 + i * 4},${-30 + i * 14} H${-50 + i * 6}" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".5"/>`).join('');
    return `${bloom(0, 0, 56, '#ffffff', .2)}${lines}${die(-26, 14, -16, R.int(1, 6))}${die(32, -12, 14, R.int(1, 6))}${glint(50, -54, 8)}`;
  },
  fruit(c) {
    const cherry = (x, y) => `${lit(C(x, y, 26), '#c5283d', 4)}<path d="M${x + 4},${y + 22} A24,24 0 0 0 ${x + 24},${y + 2}" fill="none" stroke="#5c0f1a" stroke-width="4" opacity=".4"/><ellipse cx="${x - 9}" cy="${y - 9}" rx="7" ry="4" fill="#fff" opacity=".6" transform="rotate(-35 ${x - 9} ${y - 9})"/>`;
    return `<path d="M-26,30 C-20,-10 0,-40 10,-56 M28,34 C24,-4 16,-36 10,-56" fill="none" stroke="#2c5a20" stroke-width="7" stroke-linecap="round"/><path d="M-26,30 C-20,-10 0,-40 10,-56 M28,34 C24,-4 16,-36 10,-56" fill="none" stroke="#4d8a32" stroke-width="4" stroke-linecap="round"/>
${lit('M10,-56 C30,-74 58,-62 60,-48 C40,-40 22,-44 10,-56 Z', '#4d9a3a', 3)}${cherry(-26, 30)}${cherry(28, 34)}${glint(-54, -40, 8)}`;
  },
  shield(c) {
    const outer = 'M-58,-56 L58,-56 L58,4 C58,40 26,60 0,70 C-26,60 -58,40 -58,4 Z';
    const stars = [-30, -10, 10, 30].map(x => `<path d="${starPath(x, -34, 7, 2.2, 4)}" fill="#fff6d0"/>`).join('');
    return `${lit(outer, 'url(#mt)', 4)}<path d="M-50,-48 L50,-48 L50,4 C50,34 22,52 0,61 C-22,52 -50,34 -50,4 Z" fill="url(#em)"/><path d="M-50,-48 L50,-48 L50,-20 L-50,-20Z" fill="${INK}" opacity=".45"/>
<path d="M-50,-8 H50 M-49,8 H49 M-44,24 H44 M-32,40 H32" stroke="#fff6d0" stroke-width="5" opacity=".6"/>${stars}<path d="M0,-56 L58,-56 L58,4 C58,40 26,60 0,70Z" fill="${INK}" opacity=".15"/>
${[-70, 70].map(x => `<path d="M${x * .82},64 C${x},30 ${x},-10 ${x * .9},-46" fill="none" stroke="url(#mt)" stroke-width="3"/>`).join('')}${glint(-58, -60, 8)}`;
  },
  rosette(c, R) {
    const petals = R.pick([8, 10, 12]);
    let out = '';
    for (let i = 0; i < petals; i++) out += `<ellipse rx="15" ry="62" fill="url(#em)" opacity=".6" stroke="#fff6d0" stroke-width=".8" transform="rotate(${r1(i * 180 / petals)})"/>`;
    for (let i = 0; i < petals; i++) out += `<ellipse rx="8" ry="40" fill="url(#mt)" opacity=".75" transform="rotate(${r1(i * 180 / petals + 90 / petals)})"/>`;
    return `${bloom(0, 0, 60, c.glow, .4)}${out}${lit(C(0, 0, 22), INK, 4)}<circle r="22" fill="none" stroke="url(#mt)" stroke-width="3"/>${hstar(0, 0, 15)}`;
  },
  compass(c) {
    const big = starPath(0, 0, 74, 14, 4, -90), small = starPath(0, 0, 52, 10, 4, -45);
    return `${bloom(0, 0, 56, c.glow, .4)}<circle r="62" fill="none" stroke="${INK}" stroke-opacity=".5" stroke-width="6"/><circle r="62" fill="none" stroke="url(#mt)" stroke-width="3"/><circle r="54" fill="none" stroke="#fff6d0" stroke-width="1" stroke-dasharray="1 5" opacity=".7"/>
${lit(small, 'url(#em)', 3)}${lit(big, 'url(#mt)', 4)}<path d="M0,-74 L14,0 L0,0 Z M74,0 L0,14 L0,0 Z M0,74 L-14,0 L0,0 Z M-74,0 L0,-14 L0,0 Z" fill="#7a5410" opacity=".3"/><circle r="7" fill="${INK}"/>`;
  },
  prism(c) {
    const pt = (r, i) => polar(r, i * 60 - 90);
    const hex = P(Array.from({ length: 6 }, (_, i) => pt(68, i)));
    const tris = Array.from({ length: 6 }, (_, i) => `<path d="${P([pt(68, i), pt(68, i + 1), pt(30, i + 1), pt(30, i)])}" fill="${i % 2 ? '#fff' : INK}" opacity="${i % 2 ? .18 : .25}"/>`).join('');
    return `${bloom(0, 0, 60, c.glow, .45)}${lit(hex, 'url(#em)', 4)}${tris}<path d="${hex}" fill="none" stroke="url(#mt)" stroke-width="3"/>${lit(P(Array.from({ length: 6 }, (_, i) => pt(30, i))), 'url(#mt)', 3)}${hstar(0, 0, 12, '#fff6d0')}${glint(56, -56, 8)}`;
  },
  // ---- new themes
  hourglass(c, R, g) {
    // a gold hourglass whose sand is falling coins. Two looks, by game number
    const v = variantOf('hourglass', g.id);
    const glass = 'M-32,-56 C-32,-20 -6,-8 -4,0 C-6,8 -32,20 -32,56 L32,56 C32,20 6,8 4,0 C6,-8 32,-20 32,-56 Z';
    const body = `<path d="${glass}" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="5"/><path d="${glass}" fill="#fff" opacity=".12"/>
<path d="M-22,-40 C-18,-22 -6,-8 0,-4 C6,-8 18,-22 22,-40 Q0,-33 -22,-40Z" fill="url(#mt)"/><path d="M-1.3,-4 H1.3 V44 H-1.3Z" fill="#ffe08a"/>
<path d="M-28,54 Q-14,22 0,20 Q14,22 28,54Z" fill="url(#mt)"/>${[[-14, 46], [2, 40], [14, 48], [-4, 50]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="2.4" fill="#fff3c4" stroke="#a8761c" stroke-width=".6"/>`).join('')}
<path d="${glass}" fill="none" stroke="#fff6d0" stroke-width="1.6" opacity=".7"/><path d="M-24,-46 C-24,-26 -12,-14 -7,-8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/>
${lit(RR(-50, -70, 100, 13, 4), 'url(#mt)', 4)}${lit(RR(-50, 56, 100, 13, 4), 'url(#mt)', 4)}${lit(RR(-44, -58, 7, 116, 2), 'url(#mt)', 3, 1)}${lit(RR(37, -58, 7, 116, 2), 'url(#mt)', 3, 1)}`;
    if (v) {
      // laid against a ring of stars, with a coin stack at its foot
      let ring = '';
      for (let i = 0; i < 8; i++) { const [x, y] = polar(78, i * 45 + 22.5); ring += i % 2 ? glint(x, y, 6, .9) : hstar(x, y, 9); }
      return `${bloom(0, 0, 66, '#ffe9a6', .45)}<circle r="78" fill="none" stroke="url(#mt)" stroke-width="2" opacity=".7"/>${ring}<g transform="rotate(-14)">${body}</g>${stack(54, 54, 5, 18)}${coin(-58, 58, 11)}`;
    }
    return `${bloom(0, -4, 64, c.glow, .5)}${body}${hstar(0, -84, 12)}${lotusFan(-66, 52, -1)}${lotusFan(66, 52, 1)}${glint(-56, -50, 8)}${glint(58, -30, 6, .85)}`;
  },
  campfire(c, R) {
    // crossed logs, a layered flame and two toasting sticks with marshmallows
    const log = (rot, y) => `<g transform="translate(0 ${y}) rotate(${rot})">${lit(RR(-58, -9, 116, 18, 9), '#7a4422', 4)}<path d="M-50,-3 H40 M-40,4 H30" stroke="#4a2410" stroke-width="1.5" opacity=".6"/>${lit(E(56, 0, 6, 9), '#e8b47a', 0, 1)}<ellipse cx="56" rx="3" ry="5" fill="none" stroke="#a86a3a" stroke-width="1"/></g>`;
    const stick = s => `<g transform="scale(${s} 1)"><path d="M78,-64 L22,-16" stroke="${INK}" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/><path d="M78,-64 L22,-16" stroke="#b8864a" stroke-width="3" stroke-linecap="round"/>
<g transform="translate(26 -20) rotate(-40)">${lit(RR(-9, -7, 18, 14, 5), '#fff8ea', 3, 1)}<path d="M-9,-1 C-4,-8 4,-8 9,-1 L9,-4 C4,-9 -4,-9 -9,-4Z" fill="#c8823a"/></g></g>`;
    const stones = [-60, -40, 40, 60].map((x, i) => lit(E(x, 54 - (i % 3) * 2, 12, 7), '#5a5e66', 3, 1)).join('');
    let sparks = '';
    for (let i = 0; i < 6; i++) sparks += `<circle cx="${r1(R.range(-40, 40))}" cy="${r1(R.range(-80, -46))}" r="${r1(R.range(1.2, 2.4))}" fill="#ffd24a"/>`;
    return `${bloom(0, 10, 58, '#ff9a2b', .5)}${stones}<g transform="translate(0 -8) scale(.82)">${flame(1)}</g>${log(18, 40)}${log(-18, 40)}${stick(1)}${stick(-1)}${sparks}`;
  },
  forest(c, R) {
    // an evergreen ridge, a trail of oversized footprints in snow, and cash at the end of it. No creature.
    const pine = (x, y, h, col) => { const w = h * .42; return lit(P([[x, y - h], [x + w * .55, y - h * .55], [x + w * .32, y - h * .55], [x + w * .8, y - h * .2], [x + w * .5, y - h * .2], [x + w, y], [x - w, y], [x - w * .5, y - h * .2], [x - w * .8, y - h * .2], [x - w * .32, y - h * .55], [x - w * .55, y - h * .55]]), col, 3, 1.2); };
    const print = (x, y, k, rot) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k} ${r1(k * .72)})" fill="#5a4628"><path d="M0,-10 C9,-10 11,4 8,14 C6,22 -6,22 -8,14 C-11,4 -9,-10 0,-10Z"/>${[[-8, -15, 3.4], [-2.5, -18, 3], [3, -18, 2.8], [7.5, -15.5, 2.5], [10.5, -11, 2.2]].map(([a, b, r]) => `<circle cx="${a}" cy="${b}" r="${r}"/>`).join('')}</g>`;
    return `${bloom(0, -10, 56, '#ffe9a6', .3)}${pine(-54, 16, 74, '#1f5a3e')}${pine(-22, 6, 96, '#2a7550')}${pine(40, 10, 86, '#22603f')}${pine(68, 20, 58, '#174a32')}
${lit('M-88,64 C-80,22 -40,10 0,10 C40,10 80,22 88,64Z', '#1c4a35', 4)}${lit('M-26,66 C-10,50 24,46 28,30 C30,22 20,16 12,12 L30,12 C46,18 56,28 54,36 C48,56 26,58 40,66Z', '#dcc89c', 0, 1.2)}
${print(30, 19, .62, 30)}${print(14, 36, .88, 12)}${print(32, 56, 1.2, 22)}
<g transform="translate(-48 44) rotate(-12) scale(.5)">${note(84, 40)}</g><g transform="translate(-42 38) rotate(4) scale(.5)">${note(84, 40, '#4aab78')}</g>${coin(58, 50, 10)}${glint(-62, -50, 8)}${glint(30, -66, 6, .8)}`;
  },
  cloche(c) {
    // a silver dome lifted off a platter, gold light pouring out from under it
    return `${bloom(0, 20, 58, '#ffe9a6', .8)}<path d="M-56,36 L-30,-30 L52,-10 L56,36Z" fill="#fff2b0" opacity=".35"/>
${lit(E(0, 40, 74, 16), 'url(#sl)', 4)}<ellipse cy="38" rx="62" ry="11" fill="#9aa3ad"/><ellipse cy="38" rx="50" ry="8" fill="#ffd34d"/>${bloom(0, 32, 24, '#fff6c8', .9)}
<g transform="translate(6 -6) rotate(-22)">${lit('M-60,10 C-60,-52 60,-52 60,10 Z', 'url(#sl)', 4)}${lit(RR(-64, 6, 128, 9, 4), '#c9d0d8', 3, 1)}
<path d="M-44,-4 C-42,-30 -22,-40 -4,-42" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/><path d="M30,-30 C44,-20 50,-8 50,4" fill="none" stroke="#6f7782" stroke-width="3" opacity=".5"/>
${lit(E(0, -38, 10, 7), 'url(#mt)', 3, 1)}</g>${glint(-50, 18, 9)}${glint(52, -50, 10)}${glint(10, 22, 6, .9)}`;
  },
  keys(c, R) {
    // a gold key ring with ornate keys, beside a stack of cash. Never a vehicle.
    const key = (rot, len, bit) => `<g transform="rotate(${rot})"><path d="M0,30 L0,${30 + len}" stroke="${INK}" stroke-opacity=".55" stroke-width="10" stroke-linecap="round"/><path d="M0,30 L0,${30 + len}" stroke="url(#mt)" stroke-width="6" stroke-linecap="round"/>
${lit(`M2,${14 + len} H${bit} V${30 + len} L${bit - 3},${27 + len} L${bit - 6},${31 + len} L${bit - 9},${26 + len} L2,${28 + len}Z`, 'url(#mt)', 3, 0)}<path d="M-3,${34 + len * .5} H3" stroke="#7a5410" stroke-width="1.5"/>
<g transform="translate(0 18)">${lit(C(0, 0, 15), 'url(#mt)', 3.5)}<path d="${starPath(0, 0, 9, 3, 4)}" fill="#7a5410"/><circle r="11.5" fill="none" stroke="#fff6d0" stroke-width=".8" opacity=".7"/></g></g>`;
    return `${bloom(0, 0, 56, '#ffd34d', .35)}<g transform="translate(34 30) rotate(-8)">${[0, 1, 2].map(i => `<g transform="translate(0 ${-i * 6})">${note(80, 38, i === 2 ? '#4aab78' : '#3a8f62')}</g>`).join('')}${lit(RR(-8, -32, 16, 32, 1), 'url(#mt)', 0, 1)}</g>
<g transform="translate(-22 -28)"><circle r="20" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="8"/><circle r="20" fill="none" stroke="url(#mt)" stroke-width="4.5"/><path d="M-14,-14 A20,20 0 0 1 8,-19" fill="none" stroke="#fff6d0" stroke-width="1.4"/>
${key(-30, 46, 13)}${key(6, 56, 15)}${key(36, 40, 12)}</g>${glint(-60, -52, 9)}${glint(62, -20, 7, .85)}`;
  },
  summit(c) {
    // a gold step pyramid at dawn with a crown on its top step. No real place, no mountain
    let rays = '';
    for (let i = 0; i < 11; i++) { const a = 196 + i * 14.8, [x2, y2] = polar(110, a - 3), [x3, y3] = polar(110, a + 3); rays += `M0,-40L${x2},${r1(y2 - 40)}L${x3},${r1(y3 - 40)}Z`; }
    let tiers = '';
    for (let i = 0; i < 5; i++) {
      const w = 74 - i * 14, y = 66 - (i + 1) * 18;
      tiers += `${lit(RR(-w, y, 2 * w, 18, 1.5), 'url(#mt)', 3.5, 1)}<rect x="0" y="${y}" width="${w}" height="18" fill="#7a5410" opacity=".28"/><path d="M${-w + 2},${y + 1.2} H${w - 2}" stroke="#fff6d0" stroke-width="1" opacity=".7"/>`;
    }
    const crownD = 'M-30,12 L-34,-14 L-17,2 L0,-24 L17,2 L34,-14 L30,12 Z';
    return `<path d="${rays}" fill="#ffd34d" opacity=".45"/>${bloom(0, -40, 60, '#ffcf6a', .7)}${tiers}
<g transform="translate(0 -46)">${lit(crownD, 'url(#mt)', 4)}${lit(RR(-32, 10, 64, 10, 3), 'url(#mt)', 3, 1)}<circle cy="15" r="3.4" fill="#c8263a"/><circle cx="-18" cy="15" r="3" fill="#1AB8A0"/><circle cx="18" cy="15" r="3" fill="#1AB8A0"/>${hstar(0, -32, 9)}</g>
${glint(-62, -30, 8)}${glint(60, -48, 7, .9)}${glint(54, 30, 5, .8)}`;
  },
  treasury(c) {
    // flagship: gold obelisks either side of an open vault, a gem floating in its light
    const obelisk = x => `<g transform="translate(${x} 0)">${lit('M-11,64 L-8,-46 L0,-62 L8,-46 L11,64Z', 'url(#mt)', 4)}<path d="M0,-62 L8,-46 L11,64 L0,64Z" fill="#7a5410" opacity=".3"/><path d="M-8,-46 H8" stroke="#fff6d0" stroke-width="1"/>
<path d="${starPath(0, -24, 5, 1.5, 4)}" fill="#7a5410"/><path d="M-6,0 H6 M-6,14 H6 M-6,28 H6" stroke="#7a5410" stroke-width="1.2" opacity=".6"/><rect x="-16" y="60" width="32" height="8" rx="2" fill="url(#mt)" stroke="${INK}" stroke-opacity=".55" stroke-width="2"/></g>`;
    const bolts = Array.from({ length: 12 }, (_, i) => { const [x, y] = polar(39, i * 30); return `<circle cx="${x}" cy="${y}" r="2.4" fill="#fff3c4"/>`; }).join('');
    return `${bloom(0, 4, 62, '#ffe9a6', .7)}<path d="M-40,60 L-24,-10 L24,-10 L40,60Z" fill="#fff2b0" opacity=".25"/>
${lit(C(0, 8, 48), '#1a1a22', 4)}<circle cy="8" r="40" fill="#ffd34d"/>${bloom(0, 8, 36, '#fff6c8', .9)}
<g transform="translate(46 8)">${lit(E(0, 0, 13, 48), 'url(#mt)', 4)}<g transform="scale(.27 1)">${bolts}</g></g>
<g transform="translate(-2 4) scale(.42)">${WA_EMBLEMS.gem(c, rng(7), { name: 'diamond' })}</g>
${obelisk(-66)}${obelisk(66)}${glint(-40, -50, 9)}${glint(38, -56, 7)}${glint(-24, 50, 5, .8)}`;
  },
  comet(c, R) {
    // a bright four-point star head with a long three-band tail: white, silver and Nile Teal
    const hx = -40, hy = 34, a = -40 * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    const band = (w, len, id, o) => {
      const tx = r1(hx + dx * len), ty = r1(hy + dy * len), bx = r1(hx - dx * w * .7), by = r1(hy - dy * w * .7);
      const p1 = [r1(hx + nx * w), r1(hy + ny * w)], p2 = [r1(hx - nx * w), r1(hy - ny * w)];
      const m1 = [r1(hx + dx * len * .5 + nx * w * .55), r1(hy + dy * len * .5 + ny * w * .55)], m2 = [r1(hx + dx * len * .5 - nx * w * .4), r1(hy + dy * len * .5 - ny * w * .4)];
      return `<path d="M${p1} Q${m1} ${tx},${ty} Q${m2} ${p2} Q${bx},${by} ${p1}Z" fill="url(#${id})" opacity="${o}"/>`;
    };
    const grad = (id, col) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${hx}" y1="${hy}" x2="${r1(hx + dx * 170)}" y2="${r1(hy + dy * 170)}"><stop offset="0" stop-color="${col}"/><stop offset=".55" stop-color="${col}" stop-opacity=".45"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>`;
    let dust = '';
    for (let i = 0; i < 8; i++) { const t = R.range(40, 150), o = R.range(-14, 14); dust += glint(hx + dx * t + nx * o, hy + dy * t + ny * o, r1(R.range(2, 4.5)), r1(R.range(.6, 1))); }
    return `<defs>${grad('ct1', '#1AB8A0')}${grad('ct2', '#c9d3df')}${grad('ct3', '#ffffff')}</defs>${band(32, 200, 'ct1', .75)}${band(20, 185, 'ct2', .9)}${band(9, 165, 'ct3', 1)}${dust}
${bloom(hx, hy, 48, '#bff5ea', .85)}${bloom(hx, hy, 24, '#ffffff', 1)}<circle cx="${hx}" cy="${hy}" r="13" fill="#fff"/><path d="${starPath(hx, hy, 34, 5, 4, -50)}" fill="#fff"/><path d="${starPath(hx, hy, 18, 3, 4, -95)}" fill="#e8fbff" opacity=".9"/>
${glint(60, 46, 7, .85)}${glint(-74, -10, 5, .8)}`;
  },
  // ---- Loteria, bingo and slingo: four sub-layouts, chosen by game number
  bingo(c, R, g) {
    const look = bingoLook(g);
    const lay = look.lay, P4 = look.cards, BALL = look.balls;
    const alt = pickBy(`${lay}:scene:${g.id}`, 2);   // two games on the same scene get its two forms
    const ball = (x, y, r, n, col) => `<g transform="translate(${r1(x)} ${r1(y)})">${lit(C(0, 0, r), col, 3, 0)}<circle r="${r1(r * .56)}" fill="#fffdf4"/><path d="M${r1(-r * .9)},${r1(r * .2)} A${r},${r} 0 0 1 ${r1(-r * .2)},${r1(-r * .9)}" fill="none" stroke="${RIM}" stroke-width="1.2"/><text y="${r1(r * .22)}" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="${r1(r * .62)}" fill="#141418">${n}</text><ellipse cx="${r1(-r * .42)}" cy="${r1(-r * .46)}" rx="${r1(r * .26)}" ry="${r1(r * .12)}" fill="#fff" opacity=".6" transform="rotate(-35 ${r1(-r * .42)} ${r1(-r * .46)})"/></g>`;
    // a picture card: a Harpstar glyph in gold on a deep card. No captions, numbers or traditional figures
    const keys = Object.keys(GLYPH), g0 = R.int(0, keys.length - 1);
    const glyphAt = i => keys[(g0 + i * 3) % keys.length];
    const card = (x, y, rot, w, h, col, key, k = 1) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)})">${lit(RR(-w / 2, -h / 2, w, h, 6), col, 4)}<rect x="${r1(-w / 2 + 4)}" y="${r1(-h / 2 + 4)}" width="${w - 8}" height="${h - 8}" rx="4" fill="none" stroke="url(#mt)" stroke-width="1" opacity=".75"/>
<path d="${starPath(-w / 2 + 9, -h / 2 + 9, 3, 1, 4)}${starPath(w / 2 - 9, h / 2 - 9, 3, 1, 4)}" fill="#fff6d0" opacity=".8"/><g transform="scale(${k})">${GLYPH[key]('url(#mt)')}</g></g>`;
    if (lay === 'fan') {
      // a hand of picture cards fanned from one corner
      const n = alt ? 5 : 3, step = alt ? R.range(13, 16) : R.range(19, 23), lean = R.range(-8, 8);
      let out = '';
      for (let i = 0; i < n; i++) {
        const rot = lean + (i - (n - 1) / 2) * step;
        out += `<g transform="translate(0 70) rotate(${r1(rot)})">${card(0, -76, 0, 56, 80, P4[i % 4], glyphAt(i), .9)}</g>`;
      }
      return `${bloom(0, -6, 58, '#ffd34d', .3)}${out}${coin(R.pick([-58, 58]), 54, 11)}${glint(56, -56, 9)}${glint(-60, 18, 6, .8)}`;
    }
    if (lay === 'arch') {
      // one tall card standing on a stepped plinth, two smaller cards leaning on it
      const plinth = P([[-70, 70], [-70, 60], [-52, 60], [-52, 50], [52, 50], [52, 60], [70, 60], [70, 70]]);
      const side = R.range(14, 22);
      const wings = alt ? `${card(-44, 12, -side, 44, 64, P4[1], glyphAt(1), .72)}${card(44, 12, side, 44, 64, P4[2], glyphAt(2), .72)}`
        : `${lotusFan(-46, 50, -1.3)}${lotusFan(46, 50, 1.3)}${coin(-62, 58, 10)}${coin(62, 58, 10)}`;
      return `${bloom(0, -10, 62, '#ffe9a6', .45)}${wings}
${lit(plinth, 'url(#mt)', 4)}<path d="M0,50 H52 V60 H70 V70 H0Z" fill="#7a5410" opacity=".25"/>${card(0, -4, 0, 66, 96, P4[0], glyphAt(0), 1.45)}${hstar(0, -62, 10)}${glint(-62, -46, 8)}`;
    }
    if (lay === 'row') {
      // three cards standing in a row on a gold shelf, the middle one raised
      const t = R.range(-6, 6);
      const shelf = `${lit(RR(-80, 40, 160, 12, 3), 'url(#mt)', 4)}<path d="M-74,46 H74" stroke="#7a5410" stroke-width="1" stroke-dasharray="2 3"/>${lit(RR(-74, 52, 10, 16, 2), 'url(#mt)', 3, 1)}${lit(RR(64, 52, 10, 16, 2), 'url(#mt)', 3, 1)}`;
      return `${bloom(0, -6, 60, '#ffd34d', .35)}${shelf}${card(-52, 6, -6 + t, 46, 66, P4[1], glyphAt(1), .78)}${card(52, 6, 6 + t, 46, 66, P4[2], glyphAt(2), .78)}${card(0, -8, t / 2, 56, 82, P4[0], glyphAt(0), 1.05)}${glint(64, -48, 8)}${glint(-66, -40, 6, .85)}`;
    }
    if (lay === 'ring') {
      // round glyph tokens circling a big gold coin
      const n = R.pick([6, 7, 8]), r0 = R.range(0, 40);
      let out = '';
      for (let i = 0; i < n; i++) {
        const [x, y] = polar(64, r0 + i * 360 / n);
        out += `<g transform="translate(${x} ${y})">${lit(C(0, 0, 17), P4[i % 4], 3)}<circle r="14" fill="none" stroke="url(#mt)" stroke-width="1.6"/><g transform="scale(.56)">${GLYPH[glyphAt(i)]('url(#mt)')}</g></g>`;
      }
      const hub = alt ? coin(0, 0, 36) : `${lit(C(0, 0, 34), P4[0], 4)}<circle r="29" fill="none" stroke="url(#mt)" stroke-width="2"/>${hstar(0, 0, 24)}`;
      return `${bloom(0, 0, 62, '#ffe08a', .45)}<circle r="64" fill="none" stroke="url(#mt)" stroke-width="2" opacity=".8"/>${hub}${out}`;
    }
    if (lay === 'deck') {
      // a squared-up deck with its top card flipping up, more cards dealt beside it
      let deck = '';
      for (let i = 5; i >= 0; i--) deck += `<path d="${RR(-34 + i * 1.6, -46 + i * 2.2, 68, 96, 6)}" fill="${i ? shade(P4[0], 0, 0, -6 - i * 2) : P4[0]}" stroke="${INK}" stroke-opacity=".5" stroke-width="1.4"/>`;
      const m = alt ? -1 : 1;   // the second form deals to the other side
      return `${bloom(0, 0, 60, '#ffd34d', .35)}${card(58 * m, 24, 18 * m, 50, 72, P4[2], glyphAt(2), .82)}<g transform="translate(${-34 * m} 20) rotate(${-8 * m})">${deck}</g>
<g transform="translate(${-6 * m} -14) rotate(${r1(R.range(10, 18) * m)}) skewX(${-8 * m})">${card(0, 0, 0, 68, 98, P4[1], glyphAt(0), 1.3)}</g>${coin(48 * m, -48, 12)}${coin(66 * m, -32, 9)}${glint(-62 * m, -52, 8)}`;
    }
    if (lay === 'pixel') {
      // a pixel grid lit in the shape of the Harpstar four-point star
      const N = 9, s = 13;
      let px = '';
      for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) {
        const dx = Math.abs(q - 4), dy = Math.abs(r - 4), on = (dx === 0 && dy <= 4) || (dy === 0 && dx <= 4) || dx + dy <= 2;
        const col = on ? (dx + dy <= 1 ? '#fff3c4' : 'url(#mt)') : P4[(r + q) % 3 + 1];
        px += `<rect x="${-58.5 + q * s}" y="${-58.5 + r * s}" width="${s - 1.5}" height="${s - 1.5}" rx="1.5" fill="${col}"${on ? '' : ' opacity=".85"'}/>`;
      }
      return `${bloom(0, 0, 64, '#ffe08a', .5)}<g transform="rotate(${r1(R.range(-6, 6))})">${lit(RR(-66, -66, 132, 132, 8), P4[0], 4)}${px}<rect x="-62" y="-62" width="124" height="124" rx="6" fill="none" stroke="url(#mt)" stroke-width="2"/></g>
${ball(-64, 60, 13, R.int(1, 75), BALL[0])}${ball(66, 56, 11, R.int(1, 75), BALL[2])}`;
    }
    if (lay === 'daub') {
      // a daubed bingo card in perspective (gold stars stand in for a header, no words)
      let grid = '';
      for (let r = 0; r < 5; r++) for (let q = 0; q < 5; q++) {
        const x = -50 + q * 20, y = -36 + r * 16, free = r === 2 && q === 2;
        const n = free ? '' : String(q * 15 + R.int(1, 15));
        grid += `<rect x="${x}" y="${y}" width="19" height="15" fill="#fffdf4"/>` + (free ? `<path d="${starPath(x + 9.5, y + 7.5, 6, 2, 4)}" fill="url(#mt)"/>` : `<text x="${x + 9.5}" y="${y + 11}" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="9" fill="#1a1a2a">${n}</text>`);
        if (!free && R() < .32) grid += `<circle cx="${x + 9.5}" cy="${y + 7.5}" r="7.5" fill="${BALL[1]}" opacity=".6"/>`;
      }
      const head = [0, 1, 2, 3, 4].map(q => `<path d="${starPath(-40.5 + q * 20, -46, 5, 1.6, 4)}" fill="#fff3c4"/>`).join('');
      return `${bloom(0, 0, 56, '#ffe08a', .4)}<g transform="matrix(1 0 -.18 .86 0 4) rotate(${r1(R.range(-5, 5))})">${lit(RR(-58, -58, 116, 124, 7), P4[0], 4)}${head}<rect x="-51" y="-37" width="102" height="82" fill="${P4[3]}"/>${grid}</g>
<g transform="translate(54 40) rotate(-30)">${lit(RR(-10, -30, 20, 44, 6), BALL[1], 3)}${lit(RR(-7, 12, 14, 10, 3), '#141418', 0, 1)}</g>${glint(-56, -56, 9)}`;
    }
    if (lay === 'reel') {
      // a gold reel window holding a row of balls, with a pull lever
      let row = '';
      for (let i = 0; i < 5; i++) row += ball(-52 + i * 26, 0, 12, R.int(1, 75), BALL[i % 4]);
      return `${bloom(0, 0, 60, '#ffd34d', .35)}${lit(RR(-74, -30, 148, 60, 10), 'url(#mt)', 4)}<rect x="-68" y="-24" width="136" height="48" rx="6" fill="${P4[0]}"/><rect x="-68" y="-24" width="136" height="48" rx="6" fill="url(#vg)"/>
${row}<path d="M-68,-10 H68 M-68,10 H68" stroke="#fff" stroke-width="1" opacity=".18"/><path d="M74,-6 C88,-8 90,-30 86,-50" fill="none" stroke="${INK}" stroke-opacity=".5" stroke-width="7"/><path d="M74,-6 C88,-8 90,-30 86,-50" fill="none" stroke="url(#mt)" stroke-width="4"/>${lit(C(86, -54, 8), BALL[0], 3)}
${[-50, -25, 0, 25, 50].map(x => hstar(x, -46, x ? 7 : 11)).join('')}${lit(RR(-40, 36, 80, 14, 4), 'url(#mt)', 4)}${glint(-66, 54, 7)}`;
    }
    if (lay === 'rack') {
      // a gold rack of balls with the called ball held high
      let rack = '';
      for (let i = 0; i < 5; i++) rack += ball(-48 + i * 24, 26, 11, R.int(1, 75), BALL[i % 4]);
      return `${bloom(0, -10, 58, '#ffd34d', .35)}${lit(RR(-66, 36, 132, 16, 4), 'url(#mt)', 4)}<path d="M-60,44 H60" stroke="#7a5410" stroke-width="1" stroke-dasharray="2 3"/>${lit(RR(-66, 50, 10, 16, 2), 'url(#mt)', 3, 1)}${lit(RR(56, 50, 10, 16, 2), 'url(#mt)', 3, 1)}${rack}
<circle cy="-22" r="30" fill="none" stroke="url(#mt)" stroke-width="1.4" stroke-dasharray="2 3"/>${ball(0, -22, 21, R.int(1, 75), BALL[0])}${hstar(-40, -40, 8)}${hstar(40, -36, 6)}`;
    }
    // cage: a brass ball cage on a stand, with a crank, balls inside and two rolled out
    let wires = '';
    for (let i = 0; i < 5; i++) wires += `<ellipse cx="0" cy="-12" rx="${r1(52 * Math.cos(i * Math.PI / 10))}" ry="52" fill="none" stroke="url(#mt)" stroke-width="2"/>`;
    let inside = '';
    for (let i = 0; i < 7; i++) inside += `<g transform="translate(${r1(R.range(-30, 30))} ${r1(R.range(-30, 18))})"><circle r="9" fill="${BALL[i % 4]}" stroke="${INK}" stroke-opacity=".4"/><circle r="5" fill="#fffdf4"/><circle cx="-3.5" cy="-4" r="2" fill="#fff" opacity=".7"/></g>`;
    return `${bloom(0, -10, 58, '#ffd34d', .35)}${lit('M-40,62 L40,62 L28,36 L-28,36Z', P4[0], 4)}<path d="M-44,40 L-44,-12 M44,40 L44,-12" stroke="url(#mt)" stroke-width="5"/>
<circle cy="-12" r="52" fill="#000" opacity=".2"/>${inside}${wires}<path d="M-52,-12 H52 M0,-64 V40" stroke="url(#mt)" stroke-width="1.6"/><circle cy="-12" r="52" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="4"/><circle cy="-12" r="52" fill="none" stroke="url(#mt)" stroke-width="3"/>
<path d="M-40,-48 A52,52 0 0 1 -6,-64" fill="none" stroke="${RIM}" stroke-width="1.5"/>${lit(C(56, -12, 7), 'url(#mt)', 3, 1)}<path d="M56,-12 L70,-34" stroke="url(#mt)" stroke-width="4" stroke-linecap="round"/>${lit(RR(64, -46, 10, 14, 4), P4[1], 2, 1)}
${ball(-56, 50, 14, R.int(1, 75), BALL[0])}${ball(60, 54, 12, R.int(1, 75), BALL[2])}${glint(-56, -56, 8)}`;
  },
};


// Midground props for each theme (drawn small either side of the hero), so a scene is more
// than a hero with coins beside it. Keys are EMBLEMS names.
const PROPS = {
  cash: ['coins', 'bag'], bag: ['coins', 'coins'], coins: ['coins', 'bars'], bars: ['bars', 'coins'], vault: ['bars', 'coins'],
  chest: ['coins', 'gem'], fire: ['fire', 'coins'], seven: ['seven', 'star'], multi: ['multi', 'coins'], gem: ['gem', 'gem'],
  bolt: ['bolt', 'coins'], clover: ['clover', 'clover'], crown: ['gem', 'gem'], trophy: ['star', 'crown'], star: ['star', 'constellation'],
  constellation: ['star', 'star'], party: ['party', 'party'], wheel: ['coins', 'star'], word: ['star', 'star'], bingo: ['coins', 'star'],
  cards: ['coins', 'cards'], dice: ['cards', 'coins'], potion: ['potion', 'star'], heart: ['heart', 'heart'], fruit: ['fruit', 'fruit'],
  holiday: ['snow', 'holiday'], snow: ['snow', 'snow'], shield: ['star', 'star'],
  campfire: ['forest', 'star'], forest: ['coins', 'cash'], cloche: ['star', 'coins'], keys: ['coins', 'cash'],
  summit: ['star', 'coins'], treasury: ['gem', 'bars'], comet: ['star', 'constellation'],
};

const EMBLEMS = { ...LEGACY_EMBLEMS, ...WA_EMBLEMS };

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
  const theme = game.theme || legacyThemeFor({ state, name: game.name, cost, top: Number(game.top) || 0 }, R);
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
  const emblem = (LEGACY_EMBLEMS[theme] || LEGACY_EMBLEMS.rosette)(c, R, { ...game, state });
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

export { hash, rng, r1, shade, starPath, burstPath, polar, money, esc, finishFor, EMBLEMS, SERIF, SANS, PROPS, bingoLook, variantOf, lit, glint, coin };
