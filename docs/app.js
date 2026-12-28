'use strict';
const $ = s => document.querySelector(s);
const ST = window.ScratchState.current; // state.js: which state's data file this page reads
const DATA_URL = ST.data;
const POLL_MS = 5 * 60 * 1000;
const PUBLISH_DELAY_MS = 4 * 60 * 1000; // scheduled job + Pages deploy take a few minutes
const SIM_MAX_TICKETS = ScratchSession.MAX_TICKETS; // exact engine: docs/session.js
// Where "Did you win?" emails go. Leave empty to hide the email button.
const WIN_EMAIL = 'harpstarunlimited@gmail.com';
const VERDICT = {best: 'Higher model score', good: 'Higher model value', fair: 'Fair', skip: 'Skip'};

const store = {
  get(key, fallback) { try { const v = localStorage.getItem(ST.key(key)); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(ST.key(key), JSON.stringify(value)); } catch { /* private mode */ } },
};

let data = null, priceFilter = 'all', nextCheckAt = null;
const LIST_START = 8, LIST_STEP = 12;
let listLimit = LIST_START;
const simCache = new Map();

// ---------- formatting ----------
const money = x => x == null ? '—' : new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: x >= 100 ? 0 : 2}).format(x);
const whole = x => x == null ? '—' : new Intl.NumberFormat('en-US', {maximumFractionDigits: 0}).format(x);
const pct = x => x == null ? '—' : x > 0 && x < 0.0001 ? '<0.01%' : `${(x * 100).toFixed(x < 0.01 && x > 0 ? 2 : 0)}%`;
const cents = r => `${Math.round(r * 100)}¢`;
// Round a modeled count to 2 significant figures so it never looks more exact than it is.
const approx2 = x => x == null ? null : x < 100 ? Math.round(x) : Number(x.toPrecision(2));
// Tickets-left range: data file value when present, else computed here from the prize tiers.
// Small cash tiers (worth no more than the ticket) are cashed fast, so they cross-check the all-tier estimate.
function ticketsLeft(g) {
  if (g.est_remaining_low != null) return {mid: g.est_remaining, lo: g.est_remaining_low, hi: g.est_remaining_high};
  const small = g.tiers.filter(t => t.value != null && t.value <= g.cost);
  const tot = small.reduce((s, t) => s + t.total, 0), rem = small.reduce((s, t) => s + t.rem, 0);
  const alt = tot > 0 && g.printed ? Math.round(g.printed * rem / tot) : g.est_remaining;
  return {mid: g.est_remaining, lo: Math.min(g.est_remaining, alt), hi: Math.max(g.est_remaining, alt)};
}
// With only 1-3 top prizes left, "1 in N" swings a lot: show a span (plus or minus one prize).
function topSpan(g) {
  if (g.top_one_in_range) return g.top_one_in_range;
  const e = g.est_remaining;
  return e > 0 && g.top_rem >= 1 && g.top_rem <= 3 ? [Math.round(e / (g.top_rem + 1)), Math.round(e / Math.max(g.top_rem - 1, 0.5))] : null;
}
function freeReturn(g) {
  if (g.rtp_with_free != null) return g.rtp_with_free;
  const free = g.tiers.filter(t => t.value == null && /free\s+ticket/i.test(t.label)).reduce((s, t) => s + t.rem, 0);
  if (!free || !g.est_remaining) return null;
  const known = g.tiers.reduce((s, t) => s + (t.value ?? 0) * t.rem, 0);
  return (known + free * g.cost) / (g.est_remaining * g.cost);
}
const safe = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
function ago(date) {
  const s = Math.max(0, (Date.now() - date) / 1000);
  if (s < 90) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400 * 2) return `${Math.round(s / 3600)} hr ago`;
  return `${Math.round(s / 86400)} days ago`;
}
function sourceLabel(text) { // "9/25/2026 12:35:05 AM" (Pacific time) -> "9/25 12:35 AM PT"
  const m = /^(\d+)\/(\d+)\/\d+ (\d+:\d+)(?::\d+)? ([AP]M)$/.exec(String(text).trim());
  return m ? `${+m[1]}/${+m[2]} ${m[3].replace(/^0/, '')} ${m[4]} ${ST.tz}` : String(text);
}

// ---------- exact session outcomes ----------
/** Exact outcome probabilities for n independent tickets (see docs/session.js). */
function simulate(g, n) {
  const key = `${g.id}:${n}:${data.generated_at}`;
  if (!simCache.has(key)) simCache.set(key, ScratchSession.exactSession(g.tiers, g.cost, n));
  return simCache.get(key);
}
const ticketsFor = (budget, g) => Math.min(SIM_MAX_TICKETS, Math.floor(budget / g.cost));

// ---------- plain-English wins ----------
const OUTCOMES = [
  {key: 'nothing', label: 'Win nothing', cls: 'o-nothing', icon: '✖'},
  {key: 'some', label: 'Win some back, still down', cls: 'o-some', icon: '↘'},
  {key: 'back', label: 'Get exactly your money back', cls: 'o-back', icon: '＝'},
  {key: 'ahead', label: 'Come out ahead', cls: 'o-ahead', icon: '$'},
  {key: 'unknown', label: 'Win a non-cash prize (cash value unknown)', cls: 'o-unknown', icon: '?'},
];
const shownOutcomes = sim => OUTCOMES.filter(o => o.key !== 'unknown' || sim.unknown > 0);
/** The ten people always add up to 10, and winners are never rounded up (best.js, same as the game panel). */
function outOfTen(sim) { const c = ScratchBest.crowd(sim); return shownOutcomes(sim).map(o => c[o.key]); }
function outcomeBlock(sim, each = '') {
  const list = shownOutcomes(sim), ten = outOfTen(sim);
  const people = list.flatMap((o, i) => Array(ten[i]).fill(o)).map((o, k) => `<span class="person ${o.cls}" style="--i:${k}" title="${o.label}">${o.icon}</span>`).join('');
  const lines = list.map((o, i) => `<li><i class="${o.cls}"></i><span>${o.label}</span><b>${o.key === 'ahead' ? ScratchBest.percent(sim.ahead) : pct(sim[o.key])}</b><small>${ten[i]} of 10</small></li>`).join('');
  const big = sim.big == null ? 'not calculated at this size' : sim.big > 0 ? `about 1 in ${whole(Math.max(1, 1 / sim.big))} tries` : 'impossible with these prizes';
  return `
    <div class="outcomes">
      <p class="outcome-head">If 10 people each spend <b>${money(sim.spent)}</b> ${each ? `(${each})` : 'this way'}:</p>
      <div class="people" aria-hidden="true">${people}</div>
      <ul class="outcome-list">${lines}</ul>
      ${sim.unknown > 0 && pct(sim.ahead) !== pct(sim.aheadHigh) ? `<p class="fineprint">A non-cash prize has no published cash value, so “come out ahead” is somewhere between <b>${pct(sim.ahead)}</b> and <b>${pct(sim.aheadHigh)}</b>. It is not counted as $0.</p>` : ''}
      <p class="fineprint">Big wins (5× your money or more): ${big}. Typical cash back: ${money(sim.median)}. Average cost of playing: <b class="neg">${sim.meanIsFloor ? 'at most ' : ''}${money(sim.spent - sim.mean)}</b>.</p>
      <p class="fineprint">That's an average, not a promise for any 10 people, and winners are rounded down.</p>
      ${each ? '' : `<p class="fineprint">${evidenceChip('modeled')} Exact math, not a simulation: every prize tier is included, even one-in-a-million prizes. It assumes each ticket is an independent draw at the modeled odds; the real unsold pool is unknown. Annuities use nominal totals before tax.</p>`}
    </div>`;
}

// ---------- evidence: what kind of number is this? ----------
const EVIDENCE = {
  published: ['Published', ST.evidence],
  derived: ['Derived', 'Exact arithmetic on the published launch prize table'],
  modeled: ['Modeled', 'Depends on an assumption: claims track sales, winners and losers leave the pool evenly'],
  unknown: ['Unknown', 'The needed input is not public'],
};
function evidenceChip(kind) { const [label, why] = EVIDENCE[kind]; return `<span class="ev ev-${kind}" title="${why}">${label}</span>`; }
/** Launch-day numbers from the printed prize table: exact, no model needed. */
function launchFacts(g) {
  const printed = g.printed || 0, sumBy = f => g.tiers.filter(f).reduce((s, t) => s + t.total, 0);
  if (!printed) return {any: null, profit: null};
  return {any: sumBy(() => true) / printed, profit: sumBy(t => t.value != null && t.value > g.cost) / printed};
}
const oneIn = p => p > 0 ? `1 in ${p >= 0.1 ? (1 / p).toFixed(1) : whole(1 / p)}` : '—';
function topOdds(g) {
  if (!g.top_one_in) return '0 unclaimed reported';
  const span = topSpan(g);
  if (span) return `Roughly 1 in ${whole(approx2(span[0]))} to ${whole(approx2(span[1]))} <small class="muted">(only ${g.top_rem} left: a rough sensitivity range, not a confidence interval${g.top_rem === 1 ? '; if the last one is already claimed, the chance is zero' : ''})</small>`;
  return `About 1 in ${whole(approx2(g.top_one_in))}`;
}
function leftText(g) {
  const t = ticketsLeft(g);
  const mid = whole(approx2(t.mid)), lo = approx2(t.lo), hi = approx2(t.hi);
  const gap = t.hi > 0 ? (t.hi - t.lo) / t.hi : 0;
  const warn = gap >= 0.2 ? ` <b>The two methods disagree by ${Math.round(gap * 100)}%, so treat this loosely.</b>` : '';
  return lo === hi ? `About ${mid}` : `About ${mid} <small class="muted">(two-method range ${whole(lo)} to ${whole(hi)}, not a statistical interval)${warn}</small>`;
}
function freeRow(g) {
  const f = freeReturn(g);
  return f == null ? '' : `<div><small>Up to: return if free tickets count at ticket price ${evidenceChip('modeled')}</small><b>${cents(f)}</b><small class="muted">Face-value assumption, not cash. A free ticket really pays back about its game's return, so the true figure sits between the lower number above (free tickets as $0) and this one.</small></div>`;
}
function truthPanel(g) {
  const L = launchFacts(g), floor = g.rtp_is_floor ? '≥' : '';
  let i = 0;
  const cell = (icon, q, big, sub, kind) => `<div class="truth-cell" style="--i:${i++}"><span class="truth-icon" aria-hidden="true">${icon}</span><small>${q}</small><b>${big}</b><span>${sub}</span>${evidenceChip(kind)}</div>`;
  return `<div class="truth" role="group" aria-label="Four separate questions about ${safe(g.name)}">
    ${cell('🎟️', 'Any prize at all', oneIn(L.any), 'at launch, incl. prizes ≤ ticket price', 'derived')}
    ${cell('💵', 'A prize that beats the ticket price', oneIn(L.profit), `now ${oneIn(g.p_profit)} if the model holds`, 'derived')}
    ${cell('🪙', 'Cash returned per $1', `${floor}${cents(g.rtp)}`, `long-run average · ${cents(g.launch_rtp)} at launch`, 'modeled')}
    ${cell('👑', 'Top prizes unclaimed', `${g.top_rem} of ${g.top_total}`, `${safe(g.top_label)} · unclaimed is not the same as unsold`, 'published')}
  </div>`;
}
function tierKind(t, g) {
  if (t === g.tiers[0]) return ['Top prize', 'k-top'];
  if (t.value == null) return ['Non-cash', 'k-profit'];
  if (t.value < g.cost) return ['Less than ticket', 'k-less'];
  if (t.value === g.cost) return ['Money back', 'k-back'];
  if (t.value >= g.cost * 20) return ['Big win', 'k-big'];
  return ['Profit', 'k-profit'];
}
function winTruth(g) {
  const all = g.tiers.reduce((a, t) => a + t.p, 0) || 1;
  const small = g.tiers.filter(t => t.value != null && t.value <= g.cost).reduce((a, t) => a + t.p, 0);
  const profit = g.tiers.filter(t => t.value != null && t.value > g.cost).reduce((a, t) => a + t.p, 0);
  return `Published overall odds are about <b>1 in ${g.odds.toFixed(1)}</b> for any listed prize. In our remaining-prize model, <b>${pct(small / all)}</b> of prize outcomes return the ticket price or less. ${profit ? `A prize larger than one ticket's price is modeled at about <b>1 in ${whole(1 / profit)}</b> tickets.` : 'No unclaimed prize larger than the ticket price is reported in this snapshot.'} That is different from making a profit across a whole session.`;
}

// ---------- rendering ----------
// The game number, large, with the name. A state that shares no names (North Carolina) shows the number alone.
function gameTitle(g, after = '') { return `<span class="game-no"><small>Game</small> #${safe(g.id)}</span>${ST.numbersOnly ? '' : safe(g.name)}${after}`; }
function scoreBadge(g) { return `<span class="score v-${g.verdict}" title="Value Rating"><b>${g.score}</b><small>${VERDICT[g.verdict]}</small></span>`; }
// Washington shows Scratchtastic's own original ticket art (tiles/wa/<id>.svg, drawn by tiles/build.mjs on every
// data refresh) in place of the state's ticket pictures. A state that shares no ticket art (North Carolina) gets a
// plain number plate. Other states show the state's own picture.
const TILE_DIR = 'tiles/wa/';
// Washington cards: the drawn art with its words laid on top as live text (tiles/card.js), so Chromo Shift can recolour them.
function stCard(g) { return ST.code === 'wa' && window.ScratchCard ? window.ScratchCard.card(g, TILE_DIR) : ''; }
// The picture this state's tab already shows for a game, or nothing.
function ownArt(g) { return stCard(g) || (g.img ? `<img src="${safe(g.img)}" alt="" loading="lazy" onerror="this.remove()">` : ''); }
function artOf(g) { return ST.code === 'wa' ? TILE_DIR + String(g.id).replace(/[^0-9A-Za-z-]/g, '') + '.svg?v=3' : g.img; }
function plate(g, cls = '') { return `<span class="num-plate ${cls}" aria-hidden="true"><b>#${safe(g.id)}</b><small>${money(g.cost)}</small></span>`; }
function thumb(g, live = true) { if (live && stCard(g)) return `<span class="thumb st-thumb">${stCard(g)}</span>`; return artOf(g) ? `<img class="thumb" src="${safe(artOf(g))}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : plate(g, 'thumb'); }
// Each game's own page: the dated report where a state has them, else the state's official game page.
function gameLink(g, text) {
  if (ST.games) return `<a href="${ST.games}${encodeURIComponent(g.id)}/">${text} ↗</a>`;
  const url = g.extra?.game_url;
  return /^https:\/\//.test(url || '') ? `<a href="${safe(url)}" target="_blank" rel="noopener">${safe(ST.officialLink || 'Official game page')} ↗</a>` : '';
}

// The scheduled robot (GitHub Action) only commits when WA's numbers change,
// so "last checked" comes from robot.json (written at each deploy) instead of the data file.
const ROBOT_STATUS = ST.robot; // written by the deploy workflow
let robot = null, robotFetchedAt = 0;
async function loadRobot() {
  if (Date.now() - robotFetchedAt < 4 * 60 * 1000) return;
  robotFetchedAt = Date.now();
  try {
    const r = await fetch(ROBOT_STATUS + '?t=' + Date.now(), {cache: 'no-store'});
    const run = r.ok ? await r.json() : null;
    if (run) robot = {at: new Date(run.at), status: 'completed', ok: run.ok !== false};
  } catch { /* offline or rate-limited: keep the last known value */ }
  if (data) renderStatus();
}

function renderStatus() {
  $('#source-line').innerHTML = `${safe(ST.sourceLine)}: <b>${safe(sourceLabel(data.source_updated))}</b> · ${data.game_count} games`;
  let statusDot = '🟡', statusText = 'Checking…';
  if (robot) {
    const stale = Date.now() - robot.at > 24 * 60 * 60 * 1000;
    if (robot.status !== 'completed') {
      statusDot = '🟡';
      statusText = 'Checking…';
    } else if (!robot.ok) {
      statusDot = '🔴';
      statusText = 'Sync failed';
    } else if (stale) {
      statusDot = '🟡';
      statusText = 'Data aging';
    } else {
      statusDot = '🟢';
      statusText = 'Recent check';
    }
  }
  $('#changed-line').textContent = `${statusDot} ${statusText}`;

  // Show the source snapshot and local data generation time separately.
  const lotterySyncTime = sourceLabel(data.source_updated);
  const ourSyncTime = new Date(data.generated_at).toLocaleTimeString('en-US', {hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: ST.zone}) + ' ' + ST.tz;
  $('#sync-line').innerHTML = `<small>Published source timestamp: ${safe(lotterySyncTime)} · Data file generated: ${ourSyncTime}. A recent check does not prove live ticket inventory.</small>`;
}

function nextCheck(minutes) {
  const now = new Date(), d = new Date(now);
  d.setSeconds(0, 0);
  for (let i = 0; i < 120; i++) { d.setMinutes(d.getMinutes() + 1); if (minutes.includes(d.getUTCMinutes())) return d; }
  return new Date(now.getTime() + 30 * 60000);
}

function tick() {
  if (!data) return;
  if (!nextCheckAt || Date.now() > nextCheckAt.getTime() + PUBLISH_DELAY_MS) {
    if (nextCheckAt) load(true);
    nextCheckAt = nextCheck(data.check_minutes || [7, 37]);
    robotFetchedAt = 0; loadRobot();
  }
  const left = nextCheckAt - Date.now();
  const span = 60000 * 60 / (data.check_minutes || [7, 37]).length;
  if (left > 0) {
    const m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
    $('#countdown').textContent = `${m}:${String(s).padStart(2, '0')}`;
  } else {
    $('#countdown').textContent = 'checking…';
  }
  const frac = Math.max(0, Math.min(1, left / span));
  $('#ring-fg').style.strokeDashoffset = String(97.4 * (1 - frac));
  if (Date.now() % 30000 < 1000) renderStatus();
}

function renderTicketGallery() {
  const gallery = $('#ticket-gallery');
  if (!gallery) return;
  // A representative spread by ticket price, independent of the model score.
  const games = [...data.games].sort((a, b) => a.cost - b.cost || String(a.name).localeCompare(String(b.name)));
  const selected = [];
  for (const price of [...new Set(games.map(g => g.cost))]) {
    selected.push(...games.filter(g => g.cost === price).slice(0, 2));
  }
  gallery.innerHTML = selected.slice(0, 12).map((g, i) => `<button class="gallery-ticket" data-id="${g.id}" style="--tilt:${i % 2 ? 3 : -3}deg"><span class="gallery-picture">${stCard(g) || (artOf(g) ? `<img src="${safe(artOf(g))}" alt="${ST.code === 'wa' ? `Scratchtastic art for game #${safe(g.id)}` : `${safe(g.name)} scratch ticket`}" loading="lazy" onerror="this.hidden=true">` : plate(g, 'big'))}</span><span class="gallery-price">${money(g.cost)}</span><b>${safe(g.name)}</b><small>Explore prizes ↗</small></button>`).join('');
}

function renderTicketGallery() {
  const gallery = $('#ticket-gallery');
  if (!gallery) return;
  // A representative spread by ticket price, independent of the model score.
  const games = [...data.games].sort((a, b) => a.cost - b.cost || String(a.name).localeCompare(String(b.name)));
  const selected = [];
  for (const price of [...new Set(games.map(g => g.cost))]) {
    selected.push(...games.filter(g => g.cost === price).slice(0, 2));
  }
  gallery.innerHTML = selected.slice(0, 12).map((g, i) => `<button class="gallery-ticket" data-id="${g.id}" style="--tilt:${i % 2 ? 3 : -3}deg"><span class="gallery-picture">${stCard(g) || (artOf(g) ? `<img src="${safe(artOf(g))}" alt="${ST.code === 'wa' ? `Scratchtastic art for game #${safe(g.id)}` : `${safe(g.name)} scratch ticket`}" loading="lazy" onerror="this.hidden=true">` : plate(g, 'big'))}</span><span class="gallery-price">${money(g.cost)}</span><b>${safe(g.name)}</b><small>Explore prizes ↗</small></button>`).join('');
}

function budget() { const b = Number($('#budget').value); return Number.isFinite(b) && b > 0 ? b : 0; }

function renderPick() {
  const b = budget();
  store.set('budget', b);
  const affordable = data.games.filter(g => g.cost <= b && g.verdict !== 'skip');
  const pool = affordable.length ? affordable : data.games.filter(g => g.cost <= b);
  if (!pool.length) { $('#pick-body').innerHTML = `<p class="muted">The cheapest ticket is ${money(Math.min(...data.games.map(g => g.cost)))}. Raise your budget to see a pick.</p>`; return; }
  const best = [...pool].sort((a, b2) => b2.score - a.score || b2.rtp - a.rtp)[0];
  const n = ticketsFor(b, best), sim = simulate(best, n);
  const alts = pool.filter(g => g.id !== best.id).slice(0, 3);
  $('#pick-body').innerHTML = `
    <p class="eyebrow">Highest model score within your ${money(b)} limit</p>
    <button class="pick" data-id="${best.id}">
      ${thumb(best)}
      <div class="pick-main"><h3>${gameTitle(best)}</h3><p>${money(best.cost)} ticket · <b>${n}</b> in this example</p></div>
      ${scoreBadge(best)}
    </button>
    ${truthPanel(best)}
    ${outcomeBlock(sim)}
    <p class="win-truth">${winTruth(best)}</p>
    <p class="fineprint">Exact calculation for ${n} ticket${n === 1 ? '' : 's'}${n === SIM_MAX_TICKETS ? ' (capped at ' + SIM_MAX_TICKETS + ')' : ''}. 1 in 10 sessions get back ${sim.p90AtLeast ? 'at least ' : ''}${money(sim.p90)} or more.</p>
    ${alts.length ? `<p class="eyebrow">Other games to compare</p><div class="alts">${alts.map(g => `<button class="alt" data-id="${g.id}">${thumb(g, false)}<span>${safe(g.name)}<small>${money(g.cost)} · beats ticket price ${oneIn(g.p_profit)} (model)</small></span>${scoreBadge(g)}</button>`).join('')}</div>` : ''}`;
}

function renderNew() {
  const seen = new Set(store.get('seen-ids', []));
  const fresh = data.games.filter(g => g.is_new);
  const dot = $('#live-dot'); if (dot && fresh.some(g => !seen.has(g.id)) && seen.size) dot.hidden = false;
  fresh.sort((a, b) => (b.first_seen || '').localeCompare(a.first_seen || '') || a.sold_pct - b.sold_pct);
  $('#new-list').innerHTML = fresh.length ? fresh.map(g => `
    <button class="new-card" data-id="${g.id}">
      ${!seen.has(g.id) && seen.size ? '<span class="dot-new">NEW TO YOU</span>' : ''}
      ${stCard(g) || (artOf(g) ? `<img src="${safe(artOf(g))}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : plate(g, 'big'))}
      <b>${gameTitle(g)}</b>
      <small>${money(g.cost)} · top ${safe(g.top_label)} · ${g.top_rem}/${g.top_total} unclaimed</small>
      <small>${g.first_seen ? `Added ${ago(new Date(g.first_seen))}` : `${pct(1 - g.sold_pct)} of prizes unclaimed`}</small>
      ${scoreBadge(g)}
    </button>`).join('') : '<p class="muted">No brand-new games right now. You\'ll see them here the day they show up.</p>';
}

function renderFeed() {
  const icon = {new_game: '🆕', top_claimed: '💰', top_gone: '⛔', retired: '📦'};
  const ev = data.events.slice(0, 12);
  $('#feed-list').innerHTML = ev.length ? ev.map(e => `<div class="event"><span>${icon[e.kind] || '•'}</span><div><b>${safe(e.name)}</b><p>${safe(e.message)}</p></div><time>${ago(new Date(e.t))}</time></div>`).join('')
    : '<p class="muted">Tracking started. New games, claimed top prizes and retired games will show up here.</p>';
}

function renderList() {
  const prices = [...new Set(data.games.map(g => g.cost))].sort((a, b) => a - b);
  $('#price-chips').innerHTML = ['all', ...prices].map(p => `<button type="button" data-p="${p}" class="${String(p) === String(priceFilter) ? 'on' : ''}">${p === 'all' ? 'All' : money(p)}</button>`).join('');
  const sort = $('#sort').value, hide = $('#hide-gone').checked;
  let list = data.games.filter(g => (priceFilter === 'all' || g.cost === Number(priceFilter)) && (!hide || g.top_rem > 0));
  const by = {score: (a, b) => b.score - a.score, chance: (a, b) => b.p_profit - a.p_profit || ScratchBest.loss(a) - ScratchBest.loss(b), rtp: (a, b) => b.rtp - a.rtp, top: (a, b) => (a.top_one_in ?? Infinity) - (b.top_one_in ?? Infinity), cost: (a, b) => a.cost - b.cost || b.score - a.score};
  list = list.sort(by[sort]);
  const total = list.length, more = Math.max(0, total - listLimit);
  $('#game-count').textContent = more ? `${Math.min(listLimit, total)} of ${total}` : `${total} shown`;
  $('#game-list').innerHTML = list.slice(0, listLimit).map((g, i) => `
    <button class="row${ST.numbersOnly ? ' plain' : ''}" data-id="${g.id}">
      ${ST.numbersOnly ? '' : thumb(g)}
      <span class="row-main"><b>${gameTitle(g, g.is_new ? ' <em class="tag-new">NEW</em>' : '')}</b>
        <span class="row-facts">$${g.cost} · <span>top prize ${safe(g.top_label)}</span></span></span>
      <span class="rank" aria-label="Rank ${i + 1}">${i + 1}</span>
      <span class="row-strip">
        <span class="row-pair"><span><b>${ScratchBest.percent(g.p_profit)}</b><small>beat price</small></span><span><b>${g.rtp_is_floor ? '≥' : ''}${cents(g.rtp)}</b><small>per $1</small></span></span>
        <span class="row-pair"><span><b>${whole(g.top_rem)} left</b><small>top prizes</small></span><span class="row-score v-${g.verdict}" title="Value Rating: ${VERDICT[g.verdict]}"><b>${g.score}</b><small>score</small></span></span>
      </span>
    </button>`).join('') + (more ? `<button type="button" class="deal-more" id="deal-more"><span aria-hidden="true">🃏</span> Deal ${Math.min(LIST_STEP, more)} more <small>${more} left</small></button>` : '') || '<p class="muted">No games match.</p>';
}

function openDetail(id) {
  const g = data.games.find(x => String(x.id) === String(id));
  if (!g) return;
  const b = Math.max(budget(), g.cost), n = ticketsFor(b, g), sim = simulate(g, n);
  const drift = g.drift * 100;
  const categories = ScratchProbability.categories(g.tiers, g.cost);
  $('#detail-body').innerHTML = `
    <div class="detail-head">${stCard(g) ? `<span class="st-head">${stCard(g)}</span>` : artOf(g) ? `<img src="${safe(artOf(g))}" alt="" onerror="this.style.visibility='hidden'">` : plate(g, 'head')}<div><h3>${gameTitle(g)}</h3><p>${money(g.cost)} · ${gameLink(g, 'Dated report')}</p></div></div>
    ${g.top_rem === 0 ? `<p class="panel-gone"><b>No top prizes left.</b> The lottery's report of ${safe(ScratchBest.day(data.source_updated))} shows the biggest prize is gone, so this game is on the “Don't get these” list. Smaller prizes may be left.</p>` : ''}
    <div class="panel-answer">${ScratchBest.answer(g)}<span class="best-avg">${ScratchBest.average(g)}</span></div>
    ${outcomeBlock(simulate(g, 1), 'one ticket each')}
    <div class="panel-facts">
      <div><small>Any prize, even just your money back</small><b>1 in ${g.odds}</b><small>printed by the lottery</small></div>
      <div><small>Paid back per $1</small><b>${g.rtp_is_floor ? 'at least ' : 'about '}${cents(g.rtp)}</b><small>average, our estimate</small></div>
    </div>
    ${ScratchBest.three(g)}
    <p class="fineprint">No ticket is due to win, and these are estimates from the lottery's report of ${safe(sourceLabel(g.source_updated || data.source_updated))}. They assume winning and losing tickets sell at the same pace.</p>
    ${n > 1 ? `<details class="more"><summary>What happens if I spend ${money(n * g.cost)}?</summary>
      <p class="eyebrow">With ${money(n * g.cost)} (${n} ticket${n === 1 ? '' : 's'})</p>
      ${outcomeBlock(sim)}
    </details>` : ''}
    <details class="more"><summary>Every prize and its odds</summary>
      <div class="table-wrap"><table class="prize-table"><thead><tr><th>Prize</th><th>Odds</th><th>Your chance</th></tr></thead><tbody>
        ${g.tiers.map(t => { const [kind, cls] = tierKind(t, g); return `<tr class="${t.rem ? '' : 'gone'}"><td><b>${safe(t.label)}</b> <span class="kind ${cls}">${kind}</span><small class="left">${whole(t.rem)} of ${whole(t.total)} unclaimed</small></td><td>${t.p ? `modeled 1 in ${whole(1 / t.p)}` : '0 unclaimed reported'}</td><td>${t.p ? pct(1 - Math.pow(1 - t.p, n)) : '0% modeled'}</td></tr>`; }).join('')}
      </tbody></table></div>
      <p class="fineprint">“Your chance” is for ${n} ticket${n === 1 ? '' : 's'}. “Unclaimed” is a claim report, not verified store inventory. ${ST.abbr} source timestamp ${safe(sourceLabel(g.source_updated))}.</p>
    </details>
    <details class="more"><summary>All the numbers, and where they come from</summary>
      <p class="win-truth">${winTruth(g)}</p>
      ${truthPanel(g)}
      <details class="score-detail"><summary>Value Rating ${scoreBadge(g)} <small>a comparison formula, not a chance of winning</small></summary>
        <p class="fineprint">Rank ${g.rank} of ${data.game_count}. The rating blends modeled return, change since launch and top-prize share. It has not been shown to predict results.</p>
        <ul class="reasons">${g.reasons.map(r => `<li>${safe(r)}</li>`).join('')}</ul>
      </details>
      <div class="stats four">
        <div><small>Return now ${evidenceChip('modeled')}</small><b>${g.rtp_is_floor ? '≥' : ''}${cents(g.rtp)}</b></div>
        <div><small>Return at launch ${evidenceChip('derived')}</small><b>${cents(g.launch_rtp)}</b></div>
        <div><small>Prize pattern change</small><b class="${drift >= 0 ? 'pos' : 'neg'}">${drift >= 0 ? '+' : ''}${drift.toFixed(1)}</b></div>
        <div><small>Winning prizes claimed ${evidenceChip('derived')}</small><b>${pct(g.sold_pct)}</b></div>
        <div><small>Original published odds, any prize ${evidenceChip('published')}</small><b>About 1 in ${g.odds}</b><small class="muted">Set when printed. Not a current probability; it does not change as tickets sell.</small></div>
        <div><small>Top-prize odds ${evidenceChip('modeled')}</small><b>${topOdds(g)}</b></div>
        <div><small>Estimated tickets remaining, two-method range ${evidenceChip('modeled')}</small><b>${leftText(g)}</b></div>${freeRow(g)}
        <div><small>Store stock / sell-out ${evidenceChip('unknown')}</small><b>Unknown</b></div>
      </div>
      <p class="eyebrow">One ticket, three different outcomes</p>
      <div class="stats">
        <div><small>Any listed prize · modeled</small><b>${pct(categories.any)}</b></div>
        <div><small>Price returned · modeled</small><b>${pct(categories.breakEven)}</b></div>
        <div><small>Prize above price · modeled</small><b>${pct(categories.profit)}</b></div>
      </div>
      <p class="fineprint">Expected net per ticket: ${categories.expectedNet == null ? `unknown full value; cash-only floor ${money(categories.expectedPayout - g.cost)}` : `${money(categories.expectedNet)} modeled`}. This is an average, not a typical payout. A prize above one ticket's price may still leave a multi-ticket session down.</p>
      <p class="fineprint"><b>Evidence:</b> Published = ticket price, overall odds and reported prize claims. Derived = counts from that report. Modeled = remaining-ticket estimate, return and session chances. Unknown = actual unsold inventory, claim delay and store stock. The published odds denominator is rounded, so model estimates are not exact. Tickets left is estimated from the published odds and the prizes still unclaimed; the range also uses the small cash prizes, which are cashed faster. ${safe(ST.counts || '')}</p>
    </details>
    <p>${gameLink(g, "Read this game's dated, shareable prize report")}</p>`;
  $('#detail').showModal();
  $('#detail-body').scrollTop = 0;
  window.Feel?.reveal(4);
}

// ---------- tracker ----------
function renderTracker() {
  const log = store.get('results-log', []);
  $('#log-game').innerHTML = '<option value="">Game…</option>' + [...data.games].sort((a, b) => a.name.localeCompare(b.name)).map(g => `<option value="${g.id}">${safe(g.name)} (${money(g.cost)})</option>`).join('');
  const spent = log.reduce((s, r) => s + r.spent, 0), won = log.reduce((s, r) => s + r.won, 0), net = won - spent;
  $('#log-summary').innerHTML = log.length ? `<div class="stats"><div><small>Spent</small><b>${money(spent)}</b></div><div><small>Won</small><b>${money(won)}</b></div><div><small>Net</small><b class="${net >= 0 ? 'pos' : 'neg'}">${money(net)}</b></div></div>` : '<p class="muted">Log what you buy and win to see your real net over time.</p>';
  $('#log-list').innerHTML = log.slice(-8).reverse().map((r, i) => `<div class="log-row"><span>${safe(r.date)}</span><b>${safe(r.name)}</b><span class="${r.won - r.spent >= 0 ? 'pos' : 'neg'}">${money(r.won - r.spent)}</span><button class="ghost small" data-del="${log.length - 1 - i}" aria-label="Delete">✕</button></div>`).join('');
}

// ---------- did you win? ----------
function renderWinBox() {
  const current = $('#win-game').value;
  $('#win-game').innerHTML = '<option value="">Which game?</option>' + [...data.games].sort((a, b) => a.name.localeCompare(b.name)).map(g => `<option value="${g.id}">${safe(g.name)} (${money(g.cost)})</option>`).join('');
  $('#win-game').value = current;
  $('#win-email').hidden = !WIN_EMAIL;
  const oddsCurrent = $('#odds-game').value;
  $('#odds-game').innerHTML = '<option value="">— Any game —</option>' + [...data.games].sort((a, b) => a.name.localeCompare(b.name)).map(g => `<option value="${g.id}">${safe(g.name)} ($${g.cost})</option>`).join('');
  $('#odds-game').value = oddsCurrent;
  const labCurrent = $('#lab-game').value;
  $('#lab-game').innerHTML = '<option value="">Choose a game…</option>' + [...data.games].sort((a,b)=>a.name.localeCompare(b.name)).map(g=>`<option value="${g.id}">${safe(g.name)} · ${money(g.cost)} · #${g.id}</option>`).join('');
  $('#lab-game').value = labCurrent || '';
  renderGameProbabilityLab();
  renderOdds();
}
$('#win-form').addEventListener('submit', e => {
  e.preventDefault();
  if (!WIN_EMAIL) return;
  const g = data?.games.find(x => String(x.id) === $('#win-game').value);
  const amount = Number($('#win-amount').value) || 0;
  const name = $('#win-name').value.trim();
  if (amount >= 100) window.playJackpot();
  const subject = `I won${amount ? ` ${money(amount)}` : ''}${g ? ` on ${g.name}` : ''}! 🎉`;
  const body = [`Game: ${g ? `${g.name} (${money(g.cost)})` : 'not picked'}`, `Won: ${amount ? money(amount) : 'not given'}`,
    name ? `From: ${name}` : '', '', $('#win-comment').value.trim(), '', '— sent from Scratchtastic by Harpstar'].filter((l, i) => l || i > 2).join('\n');
  location.href = `mailto:${WIN_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

// ---------- new-ticket alerts ----------
function checkNewForUser() {
  const seen = store.get('seen-ids', null), ids = data.games.map(g => g.id);
  if (seen) {
    const fresh = data.games.filter(g => !seen.includes(g.id));
    if (fresh.length) {
      const names = fresh.map(g => g.name).join(', ');
      showBanner(`🆕 ${fresh.length} new ticket${fresh.length > 1 ? 's' : ''} since your last visit: ${names}`);
      if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
        navigator.serviceWorker?.ready.then(r => r.showNotification(`New ${ST.abbr} scratch tickets`, {body: names, icon: 'icons/icon-192.png', tag: 'new-tickets'}))
          .catch(() => new Notification(`New ${ST.abbr} scratch tickets`, {body: names}));
      }
    }
  }
  renderNew();
  store.set('seen-ids', [...new Set([...(seen || []), ...ids])]);
}

function showBanner(text) { const b = $('#banner'); b.textContent = text; b.hidden = false; }

// ---------- data ----------
async function load(quiet = false) {
  loadRobot();

  document.body.classList.add('loading');
  try {
    const r = await fetch(`${DATA_URL}?t=${Math.floor(Date.now() / 60000)}`, {cache: 'no-store'});
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const next = await r.json();
    const changed = !data || next.generated_at !== data.generated_at;
    if (changed) {
      if (data && quiet) showBanner('✨ Fresh lottery data just loaded.');
      data = next; simCache.clear();
      renderStatus(); renderTicketGallery(); renderPick(); renderFeed(); renderList(); renderTracker(); renderWinBox(); finder.update(data.games); best.update(data.games, data.source_updated); sideAlerts.update(best.gone()); checkNewForUser();
    } else renderStatus();
  } catch (e) {
    if (!data) $('#pick-body').innerHTML = `<p class="muted">Couldn't load game data (${safe(e.message)}). Check your connection and tap ↻.</p>`;
    else showBanner('Offline — showing the last data you loaded.');
  } finally { document.body.classList.remove('loading'); }
}

// ---------- find your game (finder.js) ----------
const finder = ScratchFinder.mount($('#finder'), {ST, open: g => openDetail(g.id)});
// ---------- best odds right now, and don't get these (best.js) ----------
const best = ScratchBest.mount($('#best-odds'), $('#dont-get'), {
  ST, open: g => openDetail(g.id), sim: g => simulate(g, 1), art: ownArt,
  all: () => { $('#sort').value = 'chance'; priceFilter = 'all'; listLimit = LIST_START; renderList(); window.ScratchRooms?.goTo('all-games'); },
});
// ---------- every section opens and closes (extras.js) ----------
// Closed to start, so the page opens short. The game list starts open: it is what most people come for.
ScratchExtras.folds([
  ['#best-odds', 'Best odds right now', '', true],
  ['.explore-nav', 'Jump to a section', 'Games, odds, guide and your results'],
  ['#status', 'How fresh are the numbers?', $('#source-line')],
  ['#ticket-showcase', 'Browse the games', ST.numbersOnly ? 'A few game numbers at each price' : 'A few tickets at each price'],
  ['#pick', 'What my budget gets', 'Set an amount and see what usually happens'],
  ['#all-games', 'All games, ranked', $('#game-count'), true],
  ['#primer', 'Three things to know first', 'Prizes, averages and scores'],
  ['#odds-explorer', 'Your odds', 'Pick an amount and a game'],
  ['#probability-lab', 'Probability Lab', 'Every prize level, worked out'],
  ['#understand-your-odds', 'When and where can you really win?', 'Luck, stores and timing, explained'],
  ['#new-tickets', 'New tickets', 'The latest games, and alerts for them'],
  ['#feed', 'What changed', 'Prizes claimed and games added'],
  ['#hotspots', 'Past reported winners', 'Stores that sold bigger prizes'],
  ['#did-you-win', 'Did you win?', 'Tell us about it, or leave a tip'],
  ['#tracker', 'My results', 'Log what you spend and win'],
], ST);
// ---------- share and keep, side alerts, why use this (extras.js) ----------
ScratchExtras.keep($('#keep'), {ST});
ScratchAlerts.mount($('#keep'), {ST});
ScratchExtras.why($('#why'), {ST});
const sideAlerts = ScratchExtras.alerts($('#side-alerts'), {ST, open: g => openDetail(g.id), art: ownArt});

// ---------- events ----------
$('#budget').value = store.get('budget', 20) || 20;
$('#budget-form').addEventListener('submit', e => { e.preventDefault(); if (data) renderPick(); });
let budgetTimer;
$('#budget').addEventListener('input', () => { clearTimeout(budgetTimer); budgetTimer = setTimeout(() => data && renderPick(), 250); });
$('#budget-chips').addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b && data) { $('#budget').value = b.dataset.b; renderPick(); } });
// Odds explorer
function renderOdds() {
  const budget = Number($('#odds-budget').value) || 20;
  const gameId = $('#odds-game').value;
  const game = gameId ? data?.games.find(g => String(g.id) === gameId) : null;
  const html = [];

  if (game) {
    const n = ticketsFor(budget, game);
    const sim = simulate(game, n);
    const chanceAny = (1 - Math.pow(1 - game.p_any, n)) * 100;
    const chanceProfit = sim.ahead * 100, profitRange = sim.unknown > 0.005 ? `${chanceProfit.toFixed(0)}–${(sim.aheadHigh * 100).toFixed(0)}%` : `${chanceProfit.toFixed(0)}%`;

    // Quick stats row
    html.push(`<div class="odds-row">`);
    html.push(`  <div class="odds-stat"><div class="odds-stat-label">Your tickets</div><div class="odds-stat-value">${n}</div></div>`);
    html.push(`  <div class="odds-stat"><div class="odds-stat-label">Win anything (published odds)</div><div class="odds-stat-value">${chanceAny.toFixed(0)}%</div></div>`);
    html.push(`  <div class="odds-stat"><div class="odds-stat-label">Come ahead</div><div class="odds-stat-value">${profitRange}</div></div>`);
    html.push(`</div>`);

    // Outcome breakdown (from simulation)
    const outcomes = shownOutcomes(sim).map((o, i) => `<li><i class="${o.cls}"></i><span>${o.label}</span><b>${pct(sim[o.key])}</b></li>`).join('');
    html.push(`<div class="odds-deep-dive">`);
    html.push(`  <h3>What happens in 100 similar spends:</h3>`);
    html.push(`  <ul class="outcome-list">${outcomes}</ul>`);
    html.push(`</div>`);

    // Win distribution detail
    html.push(`<div class="odds-detail">`);
    html.push(`  <div class="detail-row"><span>Expected cash winnings</span><b>${sim.meanIsFloor ? '≥' : ''}${money(sim.mean)}</b><small class="muted">(average)</small></div>`);
    html.push(`  <div class="detail-row"><span>Typical outcome</span><b>${money(sim.median)}</b><small class="muted">(median win)</small></div>`);
    html.push(`  <div class="detail-row"><span>Best 10% get</span><b>${sim.p90AtLeast ? '≥' : ''}${money(sim.p90)}</b><small class="muted">(90th percentile)</small></div>`);
    html.push(`  <div class="detail-row"><span>House edge cost</span><b class="neg">${money(sim.spent - sim.mean)}</b><small class="muted">model average, not a typical result</small></div>`);
    html.push(`  <div class="detail-row"><span>Big win odds</span><b>${sim.big == null ? '—' : pct(sim.big)}</b><small class="muted">(5× or more)</small></div>`);
    html.push(`</div>`);

  } else if (data?.games.length) {
    const topGames = [...data.games].sort((a, b) => b.rtp - a.rtp).slice(0, 3);
    html.push(`<p class="muted small"><b>Pick a game above ↑</b></p>`);
    html.push(`<p class="muted small">Or browse the top 3 by expected return:</p>`);
    html.push(`<div class="odds-top">`);
    topGames.forEach(g => {
      const p = pct(1 - Math.pow(1 - g.p_any, 1));
      html.push(`<div class="top-game" onclick="$('#odds-game').value='${g.id}'; renderOdds();"><b>${safe(g.name)}</b><small>${money(g.cost)} · ${p} published any-prize odds</small></div>`);
    });
    html.push(`</div>`);
  }
  $('#odds-result').innerHTML = html.join('');
}
$('#odds-form').addEventListener('change', renderOdds);
$('#odds-budget').addEventListener('input', () => { clearTimeout(budgetTimer); budgetTimer = setTimeout(renderOdds, 250); });
// The lab always uses visitor-entered, hypothetical values. It never copies a
// rounded published denominator into an exact finite-pool calculation.
function renderProbabilityLab() {
  const value = id => Number($(id).value);
  const budget = value('#lab-budget'), price = value('#lab-price');
  const odds = value('#lab-odds'), prize = value('#lab-prize');
  const result = $('#lab-results'), finite = $('#lab-finite-result');
  if (![budget, price, odds, prize].every(Number.isFinite) || budget < 0 || budget > 500 || price < 1 || price > 100 || odds < 1 || odds > 1000 || prize < 0 || prize > 100000) {
    result.textContent = 'Enter a valid limit, ticket price, odds and prize.';
    finite.textContent = '';
    return;
  }
  const n = Math.floor(budget / price), spent = n * price;
  const p = 1 / odds;
  const session = ScratchProbability.simpleSession(p, n, price, prize);
  const cards = [
    ['Tickets in example', whole(n), `${money(spent)} spent; ${money(budget - spent)} kept`],
    ['At least one prize', pct(session.any), 'Independent draw model'],
    ['Break even overall', pct(session.breakEven), 'Total payout equals total spent'],
    ['Finish ahead overall', pct(session.profit), 'Total payout exceeds total spent']
  ];
  result.innerHTML = cards.map(([label, number, note]) => `<div class="lab-stat"><small>${label}</small><strong>${number}</strong><span>${note}</span></div>`).join('') +
    `<p class="lab-note">Exact expected net in this simple model: <b>${money(session.expectedNet)}</b>. A higher chance of some prize also means spending more; it does not make the expected result profitable.</p>`;
  const population = value('#lab-population'), winners = value('#lab-winners');
  if (![population, winners].every(Number.isInteger) || population < 1 || population > 1000000 || winners < 0 || winners > population || n > population) {
    finite.textContent = 'Enter whole counts with prize tickets no greater than total tickets, and enough tickets in the pool for this example.';
  } else {
    const chance = ScratchProbability.finiteAtLeastOne(winners, population, n);
    finite.textContent = `Without replacement: ${pct(chance)} chance of at least one prize ticket in ${n} draws from this hypothetical ${whole(population)}-ticket pool. This is not a live game estimate.`;
  }
}
function renderGameProbabilityLab() {
  const game = data?.games.find(g => String(g.id) === $('#lab-game').value);
  const container = $('#lab-game-results');
  if (!game) { container.innerHTML = '<p class="lab-note">Choose a game to see its published prize report and modeled session outcomes.</p>'; $('#lab-prize-ladder').innerHTML = ''; $('#lab-ticket-count').textContent = '—'; $('#lab-game-source').textContent = ''; return; }
  const limit = Math.max(0, Math.min(500, Number($('#lab-game-budget').value) || 0));
  const count = ticketsFor(limit, game), spent = count * game.cost;
  $('#lab-ticket-count').textContent = `${count} × ${money(game.cost)} = ${money(spent)}`;
  $('#lab-game-source').textContent = `${ST.snapshot}: ${sourceLabel(game.source_updated || data.source_updated)} · Game #${game.id} · ${money(game.cost)} per ticket. Prize counts are unclaimed reports, not store inventory.`;
  if (!count) { container.innerHTML = `<p class="lab-note">A ${money(game.cost)} ticket is above this ${money(limit)} limit, so there is no session to calculate.</p>`; $('#lab-prize-ladder').innerHTML = ''; return; }
  // Same exact engine as the rest of the app (docs/session.js): bounded work, never freezes the page.
  const s = ScratchSession.exactSession(game.tiers, game.cost, count);
  const metrics = {any: 1 - s.nothing, breakEven: s.back, profit: s.ahead, expectedCashPayout: s.mean / count,
    expectedNet: s.meanIsFloor ? null : s.mean - s.spent, expectedCashNet: s.mean - s.spent};
  const cats = ScratchProbability.categories(game.tiers, game.cost);
  const cards = [
    ['Any prize', pct(metrics.any), 'At least one listed prize in the session'],
    ['Break even', pct(metrics.breakEven), 'Total payout equals session cost'],
    ['Finish ahead', s.unknown > 0.005 ? `${pct(s.ahead)}–${pct(s.aheadHigh)}` : pct(metrics.profit), s.unknown > 0.005 ? 'Range: a non-cash prize has no published value' : 'Known cash prizes exceed session cost'],
    ['Expected net', metrics.expectedNet == null ? 'Unknown' : money(metrics.expectedNet), metrics.expectedNet == null ? `Cash-only floor ${money(metrics.expectedCashNet)}; noncash values unknown` : 'Probability-weighted model average']
  ];
  container.innerHTML = cards.map(([label, value, note]) => `<div class="lab-stat"><small>${label}</small><strong>${value}</strong><span>${note}</span></div>`).join('') +
    `<div class="lab-summary"><p><b>One-ticket odds, modeled from this prize report</b></p><p>Any listed prize: <b>${pct(cats.any)}</b> · Prize above ticket price: <b>${pct(cats.profit)}</b> · Return at ticket price: <b>${pct(cats.breakEven)}</b></p><p>Expected cash payout: <b>${money(metrics.expectedCashPayout)}</b> per ticket; expected cash net: <b>${money(metrics.expectedCashPayout - game.cost)}</b>. ${cats.unknown ? `${pct(cats.unknown)} of ticket outcomes have a prize with unknown cash value. Full expected net is therefore unknown; zero is not substituted.` : 'All listed prize values have a supported cash value.'}</p></div>`;
  const tiers = [...game.tiers].sort((a,b) => (b.value ?? -1) - (a.value ?? -1));
  $('#lab-prize-ladder').innerHTML = `<div class="lab-ladder-head"><div><p class="eyebrow">THE PRIZE LADDER</p><h3>What the report says</h3></div><span class="lab-source-tag">PUBLISHED COUNTS · MODELED CHANCES</span></div><div class="lab-ladder-list">${tiers.map((t,i) => {
    const chance = t.p > 0 ? ScratchProbability.independentAtLeastOne(t.p,count) : 0;
    const typ = t.value == null ? 'Cash value unknown' : t.value > game.cost ? 'Above ticket price' : t.value === game.cost ? 'Ticket price returned' : 'Below ticket price';
    return `<div class="lab-tier"><span class="tier-rank">${String(i+1).padStart(2,'0')}</span><div class="tier-prize"><b>${safe(t.label)}</b><small>${typ}</small></div><div class="tier-count"><b>${whole(t.rem)} <i>/ ${whole(t.total)}</i></b><small>unclaimed in report</small></div><div class="tier-chance"><b>${pct(chance)}</b><small>chance in ${count} ticket${count===1?'':'s'}</small></div></div>`;
  }).join('')}</div><p class="fineprint">Each tier chance uses independent draws and the modelled tier probability inferred from rounded published overall odds and reported unclaimed counts. Tiers can share a ticket-level outcome structure; these are estimates, not exact current inventory odds. Actual pack and shop stock are unknown.</p>`;
}
$('#probability-lab').addEventListener('input', e => { renderProbabilityLab(); if (e.target.id === 'lab-game-budget') renderGameProbabilityLab(); });
$('#lab-game').addEventListener('change', renderGameProbabilityLab);
document.querySelectorAll('[data-lab-mode]').forEach(button => button.addEventListener('click', () => {
  const example = button.dataset.labMode === 'example';
  document.querySelectorAll('[data-lab-mode]').forEach(b => { const active = b === button; b.classList.toggle('active',active); b.setAttribute('aria-pressed',String(active)); });
  $('#lab-example-mode').hidden = !example; $('#lab-game-mode').hidden = example;
}));
renderProbabilityLab();
$('#price-chips').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { priceFilter = b.dataset.p; listLimit = LIST_START; renderList(); } });
$('#sort').addEventListener('change', () => { listLimit = LIST_START; renderList(); });
$('#hide-gone').addEventListener('change', () => { listLimit = LIST_START; renderList(); });
$('#game-list').addEventListener('click', e => {
  if (!e.target.closest('#deal-more')) return;
  const first = listLimit; listLimit += LIST_STEP; renderList();
  $('#game-list').querySelectorAll('.row').forEach((r, i) => { if (i >= first) { r.classList.add('dealt'); r.style.setProperty('--i', i - first); } });
  window.Feel?.cue('deal');
});
document.addEventListener('click', e => { const el = e.target.closest('[data-id]'); if (el && data) openDetail(el.dataset.id); });
$('#detail-close').addEventListener('click', () => $('#detail').close());
$('#detail').addEventListener('click', e => { if (e.target.id === 'detail') $('#detail').close(); });
$('#refresh').addEventListener('click', () => load());
$('#banner').addEventListener('click', () => { $('#banner').hidden = true; });
$('#log-form').addEventListener('submit', e => {
  e.preventDefault();
  const g = data?.games.find(x => String(x.id) === $('#log-game').value);
  const spent = Number($('#log-spent').value) || (g ? g.cost : 0), won = Number($('#log-won').value) || 0;
  if (!g) return;
  const log = store.get('results-log', []);
  log.push({date: new Date().toLocaleDateString(), id: g.id, name: g.name, spent, won});
  store.set('results-log', log);
  e.target.reset(); renderTracker();
});
$('#log-list').addEventListener('click', e => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  const log = store.get('results-log', []); log.splice(Number(b.dataset.del), 1); store.set('results-log', log); renderTracker();
});
$('#notify-btn').addEventListener('click', async () => {
  if (!('Notification' in window)) return showBanner('This browser can\'t show alerts. New tickets will still appear at the top when you open the app.');
  const p = await Notification.requestPermission();
  showBanner(p === 'granted' ? '🔔 You\'ll get an alert when new tickets show up while the app is open or in the background.' : 'Alerts are off. New tickets will still show up here.');
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load(true); });

// Harpstar hero: dollar signs shooting out of the title
(function burst() {
  const box = $('#burst'); if (!box) return;
  const colors = ['#ffd766', '#f2b631', '#fff1b8', '#e6e9ee', '#c9ced6'];
  const count = 28;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.25, dist = 120 + Math.random() * 120;
    const el = document.createElement('i');
    el.textContent = '$';
    el.style.cssText = `--x:${Math.cos(a) * dist * 1.5}px;--y:${Math.sin(a) * dist * 0.75}px;--r:${Math.round(Math.random() * 120 - 60)}deg;` +
      `--s:${18 + Math.round(Math.random() * 22)}px;--d:${(2.2 + Math.random() * 1.6).toFixed(2)}s;--delay:${(-Math.random() * 3).toFixed(2)}s;--c:${colors[i % colors.length]}`;
    box.appendChild(el);
  }
})();

// Scratchtastic theme song: click title or "by Harpstar" to play
['#theme-trigger', '#harpstar-trigger'].forEach(id => {
  const el = $(id);
  if (!el) return;
  el.addEventListener('click', () => {
    const audio = $('#theme-audio');
    if (!audio) return;
    audio.currentTime = 0;
    const playPromise = audio.play();
    if (playPromise && playPromise.catch) playPromise.catch(() => console.log('Audio blocked'));
  });
});

// Jackpot sound: play when big win logged
window.playJackpot = () => {
  const audio = $('#jackpot-audio');
  if (!audio) return;
  audio.currentTime = 0;
  const playPromise = audio.play();
  if (playPromise && playPromise.catch) playPromise.catch(() => console.log('Audio blocked'));
};

// ---------- winning stores (hotspots) ----------
const HOT_URL = ST.hot;
let hot = null, hotTab = 'cities', here = null;
const miles = (a, b) => { // haversine, in miles
  const r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
};
function storeRow(s, i) {
  const pinned = s.lat != null && s.lon != null;
  const dist = here && pinned ? `<small class="muted"> · ${miles(here, s).toFixed(1)} mi</small>` : '';
  // SC and NM give addresses, not map positions, so their links search by address.
  const where = pinned ? `${s.lat},${s.lon}` : encodeURIComponent([s.name, s.address, s.city, ST.abbr].filter(Boolean).join(', '));
  const map = `https://www.google.com/maps/search/?api=1&query=${where}`;
  return `<a class="hot-row" href="${map}" target="_blank" rel="noopener"><span class="hot-rank">${i + 1}</span>
    <span class="hot-main"><b>${safe(s.name)}</b>${s.is_new ? ' <span class="tag-new">NEW</span>' : ''}
    <small class="muted">${safe(s.city)}${dist}${s.wins > 1 ? ` · ${s.wins} ${safe(hot.win_word || 'wins seen')}` : ''}</small></span>
    <span class="hot-amt">${money(s.amount)}</span></a>`;
}
function renderHotspots() {
  const box = $('#hot-list'); if (!box) return;
  if (!hot) { box.innerHTML = '<p class="muted">Store data isn\'t available yet.</p>'; return; }
  $('#near-btn').textContent = here ? '📍 Sorted by distance' : '📍 Near me';
  $('#near-btn').hidden = !!hot.no_coords; // no map positions to sort by
  if (hotTab === 'cities') {
    const top = hot.cities.slice(0, 8), max = top[0]?.wins || 1;
    box.innerHTML = top.map((c, i) => `<div class="hot-row"><span class="hot-rank">${i + 1}</span>
      <span class="hot-main"><b>${safe(c.city)}</b><small class="muted">${c.wins} winner${c.wins > 1 ? 's' : ''} · biggest ${money(c.biggest)}</small>
      <span class="hot-bar"><i style="width:${Math.round(c.wins / max * 100)}%"></i></span></span>
      <span class="hot-amt">${money(c.total)}</span></div>`).join('');
  } else if (hotTab === 'recent') {
    box.innerHTML = hot.events.length ? hot.events.map(e => `<div class="hot-row"><span class="hot-main"><b>${safe(e.message)}</b>
      <small class="muted">${ago(new Date(e.t))}</small></span></div>`).join('')
      : `<p class="muted small">No new winning stores yet — we started tracking recently. New ones show up here as ${ST.abbr} adds them.</p>`;
  } else {
    const list = here ? [...hot.stores].sort((a, b) => miles(here, a) - miles(here, b)) : hot.stores;
    box.innerHTML = list.slice(0, 10).map(storeRow).join('');
  }
}
async function loadHotspots() {
  if (!HOT_URL) return;
  try {
    const r = await fetch(`${HOT_URL}?t=${Math.floor(Date.now() / 60000)}`, {cache: 'no-store'});
    if (r.ok) hot = await r.json();
  } catch { /* offline: keep what we have */ }
  renderHotspots();
}
$('#hot-tabs')?.addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  hotTab = b.dataset.tab;
  document.querySelectorAll('#hot-tabs button').forEach(x => x.classList.toggle('on', x === b));
  renderHotspots();
});
$('#near-btn')?.addEventListener('click', () => {
  if (!navigator.geolocation) return showBanner('Location isn\'t available on this device.');
  navigator.geolocation.getCurrentPosition(p => {
    here = {lat: p.coords.latitude, lon: p.coords.longitude};
    hotTab = 'stores';
    document.querySelectorAll('#hot-tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === 'stores'));
    renderHotspots();
  }, () => showBanner('Location permission was denied — showing statewide stores.'), {timeout: 10000, maximumAge: 600000});
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // When a new app version installs, reload once so it shows right away.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(r => r.update()).catch(() => {});
}
load(); loadHotspots();

setInterval(tick, 1000);
setInterval(() => { load(true); loadHotspots(); }, POLL_MS);
