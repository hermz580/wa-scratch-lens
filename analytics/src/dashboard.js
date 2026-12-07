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
    --bg:#0a0806; --card:#14100c; --card2:#191410; --line:#2a2118; --ink:#f6f0e3; --muted:#a3978a;
    --gold:#f6d27a; --gold-dim:#c9a24f; --good:#9fdc8a; --warn:#ff9a8a;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  header{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:16px 22px;border-bottom:1px solid var(--line);position:sticky;top:0;background:rgba(10,8,6,.95);backdrop-filter:blur(8px);z-index:5}
  h1{font:700 20px/1.1 "Cinzel",Georgia,serif;letter-spacing:.05em;margin:0;color:var(--gold)}
  h1 small{display:block;font:400 11px/1.4 ui-sans-serif;letter-spacing:.16em;color:var(--muted);text-transform:uppercase;margin-top:4px}
  main{padding:18px 22px 70px;max-width:1320px;margin:0 auto}
  .controls{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
  button,.btn{background:#1b1510;color:var(--ink);border:1px solid var(--line);border-radius:999px;padding:6px 13px;font:inherit;font-size:13px;cursor:pointer;text-decoration:none}
  button:hover,.btn:hover{border-color:var(--gold-dim);color:var(--gold)}
  button.on{background:var(--gold);color:#1a1206;border-color:var(--gold);font-weight:600}
  .muted{color:var(--muted)}
  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:12px}
  .kpi{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px}
  .kpi b{display:block;font-size:24px;line-height:1.15;color:var(--gold);font-weight:700;font-variant-numeric:tabular-nums}
  .kpi span{display:block;font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-top:5px}
  .kpi small{display:block;font-size:12px;color:var(--muted);margin-top:3px}
  .live{display:flex;gap:8px;overflow:auto;padding:8px 0 4px;margin-bottom:10px}
  .live .chip{flex:0 0 auto;background:#141c14;border:1px solid #2c3a24;border-radius:999px;padding:5px 11px;font-size:12px}
  .live .chip b{color:var(--good);font-size:11px;letter-spacing:.1em;text-transform:uppercase;margin-right:6px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px}
  section.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px 16px;min-width:0}
  section.card.wide{grid-column:1/-1}
  section.card h2{font:600 11.5px/1.2 ui-sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--gold-dim);margin:0 0 12px;display:flex;justify-content:space-between;gap:8px}
  section.card h2 em{font-style:normal;color:var(--muted);letter-spacing:0;text-transform:none;font-size:11.5px}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th{text-align:left;font-weight:500;color:var(--muted);font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;padding:0 0 7px;border-bottom:1px solid var(--line)}
  td{padding:6px 0;border-bottom:1px solid #1d1710;vertical-align:top}
  td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;padding-left:10px;white-space:nowrap}
  tr:last-child td{border-bottom:0}
  .bar{height:5px;border-radius:3px;background:#2a2118;overflow:hidden;margin-top:4px}
  .bar i{display:block;height:100%;background:linear-gradient(90deg,var(--gold-dim),var(--gold))}
  .bars{display:flex;align-items:flex-end;gap:3px;height:120px;margin:4px 0 6px}
  .bars div{flex:1;min-width:2px;max-width:54px;background:linear-gradient(180deg,var(--gold),#7a5c22);border-radius:3px 3px 0 0}
  .axis{display:flex;justify-content:space-between;font-size:11px;color:var(--muted)}
  .pill{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:0 7px;font-size:10.5px;color:var(--muted);margin-left:6px;vertical-align:1px}
  .sess{border-left:2px solid var(--gold-dim);padding:0 0 11px 12px;margin-left:4px;font-size:13px}
  .sess time{color:var(--muted);font-size:11px}
  .sess .meta{color:var(--muted);font-size:12px;margin-top:1px}
  .sess .paths{color:#cfc6b8;font-size:12px;margin-top:2px}
  .sess .clicks{color:var(--muted);font-size:12px;margin-top:1px}
  .hm{display:grid;grid-template-columns:34px repeat(24,1fr);gap:2px;font-size:10px;color:var(--muted)}
  .hm span{text-align:right;padding-right:3px;line-height:16px}
  .hm i{height:16px;border-radius:2px;background:#1b1510;display:block}
  .funnel{display:flex;flex-direction:column;gap:7px}
  .funnel .row{display:grid;grid-template-columns:120px 1fr 62px;gap:9px;align-items:center;font-size:12.5px}
  .funnel .track{height:16px;background:#1b1510;border-radius:4px;overflow:hidden}
  .funnel .track i{display:block;height:100%;background:linear-gradient(90deg,#6b4f1c,var(--gold));border-radius:4px}
  .funnel .n{text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}
  #gate{max-width:430px;margin:15vh auto;padding:26px;background:var(--card);border:1px solid var(--line);border-radius:18px}
  #gate h2{font:700 18px "Cinzel",Georgia,serif;color:var(--gold);margin:0 0 6px}
  #gate input{width:100%;padding:11px 13px;border-radius:10px;border:1px solid var(--line);background:#0d0a07;color:var(--ink);font:inherit;margin:12px 0}
  #err{color:var(--warn);font-size:13px;min-height:18px}
  .foot{margin-top:18px;color:var(--muted);font-size:12px}
  @media (max-width:640px){main{padding:12px}header{padding:12px 14px}.kpi b{font-size:21px}}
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
  <p class="muted">Paste the stats token. It stays in this browser.</p>
  <input id="token" type="password" placeholder="stats token" autocomplete="off">
  <div id="err"></div>
  <button id="go" class="on" style="width:100%">Open the log</button>
</div>

<main id="app" hidden>
  <div class="live" id="live"></div>
  <div class="kpis" id="kpis"></div>
  <div class="kpis" id="kpis2" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"></div>

  <div class="grid">
    <section class="card"><h2>Visitors per day <em id="daynote"></em></h2><div class="bars" id="chart"></div><div class="axis" id="chartaxis"></div></section>

    <section class="card"><h2>When they visit <em>local time · weekday</em></h2>
      <div class="hm" id="heatmap"></div>
      <div class="axis" style="margin-top:6px"><span>12 am</span><span>noon</span><span>11 pm</span></div>
    </section>

    <section class="card"><h2>How far they get</h2><div class="funnel" id="funnel"></div></section>

    <section class="card"><h2>Scroll depth <em>share of page read</em></h2><div class="funnel" id="scroll"></div></section>

    <section class="card"><h2>Where they are</h2>
      <table><thead><tr><th>Country</th><th class="n">People</th><th class="n">Events</th></tr></thead><tbody id="countries"></tbody></table>
      <h2 style="margin-top:14px">Cities</h2>
      <table><thead><tr><th>City</th><th class="n">People</th></tr></thead><tbody id="cities"></tbody></table>
    </section>

    <section class="card"><h2>What they tap</h2>
      <table><thead><tr><th>Control</th><th class="n">Taps</th><th class="n">People</th></tr></thead><tbody id="clicks"></tbody></table>
    </section>

    <section class="card"><h2>Pages <em>views · people · avg time</em></h2>
      <table><thead><tr><th>Page</th><th class="n">Views</th><th class="n">People</th><th class="n">Time</th></tr></thead><tbody id="pages"></tbody></table>
    </section>

    <section class="card"><h2>Games opened</h2>
      <table><thead><tr><th>Game</th><th class="n">Opens</th><th class="n">People</th></tr></thead><tbody id="games"></tbody></table>
    </section>

    <section class="card"><h2>Devices &amp; browsers</h2>
      <table><thead><tr><th>Device</th><th class="n">People</th></tr></thead><tbody id="devices"></tbody></table>
      <table style="margin-top:12px"><thead><tr><th>Browser</th><th class="n">People</th></tr></thead><tbody id="browsers"></tbody></table>
      <table style="margin-top:12px"><thead><tr><th>System</th><th class="n">People</th></tr></thead><tbody id="os"></tbody></table>
    </section>

    <section class="card"><h2>How they arrived</h2>
      <table><thead><tr><th>Referrer</th><th class="n">Views</th></tr></thead><tbody id="refs"></tbody></table>
      <h2 style="margin-top:14px">Rooms</h2>
      <table><thead><tr><th>Room</th><th class="n">Switches</th></tr></thead><tbody id="rooms"></tbody></table>
      <h2 style="margin-top:14px">States</h2>
      <table><thead><tr><th>State</th><th class="n">Sessions</th><th class="n">Views</th><th class="n">Taps</th></tr></thead><tbody id="states"></tbody></table>
    </section>

    <section class="card wide"><h2>Recent sessions <em>newest first</em></h2><div id="recent"></div></section>
  </div>
  <p class="foot" id="foot"></p>
</main>

<script>
(function(){
  var KEY='st_stats_token', token=localStorage.getItem(KEY)||'', days=7, timer=null;
  var $=function(s){return document.querySelector(s)};
  var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var num=function(n){return new Intl.NumberFormat('en-US').format(Math.round(n||0))};
  var pct=function(n,d){return d?Math.round(n/d*100)+'%':'—'};
  var dur=function(s){s=Math.round(s||0); if(s<60)return s+'s'; var m=Math.floor(s/60); if(m<60)return m+'m '+(s%60)+'s'; return Math.floor(m/60)+'h '+(m%60)+'m'};
  var shortPath=function(p){p=String(p||'').replace(/^\/scratchtastic/,''); return p||'/'};
  var weekday=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  function fail(m){$('#err').textContent=m||''}
  function showGate(){ $('#gate').hidden=false; $('#app').hidden=true; $('#controls').hidden=true }
  function showApp(){ $('#gate').hidden=true; $('#app').hidden=false; $('#controls').hidden=false }

  var qs=new URLSearchParams(location.search);
  if(qs.get('token')){
    token=qs.get('token'); localStorage.setItem(KEY,token);
    qs.delete('token'); history.replaceState(null,'',location.pathname+(qs.toString()?'?'+qs:''));
  }

  async function load(verify){
    var r=await fetch('/api/stats?days='+days,{headers:{Authorization:'Bearer '+token},cache:'no-store'});
    if(r.status===401){ if(verify){fail('That token was not accepted.')} token=''; localStorage.removeItem(KEY); showGate(); return }
    var d=await r.json(); if(!d.ok) throw new Error('bad response');
    try { showApp(); paint(d); } catch(e) { fail('Draw error: '+(e && e.message)); console.error(e); }
  }

  function table(id,arr,fn,cols){ $(id).innerHTML=(arr||[]).length?arr.map(fn).join(''):'<tr><td colspan="'+(cols||3)+'" class="muted">Nothing yet</td></tr>' }

  function paint(d){
    var t=d.totals, maxDay=Math.max.apply(null,(d.by_day||[]).map(function(x){return x.sessions}).concat([1]));

    $('#live').innerHTML=(d.live||[]).map(function(s){
      var mins=Math.max(0,Math.round((Date.now()-s.last)/60000));
      return '<span class="chip"><b>'+(mins<1?'now':mins+'m')+'</b>'+esc(shortPath(s.path))+' · '+esc(s.city||s.country||'?')+' · '+esc(s.device||'?')+'</span>';
    }).join('')||'<span class="chip muted">Nobody on the site in the last 5 minutes</span>';

    $('#kpis').innerHTML=[
      ['Visitors',num(t.visitors),t.sessions+' sessions'],
      ['Page views',num(t.views),''],
      ['Taps',num(t.clicks),(t.views?Math.round(t.clicks/t.views*10)/10:0)+' per view'],
      ['Avg active time',dur(t.avg_seconds),'median '+dur(t.median_seconds)],
      ['Session span',dur(t.avg_span_seconds),'first to last event'],
      ['Live now',num(t.live),'active in 5 min'],
      ['Countries',num(t.countries),'where they came from']
    ].map(kpi).join('');

    $('#kpis2').innerHTML=[
      ['New visitors',num(t.new_visitors),num(t.returning_visitors)+' returning'],
      ['Bounce rate',pct(t.bounce_sessions,t.sessions),num(t.bounce_sessions)+' single-event sessions'],
      ['Pages per session',t.pages_per_session,''],
      ['Engaged',pct(t.engaged_sessions,t.sessions),'15s or more']
    ].map(kpi).join('');

    $('#chart').innerHTML=(d.by_day||[]).map(function(x){
      var h=Math.max(2,Math.round(x.sessions/maxDay*100));
      return '<div style="height:'+h+'%" title="'+x.day+': '+x.sessions+' visitors, '+x.views+' views, '+x.clicks+' taps"></div>';
    }).join('')||'<div class="muted" style="height:auto">No data yet</div>';
    $('#chartaxis').innerHTML=(d.by_day||[]).length?'<span>'+esc(d.by_day[0].day)+'</span><span>'+esc(d.by_day[d.by_day.length-1].day)+'</span>':'<span></span><span></span>';
    $('#daynote').textContent='bar = visitors';

    // heatmap
    var cells={}, hmax=1;
    (d.heatmap||[]).forEach(function(x){ if(x.w>=0&&x.w<7&&x.h>=0&&x.h<24){ cells[x.w+':'+x.h]=x.n; hmax=Math.max(hmax,x.n) }});
    var hm='<span></span>'+Array.from({length:24},function(_,h){return '<i style="background:none;color:var(--muted);text-align:center;font-style:normal">'+(h%6===0?h:'')+'</i>'}).join('');
    for(var w=0;w<7;w++){ hm+='<span>'+weekday[w]+'</span>';
      for(var h2=0;h2<24;h2++){ var n=cells[w+':'+h2]||0, a=n? (0.12+0.88*(n/hmax)) : 0;
        hm+='<i title="'+weekday[w]+' '+h2+':00 · '+n+' visits" style="background:'+(n?'rgba(246,210,122,'+a.toFixed(2)+')':'#1b1510')+'"></i>' } }
    $('#heatmap').innerHTML=hm;

    // funnel
    var f=d.funnel||{}, base=f.sessions||0;
    var steps=[['Opened the site',f.sessions],['Tapped something',f.clicked],['Opened a game',f.game],['Left for the lottery site',f.outbound]];
    $('#funnel').innerHTML=steps.map(function(s){
      return '<div class="row"><span>'+s[0]+'</span><span class="track"><i style="width:'+(base?Math.max(1,Math.round(s[1]/base*100)):0)+'%"></i></span><span class="n">'+num(s[1])+' · '+pct(s[1],base)+'</span></div>';
    }).join('');

    var sd={}; (d.scroll||[]).forEach(function(x){ sd[x.depth]=x.n });
    var scrollBase=base||1;
    $('#scroll').innerHTML=[25,50,75,100].map(function(v){
      return '<div class="row"><span>Read '+v+'%+</span><span class="track"><i style="width:'+Math.max(1,Math.round((sd[v]||0)/scrollBase*100))+'%"></i></span><span class="n">'+pct(sd[v]||0,scrollBase)+'</span></div>';
    }).join('');

    var cMax=Math.max.apply(null,(d.countries||[]).map(function(x){return x.people}).concat([1]));
    table('#countries',d.countries,function(c){return '<tr><td>'+esc(c.country)+'<div class="bar"><i style="width:'+Math.round(c.people/cMax*100)+'%"></i></div></td><td class="n">'+num(c.people)+'</td><td class="n">'+num(c.n)+'</td></tr>'});
    table('#cities',d.cities,function(c){return '<tr><td>'+esc(c.city)+', '+esc(c.region||c.country)+'</td><td class="n">'+num(c.people)+'</td></tr>'},2);

    var clMax=Math.max.apply(null,(d.clicks||[]).map(function(x){return x.n}).concat([1]));
    table('#clicks',d.clicks,function(c){return '<tr><td>'+esc(c.target||'(unlabelled)')+(c.room?'<span class="pill">'+esc(c.room)+'</span>':'')+(c.tag?'<span class="pill">'+esc(c.tag)+'</span>':'')+'<div class="bar"><i style="width:'+Math.round(c.n/clMax*100)+'%"></i></div></td><td class="n">'+num(c.n)+'</td><td class="n">'+num(c.people)+'</td></tr>'});

    var timeBy={}; (d.page_time||[]).forEach(function(p){ timeBy[p.path]=p.avg_sec });
    table('#pages',d.pages,function(p){return '<tr><td>'+esc(shortPath(p.path))+'</td><td class="n">'+num(p.views)+'</td><td class="n">'+num(p.people)+'</td><td class="n">'+dur(timeBy[p.path])+'</td></tr>'},4);

    table('#games',d.games,function(g){return '<tr><td>'+esc(g.game)+'</td><td class="n">'+num(g.n)+'</td><td class="n">'+num(g.people)+'</td></tr>'});

    table('#devices',d.devices,function(x){return '<tr><td>'+esc(x.device||'unknown')+'</td><td class="n">'+num(x.people)+'</td></tr>'},2);
    table('#browsers',d.browsers,function(x){return '<tr><td>'+esc(x.browser)+'</td><td class="n">'+num(x.people)+'</td></tr>'},2);
    table('#os',d.os,function(x){return '<tr><td>'+esc(x.os)+'</td><td class="n">'+num(x.people)+'</td></tr>'},2);
    table('#refs',d.referrers,function(x){return '<tr><td>'+esc(x.ref||'direct')+'</td><td class="n">'+num(x.n)+'</td></tr>'},2);
    table('#rooms',d.rooms,function(x){return '<tr><td>'+esc(x.room||'?')+'</td><td class="n">'+num(x.n)+'</td></tr>'},2);
    var STNAME={wa:'Washington',sc:'South Carolina',nm:'New Mexico',ny:'New York'};
    table('#states',d.states,function(x){var k=(x.state||'wa').toLowerCase();return '<tr><td>'+esc(STNAME[k]||k.toUpperCase())+'</td><td class="n">'+num(x.sessions)+'</td><td class="n">'+num(x.views)+'</td><td class="n">'+num(x.clicks)+'</td></tr>'},4);

    $('#recent').innerHTML=(d.recent||[]).map(function(s){
      var when=new Date(s.last).toLocaleString(), mins=Math.round(s.dur/60);
      var where=[s.city,s.region,s.country].filter(Boolean).join(', ')||'location unknown';
      var pages=(s.pages||[]).map(function(p){return esc(shortPath(p.path))+(p.n>1?' ×'+p.n:'')}).join(' · ');
      var clicks=(s.click_labels||[]).map(function(c){return esc(c.target)+(c.n>1?' ×'+c.n:'')}).join(' · ');
      var span=Math.max(0,Math.round((s.last-s.first)/1000));
      return '<div class="sess"><time>'+esc(when)+'</time> · '+esc(where)+' · '+esc(s.device||'?')+' / '+esc(s.browser||'?')+' / '+esc(s.os||'?')+
        ' · <b>'+dur(s.dur)+' active</b> · '+dur(span)+' on site <span class="pill">'+num(s.events)+' events</span><span class="pill">'+num(s.clicks)+' taps</span>'+
        (s.depth?'<span class="pill">read '+num(s.depth)+'%</span>':'')+
        '<div class="paths">'+pages+'</div>'+(clicks?'<div class="clicks">tapped: '+clicks+'</div>':'')+'</div>';
    }).join('')||'<p class="muted">No sessions yet.</p>';

    $('#foot').textContent='Updated '+new Date(d.generated_at).toLocaleString()+' · anonymous session ids, no cookies, no IP addresses stored · showing '+d.days+' days · times are your local time';
    $('#csv').href='/api/export?days='+days+'&token='+encodeURIComponent(token);
    if(timer)clearInterval(timer); timer=setInterval(function(){load(false).catch(function(){})},60000);
  }
  function kpi(k){ return '<div class="kpi"><b>'+k[1]+'</b><span>'+k[0]+'</span><small>'+k[2]+'</small></div>' }

  document.querySelectorAll('[data-days]').forEach(function(b){
    b.addEventListener('click',function(){
      days=Number(b.dataset.days);
      document.querySelectorAll('[data-days]').forEach(function(x){x.classList.toggle('on',x===b)});
      load(false).catch(function(){fail('Could not load stats.')});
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

  if(token){ load(true).catch(function(e){fail('Load error: '+(e && e.message)); showGate()}) } else { showGate() }
})();
</script>
</body>
</html>`;
