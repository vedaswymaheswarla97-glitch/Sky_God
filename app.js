/* ============ SKYGOD – single-file preview ============ */
const $=s=>document.querySelector(s);
// --- LocalStorage helpers (wrapped: storage can be unavailable) ---
const ls=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let unit=ls('sg_unit','C'),saved=ls('sg_saved',['Mumbai','London']),city=ls('sg_city','Mumbai'),W=null,charts=[];
const cv=t=>unit==='F'?t*9/5+32:t, T=t=>Math.round(cv(t))+'°';
const PAGES=[['dashboard','🏠 Dashboard'],['live','📡 Live Monitor'],['forecast','🕒 Forecast'],['analytics','📊 Analytics'],['map','🗺️ Map'],['alerts','⚠️ Alerts'],['tips','💡 Recommendations'],['saved','📌 Saved Cities'],['account','🔐 Login / Register'],['about','ℹ️ About & Contact']];
// --- WMO weather code -> icon + text ---
function wm(c){if(c===0)return['☀️','Clear sky'];if(c<=2)return['🌤️','Partly cloudy'];if(c===3)return['☁️','Overcast'];if(c<=48)return['🌫️','Fog'];if(c<=57)return['🌦️','Drizzle'];if(c<=67)return['🌧️','Rain'];if(c<=77)return['❄️','Snow'];if(c<=82)return['🌧️','Rain showers'];return['⛈️','Thunderstorm']}
const compass=d=>['N','NE','E','SE','S','SW','W','NW'][Math.round(d/45)%8];
const day=s=>new Date(s+'T12:00').toLocaleDateString(undefined,{weekday:'short',day:'numeric'});
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('s');setTimeout(()=>t.classList.remove('s'),3200)}

// --- Data layer: live Open-Meteo first, labelled sample fallback ---
async function geocode(name){
  const r=await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&name='+encodeURIComponent(name));
  if(!r.ok)throw new Error('Geocoding HTTP '+r.status);
  const j=await r.json();return j.results&&j.results[0]||null;
}
async function fetchLive(p){
  const u='https://api.open-meteo.com/v1/forecast?latitude='+p.latitude+'&longitude='+p.longitude+'&timezone=auto&forecast_days=7'
   +'&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m'
   +'&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,uv_index,visibility'
   +'&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset,uv_index_max';
  const r=await fetch(u);if(!r.ok)throw new Error('Forecast HTTP '+r.status);
  const j=await r.json(),c=j.current,h=j.hourly,d=j.daily;
  const i=Math.max(0,h.time.indexOf(c.time.slice(0,13)+':00'));
  return{src:'live',name:p.name+(p.country?', '+p.country:''),upd:c.time,
   cur:{t:c.temperature_2m,fl:c.apparent_temperature,hum:c.relative_humidity_2m,wind:c.wind_speed_10m,gust:c.wind_gusts_10m,dir:c.wind_direction_10m,press:c.pressure_msl,code:c.weather_code,rain:c.precipitation,uv:h.uv_index[i]||0,vis:(h.visibility[i]||0)/1000,pop:h.precipitation_probability[i]||0,sr:d.sunrise[0].slice(11),ss:d.sunset[0].slice(11),hi:d.temperature_2m_max[0],lo:d.temperature_2m_min[0]},
   hourly:h.time.slice(i,i+24).map((x,k)=>({t:x.slice(11),temp:h.temperature_2m[i+k],hum:h.relative_humidity_2m[i+k],pop:h.precipitation_probability[i+k]})),
   daily:d.time.map((x,k)=>({d:x,hi:d.temperature_2m_max[k],lo:d.temperature_2m_min[k],pop:d.precipitation_probability_max[k],rain:d.precipitation_sum[k],code:d.weather_code[k],uv:d.uv_index_max[k]}))};
}
// Preview-only generator (clearly labelled "sample" in the UI)
function sample(name){
  let s=0;for(const ch of name)s=(s*31+ch.charCodeAt(0))%997;
  const base=14+s%18,hr=new Date().getHours(),rnd=k=>Math.abs(Math.sin(s+k*7.3));
  const hourly=[...Array(24)].map((_,k)=>{const H=(hr+k)%24;return{t:String(H).padStart(2,'0')+':00',temp:base+6*Math.sin((H-9)/24*6.283),hum:Math.round(55+25*Math.cos((H-4)/24*6.283)),pop:Math.round(rnd(k)*70)}});
  const daily=[...Array(7)].map((_,k)=>{const d=new Date(Date.now()+k*864e5).toISOString().slice(0,10),p=Math.round(rnd(k+30)*95);return{d,hi:base+5+rnd(k)*4,lo:base-5-rnd(k+9)*3,pop:p,rain:p>50?+(p/6).toFixed(1):0,code:p>85?95:p>60?63:p>35?2:0,uv:Math.round(3+rnd(k+5)*8)}});
  const h=hourly[0],d=daily[0];
  return{src:'sample',name:name,upd:new Date().toISOString().slice(0,16),cur:{t:h.temp,fl:h.temp+2,hum:h.hum,wind:8+s%30,gust:20+s%40,dir:s%360,press:1005+s%15,code:d.code,rain:d.rain/4,uv:d.uv,vis:6+s%9,pop:h.pop,sr:'06:02',ss:'18:21',hi:d.hi,lo:d.lo},hourly,daily};
}
async function loadWeather(name){
  $('#view').innerHTML='<div class="grid"><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>';
  try{
    const p=await geocode(name);
    if(!p){toast('No locations found for “'+name+'”.');W=W||sample(city);return route()}
    W=await fetchLive(p);
  }catch(e){
    // Network blocked / offline: keep the app usable in preview with sample data
    W=sample(name);toast('Live API unreachable here – showing labelled sample data.');
  }
  city=name;sv('sg_city',city);route();
}

// --- Alert + recommendation engines (rule-based, thresholds editable) ---
function alerts(w){const c=w.cur,a=[],add=(ty,lv,m)=>a.push({ty,lv,m});
  if(c.pop>=80||w.daily[0].rain>=30)add('Heavy rainfall','High','Rain probability '+c.pop+'%, ~'+w.daily[0].rain.toFixed(0)+' mm today.');else if(c.pop>=60)add('Rain likely','Moderate','Rain probability '+c.pop+'%.');
  if(c.fl>=45)add('Extreme heat','High','Feels like '+T(c.fl)+'.');else if(c.fl>=40)add('High temperature','Moderate','Feels like '+T(c.fl)+'.');else if(c.fl>=35)add('Warm conditions','Low','Feels like '+T(c.fl)+'.');
  if(c.gust>=80)add('Strong winds','High','Gusts '+Math.round(c.gust)+' km/h.');else if(c.gust>=60)add('Strong winds','Moderate','Gusts '+Math.round(c.gust)+' km/h.');else if(c.gust>=40)add('Breezy','Low','Gusts '+Math.round(c.gust)+' km/h.');
  if(c.uv>=11)add('Extreme UV','High','UV index '+c.uv.toFixed(0)+'.');else if(c.uv>=8)add('High UV','Moderate','UV index '+c.uv.toFixed(0)+'.');else if(c.uv>=6)add('UV caution','Low','UV index '+c.uv.toFixed(0)+'.');
  if(c.code>=95)add('Thunderstorm','High','Thunderstorm conditions reported.');
  return a;}
function tips(w){const c=w.cur,t=[];
  t.push(['☂️','Umbrella',c.pop>=40?'Carry one – rain probability is '+c.pop+'%.':'Not needed right now ('+c.pop+'% rain chance).']);
  const sc=Math.max(0,Math.min(100,100-Math.abs(c.t-22)*3-c.pop*.4-Math.max(0,c.gust-30)));
  t.push(['🏃','Outdoor activity',Math.round(sc)+'/100 – '+(sc>70?'great':sc>45?'fair':'poor')+' conditions.']);
  t.push(['🧴','Sun protection',c.uv>=3?'UV '+c.uv.toFixed(0)+': use SPF 30+, sunglasses, cover up midday.':'Low UV – minimal protection needed.']);
  t.push(['💧','Hydration',c.fl>=32?'Hot: drink water every hour.':'Normal: ~2 L through the day.']);
  t.push(['🧳','Travel',(c.code>=95||c.gust>=60)?'Expect disruption – check flights/roads.':c.vis<2?'Low visibility – drive carefully.':'Good travel conditions.']);
  return t;}

// --- UI helpers ---
const card=(l,v,s)=>'<div class="card"><div class="lb">'+l+'</div><div class="v">'+v+'</div><div class="sub">'+(s||'')+'</div></div>';
function metrics(c){return card('Feels like',T(c.fl))+card('Humidity',Math.round(c.hum)+'%')+card('Wind',Math.round(c.wind)+' km/h','Dir '+compass(c.dir)+' ('+Math.round(c.dir)+'°)')+card('Pressure',Math.round(c.press)+' hPa')+card('UV index',c.uv.toFixed(1))+card('Visibility',c.vis.toFixed(1)+' km')+card('Rain chance',c.pop+'%','Now: '+c.rain.toFixed(1)+' mm')+card('Sunrise / Sunset',c.sr+' / '+c.ss)}
function mk(id,cfg){const el=document.getElementById(id);if(!el||!window.Chart)return;Chart.defaults.color='#b4a6d6';Chart.defaults.borderColor='#ffffff14';charts.push(new Chart(el,cfg))}
const ds=(l,d,c,x)=>Object.assign({label:l,data:d,borderColor:c,backgroundColor:c+'55',tension:.35,fill:false},x||{});
const RB=['#ef4444','#f97316','#eab308','#22c55e','#06b6d4','#3b82f6','#a855f7','#ec4899'],rb=c=>RB[c.dataIndex%RB.length];const opt={responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{boxWidth:12}}}};

// --- Views ---
const V={
dashboard(w){const c=w.cur,[i,t]=wm(c.code),al=alerts(w);
 return'<div class="card hero"><div><h2 style="margin:0">'+w.name+'</h2><div class="sub" style="color:#fdf2f8">'+t+' · High '+T(c.hi)+' / Low '+T(c.lo)+'</div><div class="big" style="margin-top:10px">'+T(c.t)+'</div></div><div class="ico">'+i+'</div></div>'
 +'<div class="card" style="margin-bottom:14px"><div class="lb">Smart summary</div><p style="margin-top:6px;line-height:1.5">'+t+' in '+w.name.split(',')[0]+', currently '+T(c.t)+' (feels '+T(c.fl)+'). '+(al.length?al.length+' demo alert(s) active – see Alerts.':'No notable weather risks right now.')+'</p></div><div class="grid">'+metrics(c)+'</div>'},
live(w){const c=w.cur;return'<h2>Live Monitoring</h2><div class="sub" style="margin-bottom:12px">Auto-refreshes every 5 minutes · last data time '+w.upd.replace('T',' ')+'</div><div class="grid">'+card('Temperature',T(c.t))+card('Humidity',Math.round(c.hum)+'%')+card('Wind speed',Math.round(c.wind)+' km/h','Gusts '+Math.round(c.gust))+card('Pressure',Math.round(c.press)+' hPa')+card('Precipitation',c.rain.toFixed(1)+' mm')+card('Condition',wm(c.code).join(' '))+'</div>'},
forecast(w){return'<h2>Forecast</h2><div class="lb" style="margin-bottom:8px">Next 24 hours</div><div class="row">'+w.hourly.map(h=>'<div class="card"><div class="sub">'+h.t+'</div><div style="font-size:20px;font-weight:700">'+T(h.temp)+'</div><div class="sub">💧'+h.pop+'%</div></div>').join('')+'</div><div class="lb" style="margin:16px 0 8px">7 days</div><div class="row">'+w.daily.map(d=>'<div class="card"><div class="sub">'+day(d.d)+'</div><div style="font-size:28px">'+wm(d.code)[0]+'</div><b>'+T(d.hi)+'</b> <span class="sub">'+T(d.lo)+'</span><div class="sub">💧'+d.pop+'%</div></div>').join('')+'</div><div class="two"><div class="card"><h3>Hourly temperature (forecast)</h3><div class="chart"><canvas id="c1"></canvas></div></div><div class="card"><h3>Rain probability (forecast)</h3><div class="chart"><canvas id="c2"></canvas></div></div></div><div class="sub" style="margin-top:10px">Today: sunrise '+w.cur.sr+' · sunset '+w.cur.ss+'</div>'},
analytics(w){const hi=Math.max(...w.daily.map(d=>d.hi)),lo=Math.min(...w.daily.map(d=>d.lo));
 return'<h2>Analytics</h2><div class="banner">All charts below use <b>forecast</b> data. Observed history (Open-Meteo Archive API) is a separate dataset and is not mixed with forecasts.</div><div class="grid">'+card('7-day highest',T(hi))+card('7-day lowest',T(lo))+card('Total rain (7d)',w.daily.reduce((a,d)=>a+d.rain,0).toFixed(1)+' mm')+'</div><div class="two"><div class="card"><h3>Temperature · 24h</h3><div class="chart"><canvas id="c1"></canvas></div></div><div class="card"><h3>Humidity · 24h</h3><div class="chart"><canvas id="c3"></canvas></div></div><div class="card"><h3>Rainfall · 7 days (mm)</h3><div class="chart"><canvas id="c4"></canvas></div></div><div class="card"><h3>Weekly high vs low</h3><div class="chart"><canvas id="c5"></canvas></div></div></div>'},
map(w){return'<h2>Weather Map</h2><div class="card"><p style="line-height:1.6">Location: <b>'+w.name+'</b><br>The interactive Leaflet map with zoom/pan and weather layers is included in the full project (<code>pages/map.html</code>). This hosted preview blocks external map tiles, so it isn’t drawn here. Precipitation, temperature and wind layers need a free OpenWeatherMap key.</p></div>'},
alerts(w){const a=alerts(w);return'<h2>Smart Alerts</h2><div class="banner">⚠ Demo-generated alerts from simple rules. These are <b>not official government warnings</b> – check your national weather service (e.g. IMD) for emergencies.</div><div class="list">'+(a.length?a.map(x=>'<div class="card"><span class="chip '+x.lv+'">'+x.lv+'</span> <span class="chip demo">Demo alert</span><h3 style="margin-top:8px">'+x.ty+'</h3><div class="sub">'+x.m+'</div></div>').join(''):'<div class="card">✅ No alerts – conditions are calm.</div>')+'</div>'},
tips(w){return'<h2>Smart Recommendations</h2><div class="grid">'+tips(w).map(t=>'<div class="card"><div style="font-size:34px">'+t[0]+'</div><h3>'+t[1]+'</h3><div class="sub">'+t[2]+'</div></div>').join('')+'</div>'},
saved(){return'<h2>Saved Cities</h2><div class="card scroll"><table><tr><th>City</th><th></th></tr>'+saved.map(s=>'<tr><td>'+s+'</td><td><button class="btn g" data-open="'+s+'">Open</button> <button class="btn g" data-del="'+s+'">Remove</button></td></tr>').join('')+'</table><p style="margin-top:12px"><button class="btn" id="add">＋ Save current city</button> <button class="btn g" id="cmp">Compare all</button></p></div><div id="cmpout" style="margin-top:14px"></div>'},
account(){return'<h2>Login / Register</h2><div class="banner">Demo form only. Front-end code cannot provide real authentication. A production version needs a backend with password hashing (bcrypt/argon2), secure sessions or JWT, HTTPS and rate limiting.</div><div class="card" style="max-width:420px"><form id="af" novalidate><label>Email</label><input id="em" type="email"><div class="err" id="e1"></div><label>Password</label><div style="display:flex;gap:8px"><input id="pw" type="password"><button type="button" class="btn g" id="eye">👁</button></div><div class="err" id="e2"></div><label>Confirm password (register)</label><input id="pc" type="password"><div class="err" id="e3"></div><p style="margin-top:12px"><button class="btn">Validate form</button></p></form></div>'},
about(){return'<h2>About SKYGOD</h2><div class="card"><p style="line-height:1.6"><b>SKYGOD – Smart Weather Monitoring System.</b> B.Tech Software Engineering project. Tagline: “See Beyond the Sky.”<br><br><b>Stack:</b> HTML5, CSS3, vanilla JavaScript, Open-Meteo (forecast, geocoding, archive), Leaflet, Chart.js, LocalStorage.<br><b>Team:</b> add your names and roles here.</p></div><div class="card" style="margin-top:14px;max-width:460px"><h3>Feedback</h3><form id="ff"><label>Your message</label><input id="fm" placeholder="Tell us what to improve"><p style="margin-top:12px"><button class="btn">Send</button></p></form></div>'}
};
// ===== Weather effects engine (canvas behind the UI) =====
const cvs=$('#fx'),g=cvs.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let FM='',raf=0,P=[],Rp=[],fl=0,Wd=0,Hd=0;
const rnd=(a,b)=>a+Math.random()*(b-a);
// Pick an effect from the WMO code and the location's local hour
function modeOf(w){const c=w.cur.code,h=+w.upd.slice(11,13),n=h<6||h>=19;
 if(c>=95)return'storm';if(c===85||c===86||(c>=71&&c<=77))return'snow';if((c>=51&&c<=67)||c>=80)return'rain';if(c>=45&&c<=48)return'fog';if(c===3)return'cloud';if(c===2)return n?'night':'part';return n?'night':'sun'}
function size(){const d=devicePixelRatio||1;Wd=innerWidth;Hd=innerHeight;cvs.width=Wd*d;cvs.height=Hd*d;g.setTransform(d,0,0,d,0,0)}
function seed(m){const n=Math.min(220,Math.round(Wd/6));P=[];Rp=[];
 if(m==='rain'||m==='storm')for(let i=0;i<(m==='storm'?n*1.4:n);i++)P.push({x:rnd(0,Wd),y:rnd(0,Hd),v:rnd(14,26),l:rnd(10,22)});
 else if(m==='snow')for(let i=0;i<n*.7;i++)P.push({x:rnd(0,Wd),y:rnd(0,Hd),v:rnd(.6,2),r:rnd(1.5,4),p:rnd(0,6)});
 else if(m==='night')for(let i=0;i<90;i++)P.push({x:rnd(0,Wd),y:rnd(0,Hd*.7),r:rnd(.5,1.8),p:rnd(0,6)});
 else if(m==='cloud'||m==='part'||m==='fog')for(let i=0;i<(m==='fog'?5:7);i++)P.push({x:rnd(-200,Wd),y:rnd(20,Hd*(m==='fog'?1:.5)),s:rnd(.8,1.8),v:rnd(.15,.5)})}
function cloud(x,y,s,a){g.fillStyle='rgba(255,255,255,'+a+')';[[0,0,34],[34,-14,40],[72,0,32],[36,8,38]].forEach(c=>{g.beginPath();g.arc(x+c[0]*s,y+c[1]*s,c[2]*s,0,6.283);g.fill()})}
function sun(t,x,y,r){const gl=g.createRadialGradient(x,y,r*.4,x,y,r*6);gl.addColorStop(0,'rgba(255,225,120,.75)');gl.addColorStop(1,'rgba(255,200,80,0)');g.fillStyle=gl;g.fillRect(0,0,Wd,Hd);
 g.save();g.translate(x,y);g.rotate(t/4000);g.strokeStyle='rgba(255,230,140,.5)';g.lineWidth=3;
 for(let i=0;i<16;i++){g.rotate(.3927);g.beginPath();g.moveTo(r*1.3,0);g.lineTo(r*(1.9+.3*Math.sin(t/500+i)),0);g.stroke()}g.restore();
 g.fillStyle='#ffe27a';g.beginPath();g.arc(x,y,r,0,6.283);g.fill()}
function frame(t){g.clearRect(0,0,Wd,Hd);const m=FM;
 if(m==='sun'||m==='part')sun(t,Wd*.85,Hd<500?90:120,m==='sun'?46:36);
 if(m==='night'){P.forEach(s=>{g.fillStyle='rgba(255,255,255,'+(.4+.5*Math.sin(t/600+s.p))+')';g.beginPath();g.arc(s.x,s.y,s.r,0,6.283);g.fill()});
  g.save();g.shadowBlur=50;g.shadowColor='#fff8c4';g.fillStyle='#f8f4d2';g.beginPath();g.arc(Wd*.85,110,32,0,6.283);g.fill();g.restore()}
 if(m==='cloud'||m==='part'||m==='fog')P.forEach(c=>{c.x+=c.v;if(c.x>Wd+200)c.x=-250;if(m==='fog')cloud(c.x,c.y,c.s*2.5,.08);else cloud(c.x,c.y,c.s,m==='cloud'?.5:.4)});
 if(m==='rain'||m==='storm'){
  const d=g.createLinearGradient(0,0,0,Hd*.5);d.addColorStop(0,'rgba(5,10,25,.45)');d.addColorStop(1,'rgba(5,10,25,0)');g.fillStyle=d;g.fillRect(0,0,Wd,Hd*.5);
  g.strokeStyle='rgba(180,220,255,.55)';g.lineWidth=1.4;g.beginPath();
  P.forEach(d=>{g.moveTo(d.x,d.y);g.lineTo(d.x-d.l*.25,d.y+d.l);d.y+=d.v;d.x-=d.v*.25;if(d.y>Hd-8){if(Math.random()<.35)Rp.push({x:d.x,r:1,a:.6});d.y=-20;d.x=rnd(0,Wd+100)}});g.stroke();
  Rp.forEach(r=>{r.r+=.8;r.a-=.02;g.strokeStyle='rgba(190,225,255,'+Math.max(r.a,0)+')';g.beginPath();g.ellipse(r.x,Hd-6,r.r*2.2,r.r*.6,0,0,6.283);g.stroke()});Rp=Rp.filter(r=>r.a>0);
  // animated water level at the bottom of the screen
  g.fillStyle='rgba(60,130,230,.28)';g.beginPath();g.moveTo(0,Hd);for(let x=0;x<=Wd;x+=20)g.lineTo(x,Hd-12-6*Math.sin(x/90+t/500)-3*Math.sin(x/37+t/300));g.lineTo(Wd,Hd);g.fill()}
 if(m==='storm'){if(fl<=0&&Math.random()<.004)fl=1;if(fl>0){g.fillStyle='rgba(255,255,255,'+fl*.45+')';g.fillRect(0,0,Wd,Hd);fl-=.06}} // lightning flash
 if(m==='snow'){g.fillStyle='rgba(255,255,255,.85)';P.forEach(s=>{s.y+=s.v;s.x+=Math.sin(t/900+s.p)*.5;if(s.y>Hd){s.y=-5;s.x=rnd(0,Wd)}g.beginPath();g.arc(s.x,s.y,s.r,0,6.283);g.fill()})}
 if(!reduce)raf=requestAnimationFrame(frame)}
function applyFx(){const sel=$('#fxs').value,m=sel==='auto'?modeOf(W):sel;if(m===FM)return;FM=m;cancelAnimationFrame(raf);document.body.className='w-'+m;size();seed(m);fl=0;frame(0)}
addEventListener('resize',()=>{size();seed(FM)});
// --- Router + per-view wiring ---
function route(){
  charts.forEach(c=>c.destroy());charts=[];
  const p=(location.hash.slice(1)||'dashboard'),pg=V[p]?p:'dashboard';
  $('#nav').innerHTML=PAGES.map(x=>'<a href="#'+x[0]+'" class="'+(x[0]===pg?'on':'')+'">'+x[1]+'</a>').join('');
  $('#side').classList.remove('open');
  if(!W){return}
  $('#stat').innerHTML=(W.src==='live'?'<span class="chip Low">● Live data · Open-Meteo</span>':'<span class="chip Moderate">Sample data (preview) – live API works when run locally</span>')+' · '+W.name;
  $('#un').textContent='°'+unit;applyFx();
  $('#view').innerHTML=V[pg](W);
  const L=W.hourly.map(h=>h.t),b='#3b82f6',cy='#f97316';
  if(pg==='forecast'){mk('c1',{type:'line',data:{labels:L,datasets:[ds('Temp °'+unit,W.hourly.map(h=>+cv(h.temp).toFixed(1)),cy,{fill:true})]},options:opt});mk('c2',{type:'bar',data:{labels:L,datasets:[{label:'Rain %',data:W.hourly.map(h=>h.pop),backgroundColor:rb}]},options:opt})}
  if(pg==='analytics'){const D=W.daily.map(d=>day(d.d));
   mk('c1',{type:'line',data:{labels:L,datasets:[ds('Temp °'+unit,W.hourly.map(h=>+cv(h.temp).toFixed(1)),cy,{fill:true})]},options:opt});
   mk('c3',{type:'line',data:{labels:L,datasets:[ds('Humidity %',W.hourly.map(h=>h.hum),b,{fill:true})]},options:opt});
   mk('c4',{type:'bar',data:{labels:D,datasets:[{label:'Rain mm',data:W.daily.map(d=>d.rain),backgroundColor:rb}]},options:opt});
   mk('c5',{type:'bar',data:{labels:D,datasets:[{label:'High',data:W.daily.map(d=>+cv(d.hi).toFixed(1)),backgroundColor:'#ef4444'},{label:'Low',data:W.daily.map(d=>+cv(d.lo).toFixed(1)),backgroundColor:'#06b6d4'}]},options:opt})}
  if(pg==='saved'){
   $('#add').onclick=()=>{const n=city;if(!saved.includes(n)){saved.push(n);sv('sg_saved',saved)}route()};
   document.querySelectorAll('[data-del]').forEach(x=>x.onclick=()=>{saved=saved.filter(s=>s!==x.dataset.del);sv('sg_saved',saved);route()});
   document.querySelectorAll('[data-open]').forEach(x=>x.onclick=()=>loadWeather(x.dataset.open));
   $('#cmp').onclick=async()=>{let rows='';for(const s of saved){let r;try{const g=await geocode(s);r=await fetchLive(g)}catch(e){r=sample(s)}rows+='<tr><td>'+s+'</td><td>'+T(r.cur.t)+'</td><td>'+Math.round(r.cur.hum)+'%</td><td>'+Math.round(r.cur.wind)+' km/h</td><td>'+r.cur.pop+'%</td></tr>'}
    $('#cmpout').innerHTML='<div class="card scroll"><table><tr><th>City</th><th>Temp</th><th>Humidity</th><th>Wind</th><th>Rain</th></tr>'+rows+'</table></div>'}}
  if(pg==='account'){
   $('#eye').onclick=()=>{const t=$('#pw').type==='password';$('#pw').type=t?'text':'password';$('#pc').type=$('#pw').type};
   $('#af').onsubmit=e=>{e.preventDefault();const em=$('#em').value,pw=$('#pw').value;
    $('#e1').textContent=/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)?'':'Enter a valid email.';
    $('#e2').textContent=pw.length>=8&&/\d/.test(pw)?'':'Min 8 characters including a number.';
    $('#e3').textContent=$('#pc').value&&$('#pc').value!==pw?'Passwords do not match.':'';
    if(!$('#e1').textContent&&!$('#e2').textContent&&!$('#e3').textContent)toast('Valid input – demo only, no account created.')}}
  if(pg==='about')$('#ff').onsubmit=e=>{e.preventDefault();$('#fm').value='';toast('Thanks! (demo – not sent anywhere)')};
}
// --- Global controls ---
$('#sf').onsubmit=e=>{e.preventDefault();const v=$('#q').value.trim();if(v)loadWeather(v)};
$('#un').onclick=()=>{unit=unit==='C'?'F':'C';sv('sg_unit',unit);route()};
$('#rf').onclick=()=>loadWeather(city);
$('#fxs').onchange=()=>applyFx();
$('#burger').onclick=()=>$('#side').classList.toggle('open');
$('#geo').onclick=()=>{if(!navigator.geolocation)return toast('Geolocation not supported.');
  navigator.geolocation.getCurrentPosition(async p=>{try{W=await fetchLive({latitude:p.coords.latitude,longitude:p.coords.longitude,name:'My location'});route()}catch(e){toast('Could not load weather for your location.')}},()=>toast('Location permission denied.'))};
window.addEventListener('hashchange',route);
loadWeather(city);
setInterval(()=>loadWeather(city),300000); // automatic refresh
