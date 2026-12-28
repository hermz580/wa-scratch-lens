/* Which state's scratch numbers the page shows. Loaded before app.js.
   Pick with ?state=sc, or the tabs at the top; the last pick is remembered.
   A state with its own page (New York's prizes-left view at ny/, Vermont's top-prizes view at vt/) is opened there;
   that page sets window.SCRATCH_FORCE and window.SCRATCH_BASE before loading this file. */
(function () {
  // numberHelp: where that state prints the game number, for "Where's my number?" (finder.js). sure is true only
  // where the lottery's own pages say so (checked Dec 27, 2026): SC game rules 2.5, NM second-chance ticket entry
  // page and printing contract, NC retailer guide, VT agent FAQs. Washington and New York don't say.
  const STATES = {
    wa: {
      code: 'wa', abbr: 'WA', name: 'Washington', affil: "Washington's Lottery is in no way affiliated with Scratchtastic, Harpstar Unlimited or its founder, Herman Harp.", zone: 'America/Los_Angeles', tz: 'PT',
      numberHelp: {digits: 4, sure: false, text: "We couldn't confirm the exact spot for Washington. In the other states we checked it's on the back, usually at the start of the long number by the barcode, so look there first. It has 4 digits. You can also search by the name on the ticket."},
      data: 'data/latest.json', robot: 'data/robot.json', hot: 'data/hotspots.json', games: 'games/',
      hotNote: "Stores that sold $600+ winners, from WA Lottery's winners map.",
      sourceLine: 'WA Lottery published', snapshot: 'Published WA Lottery snapshot',
      evidence: "Reported directly by Washington's Lottery",
      counts: 'Washington reports prizes still unclaimed. Some may be sold but not yet cashed.'
    },
    sc: {
      code: 'sc', abbr: 'SC', name: 'South Carolina', affil: "The South Carolina Education Lottery is in no way affiliated with Scratchtastic, Harpstar Unlimited or its founder, Herman Harp.", zone: 'America/New_York', tz: 'ET',
      numberHelp: {digits: 4, sure: true, text: "On the back of the ticket, in black. The game number is the first 4 digits of the long number."},
      data: 'data/sc.json', robot: 'data/robot-sc.json', hot: 'data/hotspots-sc.json', games: 'games/sc/',
      hotNote: 'Stores where $500+ scratch prizes were claimed in the last three months, from South Carolina’s claimed-winners report. Map links search by address.',
      sourceLine: 'SC prize report updated', snapshot: 'Published SC prize report snapshot',
      evidence: "Reported directly in South Carolina's public prizes-remaining report",
      help: ['1-877-452-5155', 'South Carolina Gambling Helpline', 'https://bhdd.sc.gov/office-substance-use-services/services/treatment/gambling-addiction-services'],
      credit: 'Not affiliated with any state lottery. Data: South Carolina’s public prizes-remaining report and game pages.',
      counts: 'South Carolina reports estimated unclaimed prizes, so these counts are the state’s own estimates.',
      refs: 'Prize counts are the state’s estimated unclaimed prizes. Odds and prize tables come from each game’s public page.'
    },
    nm: {
      code: 'nm', abbr: 'NM', name: 'New Mexico', affil: "The New Mexico Lottery is in no way affiliated with Scratchtastic, Harpstar Unlimited or its founder, Herman Harp.", zone: 'America/Denver', tz: 'MT',
      numberHelp: {digits: 3, sure: true, text: "On the back of the ticket, above the barcode. The game number is the first 3 digits of the 12-digit number."},
      data: 'data/nm.json', robot: 'data/robot-nm.json', hot: 'data/hotspots-nm.json', games: 'games/nm/',
      hotNote: 'Stores that sold $5,000+ scratch winners, from New Mexico’s winners page. Winners’ names are left out. Map links search by address.',
      sourceLine: 'NM prize page read', snapshot: 'NM prize page snapshot',
      evidence: "Reported directly on New Mexico's public scratcher page",
      help: ['1-800-572-1142', 'New Mexico Council on Problem Gambling', 'https://www.gcb.nm.gov/compulsive-and-problem-gambling/help-is-available/'],
      credit: 'Not affiliated with any state lottery. Data: New Mexico’s public scratcher page. Free-ticket prizes have no cash value, so returns for those games are shown as a floor.',
      counts: 'New Mexico posts approximate prize counts and no update time, so every number here is approximate.',
      refs: 'New Mexico posts no update time, so the time shown is when the page was read.'
    },
    nc: {
      code: 'nc', abbr: 'NC', name: 'North Carolina', affil: "The North Carolina Education Lottery is in no way affiliated with Scratchtastic, Harpstar Unlimited or its founder, Herman Harp.", zone: 'America/New_York', tz: 'ET',
      // Games are searched and labelled by number only here (see notice below).
      numbersOnly: true,
      numberHelp: {digits: 3, sure: true, text: "On the back of the ticket. It has 3 digits, so game #24 here may be printed as 024. You can type it either way."},
      data: 'data/nc.json', robot: 'data/robot-nc.json',
      // The NC Education Lottery asked for two things: no use of its trademarks (game names,
      // logos, ticket art), and a clear line that Scratchtastic isn't affiliated with it.
      notice: 'The North Carolina Education Lottery is in no way affiliated with Scratchtastic, Harpstar Unlimited or its founder, Herman Harp, and does not endorse this site. Games are listed by game number and price only.',
      sourceLine: 'NC claims counted through', snapshot: 'NC prizes-remaining snapshot',
      evidence: "Reported directly in North Carolina's public prizes-remaining report",
      officialLink: 'Official game page on nclottery.com',
      help: ['1-877-718-5543', 'North Carolina Problem Gambling Helpline', 'https://morethanagame.nc.gov/'],
      credit: 'Not affiliated with or endorsed by the North Carolina Education Lottery. Data: North Carolina’s public prizes-remaining report at nclottery.com, shown by game number and price only.',
      counts: 'North Carolina reports prizes not yet claimed, counted through the date shown. Some may be sold but not yet cashed.',
      refs: 'Prize counts, prices and each level’s odds come from North Carolina’s public prizes-remaining report. Tickets printed is worked out from those odds. Check the game number on nclottery.com before buying.'
    },
    ny: {
      code: 'ny', abbr: 'NY', name: 'New York', affil: "The New York Lottery is in no way affiliated with Scratchtastic, Harpstar Unlimited or its founder, Herman Harp.", zone: 'America/New_York', tz: 'ET', page: 'ny/',
      numberHelp: {digits: 4, sure: false, text: "We couldn't confirm the exact spot for New York. In the other states we checked it's on the back, usually at the start of the long number by the barcode, so look there first. It has 4 digits. You can also search by the name on the ticket."},
      data: 'data/ny.json', robot: 'data/robot-ny.json',
      sourceLine: 'NY open data updated', snapshot: 'NY open data snapshot',
      evidence: "Reported in New York State's open data prize status report",
      help: ['1-877-846-7369', 'NYS HOPEline', 'https://oasas.ny.gov/hopeline'],
      credit: 'Not affiliated with the New York Lottery or the New York State Gaming Commission. Data: New York State open data, used under the OPEN-NY terms.',
      refs: 'New York publishes prize counts only, with no ticket prices or odds.'
    },
    vt: {
      code: 'vt', abbr: 'VT', name: 'Vermont', affil: "The Vermont Lottery is in no way affiliated with Scratchtastic, Harpstar Unlimited or its founder, Herman Harp.", zone: 'America/New_York', tz: 'ET', page: 'vt/',
      numberHelp: {digits: 4, sure: true, text: "On the back of the ticket by the barcode, or in the white box at the bottom left corner. The game number comes first, before the pack and ticket numbers."},
      data: 'data/vt.json', robot: 'data/robot-vt.json',
      sourceLine: 'VT prize page read', snapshot: 'VT prize page snapshot',
      evidence: "Listed on the Vermont Lottery's public outstanding-prizes page",
      help: ['1-800-GAMBLER', 'Vermont Gambling Help', 'https://vtgamblinghelp.org/get-help-now/'],
      credit: 'Not affiliated with the Vermont Lottery. Data: the Vermont Lottery’s public outstanding-prizes page.',
      refs: 'Vermont lists only each game’s top prize levels, price and share sold, with no smaller prizes or odds.'
    }
  };
  const BASE = window.SCRATCH_BASE || '';
  const forced = STATES[window.SCRATCH_FORCE] ? window.SCRATCH_FORCE : null;
  const STORE = 'scratch-state';
  const read = () => { try { return localStorage.getItem(STORE); } catch { return null; } };
  const asked = (new URLSearchParams(location.search).get('state') || '').toLowerCase();
  const code = forced || (STATES[asked] ? asked : (STATES[read()] ? read() : 'wa'));
  if (forced || STATES[asked]) { try { localStorage.setItem(STORE, code); } catch { /* private mode */ } }
  // The main app can't show a state that has its own page: send the visitor there.
  if (!forced && STATES[code].page) { location.replace(BASE + STATES[code].page); }
  // Washington keeps its original storage keys; other states get their own.
  const current = Object.assign({ key: k => (code === 'wa' ? k : code + ':' + k) }, STATES[code]);
  document.documentElement.dataset.state = code;

  function pick(next) {
    if (!STATES[next] || next === code) return;
    try { localStorage.setItem(STORE, next); } catch { /* private mode: the address carries it */ }
    if (STATES[next].page) { location.assign(BASE + STATES[next].page); return; }
    if (forced) { location.assign(BASE + '?state=' + next); return; }
    const url = new URL(location.href);
    url.searchParams.set('state', next);
    url.hash = '';
    location.assign(url.toString());
  }
  function fill() {
    const s = current;
    document.querySelectorAll('[data-st="abbr"]').forEach(el => { el.textContent = s.abbr; });
    document.querySelectorAll('[data-st="upper"]').forEach(el => { el.textContent = s.name.toUpperCase(); });
    document.querySelectorAll('[data-st="games"]').forEach(el => { if (s.games) el.setAttribute('href', s.games); else el.hidden = true; });
    // Every state says on its own tab that its lottery isn't affiliated with us. North Carolina's
    // notice already opens with that line, so it isn't said twice there.
    const affil = document.getElementById('st-affil');
    if (affil) { affil.textContent = s.affil || ''; affil.hidden = !s.affil || !!s.notice; }
    const note = document.getElementById('hot-note'); if (note && s.hotNote) note.textContent = s.hotNote;
    if (s.help) {
      const help = document.getElementById('st-help');
      if (help) {
        help.textContent = 'Need help? Call ' + s.help[0] + ' · ';
        const a = document.createElement('a'); a.href = s.help[2]; a.textContent = s.help[1]; help.append(a);
      }
      const credit = document.getElementById('st-credit'); if (credit) credit.textContent = s.credit + ' Must be 18+.';
      const refs = document.getElementById('st-refs'); if (refs) refs.textContent = s.refs;
      const notice = document.getElementById('st-notice');
      if (notice && s.notice) { notice.textContent = s.notice; notice.hidden = false; }
      const intro = document.getElementById('gallery-intro');
      if (intro && s.notice) intro.textContent = 'Tap a game number for its prize breakdown. This gallery is not a recommendation.';
      document.title = 'Scratchtastic · ' + s.name + (s.page ? ' scratch prizes left' : ' scratch odds');
    }
    let active = null;
    document.querySelectorAll('[data-state-pick]').forEach(t => {
      const on = t.dataset.statePick === code;
      t.setAttribute('aria-current', on ? 'true' : 'false');
      if (on) active = t;
      t.addEventListener('click', () => pick(t.dataset.statePick));
    });
    tabRow(document.getElementById('state-track'), active);
  }
  // The state row scrolls sideways when the tabs don't all fit. Put the gold glider under the
  // picked tab, bring that tab into view, and fade whichever edge has more tabs past it.
  function tabRow(track, active) {
    if (!track) return;
    const edges = () => {
      const max = track.scrollWidth - track.clientWidth;
      track.classList.toggle('more-left', track.scrollLeft > 4);
      track.classList.toggle('more-right', max - track.scrollLeft > 4);
    };
    const place = () => {
      if (active) {
        track.style.setProperty('--gx', active.offsetLeft + 'px');
        track.style.setProperty('--gw', active.offsetWidth + 'px');
        track.classList.add('placed');
      }
      edges();
    };
    place();
    if (active && track.scrollWidth > track.clientWidth) {
      track.scrollLeft = Math.max(0, active.offsetLeft - (track.clientWidth - active.offsetWidth) / 2);
      edges();
    }
    requestAnimationFrame(() => track.classList.add('ready'));
    track.addEventListener('scroll', edges, { passive: true });
    addEventListener('resize', place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  }
  window.ScratchState = { current, states: STATES, fill, pick };
})();
