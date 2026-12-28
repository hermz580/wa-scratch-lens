'use strict';
// Vermont: top prizes left, from the Vermont Lottery's public outstanding-prizes page.
// The state lists only each game's top prize levels, price and % sold: no smaller
// prizes and no odds, so this page never shows scores, returns or win chances.
// Shares the prizes-left layout (and its class names) with New York's page.
(function () {
  const $ = s => document.querySelector(s);
  const ST = window.ScratchState.current;
  const BASE = window.SCRATCH_BASE || '';
  const DATA_URL = BASE + ST.data, ROBOT_URL = BASE + ST.robot;
  const PAGE = 24;
  let data = null, robot = null, sortBy = 'top', filter = 'all', price = '', limit = PAGE, nextAt = null;

  const whole = x => new Intl.NumberFormat('en-US', {maximumFractionDigits: 0}).format(x);
  const money = x => '$' + whole(x);
  const pct = x => `${Math.round(x * 100)}%`;
  const safe = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  function sourceLabel(text) {
    const m = /^(\d+)\/(\d+)\/\d+ (\d+:\d+)(?::\d+)? ([AP]M)$/.exec(String(text).trim());
    return m ? `${+m[1]}/${+m[2]} ${m[3]} ${m[4]} ET` : String(text);
  }
  const sold = g => (g.sold_pct == null ? 1 : g.sold_pct);

  async function load() {
    document.body.classList.add('loading');
    try {
      const r = await fetch(DATA_URL + '?t=' + Date.now(), {cache: 'no-store'});
      if (!r.ok) throw new Error(r.status);
      data = await r.json();
      fillPrices();
      render(); finder.update(data.games); best.update(data.games, data.source_updated); sideAlerts.update(best.gone());
    } catch {
      $('#source-line').textContent = "Vermont's prize data couldn't be loaded right now. Try refresh in a minute.";
    } finally { document.body.classList.remove('loading'); }
    try {
      const r = await fetch(ROBOT_URL + '?t=' + Date.now(), {cache: 'no-store'});
      if (r.ok) { const j = await r.json(); robot = {at: new Date(j.at), ok: j.ok !== false}; }
    } catch { /* keep last */ }
    if (data) renderStatus();
  }

  function fillPrices() {
    const sel = $('#price');
    const have = [...new Set(data.games.map(g => g.cost))].sort((a, b) => a - b);
    sel.innerHTML = '<option value="">Any</option>' + have.map(c => `<option value="${c}">${money(c)}</option>`).join('');
    sel.value = have.includes(+price) ? price : '';
  }

  function renderStatus() {
    $('#source-line').innerHTML = `VT prize page read: <b>${safe(sourceLabel(data.source_updated))}</b> · ${data.game_count} games`;
    let dot = '🟡', text = 'Checking…';
    if (robot) {
      if (!robot.ok) { dot = '🔴'; text = 'Sync failed'; }
      else if (Date.now() - robot.at > 36 * 3600 * 1000) { dot = '🟡'; text = 'Data aging'; }
      else { dot = '🟢'; text = 'Recent check'; }
    }
    $('#changed-line').textContent = `${dot} ${text}`;
    $('#sync-line').innerHTML = '<small>Vermont posts no update time, so this is when the page was last read. Unclaimed prizes are not the same as tickets left in stores.</small>';
  }

  function sorted(list) {
    const by = {
      // A game whose top prize is still out ranks first, biggest top prize first; ties go to the least-sold game.
      top: (a, b) => (b.top_rem > 0) - (a.top_rem > 0) || b.top_value - a.top_value || sold(a) - sold(b),
      fresh: (a, b) => sold(a) - sold(b),
      big: (a, b) => b.big_rem - a.big_rem,
      price: (a, b) => a.cost - b.cost || b.top_rem - a.top_rem,
      name: (a, b) => a.name.localeCompare(b.name),
    }[sortBy];
    return [...list].sort((a, b) => by(a, b) || a.name.localeCompare(b.name));
  }

  function topLine(g) {
    if (g.top_rem === 0) return `<span class="ny-top gone">Top prize all claimed · ${safe(g.top_label)}</span>`;
    return `<span class="ny-top live"><b>${whole(g.top_rem)}</b> top prize${g.top_rem === 1 ? '' : 's'} unclaimed · ${safe(g.top_label)}</span>`;
  }

  function card(g, i) {
    const s = g.sold_pct == null ? null : Math.max(0, Math.min(1, g.sold_pct));
    const rows = g.tiers.map(t => `<tr${t.rem === 0 ? ' class="out"' : ''}><td>${safe(t.label)}</td><td>${whole(t.rem)}</td></tr>`).join('');
    const facts = [];
    if (s != null) facts.push(`<span>${pct(s)} sold, per the state</span>`);
    if (g.big_rem) facts.push(`<span>${whole(g.big_rem)} prizes of $1,000+ unclaimed</span>`);
    return `<details class="ny-game" style="--i:${i % PAGE}">
      <summary>
        <span class="ny-name"><b><span class="game-no"><small>Game</small> #${safe(g.id)}</span>${safe(g.name)}</b><small>${money(g.cost)} ticket</small></span>
        ${s === 0 ? '<span class="ny-flag">New: 0% sold so far</span>' : ''}
        ${topLine(g)}
        ${s == null ? '' : `<span class="ny-bar" role="img" aria-label="${pct(s)} of tickets sold"><i style="width:${(s * 100).toFixed(1)}%"></i></span>`}
        <span class="ny-facts">${facts.join('')}</span>
      </summary>
      <div class="table-wrap"><table class="ny-table"><thead><tr><th>Top prize level</th><th>Unclaimed</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="fineprint">From the Vermont Lottery's outstanding prizes page${g.tickets ? `, which lists ${whole(g.tickets)} tickets for this game` : ''}${g.unclaimed_dollars != null ? ` and ${money(g.unclaimed_dollars)} in prizes still unclaimed` : ''}. Smaller prizes and odds aren't on that page.</p>
    </details>`;
  }

  function render() {
    renderStatus();
    let list = data.games;
    if (price) list = list.filter(g => g.cost === +price);
    if (filter === 'top') list = list.filter(g => g.top_rem > 0);
    if (filter === 'gone') list = list.filter(g => g.top_rem === 0);
    list = sorted(list);
    $('#games-title').textContent = `${list.length} Vermont game${list.length === 1 ? '' : 's'}`;
    $('#ny-list').innerHTML = list.length ? list.slice(0, limit).map(card).join('') : '<p class="muted">No games match that.</p>';
    $('#more').hidden = list.length <= limit;
  }

  // Countdown to the next scheduled check (the robot runs at :30 past the hour, four times a day).
  function nextCheck() {
    const d = new Date(); d.setSeconds(0, 0);
    for (let i = 0; i < 24 * 60; i++) { d.setMinutes(d.getMinutes() + 1); if (d.getUTCMinutes() === 30 && [1, 7, 13, 19].includes(d.getUTCHours())) return d; }
    return new Date(Date.now() + 6 * 3600 * 1000);
  }
  function tick() {
    if (!nextAt || Date.now() > nextAt.getTime() + 8 * 60 * 1000) { if (nextAt) load(); nextAt = nextCheck(); }
    const left = nextAt - Date.now();
    if (left > 0) { const h = Math.floor(left / 3600000), m = Math.floor(left / 60000) % 60, s = Math.floor(left / 1000) % 60; $('#countdown').textContent = h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`; }
    else $('#countdown').textContent = 'checking…';
    $('#ring-fg').style.strokeDashoffset = String(97.4 * (1 - Math.max(0, Math.min(1, left / (6 * 3600 * 1000)))));
  }

  // The search at the top opens a game's card on its own, whatever the list below is filtered to.
  function openGame(g) {
    $('#detail-body').innerHTML = (g.top_rem === 0 ? '<p class="panel-gone"><b>No top prizes left.</b> The biggest prize is gone. Smaller prizes may be left.</p>' : '') + window.ScratchBest.three(g) + window.ScratchBest.noPeople(ST) + card(g, 0).replace('<details class="ny-game"', '<details open class="ny-game"');
    $('#detail').showModal(); $('#detail-body').scrollTop = 0;
  }
  const finder = window.ScratchFinder.mount($('#finder'), {ST, open: openGame});
  const best = window.ScratchBest.mount($('#best-odds'), $('#dont-get'), {ST, open: openGame});
  // Every section opens and closes. The game list starts open: it is what most people come for.
  window.ScratchExtras.folds([
    ['#best-odds', 'Best odds right now', '', true],
    ['#status', 'How fresh are the numbers?', $('#source-line')],
    ['.ny-explain', 'What this tab shows', 'Top prizes left, and what Vermont leaves out'],
    ['#all-games', 'All Vermont games', $('#games-title'), true],
    ['#reading', 'Reading the numbers', 'What each word means'],
  ], ST);
  window.ScratchExtras.keep($('#keep'), {ST});
  window.ScratchAlerts.mount($('#keep'), {ST});
  const sideAlerts = window.ScratchExtras.alerts($('#side-alerts'), {ST, open: openGame});

  $('#detail-close').addEventListener('click', () => $('#detail').close());
  $('#detail').addEventListener('click', e => { if (e.target.id === 'detail') $('#detail').close(); });
  $('#sort').addEventListener('change', e => { sortBy = e.target.value; limit = PAGE; if (data) render(); });
  $('#price').addEventListener('change', e => { price = e.target.value; limit = PAGE; if (data) render(); });
  document.querySelectorAll('.ny-chip').forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.f; limit = PAGE;
    document.querySelectorAll('.ny-chip').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if (data) render();
  }));
  $('#more').addEventListener('click', () => { limit += PAGE; render(); });
  $('#refresh').addEventListener('click', load);
  load(); tick(); setInterval(tick, 1000);
})();
