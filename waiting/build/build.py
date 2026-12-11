# Builds the private preview: live docs/ + waiting states. Nothing here touches the live site.
#   python3 -I build.py <repo docs dir> <state data dir> <out dir>
import json, os, re, shutil, sys
DOCS, DATA, OUT = sys.argv[1:4]
HERE = os.path.dirname(os.path.abspath(__file__))
S = json.load(open(os.path.join(HERE, 'states.json')))
if os.path.exists(OUT): shutil.rmtree(OUT)
shutil.copytree(DOCS, OUT, ignore=shutil.ignore_patterns('games', 'sitemap.xml', '_headers', 'history.json', 'hotspots_history.json'))

# 1. extra states, loaded before state.js
extra = {}
for code, s in S.items():
    e = {'code': code, 'abbr': code.upper(), 'name': s['name'], 'zone': s.get('zone', 'America/New_York'), 'tz': s.get('tz', 'ET'), 'waiting': True}
    if 'shell' in s:
        e.update(shell=s['shell'], data=None, robot=None, help=['1-800-426-2537', 'National Problem Gambling Helpline', 'https://www.ncpgambling.org/help-treatment/'], credit='Not affiliated with any state lottery. No data is shown until the state agrees.', refs='')
    else:
        e.update(data=f"data/{code}.json", robot=f"data/robot-{code}.json", sourceLine=s['src'], snapshot=f"{s['src']} snapshot",
                 evidence=f"Reported on {s['name']}'s public lottery pages", counts=s['counts'], help=s['help'],
                 credit='Not affiliated with any state lottery. ' + s['credit'], refs=s['counts'])
    extra[code] = e
open(f'{OUT}/states-waiting.js', 'w').write('/* Waiting states: each goes live only after its lottery gives written permission. */\nwindow.SCRATCH_EXTRA_STATES = ' + json.dumps(extra, indent=1) + ';\n')

st = open(f'{OUT}/state.js').read()
st = st.replace("  const BASE = window.SCRATCH_BASE || '';", "  Object.assign(STATES, window.SCRATCH_EXTRA_STATES || {});\n  const BASE = window.SCRATCH_BASE || '';", 1)
open(f'{OUT}/state.js', 'w').write(st)

# 2. app.js: shell states load no data; states without dated pages get no report link
app = open(f'{OUT}/app.js').read()
app = app.replace("async function load(quiet = false) {\n", "async function load(quiet = false) {\n  if (ST.shell) return; // waiting state with no data yet: waiting.js shows the panel\n", 1)
app = app.replace(' · <a href="${ST.games}${g.id}/">Dated report ↗</a>', '${ST.games ? ` · <a href="${ST.games}${g.id}/">Dated report ↗</a>` : \'\'}', 1)
app = app.replace('<p><a href="${ST.games}${encodeURIComponent(g.id)}/">Read this game\'s dated, shareable prize report ↗</a></p>', '${ST.games ? `<p><a href="${ST.games}${encodeURIComponent(g.id)}/">Read this game\'s dated, shareable prize report ↗</a></p>` : \'\'}', 1)
assert app.count('ST.shell') == 1 and app.count('ST.games ?') == 2, 'app.js patch did not apply'
app = app.replace("if ('serviceWorker' in navigator && location.protocol !== 'file:') {", "if (false && 'serviceWorker' in navigator) { // preview: no service worker", 1)
open(f'{OUT}/app.js', 'w').write(app)

# 3. waiting.js: preview ribbon, waiting panel, hide parts a state doesn't have
open(f'{OUT}/waiting.js', 'w').write(r'''/* Waiting-state touches: runs after app.js. */
(function () {
  const ST = window.ScratchState.current; if (!ST.waiting) return;
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.textContent = h; return e; };
  const hero = document.querySelector('.state-bar');
  const rib = el('p', 'wait-ribbon', ST.shell ? `${ST.name} · waiting on permission` : `${ST.name} · private preview, waiting on permission`);
  hero && hero.after(rib);
  if (!ST.hot) document.getElementById('hotspots')?.setAttribute('hidden', '');
  if (!ST.games) document.querySelectorAll('[data-st="games"]').forEach(a => a.setAttribute('hidden', ''));
  if (ST.shell) {
    document.documentElement.dataset.shell = '1';
    const card = el('section', 'card wait-card');
    card.append(el('p', 'eyebrow', 'COMING SOON'), el('h2', '', `${ST.name} is on its way`),
      el('p', '', `We asked the ${ST.name} lottery for written permission to show its scratch ticket numbers. This tab switches on the day they say yes.`),
      el('p', 'muted small', ST.shell));
    (document.querySelector('main') || document.body).prepend(card);
    const t = document.getElementById('source-line'); if (t) t.textContent = 'Waiting on permission';
  }
  const on = document.querySelector('.state-tab[aria-current="true"]'); on && on.scrollIntoView({block: 'nearest', inline: 'center'});
})();
''')

# 4. index.html: all tabs, extra scripts
idx = open(f'{OUT}/index.html').read()
tabs = re.search(r'(<nav class="state-bar"[^>]*>)(.*?)(<span class="state-glider")', idx, re.S)
names = {'wa': 'Washington', 'sc': 'South Carolina', 'nm': 'New Mexico', 'ny': 'New York', **{k: v['name'] for k, v in S.items()}}
btn = lambda c: f'\n    <button type="button" class="state-tab{" is-waiting" if c in S else ""}" data-state-pick="{c}"><b>{c.upper()}</b><span>{names[c]}</span></button>'
idx = idx[:tabs.start(2)] + ''.join(btn(c) for c in names) + '\n    ' + idx[tabs.end(2):]
idx = idx.replace('<script src="state.js"></script>', '<script src="states-waiting.js"></script>\n<script src="state.js"></script>', 1)
idx = idx.replace('<script src="rooms.js"></script>', '<script src="rooms.js"></script>\n<script src="waiting.js"></script>', 1)
idx = idx.replace('<meta name="robots" content="index,follow">', '')
idx = idx.replace('<head>', '<head>\n  <meta name="robots" content="noindex,nofollow">', 1)
idx = re.sub(r'(<title>.*?</title>)', r'\1\n  <meta name="claude:search" content="A private preview of a scratch ticket odds app with one tab per US state. Pick a state to see its games ranked by modeled value, prize odds and prizes left, each state in its own colours. Some tabs are placeholders that say the state is coming soon.">', idx, count=1)
assert 'states-waiting.js' in idx and 'waiting.js"' in idx
open(f'{OUT}/index.html', 'w').write(idx)

# 4b. New York's own page gets the same tab row
ny = open(f'{OUT}/ny/index.html').read()
t2 = re.search(r'(<nav class="state-bar"[^>]*>)(.*?)(<span class="state-glider")', ny, re.S)
ny = ny[:t2.start(2)] + ''.join(btn(c) for c in names) + '\n    ' + ny[t2.end(2):]
ny = ny.replace('<script src="../state.js"></script>', '<script src="../states-waiting.js"></script>\n  <script src="../state.js"></script>', 1)
assert 'states-waiting.js' in ny
open(f'{OUT}/ny/index.html', 'w').write(ny)

# 5. CSS: scrolling tab row + one mood per waiting state
css = ['''
/* ---------- More states: the tab row scrolls; waiting tabs carry a small dot ---------- */
.state-bar { --tabw:104px; display:grid; grid-template-columns:none; grid-auto-flow:column; grid-auto-columns:var(--tabw); max-width:min(100%,980px); overflow-x:auto; scrollbar-width:none; scroll-snap-type:x proximity; border-radius:30px; }
.state-bar::-webkit-scrollbar { display:none; }
.state-tab { scroll-snap-align:center; }
.state-glider { width:var(--tabw); transform:translateX(calc(var(--at) * var(--tabw))); }
.state-tab.is-waiting b::after { content:""; display:inline-block; width:6px; height:6px; margin-left:4px; border-radius:50%; background:#f2c14e; vertical-align:super; box-shadow:0 0 6px #f2c14e; }
.wait-ribbon { margin:-14px auto 18px; max-width:max-content; padding:5px 14px; border:1px solid #e6c87966; border-radius:999px; background:#0008; color:var(--st-accent,#f4d68a); font:700 .78rem/1.2 system-ui,sans-serif; letter-spacing:.04em; }
.wait-card { text-align:center; padding:34px 22px; border-color:var(--st-accent); box-shadow:0 0 40px color-mix(in srgb,var(--st-accent) 22%,transparent); }
.wait-card h2 { font-family:Cinzel,Georgia,serif; color:var(--st-accent); }
html[data-shell] [data-room]:not(.wait-card), html[data-shell] .rooms, html[data-shell] .status { display:none !important; }
@media (max-width:600px) { .state-bar { --tabw:88px; } }
''']
for c, s in S.items():
    a, bg, card, glow, icon = s['accent'], s['bg'], s['card'], s['glow'], s['icon']
    css.append(f'''
/* ---------- {s['name']}: {s['mood']} ---------- */
html[data-state="{c}"] {{ --bg:{bg}; --card:{card}; --line:color-mix(in srgb,{a} 22%,{card}); --chip:color-mix(in srgb,{card} 85%,{a}); --st-accent:{a};
  --st-bar:linear-gradient(135deg,color-mix(in srgb,{card} 80%,{glow})f2,{bg}f2); --st-ticket:linear-gradient(150deg,color-mix(in srgb,{glow} 70%,{card}),{bg}); }}
html[data-state="{c}"] body {{ background:radial-gradient(ellipse at 12% 0%,color-mix(in srgb,{glow} 45%,transparent),transparent 45%),radial-gradient(ellipse at 88% 20%,color-mix(in srgb,{a} 18%,transparent),transparent 45%),{bg}; }}
html[data-state="{c}"] .top {{ background:color-mix(in srgb,{bg} 92%,transparent); }}
html[data-state="{c}"] .hero-eyebrow {{ color:{a}; }}
html[data-state="{c}"] .explore-nav a {{ background:{card}; border-color:color-mix(in srgb,{a} 25%,transparent); }}
html[data-state="{c}"] .explore-nav .nav-primary {{ background:linear-gradient(120deg,#f8df9b,#d7ad55); border-color:#f5dfab; }}
html[data-state="{c}"] .status {{ background:linear-gradient(110deg,color-mix(in srgb,{glow} 40%,{card}),{bg}); border-color:color-mix(in srgb,{a} 30%,transparent); }}
html[data-state="{c}"] .status::before {{ content:"{icon}"; color:{a}; }}
html[data-state="{c}"] .card {{ background:linear-gradient(135deg,color-mix(in srgb,{card} 96%,transparent),color-mix(in srgb,{bg} 96%,transparent)); }}
html[data-state="{c}"] .pick-card {{ background:radial-gradient(ellipse at 90% 0%,color-mix(in srgb,{glow} 25%,transparent),transparent 65%),{card}; }}
html[data-state="{c}"] .money, html[data-state="{c}"] .pick .thumb {{ background:{bg}; }}
html[data-state="{c}"] .rooms {{ background:var(--st-bar); }}
html[data-state="{c}"] .gallery-picture, html[data-state="{c}"] .deal-more {{ background-color:{bg}; }}
html[data-state="{c}"] .gallery-ticket {{ background:var(--st-ticket); border-color:color-mix(in srgb,{a} 40%,transparent); }}
html[data-state="{c}"] .ring-fg {{ stroke:{a}; }}
html[data-state="{c}"] :focus-visible {{ outline-color:{a}; }}
''')
open(f'{OUT}/state.css', 'a').write(''.join(css))

# 6. data
for c, s in S.items():
    if 'shell' in s: continue
    shutil.copy(os.path.join(DATA, f"{s['file']}.json"), f'{OUT}/data/{c}.json')
    snap = json.load(open(f'{OUT}/data/{c}.json'))
    json.dump({'at': snap['generated_at'].replace('+00:00', 'Z'), 'ok': True}, open(f'{OUT}/data/robot-{c}.json', 'w'))
print('built', OUT, len(S), 'waiting states')
