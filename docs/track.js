/**
 * Scratchtastic usage counts.
 *
 * Sends anonymous events to the collector: page views, taps/clicks, and
 * active seconds on the page. A random session id lives in sessionStorage
 * for the tab's lifetime — no cookies, no names, no accounts, no IP stored.
 * Location (country/city) is filled in by Cloudflare at the edge.
 *
 * Opt out: visit with ?notrack=1, or run localStorage.setItem('st-off','1').
 */
(() => {
  'use strict';
  const ENDPOINT = 'https://scratchtastic-analytics.hermanharp.workers.dev/collect';
  const FLUSH_MS = 5000, HEARTBEAT_MS = 15000, MAX_QUEUE = 12;

  let queue = [], timer = null, hbTimer = null, active = 0, started = false;
  let sid = '';

  function off() {
    try {
      if (/[?&]notrack=1\b/.test(location.search)) localStorage.setItem('st-off', '1');
      if (localStorage.getItem('st-off') === '1') return true;
    } catch { /* private mode */ }
    const dnt = navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack;
    return dnt === '1' || dnt === 'yes' || navigator.globalPrivacyControl === true;
  }

  function sessionId() {
    try {
      let v = sessionStorage.getItem('st_sid');
      if (!v || !/^[A-Za-z0-9_-]{8,64}$/.test(v)) {
        v = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12)).replace(/[^A-Za-z0-9_-]/g, '');
        sessionStorage.setItem('st_sid', v);
      }
      return v;
    } catch {
      return Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
    }
  }

  const path = () => location.pathname.replace(/\/{2,}/g, '/');

  function push(event) {
    queue.push({ ts: Date.now(), p: path(), ...event });
    if (queue.length >= MAX_QUEUE) flush();
    else schedule();
  }

  function schedule() {
    if (timer) return;
    timer = setTimeout(() => { timer = null; flush(); }, FLUSH_MS);
  }

  function payload(events) {
    return JSON.stringify({ sid, v: 1, events });
  }

  function flush(useBeacon) {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!queue.length && !useBeacon) return;
    const events = queue.splice(0, 40);
    if (!events.length) return;
    const body = payload(events);
    try {
      if (useBeacon && navigator.sendBeacon) {
        const blob = new Blob([body], { type: 'text/plain;charset=UTF-8' });
        if (navigator.sendBeacon(ENDPOINT, blob)) return;
      }
      fetch(ENDPOINT, {
        method: 'POST', mode: 'cors', keepalive: true, cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body
      }).catch(() => { /* offline: drop */ });
    } catch { /* never break the page */ }
  }

  function label(el) {
    const raw = el.dataset.track || el.getAttribute('aria-label') || el.getAttribute('title') ||
      (el.tagName === 'INPUT' ? el.getAttribute('placeholder') : '') || el.textContent || el.id || '';
    return String(raw).replace(/\s+/g, ' ').trim().slice(0, 80);
  }

  function describe(el) {
    const tag = el.tagName.toLowerCase();
    const href = el.tagName === 'A' && el.getAttribute('href') ? el.getAttribute('href') : '';
    const room = el.closest('[data-room]') ? el.closest('[data-room]').dataset.room : (document.body.dataset.room || '');
    const meta = { section: room };
    if (href) meta.href = href;
    return { g: tag, t: label(el), h: href, m: meta };
  }

  function onClick(e) {
    const el = e.target && e.target.closest ? e.target.closest('a,button,summary,[role="button"],input[type="submit"],label.tab,[data-track]') : null;
    if (!el) return;
    const d = describe(el);
    if (!d.t && !d.g) return;
    push({ k: 'click', ...d });
  }

  function view() {
    push({
      k: 'view', r: document.referrer || '',
      m: {
        vw: window.innerWidth, vh: window.innerHeight,
        lang: navigator.language || '', title: String(document.title || '').slice(0, 100),
        standalone: window.matchMedia && window.matchMedia('(display-mode: standalone)').matches ? 1 : 0
      }
    });
  }

  function heartbeat() {
    push({ k: 'hb', v: active });
  }

  function start() {
    if (started) return;
    started = true;
    sid = sessionId();
    view();
    document.addEventListener('click', onClick, true);
    setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      active += 5;
      if (active % 15 === 0) heartbeat();
    }, 5000);
    hbTimer = setInterval(() => { if (document.visibilityState === 'visible') flush(); }, FLUSH_MS * 3);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { push({ k: 'end', v: active }); flush(true); }
    });
    window.addEventListener('pagehide', () => { push({ k: 'end', v: active }); flush(true); });
  }

  if (off()) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
