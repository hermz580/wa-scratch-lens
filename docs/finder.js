/* Find your game: the search at the top of every state's page. Type a game number (all of it or part)
   or a name, or tap a price, and the matching games show right under the box. It looks through every game
   in the state's data, including ones the ranked list hides. It finds a ticket; it never rates one.
   A state that shares no game names (state.js, numbersOnly) is searched by number only.
   Used by app.js, ny/ny.js and vt/vt.js. The matching half has no page code, so tests can run it. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ScratchFinder = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SHOW = 8;
  const safe = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const money = n => '$' + Number(n).toLocaleString('en-US');

  // ---------- matching ----------
  const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/(\d),(?=\d)/g, '$1').replace(/['’™®$]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const byNumber = (a, b) => String(a.id).length - String(b.id).length || String(a.id).localeCompare(String(b.id));

  /** Off by one letter (missing, extra, wrong or swapped)? Only for words of 4 letters or more. */
  function close(a, b) {
    if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    if (a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }

  /** What the typed text looks like: a game number, a long ticket number that starts with one, or words. */
  function read(text, games) {
    const t = String(text ?? '').trim();
    const m = /^(?:game\s*)?(?:number|num|no\.?|#)?\s*(\d[\d\s-]*)$/i.exec(t);
    if (!m) return {words: plain(t)};
    const parts = m[1].split(/[\s-]+/).filter(Boolean), digits = parts.join('');
    const longest = Math.max(1, ...games.map(g => String(g.id).length));
    const strip = d => d.replace(/^0+(?=\d)/, '');
    if (digits.length > Math.max(longest, 4)) {
      return {long: strip(parts.length > 1 ? parts[0] : digits.slice(0, longest)), words: plain(t)};
    }
    return {digits, number: strip(digits), words: plain(t)};
  }

  /** @returns {{games: object[], exact: object|null, how: 'none'|'number'|'name'|'close'|'long'}} */
  function match(games, text, {numbersOnly = false} = {}) {
    const q = read(text, games), id = g => String(g.id);
    if (q.long) {
      const hit = games.filter(g => id(g) === q.long);
      if (hit.length) return {games: hit, exact: null, how: 'long'};
    }
    const rank = new Map(), put = (g, r) => { if (!rank.has(g)) rank.set(g, r); };
    let how = 'none';
    if (q.number) {
      games.forEach(g => { if (id(g) === q.number) put(g, 0); else if (id(g).startsWith(q.number)) put(g, 1); });
      if (rank.size) how = 'number';
    }
    if (!numbersOnly && q.words) {
      const want = q.words.split(' ');
      games.forEach(g => {
        const name = plain(g.name), words = name.split(' ');
        if (name === q.words || name.startsWith(q.words + ' ')) put(g, 2);
        else if (want.every(w => words.some(x => x.startsWith(w)))) put(g, 3);
        else if (q.words.length > 2 && name.replace(/ /g, '').includes(q.words.replace(/ /g, ''))) put(g, 4);
      });
      if (rank.size && how === 'none') how = 'name';
    }
    if (q.number) {
      games.forEach(g => { if (id(g).includes(q.number)) put(g, 5); });
      if (rank.size && how === 'none') how = 'number';
    }
    if (!rank.size && !numbersOnly && q.words) {
      const want = q.words.split(' ');
      games.forEach(g => { const words = plain(g.name).split(' '); if (want.every(w => words.some(x => x === w || close(w, x)))) put(g, 6); });
      if (rank.size) how = 'close';
    }
    const list = [...rank.keys()].sort((a, b) => rank.get(a) - rank.get(b) || byNumber(a, b));
    return {games: list, exact: list.length && rank.get(list[0]) === 0 ? list[0] : null, how};
  }

  const prices = games => [...new Set(games.map(g => g.cost).filter(c => c > 0))].sort((a, b) => a - b);

  // ---------- "Where's my number?" ----------
  // An original drawing of a made-up ticket's back. It copies no lottery's ticket.
  function drawing(digits, sure) {
    const num = '123456789'.slice(0, digits), w = 13.2 * digits + 10;
    let x = 74, bars = '';
    [3, 1, 2, 1, 4, 2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 4, 2, 1, 2, 3, 1, 1, 3, 2, 1, 2, 4, 1, 2, 1, 3].forEach((b, i) => { bars += `<rect x="${x}" y="112" width="${b * 1.3}" height="34"/>`; x += b * 1.3 + 2.2 + (i % 3 ? 0 : 1); });
    return `<svg class="fnd-draw" viewBox="-14 0 288 172" role="img" aria-label="Drawing of the back of a made-up ticket. The first ${digits} digits of the long number above the barcode are circled.">
      <rect class="d-ticket" x="52" y="8" width="196" height="156" rx="12"/>
      <g class="d-lines"><rect x="70" y="24" width="96" height="7" rx="3"/><rect x="70" y="39" width="160" height="4" rx="2"/><rect x="70" y="48" width="150" height="4" rx="2"/><rect x="70" y="57" width="156" height="4" rx="2"/></g>
      <text class="d-long" x="74" y="101"><tspan class="d-num">${num}</tspan>-000000-000</text>
      <rect class="d-ring" x="${69}" y="83" width="${w}" height="25" rx="8"/>
      <g class="d-bars">${bars}</g>
      <path class="d-arrow" d="M40 82 C46 90 54 95 64 95.5 M57 90 L65 95.5 L57 101"/>
      <text class="d-label" x="-6" y="64">${sure ? 'Game' : 'Often'}</text><text class="d-label" x="-6" y="78">${sure ? 'number' : 'here'}</text>
    </svg>`;
  }

  // ---------- the box on the page ----------
  /** ST: the state (state.js). open(game): shows that game. note(game): one more line for a game, or ''. */
  function mount(box, {ST, open, note = () => ''}) {
    let games = [], price = null, all = false;
    const only = !!ST.numbersOnly, help = ST.numberHelp || {digits: 4, text: ''};
    box.innerHTML = `
      <div class="fnd-head"><label for="finder-q">Find your game</label><button type="button" class="fnd-where" aria-expanded="false" aria-controls="finder-help">Where's my number?</button></div>
      <div class="fnd-help" id="finder-help" hidden>${drawing(help.digits, !!help.sure)}<p>${safe(help.text)}</p><p class="fnd-small">This is our own drawing of a made-up ticket. Yours will look different.</p></div>
      <div class="fnd-box"><input id="finder-q" type="search" ${only ? 'inputmode="numeric"' : ''} enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="60" placeholder="${only ? 'Type your game number' : 'Game number or name'}" aria-describedby="finder-say"><button type="button" class="fnd-clear" aria-label="Clear the search" hidden>✕</button></div>
      <div class="fnd-prices" role="group" aria-labelledby="finder-price" hidden><p id="finder-price">Or tap the ticket price</p><div></div></div>
      <p class="fnd-say" id="finder-say" role="status"></p>
      <div class="fnd-results" id="finder-results"></div>`;
    const $ = s => box.querySelector(s);
    const input = $('#finder-q'), say = $('.fnd-say'), out = $('.fnd-results'), chips = $('.fnd-prices'), clear = $('.fnd-clear'), where = $('.fnd-where');

    function row(g, typed) {
      const id = String(g.id), at = typed && typed !== id ? id.indexOf(typed) : -1;
      const num = at < 0 ? safe(id) : `${safe(id.slice(0, at))}<mark>${safe(typed)}</mark>${safe(id.slice(at + typed.length))}`;
      const facts = [g.cost > 0 ? `${money(g.cost)} ticket` : '', g.top_label ? `top prize ${safe(g.top_label)}` : ''].filter(Boolean).join(' · ');
      const extra = note(g);
      const gone = g.top_rem === 0 ? `<span class="fnd-gone">No top prizes left${extra ? `. ${safe(extra)}` : ''}</span>` : '';
      return `<button type="button" class="fnd-row" data-find="${safe(id)}"><span class="fnd-num"><small>Game</small> #${num}</span><span class="fnd-main">${only ? '' : `<b>${safe(g.name)}</b>`}<small>${facts}</small>${gone}</span>${g.img ? `<img src="${safe(g.img)}" alt="" loading="lazy" onerror="this.remove()">` : '<span class="fnd-go" aria-hidden="true">›</span>'}</button>`;
    }

    function render() {
      const text = input.value.trim(), have = prices(games);
      if (price != null && !have.includes(price)) price = null;
      clear.hidden = !text && price == null;
      chips.hidden = have.length < 2;
      chips.classList.toggle('typing', !!text);
      if (chips.dataset.have !== have.join()) {
        chips.dataset.have = have.join();
        chips.lastElementChild.style.setProperty('--cols', have.length < 6 ? have.length : Math.ceil(have.length / 2));
        chips.lastElementChild.style.setProperty('--all', have.length);
        chips.lastElementChild.innerHTML = have.map(p => `<button type="button" data-price="${p}">${money(p)}</button>`).join('');
      }
      chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.price) === price)));
      if (!text && price == null) { say.textContent = ''; out.innerHTML = ''; return; }
      if (!games.length) { say.textContent = 'Loading the games…'; out.innerHTML = ''; return; }

      const q = read(text, games);
      const found = text ? match(games, text, {numbersOnly: only}) : {games: [...games].sort(byNumber), how: 'price', exact: null};
      let list = found.games, line = '';
      const at = price == null ? list : list.filter(g => g.cost === price);
      const elsewhere = price != null && list.length > 0 && !at.length;
      if (!elsewhere) list = at;
      const n = list.length, some = n === 1 ? '1 game' : `${n} games`;
      if (only && text && !/\d/.test(text)) line = `${ST.name} games are listed by number only here. Type your game number.`;
      else if (!n && (q.number || q.long)) line = `No ${ST.name} game here has that number. Check it against your ticket. If it's right, the game isn't in the lottery's latest report, so it may have ended.`;
      else if (!n) line = `No ${ST.name} game here matches “${text}”. Try one word of the name, or the game number.`;
      else if (elsewhere) line = `Nothing at ${money(price)}, but ${n === 1 ? 'this matches' : 'these match'} at another price.`;
      else if (found.how === 'long') line = `If that's the long number on your ticket, it may be this game.`;
      else if (found.how === 'close') line = `No exact match for “${text}”. Did you mean ${n === 1 ? 'this one' : 'one of these'}?`;
      else if (!text) line = `${some} at ${money(price)}, in number order.`;
      else line = `${some} found${price == null ? '' : ` at ${money(price)}`}.`;
      if (!only && n > 1 && new Set(list.map(g => plain(g.name))).size < n) line += ' Some share a name, so check the number too.';
      say.textContent = line;
      const shown = all ? list : list.slice(0, SHOW);
      out.innerHTML = shown.map(g => row(g, found.how === 'number' ? q.number : '')).join('')
        + (n > shown.length ? `<button type="button" class="fnd-more">Show all ${n}</button>` : '')
        + (n ? '<p class="fnd-small">This finds a game. It can\'t tell you if a ticket wins.</p>' : '');
    }
    function pick(id) {
      const g = games.find(x => String(x.id) === String(id));
      if (g) { input.blur(); open(g); }
    }

    // On a phone, bring the box to the top on the first letter, so the keyboard doesn't cover the results.
    let raised = false;
    input.addEventListener('input', () => {
      all = false; render();
      if (!raised && input.value && matchMedia('(max-width:700px)').matches) { raised = true; box.scrollIntoView({block: 'start', behavior: 'instant'}); }
    });
    input.addEventListener('blur', () => { raised = false; });
    input.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const rows = out.querySelectorAll('.fnd-row');
      const hit = input.value.trim() ? match(games, input.value, {numbersOnly: only}).exact : null;
      if (hit && [...rows].some(r => r.dataset.find === String(hit.id))) pick(hit.id);
      else if (rows.length === 1) pick(rows[0].dataset.find);
      else input.blur(); // puts the phone keyboard away so the matches can be seen
    });
    clear.addEventListener('click', () => { input.value = ''; price = null; all = false; render(); input.focus(); });
    chips.addEventListener('click', e => {
      const b = e.target.closest('[data-price]'); if (!b) return;
      const p = Number(b.dataset.price); price = price === p ? null : p; all = false; render();
    });
    out.addEventListener('click', e => {
      if (e.target.closest('.fnd-more')) { all = true; render(); return; }
      const r = e.target.closest('[data-find]'); if (r) pick(r.dataset.find);
    });
    where.addEventListener('click', () => {
      const show = $('.fnd-help').hidden; $('.fnd-help').hidden = !show; where.setAttribute('aria-expanded', String(show));
    });
    return {update(next) { games = next; render(); }};
  }

  return {match, prices, mount, drawing};
});
