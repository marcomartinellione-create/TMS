/* ════════════════ LEGHE DELLA CORSA (05/12/2026) ════════════════
   Marco, 05/12/2026: «applichiamo lo stesso sistema di leghe per la parte di cardio», partendo dalla corsa. Stesse leghe,
   stesse soglie di rarità, stesse coppe e stessi punteggi dei pesi (08b-leghe.js); cambia la misura: ogni tempo diventa un
   VDOT (Daniels e Gilbert, la formula di cfVdot in 06i-forma-cardio.js) e la lega dice quanti adulti dello stesso sesso, di
   qualsiasi età, hanno un VO2max più basso (registro FRIEND, LEGHE_MOD.corsa: una normale per decennio, mescolate come la
   popolazione UE27; metodo in tools/leghe/LEGGIMI.md, numeri in MODELLO.md). Peso del corpo ed età non contano.
   ── I RECORD ── una riga per 5 km, 10 km, mezza, maratona e test di Cooper. Contano:
      · le corse del tab Cardio (tipo «Corsa», non la variante «Trail»): col GPS del telefono il tratto più veloce lungo
        esattamente quella distanza dentro la corsa (s.migliori, calcolato dal grezzo in 06c-sedute-grezze.js); senza grezzo
        le sedute scritte lunghe fra la distanza e il 5 % in più, col tempo riportato alla distanza;
      · le gare e prove di «Test e gare» (cardio_test, C20) lunghe fra il 99,5 % e il 105 % della distanza; il test di Cooper
        nella sua riga (metri in 12 minuti).
      Il tapis roulant non conta (la distanza la dice il nastro): una prova sul nastro si scrive in «Test e gare».
   ── REGOLA DEI DATI GREZZI ── non si salva niente: record, VDOT, lega e punteggio si ricalcolano a ogni vista. Il segno
      della coppa nascosta (localStorage tms-leghe-viste, «profilo|corsa|riga») ricorda solo da dove veniva il record visto
      ({src, id}); se quel record non c'è più il segno si rifà in silenzio.
   ── IL VOGATORE (05/12/2026, poi la corsa: «corsa poi vogatore») ── una riga, i 2000 m (VOGA_RIGA, riquadro «Vogatore ·
      record e lega» sotto quello della corsa, solo per chi ha almeno una seduta al vogatore o una prova scritta). Le stesse
      leghe, la stessa popolazione FRIEND; il tempo diventa un VO2max con la formula di Concept2, ricavata dai dati di
      F. Hagerman (Ohio University: VO2max misurato e 2000 m al vogatore sugli stessi atleti), nella versione per chi «non è
      molto allenato», per tutti: Y (litri al minuto) = 10,7 − 0,9·t negli uomini, 10,26 − 0,93·t nelle donne, t = tempo sui
      2000 m in minuti; VO2max = Y·1000 ÷ peso del corpo del giorno della prova (vogaPesoAl: l'ultimo punto del peso fino a
      quel giorno, pesoPunti di 09h; se no il peso del profilo). Sotto 10 ml/kg/min la formula è fuori dai suoi dati (lo dice
      Concept2): niente lega. La versione «molto allenati» (15,7/15,1 − 1,5·t uomini sopra/sotto 75 kg, 14,9/14,6 − 1,5·t
      donne sopra/sotto 61,36 kg) darebbe VO2max più alti: si tiene la prudente, che coi pesi leggeri d'élite torna (72 kg in
      6:05 → 72,6 ml/kg/min). Contano le sedute del Cardio «Vogatore» (non la variante «Canottaggio», in barca) lunghe fra 2 e
      2,1 km, col tempo riportato ai 2000 m, e le prove «Vogatore 2000 m» di «Test e gare» (dati_utente.voga_test, 06i).
   Il telefono ha le stesse funzioni (app-android/web/index.html, blocco «LEGHE DELLA CORSA»). */
const CORSA_RIGHE=[{k:'5000', m:5000, n:'5 km'}, {k:'10000', m:10000, n:'10 km'}, {k:'21097.5', m:21097.5, n:'Mezza maratona'}, {k:'42195', m:42195, n:'Maratona'}, {k:'cooper', m:0, n:'Test di Cooper'}];
const VOGA_RIGA={k:'voga2000', m:2000, n:'2000 m', s:'voga'};
function corsaRiga(k){ return k===VOGA_RIGA.k? VOGA_RIGA : CORSA_RIGHE.find(x=>x.k===k); }
/* ── vogatore: formula di Concept2 (non molto allenati) ── */
const VOGA_K={M:[10.7, 0.9], F:[10.26, 0.93]};
function vogaVO2(sec, kg, sesso){ const c=VOGA_K[sesso]; sec=+sec; kg=+kg; if(!c || !(sec>0) || !(kg>=30 && kg<=250)) return null;
  const V=(c[0]-c[1]*sec/60)*1000/kg; return V>=10? Math.min(95, V) : null; }
function vogaTempoPer(V, kg, sesso){ const c=VOGA_K[sesso]; return (c[0]-V*kg/1000)/c[1]*60; }
function vogaSeduta(s){ return !!(s && s.data && String(s.tipo||'')==='Vogatore' && s.variante!=='Canottaggio'); }
function vogaPesoAl(data){ const P=pesoPunti(DOC); let kg=0; P.forEach(p=>{ if(p.data<=data) kg=+p.peso; });
  return kg || +((DOC.dati_utente||{}).peso)||0 || (P.length? +P[0].peso : 0); }
/* {sec (sui 2000 m), data, id, src:'vseduta'|'vtest', kg} */
function vogaCandidati(){ const out=[];
  cardioList().forEach(s=>{ if(!vogaSeduta(s)) return; const m=cardioKm(s)*1000, min=cardioMinuti(s);
    if(m>=2000 && m<=2100 && min>0) out.push({sec:min*60*2000/m, data:s.data, id:String(s.id||''), src:'vseduta', kg:vogaPesoAl(s.data)}); });
  vogaTestList().forEach(x=>{ out.push({sec:x.sec, data:x.data, id:x.id, src:'vtest', kg:vogaPesoAl(x.data)}); });
  return out; }
/* il record del vogatore è il VO2max più alto (il peso cambia), non per forza il tempo più veloce */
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
/* VDOT per la lega: la formula di cfVdot anche oltre le 5 ore (maratone lente) e sotto il VDOT 15 */
function corsaVdot(m, sec){ m=+m; sec=+sec; if(!(m>0 && sec>0)) return null;
  const tm=sec/60; if(tm<3.5 || tm>600) return null;
  const v=cfVO2(m/tm)/cfPct(tm); return v>0? Math.min(95, v) : null; }
/* quota degli adulti dello stesso sesso con un VO2max più basso di V */
function corsaQuota(sesso, V){
  const T=(typeof LEGHE_MOD!=='undefined') && LEGHE_MOD.corsa && LEGHE_MOD.corsa[sesso]; if(!T || !(V>0)) return null;
  let f=0; T.forEach(([w, m, sd])=>{ f+=w*legaPhi((V-m)/sd); }); return f; }
function corsaVdotPer(sesso, q){ let lo=5, hi=120; for(let k=0;k<60;k++){ const m=(lo+hi)/2; if(corsaQuota(sesso, m)<q) lo=m; else hi=m; } return hi; }
/* il tempo (s) su m metri, o i metri in 12 minuti, che valgono il VDOT V */
function corsaTempoPer(m, V){ let lo=60, hi=36000; for(let k=0;k<60;k++){ const t=(lo+hi)/2, v=corsaVdot(m, t); if(v!=null && v>V) lo=t; else hi=t; } return hi; }
function corsaMetriPer(V){ let lo=500, hi=6000; for(let k=0;k<60;k++){ const m=(lo+hi)/2, v=corsaVdot(m, 720); if(v!=null && v<V) lo=m; else hi=m; } return hi; }
function corsaSeduta(s){ return !!(s && s.data && String(s.tipo||'')==='Corsa' && s.variante!=='Trail'); }
/* tutti i tempi che concorrono, riga per riga: {sec, data, id, src:'gps'|'seduta'|'gara'|'cooper', m (solo Cooper)} */
function corsaCandidati(){
  const out={}; CORSA_RIGHE.forEach(r=>{ out[r.k]=[]; });
  cardioList().forEach(s=>{ if(!corsaSeduta(s)) return; const id=String(s.id||'');
    if(Array.isArray(s.migliori)){ s.migliori.forEach(([d, sec])=>{ const r=CORSA_RIGHE.find(x=>x.m===+d); if(r && sec>0) out[r.k].push({sec:+sec, data:s.data, id:id, src:'gps'}); }); return; }
    if(s.grezzo && !(+s.distanzaScritta>0)) return;   /* il grezzo non è ancora letto (arriva con sgDopoDisegno); senza GPS conta la distanza del display */
    const m=cardioKm(s)*1000, min=cardioMinuti(s); if(!(m>0 && min>0)) return;
    CORSA_RIGHE.forEach(r=>{ if(r.m && m>=r.m && m<=r.m*1.05) out[r.k].push({sec:min*60*r.m/m, data:s.data, id:id, src:'seduta'}); }); });
  cfTestList().forEach(x=>{
    if(x.tipo==='cooper'){ out.cooper.push({m:x.m, sec:720, data:x.data, id:x.id, src:'cooper'}); return; }
    CORSA_RIGHE.forEach(r=>{ if(r.m && x.m>=r.m*0.995 && x.m<=r.m*1.05) out[r.k].push({sec:x.sec*r.m/x.m, data:x.data, id:x.id, src:'gara'}); }); });
  out[VOGA_RIGA.k]=vogaCandidati();
  return out; }
function corsaMigliore(r, lista){ return (lista||[]).reduce((b, x)=>(!b || (r.s==='voga'? vogaOrdine(x)>vogaOrdine(b) : r.k==='cooper'? x.m>b.m : x.sec<b.sec))? x : b, null); }
function corsaSesso(){ const sx=DOC.dati_utente && DOC.dati_utente.sesso; return (sx==='M' || sx==='F')? sx : ''; }
/* la lega di un tempo: {r, best, V, q, i, f, punti, base, prossima} (base e prossima: tempo o metri dove comincia questa
   lega e la dopo), o {no:'dati'|'sesso'} (il vogatore anche 'peso' e 'fuori', vogaLega) */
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
/* testi */
function corsaPassoTesto(L){ if(L.r.s==='voga') return cfFmtPasso(L.best.sec/4)+'/500 m';
  return L.r.k==='cooper'? cfFmtPasso(720/(L.best.m/1000))+'/km' : cfFmtPasso(L.best.sec/(L.r.m/1000))+'/km'; }
function corsaFonteTesto(b){ const d=cfData(b.data);
  return b.src==='gps'? t('corsa del')+' '+d+' · '+t('il tratto più veloce') : b.src==='seduta'? t('corsa del')+' '+d+' · '+t('distanza e durata scritte')
    : b.src==='cooper'? t('test di Cooper del')+' '+d : b.src==='vseduta'? t('vogatore del')+' '+d+' · '+t('distanza e durata scritte')
    : b.src==='vtest'? t('test di 2000 m del')+' '+d : t('gara del')+' '+d; }
function corsaVo2Nome(L){ return t(L.r && L.r.s==='voga'? 'VO2max stimato (Concept2)' : 'VO2max stimato (VDOT)'); }
/* perché una riga è senza lega */
function corsaNoTesto(L){ return t(L.no==='peso'? 'Per la lega del vogatore serve il peso del corpo (una pesata o il peso nel profilo).'
  : L.no==='fuori'? 'Tempo fuori dai dati della formula di Concept2: niente lega.' : 'Per la lega serve il sesso nei parametri del profilo.'); }
const corsaSenza=L=>!!(L && (L.no==='sesso' || L.no==='peso' || L.no==='fuori'));
/* la soglia si mostra dalla parte sicura: metri arrotondati in su, tempo troncato al secondo; quel che manca è la differenza fra i due numeri mostrati */
function corsaSogliaNum(L, v){ return L.r.k==='cooper'? Math.ceil(v/10)*10 : Math.floor(v); }
function corsaSoglia(L, v){ return L.r.k==='cooper'? nf(corsaSogliaNum(L, v), 0)+' m' : cfDurata(corsaSogliaNum(L, v)); }
function corsaManca(L){ const s=corsaSogliaNum(L, L.prossima); return L.r.k==='cooper'? '+'+nf(Math.max(10, s-L.best.m), 0)+' m' : '−'+cfDurata(Math.max(1, Math.round(L.best.sec)-s)); }
/* «più in forma di 87 adulti su 100 (uomini)»; oltre il 99 % «solo 1 adulto su 400 ha più fiato (uomini)» */
function corsaPopTesto(L){
  const chi=t(L.sesso==='F'? 'donne' : 'uomini');
  if(L.q<0.99) return t('più in forma di')+' '+Math.floor(L.q*100)+' '+t('adulti su 100')+' ('+chi+')';
  const n=1/(1-L.q), g=n>=1000? 100 : 10;
  return t('solo 1 adulto su')+' '+nf(n>=1e5? 1e5 : Math.round(n/g)*g, 0)+(n>=1e5? '+' : '')+' '+t('ha più fiato')+' ('+chi+')'; }
function corsaChip(L){
  if(!L || L.no==='dati') return '';
  if(corsaSenza(L)) return `<div class="lega-pc nd" title="${esc(corsaNoTesto(L))}">${t('senza lega')}</div>`;
  const tit=corsaVo2Nome(L)+' '+nf(L.V, 1)+' · '+corsaPopTesto(L)+(L.prossima? ' · '+t(LEGHE_NOMI[L.i+1])+' '+t('da')+' '+corsaSoglia(L, L.prossima) : '');
  return `<div class="lega-pc l${L.i}" title="${esc(tit)}">${esc(t(LEGHE_NOMI[L.i]))}<b>${L.punti}</b></div>`; }
/* i dettagli sotto la riga aperta (come fondVetrina dei pesi) */
function corsaVetrina(L, svela){
  const con=!!(L && !L.no); let h='';
  if(con && svela!=null) h+=`<div class="fv-kicker">✦ ${esc(t('Nuova lega'))} ✦ <span>${svela>=0? esc(t(LEGHE_NOMI[svela]))+' → ' : ''}<b>${esc(t(LEGHE_NOMI[L.i]))}</b></span></div>`;
  if(con) h+=`<div class="fv-pop">${esc(corsaPopTesto(L))}</div>`;
  else if(corsaSenza(L)) h+=`<div class="fv-pop fv-pop--nd">${esc(corsaNoTesto(L))}</div>`;
  const fatti=[];
  if(L && L.V!=null) fatti.push(`<div class="fv-f"><span class="fv-k">${corsaVo2Nome(L)}</span><span class="fv-v">${nf(L.V, 1)} <small>ml/kg/min</small></span><span class="fv-s">${esc(L.r.s==='voga'? t('formula di Concept2 col peso di')+' '+nf(L.kg, 1)+' kg' : t('dalla formula di Daniels'))}</span></div>`);
  if(L && L.best) fatti.push(`<div class="fv-f"><span class="fv-k">${t('Passo')}</span><span class="fv-v">${esc(corsaPassoTesto(L))}</span><span class="fv-s">${esc(corsaFonteTesto(L.best))}</span></div>`);
  h+=`<div class="fv-fatti">${fatti.join('')}</div>`;
  if(con && L.prossima){ const coop=L.r.k==='cooper', v=coop? L.best.m : L.best.sec, quota=Math.min(1, Math.max(0.04, coop? (v-L.base)/((L.prossima-L.base)||1) : L.base? (L.base-v)/((L.base-L.prossima)||1) : L.f));
    h+=`<div class="fv-barra"><div class="fv-barra-r"><span>${esc(t(LEGHE_NOMI[L.i]))}${L.i>0? ` <b>${esc(corsaSoglia(L, L.base))}</b>` : ''}</span><span>${esc(t('mancano'))} <b>${esc(corsaManca(L).replace(/^[+−]/, ''))}</b></span><span>${esc(t(LEGHE_NOMI[L.i+1]))} <b>${esc(corsaSoglia(L, L.prossima))}</b></span></div>`+
      `<div class="fond-barra fv-traccia l${L.i}"><span style="--a2:${Math.round(quota*100)}%"></span></div></div>`; }
  else if(con) h+=`<div class="fv-pop">${esc(t('la lega più alta'))}</div>`;
  return `<div class="fond-vetrina">${h}</div>`; }
/* ── LE LEGHE NUOVE E LA RIGA APERTA, come i fondamentali (FOND_APERTO, FOND_ANIMA, FOND_NASCOSTE in 08b-leghe.js) ── */
let CORSA_APERTA='', CORSA_ANIMA=null, CORSA_NASCOSTE={};
function corsaVistaCopia(b){ return b? {src:b.src, id:String(b.id||'')} : {}; }
function corsaClic(c){
  const k=c.dataset.corsaRiga; if(!k) return null;
  const chiave=activeProfile+'|corsa|'+k, cp=c.querySelector('.fond-coppa .coppa'), q=cp? cp.getBoundingClientRect() : null;
  if(CORSA_NASCOSTE[k]!=null){ const r=corsaRiga(k), V=legheViste(); V[chiave]=corsaVistaCopia(corsaMigliore(r, corsaCandidati()[k])); legheVisteScrivi(V);
    CORSA_APERTA=k; CORSA_ANIMA={k:k, svela:CORSA_NASCOSTE[k]}; }
  else { CORSA_APERTA= CORSA_APERTA===k? '' : k; CORSA_ANIMA= CORSA_APERTA? {k:k, svela:null} : null; }
  return (q && q.width)? {x:q.left+q.width/2, y:q.top+q.height/2, w:q.width} : null; }
/* i riquadri nel pannello laterale del Cardio: la corsa sempre, il vogatore per chi ha almeno una seduta al vogatore o una prova */
const CORSA_BOX={
  corsa:{tit:'Corsa · record e lega', sp:'record-corsa', cl:'corsa-lat', vuoto:'Corri all’aperto col telefono o scrivi una gara in «Test e gare»: qui vedrai i record di 5 km, 10 km, mezza e maratona, con la lega.',
    nota:'Leghe come i pesi: quanti adulti del tuo sesso hanno meno fiato, di qualsiasi età.'},
  voga:{tit:'Vogatore · record e lega', sp:'record-voga', cl:'corsa-lat voga-lat', vuoto:'Fai 2000 m a tutta al vogatore e scrivili nel Cardio (2 km) o in «Test e gare»: qui vedrai il record con la lega.',
    nota:'Leghe come la corsa: il VO2max dalla formula di Concept2 col tuo peso, fra gli adulti del tuo sesso.'}};
function corsaPannello(){
  const A=CORSA_ANIMA; CORSA_ANIMA=null; CORSA_NASCOSTE={};
  const cand=corsaCandidati(), sesso=corsaSesso(), V=legheViste(), st={cambia:false};
  let h=corsaBox('corsa', CORSA_RIGHE, cand, sesso, V, A, st);
  if(cand[VOGA_RIGA.k].length || cardioList().some(vogaSeduta)) h+=corsaBox('voga', [VOGA_RIGA], cand, sesso, V, A, st);
  if(st.cambia) legheVisteScrivi(V);
  return h; }
function corsaBox(sport, RIGHE, cand, sesso, V, A, st){
  const B=CORSA_BOX[sport];
  if(!RIGHE.some(r=>cand[r.k].length)) return `<div class="lat ${B.cl}"><h4>${t(B.tit)}${spiegaBtn(B.sp)}</h4><div class="empty">${t(B.vuoto)}</div></div>`;
  let k=0;
  const righe=RIGHE.map(r=>{
    const lista=cand[r.k]; if(!lista.length) return '';
    const best=corsaMigliore(r, lista), L=corsaLega(r, best, sesso), con=!!(L && !L.no), ora=con? L.i : -1, mk=activeProfile+'|corsa|'+r.k, copia=corsaVistaCopia(best);
    /* la lega nuova da scoprire: quella di adesso sopra quella del record visto l'ultima volta */
    let prima=-1, nasc=false;
    if(V[mk]!=null && con){ const vis=V[mk], bv=(vis && vis.id)? lista.find(x=>x.src===vis.src && String(x.id)===vis.id) : null;
      if(bv || !(vis && vis.id)){ const Lp=bv? corsaLega(r, bv, sesso) : null; prima=(Lp && !Lp.no)? Lp.i : -1; nasc=L.i>prima; } }
    if(!nasc && JSON.stringify(V[mk])!==JSON.stringify(copia)){ V[mk]=copia; st.cambia=true; }
    if(nasc){ CORSA_NASCOSTE[r.k]=prima; k++; }
    const aperta=!nasc && CORSA_APERTA===r.k, mio=!!(A && A.k===r.k), an=aperta && mio && !fondFermo(), svela=(aperta && mio && A.svela!=null)? A.svela : null, sv=an && svela!=null, fx=fxLega(ora);
    const tit=nasc? t('Nuova lega! Clicca per scoprirla') : t('Apre i dettagli del record');
    const pross=(!con || nasc)? '' : L.prossima? `<div class="fond-pross" title="${esc(t(LEGHE_NOMI[L.i+1])+' '+t('da')+' '+corsaSoglia(L, L.prossima))}">${esc(t(LEGHE_NOMI[L.i+1]))} <b>${esc(corsaSoglia(L, L.prossima))}</b> · ${esc(corsaManca(L))}</div>`
      : `<div class="fond-pross">${esc(t('la lega più alta'))}</div>`;
    const chip=nasc? `<div class="lega-pc fond-notifica"><i></i>${esc(t('Nuova lega'))}</div>`
      : sv? `<span class="fv-chip">${svela>=0? `<div class="lega-pc l${svela} fv-chip-v">${esc(t(LEGHE_NOMI[svela]))}</div>` : ''}<span class="fv-chip-n">${corsaChip(L)}</span></span>` : corsaChip(L);
    const coppa=aperta? fondCoppaGrande(ora, an, svela) : nasc? `${coppaHtml(ora)}<span class="fv-q">?</span>` : coppaHtml(ora);
    return `<div class="card pr-card fond-riga${aperta?' aperta':''}${an?' anima':''}${sv?' svela':''}${nasc?' nascosta':''}" role="button" tabindex="0" aria-expanded="${aperta}" data-corsa-riga="${esc(r.k)}" title="${esc(tit)}">
      <span class="fond-coppa lv${Math.max(0, ora)}${an && fx.x? ' fx-scossa' : ''}"${an && fx.x? ` style="animation-delay:${sv? 1330 : 470}ms"` : ''}${con && !nasc? ` title="${esc(corsaPopTesto(L))}"` : ''}>${coppa}</span>
      <div class="fond-c"><div class="pr-ex">${esc(t(r.n))}</div>
        <div class="fond-num"><span class="pr-val">${esc(r.k==='cooper'? nf(best.m, 0) : cfDurata(best.sec))}${r.k==='cooper'? '<span>m</span>' : ''}</span><span class="pr-sub">${esc(corsaPassoTesto(L.r? L : {r:r, best:best}))}</span></div>
        ${con && !nasc? `<div class="fond-barra l${L.i}"><span style="width:${Math.round(Math.min(1, Math.max(0.04, L.f))*100)}%"></span></div>` : ''}</div>
      <div class="fond-d">${chip}${pross}</div>${aperta? corsaVetrina(L, svela) : ''}</div>`; }).join('');
  return `<div class="lat ${B.cl}"><h4>${t(B.tit)}${k? `<span class="fond-notif" title="${esc(t('Nuova lega! Clicca per scoprirla'))}"><i></i>${k===1? t('1 nuova lega') : k+' '+t('nuove leghe')}</span>` : ''}${spiegaBtn(B.sp)}</h4>`+
    `<div class="rec-fond">${righe}</div><div class="lat-nota">${esc(t(B.nota))}</div></div>`; }
/* per il telefono (15-scambio.js, corpo.corsa): le gare e i test di «Test e gare» così come sono scritti, e le corse senza grezzo
   che entrano in una riga ({id, data, km, min}: distanza e durata scritte). Le corse col grezzo vengono dal telefono, che le ha già. */
function corsaPerTelefono(){
  const test=cfTestList().map(x=>({id:x.id, data:x.data, tipo:x.tipo, m:x.m, sec:x.sec})), sedute=[];
  cardioList().forEach(s=>{ if(!corsaSeduta(s) || s.grezzo) return; const km=cardioKm(s), min=cardioMinuti(s);
    if(km>0 && min>0 && CORSA_RIGHE.some(r=>r.m && km*1000>=r.m && km*1000<=r.m*1.05)) sedute.push({id:String(s.id||''), data:s.data, km:km, min:min}); });
  return (test.length || sedute.length)? {test:test, sedute:sedute} : null; }
/* per il telefono (corpo.voga): le prove di 2000 m e le sedute al vogatore senza grezzo lunghe fra 2 e 2,1 km, ognuna col
   peso del corpo di quel giorno (kg: la misura scelta da vogaPesoAl, così il telefono usa lo stesso peso anche per le prove
   più vecchie dei punti del peso che riceve) */
function vogaPerTelefono(){
  const test=vogaTestList().map(x=>({id:x.id, data:x.data, sec:x.sec, kg:vogaPesoAl(x.data)})), sedute=[];
  cardioList().forEach(s=>{ if(!vogaSeduta(s) || s.grezzo) return; const km=cardioKm(s), min=cardioMinuti(s);
    if(km>=2 && km<=2.1 && min>0) sedute.push({id:String(s.id||''), data:s.data, km:km, min:min, kg:vogaPesoAl(s.data)}); });
  return (test.length || sedute.length)? {test:test, sedute:sedute} : null; }
/* il clic su una riga (renderCardio, 06b-cardio.js): apre o chiude, e sulla lega nuova fa partire il passaggio di lega */
function corsaBind(){
  document.querySelectorAll('#panel-cardio [data-corsa-riga]').forEach(c=>{
    const vai=tast=>{ const k=c.dataset.corsaRiga, da=corsaClic(c); renderCardio(); if(CORSA_APERTA) fondVola(da, '#panel-cardio');
      if(tast){ const n=document.querySelector('#panel-cardio [data-corsa-riga="'+k+'"]'); if(n) n.focus(); } };
    c.onclick=()=>vai(false);
    c.onkeydown=e=>{ if(e.key==='Enter' || e.key===' '){ e.preventDefault(); vai(true); } }; }); }
