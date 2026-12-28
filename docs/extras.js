/* The small pieces around the finder: Share and Add to Home Screen in one box, side alerts for games whose
   top prizes are gone, and (Washington only) what the lottery's own pages show next to what this page adds.
   Used by app.js, ny/ny.js and vt/vt.js. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ScratchExtras = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const safe = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const money = n => '$' + Number(n).toLocaleString('en-US');

  // ---------- share it, keep it ----------
  const STEPS = {
    iphone: ['iPhone or iPad', ['Open this page in Safari.', 'Tap the Share button. On newer iPhones it can be behind the ••• button.', 'Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.']],
    android: ['Android', ['Open this page in Chrome.', 'Tap the ⋮ menu at the top right.', 'Tap <b>Add to Home screen</b> or <b>Install app</b>.']],
    computer: ['Computer', ['<b>Chrome:</b> click the ⋮ menu, then <b>Cast, save, and share</b>, then <b>Install page as app</b>.', '<b>Edge:</b> click the ••• menu, then <b>Apps</b>, then <b>Install this site as an app</b>.', '<b>Safari on a Mac:</b> click <b>File</b>, then <b>Add to Dock</b>.']]};
  /** Which steps to open first. iPads say they are Macs, so touch decides. */
  const device = (ua, touch) => /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? 'iphone' : /Android/.test(ua) ? 'android' : 'computer';
  /** The link to share: this state's own page, without anything else that was in the address. */
  function link(ST, href) {
    const u = new URL(href); u.hash = ''; u.search = ST.page ? '' : '?state=' + ST.code;
    return u.toString();
  }

  let installer = null;
  if (typeof addEventListener === 'function') addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; });

  function keep(box, {ST}) {
    const mine = device(navigator.userAgent, navigator.maxTouchPoints || 0);
    const kept = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const order = [mine, ...Object.keys(STEPS).filter(k => k !== mine)];
    box.innerHTML = `<div class="keep-row"><button type="button" class="keep-share">Share it</button>${kept ? '' : `<button type="button" class="keep-add" aria-expanded="false" aria-controls="keep-steps">${mine === 'computer' ? 'Add to my computer' : 'Add to Home Screen'}</button>`}</div>
      <p class="keep-say" role="status"></p>
      <div class="keep-steps" id="keep-steps" hidden>${order.map((k, i) => `<details${i ? '' : ' open'}><summary>${STEPS[k][0]}</summary><ol>${STEPS[k][1].map(s => `<li>${s}</li>`).join('')}</ol></details>`).join('')}</div>`;
    const say = t => { box.querySelector('.keep-say').textContent = t; };
    const steps = box.querySelector('.keep-steps'), add = box.querySelector('.keep-add');
    box.querySelector('.keep-share').addEventListener('click', async () => {
      const url = link(ST, location.href);
      if (navigator.share) {
        try { await navigator.share({title: 'Scratchtastic by Harpstar', text: `Look up any ${ST.abbr} scratch ticket by its game number and see which prizes are left.`, url}); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }
      }
      try { await navigator.clipboard.writeText(url); say('Link copied. Paste it to anyone.'); }
      catch { say('Copy this link: ' + url); }
    });
    add?.addEventListener('click', async () => {
      if (installer) {
        const ask = installer; installer = null;
        try { ask.prompt(); const r = await ask.userChoice; if (r.outcome === 'accepted') say('Added.'); return; } catch { /* show the steps */ }
      }
      steps.hidden = !steps.hidden; add.setAttribute('aria-expanded', String(!steps.hidden));
    });
  }

  // ---------- sections that open and close ----------
  /** Turn each section's title into a button that opens and closes it. list: [selector, title, one line, open?].
      Nothing is removed: without this script every section simply shows. A link to anything inside opens it first,
      and what a visitor opened stays open for the visit. */
  function folds(list, ST) {
    const KEY = 'scratch-folds-' + ST.code;
    let kept = {};
    try { kept = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { /* private mode */ }
    const all = new Map();
    for (const [sel, title, hint, open] of list) {
      const el = document.querySelector(sel);
      if (!el || all.has(el)) continue;
      const id = el.id || 'fold-' + sel.replace(/[^a-z-]/gi, ''), body = document.createElement('div'), head = document.createElement('h2');
      body.className = 'fold-body'; body.id = 'fold-' + id;
      const old = el.querySelector('h2');
      if (old && el.contains(old) && !old.closest('a')) old.classList.add('fold-old');
      body.append(...el.childNodes);
      head.className = 'fold-head';
      head.innerHTML = `<button type="button" aria-controls="${body.id}"><span><b>${safe(title)}</b>${hint ? `<small>${hint instanceof Element ? '' : safe(hint)}</small>` : ''}</span></button>`;
      if (hint instanceof Element) head.querySelector('small').append(hint);
      el.classList.add('fold'); el.append(head, body);
      const button = head.firstElementChild;
      const set = (on, keep) => {
        button.setAttribute('aria-expanded', String(on)); body.hidden = !on; el.classList.toggle('shut', !on);
        if (keep) { kept[id] = on; try { sessionStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* private mode */ } }
      };
      set(kept[id] ?? !!open); button.addEventListener('click', () => set(body.hidden, true));
      all.set(el, set);
    }
    /** Open every closed section and fold around a target, so a jump never lands on a shut title. */
    const reveal = target => {
      for (let el = target; el && el !== document.body; el = el.parentElement) {
        if (all.has(el)) all.get(el)(true, true);
        if (el.tagName === 'DETAILS') el.open = true;
      }
      const first = target?.querySelector?.(':scope > details'); if (first && !all.has(target)) first.open = true;
    };
    if (typeof window !== 'undefined') window.ScratchFolds = {reveal};
    const jump = hash => { const id = decodeURIComponent(String(hash || '').slice(1)), t = id && document.getElementById(id); if (t) reveal(t); };
    // Capture, so the section is open before anything measures where to scroll.
    document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (a) jump(a.getAttribute('href')); }, true);
    addEventListener('hashchange', () => jump(location.hash));
    jump(location.hash);
    return {reveal};
  }

  // ---------- side alerts ----------
  /** A new order each visit, so it isn't always the same game first. */
  function shuffle(list, random = Math.random) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  /** Name, then our card, then the number. A state that shares no names or cards shows number and price only. */
  function alertBody(g, ST, art) {
    const card = ST.numbersOnly ? '' : (art ? art(g) : '');
    return `${ST.numbersOnly ? '' : `<span class="al-name">${safe(g.name)}</span>`}${card ? `<span class="al-card">${card}</span>` : ''}
      <span class="al-num"><small>Game</small> #${safe(g.id)}${ST.numbersOnly && g.cost > 0 ? `<em>${money(g.cost)} ticket</em>` : ''}</span>`;
  }
  /** On a wide screen: a small card in the empty left margin. Anywhere narrower: a short strip in the page itself,
      so it never sits on top of anything. */
  function alerts(box, {ST, open, art}) {
    const EVERY = 7000, KEY = 'scratch-alerts-closed';
    let list = [], at = 0, timer = null, held = false;
    const closed = () => { try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; } };
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stop = () => { clearInterval(timer); timer = null; };
    const run = () => { stop(); if (!still && list.length > 1) timer = setInterval(() => { if (!held && !document.hidden && !document.querySelector('dialog[open]')) step(1); }, EVERY); };
    function draw(pop) {
      const g = list[at];
      box.querySelector('.al-game').innerHTML = alertBody(g, ST, art);
      box.querySelector('.al-game').dataset.game = g.id;
      box.querySelector('.al-at').textContent = `${at + 1} of ${list.length}`;
      if (pop && !still) { const b = box.querySelector('.al-game'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    }
    const step = n => { at = (at + n + list.length) % list.length; draw(true); };
    box.addEventListener('click', e => {
      if (e.target.closest('.al-x')) { stop(); box.hidden = true; try { sessionStorage.setItem(KEY, '1'); } catch { /* private mode */ } return; }
      if (e.target.closest('.al-next')) { step(1); run(); return; }
      if (e.target.closest('.al-game')) open(list[at]);
    });
    box.addEventListener('pointerenter', () => { held = true; });
    box.addEventListener('pointerleave', () => { held = false; });
    box.addEventListener('focusin', e => { held = e.target.matches(':focus-visible'); });
    box.addEventListener('focusout', () => { held = false; });
    // In the margin it steps aside whenever something wide enough to reach it scrolls past.
    const wide = [...document.querySelectorAll('.wealth-scene, .explore-nav, .status, .rooms, main, footer')];
    let queued = false;
    const clear = () => {
      queued = false;
      if (box.hidden || getComputedStyle(box).position !== 'fixed') { box.classList.remove('past'); return; }
      const m = box.getBoundingClientRect();
      box.classList.toggle('past', wide.some(el => { const r = el.getBoundingClientRect(); return r.width && r.left < m.right + 8 && r.top < m.bottom + 8 && r.bottom > m.top - 8; }));
    };
    const soon = () => { if (!queued) { queued = true; requestAnimationFrame(clear); } };
    addEventListener('scroll', soon, {passive: true}); addEventListener('resize', soon);
    return {update(gone) {
      if (closed() || !gone.length) { stop(); box.hidden = true; return; }
      const same = list.length === gone.length && list.every(g => gone.some(x => x.id === g.id));
      if (same) { list = list.map(g => gone.find(x => x.id === g.id)); if (!box.hidden) return; }
      else { list = shuffle(gone); at = 0; }
      box.innerHTML = `<div class="al-head"><b>Top prizes gone</b><button type="button" class="al-x" aria-label="Close these alerts">✕</button></div>
        <button type="button" class="al-game"></button>
        <button type="button" class="al-next"><span class="al-at"></span>Next</button>`;
      box.hidden = false; draw(false); run(); clear();
    }};
  }

  // ---------- why use Scratchtastic ----------
  /* Washington only. Each line on the left was read on Washington's Lottery's own pages on Dec 27, 2026: Scratch
     Explorer, Top Prizes Remaining, Prize Odds and Responsible Gambling. Facts only: it publishes these counts, and
     they are where our numbers come from. North Carolina gets no comparison. Check the pages again before editing. */
  const WHY = {wa: {checked: 'Dec 27, 2026', rows: [
    ['Finding a game', 'Games are grouped by ticket price.', 'Type the game number and go straight to it. Browse by price too.'],
    ['Prizes left', 'How many prizes are left at every level, game by game. Our numbers come from here.', 'The same counts, plus one list of every game with no top prizes left.'],
    ['Odds', 'Each game\'s overall odds, and how many tickets were printed.', 'Our estimate of the chance a ticket pays more than it cost, every game ranked by it, and what happens to 10 people who buy one.'],
    ['What it costs you', 'Ticket prices and prize amounts.', 'About how many dollars a ticket loses on average, game by game.'],
    ['Playing safer', 'Tips, a helpline and a self-exclusion program.', 'The same helpline, plain money tips, and a private log of what you spent and won.']]}};
  function why(box, {ST}) {
    const w = WHY[ST.code];
    if (!w) { box.hidden = true; return; }
    box.innerHTML = `<details><summary><h2>Why use Scratchtastic</h2></summary>
      <p class="best-say">Washington's Lottery publishes the counts. We do the math on them.</p>
      <div class="why-rows">
        <div class="why-head" aria-hidden="true"><span></span><span>The lottery's scratch pages show</span><span>Scratchtastic adds</span></div>
        ${w.rows.map(([k, a, b]) => `<div class="why-row"><h3>${k}</h3><p><small>The lottery's pages</small>${a}</p><p class="ours"><small>Scratchtastic</small>${b}</p></div>`).join('')}
      </div>
      <p class="best-src">Only the lottery can check or pay a ticket. Every game here pays back less than it costs on average, and nothing on this page can pick a winner. We read the lottery's scratch and responsible gambling pages on ${w.checked}.</p></details>`;
  }

  return {folds, keep, alerts, why, shuffle, alertBody, link, device, WHY, STEPS};
});
