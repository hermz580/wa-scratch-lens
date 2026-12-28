'use strict';
// New York: prizes left, from the state's open data. No prices or odds exist in
// the source, so this page never shows scores, returns or win chances.
(function () {
  const $ = s => document.querySelector(s);
  const ST = window.ScratchState.current;
  const BASE = window.SCRATCH_BASE || '';
  const DATA_URL = BASE + ST.data, ROBOT_URL = BASE + ST.robot;
  const PAGE = 24;
  let data = null, robot = null, sortBy = 'top', filter = 'all', limit = PAGE, nextAt = null;

  const whole = x => new Intl.NumberFormat('en-US', {maximumFractionDigits: 0}).format(x);
  const pct = x => `${Math.round(x * 100)}%`;
  const safe = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  function sourceLabel(text) {
    const m = /^(\d+)\/(\d+)\/\d+ (\d+:\d+)(?::\d+)? ([AP]M)$/.exec(String(text).trim());
    return m ? `${+m[1]}/${+m[2]} ${m[3]} ${m[4]} ET` : String(text);
  }
  const topShare = g => g.top_total ? g.top_rem / g.top_total : 0;

  async function load() {
    document.body.classList.add('loading');
    try {
      const r = await fetch(DATA_URL + '?t=' + Date.now(), {cache: 'no-store'});
      if (!r.ok) throw new Error(r.status);
      data = await r.json();
      render(); finder.update(data.games); best.update(data.games, data.source_updated); sideAlerts.update(best.gone());
    } catch {
      $('#source-line').textContent = "New York's data couldn't be loaded right now. Try refresh in a minute.";
    } finally { document.body.classList.remove('loading'); }
    try {
      const r = await fetch(ROBOT_URL + '?t=' + Date.now(), {cache: 'no-store'});
      if (r.ok) { const j = await r.json(); robot = {at: new Date(j.at), ok: j.ok !== false}; }
    } catch { /* keep last */ }
    if (data) renderStatus();
  }

  function renderStatus() {
    $('#source-line').innerHTML = `NY open data updated: <b>${safe(sourceLabel(data.source_updated))}</b> · ${data.game_count} games`;
    let dot = '🟡', text = 'Checking…';
    if (robot) {
      if (!robot.ok) { dot = '🔴'; text = 'Sync failed'; }
      else if (Date.now() - robot.at > 36 * 3600 * 1000) { dot = '🟡'; text = 'Data aging'; }
      else { dot = '🟢'; text = 'Recent check'; }
    }
    $('#changed-line').textContent = `${dot} ${text}`;
    const ours = new Date(data.generated_at).toLocaleTimeString('en-US', {hour: '2-digit', minute: '2-digit', timeZone: 'America/New_York'}) + ' ET';
    $('#sync-line').innerHTML = `<small>New York posts this report once a day. Data file generated: ${ours}. Unclaimed prizes are not the same as tickets left in stores.</small>`;
  }

  function sorted(list) {
    const by = {
      top: (a, b) => topShare(b) - topShare(a) || b.top_rem - a.top_rem || a.claimed_pct - b.claimed_pct,
      fresh: (a, b) => a.claimed_pct - b.claimed_pct,
      big: (a, b) => b.big_rem - a.big_rem,
      name: (a, b) => a.name.localeCompare(b.name),
    }[sortBy];
    return [...list].sort((a, b) => by(a, b) || a.name.localeCompare(b.name));
  }

  function topLine(g) {
    if (!g.top_total) return '';
    if (g.top_rem === 0) return `<span class="ny-top gone">Top prize all claimed · ${safe(g.top_label)}</span>`;
    return `<span class="ny-top live"><b>${whole(g.top_rem)} of ${whole(g.top_total)}</b> top prizes unclaimed · ${safe(g.top_label)}</span>`;
  }

  function card(g, i) {
    const claimed = Math.max(0, Math.min(1, g.claimed_pct));
    const rows = g.tiers.map(t => `<tr${t.rem === 0 ? ' class="out"' : ''}><td>${safe(t.label)}</td><td>${whole(t.rem)}</td><td>${whole(t.total)}</td></tr>`).join('');
    return `<details class="ny-game" style="--i:${i % PAGE}">
      <summary>
        <span class="ny-name"><b><span class="game-no"><small>Game</small> #${safe(g.id)}</span>${safe(g.name)}</b></span>
        ${g.prizes_rem === g.prizes_total ? `<span class="ny-flag">Nothing claimed yet${g.tiers.length < 4 ? ` · only ${g.tiers.length} prize levels listed` : ''}</span>` : ''}
        ${topLine(g)}
        <span class="ny-bar" role="img" aria-label="${pct(claimed)} of prizes claimed"><i style="width:${(claimed * 100).toFixed(1)}%"></i></span>
        <span class="ny-facts"><span>${pct(claimed)} of prizes claimed</span>${g.big_total ? `<span>${whole(g.big_rem)} of ${whole(g.big_total)} big prizes unclaimed</span>` : ''}</span>
      </summary>
      <div class="table-wrap"><table class="ny-table"><thead><tr><th>Prize</th><th>Unclaimed</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="fineprint">Counts from New York State's daily prize status report. Ticket price and odds aren't in the state's open data.</p>
    </details>`;
  }

  function render() {
    renderStatus();
    let list = data.games;
    if (filter === 'top') list = list.filter(g => g.top_rem > 0);
    if (filter === 'gone') list = list.filter(g => g.top_total && g.top_rem === 0);
    list = sorted(list);
    $('#games-title').textContent = `${list.length} New York game${list.length === 1 ? '' : 's'}`;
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
    ['.ny-explain', 'What this tab shows', 'Prizes left, and what New York leaves out'],
    ['#all-games', 'All New York games', $('#games-title'), true],
    ['#reading', 'Reading the numbers', 'What each word means'],
  ], ST);
  window.ScratchExtras.keep($('#keep'), {ST});
  window.ScratchAlerts.mount($('#keep'), {ST});
  const sideAlerts = window.ScratchExtras.alerts($('#side-alerts'), {ST, open: openGame});

  $('#detail-close').addEventListener('click', () => $('#detail').close());
  $('#detail').addEventListener('click', e => { if (e.target.id === 'detail') $('#detail').close(); });
  $('#sort').addEventListener('change', e => { sortBy = e.target.value; limit = PAGE; if (data) render(); });
  document.querySelectorAll('.ny-chip').forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.f; limit = PAGE;
    document.querySelectorAll('.ny-chip').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if (data) render();
  }));
  $('#more').addEventListener('click', () => { limit += PAGE; render(); });
  $('#refresh').addEventListener('click', load);
  load(); tick(); setInterval(tick, 1000);
})();
