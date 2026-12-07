/**
 * Scratchtastic usage counts.
 *
 * Sends anonymous events to the collector: page views, taps, which room and
 * game people open, scroll depth, and active seconds on the page. A random
 * browser id in localStorage separates returning visitors from new ones; a
 * session id in sessionStorage separates tabs. No cookies, no names, no
 * accounts, and no IP addresses are stored.
 *
 * Opt out: visit with ?notrack=1, or run localStorage.setItem('st-off','1').
 */
(() => {
  'use strict';
  const ENDPOINT = 'https://scratchtastic-analytics.hermanharp.workers.dev/collect';
  // Same batched events also feed the all-sites hub, so its card is not blank.
  const HUB = 'https://site-hub.hermanharp.workers.dev/collect';
  const HUB_SITE = 'scratchtastic-live';
  const FLUSH_MS = 5000, MAX_QUEUE = 12;
  const MILESTONES = [25, 50, 75, 100];

  let queue = [], timer = null, active = 0, started = false;
  let sid = '', vid = '', sent = new Set(), maxDepth = 0;

  function optOut() {
    try {
      if (/[?&]notrack=1\b/.test(location.search)) localStorage.setItem('st-off', '1');
      if (localStorage.getItem('st-off') === '1') return true;
    } catch { /* private mode */ }
    const dnt = navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack;
    return dnt === '1' || dnt === 'yes' || navigator.globalPrivacyControl === true;
  }

  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12))
    .replace(/[^A-Za-z0-9_-]/g, '');

  function ids() {
    try {
      let s = sessionStorage.getItem('st_sid');
      if (!s || !/^[A-Za-z0-9_-]{8,64}$/.test(s)) { s = newId(); sessionStorage.setItem('st_sid', s); }
      let v = localStorage.getItem('st_vid');
      if (!v || !/^[A-Za-z0-9_-]{8,64}$/.test(v)) { v = newId(); localStorage.setItem('st_vid', v); }
      return [s, v];
    } catch {
      return [newId(), ''];
    }
  }

  const path = () => location.pathname.replace(/\/{2,}/g, '/');

  // Which state's numbers are on screen: state.js marks <html data-state>, and
  // New York has its own page at /ny/ that sets SCRATCH_FORCE.
  function stateCode() {
    const html = document.documentElement.dataset.state;
    if (html) return String(html).slice(0, 4);
    if (/\/ny\/?$/.test(location.pathname)) return 'ny';
    const q = new URLSearchParams(location.search).get('state');
    return (q || 'wa').toLowerCase().slice(0, 4);
  }

  function currentRoom() {
    const tab = document.querySelector('.room-tab[aria-selected="true"]');
    if (tab) return (tab.dataset.room || '').slice(0, 12);
    const panel = document.querySelector('main [data-room]:not([hidden])');
    return panel ? (panel.dataset.room || '').slice(0, 12) : '';
  }

  function push(event) {
    queue.push({ ts: Date.now(), p: path(), st: stateCode(), ...event });
    if (queue.length >= MAX_QUEUE) flush();
    else schedule();
  }

  function schedule() {
    if (timer) return;
    timer = setTimeout(() => { timer = null; flush(); }, FLUSH_MS);
  }

  function flush(beacon) {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!queue.length) return;
    const events = queue.splice(0, 40);
    const body = JSON.stringify({ sid, vid, v: 2, events });
    try {
      fetch(HUB, {
        method: 'POST', mode: 'cors', keepalive: true, cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ site: HUB_SITE, sid, vid, events })
      }).catch(() => { /* hub offline: never break the page */ });
      if (beacon && navigator.sendBeacon &&
          navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain;charset=UTF-8' }))) return;
      fetch(ENDPOINT, {
        method: 'POST', mode: 'cors', keepalive: true, cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body
      }).catch(() => { /* offline: drop */ });
    } catch { /* never break the page */ }
  }

  function label(el) {
    const card = el.closest('[data-id]');
    const cardName = card && card.querySelector('b');
    const raw = el.dataset.track || el.getAttribute('aria-label') || el.getAttribute('title') ||
      (el.tagName === 'INPUT' ? el.getAttribute('placeholder') : '') ||
      (cardName ? cardName.textContent : '') ||
      (el.tagName === 'IMG' ? el.getAttribute('alt') : '') ||
      el.textContent || el.id || '';
    return String(raw).replace(/\s+/g, ' ').trim().slice(0, 60);
  }

  function clickEvent(e) {
    const el = e.target && e.target.closest
      ? e.target.closest('a,button,summary,[role="button"],input[type="submit"],label.tab,[data-track]') : null;
    if (!el) return;
    const tag = el.tagName.toLowerCase();
    const href = el.tagName === 'A' && el.getAttribute('href') ? el.getAttribute('href') : '';
    const gameEl = el.closest('[data-id]');
    const game = gameEl && /^[0-9]{2,6}$/.test(gameEl.dataset.id || '') ? gameEl.dataset.id : '';
    const roomTab = el.closest('.room-tab');
    const room = roomTab ? roomTab.dataset.room : currentRoom();
    const external = /^https?:/i.test(href) && !href.startsWith(location.origin) ? 1 : 0;
    if (roomTab) push({ k: 'room', room: (roomTab.dataset.room || '').slice(0, 12) });
    push({ k: 'click', g: tag, t: label(el), h: href, room, game, x: external });
  }

  function view() {
    const now = new Date();
    push({
      k: 'view', r: document.referrer || '',
      m: {
        vw: window.innerWidth, vh: window.innerHeight, lang: navigator.language || '',
        title: String(document.title || '').slice(0, 100),
        lh: now.getHours(), lw: now.getDay(),
        standalone: window.matchMedia && window.matchMedia('(display-mode: standalone)').matches ? 1 : 0
      }
    });
  }

  function onScroll() {
    const doc = document.documentElement;
    const span = Math.max(1, doc.scrollHeight - window.innerHeight);
    const depth = Math.min(100, Math.round((window.scrollY / span) * 100));
    if (depth <= maxDepth) return;
    maxDepth = depth;
    for (const m of MILESTONES) {
      if (depth >= m && !sent.has(m)) { sent.add(m); push({ k: 'scroll', v: m }); }
    }
  }

  function start() {
    if (started) return;
    started = true;
    [sid, vid] = ids();
    view();
    document.addEventListener('click', clickEvent, true);
    let raf = 0;
    addEventListener('scroll', () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; onScroll(); });
    }, { passive: true });
    setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      active += 5;
      if (active % 15 === 0) push({ k: 'hb', v: active });
    }, 5000);
    setInterval(() => { if (document.visibilityState === 'visible') flush(); }, FLUSH_MS * 3);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { push({ k: 'end', v: active }); flush(true); }
    });
    window.addEventListener('pagehide', () => { push({ k: 'end', v: active }); flush(true); });
  }

  if (optOut()) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
