/* Self-contained dashboard served by the collector worker. */
export const DASHBOARD_HTML = String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Scratchtastic — visitor log</title>
<style>
  :root{
    --bg:#0a0806; --card:#14100c; --line:#2a2118; --ink:#f6f0e3; --muted:#a3978a;
    --gold:#f6d27a; --gold-dim:#c9a24f; --good:#9fdc8a;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  header{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:18px 22px;border-bottom:1px solid var(--line);position:sticky;top:0;background:rgba(10,8,6,.94);backdrop-filter:blur(8px);z-index:5}
  h1{font:700 20px/1.1 "Cinzel",Georgia,serif;letter-spacing:.06em;margin:0;color:var(--gold)}
  h1 small{display:block;font:400 11px/1.4 ui-sans-serif;letter-spacing:.16em;color:var(--muted);text-transform:uppercase;margin-top:4px}
  main{padding:20px 22px 60px;max-width:1180px;margin:0 auto}
  .controls{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  button,.btn{background:#1b1510;color:var(--ink);border:1px solid var(--line);border-radius:999px;padding:7px 14px;font:inherit;font-size:13px;cursor:pointer;text-decoration:none}
  button:hover,.btn:hover{border-color:var(--gold-dim);color:var(--gold)}
  button.on{background:var(--gold);color:#1a1206;border-color:var(--gold);font-weight:600}
  .muted{color:var(--muted)}
  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:0 0 20px}
  .kpi{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px}
  .kpi b{display:block;font-size:26px;line-height:1.15;color:var(--gold);font-weight:700;font-variant-numeric:tabular-nums}
  .kpi span{display:block;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-top:6px}
  .kpi small{display:block;font-size:12px;color:var(--muted);margin-top:4px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:16px}
  section.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 18px}
  section.card h2{font:600 12px/1.2 ui-sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--gold-dim);margin:0 0 12px}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th{text-align:left;font-weight:500;color:var(--muted);font-size:11px;letter-spacing:.08em;text-transform:uppercase;padding:0 0 8px;border-bottom:1px solid var(--line)}
  td{padding:7px 0;border-bottom:1px solid #1d1710;vertical-align:top}
  td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;padding-left:10px}
  tr:last-child td{border-bottom:0}
  .bars{display:flex;align-items:flex-end;gap:3px;height:130px;margin:4px 0 8px}
  .bars div{flex:1;min-width:2px;max-width:54px;background:linear-gradient(180deg,var(--gold),#7a5c22);border-radius:3px 3px 0 0;position:relative}
  .axis{display:flex;justify-content:space-between;font-size:11px;color:var(--muted)}
  .pill{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:1px 8px;font-size:11px;color:var(--muted);margin-left:6px}
  .sess{border-left:2px solid var(--gold-dim);padding:0 0 12px 12px;margin-left:4px;font-size:13px}
  .sess time{color:var(--muted);font-size:11px;letter-spacing:.04em}
  .sess .paths{color:var(--muted);font-size:12px;margin-top:2px}
  #gate{max-width:420px;margin:16vh auto;padding:26px;background:var(--card);border:1px solid var(--line);border-radius:18px}
  #gate h2{font:700 18px "Cinzel",Georgia,serif;color:var(--gold);margin:0 0 6px}
  #gate input{width:100%;padding:11px 13px;border-radius:10px;border:1px solid var(--line);background:#0d0a07;color:var(--ink);font:inherit;margin:12px 0}
  #err{color:#ff9a8a;font-size:13px;min-height:18px}
  .foot{margin-top:22px;color:var(--muted);font-size:12px}
  @media (max-width:640px){main{padding:14px}header{padding:12px 14px}}
</style>
</head>
<body>
<header>
  <h1>Scratchtastic <small>visitor log · anonymous</small></h1>
  <div class="controls" id="controls" hidden>
    <button data-days="1">24 h</button>
    <button data-days="7" class="on">7 days</button>
    <button data-days="30">30 days</button>
    <button data-days="90">90 days</button>
    <a class="btn" id="csv" href="#" download>Export CSV</a>
    <button id="signout">Sign out</button>
  </div>
</header>

<div id="gate">
  <h2>Visitor log</h2>
  <p class="muted">Paste the stats token. It is kept in this browser only.</p>
  <input id="token" type="password" placeholder="stats token" autocomplete="off">
  <div id="err"></div>
  <button id="go" class="on" style="width:100%">Open the log</button>
</div>

<main id="app" hidden>
  <div class="kpis" id="kpis"></div>
  <div class="grid">
    <section class="card"><h2>Visitors per day</h2><div class="bars" id="chart"></div><div class="axis" id="chartaxis"></div></section>
    <section class="card"><h2>Where they are</h2><table><thead><tr><th>Country</th><th class="n">People</th><th class="n">Events</th></tr></thead><tbody id="countries"></tbody></table><table style="margin-top:12px"><thead><tr><th>City</th><th class="n">People</th></tr></thead><tbody id="cities"></tbody></table></section>
    <section class="card"><h2>What they click</h2><table><thead><tr><th>Clicked</th><th class="n">Clicks</th><th class="n">People</th></tr></thead><tbody id="clicks"></tbody></table></section>
    <section class="card"><h2>Pages</h2><table><thead><tr><th>Page</th><th class="n">Views</th><th class="n">People</th></tr></thead><tbody id="pages"></tbody></table></section>
    <section class="card"><h2>Devices &amp; arrival</h2><table><thead><tr><th>Device</th><th class="n">People</th></tr></thead><tbody id="devices"></tbody></table><table style="margin-top:12px"><thead><tr><th>Referrer</th><th class="n">Views</th></tr></thead><tbody id="refs"></tbody></table></section>
    <section class="card"><h2>Recent sessions</h2><div id="recent"></div></section>
  </div>
  <p class="foot" id="foot"></p>
</main>

<script>
(function(){
  var KEY='st_stats_token', token=localStorage.getItem(KEY)||'', days=7, timer=null;
  var $=function(s){return document.querySelector(s)};
  var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var num=function(n){return new Intl.NumberFormat('en-US').format(n||0)};
  var dur=function(s){s=Math.round(s||0); if(s<60)return s+'s'; var m=Math.floor(s/60); if(m<60)return m+'m '+(s%60)+'s'; return Math.floor(m/60)+'h '+(m%60)+'m'};
  var shortPath=function(p){return String(p||'').replace(/^\/scratchtastic/,'')||'/'};

  function fail(msg){$('#err').textContent=msg||''}
  function showGate(){ $('#gate').hidden=false; $('#app').hidden=true; $('#controls').hidden=true }
  function showApp(){ $('#gate').hidden=true; $('#app').hidden=false; $('#controls').hidden=false }

  async function load(verify){
    var r=await fetch('/api/stats?days='+days,{headers:{Authorization:'Bearer '+token},cache:'no-store'});
    if(r.status===401){ if(verify){fail('That token was not accepted.')} token=''; localStorage.removeItem(KEY); showGate(); return }
    var d=await r.json(); if(!d.ok) throw new Error('bad response');
    showApp(); paint(d);
  }

  function paint(d){
    var t=d.totals;
    $('#kpis').innerHTML=[
      ['Visitors',num(t.sessions),'anonymous sessions'],
      ['Page views',num(t.views),''],
      ['Clicks',num(t.clicks),(t.views?Math.round(t.clicks/t.views*10)/10:0)+' per view'],
      ['Avg time on site',dur(t.avg_seconds),'median '+dur(t.median_seconds)],
      ['Time on site',num(t.engaged_sessions),'sessions of 15s or more'],
      ['Live now',num(t.live),'active in 5 min']
    ].map(function(k){return '<div class="kpi"><b>'+k[1]+'</b><span>'+k[0]+'</span><small>'+k[2]+'</small></div>'}).join('');

    var days=d.by_day||[], max=Math.max.apply(null,days.map(function(x){return x.sessions}).concat([1]));
    $('#chart').innerHTML=days.map(function(x){
      var h=Math.max(2,Math.round(x.sessions/max*100));
      return '<div style="height:'+h+'%" title="'+x.day+': '+x.sessions+' visitors, '+x.views+' views"></div>';
    }).join('')||'<div class="muted" style="height:auto">No data yet</div>';
    $('#chartaxis').innerHTML=days.length?'<span>'+esc(days[0].day)+'</span><span>'+esc(days[days.length-1].day)+'</span>':'<span></span><span></span>';

    function rows(id,arr,fn){ $(id).innerHTML=(arr||[]).map(fn).join('')||'<tr><td colspan="3" class="muted">Nothing yet</td></tr>' }
    rows('#countries',d.countries,function(c){return '<tr><td>'+esc(c.country)+'</td><td class="n">'+num(c.people)+'</td><td class="n">'+num(c.n)+'</td></tr>'});
    rows('#cities',d.cities,function(c){return '<tr><td>'+esc(c.city)+', '+esc(c.region||c.country)+'</td><td class="n">'+num(c.people)+'</td></tr>'});
    rows('#clicks',d.clicks,function(c){return '<tr><td>'+esc(c.target||'(unlabelled)')+'<span class="pill">'+esc(c.tag||'')+'</span></td><td class="n">'+num(c.n)+'</td><td class="n">'+num(c.people)+'</td></tr>'});
    rows('#pages',d.pages,function(p){return '<tr><td>'+esc(shortPath(p.path))+'</td><td class="n">'+num(p.views)+'</td><td class="n">'+num(p.people)+'</td></tr>'});
    rows('#devices',d.devices,function(x){return '<tr><td>'+esc(x.device||'unknown')+'</td><td class="n">'+num(x.people)+'</td></tr>'});
    rows('#refs',d.referrers,function(x){return '<tr><td>'+esc(x.ref||'direct')+'</td><td class="n">'+num(x.n)+'</td></tr>'});

    $('#recent').innerHTML=(d.recent||[]).map(function(s){
      var when=new Date(s.last).toLocaleString();
      var where=[s.city,s.region,s.country].filter(Boolean).join(', ')||'location unknown';
      return '<div class="sess"><time>'+esc(when)+'</time> · '+esc(where)+' · '+esc(s.device||'?')+' / '+esc(s.browser||'?')+' · '+dur(s.dur)+
        ' <span class="pill">'+num(s.events)+' events</span><div class="paths">'+
        (s.pages||[]).map(function(p){return esc(shortPath(p.path))+(p.n>1?' ×'+p.n:'')}).join(' · ')+'</div></div>';
    }).join('')||'<p class="muted">No sessions yet.</p>';

    $('#foot').textContent='Updated '+new Date(d.generated_at).toLocaleString()+' · anonymous session ids, no cookies, no IP addresses stored · showing '+d.days+' days';
    $('#csv').href='/api/export?days='+days+'&token='+encodeURIComponent(token);
    if(timer)clearInterval(timer); timer=setInterval(function(){load(false).catch(function(){})},60000);
  }

  document.querySelectorAll('[data-days]').forEach(function(b){
    b.addEventListener('click',function(){
      days=Number(b.dataset.days);
      document.querySelectorAll('[data-days]').forEach(function(x){x.classList.toggle('on',x===b)});
      load(false).catch(function(e){fail('Could not load stats.')});
    });
  });
  $('#go').addEventListener('click',function(){
    token=$('#token').value.trim(); fail('');
    if(!token){fail('Enter the token.');return}
    localStorage.setItem(KEY,token);
    load(true).catch(function(){fail('Could not reach the collector.')});
  });
  $('#token').addEventListener('keydown',function(e){if(e.key==='Enter')$('#go').click()});
  $('#signout').addEventListener('click',function(){token='';localStorage.removeItem(KEY);showGate()});

  if(token){ load(true).catch(function(){showGate()}) } else { showGate() }
})();
</script>
</body>
</html>`;
