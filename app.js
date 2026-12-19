
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const API_URL='https://script.google.com/macros/s/AKfycbzeAEkN4SwHLcBqZPleM2bfk6eh-EseMNeHH71WDz1EuVpB9fo4vJfu_GRiH_2Qo1m_gQ/exec';
let DB={matches:[],lineups:[],events:[],calendar:[]}, DATA={players:[],teams:[],matches:[]}, charts=[], reports=[];
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const n=v=>{const x=Number(String(v??'').replace(',','.'));return Number.isFinite(x)?x:0};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isGoal=e=>norm(e.Evento).includes('gol');
const isOwn=e=>norm(e.Evento).includes('propia');
const isYellow=e=>norm(e.Evento).includes('amarilla');
const isRed=e=>norm(e.Evento).includes('roja');
const isCard=e=>isYellow(e)||isRed(e);
const pct=(arr,v)=>arr.length?Math.round(arr.filter(x=>x<=v).length/arr.length*100):0;
const teamNames=()=>[...new Set(DB.matches.flatMap(m=>[m.Local,m.Visitante]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
function toast(t){const x=$('#toast');if(!x)return;x.textContent=t;x.classList.add('show');setTimeout(()=>x.classList.remove('show'),2600)}
function setStatus(ok,t,message=''){if($('#statusDot'))$('#statusDot').style.background=ok?'#42c69c':'#e6a84b';if($('#statusText'))$('#statusText').textContent=t;if($('#connectionBanner'))$('#connectionBanner').style.display=ok?'none':'flex';if(!ok){if($('#connectionTitle'))$('#connectionTitle').textContent=t==='Conectando…'?'Conectando con Google Sheets':'No se han podido cargar los datos';if($('#connectionMessage'))$('#connectionMessage').textContent=message||'Comprueba la conexión con Google Sheets.'}}
function parseScore(s){const m=String(s||'').match(/(\d+)\s*-\s*(\d+)/);return m?[+m[1],+m[2]]:null}
function matchKey(m){return String(m?.Match_ID??'')}
function cleanId(v){return String(v??'').trim().replace(/\\.0$/,'')}
function playerKey(l){return cleanId(l.ID_Jugador)||`${norm(l.Nombre)}_${norm(l.Apellidos)}_${norm(l.Equipo)}`}
function eventPlayerKey(e){return cleanId(e.ID_Jugador)||`${norm(e.Jugador||e.Nombre||'')}_${norm(e.Equipo||'')}`}
function enrich(){
 const matches=DB.matches.map(m=>{const events=DB.events.filter(e=>String(e.Match_ID)===matchKey(m));return {...m,events,score:parseScore(m.Resultado),goals:events.filter(isGoal).length,cards:events.filter(isCard).length}});
 const matchMap=new Map(matches.map(m=>[matchKey(m),m]));
 const pmap=new Map();
 DB.lineups.forEach(l=>{
  const id=playerKey(l);let p=pmap.get(id);
  if(!p){p={id,name:`${l.Nombre||''} ${l.Apellidos||''}`.trim()||'Jugador sin nombre',team:l.Equipo||'',age:l['Año Nac.']||'',profile:l['Enlace Perfil']||'',apps:0,starts:0,minutes:0,goals:0,yellow:0,red:0,appearances:[],events:[]};pmap.set(id,p)}
  p.apps++;p.minutes+=n(l.Minutos);if(['si','sí','true','1','titular'].includes(norm(l.Titular)))p.starts++;
  p.appearances.push({...l,match:matchMap.get(String(l.Match_ID))});
 });
 DB.events.forEach(e=>{const p=pmap.get(eventPlayerKey(e));if(!p)return;p.events.push(e);if(isGoal(e)&&!isOwn(e))p.goals++;if(isYellow(e))p.yellow++;if(isRed(e))p.red++});
 let players=[...pmap.values()].map(p=>({...p,gpm:p.apps?p.goals/p.apps:0,g90:p.minutes?p.goals*90/p.minutes:0,startsPct:p.apps?p.starts/p.apps*100:0}));
 const g90s=players.map(p=>p.g90);players.forEach(p=>p.pctG90=pct(g90s,p.g90));
 let teams=teamNames().map(name=>{
  const games=matches.filter(m=>m.score&&(norm(m.Local)===norm(name)||norm(m.Visitante)===norm(name))).map(m=>{const home=norm(m.Local)===norm(name),gf=m.score[home?0:1],gc=m.score[home?1:0];return {...m,home,gf,gc}});
  const played=games.length,gf=games.reduce((s,m)=>s+m.gf,0),gc=games.reduce((s,m)=>s+m.gc,0);
  const ev=DB.events.filter(e=>norm(e.Equipo)===norm(name));
  const roster=players.filter(p=>norm(p.team)===norm(name));
  return {name,games,players:roster,events:ev,played,w:games.filter(m=>m.gf>m.gc).length,d:games.filter(m=>m.gf===m.gc).length,l:games.filter(m=>m.gf<m.gc).length,gf,gc,diff:gf-gc,gfpg:played?gf/played:0,gcpg:played?gc/played:0,gf90:played?gf*90/(games.reduce((s,m)=>s+90,0)):0,gc90:played?gc*90/(games.reduce((s,m)=>s+90,0)):0,yellow:ev.filter(isYellow).length,red:ev.filter(isRed).length};
 });
 const gf=teams.map(t=>t.gfpg),gc=teams.map(t=>t.gcpg);teams.forEach(t=>{t.pctGF=pct(gf,t.gfpg);t.pctGC=100-pct(gc,t.gcpg)});
 return {players,teams,matches,playerMap:pmap};
}
function loadData(raw){DB={matches:raw.Partidos||[],lineups:raw.Alineaciones||[],events:raw.Eventos||[],calendar:raw.Calendario||[]};DATA=enrich();fillSelects();renderAll();setStatus(true,`Conectado · ${DB.matches.length} partidos`);toast('Datos sincronizados correctamente')}
function jsonp(url){return new Promise((resolve,reject)=>{const cb='rclcb_'+Date.now()+'_'+Math.floor(Math.random()*1e6),s=document.createElement('script'),timer=setTimeout(()=>{cleanup();reject(Error('Tiempo de espera agotado al consultar Apps Script'))},45000);function cleanup(){clearTimeout(timer);delete window[cb];s.remove()}window[cb]=d=>{cleanup();resolve(d)};s.onerror=()=>{cleanup();reject(Error('No se pudo acceder a Apps Script'))};s.src=url+(url.includes('?')?'&':'?')+'callback='+cb+'&_='+Date.now();document.body.appendChild(s)})}
async function connect(){try{setStatus(false,'Conectando…','Solicitando los datos de Google Sheets…');const r=await jsonp(API_URL+'?action=data');if(!r?.ok)throw Error(r?.error||'Respuesta no válida de Apps Script');loadData(r.data)}catch(e){setStatus(false,'Error de conexión',e.message);toast(e.message)}}
function destroyCharts(){charts.forEach(c=>{try{c.destroy()}catch(_){}});charts=[]}
function chart(id,type,labels,datasets,extra={}){const el=$('#'+id);if(!el||!window.Chart)return;const c=new Chart(el,{type,data:{labels,datasets},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:datasets.length>1,position:'bottom'}},scales:type==='radar'?{r:{beginAtZero:true}}:{y:{beginAtZero:true}},...extra}});charts.push(c)}
function table(headers,rows){return `<div class="table-wrap"><table><thead><tr>${headers.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(r=>`<tr>${r.map(x=>`<td>${x??'—'}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${headers.length}" class="empty-cell">Sin datos disponibles</td></tr>`}</tbody></table></div>`}
function kpi(label,value,sub=''){return `<div class="kpi"><div class="label">${esc(label)}</div><strong>${esc(value)}</strong><small>${esc(sub)}</small></div>`}
const profileBtn=(kind,id,label)=>`<button type="button" class="profile-link" data-profile-kind="${kind}" data-profile-id="${esc(id)}">${esc(label)}</button>`;
const teamBtn=t=>profileBtn('team',t,t);
const playerBtn=p=>profileBtn('player',p.id,p.name);
const matchBtn=m=>m?profileBtn('match',matchKey(m),`${m.Local||'?'} – ${m.Visitante||'?'}`):'—';
function fillSelects(){
 const opts=teamNames().map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join('');
 ['#playerTeam','#reportTeam','#matchTeam','#teamCompareA','#teamCompareB'].forEach(s=>{if($(s))$(s).innerHTML='<option value="">'+(s==='#matchTeam'?'Cualquier equipo':'Todos los equipos')+'</option>'+opts});
 ['#rankTeam'].forEach(s=>{if($(s))$(s).innerHTML='<option value="">Todos los equipos</option>'+opts});
 ['#playerCompareA','#playerCompareB'].forEach(s=>{if($(s))$(s).innerHTML='<option value="">Selecciona jugador</option>'+DATA.players.map(p=>`<option value="${esc(p.id)}">${esc(p.name)} · ${esc(p.team)}</option>`).join('')});
 const rounds=[...new Set(DB.matches.map(m=>m.Jornada).filter(x=>x!==''&&x!=null))].sort((a,b)=>n(a)-n(b));if($('#matchRound'))$('#matchRound').innerHTML='<option value="">Todas las jornadas</option>'+rounds.map(r=>`<option value="${esc(r)}">${esc(r)}</option>`).join('');
}
function venueGames(games,venue){return games.filter(m=>venue==='all'||(venue==='home'?m.home:!m.home))}
function playerStatsVenue(p,venue){const apps=p.appearances.filter(a=>{const m=a.match;return venue==='all'||(m&&(venue==='home'?norm(m.Local)===norm(a.Equipo||p.team):norm(m.Visitante)===norm(a.Equipo||p.team)))});const ids=new Set(apps.map(a=>String(a.Match_ID)));const ev=DB.events.filter(e=>ids.has(String(e.Match_ID))&&eventPlayerKey(e)===String(p.id));const goals=ev.filter(e=>isGoal(e)&&!isOwn(e)).length,minutes=apps.reduce((s,a)=>s+n(a.Minutos),0);return {...p,apps:apps.length,minutes,goals,yellow:ev.filter(isYellow).length,red:ev.filter(isRed).length,gpm:apps.length?goals/apps.length:0,g90:minutes?goals*90/minutes:0}}
function renderOverview(){const goals=DB.events.filter(isGoal),cards=DB.events.filter(isCard);$('#overviewKpis').innerHTML=[kpi('Partidos',DATA.matches.length),kpi('Clubes',DATA.teams.length),kpi('Jugadores',DATA.players.length),kpi('Goles',goals.length),kpi('Tarjetas',cards.length)].join('');const ranges=[['00–15',0,15],['16–30',16,30],['31–45+',31,50],['46–60',46,60],['61–75',61,75],['76–90+',76,130]];const draw=(id,ev,fn)=>{const el=$(id);if(!el)return;const vals=ranges.map(([l,a,b])=>({label:l,value:ev.filter(e=>n(e.Minuto)>=a&&n(e.Minuto)<=b&&fn(e)).length}));const max=Math.max(1,...vals.map(x=>x.value));el.innerHTML=vals.map(x=>`<div class="bar-row"><span>${x.label}</span><div class="bar-track"><div class="bar-fill" style="width:${x.value/max*100}%"></div></div><b>${x.value}</b></div>`).join('')};draw('#goalTimeline',goals,e=>isGoal(e));draw('#cardTimeline',cards,e=>isCard(e));$('#topTeams').innerHTML=table(['Club','PJ','GF','GC','GF/partido','GC/partido'],[...DATA.teams].sort((a,b)=>b.gfpg-a.gfpg).slice(0,8).map(t=>[teamBtn(t.name),t.played,t.gf,t.gc,t.gfpg.toFixed(2),t.gcpg.toFixed(2)]))}
function renderPlayers(){const q=norm($('#playerSearch')?.value),team=norm($('#playerTeam')?.value),g=n($('#minGoals')?.value),mins=n($('#minMinutes')?.value),g90=n($('#minG90')?.value),venue=$('#playerVenue')?.value||'all';let all=DATA.players.map(p=>playerStatsVenue(p,venue));const ps=all.map(p=>p.g90);all.forEach(p=>p.pctG90=pct(ps,p.g90));const a=all.filter(p=>(!q||norm(p.name+' '+p.team).includes(q))&&(!team||norm(p.team)===team)&&p.goals>=g&&p.minutes>=mins&&p.g90>=g90).sort((x,y)=>y.goals-x.goals);$('#playerMeta').textContent=`${a.length} jugadores · ${venue==='all'?'todos':venue==='home'?'como local':'como visitante'}`;$('#playersTable tbody').innerHTML=a.map(p=>`<tr><td>${playerBtn(p)}</td><td>${teamBtn(p.team)}</td><td>${p.apps}</td><td>${p.minutes}</td><td>${p.goals}</td><td>${p.gpm.toFixed(2)}</td><td>${p.g90.toFixed(2)}</td><td>P${p.pctG90}</td><td>${profileBtn('player',p.id,'Abrir perfil →')}</td></tr>`).join('')}
function renderTeams(){const q=norm($('#teamSearch')?.value),minGF=n($('#teamGoals')?.value),minGC=n($('#teamConceded')?.value),venue=$('#teamVenue')?.value||'all';const arr=DATA.teams.map(t=>{const games=venueGames(t.games,venue),played=games.length,gf=games.reduce((s,m)=>s+m.gf,0),gc=games.reduce((s,m)=>s+m.gc,0);return {...t,games,played,gf,gc,diff:gf-gc,w:games.filter(m=>m.gf>m.gc).length,d:games.filter(m=>m.gf===m.gc).length,l:games.filter(m=>m.gf<m.gc).length,gfpg:played?gf/played:0,gcpg:played?gc/played:0}});const a=arr.filter(t=>(!q||norm(t.name).includes(q))&&t.gf>=minGF&&t.gc>=minGC).sort((x,y)=>y.gf-x.gf);$('#teamMeta').textContent=`${a.length} clubes · ${venue==='all'?'todos los partidos':venue==='home'?'como local':'como visitante'}`;$('#teamsTable tbody').innerHTML=a.map(t=>`<tr><td>${teamBtn(t.name)}</td><td>${t.played}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td><td>${t.gf}</td><td>${t.gc}</td><td>${t.diff>0?'+':''}${t.diff}</td><td>${t.gfpg.toFixed(2)}</td><td>P${pct(arr.map(x=>x.gfpg),t.gfpg)}</td><td>${profileBtn('team',t.name,'Ver perfil →')}</td></tr>`).join('')}
function renderMatches(){const q=norm($('#matchSearch')?.value),r=$('#matchRound')?.value,team=norm($('#matchTeam')?.value),venue=$('#matchVenue')?.value||'all';const a=DATA.matches.filter(m=>(!q||norm(`${m.Local} ${m.Visitante} ${m.Resultado} ${m.Jornada}`).includes(q))&&(!r||String(m.Jornada)===r)&&(!team||(norm(m.Local)===team||norm(m.Visitante)===team))&&(!team||venue==='all'||(venue==='home'?norm(m.Local)===team:norm(m.Visitante)===team))).sort((x,y)=>n(y.Jornada)-n(x.Jornada));$('#matchMeta').textContent=`${a.length} partidos`;$('#matchesTable tbody').innerHTML=a.map(m=>`<tr><td>${esc(m.Jornada)}</td><td>${esc(m.Fecha)}</td><td>${matchBtn(m)}</td><td>${esc(m.Resultado||'—')}</td><td>${m.goals}</td><td>${m.cards}</td><td>${m.Enlace?`<a href="${esc(m.Enlace)}" target="_blank" rel="noopener">La Preferente ↗</a>`:'—'}</td></tr>`).join('')}
function eventMinute(e){return `${esc(e.Minuto||'?')}'`}
function renderClub(name){const t=DATA.teams.find(x=>norm(x.name)===norm(name));if(!t){$('#profileContent').innerHTML='<p>No se encuentra el club.</p>';return}destroyCharts();const bins=[['00–15',0,15],['16–30',16,30],['31–45+',31,50],['46–60',46,60],['61–75',61,75],['76–90+',76,130]],ev=t.events;const byBins=fn=>bins.map(([l,a,b])=>ev.filter(e=>n(e.Minuto)>=a&&n(e.Minuto)<=b&&fn(e)).length);const roster=[...t.players].sort((a,b)=>b.goals-a.goals);const rounds=[...new Set(t.games.map(m=>String(m.Jornada)))].sort((a,b)=>n(a)-n(b));const gf=rounds.map(j=>t.games.filter(m=>String(m.Jornada)===j).reduce((s,m)=>s+m.gf,0)),gc=rounds.map(j=>t.games.filter(m=>String(m.Jornada)===j).reduce((s,m)=>s+m.gc,0));
 $('#profileContent').innerHTML=`<button class="back-button" data-back="teams">← Volver a clubes</button><div class="profile-top"><div class="eyebrow">PERFIL DE CLUB</div><h2>${esc(t.name)}</h2><p>${t.played} partidos · ${roster.length} jugadores vinculados</p><div class="profile-kpis">${kpi('PJ',t.played)}${kpi('Victorias',t.w)}${kpi('Empates',t.d)}${kpi('Derrotas',t.l)}${kpi('GF',t.gf)}${kpi('GC',t.gc)}${kpi('GF/90',(t.gf90).toFixed(2))}${kpi('GC/90',(t.gc90).toFixed(2))}${kpi('Amarillas',t.yellow)}${kpi('Rojas',t.red)}</div></div><div class="profile-grid"><article class="panel"><h3>Goles a favor y en contra por jornada</h3><div class="chart-box"><canvas id="clubRounds"></canvas></div></article><article class="panel"><h3>Goles por tramo de partido</h3><div class="chart-box"><canvas id="clubBins"></canvas></div></article><article class="panel"><h3>Tarjetas por tramo</h3><div class="chart-box"><canvas id="clubCards"></canvas></div></article><article class="panel"><h3>Ranking interno · Goleadores</h3>${table(['Jugador','PJ','Min.','Goles','G/90','🟨','🟥'],roster.map(p=>[playerBtn(p),p.apps,p.minutes,p.goals,p.g90.toFixed(2),p.yellow,p.red]))}</article></div><article class="panel"><h3>Plantilla y estadísticas</h3>${table(['Jugador','PJ','Titular','Minutos','Goles','G/part.','G/90','Amarillas','Rojas'],roster.map(p=>[playerBtn(p),p.apps,p.starts,p.minutes,p.goals,p.gpm.toFixed(2),p.g90.toFixed(2),p.yellow,p.red]))}</article><article class="panel"><h3>Partidos del club</h3>${table(['Jornada','Condición','Rival','Resultado','GF','GC','Ficha'],t.games.map(m=>[m.Jornada,m.home?'Local':'Visitante',teamBtn(m.home?m.Visitante:m.Local),m.Resultado, m.gf,m.gc,matchBtn(m)]))}</article>`;
 chart('clubRounds','line',rounds,[{label:'Goles a favor',data:gf,borderColor:'#208d79',tension:.25},{label:'Goles en contra',data:gc,borderColor:'#3156a8',tension:.25}]);chart('clubBins','bar',bins.map(x=>x[0]),[{label:'Goles',data:byBins(isGoal),backgroundColor:'#e34242'}]);chart('clubCards','bar',bins.map(x=>x[0]),[{label:'Amarillas',data:byBins(isYellow),backgroundColor:'#e8ce39'},{label:'Rojas',data:byBins(isRed),backgroundColor:'#d94c55'}]);
}

function renderPlayer(id){
 const wanted=cleanId(id);
 let p=DATA.playerMap?.get(wanted);
 if(!p) p=DATA.players.find(x=>cleanId(x.id)===wanted);
 if(!p){
  $('#profileContent').innerHTML=`<button class="back-button" data-back="players">← Volver a jugadores</button><article class="panel"><h3>No se encuentra el jugador</h3><p>El identificador ${esc(wanted)} no coincide con ningún registro de alineaciones.</p></article>`;
  return;
 }
 destroyCharts();
 const apps=[...p.appearances].sort((a,b)=>n(a.Jornada)-n(b.Jornada));
 const matchById=new Map(DATA.matches.map(m=>[matchKey(m),m]));
 const ev=[...p.events].sort((a,b)=>n(a.Minuto)-n(b.Minuto));
 const rounds=[...new Set(apps.map(a=>String(a.Jornada)))].sort((a,b)=>n(a)-n(b));
 const minutesByRound=rounds.map(j=>apps.filter(a=>String(a.Jornada)===j).reduce((s,a)=>s+n(a.Minutos),0));
 const goalsByRound=rounds.map(j=>ev.filter(e=>String(e.Jornada)===j&&isGoal(e)&&!isOwn(e)).length);
 const cardsByRound=rounds.map(j=>ev.filter(e=>String(e.Jornada)===j&&isCard(e)).length);
 const ranges=[['00–15',0,15],['16–30',16,30],['31–45+',31,50],['46–60',46,60],['61–75',61,75],['76–90+',76,130]];
 const goalsByRange=ranges.map(([l,a,b])=>ev.filter(e=>n(e.Minuto)>=a&&n(e.Minuto)<=b&&isGoal(e)&&!isOwn(e)).length);
 const cardsByRange=ranges.map(([l,a,b])=>ev.filter(e=>n(e.Minuto)>=a&&n(e.Minuto)<=b&&isCard(e)).length);
 const starts=apps.filter(a=>['si','sí','true','1','titular'].includes(norm(a.Titular))).length;
 const subs=apps.length-starts, avgMin=apps.length?p.minutes/apps.length:0;
 const goalEvents=ev.filter(e=>isGoal(e)&&!isOwn(e));
 const yellowEvents=ev.filter(isYellow), redEvents=ev.filter(isRed);
 const team=DATA.teams.find(t=>norm(t.name)===norm(p.team));
 const playerRank=[...DATA.players].sort((a,b)=>b.g90-a.g90).findIndex(x=>cleanId(x.id)===wanted)+1;
 const playerPercentile=p.pctG90??pct(DATA.players.map(x=>x.g90),p.g90);
 const statRows=[
  ['Partidos',p.apps],['Titularidades',starts],['Suplencias',subs],['Minutos',p.minutes],
  ['Media de minutos',avgMin.toFixed(1)],['Goles',goalEvents.length],['Goles/partido',(p.apps?goalEvents.length/p.apps:0).toFixed(2)],
  ['Goles/90',(p.minutes?goalEvents.length*90/p.minutes:0).toFixed(2)],['Amarillas',yellowEvents.length],['Rojas',redEvents.length]
 ];
 const appearanceRows=apps.map(a=>{
  const mid=cleanId(a.Match_ID),m=matchById.get(mid),matchEvents=ev.filter(e=>cleanId(e.Match_ID)===mid);
  return [esc(a.Jornada),m?matchBtn(m):'—',teamBtn(a.Equipo||p.team),esc(a.Titular||'—'),n(a.Minutos),
   matchEvents.filter(e=>isGoal(e)&&!isOwn(e)).length,matchEvents.filter(isYellow).length,matchEvents.filter(isRed).length];
 });
 const eventRows=ev.map(e=>{
  const m=matchById.get(cleanId(e.Match_ID));
  return [`${esc(e.Minuto??'?')}'`,esc(e.Evento||'Evento'),esc(e.Detalle||'—'),esc(e.Jornada??'—'),m?matchBtn(m):'—'];
 });
 $('#profileContent').innerHTML=`
 <button class="back-button" data-back="players">← Volver a jugadores</button>
 <div class="profile-top">
  <div class="eyebrow">PERFIL INDIVIDUAL · ${esc(p.team)}</div>
  <h2>${esc(p.name)}</h2>
  <p>${team?teamBtn(team.name):esc(p.team)} · ${p.age?`Año de nacimiento ${esc(p.age)}`:'Año de nacimiento no disponible'} ${p.profile?`· <a href="${esc(p.profile)}" target="_blank" rel="noopener">Ficha en La Preferente ↗</a>`:''}</p>
  <div class="profile-kpis">
   ${kpi('Partidos',p.apps)}${kpi('Titularidades',starts)}${kpi('Minutos',p.minutes)}${kpi('Goles',goalEvents.length)}
   ${kpi('Goles/90',(p.minutes?goalEvents.length*90/p.minutes:0).toFixed(2))}${kpi('Goles/partido',(p.apps?goalEvents.length/p.apps:0).toFixed(2))}
   ${kpi('Amarillas',yellowEvents.length)}${kpi('Rojas',redEvents.length)}
  </div>
 </div>
 <div class="profile-grid">
  <article class="panel"><h3>Evolución de minutos por jornada</h3><div class="chart-box"><canvas id="playerMinutes"></canvas></div></article>
  <article class="panel"><h3>Goles por jornada</h3><div class="chart-box"><canvas id="playerGoals"></canvas></div></article>
  <article class="panel"><h3>Tarjetas por jornada</h3><div class="chart-box"><canvas id="playerCards"></canvas></div></article>
  <article class="panel"><h3>Producción por tramo de partido</h3><div class="chart-box"><canvas id="playerRanges"></canvas></div></article>
 </div>
 <div class="profile-grid">
  <article class="panel"><h3>Indicadores de rendimiento</h3>${table(['Indicador','Valor'],statRows.map(x=>[x[0],x[1]]))}</article>
  <article class="panel"><h3>Percentil de goles/90</h3><div class="percentile-big">P${playerPercentile}</div><p>Posición aproximada: ${playerRank>0?`${playerRank}.º de ${DATA.players.length}`:'—'} jugadores registrados. El percentil se calcula respecto a los futbolistas con datos disponibles.</p><p>Media de minutos por aparición: <b>${avgMin.toFixed(1)}</b></p></article>
 </div>
 <article class="panel"><h3>Historial de actuaciones</h3>${table(['Jornada','Partido','Equipo','Titular','Minutos','Goles','🟨','🟥'],appearanceRows)}</article>
 <article class="panel"><h3>Eventos individuales</h3>${table(['Minuto','Evento','Detalle','Jornada','Partido'],eventRows)}</article>`;
 chart('playerMinutes','bar',rounds,[{label:'Minutos',data:minutesByRound,backgroundColor:'#2985bd'}]);
 chart('playerGoals','line',rounds,[{label:'Goles',data:goalsByRound,borderColor:'#1f9a80',backgroundColor:'rgba(31,154,128,.12)',fill:true,tension:.25}]);
 chart('playerCards','bar',rounds,[{label:'Amarillas',data:rounds.map(j=>ev.filter(e=>String(e.Jornada)===j&&isYellow(e)).length),backgroundColor:'#e5c83b'},{label:'Rojas',data:rounds.map(j=>ev.filter(e=>String(e.Jornada)===j&&isRed(e)).length),backgroundColor:'#d94c55'}]);
 chart('playerRanges','bar',ranges.map(x=>x[0]),[{label:'Goles',data:goalsByRange,backgroundColor:'#1f9a80'},{label:'Tarjetas',data:cardsByRange,backgroundColor:'#e5a43b'}]);
}

function renderMatch(id){const m=DATA.matches.find(x=>matchKey(x)===String(id));if(!m){$('#profileContent').innerHTML='<p>No se encuentra el partido.</p>';return}destroyCharts();const lineups=DB.lineups.filter(l=>String(l.Match_ID)===String(id)),events=[...m.events].sort((a,b)=>n(a.Minuto)-n(b.Minuto));const lineup=team=>lineups.filter(l=>norm(l.Equipo)===norm(team)).sort((a,b)=>n(b.Minutos)-n(a.Minutos)).map(l=>{const p=DATA.playerMap.get(playerKey(l)),pe=events.filter(e=>eventPlayerKey(e)===playerKey(l));return [p?playerBtn(p):esc(`${l.Nombre||''} ${l.Apellidos||''}`),esc(l.Titular),n(l.Minutos),pe.filter(e=>isGoal(e)&&!isOwn(e)).length,pe.filter(isYellow).length,pe.filter(isRed).length]});
 $('#profileContent').innerHTML=`<button class="back-button" data-back="matches">← Volver a partidos</button><div class="profile-top"><div class="eyebrow">FICHA INTERNA · JORNADA ${esc(m.Jornada)}</div><div class="match-scoreboard"><div>${teamBtn(m.Local)}</div><strong>${esc(m.Resultado||'VS')}</strong><div>${teamBtn(m.Visitante)}</div></div><p>${esc(m.Fecha||'')}${m.Estadio?' · '+esc(m.Estadio):''}${m['Árbitro']?' · Árbitro '+esc(m['Árbitro']):''}</p><div class="profile-kpis">${kpi('Goles',m.goals)}${kpi('Tarjetas',m.cards)}${kpi('Jugadores alineados',lineups.length)}${kpi('Eventos',events.length)}</div>${m.Enlace?`<a href="${esc(m.Enlace)}" target="_blank" rel="noopener">Abrir ficha original en La Preferente ↗</a>`:''}</div><div class="profile-grid"><article class="panel"><h3>${esc(m.Local)} · Alineación</h3>${table(['Jugador','Titular','Min.','Goles','🟨','🟥'],lineup(m.Local))}</article><article class="panel"><h3>${esc(m.Visitante)} · Alineación</h3>${table(['Jugador','Titular','Min.','Goles','🟨','🟥'],lineup(m.Visitante))}</article></div><article class="panel"><h3>Cronología del encuentro</h3><div class="timeline">${events.length?events.map(e=>{const p=DATA.playerMap.get(eventPlayerKey(e));return `<div class="timeline-item"><b>${eventMinute(e)}</b><div><strong>${isGoal(e)?'⚽ ':isYellow(e)?'🟨 ':isRed(e)?'🟥 ':''}${esc(e.Evento)}</strong><p>${p?playerBtn(p):esc(e.Jugador||'Jugador no identificado')} · ${teamBtn(e.Equipo||'')}</p></div></div>`}).join(''):'No hay eventos registrados para este partido.'}</div></article>`;
}
function openProfile(kind,id){if(!id)return;destroyCharts();if(kind==='team')renderClub(id);else if(kind==='player')renderPlayer(id);else if(kind==='match')renderMatch(id);else return;$$('.view').forEach(v=>v.classList.add('hidden'));$('#view-profile').classList.remove('hidden');$$('.nav').forEach(b=>b.classList.remove('active'));$('#pageTitle').textContent=kind==='team'?'Perfil de club':kind==='player'?'Perfil de jugador':'Ficha de partido';$('#pageSub').textContent='Datos, rendimiento y relaciones de la competición.';window.scrollTo({top:0,behavior:'smooth'})}
function showView(v){destroyCharts();$$('.view').forEach(x=>x.classList.add('hidden'));const target=$('#view-'+v);if(target)target.classList.remove('hidden');$$('.nav').forEach(x=>x.classList.toggle('active',x.dataset.view===v));const titles={overview:['Resumen general','Visión global de la competición y sus tendencias.'],players:['Análisis de jugadores','Filtra, compara y detecta perfiles de rendimiento.'],teams:['Análisis de equipos','Producción ofensiva, concesión y disciplina.'],matches:['Partidos','Consulta los encuentros y accede a sus fichas.'],rankings:['Rankings','Clasificaciones estadísticas de jugadores y clubes.'],compare:['Comparador','Compara perfiles individuales y colectivos.'],reports:['Informes','Construye y exporta informes personalizados.']};if(titles[v]){$('#pageTitle').textContent=titles[v][0];$('#pageSub').textContent=titles[v][1]}if(v==='rankings')renderRankings();if(v==='compare')renderCompare()}
function renderRankings(){const type=$('#rankType')?.value||'playerGoals',venue=$('#rankVenue')?.value||'all',team=norm($('#rankTeam')?.value),limit=n($('#rankLimit')?.value)||20;let rows=[];if(type.startsWith('player')){rows=DATA.players.map(p=>playerStatsVenue(p,venue)).filter(p=>!team||norm(p.team)===team).map(p=>({...p,label:p.name,sub:p.team,value:type==='playerGoals'?p.goals:type==='playerG90'?p.g90:type==='playerMinutes'?p.minutes:type==='playerYellow'?p.yellow:p.red,unit:type==='playerG90'?'goles/90':type==='playerMinutes'?'min':'total'}))}else{rows=DATA.teams.map(t=>{const games=venueGames(t.games,venue),played=games.length,gf=games.reduce((s,m)=>s+m.gf,0),gc=games.reduce((s,m)=>s+m.gc,0);const ids=new Set(games.map(m=>matchKey(m)));const events=DB.events.filter(e=>ids.has(String(e.Match_ID))&&norm(e.Equipo)===norm(t.name));return {...t,played,gf,gc,gf90:played?gf/played:0,gc90:played?gc/played:0,yellow:events.filter(isYellow).length,red:events.filter(isRed).length}}).map(t=>({...t,label:t.name,sub:`${t.played} partidos`,value:type==='teamGC90'?t.gc90:type==='teamGF90'?t.gf90:type==='teamYellow'?t.yellow:t.red,unit:type.includes('90')?'goles/partido':'total'}))}rows.sort((a,b)=>b.value-a.value);const top=rows.slice(0,limit);$('#rankMeta').textContent=`${top.length} resultados · ${venue==='all'?'local y visitante':venue==='home'?'solo local':'solo visitante'}`;$('#rankTable').innerHTML=table(['#','Nombre','Equipo / muestra','Valor','Percentil'],top.map((x,i)=>[i+1,profileBtn(type.startsWith('player')?'player':'team',type.startsWith('player')?x.id:x.name,x.label),esc(x.sub),x.value.toFixed?x.value.toFixed(2):x.value,`P${pct(rows.map(z=>z.value),x.value)}`]));if($('#rankChart')){destroyCharts();chart('rankChart','bar',top.map(x=>x.label),[{label:$('#rankType').selectedOptions[0]?.text||'Ranking',data:top.map(x=>x.value),backgroundColor:'#2788bd'}],{indexAxis:'y',plugins:{legend:{display:false}}})}}
function renderCompare(){const mode=$('#compareMode')?.value||'players';const a=mode==='players'?DATA.players.find(p=>p.id===$('#playerCompareA')?.value):DATA.teams.find(t=>t.name===$('#teamCompareA')?.value);const b=mode==='players'?DATA.players.find(p=>p.id===$('#playerCompareB')?.value):DATA.teams.find(t=>t.name===$('#teamCompareB')?.value);destroyCharts();if(!a||!b){$('#compareContent').innerHTML='<p class="muted">Selecciona dos '+(mode==='players'?'jugadores':'clubes')+' para generar la comparación.</p>';return}let metrics,labels;if(mode==='players'){metrics=[['Goles',a.goals,b.goals],['Goles/90',a.g90,b.g90],['Goles/partido',a.gpm,b.gpm],['Minutos',a.minutes,b.minutes],['Amarillas',a.yellow,b.yellow],['Rojas',a.red,b.red]]}else{metrics=[['GF/partido',a.gfpg,b.gfpg],['GC/partido',a.gcpg,b.gcpg],['Victorias',a.w,b.w],['GF',a.gf,b.gf],['GC',a.gc,b.gc],['Amarillas',a.yellow,b.yellow]]}labels=metrics.map(x=>x[0]);$('#compareContent').innerHTML=`<div class="compare-kpis">${kpi(a.name||a.name,a.name||a.name)}${kpi(b.name||b.name,b.name||b.name)}</div><article class="panel"><h3>Comparación por indicadores</h3><div class="chart-box tall"><canvas id="compareRadar"></canvas></div></article>${table(['Indicador',esc(a.name),esc(b.name)],metrics.map(x=>[x[0],x[1].toFixed?x[1].toFixed(2):x[1],x[2].toFixed?x[2].toFixed(2):x[2]]))}`;const maxByMetric=metrics.map(x=>Math.max(1,Math.abs(x[1]),Math.abs(x[2])));chart('compareRadar','radar',labels,[{label:a.name,data:metrics.map((x,i)=>Math.round(Math.max(0,x[1])/maxByMetric[i]*100)),backgroundColor:'rgba(31,141,121,.15)',borderColor:'#1f8d79'},{label:b.name,data:metrics.map((x,i)=>Math.round(Math.max(0,x[2])/maxByMetric[i]*100)),backgroundColor:'rgba(49,86,168,.15)',borderColor:'#3156a8'}],{scales:{r:{beginAtZero:true,max:100,ticks:{stepSize:20}}}})}
function renderAll(){renderOverview();renderPlayers();renderTeams();renderMatches();renderReports()}
function renderReports(){if(!$('#reportList'))return;$('#reportList').innerHTML=reports.length?reports.map((r,i)=>`<div class="report-item"><div><b>${esc(r.title)}</b><small>${r.rows.length} registros · ${new Date(r.date).toLocaleString('es-ES')}</small></div><div class="report-actions"><button onclick="exportReport(${i},'pdf')">PDF ↓</button><button onclick="exportReport(${i},'xlsx')">Excel ↓</button></div></div>`).join(''):'<div class="panel">Todavía no hay informes.</div>'}
function createReport(){const type=$('#reportType').value,team=norm($('#reportTeam').value),player=norm($('#reportPlayer').value);let rows=[];if(type==='players')rows=DATA.players.filter(p=>(!team||norm(p.team)===team)&&(!player||norm(p.name).includes(player))).map(p=>({Jugador:p.name,Equipo:p.team,Partidos:p.apps,Minutos:p.minutes,Goles:p.goals,'Goles/90':p.g90.toFixed(2),Amarillas:p.yellow,Rojas:p.red}));else if(type==='teams')rows=DATA.teams.filter(t=>!team||norm(t.name)===team).map(t=>({Club:t.name,Partidos:t.played,GF:t.gf,GC:t.gc,'GF/partido':t.gfpg.toFixed(2),'GC/partido':t.gcpg.toFixed(2)}));else rows=DATA.matches.map(m=>({Jornada:m.Jornada,Fecha:m.Fecha,Local:m.Local,Visitante:m.Visitante,Resultado:m.Resultado,Goles:m.goals,Tarjetas:m.cards}));if(!rows.length){toast('No hay datos para ese informe');return}reports.unshift({title:$('#reportTitle').value||'Informe RCL',rows,date:new Date().toISOString()});renderReports();$('#reportDialog').close();showView('reports')}
function exportReport(i,fmt){const r=reports[i];if(!r)return;if(fmt==='xlsx'){const ws=XLSX.utils.json_to_sheet(r.rows),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Informe');XLSX.writeFile(wb,`${safeName(r.title)}.xlsx`)}else{const {jsPDF}=window.jspdf,doc=new jsPDF({orientation:'landscape'}),keys=Object.keys(r.rows[0]);doc.text(r.title,14,18);doc.autoTable({startY:25,head:[keys],body:r.rows.map(x=>keys.map(k=>String(x[k]??'')))});doc.save(`${safeName(r.title)}.pdf`)}}
function safeName(s){return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9-_]+/gi,'_')}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-profile-kind][data-profile-id]');
 if(b){
  e.preventDefault();e.stopPropagation();
  const kind=b.getAttribute('data-profile-kind'),id=b.getAttribute('data-profile-id');
  openProfile(kind,id);return;
 }
 const back=e.target.closest('[data-back]');
 if(back){e.preventDefault();showView(back.getAttribute('data-back'));}
});
window.RCL_openProfile=openProfile;
$$('.nav').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
['#playerSearch','#playerTeam','#minGoals','#minMinutes','#minG90','#playerVenue'].forEach(s=>$(s)?.addEventListener('input',renderPlayers));
$('#clearPlayerFilters')?.addEventListener('click',()=>{['#playerSearch','#minGoals','#minMinutes','#minG90'].forEach(s=>$(s).value='');$('#playerTeam').value='';$('#playerVenue').value='all';renderPlayers()});
['#teamSearch','#teamGoals','#teamConceded','#teamVenue'].forEach(s=>$(s)?.addEventListener('input',renderTeams));
['#matchSearch','#matchRound','#matchTeam','#matchVenue'].forEach(s=>$(s)?.addEventListener('input',renderMatches));
['#rankType','#rankVenue','#rankTeam','#rankLimit'].forEach(s=>$(s)?.addEventListener('change',renderRankings));
$('#compareMode')?.addEventListener('change',()=>{const p=$('#playerCompareControls'),t=$('#teamCompareControls');if(p)p.classList.toggle('hidden',$('#compareMode').value!=='players');if(t)t.classList.toggle('hidden',$('#compareMode').value!=='teams');renderCompare()});
['#playerCompareA','#playerCompareB','#teamCompareA','#teamCompareB'].forEach(s=>$(s)?.addEventListener('change',renderCompare));
$('#retryBtn')?.addEventListener('click',connect);$('#refreshBtn')?.addEventListener('click',connect);
$('#newReport')?.addEventListener('click',()=>$('#reportDialog').showModal());$('#newReport2')?.addEventListener('click',()=>$('#reportDialog').showModal());
$('#generateReport')?.addEventListener('click',e=>{e.preventDefault();createReport()});
window.exportReport=exportReport;
renderAll();setStatus(false,'Conectando…','Cargando datos de la competición…');connect();
