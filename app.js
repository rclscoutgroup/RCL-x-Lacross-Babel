
const API_URL='https://script.google.com/macros/s/AKfycbzeAEkN4SwHLcBqZPleM2bfk6eh-EseMNeHH71WDz1EuVpB9fo4vJfu_GRiH_2Qo1m_gQ/exec';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const num=v=>{const x=Number(String(v??'').replace(',','.'));return Number.isFinite(x)?x:0};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let DB={matches:[],lineups:[],events:[],calendar:[]};
let D={players:[],teams:[],matches:[],playerMap:new Map()};
let charts=[],reports=[];
function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2800)}
function status(ok,label,msg=''){ $('#statusDot').style.background=ok?'#42c69c':'#e6a84b';$('#statusText').textContent=label;$('#connectionBanner').style.display=ok?'none':'flex';if(!ok){$('#connectionTitle').textContent=label==='Conectando…'?'Conectando con Google Sheets':'No se han podido cargar los datos';$('#connectionMessage').textContent=msg||'Comprueba el endpoint de Apps Script y vuelve a intentarlo.'}}
function jsonp(url){return new Promise((resolve,reject)=>{const cb='rcl_'+Date.now()+'_'+Math.floor(Math.random()*1e6),script=document.createElement('script'),timer=setTimeout(()=>{clean();reject(new Error('Tiempo de espera agotado al consultar Apps Script'))},45000);function clean(){clearTimeout(timer);delete window[cb];script.remove()}window[cb]=data=>{clean();resolve(data)};script.onerror=()=>{clean();reject(new Error('Apps Script no respondió. Comprueba permisos y despliegue.'))};script.src=url+'&callback='+cb+'&_='+Date.now();document.body.appendChild(script)})}
async function connect(){status(false,'Conectando…','Solicitando los datos de Google Sheets…');try{const r=await jsonp(API_URL+'?action=data');if(!r||!r.ok)throw new Error(r?.error||'Respuesta inválida de Apps Script');loadData(r.data)}catch(e){status(false,'Error de conexión',e.message);toast(e.message)}}
function isGoal(e){return norm(e.Evento).includes('gol')}
function ownGoal(e){return norm(e.Evento).includes('propia')}
function yellow(e){return norm(e.Evento).includes('amarilla')}
function red(e){return norm(e.Evento).includes('roja')}
function card(e){return yellow(e)||red(e)}
function score(s){const m=String(s||'').match(/(\d+)\s*-\s*(\d+)/);return m?[+m[1],+m[2]]:null}
function pct(a,v){return a.length?Math.round(a.filter(x=>x<=v).length/a.length*100):0}
function teamNames(){return [...new Set(DB.matches.flatMap(m=>[m.Local,m.Visitante]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'))}
function loadData(raw){DB={matches:raw.Partidos||[],lineups:raw.Alineaciones||[],events:raw.Eventos||[],calendar:raw.Calendario||[]};buildData();fillFilters();renderAll();status(true,`Conectado · ${DB.matches.length} partidos`);toast('Datos de competición actualizados')}
function buildData(){
 const byMatch=new Map(DB.matches.map(m=>[String(m.Match_ID),m])), pm=new Map();
 DB.lineups.forEach(l=>{const id=String(l.ID_Jugador||`${l.Nombre} ${l.Apellidos}`);if(!pm.has(id))pm.set(id,{id,name:`${l.Nombre||''} ${l.Apellidos||''}`.trim(),team:l.Equipo||'',birth:l['Año Nac.']||'',profile:l['Enlace Perfil']||'',apps:0,starts:0,minutes:0,goals:0,yellow:0,red:0,appearances:[]});const p=pm.get(id);p.apps++;p.minutes+=num(l.Minutos);if(['si','sí','true','1'].includes(norm(l.Titular)))p.starts++;p.appearances.push({...l,match:byMatch.get(String(l.Match_ID))})});
 DB.events.forEach(e=>{const p=pm.get(String(e.ID_Jugador||''));if(!p)return;if(isGoal(e)&&!ownGoal(e))p.goals++;if(yellow(e))p.yellow++;if(red(e))p.red++});
 const players=[...pm.values()].map(p=>({...p,gpm:p.apps?p.goals/p.apps:0,g90:p.minutes?p.goals*90/p.minutes:0}));const g90s=players.map(p=>p.g90);players.forEach(p=>p.percentile=pct(g90s,p.g90));
 const teams=teamNames().map(name=>{let played=0,w=0,d=0,l=0,gf=0,gc=0;const games=[];DB.matches.forEach(m=>{const sc=score(m.Resultado);if(!sc)return;const h=norm(m.Local)===norm(name),a=norm(m.Visitante)===norm(name);if(!h&&!a)return;const f=h?sc[0]:sc[1],c=h?sc[1]:sc[0];played++;gf+=f;gc+=c;if(f>c)w++;else if(f===c)d++;else l++;games.push({...m,gf:f,gc:c,home:h,score:sc})});const events=DB.events.filter(e=>norm(e.Equipo)===norm(name));const roster=players.filter(p=>norm(p.team)===norm(name));return {name,played,w,d,l,gf,gc,diff:gf-gc,gfpg:played?gf/played:0,gcpg:played?gc/played:0,events,players:roster,games,yellow:events.filter(yellow).length,red:events.filter(red).length}});
 const matches=DB.matches.map(m=>{const events=DB.events.filter(e=>String(e.Match_ID)===String(m.Match_ID));return {...m,events,goals:events.filter(isGoal).length,cards:events.filter(card).length,score:score(m.Resultado)}});
 D={players,teams,matches,playerMap:pm};
}
function fillFilters(){const opts=teamNames().map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join('');if($('#playerTeam'))$('#playerTeam').innerHTML='<option value="">Todos los equipos</option>'+opts;if($('#reportTeam'))$('#reportTeam').innerHTML='<option value="">Todos los equipos</option>'+opts;if($('#matchTeam'))$('#matchTeam').innerHTML='<option value="">Cualquier equipo</option>'+opts;const rounds=[...new Set(DB.matches.map(m=>m.Jornada).filter(Boolean))].sort((a,b)=>num(a)-num(b));if($('#matchRound'))$('#matchRound').innerHTML='<option value="">Todas las jornadas</option>'+rounds.map(r=>`<option>${esc(r)}</option>`).join('')}
function destroyCharts(){charts.forEach(c=>c.destroy());charts=[]}
function makeChart(id,type,labels,datasets){const el=$('#'+id);if(!el||!window.Chart)return;charts.push(new Chart(el,{type,data:{labels,datasets},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:datasets.length>1,position:'bottom'}},scales:{y:{beginAtZero:true}}}}))}
function bins(events,filter=()=>true){const ranges=[['00–15',0,15],['16–30',16,30],['31–45+',31,50],['46–60',46,60],['61–75',61,75],['76–90+',76,130]];return ranges.map(([label,a,b])=>({label,value:events.filter(e=>num(e.Minuto)>=a&&num(e.Minuto)<=b&&filter(e)).length}))}
function bars(el,values){const max=Math.max(1,...values.map(x=>x.value));el.innerHTML=values.map(x=>`<div class="bar-row"><span>${esc(x.label)}</span><div class="bar-track"><div class="bar-fill" style="width:${x.value/max*100}%"></div></div><b>${x.value}</b></div>`).join('')}
function table(headers,rows){return `<div class="table-wrap"><table><thead><tr>${headers.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(r=>`<tr>${r.map(x=>`<td>${x??'—'}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${headers.length}">Sin datos disponibles</td></tr>`}</tbody></table></div>`}
function kpi(label,value,sub=''){return `<div class="kpi"><div class="label">${label}</div><strong>${value}</strong><small>${sub}</small></div>`}
const teamBtn=t=>`<button type="button" class="link-button" data-profile-type="team" data-profile-id="${esc(t)}">${esc(t)}</button>`;
const playerBtn=p=>`<button type="button" class="link-button" data-profile-type="player" data-profile-id="${esc(p.id)}">${esc(p.name)}</button>`;
const matchBtn=m=>m?`<button type="button" class="link-button" data-profile-type="match" data-profile-id="${esc(m.Match_ID)}">${esc(m.Local)} – ${esc(m.Visitante)}</button>`:'—';
function renderOverview(){const goals=DB.events.filter(isGoal),cards=DB.events.filter(card);$('#overviewKpis').innerHTML=[kpi('Partidos',D.matches.filter(m=>m.score).length),kpi('Clubes',D.teams.length),kpi('Jugadores',D.players.length),kpi('Goles y tarjetas',`${goals.length} / ${cards.length}`)].join('');bars($('#goalTimeline'),bins(goals));bars($('#cardTimeline'),bins(cards));$('#topTeams').innerHTML=table(['Club','PJ','PG','PE','PP','GF','GC','GF/partido'],[...D.teams].sort((a,b)=>b.gfpg-a.gfpg).slice(0,8).map(t=>[teamBtn(t.name),t.played,t.w,t.d,t.l,t.gf,t.gc,t.gfpg.toFixed(2)]))}

function venueMatch(match, venue, teamName){
 if(venue==='all')return true;
 if(!match)return false;
 const team=norm(teamName||'');
 if(!team)return venue==='home'?true:true;
 return venue==='home'?norm(match.Local)===team:norm(match.Visitante)===team;
}
function playerVenueStats(p,venue){
 const apps=p.appearances.filter(a=>{
  const m=a.match||DB.matches.find(x=>String(x.Match_ID)===String(a.Match_ID));
  if(venue==='all')return true;
  return venueMatch(m,venue,a.Equipo||p.team);
 });
 const ids=new Set(apps.map(a=>String(a.Match_ID)));
 const ev=DB.events.filter(e=>ids.has(String(e.Match_ID))&&String(e.ID_Jugador)===String(p.id));
 const goals=ev.filter(e=>isGoal(e)&&!ownGoal(e)).length;
 const yellowCards=ev.filter(yellow).length, redCards=ev.filter(red).length;
 const minutes=apps.reduce((s,a)=>s+num(a.Minutos),0);
 return {...p,apps:apps.length,starts:apps.filter(a=>['si','sí','true','1'].includes(norm(a.Titular))).length,minutes,goals,yellow:yellowCards,red:redCards,gpm:apps.length?goals/apps.length:0,g90:minutes?goals*90/minutes:0};
}
function teamVenueStats(t,venue){
 const games=t.games.filter(m=>venue==='all'||(venue==='home'?m.home:!m.home));
 const played=games.length,gf=games.reduce((s,m)=>s+m.gf,0),gc=games.reduce((s,m)=>s+m.gc,0);
 return {...t,games,played,gf,gc,diff:gf-gc,w:games.filter(m=>m.gf>m.gc).length,d:games.filter(m=>m.gf===m.gc).length,l:games.filter(m=>m.gf<m.gc).length,gfpg:played?gf/played:0,gcpg:played?gc/played:0};
}
function renderPlayers(){
 const q=norm($('#playerSearch')?.value),team=norm($('#playerTeam')?.value),g=num($('#minGoals')?.value),mins=num($('#minMinutes')?.value),g90=num($('#minG90')?.value),venue=$('#playerVenue')?.value||'all';
 const all=D.players.map(p=>playerVenueStats(p,venue));
 const perc=all.map(p=>p.g90);
 const a=all.filter(p=>(!q||norm(p.name+' '+p.team).includes(q))&&(!team||norm(p.team)===team)&&p.goals>=g&&p.minutes>=mins&&p.g90>=g90).sort((x,y)=>y.goals-x.goals);
 $('#playerMeta').textContent=`${a.length} jugadores · ${venue==='home'?'actuaciones como local':venue==='away'?'actuaciones como visitante':'todas las actuaciones'}`;
 $('#playersTable tbody').innerHTML=a.map(p=>`<tr><td>${playerBtn(p)}</td><td>${teamBtn(p.team)}</td><td>${p.apps}</td><td>${p.minutes}</td><td>${p.goals}</td><td>${p.gpm.toFixed(2)}</td><td>${p.g90.toFixed(2)}</td><td><span class="pill">P${pct(perc,p.g90)}</span></td></tr>`).join('');
}
function renderTeams(){
 const q=norm($('#teamSearch')?.value),gf=num($('#teamGoals')?.value),gc=num($('#teamConceded')?.value),venue=$('#teamVenue')?.value||'all';
 const all=D.teams.map(t=>teamVenueStats(t,venue));
 const a=all.filter(t=>(!q||norm(t.name).includes(q))&&t.gf>=gf&&t.gc>=gc).sort((x,y)=>y.gf-x.gf);
 const percentiles=all.map(t=>t.gfpg);
 $('#teamMeta').textContent=`${a.length} clubes · ${venue==='home'?'solo partidos como local':venue==='away'?'solo partidos como visitante':'todos los partidos'}`;
 $('#teamsTable tbody').innerHTML=a.map(t=>`<tr><td>${teamBtn(t.name)}</td><td>${t.played}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td><td>${t.gf}</td><td>${t.gc}</td><td>${t.diff>0?'+':''}${t.diff}</td><td>${t.gfpg.toFixed(2)}</td><td>P${pct(percentiles,t.gfpg)}</td><td><button class="btn" data-profile-type="team" data-profile-id="${esc(t.name)}">Ver perfil →</button></td></tr>`).join('');
}
function renderMatches(){
 const q=norm($('#matchSearch')?.value),r=$('#matchRound')?.value,team=norm($('#matchTeam')?.value),venue=$('#matchVenue')?.value||'all';
 const a=D.matches.filter(m=>{
  const textOk=!q||norm(`${m.Local} ${m.Visitante} ${m.Resultado} ${m.Jornada}`).includes(q);
  const roundOk=!r||String(m.Jornada)===r;
  const teamOk=!team||norm(m.Local)===team||norm(m.Visitante)===team;
  const venueOk=!team||venue==='all'||(venue==='home'?norm(m.Local)===team:norm(m.Visitante)===team);
  return textOk&&roundOk&&teamOk&&venueOk;
 }).sort((x,y)=>num(y.Jornada)-num(x.Jornada));
 $('#matchMeta').textContent=`${a.length} partidos · ${team?(venue==='home'?'equipo seleccionado como local':venue==='away'?'equipo seleccionado como visitante':'equipo seleccionado'):'todos los equipos'}`;
 $('#matchesTable tbody').innerHTML=a.map(m=>`<tr><td>${esc(m.Jornada)}</td><td>${esc(m.Fecha)}</td><td>${matchBtn(m)}</td><td>${esc(m.Resultado)}</td><td>${m.goals}</td><td>${m.cards}</td><td>${m.Enlace?`<a href="${esc(m.Enlace)}" target="_blank" rel="noopener">La Preferente ↗</a>`:'—'}</td></tr>`).join('');
}
function renderClub(name){const t=D.teams.find(x=>norm(x.name)===norm(name));if(!t)return;destroyCharts();const labels=['00–15','16–30','31–45+','46–60','61–75','76–90+'];const goalBins=bins(t.events.filter(isGoal));const y=bins(t.events.filter(yellow)),r=bins(t.events.filter(red));const rounds=[...new Set(t.games.map(m=>String(m.Jornada)))];const gf=rounds.map(j=>t.games.filter(m=>String(m.Jornada)===j).reduce((s,m)=>s+m.gf,0)),gc=rounds.map(j=>t.games.filter(m=>String(m.Jornada)===j).reduce((s,m)=>s+m.gc,0));const roster=[...t.players].sort((a,b)=>b.goals-a.goals);
 $('#profileContent').innerHTML=`<button class="back-button" data-back="teams">← Volver a clubes</button><div class="profile-top"><div class="eyebrow">PERFIL DE CLUB</div><h2>${esc(t.name)}</h2><p>${t.played} partidos · ${roster.length} jugadores registrados</p><div class="profile-kpis">${kpi('PJ',t.played)}${kpi('Victorias',t.w)}${kpi('Empates',t.d)}${kpi('Derrotas',t.l)}${kpi('GF',t.gf)}${kpi('GC',t.gc)}${kpi('Amarillas',t.yellow)}${kpi('Rojas',t.red)}</div></div><div class="profile-grid"><article class="panel"><h3>Goles a favor y en contra por jornada</h3><div class="chart-box"><canvas id="clubRounds"></canvas></div></article><article class="panel"><h3>Goles por tramo de partido</h3><div class="chart-box"><canvas id="clubGoals"></canvas></div></article><article class="panel"><h3>Tarjetas por tramo</h3><div class="chart-box"><canvas id="clubCards"></canvas></div></article><article class="panel"><h3>Ranking interno de goleadores</h3>${table(['Jugador','PJ','Min.','Goles','G/90','🟨','🟥'],roster.map(p=>[playerBtn(p),p.apps,p.minutes,p.goals,p.g90.toFixed(2),p.yellow,p.red]))}</article></div><article class="panel"><h3>Plantilla completa y estadísticas</h3>${table(['Jugador','PJ','Titular','Minutos','Goles','G/part.','G/90','Amarillas','Rojas'],roster.map(p=>[playerBtn(p),p.apps,p.starts,p.minutes,p.goals,p.gpm.toFixed(2),p.g90.toFixed(2),p.yellow,p.red]))}</article><article class="panel"><h3>Historial de partidos</h3>${table(['Jornada','Condición','Rival','Resultado','GF','GC','Ficha'],t.games.sort((a,b)=>num(a.Jornada)-num(b.Jornada)).map(m=>[m.Jornada,m.home?'Local':'Visitante',teamBtn(m.home?m.Visitante:m.Local),m.Resultado,m.gf,m.gc,matchBtn(m,'Abrir partido →')]))}</article>`;
 makeChart('clubRounds','line',rounds,[{label:'GF',data:gf,borderColor:'#1f9a80',tension:.3},{label:'GC',data:gc,borderColor:'#3156a8',tension:.3}]);makeChart('clubGoals','bar',labels,[{label:'Goles',data:goalBins.map(x=>x.value),backgroundColor:'#e34242'}]);makeChart('clubCards','bar',labels,[{label:'Amarillas',data:y.map(x=>x.value),backgroundColor:'#e8ce39'},{label:'Rojas',data:r.map(x=>x.value),backgroundColor:'#d94c55'}])
}
function renderPlayer(id){const p=D.playerMap.get(String(id));if(!p)return;destroyCharts();const ev=DB.events.filter(e=>String(e.ID_Jugador)===String(id)).sort((a,b)=>num(a.Minuto)-num(b.Minuto));const apps=[...p.appearances].sort((a,b)=>num(a.Jornada)-num(b.Jornada));const rounds=[...new Set(apps.map(a=>String(a.Jornada)))],mins=rounds.map(j=>apps.filter(a=>String(a.Jornada)===j).reduce((s,a)=>s+num(a.Minutos),0)),goals=rounds.map(j=>ev.filter(e=>String(e.Jornada)===j&&isGoal(e)&&!ownGoal(e)).length);
 $('#profileContent').innerHTML=`<button class="back-button" data-back="players">← Volver a jugadores</button><div class="profile-top"><div class="eyebrow">PERFIL DE JUGADOR</div><h2>${esc(p.name)}</h2><p>${teamBtn(p.team)} · ${p.birth?'Año de nacimiento '+esc(p.birth):'Año de nacimiento no disponible'} ${p.profile?`· <a href="${esc(p.profile)}" target="_blank">La Preferente ↗</a>`:''}</p><div class="profile-kpis">${kpi('Partidos',p.apps)}${kpi('Titularidades',p.starts)}${kpi('Minutos',p.minutes)}${kpi('Goles',p.goals)}${kpi('Goles/90',p.g90.toFixed(2))}${kpi('Goles/partido',p.gpm.toFixed(2))}${kpi('Amarillas',p.yellow)}${kpi('Rojas',p.red)}</div></div><div class="profile-grid"><article class="panel"><h3>Minutos por jornada</h3><div class="chart-box"><canvas id="playerMinutes"></canvas></div></article><article class="panel"><h3>Goles por jornada</h3><div class="chart-box"><canvas id="playerGoals"></canvas></div></article><article class="panel"><h3>Eventos por tramo de minutos</h3><div class="chart-box"><canvas id="playerEvents"></canvas></div></article><article class="panel"><h3>Disciplina</h3><div class="profile-kpis">${kpi('Amarillas',p.yellow)}${kpi('Rojas',p.red)}</div></article></div><article class="panel"><h3>Historial de actuaciones</h3>${table(['Jornada','Partido','Equipo','Titular','Minutos','Goles','Tarjetas'],apps.map(a=>{const m=a.match||DB.matches.find(x=>String(x.Match_ID)===String(a.Match_ID)),pe=ev.filter(e=>String(e.Match_ID)===String(a.Match_ID));return [a.Jornada,m?matchBtn(m):'—',teamBtn(a.Equipo),esc(a.Titular),num(a.Minutos),pe.filter(e=>isGoal(e)&&!ownGoal(e)).length,pe.filter(card).length]}))}</article><article class="panel"><h3>Eventos individuales</h3>${table(['Minuto','Evento','Jornada','Partido'],ev.map(e=>[`${esc(e.Minuto)}'`,esc(e.Evento),e.Jornada,matchBtn(DB.matches.find(m=>String(m.Match_ID)===String(e.Match_ID))||{})]))}</article>`;
 makeChart('playerMinutes','bar',rounds,[{label:'Minutos',data:mins,backgroundColor:'#2985bd'}]);makeChart('playerGoals','line',rounds,[{label:'Goles',data:goals,borderColor:'#1f9a80',tension:.3}]);makeChart('playerEvents','bar',['00–15','16–30','31–45+','46–60','61–75','76–90+'],[{label:'Eventos',data:bins(ev).map(x=>x.value),backgroundColor:'#2b83bd'}])
}
function renderMatch(id){const m=DB.matches.find(x=>String(x.Match_ID)===String(id));if(!m)return;destroyCharts();const lineups=DB.lineups.filter(l=>String(l.Match_ID)===String(id)),ev=m.events.slice().sort((a,b)=>num(a.Minuto)-num(b.Minuto));const lineup=team=>lineups.filter(l=>norm(l.Equipo)===norm(team)).map(l=>{const p=D.playerMap.get(String(l.ID_Jugador)),pe=ev.filter(e=>String(e.ID_Jugador)===String(l.ID_Jugador));return [p?playerBtn(p):esc(`${l.Nombre||''} ${l.Apellidos||''}`),esc(l.Titular),num(l.Minutos),pe.filter(e=>isGoal(e)&&!ownGoal(e)).length,pe.filter(yellow).length,pe.filter(red).length]});
 $('#profileContent').innerHTML=`<button class="back-button" data-back="matches">← Volver a partidos</button><div class="profile-top match-profile-top"><div class="eyebrow">FICHA INTERNA · JORNADA ${esc(m.Jornada)}</div><div class="match-scoreboard"><div>${teamBtn(m.Local)}</div><strong>${esc(m.Resultado||'VS')}</strong><div>${teamBtn(m.Visitante)}</div></div><p>${esc(m.Fecha)} ${m.Estadio?'· '+esc(m.Estadio):''} ${m.Árbitro?'· Árbitro '+esc(m.Árbitro):''}</p><div class="profile-kpis">${kpi('Goles',ev.filter(isGoal).length)}${kpi('Tarjetas',ev.filter(card).length)}${kpi('Alineaciones',lineups.length)}${kpi('Eventos',ev.length)}</div>${m.Enlace?`<a href="${esc(m.Enlace)}" target="_blank" rel="noopener">Abrir ficha original en La Preferente ↗</a>`:''}</div><div class="profile-grid"><article class="panel"><h3>${esc(m.Local)} · Alineación</h3>${table(['Jugador','Titular','Min.','Goles','🟨','🟥'],lineup(m.Local))}</article><article class="panel"><h3>${esc(m.Visitante)} · Alineación</h3>${table(['Jugador','Titular','Min.','Goles','🟨','🟥'],lineup(m.Visitante))}</article></div><article class="panel"><h3>Cronología del encuentro</h3><div class="timeline">${ev.length?ev.map(e=>{const p=D.playerMap.get(String(e.ID_Jugador));return `<div class="timeline-item"><b class="timeline-minute">${esc(e.Minuto)}'</b><div class="timeline-event"><strong>${isGoal(e)?'⚽ ':yellow(e)?'🟨 ':red(e)?'🟥 ':''}${esc(e.Evento)}</strong><span>${p?playerBtn(p):esc(e.Jugador)} · ${teamBtn(e.Equipo)}</span>${e.Detalle?`<small>${esc(e.Detalle)}</small>`:''}</div></div>`}).join(''):'Sin eventos registrados.'}</div></article>`;
}
function openProfile(kind,id){
  const before=$('#profileContent').innerHTML;
  if(kind==='team')renderClub(id);
  if(kind==='player')renderPlayer(id);
  if(kind==='match')renderMatch(id);
  const title=kind==='team'?'Perfil de club':kind==='player'?'Perfil de jugador':'Ficha de partido';
  if($('#profileContent').innerHTML===before || !$('#profileContent').innerHTML.trim()){
    $('#profileContent').innerHTML=`<button class="back-button" data-back="${kind==='team'?'teams':kind==='player'?'players':'matches'}">← Volver</button><article class="panel"><h3>No se ha encontrado el registro</h3><p>No se pudo localizar el ${kind==='team'?'club':kind==='player'?'jugador':'partido'} con identificador <b>${esc(id)}</b>. Actualiza los datos e inténtalo de nuevo.</p></article>`;
  }
  $$('.view').forEach(v=>v.classList.add('hidden'));
  $('#view-profile').classList.remove('hidden');
  $$('.nav').forEach(b=>b.classList.remove('active'));
  $('#pageTitle').textContent=title;
  $('#pageSub').textContent='Estadísticas y datos vinculados de la competición.';
  window.scrollTo(0,0);
}
function showView(v){destroyCharts();$$('.view').forEach(x=>x.classList.add('hidden'));$('#view-'+v).classList.remove('hidden');$$('.nav').forEach(x=>x.classList.toggle('active',x.dataset.view===v));const titles={overview:['Resumen general','Visión global de la competición y sus tendencias.'],players:['Jugadores','Filtra y analiza los futbolistas.'],teams:['Clubes','Explora las plantillas y los perfiles de cada equipo.'],matches:['Partidos','Consulta los encuentros y sus fichas internas.'],reports:['Informes','Construye y exporta informes.']};$('#pageTitle').textContent=titles[v][0];$('#pageSub').textContent=titles[v][1]}
function renderReports(){$('#reportList').innerHTML=reports.length?reports.map((r,i)=>`<div class="report-item"><div><b>${esc(r.title)}</b><small>${r.rows.length} registros · ${new Date(r.date).toLocaleString('es-ES')}</small></div><div class="report-actions"><button onclick="exportReport(${i},'pdf')">PDF ↓</button><button onclick="exportReport(${i},'xlsx')">Excel ↓</button></div></div>`).join(''):'<div class="panel">Todavía no hay informes.</div>'}
function renderAll(){renderOverview();renderPlayers();renderTeams();renderMatches();renderReports()}
function createReport(){const type=$('#reportType').value,team=norm($('#reportTeam').value),player=norm($('#reportPlayer').value);let rows=[];if(type==='players')rows=D.players.filter(p=>(!team||norm(p.team)===team)&&(!player||norm(p.name).includes(player))).map(p=>({Jugador:p.name,Equipo:p.team,Partidos:p.apps,Minutos:p.minutes,Goles:p.goals,'Goles/90':p.g90.toFixed(2),Amarillas:p.yellow,Rojas:p.red}));else if(type==='teams')rows=D.teams.filter(t=>!team||norm(t.name)===team).map(t=>({Club:t.name,Partidos:t.played,Victorias:t.w,Empates:t.d,Derrotas:t.l,GF:t.gf,GC:t.gc,Amarillas:t.yellow,Rojas:t.red}));else rows=D.matches.filter(m=>!team||norm(m.Local)===team||norm(m.Visitante)===team).map(m=>({Jornada:m.Jornada,Fecha:m.Fecha,Local:m.Local,Visitante:m.Visitante,Resultado:m.Resultado,Goles:m.goals,Tarjetas:m.cards}));if(!rows.length){toast('No hay datos para ese informe');return}reports.unshift({title:$('#reportTitle').value||'Informe RCL',rows,date:new Date().toISOString()});renderReports();$('#reportDialog').close();showView('reports')}
function exportReport(i,fmt){const r=reports[i];if(fmt==='xlsx'){const ws=XLSX.utils.json_to_sheet(r.rows),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Informe');XLSX.writeFile(wb,'Informe_RCL.xlsx')}else{const {jsPDF}=window.jspdf,doc=new jsPDF({orientation:'landscape'}),keys=Object.keys(r.rows[0]);doc.text(r.title,14,18);doc.autoTable({startY:25,head:[keys],body:r.rows.map(x=>keys.map(k=>String(x[k]??'')))});doc.save('Informe_RCL.pdf')}}
$$('.nav').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
['#playerSearch','#playerTeam','#minGoals','#minMinutes','#minG90','#playerVenue'].forEach(s=>$(s)?.addEventListener('input',renderPlayers));
$('#clearPlayerFilters')?.addEventListener('click',()=>{['#playerSearch','#minGoals','#minMinutes','#minG90'].forEach(s=>$(s).value='');$('#playerTeam').value='';$('#playerVenue').value='all';renderPlayers()});
['#teamSearch','#teamGoals','#teamConceded','#teamVenue'].forEach(s=>$(s)?.addEventListener('input',renderTeams));
['#matchSearch','#matchRound','#matchTeam','#matchVenue'].forEach(s=>$(s)?.addEventListener('input',renderMatches));
document.addEventListener('click',e=>{
 const profile=e.target.closest('button[data-profile-type][data-profile-id]');
 const back=e.target.closest('[data-back]');
 if(profile){e.preventDefault();e.stopPropagation();openProfile(profile.dataset.profileType,profile.dataset.profileId);return;}
 if(back){e.preventDefault();showView(back.dataset.back);return;}
});
$('#retryBtn').onclick=connect;$('#refreshBtn').onclick=connect;$('#newReport').onclick=$('#newReport2').onclick=()=>$('#reportDialog').showModal();$('#generateReport').onclick=e=>{e.preventDefault();createReport()};
renderAll();status(false,'Conectando…','Cargando datos de la competición…');connect();
