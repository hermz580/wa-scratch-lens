/* Feel: tiny synthesized sounds and haptics for taps.
 * Coin clinks, banknote flicks, foil scratches and a register "ka-ching", made live
 * with Web Audio (no files to download). Haptics use navigator.vibrate where the
 * browser supports it (Android) and the iOS 18+ switch-control tap elsewhere.
 * Sounds respond to taps only. Nothing plays on its own, and nothing gets louder
 * or longer with money won, so the feedback never rewards spending.
 */
(() => {
  const KEY = 'scratch-sound';
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* private mode */ }
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, out = null, noiseBuf = null;

  function audio() {
    if (!AC || !on) return null;
    if (!ctx) {
      ctx = new AC();
      out = ctx.createGain(); out.gain.value = 0.32;
      const comp = ctx.createDynamicsCompressor();
      out.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // One decaying partial: the building block of metal and bell sounds.
  function tone(freq, t, dur, vol, type = 'sine', glide) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  // Filtered noise burst: paper, foil and drawer textures.
  function noise(t, dur, vol, type = 'bandpass', freq = 3000, q = 1) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  const SOUNDS = {
    // Two coins touching: bright inharmonic partials, a second softer clink.
    coin(t) {
      const lift = 1 + (Math.random() - 0.5) * 0.06;
      [[2637, .22, .26], [3951, .16, .13], [5588, .10, .07]].forEach(([f, d, v]) => tone(f * lift, t, d, v));
      [[2349, .2, .14], [3520, .14, .07]].forEach(([f, d, v]) => tone(f * lift, t + .075, d, v));
    },
    // A single chip set down on felt.
    chip(t) { tone(3136, t, .07, .16, 'triangle'); noise(t, .03, .08, 'highpass', 5000); },
    // Crisp banknote snap for switching rooms and opening drawers.
    flick(t) { noise(t, .07, .32, 'bandpass', 2400, .8); noise(t + .045, .05, .14, 'bandpass', 4200, 1.2); tone(520, t, .08, .05, 'triangle', 260); },
    // Soft, short tap for ordinary buttons.
    tick(t) { noise(t, .025, .1, 'highpass', 6500); },
    // A coin edge dragging across silver foil: rapid, uneven grains.
    scratch(t) {
      const n = 16 + Math.floor(Math.random() * 6);
      for (let k = 0; k < n; k++) noise(t + k * 0.017 + Math.random() * 0.006, 0.024, 0.08 + Math.random() * 0.2, 'bandpass', 3200 + Math.random() * 2800, 1.4);
    },
    // Cards dealt off a deck: quick paper riffles that climb in pitch.
    deal(t) { for (let k = 0; k < 6; k++) noise(t + k * 0.045, 0.04, 0.22, 'bandpass', 1800 + k * 350, 1); },
    // Register drawer: a low thunk, then a little bell.
    register(t) {
      noise(t, .09, .35, 'lowpass', 420, .7); tone(140, t, .1, .2, 'sine', 70);
      [[1319, .5, .16], [1976, .42, .1], [2637, .3, .05]].forEach(([f, d, v]) => tone(f, t + .07, d, v));
    },
  };
  const HAPTIC = {deal: [5, 35, 5, 35, 5], coin: 12, chip: 6, flick: 9, tick: 4, scratch: [6, 30, 6, 30, 6], register: [14, 40, 22]};

  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let iosSwitch = null;
  if (!('vibrate' in navigator) && isIOS) {
    // Safari has no vibrate(). Toggling a native switch inside a tap gives one system haptic.
    iosSwitch = document.createElement('label');
    iosSwitch.setAttribute('aria-hidden', 'true');
    iosSwitch.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;left:-9px;top:0';
    iosSwitch.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    document.body.append(iosSwitch);
  }
  function buzz(pattern) {
    if (!on) return;
    if ('vibrate' in navigator) { try { navigator.vibrate(pattern); } catch { /* not allowed */ } }
    else if (iosSwitch) iosSwitch.click();
  }
  function play(name, delay = 0) {
    const c = audio();
    if (!c || !SOUNDS[name]) return;
    SOUNDS[name](c.currentTime + delay);
  }
  function cue(name, delay = 0) { play(name, delay); if (!delay) buzz(HAPTIC[name] ?? 5); }
  // Foil wipes on the four answer cards: one scratch per card, in step with the CSS.
  function reveal(cards = 4) {
    if (!on || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < cards; i++) {
      play('scratch', 0.22 + i * 0.14);
      setTimeout(() => buzz(5), 220 + i * 140);
    }
  }

  // ---- what each tap sounds like ----
  const RULES = [
    ['#sound-toggle, #deal-more, #slots, #slots *', null],
    ['.room-tab', 'flick'],
    ['.row, .gallery-ticket, .pick, .alt, .new-card, .top-game, .event', 'coin'],
    ['#price-chips button, #budget-chips button, [data-b], .lab-mode-button, .chips button', 'chip'],
    ['summary, .primer-card, .explore-nav a', 'flick'],
    ['button, a, input[type=checkbox], label.check', 'tick'],
  ];
  document.addEventListener('click', e => {
    if (!on) return;
    for (const [sel, name] of RULES) {
      if (e.target.closest(sel)) { if (name) cue(name); return; }
    }
  });
  document.addEventListener('change', e => {
    if (on && e.target.matches('select')) cue('chip');
  });
  document.addEventListener('submit', e => {
    if (on && e.target.matches('#log-form, #budget-form, #win-form')) cue('register');
  });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (on) ctx.resume();
  });

  // ---- the header toggle ----
  const toggle = document.querySelector('#sound-toggle');
  function render() {
    if (!toggle) return;
    toggle.textContent = on ? '🔊' : '🔇';
    toggle.setAttribute('aria-pressed', String(on));
    toggle.setAttribute('aria-label', on ? 'Sound and haptics on' : 'Sound and haptics off');
  }
  toggle?.addEventListener('click', () => {
    on = !on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* ignore */ }
    if (on) cue('coin'); else ctx?.suspend();
    render();
  });
  render();

  window.Feel = {play, buzz, cue, reveal, get enabled() { return on; }};
})();
