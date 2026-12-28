/* Best odds right now, and Don't get these: the plain answer near the top of every state's page.
   Everything comes from the state's own data file. The headline number is one measure only: the chance that a
   ticket pays more than it cost (p_profit: prizes above the ticket price still unclaimed / estimated tickets left).
   It is an estimate, it is never a promise, and a game with no top prizes left is never a pick.
   New York and Vermont publish no odds, so they get their top-prize facts instead of a ranking.
   Used by app.js, ny/ny.js and vt/vt.js. The ranking half has no page code, so tests can run it. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ScratchBest = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const safe = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const money = n => '$' + Number(n).toLocaleString('en-US');
  // Money that is an estimate: cents under $10, whole dollars above.
  const about = n => n < 10 ? '$' + n.toFixed(2) : '$' + Math.round(n).toLocaleString('en-US');

  // ---------- ranking ----------
  const gone = g => g.top_rem === 0;
  const loss = g => g.cost * (1 - g.rtp);            // average loss on one ticket
  const byId = (a, b) => Number(a.id) - Number(b.id);
  const hasOdds = games => games.some(g => g.p_profit > 0 && g.cost > 0);
  /** Games that can be a pick: a known chance, a top prize still out, and at or under the price limit. */
  const pool = (games, max) => games.filter(g => !gone(g) && g.p_profit > 0 && g.cost > 0 && (max == null || g.cost <= max));
  /** Best chance to win more than the ticket cost; ties go to the one that costs less on average. */
  const byChance = (games, max) => pool(games, max).sort((a, b) => b.p_profit - a.p_profit || loss(a) - loss(b) || byId(a, b));
  /** @returns {{chance, back, cheap}|null} the three picks; the same game can hold more than one. */
  function picks(games, max) {
    const list = byChance(games, max);
    if (!list.length) return null;
    const first = f => [...list].sort((a, b) => f(a) - f(b) || b.p_profit - a.p_profit || byId(a, b))[0];
    return {chance: list[0], back: first(g => -g.rtp), cheap: first(loss)};
  }
  /** Every game whose data shows no top prizes left, in number order. */
  const dontGet = games => games.filter(gone).sort(byId);

  /** "12/27/2026 12:25:05 AM" -> "Dec 27" */
  function day(text) {
    const m = /^(\d+)\/(\d+)\/\d+/.exec(String(text || ''));
    return m ? `${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m[1] - 1]} ${+m[2]}` : '';
  }
  // Winners are always rounded down, here and in the ten-people picture, so no game looks better than it is.
  const down = (p, of) => Math.floor(p * of + 1e-9);
  /** Out of 100 tickets, never shown as 0. */
  const in100 = p => p > 0 && p < 0.01 ? 'Fewer than 1 in 100' : `About ${down(p, 100)} in 100`;

  /** The same number as in100, short enough for a list row. */
  const percent = p => p > 0 && p < 0.01 ? '&lt;1%' : `${down(p, 100)}%`;

  // ---------- plain words, shared with the game panel ----------
  const no = g => `<span class="game-no"><small>Game</small> #${safe(g.id)}</span>`;
  const title = (g, ST) => `${no(g)}${ST.numbersOnly ? '' : safe(g.name)}`;
  function average(g) {
    const back = g.cost * g.rtp;
    return g.rtp_is_floor
      ? `On average a ${money(g.cost)} ticket pays back at least ${about(back)} in cash, so it costs you up to ${about(loss(g))}.`
      : `On average a ${money(g.cost)} ticket pays back about ${about(back)}, so it costs you about ${about(loss(g))}.`;
  }
  const answer = g => `<b class="ans-big">${in100(g.p_profit)}</b><span class="ans-line">tickets pay more than the ${money(g.cost)} they cost. The rest don't.</span>`;

  // ---------- the three biggest prize levels ----------
  const LEVEL = ['Top', '2nd', '3rd'];
  /** The first three prize levels the state lists, biggest first. Some games list fewer. */
  const levels = g => (g.tiers || []).slice(0, 3).map((t, i) => ({rank: LEVEL[i], label: t.label, rem: t.rem, total: t.total}));
  const left = l => l.rem === 0 ? 'all gone' : `${Number(l.rem).toLocaleString('en-US')} left`;
  /** How many games on the list have also run out of 2nd, and of all three levels. */
  function alsoGone(list) {
    const out = (g, n) => { const l = levels(g); return l.length >= n && l.slice(0, n).every(x => x.rem === 0); };
    return {second: list.filter(g => out(g, 2)).length, third: list.filter(g => out(g, 3)).length};
  }
  const levelList = g => `<span class="lv">${levels(g).map(l => `<span class="${l.rem === 0 ? 'out' : ''}"><i>${l.rank}</i> ${safe(l.label)} <b>${left(l)}</b></span>`).join('')}</span>`;
  /** For the game panel: the same levels, large, with how many there were where the state says. */
  function three(g) {
    const l = levels(g);
    return `<div class="panel-three"><p>${l.length === 1 ? 'The biggest prize' : `The ${l.length === 2 ? 'two' : 'three'} biggest prizes`}</p>${l.map(x => `<div class="${x.rem === 0 ? 'out' : ''}"><small>${x.rank} prize</small><b>${safe(x.label)}</b><span>${x.rem === 0 ? 'All gone' : `${Number(x.rem).toLocaleString('en-US')}${x.total ? ` of ${Number(x.total).toLocaleString('en-US')}` : ''} left`}</span></div>`).join('')}</div>`;
  }

  // ---------- ten people ----------
  /** Split a crowd by what happened to them, from the exact outcome math in session.js. Ahead is counted first and
      each step rounds down, so the only group that can be rounded up is the one that wins nothing. */
  function crowd(sim, of = 10) {
    const a = down(sim.ahead, of), b = down(sim.ahead + sim.unknown, of), c = down(sim.ahead + sim.unknown + sim.back, of), d = down(1 - sim.nothing, of);
    return {of, ahead: a, unknown: b - a, back: c - b, some: d - c, nothing: of - d};
  }
  /** One line beside a best odds pick: ten buyers, one ticket each. Same split as the ten people in the game panel. */
  function tenLine(sim) {
    const n = crowd(sim), part = n.back + n.some, s = (k, one, many) => `${k} ${k === 1 ? one : many}`;
    return `If 10 people each buy one: ${[n.ahead ? s(n.ahead, 'comes out ahead', 'come out ahead') : 'fewer than 1 comes out ahead',
      part ? s(part, 'gets some or all of it back', 'get some or all of it back') : '',
      n.unknown ? s(n.unknown, 'wins a prize that isn\'t cash', 'win a prize that isn\'t cash') : '',
      s(n.nothing, 'wins nothing', 'win nothing')].filter(Boolean).join(', ')}.`;
  }
  const noPeople = ST => `<p class="ten-none">We can't say how many of ten buyers would win. ${safe(ST.name)} doesn't publish the odds.</p>`;

  const RULES = [
    'Every game here pays back less than it costs on average. That is true of the best one too.',
    'Pick an amount you can afford to lose before you buy. When it\'s gone, stop.',
    'More tickets means more money spent. It doesn\'t make the next ticket any better.',
    'Never buy more to win back what you lost. If you win, keep it.'];
  const rules = () => `<div class="broke"><h3>How not to go broke</h3><ul>${RULES.map(r => `<li>${r}</li>`).join('')}</ul><p class="broke-help"></p></div>`;
  const fillHelp = box => { const from = document.getElementById('st-help'), to = box.querySelector('.broke-help'); if (from && to) to.innerHTML = from.innerHTML; };

  // ---------- on the page ----------
  /** open(game) shows a game; all() (optional) shows the whole list in this order; sim(game) gives one ticket's outcomes;
      art(game) gives the picture this state already shows, if any. */
  function mount(section, dont, {ST, open, all, sim, art}) {
    // Everything draws into this box, so the section's own title and button are left alone.
    const box = document.createElement('div'); section.append(box);
    let games = [], date = '', max = null, wide = false;
    const DONT = 8;
    // The one pick that shows without a tap.
    const lead = g => `<button type="button" class="best-lead-pick" data-best="${safe(g.id)}">
        ${art && !ST.numbersOnly && art(g) ? `<span class="best-art">${art(g)}</span>` : ''}
        <span class="best-words"><span class="best-name">${title(g, ST)}</span><span class="best-price">${money(g.cost)} ticket</span></span>
        <span class="best-ans">${answer(g)}</span>
        ${sim ? `<span class="best-ten">${tenLine(sim(g))}</span>` : ''}
      </button>`;
    const other = (g, why, right) => `<button type="button" class="best-row" data-best="${safe(g.id)}"><span>${why ? `<em>${why}</em>` : ''}${title(g, ST)}<small>${money(g.cost)} ticket</small></span><span>${right}</span></button>`;

    function renderBest() {
      const wasOpen = !!box.querySelector('.best-more')?.open;
      if (!hasOdds(games)) { box.innerHTML = noOdds(); fillHelp(box); if (wasOpen) box.querySelector('.best-more').open = true; return; }
      const prices = [...new Set(pool(games).map(g => g.cost))].sort((a, b) => a - b);
      if (max != null && !prices.includes(max)) max = null;
      const p = picks(games, max), next = byChance(games, max).slice(1, 5), focus = document.activeElement?.id === 'best-max';
      box.innerHTML = `<div class="best-top"><label for="best-max">Most I'd pay for a ticket</label><select id="best-max" aria-label="Most you want to pay for one ticket"><option value="">any price</option>${prices.map(c => `<option value="${c}"${c === max ? ' selected' : ''}>${money(c)}</option>`).join('')}</select></div>
        ${lead(p.chance)}
        <p class="best-say">The least bad odds in ${safe(ST.name)}, not a promise. It still loses ${p.chance.rtp_is_floor ? 'up to ' : 'about '}${about(loss(p.chance))} a ticket on average.</p>
        <details class="best-more"><summary>More picks, and how not to go broke</summary>
          ${other(p.back, 'Most money back on average', `${p.back.rtp_is_floor ? 'at least ' : 'about '}${Math.round(p.back.rtp * 100)}¢<small>per $1</small>`)}
          ${other(p.cheap, 'Costs you the least to play', `${p.cheap.rtp_is_floor ? 'up to ' : 'about '}${about(loss(p.cheap))}<small>lost per ticket</small>`)}
          ${next.length ? `<h3>Next best chances</h3>${next.map(g => other(g, '', `${in100(g.p_profit)}<small>beat the price</small>`)).join('')}` : ''}
          ${all ? '<button type="button" class="best-all">See every game in this order</button>' : ''}
          ${rules()}
          <p class="best-src">Our estimates, from the ${safe(ST.abbr)} lottery's prize report of ${safe(date)}. They assume winning and losing tickets sell at the same pace, and count cash prizes only. The Value Rating further down mixes in other things, so its order is different.</p>
        </details>`;
      fillHelp(box);
      if (wasOpen) box.querySelector('.best-more').open = true;
      if (focus) box.querySelector('#best-max').focus();
    }

    // No odds in the state's data: say so, and show what it does support.
    function noOdds() {
      const left = games.filter(g => g.top_rem > 0);
      const top = ST.code === 'vt'
        ? left.sort((a, b) => b.top_value - a.top_value || (a.sold_pct ?? 1) - (b.sold_pct ?? 1))
        : left.sort((a, b) => b.top_rem / b.top_total - a.top_rem / a.top_total || b.top_rem - a.top_rem || a.claimed_pct - b.claimed_pct);
      const missing = ST.code === 'vt' ? 'odds or its smaller prizes' : 'odds or ticket prices';
      const line = g => ST.code === 'vt' ? `${g.top_rem} of ${safe(g.top_label)} left` : `${g.top_rem} of ${g.top_total} left`;
      const sub = g => ST.code === 'vt' ? `${money(g.cost)} ticket` : `top prize ${safe(g.top_label)}`;
      return `<p class="best-say">We can't rank these. ${safe(ST.name)} doesn't publish ${missing}, so nobody can work out the best chance from its numbers.</p>
        <details class="best-more"><summary>What we can show, and how not to go broke</summary>
          <h3>${ST.code === 'vt' ? 'Biggest top prizes still out' : 'Most of their top prizes still out'}</h3>
          ${top.slice(0, 3).map(g => `<button type="button" class="best-row" data-best="${safe(g.id)}"><span>${title(g, ST)}</span><span>${line(g)}<small>${sub(g)}</small></span></button>`).join('')}
          ${rules()}
          <p class="best-src">From the ${safe(ST.abbr)} lottery's numbers of ${safe(date)}. A prize still out isn't a better chance of winning it.</p>
        </details>`;
    }

    function renderDont() {
      const list = dontGet(games), shown = wide ? list : list.slice(0, DONT), also = alsoGone(list);
      const extra = [also.second ? `${also.second === list.length ? 'All' : also.second} of them ${also.second === 1 ? 'has' : 'have'} no second prizes left either` : '', also.third ? `${also.third} ${also.third === 1 ? 'is' : 'are'} out of third prizes too` : ''].filter(Boolean).join(', and ');
      const wasOpen = !!dont.querySelector('details')?.open;
      dont.innerHTML = list.length ? `<details${wasOpen ? ' open' : ''}><summary><h2>Don't get these</h2><span class="dont-n">${list.length} game${list.length === 1 ? '' : 's'}</span></summary>
        <p class="best-say">${list.length === 1 ? 'This game has' : `These ${list.length} games have`} no top prizes left in the lottery's report of ${safe(date)}, so the biggest prize is gone. ${extra ? extra + '. ' : ''}Smaller prizes may be left.</p>
        <div class="dont-list">${shown.map(g => `<button type="button" class="dont-row" data-best="${safe(g.id)}"><span class="dont-name">${title(g, ST)}${g.cost > 0 ? `<small>${money(g.cost)} ticket</small>` : ''}</span>${levelList(g)}</button>`).join('')}</div>
        ${list.length > shown.length ? `<button type="button" class="dont-more">Show all ${list.length}</button>` : ''}</details>`
        : `<p class="dont-none"><b>Don't get these:</b> nothing to list. Every ${safe(ST.name)} game still has a top prize left in the lottery's report of ${safe(date)}.</p>`;
    }

    const go = e => { const b = e.target.closest('[data-best]'); if (!b) return false; const g = games.find(x => String(x.id) === b.dataset.best); if (g) open(g); return true; };
    box.addEventListener('click', e => {
      if (go(e)) return;
      if (all && e.target.closest('.best-all')) all();
    });
    box.addEventListener('change', e => { if (e.target.id === 'best-max') { max = e.target.value === '' ? null : Number(e.target.value); renderBest(); } });
    dont.addEventListener('click', e => { if (go(e)) return; if (e.target.closest('.dont-more')) { wide = true; renderDont(); } });
    return {gone: () => dontGet(games), update(next, updated) { games = next; date = day(updated); if (games.length) { renderBest(); renderDont(); } }};
  }

  return {picks, byChance, dontGet, levels, alsoGone, three, crowd, tenLine, noPeople, hasOdds, loss, day, in100, percent, average, answer, mount};
});
