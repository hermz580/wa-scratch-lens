/* Rooms: the page is split into four tabs so it no longer scrolls forever.
 * Nothing is removed. Every section still exists; only the active room is shown.
 * Without JavaScript the tab bar stays hidden and the full page shows as before.
 */
(() => {
  const nav = document.querySelector('#rooms');
  if (!nav) return;
  const tabs = [...nav.querySelectorAll('.room-tab')];
  const panels = [...document.querySelectorAll('main [data-room]')];
  const names = tabs.map(t => t.dataset.room);
  const KEY = 'scratch-room';
  const header = document.querySelector('.top');
  let current = null;

  document.documentElement.classList.add('has-rooms');
  const setTop = () => document.documentElement.style.setProperty('--top-h', (header?.offsetHeight || 61) + 'px');
  setTop(); addEventListener('resize', setTop);
  nav.hidden = false;

  function show(room, {scroll = true, sound = false} = {}) {
    if (!names.includes(room)) room = names[0];
    const changed = room !== current;
    current = room;
    panels.forEach(p => {
      const on = p.dataset.room === room;
      p.hidden = !on;
      if (on && changed) { p.classList.remove('room-enter'); void p.offsetWidth; p.classList.add('room-enter'); }
    });
    tabs.forEach((t, i) => {
      const on = t.dataset.room === room;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on) nav.style.setProperty('--at', i);
    });
    if (room === 'live') document.querySelector('#live-dot')?.setAttribute('hidden', '');
    try { localStorage.setItem(KEY, room); } catch { /* private mode */ }
    if (sound && changed) window.Feel?.cue('flick');
    // If the reader has scrolled into the content, bring the new room's top into view.
    if (scroll && changed) {
      const main = document.querySelector('#main');
      const offset = (header?.offsetHeight || 0) + (matchMedia('(min-width:701px)').matches ? nav.offsetHeight : 0) + 8;
      const top = main.getBoundingClientRect().top + scrollY - offset;
      if (scrollY > top) scrollTo({top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    }
  }

  // Jump to any #anchor, switching rooms first so the target is visible.
  function goTo(id, {smooth = true} = {}) {
    const target = id && document.getElementById(id);
    const room = target?.closest('[data-room]')?.dataset.room;
    if (!room) return false;
    show(room, {scroll: false});
    if (target.tagName === 'DETAILS') target.open = true;
    window.ScratchFolds?.reveal(target); // sections start closed (extras.js)
    requestAnimationFrame(() => target.scrollIntoView({behavior: smooth ? 'smooth' : 'auto', block: 'start'}));
    return true;
  }

  nav.addEventListener('click', e => {
    const tab = e.target.closest('.room-tab');
    if (tab) show(tab.dataset.room); // feel.js plays the flick for taps
  });
  nav.addEventListener('keydown', e => {
    const i = names.indexOf(current), step = {ArrowRight: 1, ArrowLeft: -1, Home: -i, End: names.length - 1 - i}[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const next = names[(i + step + names.length) % names.length];
    show(next, {sound: true});
    nav.querySelector(`[data-room="${next}"]`).focus();
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute('href').length < 2) return;
    if (goTo(a.getAttribute('href').slice(1))) { e.preventDefault(); history.replaceState(null, '', a.getAttribute('href')); }
  });
  addEventListener('hashchange', () => goTo(location.hash.slice(1)));

  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* ignore */ }
  show(saved || names[0], {scroll: false});
  if (location.hash.length > 1) setTimeout(() => goTo(location.hash.slice(1), {smooth: false}), 0);
  window.ScratchRooms = {show, goTo};
})();
