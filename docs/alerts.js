/* Alerts that arrive with the app closed: the words in them, and the box where someone turns them on or off.
   The sender in alerts/ uses the same words. Used by index.html, ny/ and vt/.
   API and KEY stay empty until the sender is set up (alerts/README.md). While they are empty nothing shows on the
   live site; a preview shows the box, says it can't send yet, and can put one example on the device. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ScratchAlerts = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const API = '', KEY = '';
  const OPENS = 10, CLOSES = 18;   // state time: nothing goes out before 10 AM or after 6 PM
  const STATES = {
    wa: {name: 'Washington', zone: 'America/Los_Angeles', clock: 'Pacific'},
    sc: {name: 'South Carolina', zone: 'America/New_York', clock: 'Eastern'},
    nm: {name: 'New Mexico', zone: 'America/Denver', clock: 'Mountain'},
    nc: {name: 'North Carolina', zone: 'America/New_York', clock: 'Eastern', numbersOnly: true},   // numbers and prices only, ever
    ny: {name: 'New York', zone: 'America/New_York', clock: 'Eastern'},
    vt: {name: 'Vermont', zone: 'America/New_York', clock: 'Eastern'}};

  // ---------- the words ----------
  const label = (g, s) => `#${g.id}${s.numbersOnly ? (g.cost > 0 ? ` ($${g.cost})` : '') : g.name ? ` ${g.name}` : ''}`;
  const some = (list, s, most) => list.slice(0, most).map(g => label(g, s)).join(', ') + (list.length > most ? ` and ${list.length - most} more` : '');
  /** One alert for everything that changed: what ran out of top prizes, then what's new. Null when nothing did. */
  function message(code, {gone = [], fresh = []}) {
    const s = STATES[code], n = gone.length + fresh.length;
    if (!s || !n) return null;
    const lines = [];
    if (gone.length) lines.push(`Top prizes gone: ${some(gone, s, 3)}.`);
    if (fresh.length) lines.push(`New: ${some(fresh, s, gone.length ? 2 : 3)}.`);
    return {state: code, title: `${s.name} scratch games: ${n} change${n === 1 ? '' : 's'}`, body: lines.join('\n')};
  }

  // ---------- the box ----------
  const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const kept = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const preview = host => /(^|\.)[a-z0-9-]+\.scratchtastic\.pages\.dev$/.test(host) || host === 'localhost';

  /** row: where the button goes. ST: this page's state. opts let a test stand in for the sender. */
  function mount(box, {ST, api = API, key = KEY}) {
    const s = STATES[ST.code], row = box.querySelector('.keep-row'), demo = !api || !key;
    if (!s || !row || (demo && !preview(location.hostname))) return;
    const SAVED = 'scratch-alerts-state', root = ST.page ? '../' : './';
    const read = () => { try { return localStorage.getItem(SAVED); } catch { return null; } };
    const save = v => { try { v ? localStorage.setItem(SAVED, v) : localStorage.removeItem(SAVED); } catch { /* private mode */ } };
    const button = document.createElement('button'), panel = document.createElement('div');
    Object.assign(button, {type: 'button', className: 'keep-alerts', textContent: 'Get alerts'});
    button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', 'alerts-panel');
    Object.assign(panel, {id: 'alerts-panel', className: 'alerts-panel', hidden: true});
    row.append(button); box.append(panel);

    const worker = async () => { await navigator.serviceWorker.register(root + 'sw.js', {updateViaCache: 'none'}); return navigator.serviceWorker.ready; };
    const current = async () => { const r = await navigator.serviceWorker.getRegistration(root); return r ? r.pushManager?.getSubscription() ?? null : null; };
    const call = async (method, body) => {
      const r = await fetch(api + '/device', {method, headers: {'content-type': 'application/json'}, body: JSON.stringify(body)});
      if (!r.ok) throw new Error('alerts ' + r.status);
    };
    const able = () => 'serviceWorker' in navigator && 'Notification' in window && (demo || 'PushManager' in window);
    const about = `At most one alert a day, between 10 AM and 6 PM ${s.clock} time, when a ${s.name} game is new or its last top prize is claimed.`;
    const keeps = 'We keep only this device\'s alert address and the state you picked. Turning alerts off deletes both.';

    async function draw(note) {
      let on = null;
      if (!demo && able()) { try { on = await current() ? read() : null; } catch { on = null; } }
      const actions = [], lines = [];
      if (!able() && iphone() && !kept()) lines.push('On iPhone, alerts only work from your Home Screen. Tap <b>Add to Home Screen</b> here first, open Scratchtastic from the new icon, then tap <b>Get alerts</b>.');
      else if (!able()) lines.push('This browser can\'t get alerts. Try Chrome on Android or a computer, or add Scratchtastic to your iPhone\'s Home Screen.');
      else if (Notification.permission === 'denied') lines.push('Alerts are blocked for this site. You can allow them in your browser\'s or phone\'s notification settings.');
      else if (demo) { lines.push(about, 'This is a preview, so real alerts aren\'t switched on yet.'); actions.push(['example', 'Show me an example']); }
      else if (on) {
        const other = STATES[on] && on !== ST.code;
        lines.push(`<b>Alerts are on for ${STATES[on]?.name || s.name}.</b>${other ? ' A device gets one state\'s alerts at a time.' : ''}`, keeps);
        if (other) actions.push(['on', `Switch to ${s.name}`]);
        actions.push(['off', 'Turn alerts off']);
      } else { lines.push(about, keeps); actions.push(['on', `Turn on ${s.name} alerts`]); }
      panel.innerHTML = lines.map(l => `<p>${l}</p>`).join('') + (actions.length ? `<div class="keep-row">${actions.map(([a, t]) => `<button type="button" data-alerts="${a}">${t}</button>`).join('')}</div>` : '') + '<p class="keep-say" role="status"></p>';
      if (note) panel.querySelector('.keep-say').textContent = note;
    }
    // Permission is asked here and nowhere else: only after a tap on a button that says what it does.
    const allowed = async () => await Notification.requestPermission() === 'granted';
    const no = 'Nothing was turned on. Your browser didn\'t allow alerts.';

    const act = {
      async on() {
        if (!await allowed()) return no;
        const r = await worker(), had = await r.pushManager.getSubscription();
        const sub = had || await r.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: bytes(key)});
        try { await call('POST', {subscription: sub.toJSON(), state: ST.code}); }
        catch (e) { if (!had) await sub.unsubscribe().catch(() => {}); throw e; }
        save(ST.code);
        return '';
      },
      async off() {
        const sub = await current();
        if (sub) {
          // Ask the store to forget the device first. If that fails, the address still dies here, and the store
          // drops it the next time it tries it.
          const gone = await call('DELETE', {endpoint: sub.endpoint}).then(() => true, () => false);
          await sub.unsubscribe(); save(null);
          if (!gone) return 'Alerts are off. We couldn\'t reach our list just now, so this device comes off it at the next alert.';
        }
        save(null);
        return 'Alerts are off, and this device was removed.';
      },
      async example() {
        if (!await allowed()) return no;
        const r = await worker(), games = (await (await fetch(root + ST.data)).json()).games;
        const m = message(ST.code, {gone: games.filter(g => g.top_rem === 0).slice(0, 2), fresh: games.filter(g => g.is_new).slice(0, 1)}) || message(ST.code, {fresh: games.slice(0, 1)});
        await r.showNotification('Example: ' + m.title, {body: m.body, icon: root + 'icons/icon-192.png', tag: 'changes-example', data: {state: ST.code}});
        return 'Sent an example to this device.';
      }};
    button.addEventListener('click', async () => {
      const open = panel.hidden;
      if (open) await draw();
      panel.hidden = !open; button.setAttribute('aria-expanded', String(open));
    });
    panel.addEventListener('click', async e => {
      const b = e.target.closest('[data-alerts]'); if (!b || b.disabled) return;
      b.disabled = true;
      let note;
      try { note = await act[b.dataset.alerts](); } catch { note = 'That didn\'t work just now. Nothing was changed. Please try again.'; }
      await draw(note);
    });
    // Browsers replace a device's address now and then: send the new one so alerts keep coming.
    if (!demo && read() && able() && Notification.permission === 'granted') current().then(sub => sub && call('POST', {subscription: sub.toJSON(), state: read()})).catch(() => {});
  }
  return {STATES, OPENS, CLOSES, message, mount, preview};
});
