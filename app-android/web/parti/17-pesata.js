/* ── 🎮 SCHERMATA D'ANALISI della pesata (richiesta di Marco, 25/11/2026): «una schermata di caricamento, la
      forma stilizzata del corpo che si carica e sembra che venga analizzata, in stile videogioco anni 2000».
      Dei videogiochi si prendono SOLO l'animazione e l'impostazione: colori, forme e caratteri restano quelli
      dell'app (indicazione di Marco: lo stile grafico dell'app non si cambia mai).
      Si apre col primo peso in diretta e segue la bilancia: 1 peso in misura (la sagoma si riempie dai
      piedi), 2 peso fermo e maniglie (gambe, braccia, tronco «analizzati» uno per volta), 3 risultato:
      ANALISI COMPLETATA, la musica si ferma, fanfara + vibrazione + notifica del telefono (si sente anche
      senza guardare lo schermo), poi i valori; un tocco chiude. Se si scende prima, si chiude da sola.
      La percentuale è scenica: la bilancia non dice quanto manca, si avvicina al traguardo della fase.
      Musica: la traccia SCAN_MUSICA (app-android/web/musica-pesata.mp3, data da Marco il 25/11/2026 come
      libera da copyright), che si ripete per tutta la misura; se non parte, un motivetto chiptune ORIGINALE
      suonato qui con WebAudio. Non si personalizza (decisione di Marco). ── */
const SCAN_MUSICA='musica-pesata.mp3';   /* sta anche fra i FILE di scripts/prepara-www.js e di sw.js */
const SCAN={on:false, fase:0, prog:0, fine:false, via:false, tick:0, n:0, chiudiT:0, abbandonoT:0, log:[], soglie:{}, audio:null, ctx:null, synth:null, lock:null};
function scanCtx(){ try{ if(!SCAN.ctx){ const C=window.AudioContext||window.webkitAudioContext; if(!C) return null; SCAN.ctx=new C(); }
  if(SCAN.ctx.state==='suspended' && SCAN.ctx.resume) SCAN.ctx.resume(); return SCAN.ctx; }catch(e){ return null; } }
/* toccando «Bilancia» (un gesto dell'utente) l'audio si sblocca: la musica potrà partire da sola */
function scanSblocca(){ scanCtx(); }
/* la figura è la stessa del TMS sul PC (figura del corpo del rapporto, src/app/09d-rapporto-corpo.js):
   maschile o femminile secondo il sesso della scheda, coi suoi colori (dal turchese del tronco al giallo
   di testa, mani e piedi), i dettagli leggeri e gli 8 elettrodi. SAGOME va tenuta uguale nei due posti
   (lo controlla tests/test-app.js). Qui si riempie dal basso: sotto la figura vuota, sopra quella colorata. */
const SAGOME={
  M:{dx:[[54.9,25.6],[55.6,30.4],[59.6,32.8],[65,34.6],[70.4,36],[74.4,39.2],[76.4,44.4],[77,50.5],[77.4,57.5],[77.8,64.5],[78.4,72],[78.8,79],
    [79.8,86],[80.4,93],[80.6,100],[80.4,106],[81.2,111],[81.8,116.5],[81,121.5],[79.4,123.6],[77.8,122.7],[77,118],[76.6,112],[76.2,106],
    [75.4,99],[74.2,92],[72.9,85],[71.9,78.5],[71.2,72],[70.4,64],[69.2,56.5],[67.4,50.8],[65.8,51.6],[66,58],[65.2,66],[62.9,76],[62.2,84],
    [63.2,92],[64.6,100],[65.4,107],[65.6,115],[65,125],[63.6,135],[62.2,144],[61.8,150],[63,158],[63,166],[61.6,176],[60,186],
    [59,194],[59.2,199],[61.8,203.5],[62.2,207.2],[60.2,208.4],[54,208.6],[52.8,206],[53,199],[53.2,192],[53.8,182],[54.2,172],[53.6,162],
    [53,152],[53.2,144],[53.2,134],[52.8,124],[51.8,117]],
    cavallo:114, testa:[15,9,11.5], capelli:'',
    det:'M44 34.6 Q47.5 36.4 50 35.6 Q52.5 36.4 56 34.6 M41 52 Q45.5 55.6 50 53.2 Q54.5 55.6 59 52 M50 56 L50 82 M55.4 146 Q57.6 148.4 59.8 146 M44.6 146 Q42.4 148.4 40.2 146',
    el:[[79.6,114],[78.2,119.6],[20.4,114],[21.8,119.6],[55.4,206],[59,206],[44.6,206],[41,206]]},
  F:{dx:[[54.2,25.5],[54.6,30.5],[57.8,33],[62,34.6],[66.2,35.8],[69.4,38.6],[71,43],[71.6,48.5],[72,55.5],[72.4,63],[72.8,71],[73.4,78],
    [74.4,85],[75.2,93],[75.6,100],[75.6,106],[76.2,110.5],[76.6,115.5],[76,120],[74.6,122],[73.2,121.2],[72.6,117],[72.2,111.5],[71.8,106],
    [71,99],[69.8,92],[68.6,85],[67.6,78],[66.9,71],[66.2,63],[65.2,56],[63.8,50],[63.2,52],[63.8,57],[62.6,64],[60.2,72],[59.8,78],
    [61.8,88],[64.4,96],[65.6,104],[65.8,110],[65,118],[63.6,128],[62,138],[60.6,147],[60.4,152],[61.2,160],[61,168],[59.6,178],[58.4,188],
    [57.6,195],[57.8,200],[60,204],[60.2,207.4],[58.4,208.4],[53.8,208.6],[52.6,206],[52.8,199],[52.9,192],[53.4,182],[53.6,172],[53,162],
    [52.4,152],[52.6,144],[52.4,134],[51.8,124],[51,119]],
    cavallo:117, testa:[15.2,8.4,11],
    capelli:'M50 2.6 C56.8 2.6 60.4 7.6 60.2 15 C60.1 21.6 61 27.6 62.2 33 C58.4 34.6 54.2 34.2 50 34.2 C45.8 34.2 41.6 34.6 37.8 33 C39 27.6 39.9 21.6 39.8 15 C39.6 7.6 43.2 2.6 50 2.6Z',
    det:'M44.6 34.2 Q47.6 35.8 50 35.2 Q52.4 35.8 55.4 34.2 M42.4 55.8 Q45.6 59 48.6 56.6 M51.4 56.6 Q54.4 59 57.6 55.8 M54.6 148 Q56.6 150.2 58.6 148 M45.4 148 Q43.4 150.2 41.4 148',
    el:[[74.6,113.2],[73.6,119],[25.4,113.2],[26.4,119],[55,206],[58.2,206.2],[45,206],[41.8,206.2]]}};
/* le parti della figura (capelli, corpo, testa) come d di <path>, la sagoma liscia (Catmull-Rom) per
   i punti del lato destro specchiati per il sinistro */
function sagomaParti(sesso){
  const S=SAGOME[sesso==='F'?'F':'M'], P=S.dx.concat([[50,S.cavallo]], S.dx.slice().reverse().map(p=>[100-p[0],p[1]]));
  const n=P.length, q=i=>P[(i+n)%n], r=v=>(+v.toFixed(2)); let d='M'+P[0][0]+' '+P[0][1];
  for(let i=0;i<n;i++){ const p0=q(i-1), p1=q(i), p2=q(i+1), p3=q(i+2);
    d+=' C'+r(p1[0]+(p2[0]-p0[0])/6)+' '+r(p1[1]+(p2[1]-p0[1])/6)+' '+r(p2[0]-(p3[0]-p1[0])/6)+' '+r(p2[1]-(p3[1]-p1[1])/6)+' '+p2[0]+' '+p2[1]; }
  const [cy,rx,ry]=S.testa, testa='M'+(50-rx)+' '+cy+' A'+rx+' '+ry+' 0 1 0 '+(50+rx)+' '+cy+' A'+rx+' '+ry+' 0 1 0 '+(50-rx)+' '+cy+'Z';
  return {capelli:S.capelli, corpo:d+'Z', testa:testa, det:S.det, el:S.el}; }
function scanSagoma(){
  const F=sagomaParti(((SCHEDA&&SCHEDA.corpo)||{}).sesso);
  const forma=(F.capelli?'<path d="'+F.capelli+'"/>':'')+'<path d="'+F.corpo+'"/><path d="'+F.testa+'"/>';
  /* ogni parte col suo contorno, nell'ordine capelli → corpo → testa: le linee dietro restano coperte */
  const strati=cls=>'<g class="'+cls+'">'+(F.capelli?'<path d="'+F.capelli+'"/>':'')+'<path d="'+F.corpo+'"/><path d="'+F.testa+'"/></g>';
  /* le zone «sotto analisi», una alla volta: gambe, braccia, tronco, testa */
  const zone={g:[[28,121,44,92]], b:[[14,36,24,90],[62,36,24,90]], tronco:[[36,30,28,92]], testa:[[37,1,26,30]]};
  const att=Object.keys(zone).map(k=>zone[k].map(z=>'<rect class="zona" data-seg="'+k+'" x="'+z[0]+'" y="'+z[1]+'" width="'+z[2]+'" height="'+z[3]+'"/>').join('')).join('');
  const el=F.el.map(q=>'<circle class="elettrodo" cx="'+q[0]+'" cy="'+q[1]+'" r="1.9"/>').join('');
  return '<svg viewBox="0 0 100 212" aria-hidden="true"><defs>'+
    '<radialGradient id="scan-grad" gradientUnits="userSpaceOnUse" cx="50" cy="82" r="112"><stop offset="0" stop-color="#1f9e96"/><stop offset=".42" stop-color="#7cc79a"/><stop offset=".86" stop-color="#f0cf63"/></radialGradient>'+
    '<radialGradient id="scan-luce" gradientUnits="userSpaceOnUse" cx="44" cy="58" r="46"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'+
    '<clipPath id="scan-forma">'+forma+'</clipPath><clipPath id="scan-livello"><rect id="scan-liv" x="0" y="212" width="100" height="212"/></clipPath></defs>'+
    '<ellipse class="pedana" cx="50" cy="209.5" rx="30" ry="3.2"/>'+strati('sag')+
    '<g clip-path="url(#scan-livello)">'+strati('pieno')+'<path d="'+F.corpo+'" fill="url(#scan-luce)"/></g>'+
    '<g clip-path="url(#scan-forma)">'+att+'</g><path class="dettagli" d="'+F.det+'"/>'+el+'</svg><div class="scan-raggio"></div>'; }
function scanApri(){
  const el=$('scan'); if(!el) return;
  clearTimeout(SCAN.chiudiT); clearTimeout(SCAN.abbandonoT);
  Object.assign(SCAN, {on:true, fase:1, prog:0, fine:false, log:[], soglie:{}});
  const nome=((SCHEDA&&SCHEDA.profilo)||{}).nome||'';
  el.className='';
  el.innerHTML='<div class="scan-testa"><div class="scan-titolo" id="scan-tit">'+ico('sigillo')+'<span>'+esc(tt('Scansione corporea'))+'</span></div>'+
      '<div class="scan-chi"><span>'+tt('Pesata per')+' <b>'+esc(nome)+'</b></span><span>TMS Scheda</span></div></div>'+
    '<div class="scan-centro"><div class="scan-dati sx" id="scan-dati-sx"></div><div class="scan-corpo">'+scanSagoma()+'</div>'+
      '<div class="scan-dati" id="scan-dati"></div></div><div class="scan-log" id="scan-log"></div>'+
    '<div class="scan-piede"><div class="scan-peso" id="scan-peso">–,– <small>kg</small></div><div id="scan-ris"></div>'+
      '<div class="scan-pct"><span id="scan-fase"></span><b id="scan-pct">000%</b></div>'+
      '<div class="scan-barra" id="scan-barra">'+'<i></i>'.repeat(20)+'</div><div class="scan-consiglio" id="scan-cons"></div></div>';
  el.hidden=false;
  el.onclick=()=>{ if(SCAN.fine) scanChiudi(); };
  scanRiga(tt('Collegamento bilancia')+' ... OK');
  scanRiga(tt('Lettura del peso')+' ...');
  try{ if(navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(l=>{ SCAN.lock=l; }).catch(()=>{}); }catch(e){}
  scanMusica(true);
  clearInterval(SCAN.tick); SCAN.tick=setInterval(scanPasso, 90); scanPasso();
}
function scanRiga(t){ SCAN.log.push(t); SCAN.log=SCAN.log.slice(-6); const l=$('scan-log');
  if(l) l.innerHTML=SCAN.log.map(x=>'<div>'+esc(x).replace(/ \.\.\. OK$| ✔$/, ' <span class="ok">✓</span>')+'</div>').join(''); }
function scanUnaVolta(k, fn){ if(SCAN.soglie[k]) return; SCAN.soglie[k]=1; fn(); }
/* un passo dell'animazione: la percentuale si avvicina al traguardo della fase e non torna mai indietro */
function scanPasso(){
  if(!SCAN.on) return;
  const meta=SCAN.fine? 100 : (SCAN.fase===2? 96 : 38);
  SCAN.prog=Math.min(100, Math.max(SCAN.prog, SCAN.prog+(meta-SCAN.prog)*(SCAN.fine? 0.35 : (SCAN.fase===2? 0.022 : 0.04))));
  if(SCAN.fine && SCAN.prog>99.4) SCAN.prog=100;
  const p=SCAN.prog, pi=Math.floor(p);
  const pc=$('scan-pct'); if(pc) pc.textContent=String(pi).padStart(3,'0')+'%';
  const bar=$('scan-barra'); if(bar) [...bar.children].forEach((b,i)=>b.classList.toggle('on', i<Math.round(p/5)));
  const liv=$('scan-liv'); if(liv) liv.setAttribute('y', String(212-212*p/100));
  const pe=$('scan-peso'); if(pe && BIL.live!=null && !SCAN.fine) pe.innerHTML=esc(nfP(BIL.live,1))+' <small>kg</small>';
  /* il segmento «sotto analisi» */
  const att=SCAN.fine? '' : (SCAN.fase<2? '' : (p<62? 'g' : p<74? 'b' : p<86? 'tronco' : 'testa'));
  document.querySelectorAll('#scan .zona').forEach(z=>{ z.classList.toggle('att', z.getAttribute('data-seg')===att); });
  { const cp=document.querySelector('#scan .scan-corpo'); if(cp) cp.classList.toggle('analisi', SCAN.fase===2 && !SCAN.fine); }
  const fa=$('scan-fase'); if(fa) fa.textContent=SCAN.fine? tt('Analisi completata') : (SCAN.fase===2? tt('Analisi composizione') : tt('Caricamento peso'));
  const co=$('scan-cons'); if(co) co.textContent=SCAN.fine? tt('Tocca per continuare') : (SCAN.fase===2? tt('Tieni le maniglie a braccia distese') : tt('Resta fermo sulla bilancia'));
  const da=$('scan-dati'), ds=$('scan-dati-sx');
  if(da && ds && !SCAN.fine && SCAN.fase===2 && (SCAN.n++)%4===0){   /* cifre che scorrono, da videogioco */
    const z=()=>(300+Math.random()*250).toFixed(1);
    const v=(lab,x)=>'<span>'+esc(tt(lab))+'<b>'+esc(nfP(+x,1))+' Ω</b></span>';
    ds.innerHTML=v('Braccio sx',z())+v('Gamba sx',z());
    da.innerHTML=v('Braccio dx',z())+v('Gamba dx',z())+v('Tronco',15+Math.random()*12); }
  if(SCAN.fase===2){
    if(p>50) scanUnaVolta('g', ()=>scanRiga(tt('Impedenza gambe')+' ... OK'));
    if(p>62) scanUnaVolta('b', ()=>scanRiga(tt('Impedenza braccia')+' ... OK'));
    if(p>74) scanUnaVolta('t', ()=>scanRiga(tt('Tronco')+' ... OK'));
    if(p>86) scanUnaVolta('c', ()=>scanRiga(tt('Calcolo composizione')+' ...'));
  }
}
/* la bilancia cambia stato (lo chiama bilStato) */
function scanStato(s){
  if(s==='misura'){
    clearTimeout(SCAN.abbandonoT);
    if(SCAN.via) return;
    if(!SCAN.on) scanApri();
    if(SCAN.fine) return;
    if(BIL.liveStato!==1 && SCAN.fase<2){ SCAN.fase=2; scanRiga(tt('Peso stabile')+': '+nfP(BIL.live||0,1)+' kg'); scanRiga(tt('Avvio analisi corporea')+' ...'); }
    return; }
  if(s==='fatto'){ if(SCAN.on && !SCAN.fine) scanFine(); return; }
  if(s==='collegata'){   /* peso a zero: sceso dalla bilancia? si aspetta un attimo prima di chiudere */
    if(SCAN.on && !SCAN.fine){ clearTimeout(SCAN.abbandonoT); SCAN.abbandonoT=setTimeout(()=>{ if(SCAN.on && !SCAN.fine){ scanChiudi(); } SCAN.via=false; }, 2500); }
    else if(!SCAN.on) SCAN.via=false;
    return; }
  if(SCAN.on && !SCAN.fine) scanChiudi();   /* errore, ricerca, Bluetooth da preparare */
  SCAN.via=false;
}
function scanFine(){
  SCAN.fine=true; SCAN.fase=3;
  scanRiga(tt('Fatto. Dati salvati')+' ✔');
  const el=$('scan'); if(el) el.className='fine';
  const tit=$('scan-tit'); if(tit) tit.innerHTML=ico('check')+'<span>'+esc(tt('Analisi completata'))+'</span>';
  const u=BIL.ultima||{};
  const pe=$('scan-peso'); if(pe && u.peso) pe.innerHTML=esc(nfP(u.peso,1))+' <small>kg</small>';
  const righe=[['Grasso',u.grasso,0,'%'],['Muscolo',u.muscolo,1,'kg'],['Acqua',u.acqua,1,'%'],['Età metabolica',u.eta_met,0,tt('anni')]].filter(x=>x[1]!=null);
  const ris=$('scan-ris'); if(ris) ris.innerHTML=righe.length? '<div class="scan-ris">'+righe.map(x=>'<div>'+esc(tt(x[0]))+'<span></span><b>'+esc(nfP(x[1],x[2]))+' '+esc(x[3])+'</b></div>').join('')+'</div>'+
    (u.grasso!=null? '<div class="sal-kc-nota">'+esc(tt('stima della bilancia, non un esame clinico'))+'</div>' : '') : '';
  ['scan-dati','scan-dati-sx'].forEach(id=>{ const x=$(id); if(x) x.innerHTML=''; });
  scanMusica(false);
  if(vistaOn('suoni')){ scanFanfara(); try{ if(navigator.vibrate) navigator.vibrate([90,60,90,60,260]); }catch(e){} }   /* Cosa vedi */
  try{ if(window.tmsAvvisi && window.tmsAvvisi.subito) window.tmsAvvisi.subito(tt('⚖ Pesata finita'),
    (u.peso? nfP(u.peso,1)+' kg' : '')+(u.grasso!=null? ' · '+tt('grasso')+' '+nfP(u.grasso,1)+' %' : '')).catch(()=>{}); }catch(e){}
  clearTimeout(SCAN.chiudiT); SCAN.chiudiT=setTimeout(scanChiudi, 15000);
}
function scanChiudi(){
  const misura=SCAN.on && !SCAN.fine;
  SCAN.on=false; SCAN.via=misura;   /* chiusa durante la misura: non si riapre fino alla prossima pesata */
  clearInterval(SCAN.tick); clearTimeout(SCAN.chiudiT); clearTimeout(SCAN.abbandonoT);
  scanMusica(false);
  try{ if(SCAN.lock){ SCAN.lock.release(); SCAN.lock=null; } }catch(e){}
  const el=$('scan'); if(el){ el.hidden=true; el.innerHTML=''; el.onclick=null; }
  if(!$('bil').hidden) renderBil();
}
function scanAperta(){ const el=$('scan'); return SCAN.on || !!(el && el.hidden===false); }
/* — musica: la traccia scelta da Marco, oppure il motivetto originale — */
function scanMusica(on){
  if(!on){
    if(SCAN.audio){ try{ SCAN.audio.pause(); }catch(e){} SCAN.audio=null; }
    if(SCAN.synth){ clearInterval(SCAN.synth.t); try{ SCAN.synth.out.gain.setTargetAtTime(0, SCAN.ctx.currentTime, 0.05); }catch(e){} SCAN.synth=null; }
    return; }
  scanMusica(false);
  if(!vistaOn('suoni')) return;   /* Cosa vedi: la pesata senza musica */
  if(SCAN_MUSICA && typeof Audio!=='undefined'){
    try{ const a=new Audio(SCAN_MUSICA); a.loop=true; a.volume=0.8; SCAN.audio=a;
      const p=a.play(); if(p && p.catch) p.catch(()=>{ if(SCAN.audio===a){ SCAN.audio=null; scanChip(); } }); return; }catch(e){ SCAN.audio=null; } }
  scanChip();
}
/* motivetto chiptune ORIGINALE (composto qui): La minore, 132 bpm, ottavi; due parti da 4 battute,
   onda quadra per la melodia, triangolare per il basso, rumore per il charleston */
const SCAN_CHIP={bpm:132,
  mel:[69,72,76,81,79,76,72,76, 65,69,72,77,76,72,69,72, 62,65,69,74,72,69,65,69, 64,68,71,76,74,71,68,71,
       81,0,79,76,0,72,74,76, 77,0,76,72,0,69,72,74, 74,0,72,69,0,65,69,72, 71,0,68,64,0,71,76,0],
  bas:[45,0,57,0,45,0,57,45, 41,0,53,0,41,0,53,41, 38,0,50,0,38,0,50,38, 40,0,52,0,40,0,52,40]};
function scanChip(){
  const c=scanCtx(); if(!c) return;
  const out=c.createGain(); out.gain.value=0.55; out.connect(c.destination);
  const passo=60/SCAN_CHIP.bpm/2, S={out, t:0, n:0, prossimo:c.currentTime+0.08};
  let rumore=null; try{ rumore=c.createBuffer(1, Math.floor(c.sampleRate*0.05), c.sampleRate); const d=rumore.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; }catch(e){}
  const nota=(midi, t, dur, tipo, vol)=>{ if(!midi) return; const o=c.createOscillator(), g=c.createGain();
    o.type=tipo; o.frequency.value=440*Math.pow(2,(midi-69)/12); o.connect(g); g.connect(out);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+0.008); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.start(t); o.stop(t+dur+0.02); };
  const hat=(t, vol)=>{ if(!rumore) return; const s=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain();
    s.buffer=rumore; f.type='highpass'; f.frequency.value=7000; s.connect(f); f.connect(g); g.connect(out); g.gain.value=vol; s.start(t); };
  const programma=()=>{ while(S.prossimo<c.currentTime+0.15){
      const i=S.n%SCAN_CHIP.mel.length, t=S.prossimo;
      nota(SCAN_CHIP.mel[i], t, passo*0.9, 'square', 0.07);
      nota(SCAN_CHIP.bas[i%SCAN_CHIP.bas.length], t, passo*0.95, 'triangle', 0.16);
      hat(t, i%2? 0.05 : 0.02);
      S.n++; S.prossimo+=passo; } };
  programma(); S.t=setInterval(programma, 30); SCAN.synth=S;
}
/* fanfara di fine misura: arpeggio che sale e accordo tenuto, più forte della musica */
function scanFanfara(){
  const c=scanCtx(); if(!c) return;
  try{ const t0=c.currentTime+0.05;
    [72,76,79,84,88].forEach((m,i)=>{ const o=c.createOscillator(), g=c.createGain(), t=t0+i*0.075;
      o.type='square'; o.frequency.value=440*Math.pow(2,(m-69)/12); o.connect(g); g.connect(c.destination);
      g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.16,t+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+(i===4?0.9:0.14));
      o.start(t); o.stop(t+1); });
    [84,88,91].forEach(m=>{ const o=c.createOscillator(), g=c.createGain(), t=t0+0.4;
      o.type='triangle'; o.frequency.value=440*Math.pow(2,(m-69)/12); o.connect(g); g.connect(c.destination);
      g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.14,t+0.02); g.gain.exponentialRampToValueAtTime(0.0001,t+1.1);
      o.start(t); o.stop(t+1.2); }); }catch(e){}
}
const BIL_ERR={
  permesso:'Senza il permesso «Dispositivi nelle vicinanze» l’app non può parlare con la bilancia. Tocca «Riprova» e poi «Consenti».',
  spento:'Il Bluetooth del telefono è spento: accendilo e tocca «Riprova».',
  posizione:'Su questo telefono, per cercare la bilancia, Android vuole la Posizione accesa: accendila e tocca «Riprova». L’app non la usa e non la salva.',
  errore:'Il Bluetooth non risponde.'};
function bilStato(s, motivo, msg){
  BIL.stato=s;
  scanStato(s);
  if(s==='errore'){ if(motivo!==undefined){ BIL.motivo=motivo||'errore'; BIL.msg=msg||''; } motivo=BIL.motivo; msg=BIL.msg; }
  const st=$('bil-stato'), so=$('bil-sotto'), pe=$('bil-peso'), rp=$('bil-riprova');
  if(!st) return;
  let a='', b='';
  if(s==='preparo') a=tt('Preparo il Bluetooth…');
  else if(s==='cerco'){ a=tt('Sali sulla bilancia a piedi nudi: si accende e la trovo.');
    if(Date.now()-BIL.cercaDa>30000) b=tt('Non la trovo ancora. Se sul telefono c’è FitDays, chiudilo: la bilancia accetta un solo collegamento.'); }
  else if(s==='collegata') a=tt('Bilancia collegata: resta fermo.');
  else if(s==='misura') a=(BIL.liveStato===1)? tt('Peso in misura…') : tt('Peso fermo. Tieni le maniglie a braccia distese: misuro la composizione…');
  else if(s==='fatto'){ a=tt('Pesata salvata. Puoi scendere.');
    if(BIL.ultima && !BIL.ultima.grasso) b=BIL.ultima.imp? tt('Senza altezza ed età nella scheda ho salvato solo peso e misure grezze.') : tt('Solo il peso: per la composizione tieni le maniglie fino alla fine.'); }
  else if(s==='errore'){ a=tt(BIL_ERR[motivo]||BIL_ERR.errore); if(motivo==='errore'&&msg) b=String(msg); }
  st.textContent=a; so.textContent=b;
  if(pe) pe.innerHTML=(BIL.live!=null && (s==='misura'||s==='collegata'||s==='fatto'))? esc(nfP(BIL.live,1))+' <small>kg</small>' : '—';
  if(rp) rp.hidden=(s!=='errore');
}
const nfP=(v,dec)=>(+v).toLocaleString(LANGP==='en'?'en-GB':'it-IT',{minimumFractionDigits:dec,maximumFractionDigits:dec});
function giornoBreve(data){ try{ return new Date(data+'T12:00:00').toLocaleDateString(LANGP==='en'?'en-GB':'it-IT',{weekday:'short',day:'2-digit',month:'2-digit'}); }catch(e){ return data; } }
/* una per giorno: la prima completa, se quel giorno ce n'è una con la composizione (come nel TMS) */
function pesContate(lista){ const g={}; lista.slice().sort((a,b)=>(a.data+a.ora).localeCompare(b.data+b.ora)).forEach(p=>{ (g[p.data]=g[p.data]||[]).push(p); });
  return Object.keys(g).map(k=>g[k].find(p=>p.grasso!=null)||g[k][0]); }
function lunediDi(data){ const d=new Date(data+'T12:00:00'); d.setDate(d.getDate()-((d.getDay()+6)%7)); return dataLoc(d); }
function pesMedia(lista,k){ const v=lista.map(p=>p[k]).filter(x=>x!=null&&isFinite(x)); return v.length? v.reduce((a,b)=>a+b,0)/v.length : null; }
function bilAggiornaMenu(){
  const vb=$('vai-bil'); if(vb) vb.hidden=!((window.tmsBLE || window.TMS_WEB_VERSIONE || apPuo()) && SCHEDA);   /* senza bilancia: le pesate a mano */
  try{ salAggiornaMenu(); }catch(e){}
  const mb=$('meta-bil'); if(!mb) return;
  const sett=lunediDi(dataLoc(new Date())), n=pesContate(PESATE.filter(p=>lunediDi(p.data)===sett)).length;
  mb.textContent=n? (n+' '+(n===1?tt('pesata questa settimana'):tt('pesate questa settimana'))) : (PESATE.length? tt('nessuna pesata questa settimana') : tt('pesati e il peso va al coach'));
}
/* la PESATA A MANO (06/12/2026, per chi non ha la bilancia collegata, iPhone compreso): solo il peso, con data e ora di
   adesso; va al PC come le altre (tms-pesata, senza impedenze: il PC tiene il peso) */
const BILM={aperta:false, err:''};
function bilManoRender(){
  const b=$('bil-mano'); if(!b) return;
  b.innerHTML='<div class="pick-title"><span>'+esc(tt('Pesata a mano'))+'</span></div>'+(BILM.aperta?
      '<label class="col-lab" for="bil-mano-kg">'+esc(tt('Peso (kg)'))+'</label><input id="bil-mano-kg" class="col-in" type="text" inputmode="decimal" autocomplete="off" placeholder="70,5">'+
      (BILM.err? '<div class="bil-stato bil-avv">'+esc(tt(BILM.err))+'</div>' : '')+
      '<button type="button" class="btn-big" id="bil-mano-salva">'+ico('check')+'<span>'+esc(tt('Salva la pesata'))+'</span></button>'+
      '<button type="button" class="btn-lite quieto" id="bil-mano-no">'+esc(tt('Annulla'))+'</button>'
    : '<p class="col-spieg">'+esc(tt('Senza bilancia collegata scrivi il peso: va al tuo personal come le altre pesate.'))+'</p>'+
      '<button type="button" class="btn-lite" id="bil-mano-apri">'+ico('piu')+'<span>'+esc(tt('Pesata a mano'))+'</span></button>');
  const ap=$('bil-mano-apri'); if(ap) ap.onclick=()=>{ BILM.aperta=true; BILM.err=''; bilManoRender(); const i=$('bil-mano-kg'); if(i) try{ i.focus(); }catch(e){} };
  const no=$('bil-mano-no'); if(no) no.onclick=()=>{ BILM.aperta=false; BILM.err=''; bilManoRender(); };
  const sv=$('bil-mano-salva'); if(sv) sv.onclick=async()=>{ const i=$('bil-mano-kg'), kg=apNum(i? i.value : '');
    if(!(kg>=20 && kg<=300)){ BILM.err='Scrivi un peso fra 20 e 300 kg.'; bilManoRender(); return; }
    const d=new Date(), data=dataLoc(d), ora=d.toTimeString().slice(0, 8), peso=+kg.toFixed(2);
    PESATE.push({id:'m|'+data+'T'+ora+'|'+peso, data:data, ora:ora, peso:peso}); azioneSegna(); await pesSalva();
    BILM.aperta=false; BILM.err=''; renderBil(); colPresto(); }; }
function renderBil(){
  bilAggiornaMenu();
  { const lv=document.querySelector('#bil .bil-live'); if(lv) lv.hidden=!window.tmsBLE; }
  bilManoRender();
  const chi=$('bil-chi'); if(!chi) return;
  const c=(SCHEDA&&SCHEDA.corpo)||{}, nome=((SCHEDA&&SCHEDA.profilo)||{}).nome||'';
  chi.innerHTML=tt('Pesata per')+' <b>'+esc(nome)+'</b>'+((+c.altezza>=100&&+c.eta)? ' · '+(+c.altezza)+' cm · '+(+c.eta)+' '+tt('anni')+(c.sesso?' · '+esc(c.sesso):'')
    : '<span class="bil-avv">'+tt('La scheda non porta altezza ed età: salvo il peso e le misure grezze, grasso e muscolo li calcolo quando arriva una scheda nuova dal TMS.')+'</span>');
  /* ultima pesata */
  const ul=PESATE.length? PESATE.slice().sort((a,b)=>(b.data+b.ora).localeCompare(a.data+a.ora))[0] : null, ris=$('bil-ris');
  if(ris) ris.innerHTML=ul? '<div class="box"><div class="pick-title">'+tt('Ultima pesata')+'<small>'+esc(giornoBreve(ul.data))+' '+esc(String(ul.ora||'').slice(0,5))+'</small></div><div class="bil-ris">'+
      [['Peso',ul.peso,1,'kg'],['Grasso',ul.grasso,0,'%'],['Muscolo',ul.muscolo,1,'kg'],['Acqua',ul.acqua,1,'%'],['Grasso viscerale',ul.visc,0,''],
       ['Metabolismo basale',ul.bmr!=null? stimaKcal(ul.bmr) : null,0,'kcal'],['Età metabolica',ul.eta_met,0,tt('anni')],['BMI',ul.bmi,1,''],['Proteine',ul.proteine,1,'%'],['Massa ossea',ul.ossa,1,'kg']]
      .filter(x=>x[1]!=null).map(x=>'<div class="bil-v"><b>'+esc(nfP(x[1],x[2]))+(x[3]?' '+esc(x[3]):'')+'</b><span>'+esc(tt(x[0]))+'</span></div>').join('')+'</div>'+
      (ul.grasso!=null? '<div class="sal-kc-nota">'+esc(tt('stima della bilancia, non un esame clinico'))+'</div>' : '')+'</div>' : '';
  renderAndamento();
  /* elenco: le ultime 12, la media della settimana in corso; accanto a quelle che contano la
     variazione dal giorno prima, con la sfumatura dell'andamento */
  const lista=$('bil-lista'); if(!lista) return;
  const ord=PESATE.slice().sort((a,b)=>(b.data+b.ora).localeCompare(a.data+a.ora)), contate=new Set(pesContate(PESATE).map(p=>p.id));
  const giu={}; pesContate(PESATE).forEach((p,i,l)=>{ if(i) giu[p.id]=p.peso-l[i-1].peso; });
  const varMini=p=>{ if(giu[p.id]==null) return ''; const dl=giu[p.id], t=pesTono(dl, p.peso), forte=t.buono!=null && t.a>=0.5;
    return '<span class="and-mini" style="background:'+pesColore(t, t.buono==null?0.14:t.a)+';color:'+(forte?'#fff':(t.buono==null?'var(--ink-3)':pesColore(t,1)))+'">'+
      (Math.abs(dl)<0.05?'=':(dl>0?'+':'−')+esc(nfP(Math.abs(dl),1)))+'</span>'; };
  const sett=lunediDi(dataLoc(new Date())), cs=pesContate(PESATE.filter(p=>lunediDi(p.data)===sett));
  lista.innerHTML=(ord.length? ord.slice(0,12).map(p=> PES_TOGLI===p.id?
      '<div class="bil-row"><span class="bil-g">'+tt('Togli la pesata di')+' '+esc(giornoBreve(p.data))+' '+esc(String(p.ora||'').slice(0,5))+'?</span>'+
      '<button type="button" class="mini del" data-pesok="'+esc(p.id)+'">'+tt('Togli')+'</button><button type="button" class="mini" data-pesno="1">'+tt('No')+'</button></div>'
    : '<div class="bil-row'+(contate.has(p.id)?'':' fuori')+'"><span class="bil-g">'+esc(giornoBreve(p.data))+' '+esc(String(p.ora||'').slice(0,5))+' · <b>'+esc(nfP(p.peso,1))+' kg</b>'+varMini(p)+
      (p.grasso!=null?' · '+tt('grasso')+' '+esc(nfP(p.grasso,1))+' %':'')+(p.muscolo!=null?' · '+tt('muscolo')+' '+esc(nfP(p.muscolo,1))+' kg':'')+colSegnoPesata(p)+'</span>'+
      '<button type="button" class="mini del solo" data-pesx="'+esc(p.id)+'" title="'+esc(tt('Togli questa pesata'))+'" aria-label="'+esc(tt('Togli questa pesata'))+'">'+ico('cestino')+'</button></div>').join('')
    : '<div class="fine" style="margin:4px 0">'+tt('Ancora nessuna pesata.')+'</div>')+
    (cs.length? '<div class="bil-media"><b>'+tt('Media di questa settimana')+'</b> ('+cs.length+' '+(cs.length===1?tt('giorno'):tt('giorni'))+'): '+esc(nfP(pesMedia(cs,'peso'),1))+' kg'+
      (pesMedia(cs,'grasso')!=null?' · '+tt('grasso')+' '+esc(nfP(pesMedia(cs,'grasso'),1))+' %':'')+(pesMedia(cs,'muscolo')!=null?' · '+tt('muscolo')+' '+esc(nfP(pesMedia(cs,'muscolo'),1))+' kg':'')+'</div>' : '')+
    (ord.length>1?'<div class="fine" style="margin:6px 0 0">'+tt('Nella media conta una pesata al giorno, la prima: le altre sono in grigio.')+'</div>':'');
  lista.querySelectorAll('[data-pesx]').forEach(b=>{ b.onclick=()=>{ PES_TOGLI=b.getAttribute('data-pesx'); renderBil(); }; });
  lista.querySelectorAll('[data-pesno]').forEach(b=>{ b.onclick=()=>{ PES_TOGLI=''; renderBil(); }; });
  lista.querySelectorAll('[data-pesok]').forEach(b=>{ b.onclick=async()=>{ const id=b.getAttribute('data-pesok');
    PESATE=PESATE.filter(p=>p.id!==id); PES_TOGLI=''; await pesSalva(); renderBil(); }; });
  const dim=$('bil-dimentica'); if(dim) dim.hidden=!bilIdNoto();
  if(BIL.stato) bilStato(BIL.stato);
}
/* ── andamento del peso, come nei grafici di borsa (richiesta di Marco, 25/11/2026): una pesata al
      giorno (quella che conta nella media), la variazione in kg e in percentuale; verde quando il peso
      va dove vuole la fase del piano (definizione: giù; massa: su; senza fase o in mantenimento come in
      borsa: su), rosso quando va contro; più grande la variazione, più carica la sfumatura. ── */
let BIL_PERIODO=30;
const BIL_PERIODI=[[7,'7 g'],[30,'1 m'],[90,'3 m'],[0,'Tutto']];
function pesVerso(){ return (((SCHEDA&&SCHEDA.dieta)||{}).fase==='cut')? -1 : 1; }
/* tono di una variazione: buono (true · false · null = ferma) e intensità da 0,35 a 1 (piena da 1 %) */
function pesTono(delta, base){
  if(!vistaOn('peso')) return {buono:null, a:0};   /* Cosa vedi: niente verde e rosso */
  if(!(base>0) || !isFinite(delta) || Math.abs(delta)<0.05) return {buono:null, a:0};
  return {buono:delta*pesVerso()>0, a:Math.min(1, 0.35+Math.abs(delta)/base*100*0.65)}; }
function pesColore(t, a){
  if(t.buono==null) return 'rgba(107,90,64,'+(a==null?0.7:a)+')';
  return (t.buono? 'rgba(47,125,79,' : 'rgba(176,32,32,')+(a==null?t.a:a)+')'; }
/* «▼ −0,4 kg · −0,5 %» (la percentuale è sul peso di partenza) */
function pesVar(delta, base){
  const fermo=Math.abs(delta)<0.05, segno=fermo?'':(delta>0?'+':'−');
  return (fermo?'=':(delta>0?'▲':'▼'))+' '+segno+nfP(fermo?0:Math.abs(delta),1)+' kg · '+segno+nfP(fermo||!(base>0)?0:Math.abs(delta)/base*100,1)+' %'; }
/* ── E23 · TENDENZA DEL PESO, RITMO E DATA PREVISTA (02/12/2026; valori da confermare con Marco). STESSI CALCOLI DEL PC
      (src/app/09h-peso-tendenza.js: pesoTendenza, pesoRitmo, pesoRigaTendenza; le prove controllano che diano gli stessi
      numeri): media mobile esponenziale col 10 % al giorno, ritmo = pendenza (minimi quadrati) della tendenza negli ultimi
      28 giorni, almeno 3 pesate in 14 giorni, data verso il peso obiettivo scritto dal coach (scheda › corpo.peso_obiettivo).
      I punti: quelli che manda il PC (scheda › corpo.pesi, pesate e misure scritte a mano degli ultimi 120 giorni) e, dopo
      l'ultimo giorno che il PC conosce, le pesate di questo telefono non ancora arrivate. Niente si salva. ── */
const PES_ALFA=0.1, PES_FINESTRA=28, PES_MIN_PUNTI=3, PES_MIN_GIORNI=14, PES_FERMO=0.05, PES_ARRIVATO=0.3, PES_ORIZZONTE=365;
const pesDataOk=s=>/^\d{4}-\d{2}-\d{2}$/.test(String(s||'')) && !isNaN(new Date(s+'T12:00:00').getTime());
function pesGiorni(a,b){ return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/86400000); }
function pesDataPiu(data,n){ const d=new Date(data+'T12:00:00'); d.setDate(d.getDate()+n); return dataLoc(d); }
function pesTendenza(punti){
  const l=(punti||[]).filter(p=>p && pesDataOk(p.data) && +p.peso>0).slice().sort((a,b)=>a.data<b.data? -1 : a.data>b.data? 1 : 0);
  const out=[]; let prec=null;
  l.forEach(p=>{ const peso=+p.peso;
    if(!prec){ prec={data:p.data, peso:peso, t:peso}; out.push(prec); return; }
    const g=pesGiorni(prec.data, p.data); if(g<=0) return;
    prec={data:p.data, peso:peso, t:prec.t+(1-Math.pow(1-PES_ALFA, g))*(peso-prec.t)}; out.push(prec); });
  return out; }
function pesTendenzaAl(tend, data){ let v=null; for(const p of tend||[]){ if(p.data<=data) v=p.t; else break; } return v; }
function pesRitmo(tend, obiettivo, oggi){
  const r={n:(tend||[]).length}; if(!r.n) return r;
  oggi=oggi||tend[r.n-1].data;
  const u=tend[r.n-1]; r.t=u.t; r.ultima=u.data;
  if(pesGiorni(u.data, oggi)>PES_FINESTRA) r.manca='vecchia';
  else {
    const fin=tend.filter(p=>pesGiorni(p.data, u.data)<PES_FINESTRA);
    if(fin.length<PES_MIN_PUNTI || pesGiorni(fin[0].data, u.data)<PES_MIN_GIORNI) r.manca='punti';
    else { const xs=fin.map(p=>pesGiorni(u.data, p.data)), ys=fin.map(p=>p.t), n=xs.length;
      const mx=xs.reduce((a,b)=>a+b,0)/n, my=ys.reduce((a,b)=>a+b,0)/n;
      let sxx=0, sxy=0; for(let i=0;i<n;i++){ sxx+=(xs[i]-mx)*(xs[i]-mx); sxy+=(xs[i]-mx)*(ys[i]-my); }
      r.settimana=sxx>0? sxy/sxx*7 : 0; }
  }
  const G=+obiettivo;
  if(G>0){ r.obiettivo=G; const d=G-u.t;
    if(Math.abs(d)<=PES_ARRIVATO) r.stato='raggiunto';
    else if(r.settimana==null) r.stato='senza-ritmo';
    else if(Math.abs(r.settimana)<PES_FERMO) r.stato='fermo';
    else if(d*r.settimana<0) r.stato='lontano';
    else { const g=Math.ceil(d/(r.settimana/7)); if(g>PES_ORIZZONTE) r.stato='oltre'; else { r.stato='data'; r.arrivo=pesDataPiu(u.data, g); } } }
  return r; }
function pesPuntiTendenza(){
  const mie=pesContate(PESATE).map(p=>({data:p.data, peso:+p.peso}));
  const pc=((((SCHEDA&&SCHEDA.corpo)||{}).pesi)||[]).filter(x=>Array.isArray(x) && pesDataOk(x[0]) && +x[1]>0).map(x=>({data:String(x[0]), peso:+x[1]}));
  if(!pc.length) return mie;
  const ult=pc.reduce((a,p)=>p.data>a? p.data : a, '');
  return pc.concat(mie.filter(p=>p.data>ult)); }
function pesDataBreve(data){ const y=new Date().getFullYear(); return data.slice(8,10)+'/'+data.slice(5,7)+(+data.slice(0,4)!==y? '/'+data.slice(2,4) : ''); }
function pesRigaTendenza(r){
  if(!r || r.n<2) return '';
  const kg=v=>nfP(v, Math.abs(v-Math.round(v))<1e-9? 0 : 1);
  let a;
  if(r.settimana!=null) a=Math.abs(r.settimana)<PES_FERMO? tt('tendenza stabile') : tt('tendenza')+' '+(r.settimana>0?'+':'−')+nfP(Math.abs(r.settimana),1)+' '+tt('kg a settimana');
  else a=r.manca==='vecchia'? tt('tendenza: nessuna pesata nelle ultime 4 settimane') : tt('tendenza: servono pesate in almeno 2 settimane');
  if(!r.obiettivo) return a;
  const o=tt('obiettivo')+' '+kg(r.obiettivo)+' kg';
  const b= r.stato==='raggiunto'? o+' '+tt('raggiunto') : r.stato==='data'? o+' '+tt('verso il')+' '+pesDataBreve(r.arrivo)
    : r.stato==='fermo'? o+': '+tt('col peso stabile nessuna data') : r.stato==='lontano'? o+': '+tt('la tendenza va dall’altra parte')
    : r.stato==='oltre'? o+': '+tt('più di un anno a questo ritmo') : o;
  return a+' · '+b; }
function pesGrafico(punti, tono, tend){
  const W=320, H=120, px=4, py=12, n=punti.length, vs=punti.map(p=>p.peso);
  /* E23: la tendenza alla data di ogni punto, tratteggiata sopra la linea delle pesate (anche lei dentro la scala) */
  const tv=tend? punti.map(p=>pesTendenzaAl(tend, p.data)) : [], tvOk=tv.filter(v=>v!=null);
  const mn=Math.min(...vs, ...tvOk), mx=Math.max(...vs, ...tvOk), sp=Math.max(mx-mn, 0.6)*1.15, mid=(mx+mn)/2, hi=mid+sp/2, lo=mid-sp/2;
  const x=i=>px+(n>1? i*(W-2*px)/(n-1) : (W-2*px)/2), y=v=>py+(hi-v)/(hi-lo)*(H-2*py);
  const linea=punti.map((p,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(p.peso).toFixed(1)).join(' ');
  const col=pesColore(tono,1), y0=y(vs[0]).toFixed(1);
  return '<svg class="bil-graf" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(tt('Andamento del peso'))+'">'+
    '<defs><linearGradient id="bil-sf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+col+'" stop-opacity=".30"/><stop offset="1" stop-color="'+col+'" stop-opacity="0"/></linearGradient></defs>'+
    '<line x1="0" x2="'+W+'" y1="'+y0+'" y2="'+y0+'" stroke="#a08d6e" stroke-width="1" stroke-dasharray="3 4"/>'+
    '<path d="'+linea+' L'+x(n-1).toFixed(1)+' '+H+' L'+x(0).toFixed(1)+' '+H+' Z" fill="url(#bil-sf)"/>'+
    '<path d="'+linea+'" fill="none" stroke="'+col+'" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>'+
    (tvOk.length>1? '<path class="bil-tend" d="'+tv.map((v,i)=>v==null? '' : 'M'+x(i).toFixed(1)+' '+y(v).toFixed(1)).filter(Boolean).join(' ').replace(/ M/g,' L')+'" fill="none" stroke="var(--ink-2)" stroke-width="1.6" stroke-dasharray="5 4" stroke-linejoin="round"/>' : '')+
    '<circle cx="'+x(n-1).toFixed(1)+'" cy="'+y(vs[n-1]).toFixed(1)+'" r="4" fill="'+col+'" stroke="#fdfaf5" stroke-width="2"/></svg>'; }
function renderAndamento(){
  const box=$('bil-and'); if(!box) return;
  const tutte=pesContate(PESATE);
  if(tutte.length<2){ box.innerHTML=''; return; }
  const ul=tutte[tutte.length-1], pr=tutte[tutte.length-2], oggi=new Date();
  const da=BIL_PERIODO? dataLoc(new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate()-BIL_PERIODO+1)) : '';
  const punti=tutte.filter(p=>p.data>=da), t1=pesTono(ul.peso-pr.peso, pr.peso);
  const pill=(t,txt)=>'<span class="and-pill" style="background:'+pesColore(t, t.buono==null?0.14:Math.max(t.a,0.55))+';color:'+(t.buono==null?'var(--ink-2)':'#fff')+'">'+esc(txt)+'</span>';
  let h='<div class="box"><div class="pick-title">'+tt('Andamento del peso')+'<small>'+tt('una pesata al giorno')+'</small></div>'+
    '<div class="and-testa"><b class="and-peso">'+esc(nfP(ul.peso,1))+' kg</b>'+pill(t1, pesVar(ul.peso-pr.peso, pr.peso))+
    '<span class="and-rif">'+tt('rispetto a')+' '+esc(giornoBreve(pr.data))+'</span></div>'+
    '<div class="and-per">'+BIL_PERIODI.map(([g,l])=>'<button type="button" data-bp="'+g+'"'+(g===BIL_PERIODO?' class="on"':'')+'>'+esc(tt(l))+'</button>').join('')+'</div>';
  const tend=pesTendenza(pesPuntiTendenza()), riga=pesRigaTendenza(pesRitmo(tend, vistaOn('peso')? ((SCHEDA&&SCHEDA.corpo)||{}).peso_obiettivo : 0, dataLoc(oggi)));
  if(punti.length<2) h+='<div class="fine">'+tt('In questo periodo c’è una pesata sola: scegli un periodo più lungo.')+'</div>';
  else {
    const a=punti[0], b=punti[punti.length-1], tp=pesTono(b.peso-a.peso, a.peso);
    h+=pesGrafico(punti, tp.buono==null? {buono:null} : {buono:tp.buono, a:1}, tend);
    const sf=punti.slice(1).map((p,i)=>{ const dl=p.peso-punti[i].peso, t=pesTono(dl, punti[i].peso);
      return '<i style="background:'+pesColore(t, t.buono==null?0.18:t.a)+'" title="'+esc(giornoBreve(p.data)+' '+pesVar(dl, punti[i].peso))+'"></i>'; }).slice(-60).join('');
    h+='<div class="and-sf">'+sf+'</div>'+
      '<div class="and-somma" style="color:'+(tp.buono==null?'var(--ink-2)':pesColore(tp,1))+'">'+tt('Dal')+' '+esc(giornoBreve(a.data))+': '+esc(pesVar(b.peso-a.peso, a.peso))+'</div>';
  }
  if(riga) h+='<div class="fine bil-tend-riga" style="margin:6px 0 0">'+esc(riga)+' '+infoBtn('peso-tendenza')+'</div>';
  const fase=((SCHEDA&&SCHEDA.dieta)||{}).fase;
  if(vistaOn('peso')) h+='<div class="fine" style="margin:8px 0 0">'+tt(fase==='cut'? 'Verde quando il peso scende: sei in definizione.' : fase==='bulk'? 'Verde quando il peso sale: sei in massa.' : 'Verde quando il peso sale, rosso quando scende, come in borsa.')+'</div>';
  h+='</div>';
  box.innerHTML=h;
  box.querySelectorAll('[data-bp]').forEach(b=>{ b.onclick=()=>{ BIL_PERIODO=+b.getAttribute('data-bp'); renderAndamento(); }; });
}
/* valore di un campo numerico (vuoto → null) */
function num(id){ const el=$(id); const v=el?el.value:''; return v===''?null:+v; }

/* ── eventi (data URI video incorporati nel file scheda) ── */
function wire(){
  document.querySelectorAll('.vbtn').forEach(b=>{ b.onclick=e=>{ e.stopPropagation();
    const ov=$('vov'), v=ov.querySelector('video');
    v.src=(SCHEDA.video&&SCHEDA.video[b.getAttribute('data-v')])||''; ov.style.display='flex';
    try{ v.play(); }catch(e2){} }; });
  document.querySelectorAll('[data-go]').forEach(b=>{ b.onclick=()=>{ navEntra(); apriGiorno(+b.getAttribute('data-go')); }; });
  document.querySelectorAll('[data-back]').forEach(b=>{ b.onclick=navIndietro; });
  document.querySelectorAll('[data-menu]').forEach(b=>{ b.onclick=navIndietro; });
  document.querySelectorAll('[data-home]').forEach(b=>{ b.onclick=navIndietro; });
  document.querySelectorAll('.fasi button[data-f]').forEach(b=>{ b.onclick=()=>mostraFase(+b.dataset.gi, b.dataset.f); });
  document.querySelectorAll('#home-fasi [data-hf]').forEach(b=>{ b.onclick=()=>homeLato(b.dataset.hf); });
  homeSport();
  document.querySelectorAll('[data-add]').forEach(b=>{ b.onclick=()=>addEsercizio(+b.getAttribute('data-add')); });
  document.querySelectorAll('[data-del]').forEach(b=>{ b.onclick=e=>{ e.stopPropagation(); delEsercizio(+b.getAttribute('data-del')); }; });
  document.querySelectorAll('[data-star]').forEach(b=>{ b.onclick=e=>{ e.stopPropagation(); toggleStar(+b.getAttribute('data-star')); }; });
  document.querySelectorAll('[data-okc]').forEach(b=>{ b.onclick=e=>{ e.stopPropagation(); toggleFatto(+b.getAttribute('data-okc')); }; });   /* la spunta in alto a destra fa il «fatto» */
  document.querySelectorAll('[data-edit]').forEach(b=>{ b.onclick=e=>{ e.stopPropagation(); openEdit(+b.getAttribute('data-edit')); }; });
  document.querySelectorAll('[data-rec]').forEach(b=>{ b.onclick=e=>{ e.stopPropagation(); const r=rowById(+b.getAttribute('data-rec')); if(r) startTimer(nomeFatto(r)||tt('Recupero'), restSec(r.rest)); }; });
  document.querySelectorAll('[data-cambia]').forEach(b=>{ b.onclick=e=>{ e.stopPropagation(); sostApri(+b.getAttribute('data-cambia')); }; });   /* B8 */
  const vs=$('vai-scheda'); if(vs) vs.onclick=()=>{ navEntra(); mostra('home'); };
  const vr=$('vai-rec'); if(vr) vr.onclick=recApri;   /* G34 */
  const va=$('vai-alim'); if(va) va.onclick=()=>{ if(!va.disabled){ navEntra(); renderAlim(); mostra('alim'); } };
  const vf=$('vai-foto'); if(vf) vf.onclick=()=>{ navEntra(); mostra('foto'); };
  const vb=$('vai-bil'); if(vb) vb.onclick=()=>{ scanSblocca(); navEntra(); mostra('bil'); renderBil(); bilAvvia(); };
  const vsal=$('vai-sal'); if(vsal) vsal.onclick=()=>{ salApri(); };
  const vc=$('vai-fc'); if(vc) vc.onclick=()=>fcApri();
  const fch=$('fc-chip'); if(fch) fch.onclick=()=>{ if($('fc').hidden) fcApri(); };
  const fr=$('fc-riprova'); if(fr) fr.onclick=()=>fcAvvia();
  const fdm=$('fc-dimentica'); if(fdm) fdm.onclick=()=>fcDimentica();
  const fsc=$('fc-scollega'); if(fsc) fsc.onclick=()=>fcScollega();
}
function giornoIndex(g){ const i=GIORNI.indexOf(g); return i<0?0:i; }
