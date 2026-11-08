(() => {
  const layer = document.querySelector('#money-rain');
  const toggle = document.querySelector('#motion-toggle');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = preference.matches;
  try { paused = preference.matches || localStorage.getItem('scratch-motion-paused') === 'true'; } catch {}
  const kinds = ['coin','note','bag','ticket'];
  const glyphs = {coin:'$', note:'$', bag:'💰', ticket:'★'};
  for (let i = 0; i < 24; i++) {
    const item = document.createElement('span');
    const kind = kinds[i % kinds.length];
    item.className = 'falling-money ' + kind;
    item.textContent = glyphs[kind];
    item.style.setProperty('--left', ((i * 41.7) % 100) + '%');
    item.style.setProperty('--duration', (17 + (i % 7) * 2) + 's');
    item.style.setProperty('--delay', (-i * 3.7) + 's');
    item.style.setProperty('--drift', ((i % 2 ? 1 : -1) * (30 + i * 3)) + 'px');
    layer.append(item);
  }
  function render() {
    document.body.classList.toggle('money-paused', paused || document.hidden || preference.matches);
    toggle.textContent = paused || preference.matches ? 'Money animation off' : 'Pause money animation';
    toggle.setAttribute('aria-pressed', String(paused || preference.matches));
    toggle.disabled = preference.matches;
  }
  toggle.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem('scratch-motion-paused', String(paused)); } catch {}
    render();
  });
  preference.addEventListener('change', render);
  document.addEventListener('visibilitychange', render);
  document.querySelectorAll('.explore-nav a,.primer-card').forEach(link => {
    link.addEventListener('click', () => {
      const target = document.querySelector(link.getAttribute('href'));
      if (target?.tagName === 'DETAILS') target.open = true;
    });
  });
  render();
})();
