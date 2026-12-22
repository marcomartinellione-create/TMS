/* ══ G34 · SERIE DI COSTANZA e I MIEI RECORD (02/12/2026, Marco) ═══════════════════════════════════════════════════════
   Regola dei dati grezzi: si salvano solo i gesti (giorno segnato fatto, con data) e le serie della scheda; serie di
   costanza, massimali, record, leghe e punteggi si ricalcolano ogni volta che si mostrano.
   ── Registro dei giorni fatti: chiave → {s: settimana della scheda, g: giorno, d: data del gesto, p: giorni in programma,
      v: 1 fatto / 0 tolto, t: ora}. Va al PC (eventi tms-allenamento, finché non lo conferma) e torna negli extra della
      scheda (extra.fatti): la serie si ricalcola dall'unione dei due, così resta anche cambiando telefono. ── */
function allenKey(){ return 'tms-allen-'+(((SCHEDA&&SCHEDA.profilo)||{}).slug||'cliente'); }
function allenLeggi(){
  try{ const o=JSON.parse(localStorage.getItem(allenKey())||'null');
    if(o && o.e && typeof o.e==='object'){ const m=x=>(x && typeof x==='object')? x : {}; return {e:o.e, ev:m(o.ev), pc:m(o.pc)}; } }catch(e){}
  return {e:{}, ev:{}, pc:{}}; }
function allenScrivi(o){ try{ localStorage.setItem(allenKey(), JSON.stringify(o)); }catch(e){} }
function allenId(k, t){ return 'allen|'+k+'|'+(Date.parse(t)||0).toString(36); }
/* un campo degli extra mandati dal PC (scheda collegata) o, per le schede di prima, della scheda stessa */
function extraDi(k){ const x=SCHEDA && ((SCHEDA.extra && SCHEDA.extra[k]!=null)? SCHEDA.extra[k] : SCHEDA[k]); return x==null? null : x; }
/* tutti i giorni noti, del PC e di questo telefono: vince il gesto più recente */
function allenTutti(){
  const T={}, add=(k,x)=>{ if(!x || typeof x!=='object' || !x.d || !x.g) return; const c=T[k]; if(!c || String(x.t||'')>String(c.t||'')) T[k]=x; };
  const pc=extraDi('fatti')||{}; Object.keys(pc).forEach(k=>add(k, pc[k]));
  const o=allenLeggi(); Object.keys(o.e).forEach(k=>add(k, o.e[k]));
  return T; }
/* un giorno segnato fatto (spunta, o fatica e durata) o tolto: si scrive nel registro. Solo con la scheda collegata: la
   settimana della scheda del PC distingue una settimana dall'altra (sale quando il coach la salva nello Storico). */
function allenSegna(){
  if(!SCHEDA || !colCollegata() || !GIORNI.length) return;
  const s=+((SCHEDA.sync||{}).settimana)||0; if(!s) return;
  const T=allenTutti(), o=allenLeggi(), oggi=dataLoc(new Date()), ora=new Date().toISOString(), limite=pesDataPiu(oggi, -60);
  let cambi=false;
  GIORNI.forEach((g,gi)=>{ const f=giornoCompletato(gi);
    const k=Object.keys(T).filter(c=>T[c].s===s && T[c].g===g && String(T[c].d)>=limite).sort((a,b)=>String(T[a].t||'').localeCompare(String(T[b].t||''))).pop();
    const x=k? T[k] : null;
    if(f && !(x && x.v)){ const kk=k||(s+'|'+g+'|'+oggi); o.e[kk]={s:s, g:g, d:oggi, p:GIORNI.length, v:1, t:ora}; delete o.ev[kk]; cambi=true; }
    else if(!f && x && x.v){ o.e[k]=Object.assign({}, x, {v:0, t:ora}); delete o.ev[k]; cambi=true; } });
  if(cambi){ allenScrivi(o); colModificata(); }
}
/* SERIE DI COSTANZA, in settimane: STESSA regola di src/app/08b-leghe.js (Marco, 03/12/2026: «andiamo in settimane e non
   giorni»). Settimane complete di fila: col telefono tutti i giorni della scheda segnati fatti; una settimana senza niente
   segnato vale se è nello Storico del PC (le settimane della storia mandata dal PC). La settimana in corso non la rompe
   finché non è finita. */
function lunediCodice(c){ const a=Math.floor(+c/100), s=+c%100, j=new Date(Date.UTC(a,0,4));
  j.setUTCDate(j.getUTCDate()-(j.getUTCDay()+6)%7+(s-1)*7); return j.toISOString().slice(0,10); }
function serieStoricoLunedi(){ const s=new Set();
  Object.values(extraDi('storia')||{}).forEach(L=>(L||[]).forEach(v=>{ if(+v[0]>0) s.add(lunediCodice(v[0])); })); return [...s].sort(); }
function serieCostanza(oggi){
  oggi=oggi||dataLoc(new Date());
  const sett={};
  Object.values(allenTutti()).forEach(x=>{ if(!x || !x.v || !/^\d{4}-\d\d-\d\d$/.test(String(x.d)) || x.d>oggi) return; const w=lunediDi(x.d);
    const s=sett[w]=sett[w]||{g:new Set(), p:0}; s.g.add(x.g); s.p=Math.max(s.p, +x.p||0); });
  const st=new Set(serieStoricoLunedi().filter(w=>w<=oggi));
  /* completa: col telefono tutti i giorni della scheda; senza niente segnato sul telefono, la settimana salvata nello Storico */
  const completa=w=>{ const s=sett[w]; return s? (s.p>0 && s.g.size>=s.p) : st.has(w); };
  const w0=lunediDi(oggi);
  let w=completa(w0)? w0 : (completa(pesDataPiu(w0, -7))? pesDataPiu(w0, -7) : null);
  if(!w) return {settimane:0, dal:''};
  let n=1; while(completa(pesDataPiu(w, -7))){ w=pesDataPiu(w, -7); n++; }
  return {settimane:n, dal:w};
}
/* il manubrio della serie: sei disegni (LEGHE_IMG.manubrio), uno per tappa: grigio finché non c'è una settimana, poi sempre
   più dorato a 1, 4, 13 e 26 settimane, e a 52 brilla (uguale sul PC) */
const SERIE_TAPPE=[1,4,13,26,52];
function serieImg(n){ return LEGHE_IMG.manubrio[SERIE_TAPPE.filter(x=>n>=x).length]; }
function renderSerie(){
  const el=$('serie-cost'), r=$('serie-riga'); if(!el) return 0;
  const on=colCollegata(), vis=on && vistaOn('gioco'); el.hidden=!vis; if(r) r.hidden=!vis; if(!on) return 0;   /* Cosa vedi: la serie si conta, nascosta */
  const n=serieCostanza().settimane, sett=k=>k+' '+tt(k===1? 'settimana' : 'settimane');
  $('serie-img').src=serieImg(n);
  if(SERIE_VISTA!=null && n>SERIE_VISTA){ el.classList.remove('sale'); void el.offsetWidth; el.classList.add('sale'); }   /* la serie è salita: il manubrio fa un «curl» */
  SERIE_VISTA=n;
  el.classList.toggle('oro', n>=SERIE_TAPPE[0]);
  $('serie-n').textContent=String(n);
  const t=n? tt('Serie di costanza')+': '+sett(n) : tt('Serie di costanza')+': '+tt('completa tutti i giorni della settimana per cominciarla');
  el.title=t; el.setAttribute('aria-label', t);
  if(r){ const prossima=SERIE_TAPPE.find(x=>x>n);
    r.innerHTML='<img class="serie-img p" src="'+serieImg(n)+'" alt="" draggable="false"><span>'+
      (n? tt('Serie di costanza')+' <b>'+esc(sett(n))+'</b>'+(prossima? ' · '+esc(tt('prossima tappa'))+' '+esc(sett(prossima)) : '')
        : esc(tt('Serie di costanza: completa tutti i giorni della settimana per cominciarla.')))+'</span>'+infoBtn('costanza'); }
  return n;
}

/* ── FESTE: coppe e serie (Marco, 03/12/2026: «studiamo come integrare animazioni per ottenimento coppe e streak», i video di
      Doc/grafica-leghe/animazioni, poi «perfetto implementiamoli»). Partono SOLO da un gesto del cliente: la spunta «Giorno
      completato» (o fatica e durata, quando il campo si lascia). Si confrontano il prima e il dopo dello stesso gesto, in
      memoria: non si salva niente (regola dei dati grezzi), nemmeno «già festeggiato».
      - un esercizio del giorno sale di lega → la festa a tutto schermo (la lega più alta; le altre elencate sotto), e
        nell'elenco «I miei record» la sua coppa gira la prima volta che si apre;
      - la serie di costanza arriva a una tappa (1, 4, 13, 26, 52 settimane) → la festa del manubrio;
      - la serie sale di una settimana → l'avviso in basso col manubrio.
      «Continua», un tocco ovunque o il tasto indietro chiudono; con «riduci animazioni» si vede subito l'immagine finale. ── */
var FESTA_PRIMA=null, FESTA_MODO='', FESTA_CODA=[], FESTA_APERTA=0, SERIE_AVVISO_T=0, SERIE_VISTA=null;   /* var: si usano anche prima di questa riga */
var FESTE_FATTE=new Set(), REC_NUOVE={};
var SERIE_NOMI={1:'La prima settimana completa', 4:'Un mese di fila', 13:'Tre mesi di fila', 26:'Sei mesi di fila', 52:'Un anno di fila'};
/* l'effetto cresce con la lega (Marco, 03/12/2026: «vorrei che ci fosse una differenziazione per le diverse coppe»; uguale
   in 08b-leghe.js): s stelline, r strati di raggi, a anelli che si allargano, k scintille sulla coppa, l passaggi del
   riflesso, x la scossa all'arrivo. Il colore di raggi, alone e anelli è quello della lega (classi lv0…lv8). */
var LEGA_FX=[{s:0,r:0,a:0,k:0,l:0,x:0}, {s:5,r:0,a:0,k:0,l:1,x:0}, {s:7,r:1,a:0,k:0,l:1,x:0}, {s:10,r:1,a:1,k:0,l:1,x:0}, {s:12,r:1,a:1,k:2,l:1,x:0},
  {s:12,r:1,a:2,k:4,l:1,x:0}, {s:14,r:2,a:2,k:3,l:1,x:1}, {s:16,r:2,a:3,k:4,l:2,x:1}, {s:20,r:2,a:3,k:5,l:2,x:1}];
var TAPPA_LIV={1:2, 4:3, 13:4, 26:6, 52:8};   /* le tappe della serie usano gli stessi livelli */
function fxLega(i){ return LEGA_FX[Math.max(0, Math.min(LEGA_FX.length-1, +i||0))]; }
function fxAnelli(n, rit){ let h=''; for(let i=0;i<n;i++) h+='<span class="fx-anello" style="animation-delay:'+(rit+i*170)+'ms"></span>'; return h; }
function fxScintille(n, rit){ const P=[[26,30],[70,24],[60,62],[32,66],[50,14]]; let h='';
  for(let i=0;i<Math.min(n, P.length);i++) h+='<span class="fx-scint" style="left:'+P[i][0]+'%;top:'+P[i][1]+'%;animation-delay:'+(rit+i*230)+'ms">✦</span>';
  return h; }
function festaFermo(){ try{ return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(e){ return false; } }
function festaVibra(p, dopo){ if(!vistaOn('suoni')) return; setTimeout(()=>{ try{ if(navigator.vibrate) navigator.vibrate(p); }catch(e){} }, dopo||0); }
/* le leghe salite coi giorni appena completati: prima = storia + le altre righe della settimana, dopo = anche quelle del giorno */
function festaLeghe(giorni){
  const sett=recSettimana(), rid=new Set(), nomi=new Set();
  giorni.forEach(gi=>wrowsDelGiorno(GIORNI[gi]).forEach(r=>{ rid.add(r.rid); if(exFatto(r.rid)) nomi.add(String(nomeFatto(r)||'').trim()); }));
  const senza={}; Object.keys(sett).forEach(n=>{ const v=sett[n].filter(x=>!rid.has(x.rid)); if(v.length) senza[n]=v; });
  const out=[], modo=recModoTel();
  nomi.forEach(n=>{ if(!n || !legaAlzata(n)) return;
    const d=recMigliore(recPunti(n, sett, modo), modo); if(!d) return; const Ld=recLega(n, d, modo); if(!Ld || Ld.no) return;
    const p=recMigliore(recPunti(n, senza, modo), modo), Lp=p? recLega(n, p, modo) : null, da=(Lp && !Lp.no)? Lp.i : -1;
    if(Ld.i>da) out.push({n:n, da:da, a:Ld.i, L:Ld, x:d}); });
  return out.sort((a,b)=>(b.a-a.a) || (b.L.q-a.L.q)); }
/* a ogni aggiornaStato: il prima (giorni completati, serie) resta in memoria; con un gesto si guarda cos'è cambiato */
function festeControlla(n){
  if(!SCHEDA || !GIORNI.length) return;
  const modo=FESTA_MODO; if(modo==='attendi') return;   /* fatica o durata mentre si scrive: si guarda quando il campo si lascia */
  const fatti=GIORNI.map((g,gi)=>giornoCompletato(gi)), chiave=GIORNI.join('|')+'#'+(+((SCHEDA.sync||{}).settimana)||0);
  const p=FESTA_PRIMA; FESTA_PRIMA={fatti:fatti, n:+n||0, chiave:chiave};
  if(modo!=='subito' || !p || p.chiave!==chiave || !vistaOn('gioco')) return;   /* Cosa vedi: niente feste */
  const nuovi=fatti.map((f,gi)=>(f && !p.fatti[gi])? gi : -1).filter(gi=>gi>=0); if(!nuovi.length) return;
  const leghe=festaLeghe(nuovi).filter(x=>!FESTE_FATTE.has('lega|'+x.n+'|'+x.a));
  leghe.forEach(x=>{ FESTE_FATTE.add('lega|'+x.n+'|'+x.a); REC_NUOVE[x.n]={da:x.da, a:x.a}; });
  if(leghe.length) FESTA_CODA.push({tipo:'lega', leghe:leghe});
  const m=+n||0;
  if(m>p.n && !FESTE_FATTE.has('serie|'+m)){ FESTE_FATTE.add('serie|'+m); FESTA_CODA.push({tipo:SERIE_TAPPE.includes(m)? 'tappa' : 'settimana', n:m}); }
  if(!FESTA_APERTA) festaProssima(); }
function festaProssima(){
  const f=FESTA_CODA.shift(); if(!f){ FESTA_APERTA=0; return; }
  if(f.tipo==='settimana'){ FESTA_APERTA=0; serieAvviso(f.n); festaProssima(); return; }
  festaApri(f); }
function festaStelle(n, d, rit, dim){ let h='';
  for(let i=0;i<n;i++){ const a=(360/n)*i+(i%2? 12 : -6), dd=Math.round(d*(i%3===0? 1.15 : i%3===1? 0.85 : 1));
    h+='<span class="fe-stella" style="--a:'+a+'deg;--d:'+dd+'px;font-size:'+Math.round(dim*(i%2? 0.75 : 1))+'px;animation-duration:'+(900+(i%3)*120)+'ms;animation-delay:'+(rit+(i%4)*40)+'ms">✦</span>'; }
  return h; }
/* il premio: quello di prima entra, trema e si scioglie nel lampo (a t0 ms), poi compare il nuovo coi raggi e le stelline */
function festaPremio(vecchio, nuovo, srcNuovo, t0, liv){
  const fx=fxLega(liv);
  return '<div class="fe-scena lv'+Math.max(0, +liv||0)+'"><div class="fe-centro'+(fx.x? ' fx-scossa' : '')+'"'+(fx.x? ' style="animation-delay:'+(t0+260)+'ms"' : '')+'>'+
    '<div class="fe-raggi-w" style="animation-delay:'+(t0+120)+'ms"><div class="fe-raggi" style="animation-delay:'+(t0+120)+'ms"></div>'+(fx.r>=2? '<div class="fe-raggi b" style="animation-delay:'+(t0+120)+'ms"></div>' : '')+'</div>'+
    fxAnelli(fx.a, t0+140)+
    '<div class="fe-bagliore" style="animation-delay:'+(t0+120)+'ms"></div>'+
    '<div class="fe-premio fe-vecchia"><div class="fe-w fe-entra"><div class="fe-w fe-trema" style="animation-delay:'+(t0-530)+'ms"><div class="fe-w fe-via" style="animation-delay:'+t0+'ms">'+vecchio+'</div></div></div></div>'+
    '<div class="fe-lampo" style="animation-delay:'+(t0+30)+'ms"></div>'+
    '<div class="fe-premio fe-nuova"><div class="fe-w fe-pop" style="animation-delay:'+(t0+130)+'ms"><div class="fe-w fe-galleggia" style="animation-delay:'+(t0+870)+'ms">'+nuovo+
      (srcNuovo? '<div class="fe-lucido" style="-webkit-mask-image:url('+srcNuovo+');mask-image:url('+srcNuovo+');animation-delay:'+(t0+1070)+'ms;animation-iteration-count:'+Math.max(1, fx.l)+'"></div>' : '')+fxScintille(fx.k, t0+1000)+'</div></div></div>'+
    '<div class="fe-stelle">'+festaStelle(Math.max(8, fx.s), 150, t0+150, 18)+'</div></div></div>'; }
function festaLegaHtml(leghe){
  const x=leghe[0], L=x.L, co=!!x.corsa, base=(!co && L.i>0)? legaKgPer(L.alz, L.sesso, L.peso, LEGHE_MOD.soglie[L.i]) : 0;
  const quota=!L.prossima? 1 : co? corsaQuotaBarra(L) : Math.min(1, Math.max(0.04, (x.x.m-base)/((L.prossima-base)||1)));
  /* la corsa (05/12/2026): il tempo e il passo, «più in forma di…», la soglia della lega dopo come tempo o metri */
  const meta=co? corsaValoreTel(L)+' · '+corsaPassoTel(L) : recTesto(x.x)+' · 1RM '+nfR(x.x.m)+' kg', frase=co? corsaPopTel(L) : recPopTesto(L), pross=!L.prossima? '' : co? corsaSogliaTel(L, L.prossima) : nfR(L.prossima)+' kg';
  const altre=leghe.slice(1).map(y=>esc(y.n)+' · '+esc(tt(LEGHE_NOMI[y.a]))).join(' · ');
  return '<div class="fe-velo"></div><div class="fe-corpo">'+festaPremio(coppaHtml(x.da), coppaHtml(x.a), LEGHE_IMG.coppe[x.a], 1530, x.a)+
    '<div class="fe-testo">'+
      '<div class="fe-kicker fe-su" style="animation-delay:2250ms">✦ '+esc(tt('Nuova lega'))+' ✦</div>'+
      '<span class="lega l'+x.a+' fe-lega fe-pill" style="animation-delay:2400ms">'+esc(tt(LEGHE_NOMI[x.a]))+'</span>'+
      '<div class="fe-titolo fe-su" style="animation-delay:2650ms">'+esc(x.n)+'</div>'+
      '<div class="fe-meta fe-su" style="animation-delay:2750ms">'+esc(meta)+'</div>'+
      '<div class="fe-frase fe-su" style="animation-delay:3000ms">'+esc(frase)+'</div>'+
      (L.prossima? '<div class="fe-barra fe-su" style="animation-delay:3300ms"><div class="fe-barra-r"><span>'+esc(tt('Prossima lega'))+': '+esc(tt(LEGHE_NOMI[x.a+1]))+'</span><span>'+esc(pross)+'</span></div>'+
          '<span class="fe-traccia"><i style="--a2:'+Math.round(quota*100)+'%;animation-delay:3550ms"></i></span></div>'
        : '<div class="fe-frase fe-su" style="animation-delay:3300ms">'+esc(tt('la lega più alta'))+'</div>')+
      (altre? '<div class="fe-altre fe-su" style="animation-delay:3500ms">'+esc(tt('e anche'))+': '+altre+'</div>' : '')+
    '</div><button type="button" class="btn-big fe-continua fe-su" style="animation-delay:3900ms">'+esc(tt('Continua'))+'</button></div>'; }
function festaTappaHtml(n){
  const img=k=>'<img src="'+serieImg(k)+'" alt="" draggable="false">', i=SERIE_TAPPE.indexOf(n), prossima=SERIE_TAPPE[i+1], ult=SERIE_TAPPE.length-1;
  const sett=k=>k+' '+tt(k===1? 'settimana' : 'settimane'), pos=j=>(j/ult*100).toFixed(2)+'%';
  const passi=SERIE_TAPPE.map((t,j)=>'<span class="fe-nodo'+(j<i? ' fatto' : '')+'" style="left:'+pos(j)+'"></span>'+
    (j===i? '<span class="fe-nodo fatto fe-pill" style="left:'+pos(j)+';animation-delay:3850ms"></span>' : '')+
    '<span class="fe-nodo-n'+(j===i? ' forte' : '')+'" style="left:'+pos(j)+'">'+t+'</span>').join('');
  return '<div class="fe-velo"></div><div class="fe-corpo">'+festaPremio(img(n-1), img(n), serieImg(n), 1750, TAPPA_LIV[n]||3)+
    '<div class="fe-numero"><div class="fe-num"><span class="fe-rullo"><span style="animation-delay:850ms"><i>'+(n-1)+'</i><i>'+n+'</i></span></span></div>'+
      '<div class="fe-num-s">'+esc(tt(n===1? 'settimana di fila' : 'settimane di fila'))+'</div></div>'+
    '<div class="fe-testo">'+
      '<div class="fe-kicker fe-su" style="animation-delay:2450ms">✦ '+esc(tt('Nuova tappa'))+' ✦</div>'+
      '<div class="fe-titolo t fe-su" style="animation-delay:2600ms">'+esc(tt(SERIE_NOMI[n]))+'</div>'+
      '<div class="fe-frase t fe-su" style="animation-delay:2800ms">'+esc(sett(n)+' '+tt(n===1? 'completa' : 'complete')+', '+tt('con tutti i giorni della scheda')+'.')+'</div>'+
      '<div class="fe-tappe fe-su" style="animation-delay:3050ms"><div class="fe-tappe-in"><div class="fe-linea"><i style="--da:'+pos(Math.max(0, i-1))+';--a2:'+pos(i)+';animation-delay:3350ms"></i></div>'+passi+'</div></div>'+
      '<div class="fe-piccola fe-su" style="animation-delay:4100ms">'+esc(prossima? tt('prossima tappa')+': '+sett(prossima) : tt('la tappa più alta'))+'</div>'+
    '</div><button type="button" class="btn-big fe-continua fe-su" style="animation-delay:4300ms">'+esc(tt('Continua'))+'</button></div>'; }
function festaApri(f){
  let ov=$('festa');
  if(!ov){ ov=document.createElement('div'); ov.id='festa'; ov.className='fe-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); document.body.appendChild(ov);
    /* un tocco ovunque chiude, ma non nel primo mezzo secondo (il tocco che ha fatto partire la festa) */
    ov.onclick=e=>{ if(Date.now()-FESTA_APERTA<600 && !(e.target.closest && e.target.closest('.fe-continua'))) return; festaChiudi(); }; }
  ov.innerHTML=f.tipo==='lega'? festaLegaHtml(f.leghe) : festaTappaHtml(f.n);
  const fermo=festaFermo(); ov.classList.toggle('fermo', fermo);
  ov.style.display='block'; FESTA_APERTA=Date.now();
  festaVibra([40,50,90], fermo? 0 : (f.tipo==='lega'? 1660 : 1880)); }
function festaChiudi(){ const ov=$('festa'); if(ov){ ov.style.display='none'; ov.innerHTML=''; } FESTA_APERTA=0; festaProssima(); }
/* la serie sale di una settimana (non una tappa): l'avviso in basso, che si chiude da solo */
function serieAvviso(n){
  const i=SERIE_TAPPE.filter(x=>n>=x).length, prima=SERIE_TAPPE[i-1]||0, prossima=SERIE_TAPPE[i];
  const q=k=>prossima? Math.round(Math.min(1, Math.max(0, (k-prima)/(prossima-prima)))*100) : 100;
  let el=$('serie-avviso');
  if(!el){ el=document.createElement('div'); el.id='serie-avviso'; el.className='serie-avviso'; el.setAttribute('role', 'status'); document.body.appendChild(el); el.onclick=serieAvvisoChiudi; }
  el.innerHTML='<div class="sa-card"><span class="sa-m"><img src="'+serieImg(n)+'" alt="" draggable="false"></span><span class="sa-l">'+
    '<span class="sa-t">'+esc(n+' '+tt(n===1? 'settimana di fila' : 'settimane di fila'))+'</span>'+
    '<span class="sa-s">'+esc(prossima? tt('prossima tappa')+': '+prossima+' '+tt('settimane') : tt('la tappa più alta'))+'</span>'+
    '<span class="fe-traccia"><i style="--da:'+q(n-1)+'%;--a2:'+q(n)+'%"></i></span></span></div>';
  el.classList.toggle('fermo', festaFermo()); el.hidden=false; el.classList.remove('va'); void el.offsetWidth; el.classList.add('va');
  festaVibra(50, 450); clearTimeout(SERIE_AVVISO_T); SERIE_AVVISO_T=setTimeout(serieAvvisoChiudi, 5200); }
function serieAvvisoChiudi(){ const el=$('serie-avviso'); if(el) el.hidden=true; clearTimeout(SERIE_AVVISO_T); }
/* la coppa che gira nell'elenco dei record: quella di prima, quella nuova, e la lega che cambia */
function legaBoxSale(da, L){
  return '<span class="lega-c sale"><span class="lc-coppe"><span class="lc-v">'+coppaHtml(da)+'</span><span class="lc-n">'+coppaHtml(L.i)+'</span>'+
    '<span class="lc-stelle">'+festaStelle(7, 34, 1220, 10)+'</span></span><span class="lc-pill">'+
    (da>=0? '<span class="lega l'+da+' lc-pv">'+esc(tt(LEGHE_NOMI[da]))+'</span>' : '<span class="lega nd lc-pv">—</span>')+
    '<span class="lega l'+L.i+' lc-pn">'+esc(tt(LEGHE_NOMI[L.i]))+'</span></span></span>'; }

/* ── I MIEI RECORD. Il cliente sceglie gli esercizi (anche fuori dalla scheda); per ognuno il record (la serie col massimale
      stimato più alto: dalla storia mandata dal PC, una serie per settimana, più quello che ha scritto in questa settimana),
      la lega (tools/leghe/LEGGIMI.md) e, toccandolo, l'andamento del massimale nel tempo. ── */
let REC_SEL='', REC_SCEGLI=false, REC_CERCA='', REC_CORSA='';
var REC_ANIMA=null;   /* il tocco su una riga dei record: da dove parte la coppa della vetrina (si usa una volta sola) */
function recKey(){ return 'tms-rec-'+(((SCHEDA&&SCHEDA.profilo)||{}).slug||'cliente'); }
function recLeggi(){ try{ const o=JSON.parse(localStorage.getItem(recKey())||'null'); if(o && Array.isArray(o.sel)) return o; }catch(e){} return null; }
function recScrivi(o){ try{ localStorage.setItem(recKey(), JSON.stringify(o)); }catch(e){} }
/* massimale stimato: le STESSE formule del PC (rm1 di src/app/02-calcoli.js), con la formula e il RIR scelti nel profilo */
function rm1Tel(peso, rip){ peso=+peso||0; rip=+rip||0; if(peso<=0 || rip<=0) return 0;
  const ep=peso*(1+rip/30), br=(rip<=10)? peso*36/(37-rip) : ep, lo=peso*Math.pow(rip, 0.10), f=String(extraDi('e1rm')||'epley');
  if(f==='brzycki') return br; if(f==='lombardi') return lo; if(f==='media') return (ep+br+lo)/3; return ep; }
function quotaTel(nome){ const q=(extraDi('quote')||{})[String(nome||'').trim()]; return +q>0? +q : 0; }
function corpoTel(){ return +cpCorpo(dataLoc(new Date())).peso||0; }
/* una serie → kg scritti (per trazioni e dip la zavorra), carico vero (corpo × quota + zavorra, come caricoEff del PC), massimale */
function recSerie(nome, kg, rip, rir, corpo){
  const q=quotaTel(nome), car=(+kg||0)+(q>0? q*(+corpo||0) : 0), r=(+rip||0)+((extraDi('rirNel1rm') && rir!=null && rir!=='')? (+rir||0) : 0);
  return {kg:+kg||0, rip:+rip||0, rir:(rir==null || rir==='')? null : +rir, corpo:+corpo||0, q:q, car:car, m:rm1Tel(car, r)}; }
/* settimana ISO (anno·100 + settimana) come i codici dello Storico del PC (schedaCode) */
function codiceSett(d){ const x=new Date(Date.UTC(+d.slice(0,4), +d.slice(5,7)-1, +d.slice(8,10))); x.setUTCDate(x.getUTCDate()-(x.getUTCDay()+6)%7+3);
  const y=x.getUTCFullYear(), f=new Date(Date.UTC(y,0,4)); return y*100+1+Math.round(((x-f)/86400000-3+((f.getUTCDay()+6)%7))/7); }
/* le serie di questa settimana scritte qui (righe toccate), per esercizio fatto */
function recSettimana(){ const o={};
  (typeof WROWS!=='undefined'? WROWS : []).forEach(r=>{ if(!exFatto(r.rid)) return; const n=String(nomeFatto(r)||'').trim(), kg=num('p-'+r.rid), rip=num('r-'+r.rid);
    if(!n || !(rip>0)) return; (o[n]=o[n]||[]).push({rid:r.rid, kg:kg||0, rip:rip, rir:num('rir-'+r.rid)}); });
  return o; }
/* i punti dell'andamento: il migliore di ogni settimana (storia del PC + questa settimana), nel modo scelto (recModoTel) */
function recPunti(nome, sett, modo){
  nome=String(nome||'').trim(); const st=(extraDi('storia')||{})[nome]||[], cs=extraDi('corpoSett')||{}, oggiC=corpoTel(), per={};
  st.forEach(v=>{ if(!Array.isArray(v) || !(+v[0]>0)) return; const x=recSerie(nome, v[1], v[2], v[3], +cs[v[0]]||oggiC); x.c=+v[0];
    if(recMeglio(x, per[x.c], modo)) per[x.c]=x; });
  const c0=codiceSett(dataLoc(new Date()));
  ((sett||recSettimana())[nome]||[]).forEach(v=>{ const x=recSerie(nome, v.kg, v.rip, v.rir, oggiC); x.c=c0; x.ora=true; x.rid=v.rid;
    if(recMeglio(x, per[c0], modo)) per[c0]=x; });
  return Object.values(per).sort((a,b)=>a.c-b.c); }
function recMigliore(p, modo){ return p.reduce((b,x)=>recMeglio(x, b, modo)? x : b, null); }
/* ── COME SI CONTA IL RECORD (Marco, 03/12/2026: «voglio che i record possano essere calcolati o con 1rm o con il massimale
      effettivo, massimo peso sollevato… con un toggle», poi «stessa cosa anche per telefono»; come nel riquadro dei fondamentali
      del PC, recModo in 08b-leghe.js). «1RM stimato» (rm, di serie): il record è il massimale stimato (x.m) e la lega viene da
      lì. «Massimale effettivo» (max): il record è il carico più alto davvero sollevato (x.car: carico vero, corpo + zavorra per
      trazioni e dip), con qualunque numero di ripetizioni; a pari carico vince la serie con più ripetizioni. Seguono la scelta
      l'elenco con le coppe, il dettaglio col grafico, la festa della lega nuova e la lega migliore della card; i «Record» della
      seduta restano sul massimale stimato. Scelta di visualizzazione: localStorage tms-rec-modo, non va al PC. ── */
function recModoTel(){ try{ return localStorage.getItem('tms-rec-modo')==='max'? 'max' : 'rm'; }catch(e){ return 'rm'; } }
function recModoScriviTel(m){ try{ localStorage.setItem('tms-rec-modo', m==='max'? 'max' : 'rm'); }catch(e){} }
function recV(x, modo){ return modo==='max'? (x.rip>0? x.car : 0) : x.m; }
function recMeglio(x, b, modo){ const v=recV(x, modo), w=b? recV(b, modo) : 0; return v>0 && (!b || v>w || (modo==='max' && v===w && x.rip>b.rip)); }
/* gli esercizi da scegliere: con la storia, della scheda (e alternative), del catalogo del coach */
function recCandidati(){
  const st=Object.keys(extraDi('storia')||{}), sc=[...new Set((typeof WROWS!=='undefined'? WROWS : []).map(r=>String(nomeFatto(r)||'').trim()).filter(Boolean))],
    cat=((SCHEDA&&SCHEDA.catalogo)||[]).map(e=>String((e&&e.n)||'').trim()).filter(Boolean);
  return {storia:st, scheda:sc.filter(n=>!st.includes(n)), catalogo:[...new Set(cat)].filter(n=>!st.includes(n) && !sc.includes(n))}; }
/* scelti dal cliente; finché non sceglie: gli esercizi con una lega fra storia e scheda, altrimenti i primi con la storia */
function recScelti(){
  const o=recLeggi(); if(o) return o.sel.filter(n=>typeof n==='string' && n.trim());
  const c=recCandidati(), tutti=c.storia.concat(c.scheda), conLega=tutti.filter(n=>legaAlzata(n));
  return (conLega.length? conLega : c.storia).slice(0, 8); }

/* ── LEGHE: quota della popolazione adulta (stesso sesso e peso) che solleva meno; stessa funzione di tools/leghe/genera.js ── */
const LEGHE_NOMI=['Legno','Bronzo','Argento','Oro','Platino','Diamante','Campione','Titano','Olimpico'];
function legaAlzata(nome){ const n=String(nome||'').trim().toLowerCase(); if(!n || typeof LEGHE_MOD==='undefined') return null;
  return Object.keys(LEGHE_MOD.alz).find(id=>LEGHE_MOD.alz[id].nomi.some(x=>x.toLowerCase()===n))||null; }
function erfcTel(x){ const z=Math.abs(x), t=1/(1+0.5*z);
  const r=t*Math.exp(-z*z-1.26551223+t*(1.00002368+t*(0.37409196+t*(0.09678418+t*(-0.18628806+t*(0.27886807+t*(-1.13520398+t*(1.48851587+t*(-0.82215223+t*0.17087277)))))))));
  return x>=0? r : 2-r; }
function phiTel(x){ return 0.5*erfcTel(-x/Math.SQRT2); }
function legaQuota(alz, sesso, peso, kg){
  const T=LEGHE_MOD.alz[alz] && LEGHE_MOD.alz[alz][sesso]; if(!T || !(kg>0) || !(peso>0)) return null;
  const w=LEGHE_MOD.pesi[sesso], x=Math.log(Math.min(T.b[1], Math.max(T.b[0], peso))), lx=Math.log(kg), m=F=>F[0]+F[1]*x+F[2]*x*x;
  const mG=m(T.G); let fN=0; LEGHE_MOD.eta[sesso].forEach(([pw,d,s])=>{ fN+=pw*phiTel((lx-mG-d)/s); });
  return w.N*fN + w.G*phiTel((lx-mG)/T.G[3]) + w.P*phiTel((lx-m(T.P))/T.P[3]); }
function legaDi(q){ const S=LEGHE_MOD.soglie, L=v=>Math.log10(1/Math.max(1-v, 1e-9)); let i=S.length-1; while(i>0 && q<S[i]) i--;
  const lo=S[i], hi=i<S.length-1? S[i+1] : 0.99999, f=Math.min(1, Math.max(0, (L(q)-L(lo))/(L(hi)-L(lo))));
  return {i:i, f:f, punti:Math.min(1000, Math.round((i? 100*(i+1) : 1)+(i? 99 : 198)*f+((i===S.length-1 && f>=1)? 1 : 0)))}; }
function legaKgPer(alz, sesso, peso, q){ let lo=1, hi=1500; for(let k=0;k<50;k++){ const m=Math.sqrt(lo*hi); if(legaQuota(alz, sesso, peso, m)<q) lo=m; else hi=m; } return hi; }
/* la lega di un record (massimale sul carico vero), o il motivo per cui non c'è */
function recLega(nome, x, modo){
  const alz=legaAlzata(nome); if(!alz) return {no:'esercizio'};
  const c=(SCHEDA&&SCHEDA.corpo)||{}, sesso=(c.sesso==='M'||c.sesso==='F')? c.sesso : '';
  if(!sesso) return {no:'sesso'};
  const peso=x.corpo||corpoTel(); if(!(peso>0)) return {no:'peso'};
  const q=legaQuota(alz, sesso, peso, recV(x, modo)); if(q==null) return {no:'esercizio'};
  const L=legaDi(q), prossima=L.i<LEGHE_NOMI.length-1? legaKgPer(alz, sesso, peso, LEGHE_MOD.soglie[L.i+1]) : 0;
  return {alz:alz, sesso:sesso, peso:peso, q:q, i:L.i, punti:L.punti, prossima:prossima, modo:modo==='max'? 'max' : 'rm'}; }
/* ── LA COPPA della lega (STESSA funzione di src/app/08b-leghe.js). Marco, 03/12/2026: i disegni rifatti con Gemini, uno
      per lega (più la lega è alta, più la coppa è ricca: Legno senza manici, dal Bronzo i manici, dal Platino la stella, dal
      Campione l'alloro, Olimpico anche i raggi). Sono in LEGHE_IMG.coppe (src/dati/06-leghe.js): li scontorna e li porta alla
      stessa misura tools/leghe/immagini.py, li mette nell'app tools/leghe/genera.js. i < 0 = coppa vuota tratteggiata
      (nessuna lega), disegnata qui coi colori della tavolozza. ── */
function coppaHtml(i){
  if(i>=0 && LEGHE_IMG.coppe[i]) return '<img class="coppa l'+i+'" src="'+LEGHE_IMG.coppe[i]+'" alt="" draggable="false">';
  return '<svg class="coppa vuota" viewBox="2.5 2.8 51 51" aria-hidden="true">'+
    '<path class="cp-c" d="M16.5 9H39.5V14C39.5 25.5 34.5 31.5 28 31.5C21.5 31.5 16.5 25.5 16.5 14Z"/><rect class="cp-c" x="15" y="6" width="26" height="3.4" rx="1.7"/>'+
    '<path class="cp-c" d="M25.2 31H30.8L30 38H26Z"/><rect class="cp-c" x="23" y="37.5" width="10" height="2.6" rx="1.2"/>'+
    '<path class="cp-b" d="M19 41H37L38.5 47H17.5Z"/><rect class="cp-b" x="16" y="47" width="24" height="5" rx="1.2"/></svg>'; }
function legaBox(L, grande){
  if(!vistaOn('gioco')) return '';   /* Cosa vedi: i record senza leghe */
  if(!L || L.no) return '<span class="lega-c'+(grande? ' grande' : '')+'">'+coppaHtml(-1)+'<span class="lega nd">'+(grande? esc(tt('senza lega')) : '—')+'</span></span>';
  return '<span class="lega-c'+(grande? ' grande' : '')+'">'+coppaHtml(L.i)+'<span class="lega l'+L.i+'">'+esc(tt(LEGHE_NOMI[L.i]))+(grande? '<small>'+L.punti+'</small>' : '')+'</span></span>'; }
function nfR(v, d){ return (+v).toLocaleString(LANGP==='en'? 'en-GB' : 'it-IT', {minimumFractionDigits:d||0, maximumFractionDigits:d||0}); }
/* «100 kg × 5» (per trazioni e dip: «corpo + 10 kg × 5») */
function recKg(x){ return x.q>0? (x.kg>0? tt('corpo')+' + '+nfR(x.kg, x.kg%1? 1 : 0)+' kg' : tt('corpo libero')) : nfR(x.kg, x.kg%1? 1 : 0)+' kg'; }
function recTesto(x){ return recKg(x)+' × '+x.rip+(x.rir!=null? ' · RIR '+x.rir : ''); }
function recQuandoTesto(x){ return x.ora? tt('questa settimana') : tt('settimana del')+' '+lunediCodice(x.c).split('-').reverse().join('/'); }
function recPopTesto(L){
  const chi=tt(L.sesso==='F'? 'donne' : 'uomini')+' '+tt('di')+' '+nfR(L.peso)+' kg';
  if(L.q<0.99) return tt('più forte di')+' '+Math.floor(L.q*100)+' '+tt('adulti su 100')+' ('+chi+')';
  const n=1/(1-L.q); return tt('solo 1 adulto su')+' '+nfR(n>=1e5? 1e5 : Math.round(n/(n>=1000? 100 : 10))*(n>=1000? 100 : 10))+(n>=1e5? '+' : '')+' '+tt('solleva di più')+' ('+chi+')'; }

/* card nella pagina Allenamento */
function renderRecCard(){
  const m=$('meta-rec'); if(!m) return;
  const sel=recScelti(), sett=recSettimana(), modo=recModoTel(); let top=null;
  sel.forEach(n=>{ const b=recMigliore(recPunti(n, sett, modo), modo); if(!b) return; const L=recLega(n, b, modo); if(L && !L.no && (!top || L.i>top.i)) top=L; });
  corsaRecordTutti().forEach(L=>{ if(L && !L.no && (!top || L.i>top.i)) top=L; });
  m.textContent=sel.length? sel.length+' '+tt(sel.length===1? 'esercizio' : 'esercizi')+(top && vistaOn('gioco')? ' · '+tt('lega migliore')+' '+tt(LEGHE_NOMI[top.i]) : '') : tt('scegli gli esercizi da seguire');
}
function recApri(){ REC_SEL=''; REC_SCEGLI=false; REC_CERCA=''; REC_CORSA='';
  const nk=Object.keys(REC_NUOVE); if(nk.length) recVistaScrivi(nk.some(k=>k.indexOf('corsa|')===0)? 'cardio' : 'pesi');   /* una lega nuova: si apre dove è salita */
  navEntra(); mostra('rec'); renderRec(); }
function renderRec(){
  const box=$('rec-body'); if(!box) return;
  try{ barraAggiorna(); }catch(e){}   /* titolo e «indietro» seguono elenco, dettaglio e scelta */
  if(REC_SCEGLI) return renderRecScegli(box);
  if(REC_SEL) return renderRecDettaglio(box, REC_SEL);
  if(REC_CORSA) return renderCorsaDettaglio(box, REC_CORSA);
  if(recVista()==='cardio') return renderCardioRec(box);
  const sel=recScelti(), sett=recSettimana(), modo=recModoTel();
  let h=recVistaHtml()+'<p class="sez-nota">'+esc(tt(modo==='max'? 'Il carico più alto sollevato in ogni esercizio, con la lega: quanto è raro sollevarlo fra gli adulti del tuo sesso e del tuo peso.' : 'Il massimale stimato più alto di ogni esercizio, con la lega: quanto è raro sollevarlo fra gli adulti del tuo sesso e del tuo peso.'))+' '+infoBtn('record-leghe')+'</p>';
  if(!sel.length) h+='<div class="avviso">'+esc(tt('Scegli gli esercizi da seguire: quelli della scheda o qualsiasi altro.'))+'</div>';
  else { const mb=(m, lab)=>'<button type="button" class="mini'+(modo===m? ' on' : '')+'" data-rec-modo="'+m+'" aria-pressed="'+(modo===m)+'">'+esc(tt(lab))+'</button>';
    h+='<div class="rec-modo" role="group" aria-label="'+esc(tt('Come si conta il record'))+'">'+mb('rm', '1RM stimato')+mb('max', 'Massimale effettivo')+'</div><div id="rec-lista">';
    sel.forEach(n=>{ const p=recPunti(n, sett, modo), b=recMigliore(p, modo), L=b? recLega(n, b, modo) : null;
      const nu=(REC_NUOVE[n] && L && !L.no && L.i===REC_NUOVE[n].a)? REC_NUOVE[n] : null; delete REC_NUOVE[n];   /* la lega nuova: la coppa gira una volta */
      h+='<button type="button" class="rec-riga'+(nu? ' sale' : '')+'" data-rec-apri="'+esc(n)+'">'+(nu? '<span class="rec-luce"></span>'+legaBoxSale(nu.da, L) : legaBox(b? L : null))+
        '<span class="rec-l"><span class="rec-n">'+esc(n)+'</span><span class="rec-m">'+
        (b? esc(recTesto(b))+' · 1RM '+nfR(b.m)+' kg'+(nu? ' · <b class="rec-nuovo">'+esc(tt('nuova lega'))+'</b>' : b.ora? ' · <b class="rec-nuovo">'+esc(tt('questa settimana'))+'</b>' : '') : esc(tt('nessuna serie ancora')))+
        '</span></span><span class="chev">'+ico('avanti')+'</span></button>'; });
    h+='</div>'; }
  h+='<button type="button" class="btn-lite" id="rec-scegli">'+ico('matita')+esc(tt('Scegli gli esercizi'))+'</button>';
  h+=recFonte();
  box.innerHTML=h;
  box.querySelectorAll('[data-rec-apri]').forEach(b=>{ b.onclick=()=>{ const c=b.querySelector('.lc-n .coppa')||b.querySelector('.coppa'), r=c? c.getBoundingClientRect() : null;
    REC_SEL=b.getAttribute('data-rec-apri'); REC_ANIMA={n:REC_SEL, r:(r && r.width)? {x:r.left+r.width/2, y:r.top+r.height/2, w:r.width} : null};   /* da dove parte la coppa */
    navEntra(); renderRec(); }; });
  $('rec-scegli').onclick=()=>{ REC_SCEGLI=true; REC_CERCA=''; navEntra(); renderRec(); };
  recVistaBind(box);
  box.querySelectorAll('[data-rec-modo]').forEach(b=>{ b.onclick=()=>{ const m=b.getAttribute('data-rec-modo'); if(m===recModoTel()) return;
    recModoScriviTel(m); renderRec(); renderRecCard(); const n=box.querySelector('[data-rec-modo="'+m+'"]'); if(n) n.focus(); }; });
}
function recFonte(){ return '<p class="rec-fonte">'+esc(tt('Leghe e punteggi come Liftoff; percentuali dal modello della popolazione del TMS su dati'))+
  ' <a href="https://fitnessvolt.com/strength-standards/" target="_blank" rel="noopener">Powered by FitnessVolt</a> (CC BY 4.0), OpenPowerlifting, Cooper Institute.</p>'; }
/* ── LA VETRINA DEL RECORD (Marco, 03/12/2026: «quando si clicca su un record… espande il trofeo con i dettagli del record ed
      una piccola animazione»). In cima al dettaglio la coppa grande coi raggi, la lega col punteggio, il massimale e la barra
      verso la lega dopo. Dopo il tocco sulla riga (REC_ANIMA, una volta sola) la coppa vola dalla riga e si ingrandisce
      (recVola), passa un riflesso, escono le stelline, il punteggio conta fino al suo valore e le righe salgono. Con «riduci
      animazioni» si vede subito l'immagine finale. Niente si salva. ── */
function recVetrina(L, an){
  if(!vistaOn('gioco')) return '';
  const con=!!(L && !L.no), src=con? LEGHE_IMG.coppe[L.i] : '', fx=fxLega(con? L.i : 0), fa=an && con;   /* più alta la lega, più ricco l'effetto */
  return '<span class="lega-c grande rv-c"><span class="rv-scena lv'+(con? L.i : 0)+(fa && fx.x? ' fx-scossa" style="animation-delay:470ms' : '')+'">'+
    (con && L.i>0? '<span class="rv-alone"></span>' : '')+(con && fx.r? '<span class="rv-raggi"></span>' : '')+(con && fx.r>=2? '<span class="rv-raggi b"></span>' : '')+(fa? fxAnelli(fx.a, 470) : '')+
    '<span class="rv-volo">'+coppaHtml(con? L.i : -1)+(fa && src && fx.l? '<span class="rv-lucido" style="-webkit-mask-image:url('+src+');mask-image:url('+src+');animation-iteration-count:'+fx.l+'"></span>' : '')+(fa? fxScintille(fx.k, 900) : '')+'</span>'+
    (fa && fx.s? '<span class="rv-stelle">'+festaStelle(fx.s, 80, 520, 13)+'</span>' : '')+'</span>'+
    (con? '<span class="lega l'+L.i+'">'+esc(tt(LEGHE_NOMI[L.i]))+'<small class="rv-punti">'+L.punti+'</small></span>' : '<span class="lega nd">'+esc(tt('senza lega'))+'</span>')+'</span>'; }
function recVola(box, da, L){
  try{ window.scrollTo(0,0); }catch(e){}
  const v=box.querySelector('.rv-volo'); if(!v || typeof v.animate!=='function') return;
  const q=v.getBoundingClientRect(), molla={duration:560, easing:'cubic-bezier(.3,1.3,.5,1)'};
  if(da && q.width) v.animate([{transform:'translate('+(da.x-q.left-q.width/2).toFixed(1)+'px,'+(da.y-q.top-q.height/2).toFixed(1)+'px) scale('+(da.w/q.width).toFixed(3)+')'}, {transform:'none'}], molla);
  else v.animate([{opacity:0, transform:'scale(.4)'}, {opacity:1, transform:'none'}], molla);
  const pt=box.querySelector('.rv-punti'); if(!pt || !L || L.no || !window.requestAnimationFrame) return;
  const fine=L.punti, t0=performance.now()+380;
  const passo=ora=>{ if(!pt.isConnected) return; const f=Math.min(1, Math.max(0, (ora-t0)/700)); pt.textContent=Math.round(fine*(1-Math.pow(1-f, 3))); if(f<1) requestAnimationFrame(passo); };
  pt.textContent='0'; requestAnimationFrame(passo); }
function renderRecDettaglio(box, nome){
  const modo=recModoTel(), p=recPunti(nome, null, modo), b=recMigliore(p, modo), A=REC_ANIMA; REC_ANIMA=null;
  let h='<div class="box"><div class="pick-title">'+esc(nome)+'</div>';
  if(!b){ box.innerHTML=h+'<p class="sez-nota">'+esc(tt('Nessuna serie ancora: il record compare appena lo scrivi nella scheda o il coach salva la settimana.'))+'</p></div>'+recFonte(); return; }
  const L=recLega(nome, b, modo), an=!!(A && A.n===nome) && !festaFermo(), v=recV(b, modo);
  /* col 1RM stimato in grande il massimale e sotto la serie; col massimale effettivo in grande il carico e sotto ripetizioni e 1RM */
  const testa=modo==='max'? '<span class="rec-n">'+esc(recKg(b))+'</span><span class="rec-m">× '+b.rip+(b.rir!=null? ' · RIR '+b.rir : '')+' · 1RM '+nfR(b.m)+' kg</span>'
    : '<span class="rec-n">1RM '+nfR(b.m)+' kg</span><span class="rec-m">'+esc(recTesto(b))+'</span>';
  h+='<div class="rec-testa rec-vetrina'+(an? ' anima' : '')+'">'+recVetrina(L, an)+'<div class="rec-l">'+testa+'<span class="rec-m">'+esc(recQuandoTesto(b))+'</span></div></div>';
  if(!vistaOn('gioco')){ /* Cosa vedi: niente leghe */ }
  else if(L && !L.no){ h+='<p class="rec-pop">'+esc(recPopTesto(L))+'</p>';
    if(L.prossima){ const base=L.i>0? legaKgPer(L.alz, L.sesso, L.peso, LEGHE_MOD.soglie[L.i]) : 0, quota=Math.min(1, Math.max(0.04, (v-base)/((L.prossima-base)||1)));
      h+='<p class="rec-pop">'+esc(tt(LEGHE_NOMI[L.i+1]))+' '+esc(tt('da'))+' <b>'+nfR(L.prossima)+' kg</b> '+esc(tt('di massimale'))+' ('+esc(tt('mancano'))+' '+nfR(Math.max(0.5, L.prossima-v), 1)+' kg)</p>'+
        '<div class="rv-barra"><span class="rv-traccia l'+L.i+'"><i style="--a2:'+Math.round(quota*100)+'%"></i></span><span class="rv-barra-r"><span>'+esc(tt(LEGHE_NOMI[L.i]))+'</span><span>'+esc(tt(LEGHE_NOMI[L.i+1]))+'</span></span></div>'; } }
  else if(L && L.no==='sesso') h+='<p class="rec-pop">'+esc(tt('La lega si calcola col sesso scritto dal coach nel profilo, che qui manca.'))+'</p>';
  else if(L && L.no==='peso') h+='<p class="rec-pop">'+esc(tt('La lega si calcola col peso del corpo: pesati o chiedi al coach di scriverlo nel profilo.'))+'</p>';
  else h+='<p class="rec-pop">'+esc(tt('La lega c’è per le 14 alzate di riferimento (squat, panca, stacco, military press, trazioni, dip…).'))+'</p>';
  h+='</div>';
  const titG=tt(modo==='max'? 'Andamento del carico più alto' : 'Andamento del massimale');
  if(p.length>=2) h+='<div class="box"><div class="pick-title">'+esc(titG)+'</div>'+recGrafico(p, b, L, modo, titG)+'</div>';
  box.innerHTML=h+recFonte();
  if(an) recVola(box, A.r, L);
}
/* il record di ogni settimana (massimale stimato o carico più alto, secondo il modo): linea, il record in oro, la soglia della
   lega dopo tratteggiata */
function recGrafico(p, b, L, modo, tit){
  const V=x=>recV(x, modo);
  const W=320, H=150, t=x=>Date.parse(lunediCodice(x.c)+'T12:00:00Z'), t0=t(p[0]), t1=Math.max(t(p[p.length-1]), t0+86400000);
  const sog=(vistaOn('gioco') && L && !L.no && L.prossima && L.prossima<=V(b)*1.25)? L.prossima : 0;
  const ys=p.map(V).concat(sog? [sog] : []), y0=Math.min(...ys)*0.96, y1=Math.max(...ys)*1.03;
  const X=x=>(8+(t(x)-t0)/(t1-t0)*(W-16)).toFixed(1), Y=v=>(H-18-(v-y0)/(y1-y0||1)*(H-30)).toFixed(1);
  let h='<svg class="rec-graf" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(tit||tt('Andamento del massimale'))+'">';
  [y0, (y0+y1)/2, y1].forEach(v=>{ h+='<line class="ra" x1="0" x2="'+W+'" y1="'+Y(v)+'" y2="'+Y(v)+'"/>'; });
  if(sog) h+='<line class="rs" x1="0" x2="'+W+'" y1="'+Y(sog)+'" y2="'+Y(sog)+'"/><text x="'+(W-4)+'" y="'+(+Y(sog)-4)+'" text-anchor="end">'+esc(tt(LEGHE_NOMI[L.i+1]))+' '+nfR(sog)+'</text>';
  h+='<path class="rl" d="'+p.map((x,i)=>(i? 'L' : 'M')+X(x)+' '+Y(V(x))).join('')+'"/>';
  p.forEach(x=>{ h+='<circle class="rp'+(x===b? ' top' : '')+(x.ora? ' ora' : '')+'" cx="'+X(x)+'" cy="'+Y(V(x))+'" r="'+(x===b? 4.5 : 3)+'"/>'; });
  const d=x=>lunediCodice(x.c).slice(5).split('-').reverse().join('/');
  h+='<text x="8" y="'+(H-4)+'">'+d(p[0])+'</text><text x="'+(W-8)+'" y="'+(H-4)+'" text-anchor="end">'+d(p[p.length-1])+'</text></svg>';
  return h+'<div class="sal-sett-r"><span>'+esc(tt('primo'))+' <b>'+nfR(V(p[0]))+'</b></span><span>'+esc(tt('record'))+' <b>'+nfR(V(b))+'</b></span><span>'+esc(tt('settimane'))+' <b>'+p.length+'</b></span></div>'; }
/* ── LEGHE DELLA CORSA (05/12/2026; STESSE funzioni di src/app/08c-leghe-corsa.js: corsaVdot, corsaQuota, corsaTempoPer…).
      Marco: «applichiamo lo stesso sistema di leghe per la parte di cardio», partendo dalla corsa. In «I miei record» la scelta
      Pesi | Corsa: una riga per 5 km, 10 km, mezza, maratona e test di Cooper, con la coppa della lega (quanti adulti dello
      stesso sesso, di qualsiasi età, hanno un VO2max più basso: registro FRIEND, LEGHE_MOD.corsa; peso ed età non contano).
      Contano le corse registrate qui (tipo «Corsa», non il trail; il tapis roulant è un altro tipo): dal grezzo il tratto più
      veloce lungo esattamente la distanza (s.migliori, gpsMigliori); le sedute di prima senza grezzo e le corse scritte sul PC
      (SCHEDA.corpo.corsa.sedute) lunghe fra la distanza e il 5 % in più, col tempo riportato alla distanza; le gare e i test di
      Cooper scritti dal coach in «Test e gare» (SCHEDA.corpo.corsa.test). Niente si salva: si ricalcola a ogni vista.
      IL VOGATORE (05/12/2026): la scelta diventa Pesi | Corsa | Vogatore; una riga, i 2000 m (VOGA_RIGA), col VO2max della
      formula di Concept2 per chi non è molto allenato (vogaVO2, come il PC) e il peso del giorno della prova (vogaPesoAl: i
      punti del peso, pesPuntiTendenza, se no il peso del profilo; per i dati del PC il peso che manda lui, kg). Contano le sedute
      «Vogatore» registrate qui (non la variante «Canottaggio») lunghe fra 2 e 2,1 km, quelle scritte sul PC e le prove di 2000 m
      di «Test e gare» (SCHEDA.corpo.voga.sedute e .test). ── */
const CORSA_RIGHE=[{k:'5000', m:5000, n:'5 km'}, {k:'10000', m:10000, n:'10 km'}, {k:'21097.5', m:21097.5, n:'Mezza maratona'}, {k:'42195', m:42195, n:'Maratona'}, {k:'cooper', m:0, n:'Test di Cooper'}];
const VOGA_RIGA={k:'voga2000', m:2000, n:'2000 m', s:'voga'}, CARDIO_RIGHE=CORSA_RIGHE.concat([VOGA_RIGA]);
function corsaRiga(k){ return CARDIO_RIGHE.find(x=>x.k===k); }
/* vogatore: formula di Concept2, non molto allenati (come vogaVO2 del PC) */
const VOGA_K={M:[10.7, 0.9], F:[10.26, 0.93]};
function vogaVO2(sec, kg, sesso){ const c=VOGA_K[sesso]; sec=+sec; kg=+kg; if(!c || !(sec>0) || !(kg>=30 && kg<=250)) return null;
  const V=(c[0]-c[1]*sec/60)*1000/kg; return V>=10? Math.min(95, V) : null; }
function vogaTempoPer(V, kg, sesso){ const c=VOGA_K[sesso]; return (c[0]-V*kg/1000)/c[1]*60; }
function vogaSeduta(s){ return !!(s && s.data && String(s.tipo||'')==='Vogatore' && s.variante!=='Canottaggio'); }
function vogaPesoAl(data){ const P=pesPuntiTendenza().slice().sort((a, b)=>a.data<b.data? -1 : 1); let kg=0; P.forEach(p=>{ if(p.data<=data) kg=+p.peso; });
  return kg || +(((SCHEDA && SCHEDA.corpo)||{}).peso)||0 || (P.length? +P[0].peso : 0); }
/* {sec (sui 2000 m), data, id, src:'vseduta'|'vtest', kg}: le sedute di qui, poi quelle scritte sul PC che qui non ci sono */
function vogaCandidati(){ const out=[], qui=new Set();
  const seduta=(id, data, km, min, kg)=>{ const m=(+km||0)*1000; min=+min||0; if(m>=2000 && m<=2100 && min>0 && corsaDataOk(data)) out.push({sec:min*60*2000/m, data:String(data), id:id, src:'vseduta', kg:kg||vogaPesoAl(String(data))}); };
  SEDUTE_FC.forEach(s=>{ if(!vogaSeduta(s)) return; const id=String(s.id||''); qui.add(id); seduta(id, s.data, fcKm(s), fcMinuti(s), 0); });
  const v=((SCHEDA && SCHEDA.corpo)||{}).voga||{};
  (Array.isArray(v.sedute)? v.sedute : []).forEach(x=>{ if(x && !qui.has(String(x.id||''))) seduta(String(x.id||''), x.data, x.km, x.min, +x.kg||0); });
  (Array.isArray(v.test)? v.test : []).forEach(x=>{ if(!x || !corsaDataOk(x.data)) return; const sec=Math.round(+x.sec); if(!(sec>=300 && sec<=1200)) return;   /* come vogaTestPulito del PC */
    out.push({sec:sec, data:String(x.data), id:String(x.id||''), src:'vtest', kg:+x.kg||vogaPesoAl(String(x.data))}); });
  return out; }
function vogaOrdine(x){ const c=VOGA_K[corsaSesso()]||VOGA_K.M, tm=x.sec/60; return x.kg>0? (c[0]-c[1]*tm)/x.kg : -tm; }
function vogaLega(r, best, sesso){
  if(!best) return {no:'dati'};
  if(!sesso) return {no:'sesso', r:r, best:best};
  const kg=+best.kg; if(!(kg>=30 && kg<=250)) return {no:'peso', r:r, best:best};
  const V=vogaVO2(best.sec, kg, sesso); if(V==null) return {no:'fuori', r:r, best:best};
  const q=corsaQuota(sesso, V); if(q==null) return {no:'dati', r:r, best:best};
  const L=legaDi(q), per=v=>vogaTempoPer(v, kg, sesso);
  return {r:r, best:best, sesso:sesso, V:V, q:q, i:L.i, f:L.f, punti:L.punti, kg:kg,
    base:L.i>0? per(corsaVdotPer(sesso, LEGHE_MOD.soglie[L.i])) : 0, prossima:L.i<LEGHE_NOMI.length-1? per(corsaVdotPer(sesso, LEGHE_MOD.soglie[L.i+1])) : 0}; }
function corsaVdot(m, sec){ m=+m; sec=+sec; if(!(m>0 && sec>0)) return null;
  const tm=sec/60; if(tm<3.5 || tm>600) return null;
  const v=andVO2(m/tm)/andPct(tm); return v>0? Math.min(95, v) : null; }
function corsaQuota(sesso, V){
  const T=(typeof LEGHE_MOD!=='undefined') && LEGHE_MOD.corsa && LEGHE_MOD.corsa[sesso]; if(!T || !(V>0)) return null;
  let f=0; T.forEach(([w, m, sd])=>{ f+=w*phiTel((V-m)/sd); }); return f; }
function corsaVdotPer(sesso, q){ let lo=5, hi=120; for(let k=0;k<60;k++){ const m=(lo+hi)/2; if(corsaQuota(sesso, m)<q) lo=m; else hi=m; } return hi; }
function corsaTempoPer(m, V){ let lo=60, hi=36000; for(let k=0;k<60;k++){ const t=(lo+hi)/2, v=corsaVdot(m, t); if(v!=null && v>V) lo=t; else hi=t; } return hi; }
function corsaMetriPer(V){ let lo=500, hi=6000; for(let k=0;k<60;k++){ const m=(lo+hi)/2, v=corsaVdot(m, 720); if(v!=null && v<V) lo=m; else hi=m; } return hi; }
function corsaSeduta(s){ return !!(s && s.data && String(s.tipo||'')==='Corsa' && s.variante!=='Trail'); }
const corsaDataOk=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d||''));
/* tutti i tempi che concorrono, riga per riga: {sec, data, id, src:'gps'|'seduta'|'gara'|'cooper', m (solo Cooper)} */
function corsaCandidati(){
  const out={}; CORSA_RIGHE.forEach(r=>{ out[r.k]=[]; });
  const scritta=(id, data, km, min)=>{ const m=(+km||0)*1000; min=+min||0; if(!(m>0 && min>0) || !corsaDataOk(data)) return;
    CORSA_RIGHE.forEach(r=>{ if(r.m && m>=r.m && m<=r.m*1.05) out[r.k].push({sec:min*60*r.m/m, data:String(data), id:id, src:'seduta'}); }); };
  const qui=new Set();
  SEDUTE_FC.forEach(s=>{ if(!corsaSeduta(s)) return; const id=String(s.id||''); qui.add(id);
    if(Array.isArray(s.migliori)){ s.migliori.forEach(([d, sec])=>{ const r=CORSA_RIGHE.find(x=>x.m===+d); if(r && sec>0) out[r.k].push({sec:+sec, data:s.data, id:id, src:'gps'}); }); return; }
    if(s.grezzo && !(+s.distanzaScritta>0)) return;   /* il grezzo non è ancora letto (fcCarica); senza GPS conta la distanza del display */
    scritta(id, s.data, fcKm(s), fcMinuti(s)); });
  const c=((SCHEDA && SCHEDA.corpo)||{}).corsa||{};
  (Array.isArray(c.sedute)? c.sedute : []).forEach(x=>{ if(x && !qui.has(String(x.id||''))) scritta(String(x.id||''), x.data, x.km, x.min); });
  (Array.isArray(c.test)? c.test : []).forEach(x=>{
    if(!x || !AND_TIPI.includes(x.tipo) || !corsaDataOk(x.data)) return;
    const m=Math.round(+x.m), sec=x.tipo==='cooper'? 720 : Math.round(+x.sec), id=String(x.id||''), data=String(x.data);
    if((x.tipo==='cooper'? andCooper(m)==null : (m<1500 || m>42200)) || andVdot(m, sec)==null) return;   /* come cfTestPulito del PC */
    if(x.tipo==='cooper'){ out.cooper.push({m:m, sec:720, data:data, id:id, src:'cooper'}); return; }
    CORSA_RIGHE.forEach(r=>{ if(r.m && m>=r.m*0.995 && m<=r.m*1.05) out[r.k].push({sec:sec*r.m/m, data:data, id:id, src:'gara'}); }); });
  out[VOGA_RIGA.k]=vogaCandidati();
  return out; }
function corsaMigliore(r, lista){ return (lista||[]).reduce((b, x)=>(!b || (r.s==='voga'? vogaOrdine(x)>vogaOrdine(b) : r.k==='cooper'? x.m>b.m : x.sec<b.sec))? x : b, null); }
function corsaSesso(){ const sx=((SCHEDA && SCHEDA.corpo)||{}).sesso; return (sx==='M' || sx==='F')? sx : ''; }
/* la lega di un tempo: {r, best, V, q, i, f, punti, base, prossima}, o {no:'dati'|'sesso'} (come corsaLega del PC) */
function corsaLega(r, best, sesso){
  if(r && r.s==='voga') return vogaLega(r, best, sesso);
  if(!best) return {no:'dati'};
  const V=r.k==='cooper'? corsaVdot(best.m, 720) : corsaVdot(r.m, best.sec);
  if(V==null) return {no:'dati', r:r, best:best};
  if(!sesso) return {no:'sesso', r:r, best:best, V:V};
  const q=corsaQuota(sesso, V); if(q==null) return {no:'dati', r:r, best:best};
  const L=legaDi(q), per=v=>r.k==='cooper'? corsaMetriPer(v) : corsaTempoPer(r.m, v);
  return {r:r, best:best, sesso:sesso, V:V, q:q, i:L.i, f:L.f, punti:L.punti,
    base:L.i>0? per(corsaVdotPer(sesso, LEGHE_MOD.soglie[L.i])) : 0, prossima:L.i<LEGHE_NOMI.length-1? per(corsaVdotPer(sesso, LEGHE_MOD.soglie[L.i+1])) : 0}; }
/* il record di ogni riga che ne ha uno */
function corsaRecordTutti(cand){ cand=cand||corsaCandidati(); const sx=corsaSesso();
  return CARDIO_RIGHE.filter(r=>cand[r.k].length).map(r=>corsaLega(r, corsaMigliore(r, cand[r.k]), sx)); }
/* testi (come quelli del PC) */
function corsaValoreTel(L){ return L.r.k==='cooper'? nfR(L.best.m)+' m' : fcDur(L.best.sec); }
function corsaPassoTel(L){ if(L.r.s==='voga') return andPasso(L.best.sec/4)+'/500 m';
  return andPasso(L.r.k==='cooper'? 720/(L.best.m/1000) : L.best.sec/(L.r.m/1000))+'/km'; }
function corsaDataTel(d){ return String(d||'').split('-').reverse().join('/'); }
function corsaFonteTel(b){ const d=corsaDataTel(b.data);
  return b.src==='gps'? tt('corsa del')+' '+d+' · '+tt('il tratto più veloce') : b.src==='seduta'? tt('corsa del')+' '+d+' · '+tt('distanza e durata scritte')
    : b.src==='cooper'? tt('test di Cooper del')+' '+d : b.src==='vseduta'? tt('vogatore del')+' '+d+' · '+tt('distanza e durata scritte')
    : b.src==='vtest'? tt('test di 2000 m del')+' '+d : tt('gara del')+' '+d; }
/* perché una riga è senza lega */
function corsaNoTel(L){ return tt(L.no==='peso'? 'La lega del vogatore si calcola col peso del corpo, che qui manca.'
  : L.no==='fuori'? 'Tempo fuori dai dati della formula di Concept2: niente lega.' : 'La lega si calcola col sesso scritto dal coach nel profilo, che qui manca.'); }
/* la soglia dalla parte sicura: metri arrotondati in su, tempo troncato al secondo (corsaSogliaNum del PC) */
function corsaSogliaNum(L, v){ return L.r.k==='cooper'? Math.ceil(v/10)*10 : Math.floor(v); }
function corsaSogliaTel(L, v){ return L.r.k==='cooper'? nfR(corsaSogliaNum(L, v))+' m' : fcDur(corsaSogliaNum(L, v)); }
function corsaMancaTel(L){ const s=corsaSogliaNum(L, L.prossima); return L.r.k==='cooper'? nfR(Math.max(10, s-L.best.m))+' m' : fcDur(Math.max(1, Math.round(L.best.sec)-s)); }
function corsaQuotaBarra(L){ const coop=L.r.k==='cooper', v=coop? L.best.m : L.best.sec;
  return Math.min(1, Math.max(0.04, coop? (v-L.base)/((L.prossima-L.base)||1) : L.base? (L.base-v)/((L.base-L.prossima)||1) : L.f)); }
function corsaPopTel(L){
  const chi=tt(L.sesso==='F'? 'donne' : 'uomini');
  if(L.q<0.99) return tt('più in forma di')+' '+Math.floor(L.q*100)+' '+tt('adulti su 100')+' ('+chi+')';
  const n=1/(1-L.q), g=n>=1000? 100 : 10;
  return tt('solo 1 adulto su')+' '+nfR(n>=1e5? 1e5 : Math.round(n/g)*g)+(n>=1e5? '+' : '')+' '+tt('ha più fiato')+' ('+chi+')'; }
/* la scelta Pesi | Cardio in cima a «I miei record» (localStorage tms-rec-vista: scelta di visualizzazione, non va al PC).
   Marco, 07/12/2026: corsa e vogatore stanno DENTRO Cardio, come panca e squat dentro Pesi (prima erano Pesi | Corsa | Vogatore:
   le scelte vecchie «corsa» e «voga» valgono come «cardio») */
const REC_VISTE=['pesi', 'cardio'];
function recVistaNorm(v){ return (v==='corsa' || v==='voga')? 'cardio' : REC_VISTE.includes(v)? v : 'pesi'; }
function recVista(){ try{ return recVistaNorm(localStorage.getItem('tms-rec-vista')); }catch(e){ return 'pesi'; } }
function recVistaScrivi(v){ try{ localStorage.setItem('tms-rec-vista', recVistaNorm(v)); }catch(e){} }
function recVistaHtml(){ const v=recVista(), b=(k, lab)=>'<button type="button" class="mini'+(v===k? ' on' : '')+'" data-rec-vista="'+k+'" aria-pressed="'+(v===k)+'">'+esc(tt(lab))+'</button>';
  return '<div class="rec-modo rec-vista" role="group" aria-label="'+esc(tt('Quali record'))+'">'+b('pesi', 'Pesi')+b('cardio', 'Cardio')+'</div>'; }
function recVistaBind(box){ box.querySelectorAll('[data-rec-vista]').forEach(b=>{ b.onclick=()=>{ const v=b.getAttribute('data-rec-vista'); if(v===recVista()) return;
  recVistaScrivi(v); renderRec(); const n=box.querySelector('[data-rec-vista="'+v+'"]'); if(n) n.focus(); }; }); }
function corsaFonteHtml(voga){ return '<p class="rec-fonte">'+esc(tt(voga==='tutti'? 'Leghe e punteggi come Liftoff; VO2max degli adulti dal registro FRIEND (Kaminsky 2015); tempi della corsa trasformati col VDOT di Daniels e Gilbert, del vogatore col VO2max della formula di Concept2 (dati di Hagerman).'
  : voga? 'Leghe e punteggi come Liftoff; VO2max degli adulti dal registro FRIEND (Kaminsky 2015), tempo trasformato col VO2max della formula di Concept2 (dati di Hagerman).'
  : 'Leghe e punteggi come Liftoff; VO2max degli adulti dal registro FRIEND (Kaminsky 2015), tempi trasformati col VDOT di Daniels e Gilbert.'))+'</p>'; }
/* il nome di una riga di Cardio fuori dal suo gruppo (titolo del dettaglio, barra in alto): «2000 m» da solo non dice che è il vogatore */
function corsaNomeTel(r){ return r? (r.s==='voga'? tt('Vogatore')+' · '+tt(r.n) : tt(r.n)) : tt('Cardio'); }
const CORSA_VUOTO='Corri all’aperto col telefono o chiedi al coach di scrivere una gara: qui vedrai i record di 5 km, 10 km, mezza e maratona, con la lega.',
  VOGA_VUOTO='Registra col telefono 2000 m a tutta al vogatore e alla fine scrivi la distanza del display, o chiedi al coach di scrivere la prova: qui vedrai il record con la lega.';
/* l'elenco di Cardio: il gruppo della corsa e quello del vogatore, come le alzate dentro Pesi */
function renderCardioRec(box){
  const cand=corsaCandidati(), sx=corsaSesso();
  let h=recVistaHtml()+'<p class="sez-nota">'+esc(tt('Il tempo migliore nella corsa e al vogatore, con la lega: quanto è raro avere quel fiato fra gli adulti del tuo sesso.'))+'</p><div id="rec-lista">';
  [['Corsa', CORSA_RIGHE, 'record-corsa', CORSA_VUOTO], ['Vogatore', [VOGA_RIGA], 'record-voga', VOGA_VUOTO]].forEach(([tit, R, info, vuoto])=>{
    const righe=R.filter(r=>cand[r.k].length);
    h+='<div class="rec-gr rec-gr-i"><span>'+esc(tt(tit))+'</span>'+infoBtn(info)+'</div>';
    if(!righe.length) h+='<p class="rec-vuoto">'+esc(tt(vuoto))+'</p>';
    righe.forEach(r=>{ const b=corsaMigliore(r, cand[r.k]), L=corsaLega(r, b, sx), ok=L && !L.no, ch='corsa|'+r.k;
      const nu=(REC_NUOVE[ch] && ok && L.i===REC_NUOVE[ch].a)? REC_NUOVE[ch] : null; delete REC_NUOVE[ch];   /* la lega nuova: la coppa gira una volta */
      h+='<button type="button" class="rec-riga'+(nu? ' sale' : '')+'" data-corsa-apri="'+esc(r.k)+'">'+(nu? '<span class="rec-luce"></span>'+legaBoxSale(nu.da, L) : legaBox(ok? L : null))+
        '<span class="rec-l"><span class="rec-n">'+esc(tt(r.n))+'</span><span class="rec-m">'+esc(corsaValoreTel({r:r, best:b})+' · '+corsaPassoTel({r:r, best:b})+' · '+corsaDataTel(b.data))+
        (nu? ' · <b class="rec-nuovo">'+esc(tt('nuova lega'))+'</b>' : '')+'</span></span><span class="chev">'+ico('avanti')+'</span></button>'; }); });
  h+='</div>';
  box.innerHTML=h+corsaFonteHtml('tutti');
  recVistaBind(box);
  box.querySelectorAll('[data-corsa-apri]').forEach(b=>{ b.onclick=()=>{ const c=b.querySelector('.lc-n .coppa')||b.querySelector('.coppa'), q=c? c.getBoundingClientRect() : null;
    REC_CORSA=b.getAttribute('data-corsa-apri'); REC_ANIMA={n:'corsa|'+REC_CORSA, r:(q && q.width)? {x:q.left+q.width/2, y:q.top+q.height/2, w:q.width} : null};
    navEntra(); renderRec(); }; }); }
/* il dettaglio: la vetrina con la coppa, quanto è raro, la barra verso la lega dopo e le migliori prove */
function renderCorsaDettaglio(box, k){
  const r=corsaRiga(k), voga=!!(r && r.s==='voga'), cand=corsaCandidati(), lista=r? cand[r.k] : [], b=r? corsaMigliore(r, lista) : null, A=REC_ANIMA; REC_ANIMA=null;
  let h='<div class="box"><div class="pick-title">'+esc(corsaNomeTel(r))+'</div>';
  if(!b){ box.innerHTML=h+'<p class="sez-nota">'+esc(tt(voga? VOGA_VUOTO : CORSA_VUOTO))+'</p></div>'+corsaFonteHtml(voga); return; }
  const L=corsaLega(r, b, corsaSesso()), ok=L && !L.no, an=!!(A && A.n==='corsa|'+k) && !festaFermo(), Lx={r:r, best:b};
  h+='<div class="rec-testa rec-vetrina'+(an? ' anima' : '')+'">'+recVetrina(ok? L : null, an)+'<div class="rec-l"><span class="rec-n">'+esc(corsaValoreTel(Lx))+'</span>'+
    '<span class="rec-m">'+esc(corsaPassoTel(Lx))+(L && L.V!=null? (voga? ' · VO2max '+nfR(L.V, 1)+' · '+nfR(L.kg, 1)+' kg' : ' · VDOT '+nfR(L.V, 1)) : '')+'</span><span class="rec-m">'+esc(corsaFonteTel(b))+'</span></div></div>';
  if(!vistaOn('gioco')){ /* Cosa vedi: niente leghe */ }
  else if(ok){ h+='<p class="rec-pop">'+esc(corsaPopTel(L))+'</p>';
    if(L.prossima) h+='<p class="rec-pop">'+esc(tt(LEGHE_NOMI[L.i+1]))+' '+esc(tt('da'))+' <b>'+esc(corsaSogliaTel(L, L.prossima))+'</b> ('+esc(tt('mancano'))+' '+esc(corsaMancaTel(L))+')</p>'+
      '<div class="rv-barra"><span class="rv-traccia l'+L.i+'"><i style="--a2:'+Math.round(corsaQuotaBarra(L)*100)+'%"></i></span><span class="rv-barra-r"><span>'+esc(tt(LEGHE_NOMI[L.i]))+'</span><span>'+esc(tt(LEGHE_NOMI[L.i+1]))+'</span></span></div>';
    else h+='<p class="rec-pop">'+esc(tt('la lega più alta'))+'</p>'; }
  else if(L && (L.no==='sesso' || L.no==='peso' || L.no==='fuori')) h+='<p class="rec-pop">'+esc(corsaNoTel(L))+'</p>';
  h+='</div>';
  /* le migliori prove della riga (al massimo 5), dalla più veloce */
  const ord=lista.slice().sort((x, y)=>voga? vogaOrdine(y)-vogaOrdine(x) : r.k==='cooper'? y.m-x.m : x.sec-y.sec).slice(0, 5);
  if(ord.length>1) h+='<div class="box"><div class="pick-title">'+esc(tt('Le migliori prove'))+'</div><div class="sal-kc-leg">'+
    ord.map(x=>'<span>'+esc(corsaFonteTel(x))+'</span><b>'+esc(corsaValoreTel({r:r, best:x}))+'</b>').join('')+'</div></div>';
  box.innerHTML=h+corsaFonteHtml(voga);
  if(an && ok) recVola(box, A.r, L); }
/* la festa dopo il salvataggio di una corsa: le righe che salgono di lega con questa seduta (prima = corsaLegheOra di prima) */
function corsaLegheOra(){ const o={}, cand=corsaCandidati(), sx=corsaSesso();
  CARDIO_RIGHE.forEach(r=>{ const L=corsaLega(r, corsaMigliore(r, cand[r.k]), sx); if(L && !L.no) o[r.k]=L.i; }); return o; }
function corsaFesta(prima, id){
  const cand=corsaCandidati(), sx=corsaSesso(), out=[];
  CARDIO_RIGHE.forEach(r=>{ const b=corsaMigliore(r, cand[r.k]); if(!b || b.id!==String(id)) return;
    const L=corsaLega(r, b, sx); if(!L || L.no) return; const da=prima[r.k]!=null? prima[r.k] : -1;
    if(L.i>da && !FESTE_FATTE.has('corsa|'+r.k+'|'+L.i)) out.push({n:tt(r.n), k:r.k, da:da, a:L.i, L:L, corsa:true}); });
  if(!out.length) return;
  out.sort((a, b)=>(b.a-a.a) || (b.L.q-a.L.q));
  out.forEach(x=>{ FESTE_FATTE.add('corsa|'+x.k+'|'+x.a); REC_NUOVE['corsa|'+x.k]={da:x.da, a:x.a}; });
  FESTA_CODA.push({tipo:'lega', leghe:out}); if(!FESTA_APERTA) festaProssima(); }
/* scelta degli esercizi: con la storia, della scheda, poi il catalogo (cercando) */
function renderRecScegli(box){
  const c=recCandidati(), sel=new Set(recScelti()), q=REC_CERCA.trim().toLowerCase(), ok=n=>!q || n.toLowerCase().includes(q);
  const riga=n=>'<label class="rec-op"><input type="checkbox" data-rec-n="'+esc(n)+'"'+(sel.has(n)? ' checked' : '')+'><span>'+esc(n)+'</span>'+(legaAlzata(n)? '<small>'+esc(tt('con lega'))+'</small>' : '')+'</label>';
  const gruppo=(tit, L)=>{ const v=L.filter(ok).slice(0, 60); return v.length? '<div class="rec-gr">'+esc(tit)+'</div>'+v.map(riga).join('') : ''; };
  const altri=[...sel].filter(n=>!c.storia.includes(n) && !c.scheda.includes(n) && !c.catalogo.includes(n));
  let h='<div class="rec-cerca"><input type="search" id="rec-cerca" placeholder="'+esc(tt('Cerca un esercizio'))+'" value="'+esc(REC_CERCA)+'"></div><div id="rec-ops">'+
    gruppo(tt('Già fatti'), c.storia)+gruppo(tt('Nella scheda'), c.scheda)+gruppo(tt('Scelti'), altri)+
    (q? gruppo(tt('Dal catalogo del coach'), c.catalogo) : (c.catalogo.length? '<p class="sez-nota">'+esc(tt('Per gli altri esercizi del catalogo scrivi nella ricerca.'))+'</p>' : ''))+
    '</div><button type="button" class="btn-lite" data-back>'+ico('check')+esc(tt('Fatto'))+'</button>';
  box.innerHTML=h;
  const cerca=$('rec-cerca'); cerca.oninput=()=>{ REC_CERCA=cerca.value; const pos=cerca.selectionStart; renderRecScegli(box); const n=$('rec-cerca'); if(n){ n.focus(); try{ n.setSelectionRange(pos, pos); }catch(e){} } };
  box.querySelectorAll('[data-rec-n]').forEach(i=>{ i.onchange=()=>{ const s=recScelti(), n=i.getAttribute('data-rec-n');
    const nuovo=i.checked? (s.includes(n)? s : s.concat(n)) : s.filter(x=>x!==n); recScrivi({sel:nuovo}); renderRecCard(); }; });
  box.querySelectorAll('[data-back]').forEach(b=>{ b.onclick=navIndietro; });
}
/* pill «Record» sulla riga e «oggi N record» nella fine della seduta: una serie di questa settimana sopra ogni settimana prima */
function recDiOggi(){ const sett=recSettimana(), out={};
  Object.keys(sett).forEach(n=>{ const p=recPunti(n, sett), prima=p.filter(x=>!x.ora), ora=p.find(x=>x.ora); if(!prima.length || !ora) return;
    const best=recMigliore(prima).m; sett[n].forEach(v=>{ const x=recSerie(n, v.kg, v.rip, v.rir, corpoTel()); if(x.m>best+1e-9) out[v.rid]=n; }); });
  return out; }
function recAggiorna(){
  const R=recDiOggi();
  document.querySelectorAll('.ex-rec').forEach(el=>{ el.hidden=!R[+el.getAttribute('data-rid')]; });
  GIORNI.forEach((g,gi)=>{ const el=$('recoggi-'+gi); if(!el) return; const n=new Set(wrowsDelGiorno(g).filter(r=>R[r.rid]).map(r=>R[r.rid])).size;
    el.hidden=!n; el.innerHTML=n? ico('coppa')+'<span>'+esc(tt('Oggi'))+' <b>'+n+'</b> '+esc((LANGP==='en' && n!==1)? 'records' : 'record')+'</span>' : ''; });
  renderRecCard();
}

