/* RCL Impact Engine v1.0: cálculos on/off desde Partidos, Alineaciones y Eventos. */
(function(global){
 const period=()=>Number(global.RCL_MATCH_DURATION)||70;
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const num=v=>{const x=Number(String(v??'').replace(',','.'));return Number.isFinite(x)?x:0};
 const key=v=>String(v??'').trim().replace(/\.0$/,'');
 const pick=(o,names)=>{const wanted=names.map(norm);for(const [k,v] of Object.entries(o||{})){if(wanted.includes(norm(k))&&v!==''&&v!=null)return v;}return undefined;};
 const minute=v=>{if(v==null||v==='')return null;const m=String(v).trim().replace(/[’']/g,'').match(/^(\d+)(?:\s*\+\s*(\d+))?$/);if(m)return +m[1]+ +(m[2]||0);const x=Number(String(v).replace(',','.'));return Number.isFinite(x)?x:null;};
 const starter=l=>['si','sí','true','1','titular','starter'].includes(norm(pick(l,['Titular','Es titular','Titularidad','Rol'])));
 const points=(gf,gc)=>gf>gc?3:gf===gc?1:0;
 const isGoal=e=>norm(pick(e,['Evento','Tipo','Accion','Acción'])).includes('gol');
 const isOwn=e=>norm(pick(e,['Evento','Tipo','Accion','Acción','Detalle'])).includes('propia');
 const eventTeam=e=>String(pick(e,['Equipo','Equipo autor','Equipo del jugador','Club'])||'');
 const sideOf=(name,m)=>norm(name)===norm(m.Local)?'home':norm(name)===norm(m.Visitante)?'away':null;
 const scoringSide=(e,m)=>{let s=sideOf(eventTeam(e),m);if(!s)return null;return isOwn(e)?(s==='home'?'away':'home'):s;};
 const startOf=l=>minute(pick(l,['Entrada','Minuto entrada','Minuto de entrada','Min. entrada','Desde','Inicio','Minuto inicio','Entrada minuto','Minuto_Inicio']));
 const endOf=l=>minute(pick(l,['Salida','Minuto salida','Minuto de salida','Min. salida','Hasta','Fin','Minuto fin','Salida minuto','Minuto_Fin']));
 const durationOf=(m,ls,es)=>{const x=minute(pick(m,['Duracion','Duración','Duracion partido','Duración partido','Minutos partido','Tiempo total','Duracion_Minutos']));if(x>0)return {value:x,source:'duración del partido'};return {value:period(),source:`duración configurada (${period()} min)`};};
 function build(raw,data){
  const matches=raw.matches||[],lineups=raw.lineups||[],events=raw.events||[],playerBase=new Map((data.players||[]).map(p=>[key(p.id),p]));
  const playerStats=new Map(),matchRows=[],quality={matches:0,exactIntervals:0,estimatedIntervals:0,unusableMatches:0,mismatchMatches:0,notes:[]};
  const ensure=l=>{const id=key(pick(l,['ID_Jugador','ID Jugador','Id jugador']))||`${norm(pick(l,['Nombre']))}_${norm(pick(l,['Apellidos']))}_${norm(pick(l,['Equipo']))}`;let p=playerStats.get(id);if(!p){const b=playerBase.get(id)||{};p={id,name:b.name||`${pick(l,['Nombre'])||''} ${pick(l,['Apellidos'])||''}`.trim()||'Jugador sin nombre',team:b.team||pick(l,['Equipo'])||'',matches:0,starts:0,minutes:0,gf:0,gc:0,deltaPoints:0,onGF:0,onGC:0,onMinutes:0,onPointsEquivalent:0,offGF:0,offGC:0,offMinutes:0,offDeltaPoints:0,offPointsEquivalent:0,offByMatch:{},eligibleMinutes:0,eligibleByMatch:{},roleStats:{starter:{minutes:0,gf:0,gc:0,deltaPoints:0},substitute:{minutes:0,gf:0,gc:0,deltaPoints:0}},exactMatches:0,estimatedMatches:0,appearances:[]};playerStats.set(id,p);}return p;};
  for(const m of matches){const mid=key(m.Match_ID);if(!mid)continue;const ls=lineups.filter(l=>key(l.Match_ID)===mid),es=events.filter(e=>key(e.Match_ID)===mid);if(!ls.length)continue;quality.matches++;
   const duration=durationOf(m,ls,es);
   // El denominador de disponibilidad solo contempla futbolistas que aparecen en la alineación/convocatoria del partido.
   const eligibleSeen=new Set(); for(const l of ls){const ep=ensure(l);if(!eligibleSeen.has(ep.id)){eligibleSeen.add(ep.id);ep.eligibleByMatch[mid]=duration.value;ep.eligibleMinutes+=duration.value;}}
   const goals=es.filter(isGoal).map(e=>({minute:minute(pick(e,['Minuto','Min','Tiempo'])),side:scoringSide(e,m),raw:e})).filter(g=>g.minute!=null&&g.side).sort((a,b)=>a.minute-b.minute);
   const result=(String(m.Resultado||'').match(/(\d+)\s*[-–:]\s*(\d+)/)||[]).slice(1).map(Number);const matchPointsBySide=result.length===2?{home:points(result[0],result[1]),away:points(result[1],result[0])}:(goals.length?{home:points(goals.filter(g=>g.side==='home').length,goals.filter(g=>g.side==='away').length),away:points(goals.filter(g=>g.side==='away').length,goals.filter(g=>g.side==='home').length)}:{home:0,away:0});if(result.length===2){const egf=goals.filter(g=>g.side==='home').length,egc=goals.filter(g=>g.side==='away').length;if(egf!==result[0]||egc!==result[1]){quality.mismatchMatches++;quality.notes.push(`Partido ${mid}: eventos de gol (${egf}-${egc}) no coinciden con el resultado (${result[0]}-${result[1]}).`);}}
   const intervals=[];
   for(const l of ls){const p=ensure(l),mins=num(pick(l,['Minutos','Minutos jugados','Tiempo jugado']));let a=startOf(l),b=endOf(l),exact=a!=null&&b!=null;
    if(a==null&&b==null&&mins>0&&duration.value>0){if(starter(l)){a=0;b=Math.min(duration.value,mins);}else{a=Math.max(0,duration.value-mins);b=duration.value;}}
    else{if(a==null&&starter(l))a=0;if(b==null&&mins>0&&a!=null)b=Math.min(duration.value||a+mins,a+mins);if(a==null&&b!=null&&mins>0)a=Math.max(0,b-mins);}
    if(a==null||b==null||b<=a)continue;intervals.push({start:a,end:b,player:p,starter:starter(l),lineup:l,exact,quality:exact?'exacto':'estimado'});
    if(exact)quality.exactIntervals++;else quality.estimatedIntervals++;
   }
   if(!intervals.length){quality.unusableMatches++;quality.notes.push(`Partido ${mid}: sin intervalos reconstruibles.`);continue;}
   for(const it of intervals){const p=it.player,side=sideOf(p.team,m);if(!side)continue;const forGoal=g=>g.side===side,againstGoal=g=>g.side!==side,on=goals.filter(g=>g.minute>it.start&&g.minute<=it.end),gf=on.filter(forGoal).length,gc=on.filter(againstGoal).length;
    const scoreAt=t=>{let h=0,a=0;goals.filter(g=>g.minute<=t).forEach(g=>g.side==='home'?h++:a++);return side==='home'?[h,a]:[a,h];};
    const s0=scoreAt(it.start),s1=scoreAt(it.end),dp=points(s1[0],s1[1])-points(s0[0],s0[1]),mins=it.end-it.start,pointsEquivalent=(matchPointsBySide[side]||0)*(mins/(duration.value||period()));it.gf=gf;it.gc=gc;it.deltaPoints=dp;it.minutes=mins;it.pointsEquivalent=pointsEquivalent;
    p.matches++;if(it.starter)p.starts++;p.minutes+=mins;p.gf+=gf;p.gc+=gc;p.deltaPoints+=dp;p.onGF+=gf;p.onGC+=gc;p.onMinutes+=mins;p.onPointsEquivalent+=pointsEquivalent;if(it.exact)p.exactMatches++;else p.estimatedMatches++;
    const role=p.roleStats[it.starter?'starter':'substitute'];role.minutes+=mins;role.gf+=gf;role.gc+=gc;role.deltaPoints+=dp;p.appearances.push({match:m,matchId:mid,round:m.Jornada,minutes:mins,start:it.start,end:it.end,starter:it.starter,gf,gc,deltaPoints:dp,pointsEquivalent,quality:it.exact?'exact':'estimado'});
    // Tramos sin jugador, calculados una sola vez por futbolista y partido.
    if(!p._offMatchIds)p._offMatchIds=new Set();if(!p._offMatchIds.has(mid)){p._offMatchIds.add(mid);const same=intervals.filter(x=>x.player.id===p.id).sort((x,y)=>x.start-y.start);let cursor=0,om=0,ogf=0,ogc=0,odp=0,opoints=0;const gaps=[];same.forEach(x=>{if(x.start>cursor)gaps.push([cursor,x.start]);cursor=Math.max(cursor,x.end);});if(duration.value>cursor)gaps.push([cursor,duration.value]);for(const [x,y] of gaps){if(y<=x)continue;const og=goals.filter(g=>g.minute>x&&g.minute<=y),of=og.filter(forGoal).length,oc=og.filter(againstGoal).length,sa=scoreAt(x),sb=scoreAt(y),dpt=points(sb[0],sb[1])-points(sa[0],sa[1]);om+=y-x;ogf+=of;ogc+=oc;odp+=dpt;opoints+=(matchPointsBySide[side]||0)*((y-x)/(duration.value||period()));}p.offMinutes+=om;p.offGF+=ogf;p.offGC+=ogc;p.offDeltaPoints+=odp;p.offPointsEquivalent+=opoints;p.offByMatch[mid]={minutes:om,gf:ogf,gc:ogc,deltaPoints:odp,pointsEquivalent:opoints};}
   }
   // Incluir también partidos en los que el futbolista figura en la alineación pero no llegó a jugar: 0 minutos con él y todo el partido sin él.
   for(const ep of [...eligibleSeen].map(id=>[...playerStats.values()].find(x=>x.id===id)).filter(Boolean)){
    if(ep.offByMatch[mid])continue;const side=sideOf(ep.team,m);if(!side)continue;
    const same=intervals.filter(x=>x.player.id===ep.id).sort((x,y)=>x.start-y.start);let cursor=0,om=0,ogf=0,ogc=0,odp=0,opoints=0;const gaps=[];
    same.forEach(x=>{if(x.start>cursor)gaps.push([cursor,x.start]);cursor=Math.max(cursor,x.end);});if(duration.value>cursor)gaps.push([cursor,duration.value]);
    const forGoal=g=>g.side===side,againstGoal=g=>g.side!==side,scoreAt=t=>{let h=0,a=0;goals.filter(g=>g.minute<=t).forEach(g=>g.side==='home'?h++:a++);return side==='home'?[h,a]:[a,h];};
    for(const [x,y] of gaps){if(y<=x)continue;const og=goals.filter(g=>g.minute>x&&g.minute<=y),of=og.filter(forGoal).length,oc=og.filter(againstGoal).length,sa=scoreAt(x),sb=scoreAt(y);om+=y-x;ogf+=of;ogc+=oc;odp+=points(sb[0],sb[1])-points(sa[0],sa[1]);opoints+=(matchPointsBySide[side]||0)*((y-x)/(duration.value||period()));}
    ep.offMinutes+=om;ep.offGF+=ogf;ep.offGC+=ogc;ep.offDeltaPoints+=odp;ep.offPointsEquivalent+=opoints;ep.offByMatch[mid]={minutes:om,gf:ogf,gc:ogc,deltaPoints:odp,pointsEquivalent:opoints};
   }
   matchRows.push({match:m,intervals,events:goals,duration:duration.value,durationSource:duration.source});
  }
  const rows=[...playerStats.values()].map(p=>{delete p._offMatchIds;
   p.matchesPlayed=new Set(p.appearances.map(a=>a.matchId)).size;p.matchesAvailable=Object.keys(p.eligibleByMatch||{}).length;
   p.gf100=p.onMinutes?p.onGF*period()/p.onMinutes:0;p.gc100=p.onMinutes?p.onGC*period()/p.onMinutes:0;p.balance100=p.gf100-p.gc100;
   p.offGF100=p.offMinutes?p.offGF*period()/p.offMinutes:0;p.offGC100=p.offMinutes?p.offGC*period()/p.offMinutes:0;p.offBalance100=p.offMinutes?p.offGF100-p.offGC100:null;
   p.diffBalance100=p.offMinutes?p.balance100-p.offBalance100:null;p.diffPoints=p.offMinutes?p.deltaPoints-p.offDeltaPoints:null;
   p.pointsPer90=p.onMinutes?p.onPointsEquivalent*period()/p.onMinutes:0;p.offPointsPer90=p.offMinutes?p.offPointsEquivalent*period()/p.offMinutes:null;p.diffPointsPer90=p.offPointsPer90==null?null:p.pointsPer90-p.offPointsPer90;
   p.availabilityPct=p.eligibleMinutes>0?Math.min(100,p.onMinutes/p.eligibleMinutes*100):null;
   p.balancePerMatch=p.matchesPlayed?(p.onGF-p.onGC)/p.matchesPlayed:null;p.offBalancePerMatch=p.matchesAvailable?(p.offGF-p.offGC)/p.matchesAvailable:null;
   p.sampleQuality=p.onMinutes>=600&&p.matchesPlayed>=6?'Alta':p.onMinutes>=270&&p.matchesPlayed>=3?'Media':'Baja';
   for(const role of Object.values(p.roleStats)){role.gf100=role.minutes?role.gf*period()/role.minutes:0;role.gc100=role.minutes?role.gc*period()/role.minutes:0;role.balance100=role.gf100-role.gc100;role.pointsPer90=role.minutes?role.deltaPoints*period()/role.minutes:0;}
   p.appearances.sort((a,b)=>num(a.round)-num(b.round));return p;});
  const teams=[...new Set(rows.map(p=>p.team))].map(name=>({name,players:rows.filter(p=>norm(p.team)===norm(name)).sort((a,b)=>b.deltaPoints-a.deltaPoints)}));
  return {players:rows,teams,matches:matchRows,quality,available:rows.some(p=>p.onMinutes>0)};
 }
 global.RCLImpact={build};
})(window);
