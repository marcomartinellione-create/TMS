/* ════════════════ C20 · CARDIO: FORMA E ANDATURE, TEMPO NELLE ZONE (02/12/2026) ════════════════
   Valori scelti in autonomia, DA CONFERMARE con Marco (scheda C20 di Doc/coordinamento/PIANO_MIGLIORIE_UI.md).
   ── COSA SI SALVA ── solo ciò che scrive il coach, in dati_utente (corpo.json):
      · cardio_test = [{id, data, tipo:'gara'|'cooper', m (metri), sec (secondi), nota}] — una gara o una prova a tempo
        corsa a tutta, o il test di Cooper (metri in 12 minuti: sec = 720);
      · voga_test = [{id, data, sec, nota}] — i 2000 m al vogatore, solo per le leghe del vogatore (G34, 08c-leghe-corsa.js);
      · andature_tel = true → il test più recente va al telefono con la scheda (corpo.andature) e il cliente vede le sue
        andature nella pagina Cardio, quando sceglie la corsa.
      VO2max, VDOT, andature, previsioni e tempo nelle zone NON si salvano: si ricalcolano a ogni vista (regola dei dati
      grezzi), così un cambio di formula aggiorna tutto insieme.
   ── FORMULE ──
   · VDOT (Daniels e Gilbert 1979; Daniels 2014): costo d'ossigeno della corsa alla velocità v (m/min)
       VO2(v) = −4,60 + 0,182258·v + 0,000104·v²
     e frazione del VO2max che si regge per t minuti di gara
       %max(t) = 0,8 + 0,1894393·e^(−0,012778·t) + 0,2989558·e^(−0,1932605·t);
     VDOT = VO2(v) ÷ %max(t). Vale per la corsa, da 1,5 km alla maratona, fra 3,5 e 300 minuti.
   · Cooper (1968): VO2max = (metri in 12 minuti − 504,9) ÷ 44,73. Le andature del Cooper vengono dal VDOT degli stessi
     12 minuti (come una gara): i due numeri possono essere diversi e il riquadro li mostra entrambi.
   · Andature (Daniels): E facile 59–74 % del VDOT; M il passo della maratona prevista; T soglia 88 %; I intervalli 97,5 %;
     R ripetute 105 % (percentuali che riproducono le tabelle del libro: VDOT 50 → T 4:15, I 3:55 al km).
   · Previsioni: il tempo t per cui VDOT(distanza, t) = VDOT del test, cercato per bisezione.
   · Tempo nelle zone e TRIMP di Edwards (1993): zone al 50/60/70/80/90 % della FC max (le stesse del telefono), ogni
     minuto vale 1–5 secondo la zona; FC max = fcMaxPerSeduta (Profilo, età o picco della seduta).
   Il telefono (app-android/web/index.html, «ANDATURE DI CORSA (C20)») ha le stesse funzioni di calcolo: le prove
   controllano che i due diano gli stessi numeri. */
const CF_TIPI=['gara','cooper'];
const CF_DIST=[{m:5000, n:'5 km'}, {m:10000, n:'10 km'}, {m:21097.5, n:'Mezza maratona'}, {m:42195, n:'Maratona'}];
const CF_AND=[{k:'E', n:'Facile', f:[0.74, 0.59]}, {k:'M', n:'Maratona'}, {k:'T', n:'Soglia', f:0.88}, {k:'I', n:'Intervalli', f:0.975}, {k:'R', n:'Ripetute', f:1.05}];
const CF_VECCHIO=120;   /* giorni: un test più vecchio dà andature meno giuste (si dice nella nota) */
function cfVO2(v){ return -4.60+0.182258*v+0.000104*v*v; }
function cfPct(tm){ return 0.8+0.1894393*Math.exp(-0.012778*tm)+0.2989558*Math.exp(-0.1932605*tm); }
/* VDOT di una prova: m metri in sec secondi; null fuori dal campo delle formule */
function cfVdot(m, sec){ m=+m; sec=+sec; if(!(m>0 && sec>0)) return null;
  const tm=sec/60; if(tm<3.5 || tm>300) return null;
  const v=cfVO2(m/tm)/cfPct(tm); return (v>=15 && v<=90)? v : null; }
function cfCooper(m){ m=+m; return (m>=1000 && m<=5000)? (m-504.9)/44.73 : null; }
/* velocità (m/min) a cui si consuma o ml/kg/min, e il passo al km in secondi */
function cfVel(o){ return (-0.182258+Math.sqrt(0.182258*0.182258+4*0.000104*(4.60+o)))/(2*0.000104); }
function cfPassoSec(v){ return v>0? 1000/v*60 : null; }
/* il tempo previsto (secondi) su m metri per un VDOT */
function cfPrevisione(V, m){ if(!(V>0) || !(m>0)) return null;
  let lo=m/1000, hi=m/20;
  for(let i=0;i<70;i++){ const mid=(lo+hi)/2, x=cfVO2(m/mid)/cfPct(mid); if(x>V) lo=mid; else hi=mid; }
  return (lo+hi)/2*60; }
/* le andature di un VDOT, in secondi al km: E è [veloce, lenta] */
function cfAndature(V){ const out={};
  CF_AND.forEach(a=>{ if(a.k==='M') out.M=cfPrevisione(V, 42195)/42.195;
    else if(Array.isArray(a.f)) out[a.k]=a.f.map(f=>cfPassoSec(cfVel(f*V)));
    else out[a.k]=cfPassoSec(cfVel(a.f*V)); });
  return out; }
/* 1:23:45 o 23:45 */
function cfDurata(sec){ if(sec==null || !isFinite(sec)) return '—'; const s=Math.round(sec), h=Math.floor(s/3600), m=Math.floor(s%3600/60), r=s%60;
  return (h? h+':'+(m<10?'0':'') : '')+m+':'+(r<10?'0':'')+r; }
/* «45:12», «1:31:35», «45.12», «45» (minuti) → secondi; null se non si capisce */
function cfLeggiTempo(txt){ const s=String(txt||'').trim().replace(/[.,]/g, ':'); if(!s) return null;
  if(!/^\d{1,3}(:\d{1,2}){0,2}$/.test(s)) return null;
  const p=s.split(':').map(Number); if(p.slice(1).some(x=>x>59)) return null;
  const sec= p.length===3? p[0]*3600+p[1]*60+p[2] : p.length===2? p[0]*60+p[1] : p[0]*60;
  return sec>0? sec : null; }
/* un test scritto: pulito, o null */
function cfTestPulito(x){
  if(!x || typeof x!=='object' || !CF_TIPI.includes(x.tipo)) return null;
  const data=String(x.data||'').slice(0,10); if(!/^\d{4}-\d{2}-\d{2}$/.test(data) || isNaN(new Date(data+'T12:00:00').getTime())) return null;
  const m=Math.round(+x.m), sec=x.tipo==='cooper'? 720 : Math.round(+x.sec);
  if(x.tipo==='cooper'? cfCooper(m)==null : (m<1500 || m>42200)) return null;
  if(cfVdot(m, sec)==null) return null;
  const out={id:String(x.id||'').slice(0,40)||('t'+data.replace(/-/g,'')+m), data:data, tipo:x.tipo, m:m, sec:sec};
  const nota=String(x.nota||'').trim().slice(0,80); if(nota) out.nota=nota;
  return out; }
function cfTestList(){ const u=DOC.dati_utente||{}; return (Array.isArray(u.cardio_test)? u.cardio_test : []).map(cfTestPulito).filter(Boolean)
  .sort((a,b)=>b.data.localeCompare(a.data)); }
/* il test che conta: il più recente */
function cfTestUsato(){ return cfTestList()[0]||null; }
/* ── prove al vogatore (G34, 05/12/2026): dati_utente.voga_test = [{id, data, sec (secondi sui 2000 m), nota}]. Stanno a parte
   perché valgono solo per le leghe del vogatore (08c-leghe-corsa.js): VO2max, andature e previsioni della corsa non le vedono. ── */
function vogaTestPulito(x){
  if(!x || typeof x!=='object') return null;
  const data=String(x.data||'').slice(0,10); if(!/^\d{4}-\d{2}-\d{2}$/.test(data) || isNaN(new Date(data+'T12:00:00').getTime())) return null;
  const sec=Math.round(+x.sec); if(!(sec>=300 && sec<=1200)) return null;
  const out={id:String(x.id||'').slice(0,40)||('v'+data.replace(/-/g,'')+sec), data:data, sec:sec};
  const nota=String(x.nota||'').trim().slice(0,80); if(nota) out.nota=nota;
  return out; }
function vogaTestList(){ const u=DOC.dati_utente||{}; return (Array.isArray(u.voga_test)? u.voga_test : []).map(vogaTestPulito).filter(Boolean)
  .sort((a,b)=>b.data.localeCompare(a.data)); }
function vogaNomeTest(x){ return t('vogatore 2000 m in')+' '+cfDurata(x.sec); }
function vogaSalvaTest(lista){ const u=DOC.dati_utente=DOC.dati_utente||{}; u.voga_test=lista; if(!lista.length) delete u.voga_test;
  persist('corpo'); if(typeof telSchedaToccata==='function'){ try{ telSchedaToccata(); }catch(e){} } }
/* tutto quello che si mostra da un test (oggi: per l'età del test) */
function cfForma(x, oggi){ x=cfTestPulito(x); if(!x) return null;
  const V=cfVdot(x.m, x.sec), coop=x.tipo==='cooper'? cfCooper(x.m) : null;
  const giorni=Math.round((new Date((oggi||recYmd(new Date()))+'T12:00:00')-new Date(x.data+'T12:00:00'))/864e5);
  return {test:x, vdot:V, vo2max:coop!=null? coop : V, cooper:coop!=null, andature:cfAndature(V),
    previsioni:CF_DIST.map(d=>({m:d.m, n:d.n, sec:cfPrevisione(V, d.m)})), giorni:giorni}; }
function cfNomeTest(x){ return x.tipo==='cooper'? t('test di Cooper')+' '+nf(x.m,0)+' m' : t('gara')+' '+nf(x.m/1000, x.m%1000? 2 : 0)+' km '+t('in')+' '+cfDurata(x.sec); }
function cfData(d){ return fotoDataIt(String(d)+'T12:00:00'); }
function cfFmtPasso(sec){ return fmtPasso(sec==null? null : sec/60); }
function cfAndTesto(a, k){ const v=a[k]; return Array.isArray(v)? cfFmtPasso(v[0])+'–'+cfFmtPasso(v[1]) : cfFmtPasso(v); }

/* ── tempo nelle zone del battito (Edwards) ── */
const CF_ZONE=[0.5, 0.6, 0.7, 0.8, 0.9];
const CF_ZONE_COL=['var(--ink-4)', 'var(--gold)', 'var(--ok)', 'var(--orange)', 'var(--danger)'];
/* minuti in zona 1–5 e TRIMP di Edwards di una seduta con la traccia; null senza traccia o senza FC max */
function cfZoneSeduta(s){
  if(!cardioHaTraccia(s)) return null;
  const mx=fcMaxPerSeduta(s); if(!(mx>0)) return null;
  const passo=(+s.fcPasso||5)/60, min=[0,0,0,0,0];
  s.fc.forEach(v=>{ if(v==null) return; const p=+v/mx; let z=0; CF_ZONE.forEach((soglia,k)=>{ if(p>=soglia) z=k+1; }); if(z) min[z-1]+=passo; });
  return {min:min, trimp:Math.round(min.reduce((a,v,k)=>a+v*(k+1),0))}; }
/* le ultime n settimane con almeno una seduta col battito: [{code, min[5], trimp, n (sedute col battito), tot (sedute)}] */
function cfZoneSettimane(n){
  const sett={};
  cardioList().forEach(s=>{ if(!s || !s.data) return; const w=isoWeek(new Date(s.data+'T12:00:00')), c=schedaCode(w.anno,w.sett);
    const x=(sett[c]=sett[c]||{code:c, min:[0,0,0,0,0], trimp:0, n:0, tot:0}); x.tot++;
    const z=cfZoneSeduta(s); if(!z) return; x.n++; x.trimp+=z.trimp; z.min.forEach((v,k)=>{ x.min[k]+=v; }); });
  return Object.values(sett).filter(x=>x.n).sort((a,b)=>b.code-a.code).slice(0, n||8); }

/* ── riquadri del pannello laterale del Cardio ── */
function cfPannelloForma(){
  const x=cfTestUsato(), u=DOC.dati_utente||{}, tel=!!u.andature_tel;
  const testa=`<h4>${t('Forma e andature')} <span class="muted">${t('corsa')}</span>${spiegaBtn('cardio-forma')}</h4>`;
  const btn=`<div style="margin-top:9px"><button class="btn btn--sm" id="cardio-test">${t('Test e gare')}</button></div>`;
  if(!x) return `<div class="lat">${testa}<div class="empty">${t('Scrivi una gara o un test di Cooper: qui vedrai il VO2max stimato, le andature di allenamento e le previsioni di gara.')}</div>${btn}</div>`;
  const f=cfForma(x), a=f.andature;
  const vo=f.cooper? `<div class="lat-num"><span>${t('VO2max (Cooper)')}</span><b>${nf(f.vo2max,1)}</b></div><div class="lat-num"><span>${t('VDOT, base delle andature')}</span><b>${nf(f.vdot,1)}</b></div>`
    : `<div class="lat-num"><span>${t('VO2max stimato (VDOT)')}</span><b>${nf(f.vdot,1)}</b></div>`;
  return `<div class="lat">${testa}${vo}
      <div class="lat-nota" style="margin-top:2px">ml/kg/min · ${t('da')}: ${esc(cfNomeTest(x))} ${t('del')} ${esc(cfData(x.data))}${f.giorni>CF_VECCHIO? ' · <b>'+t('più di 4 mesi fa: un test nuovo dà andature più giuste')+'</b>' : ''}</div>
      <div style="margin-top:8px">${CF_AND.map(d=>`<div class="lat-num"><span>${t(d.n)} <span class="muted">(${d.k})</span></span><b>${cfAndTesto(a, d.k)} <span class="muted" style="font-weight:400">/km</span></b></div>`).join('')}</div>
      <details class="rif-det"><summary>${t('Previsioni di gara')}</summary>${f.previsioni.map(p=>`<div class="lat-num"><span>${t(p.n)}</span><b>${cfDurata(p.sec)} <span class="muted" style="font-weight:400">${cfFmtPasso(p.sec/(p.m/1000))}/km</span></b></div>`).join('')}</details>
      <div class="lat-nota">${tel? t('Il cliente vede le andature nel telefono (Profilo › Modifica parametri).') : t('Nel telefono le andature sono nascoste: si accendono in Profilo › Modifica parametri.')}</div>${btn}</div>`;
}
function cfPannelloZone(){
  const W=cfZoneSettimane(8), testa=`<h4>${t('Tempo nelle zone')} <span class="muted">${t('battito')}</span>${spiegaBtn('cardio-zone')}</h4>`;
  if(!W.length) return `<div class="lat">${testa}<div class="empty">${t('Nessuna attività col battito registrato: con una fascia cardio collegata al telefono, o importando un file .FIT, qui vedrai i minuti nelle 5 zone.')}</div></div>`;
  const tot=x=>x.min.reduce((a,v)=>a+v,0), maxM=Math.max(1,...W.map(tot)), n=W.reduce((a,x)=>a+x.n,0), nt=W.reduce((a,x)=>a+x.tot,0);
  return `<div class="lat">${testa}
      <div class="lat-giorni">${W.map(x=>`<span class="mono">${esc(schedaLabel(x.code))}</span><span class="lat-barra" style="margin:0;width:${(tot(x)/maxM*100).toFixed(1)}%">${x.min.map((v,k)=>v>0? `<span style="width:${(v/tot(x)*100).toFixed(1)}%;background:${CF_ZONE_COL[k]}" title="${t('Zona')} ${k+1}: ${nf(v,0)} min"></span>` : '').join('')}</span><span class="mono">${nf(x.trimp,0)} · ${nf(tot(x),0)}′</span>`).join('')}</div>
      <div class="lat-leg">${CF_ZONE.map((z,k)=>`<span><i style="background:${CF_ZONE_COL[k]}"></i>Z${k+1} ${Math.round(z*100)}%</span>`).join('')}</div>
      <div class="lat-nota">${t('TRIMP di Edwards e minuti per settimana; zone in % della FC max.')} ${t('Col battito')} ${n} ${t('attività su')} ${nt}.</div></div>`;
}

/* ── finestra «Test e gare»: l'elenco e il modulo per aggiungerne uno ── */
function cfAttivitaCorsa(){ return cardioList().filter(s=>s && s.data && sportInfo(s.tipo).ritmo==='passo' && cardioKm(s)>=1.5 && cardioMinuti(s)>0)
  .slice().sort((a,b)=>String(b.data).localeCompare(String(a.data))).slice(0,30); }
function cfSalvaTest(lista){ const u=DOC.dati_utente=DOC.dati_utente||{}; u.cardio_test=lista; if(!lista.length) delete u.cardio_test;
  persist('corpo'); if(typeof telSchedaToccata==='function'){ try{ telSchedaToccata(); }catch(e){} } }   /* le gare vanno al telefono anche per le leghe (corpo.corsa) */
function cfTestModal(){
  const lista=cfTestList(), voga=vogaTestList(), att=cfAttivitaCorsa(), oggi=recYmd(new Date());
  const rigaVoga=x=>{ const V=vogaVO2(x.sec, vogaPesoAl(x.data), corsaSesso()); return `<tr><td class="l mono" style="font-size:12px">${esc(cfData(x.data))}</td><td class="l">${esc(vogaNomeTest(x))}${x.nota? ` <span class="muted" style="font-size:11px">· ${esc(x.nota)}</span>` : ''}</td>
    <td class="num" title="${esc(t('VO2max stimato (Concept2)'))}">${V!=null? nf(V,1) : '—'}</td><td class="num">—</td><td class="no-print"><button class="btn btn--sm btn--danger" data-cftdel="${esc(x.id)}" title="${t('elimina')}">${ico('x','p')}</button></td></tr>`; };
  const righe=lista.map(x=>({x:x, voga:false})).concat(voga.map(x=>({x:x, voga:true}))).sort((a,b)=>b.x.data.localeCompare(a.x.data)).map(({x, voga})=>{ if(voga) return rigaVoga(x); const f=cfForma(x); return `<tr><td class="l mono" style="font-size:12px">${esc(cfData(x.data))}</td><td class="l">${esc(cfNomeTest(x))}${x.nota? ` <span class="muted" style="font-size:11px">· ${esc(x.nota)}</span>` : ''}</td>
    <td class="num">${nf(f.vo2max,1)}</td><td class="num">${nf(f.vdot,1)}</td><td class="no-print"><button class="btn btn--sm btn--danger" data-cftdel="${esc(x.id)}" title="${t('elimina')}">${ico('x','p')}</button></td></tr>`; }).join('');
  modal(`<h3>${t('Test e gare')}</h3>
    <div class="callout callout--info" style="margin:0 0 10px"><div>${t('Scrivi una <b>gara</b> o una prova a tempo corsa a tutta (da 1,5 km alla maratona) o il <b>test di Cooper</b> (metri in 12 minuti). Conta il più recente: da lì vengono VO2max, andature e previsioni. Si salvano solo distanza e tempo.')} ${t('I <b>2000 m al vogatore</b> valgono solo per le leghe del vogatore.')}</div></div>
    ${(lista.length || voga.length)? `<div class="tbl-wrap"><table><thead><tr><th class="l">${t('Data')}</th><th class="l">${t('Prova')}</th><th>VO2max</th><th>VDOT</th><th class="no-print"></th></tr></thead><tbody>${righe}</tbody></table></div>` : ''}
    <h4 style="margin:14px 0 6px">${t('Aggiungi')}</h4>
    ${att.length? `<div class="field"><label>${t('Da un’attività registrata')} <span class="muted" style="text-transform:none">${t('facolt.')}</span></label><select id="cft-att"><option value="">—</option>${att.map((s,k)=>`<option value="${k}">${esc(s.data)} · ${esc(t(s.tipo))} · ${nf(cardioKm(s),2)} km · ${cfDurata(Math.round(cardioMinuti(s)*60))}</option>`).join('')}</select>
      <div class="lat-nota" style="margin-top:4px">${t('Riempie data, distanza e tempo: correggili con quelli ufficiali (il tempo delle attività scritte a mano è al minuto).')}</div></div>` : ''}
    <div class="row"><div class="field"><label>${t('Data')}</label><input id="cft-data" type="date" value="${oggi}"></div>
      <div class="field"><label>${t('Prova')}</label><select id="cft-tipo"><option value="gara">${t('Gara o prova a tempo')}</option><option value="cooper">${t('Test di Cooper (12 minuti)')}</option><option value="voga">${t('Vogatore 2000 m')}</option></select></div></div>
    <div class="row"><div class="field" id="cft-km-w"><label>${t('Distanza (km)')}</label><input id="cft-km" type="number" min="1.5" max="42.2" step="0.001" placeholder="10"></div>
      <div class="field" id="cft-tempo-w"><label>${t('Tempo')} <span class="muted" style="text-transform:none">${t('h:mm:ss o mm:ss')}</span></label><input id="cft-tempo" placeholder="45:12"></div>
      <div class="field" id="cft-m-w" style="display:none"><label>${t('Metri in 12 minuti')}</label><input id="cft-m" type="number" min="1000" max="5000" step="1" placeholder="2800"></div></div>
    <div class="field"><label>${t('Note')} <span class="muted" style="text-transform:none">${t('facolt.')}</span></label><input id="cft-nota" maxlength="80"></div>
    <div class="modal__actions"><button class="btn" onclick="closeModal()">${t('Chiudi')}</button><button class="btn btn--ember" id="cft-ok">${t('Aggiungi')}</button></div>`);
  const $i=id=>document.getElementById(id), tipo=$i('cft-tipo');
  const campi=()=>{ const c=tipo.value==='cooper', v=tipo.value==='voga'; $i('cft-km-w').style.display=(c || v)? 'none' : ''; $i('cft-tempo-w').style.display=c? 'none' : ''; $i('cft-m-w').style.display=c? '' : 'none'; };
  tipo.onchange=campi; campi();
  { const sa=$i('cft-att'); if(sa) sa.onchange=()=>{ const s=att[+sa.value]; if(sa.value==='' || !s) return;
      tipo.value='gara'; campi(); $i('cft-data').value=s.data; $i('cft-km').value=Math.round(cardioKm(s)*1000)/1000; $i('cft-tempo').value=cfDurata(Math.round(cardioMinuti(s)*60)); }; }
  $i('cft-ok').onclick=()=>{
    const c=tipo.value==='cooper', data=$i('cft-data').value;
    if(tipo.value==='voga'){ const sec=cfLeggiTempo($i('cft-tempo').value);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(data)){ avviso(t('Indica la data della prova.')); return; }
      const p=vogaTestPulito({id:'v'+Date.now().toString(36), data:data, sec:sec, nota:$i('cft-nota').value});
      if(!p){ avviso(t('Scrivi il tempo sui 2000 m al vogatore come mm:ss, fra 5:00 e 20:00 (per esempio 7:45).')); return; }
      vogaSalvaTest(vogaTestList().concat([p])); renderCardio(); cfTestModal(); return; }
    const x={data:data, tipo:tipo.value, m:c? +$i('cft-m').value : Math.round(+$i('cft-km').value*1000), sec:c? 720 : cfLeggiTempo($i('cft-tempo').value), nota:$i('cft-nota').value};
    if(!/^\d{4}-\d{2}-\d{2}$/.test(data)){ avviso(t('Indica la data della prova.')); return; }
    if(c && cfCooper(x.m)==null){ avviso(t('Il test di Cooper vuole i metri corsi in 12 minuti, fra 1000 e 5000.')); return; }
    if(!c && !(x.m>=1500 && x.m<=42200)){ avviso(t('La distanza va da 1,5 km alla maratona (42,195 km).')); return; }
    if(!c && x.sec==null){ avviso(t('Scrivi il tempo come h:mm:ss o mm:ss (per esempio 45:12).')); return; }
    x.id='t'+Date.now().toString(36);
    const p=cfTestPulito(x); if(!p){ avviso(t('Questa prova è fuori dal campo delle formule (fra 3,5 e 300 minuti, VDOT fra 15 e 90): controlla distanza e tempo.')); return; }
    cfSalvaTest(cfTestList().concat([p])); renderCardio(); cfTestModal(); };
  document.querySelectorAll('[data-cftdel]').forEach(b=>b.onclick=async()=>{ const x=lista.find(y=>y.id===b.dataset.cftdel), xv=x? null : voga.find(y=>y.id===b.dataset.cftdel); if(!x && !xv) return;
    if(!await conferma(t('Eliminare la prova')+' «'+(x? cfNomeTest(x) : vogaNomeTest(xv))+'» '+t('del')+' '+cfData((x||xv).data)+'?')) return;
    if(x) cfSalvaTest(cfTestList().filter(y=>y.id!==x.id)); else vogaSalvaTest(vogaTestList().filter(y=>y.id!==xv.id)); renderCardio(); cfTestModal(); });
}
function cfBind(){ const b=document.getElementById('cardio-test'); if(b) b.onclick=()=>cfTestModal(); }
/* per il telefono, con la scheda: il test che conta, solo se il coach ha acceso le andature */
function cfPerTelefono(){ const u=DOC.dati_utente||{}; if(!u.andature_tel) return null; const x=cfTestUsato(); return x? {data:x.data, tipo:x.tipo, m:x.m, sec:x.sec} : null; }
