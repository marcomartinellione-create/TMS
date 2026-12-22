/* ── tasto INDIETRO del telefono: risale di un livello DENTRO l'app invece di chiuderla.
      Ogni volta che si entra in una schermata più profonda si aggiunge una tacca alla
      cronologia; il tasto indietro la consuma e noi risaliamo. Gli stessi bottoni «‹ Torna…»
      passano da qui, così cronologia e schermate restano allineate. ── */
let navLivelli=0;
function navEntra(){ navLivelli++; try{ history.pushState({tms:navLivelli},''); }catch(e){} }
function navIndietro(){ if(navLivelli>0){ try{ history.back(); return; }catch(e){} } risali(); }
/* dove si torna: prima si chiudono gli overlay, poi si risale di schermata */
function risali(){
  const fe=$('festa'); if(fe && fe.style.display==='block'){ festaChiudi(); return true; }
  if($('cam') && !$('cam').hidden){ camChiudi(); return true; }
  if($('rit') && !$('rit').hidden){ ritChiudi(); return true; }
  const vov=$('vov'); if(vov && vov.style.display==='flex'){ chiudiVideo(); return true; }
  const iov=$('infov'); if(iov && iov.style.display==='flex'){ infoChiudi(); return true; }
  const fov=$('fogliov'); if(fov && fov.style.display==='flex'){ foglioChiudi(); return true; }
  const dov=$('dispov'); if(dov && dov.style.display==='flex'){ dispChiudi(); return true; }
  const qrov=$('qrov'); if(qrov && qrov.style.display==='flex'){ qrov.style.display='none'; return true; }
  const giorno=[...document.querySelectorAll('.day-page')].find(p=>!p.hidden);
  if(giorno){ aggiornaStato(); mostra('home'); return true; }
  if(!$('col').hidden && IMP_SEZ && !IMP_DIRETTO){ impMostra(''); return true; }   /* dalla sotto-pagina all'elenco delle Impostazioni */
  if(!$('col').hidden){ colEsci(); return true; }
  if(!$('fc').hidden){ mostra('home'); homeSport(); return true; }   /* dal Cardio si torna ad Allenamento */
  if(!$('rec').hidden){ if(REC_SEL || REC_SCEGLI || REC_CORSA){ REC_SEL=''; REC_SCEGLI=false; REC_CERCA=''; REC_CORSA=''; renderRec(); return true; } aggiornaStato(); mostra('home'); return true; }   /* G34 */
  if(!$('home').hidden || !$('alim').hidden || !$('foto').hidden || !$('bil').hidden || !$('sal').hidden){ aggiornaStato(); mostra('menu'); return true; }
  return false;   /* siamo al menu: non c'è più nulla sopra, l'app può chiudersi */
}
window.addEventListener('popstate',()=>{ if(navLivelli>0) navLivelli--; risali(); });

/* ── BILANCIA Bluetooth (solo nell'APK: il trasporto è window.tmsBLE, in nativo.js) ──
      Bilance della famiglia FitDays/iComon a 8 elettrodi (Healthkeep FG2001B-A, Fitdays
      FG2202WB…): servizio 0xFFB0, FFB1 scrittura, FFB2 peso in diretta, FFB3 risultati.
      Messaggi di 20 byte [seq][len][00][tipo][…][chk], chk = somma(byte 3..18) & 0x1F
      (i bit alti dell'ultimo byte possono portare segnali, si guardano solo i 5 bassi).
      A1 info → conferma B0 · A2 peso in diretta · A3 risultato: se len > 0x10 in DUE parti
      (la seconda ha byte2 = 01 e lo stesso seq), con 10 impedenze in decimi di ohm.
      La bilancia manda solo peso e impedenze: grasso, acqua, muscolo… si calcolano qui con
      la formula WLA25 di FitDays, come l'ha ricostruita il progetto libero openScale
      (github.com/oliexdev/openScale, Wla25BodyComposition, GPL): riscritta da zero.
      Le pesate restano sul telefono (IndexedDB, chiave per profilo, NON legata alla scheda:
      una scheda nuova non le cancella) e partono col file per il coach (campo `pesate`). ── */
const BIL_NOMI=/^(healthkeep|my_scale|sacoma|hoffen|runstar|lescale)/i;
const BIL_KEY_ID='tms-bilancia-id';
let PESATE=[], PES_TOGLI='';
const BIL={attivo:false, id:'', collegando:false, outSeq:0, parte1:null, visteLive:false, ultimiGrammi:-1,
  live:null, liveStato:0, stato:'', motivo:'', msg:'', ultima:null, cercaDa:0, timer:null, fattoConn:false, gen:0};
function pesKey(){ return 'tms-pesate-'+(((SCHEDA&&SCHEDA.profilo)||{}).slug||'cliente'); }
async function pesSalva(){ const s=JSON.stringify(PESATE);
  try{ if(typeof indexedDB!=='undefined'){ await idbReq('readwrite',st=>st.put(s,pesKey())); return; } }catch(e){}
  try{ localStorage.setItem(pesKey(),s); }catch(e){} }
async function pesLeggi(){
  try{ if(typeof indexedDB!=='undefined'){ const s=await idbReq('readonly',st=>st.get(pesKey())); if(s) return JSON.parse(s); } }catch(e){}
  try{ const s=localStorage.getItem(pesKey()); if(s) return JSON.parse(s); }catch(e){}
  return []; }

/* — messaggi della bilancia — */
function bilSomma(b){ let s=0; for(let i=3;i<=18;i++) s+=b[i]&255; return s; }
function bilChkOk(b){ return Array.isArray(b) && b.length===20 && (b[19]&0x1F)===(bilSomma(b)&0x1F); }
function bilU16(b,i){ return ((b[i]&255)<<8)|(b[i+1]&255); }
function bilGrammi(b,i){ return (((b[i]&255)<<16)|((b[i+1]&255)<<8)|(b[i+2]&255))&0x07FFFF; }
/* conferma B0 di un messaggio ricevuto (stesso formato: seq nostro, len 3, tipo B0, seq confermato) */
function bilConferma(seqRicevuto, seqNostro){
  const f=new Array(20).fill(0); f[0]=seqNostro&255; f[1]=0x03; f[3]=0xB0; f[4]=seqRicevuto&255;
  f[19]=bilSomma(f)&0x1F; return f; }
/* le 10 impedenze (ohm) dalle due parti del risultato */
function bilImpedenze(p1,p2){
  return [9,11,13,15,17].map(i=>bilU16(p1,i)/10).concat([3,5,7,9,11].map(i=>bilU16(p2,i)/10)); }

/* — formula WLA25 (8 elettrodi). Il peso e alcuni passaggi si arrotondano al decimo come fa
     la libreria originale, in virgola mobile a 32 bit: conta per l'ultimo decimale. — */
function r1(x){
  const F=Math.fround, v=F(x), whole=Math.trunc(v);
  const dec=F(F(v%1)*10), port=(F(dec%1)>0.5)? F(dec+1) : dec;
  return F(F(Math.trunc(port)/10)+whole); }
function wla25ImpOk(imp){ return Array.isArray(imp) && imp.length===10 && imp.every((x,i)=>isFinite(x) && ((i===0||i===5)? x>=1 : x>=100)); }
function wla25(altezza, pesoKg, imp){
  if(!(altezza>=100) || !(pesoKg>0) || !wla25ImpOk(imp)) return null;
  const peso=r1(pesoKg), bmi=peso*10000/(altezza*altezza);
  const s0=imp[0]*0.826, s5=imp[5]<=imp[0]? imp[5]*0.826 : s0-3;
  const fat=peso*-0.138+altezza*0.164+r1(bmi)*2.657+imp[2]*-0.053+imp[1]*-0.000491+s0*-0.03+imp[4]*-0.127+imp[3]*-0.052
    +imp[7]*0.07+imp[6]*0.019+s5*0.439+imp[9]*0.153+imp[8]*0.07-88.052;
  const pct=Math.min(60,Math.max(3,fat/peso*100)), grKg=r1(pct/100*peso), ffm=peso-grKg, acquaKg=ffm*0.733;
  const bfr=r1(pct), musc=r1((ffm*0.733+ffm*0.2)/peso*100);
  return {bmi:r1(bmi), grasso:bfr, acqua:r1(acquaKg/peso*100), muscolo:r1(musc/100*peso), ossa:r1(ffm*0.067),
    proteine:r1(ffm*0.2/peso*100), visc:Math.min(20,Math.max(1,Math.trunc(ffm*-0.029+grKg*0.502-0.477))),
    bmr:Math.trunc(ffm*21.6+370)}; }
/* età metabolica: età ± anni secondo la fascia di grasso, diversa per sesso */
function etaMetabolica(eta, sesso, grasso){
  if(!(eta>=10)) return eta||null;
  const M=[[14,-3],[19,-2],[24,-1],[27,1],[30,2],[33,3],[36,4]], D=[[24,-3],[28,-2],[32,-1],[35,1],[38,2],[42,3],[45,4],[46,0]];
  const f=(sesso==='F'?D:M).find(x=>grasso<x[0]); return eta+(f?f[1]:5); }
const d1=x=>Math.round(x*10)/10;
/* la composizione di una pesata (APK 1.10.0, regola dei dati grezzi di Marco: «tutti i dati vengono salvati come tali e
   non come risultato di calcoli»): della pesata si salvano peso, impedenze e il CONTESTO della misura (altezza, età, sesso
   presi dalla scheda al momento della pesata); grasso, acqua, muscolo, ossa, proteine, BMI, viscerale, metabolismo ed età
   metabolica si calcolano e si attaccano alla pesata in memoria come proprietà NON enumerabili: non vanno né nella memoria
   del telefono né al PC, che li ricalcola con la stessa formula (src/app/09c-pesate.js, pesateAttacca). Le pesate senza
   impedenze tengono quello che hanno. */
const PES_CALCOLATI=['grasso','acqua','muscolo','ossa','proteine','bmi','visc','bmr','eta_met'];
function pesComponi(p){
  const c=(SCHEDA&&SCHEDA.corpo)||{}, alt=+p.altezza||+c.altezza||0, eta=+p.eta||+c.eta||0, sesso=p.sesso||c.sesso;
  const w=p.imp? wla25(alt, p.peso, p.imp) : null, v={};
  if(w){ ['grasso','acqua','muscolo','ossa','proteine','bmi'].forEach(k=>{ v[k]=d1(w[k]); }); v.visc=w.visc; v.bmr=w.bmr;
    const em=etaMetabolica(eta, sesso, w.grasso); if(em) v.eta_met=em; }
  else if(alt>=100) v.bmi=d1(p.peso*10000/(alt*alt));
  if(!wla25ImpOk(p.imp) && !w){ if(v.bmi!=null && p.bmi==null) Object.defineProperty(p, 'bmi', {value:v.bmi, enumerable:false, writable:true, configurable:true}); return p; }
  PES_CALCOLATI.forEach(k=>{ if(v[k]!==undefined) Object.defineProperty(p, k, {value:v[k], enumerable:false, writable:true, configurable:true}); else delete p[k]; });
  return p; }
function dataLoc(d){ const z=n=>String(n).padStart(2,'0'); return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate()); }
function oraLoc(d){ const z=n=>String(n).padStart(2,'0'); return z(d.getHours())+':'+z(d.getMinutes())+':'+z(d.getSeconds()); }
async function bilNuovaPesata(pesoKg, bpm, imp){
  azioneSegna();   /* il cliente è salito sulla bilancia */
  const ora=new Date();
  const p={id:'', data:dataLoc(ora), ora:oraLoc(ora), peso:Math.round(pesoKg*100)/100};
  p.id=p.data+'T'+p.ora+'|'+p.peso;
  if(bpm>=25&&bpm<=250) p.bpm=bpm;
  if(wla25ImpOk(imp)) p.imp=imp;
  /* il contesto della misura (dalla scheda, adesso): l'altezza per la formula, età e sesso per l'età metabolica */
  { const c=(SCHEDA&&SCHEDA.corpo)||{}; if(+c.altezza>=100) p.altezza=+c.altezza; if(+c.eta>=5) p.eta=+c.eta; if(c.sesso==='M'||c.sesso==='F') p.sesso=c.sesso; }
  pesComponi(p);
  PESATE.push(p); BIL.ultima=p;
  await pesSalva();
  try{ if(navigator.vibrate) navigator.vibrate(120); }catch(e){}
  return p; }
/* un messaggio arrivato dalla bilancia (car = 'ffb2' | 'ffb3', b = 20 byte) */
function bilMessaggio(car, b){
  if(!bilChkOk(b)) return;
  const tipo=b[3]&255;
  if(car==='ffb2' && b[2]===0 && tipo===0xA2){
    const g=bilGrammi(b,6); BIL.live=g/1000; BIL.liveStato=b[4]&255; if(g>0) BIL.visteLive=true;
    /* dopo il risultato si resta su «Pesata salvata» finché non sale qualcuno con un collegamento nuovo */
    if(BIL.fattoConn || (g===0 && BIL.stato==='fatto')){ bilStato('fatto'); return; }
    bilStato(g>0? 'misura' : 'collegata'); return; }
  if(car!=='ffb3') return;
  if(b[2]===0 && tipo===0xA1){ bilScrivi(bilConferma(b[0], BIL.outSeq++)); return; }
  if(b[2]===0 && tipo===0xA3){
    if((b[1]&255)>0x10){ BIL.parte1=b; return; }
    bilRisultato(b, null); return; }        /* risultato in un messaggio solo: peso (e battito) */
  if(b[2]===1 && BIL.parte1 && b[0]===BIL.parte1[0]){ const p1=BIL.parte1; BIL.parte1=null; bilRisultato(p1, bilImpedenze(p1,b)); }
  /* A4 (pesate fatte quando il telefono non c'era) NON si prendono: non si sa di chi siano */
}
function bilRisultato(p1, imp){
  const g=bilGrammi(p1,5);
  if(!g) return;
  if(!BIL.visteLive) return;             /* risultato ripetuto appena collegati: non è una pesata nuova */
  if(g===BIL.ultimiGrammi) return;       /* la bilancia lo ripete finché non lo confermiamo */
  BIL.ultimiGrammi=g; BIL.fattoConn=true;
  bilScrivi(bilConferma(p1[0], BIL.outSeq++));
  bilNuovaPesata(g/1000, p1[8]&255, imp).then(()=>{ bilStato('fatto'); renderBil(); bilAggiornaMenu(); colPresto(); avvPianifica(); });
}
const BIL_BLE={servizio:'ffb0', notifiche:['ffb2','ffb3']};   /* servizio e caratteristiche per il trasporto generico */
function bilScrivi(f){ if(!window.tmsBLE||!BIL.id) return; try{ Promise.resolve(window.tmsBLE.scrivi(BIL.id,'ffb1',f,BIL_BLE.servizio)).catch(()=>{}); }catch(e){} }

/* — collegamento: si cerca finché la pagina è aperta; la bilancia si fa vedere solo quando
     ci si sale sopra. La prima volta la si riconosce dal nome, poi dal suo indirizzo. — */
function bilIdNoto(){ try{ return localStorage.getItem(BIL_KEY_ID)||''; }catch(e){ return ''; } }
async function bilAvvia(){
  if(!window.tmsBLE || BIL.attivo) return;
  BIL.attivo=true; const gen=++BIL.gen; bilStato('preparo');
  let r=null; try{ r=await window.tmsBLE.prepara(); }catch(e){ r={ok:false, motivo:'errore', msg:(e&&e.message)||String(e)}; }
  if(!BIL.attivo || gen!==BIL.gen) return;
  if(!r||!r.ok){ bilStato('errore', r&&r.motivo, r&&r.msg); BIL.attivo=false; return; }
  bilCerca(); }
function bilCerca(){
  if(!BIL.attivo) return;
  const noto=bilIdNoto(); BIL.cercaDa=Date.now(); bilStato('cerco');
  clearTimeout(BIL.timer); BIL.timer=setTimeout(()=>{ if(BIL.attivo && BIL.stato==='cerco') bilStato('cerco'); }, 30500);
  Promise.resolve(window.tmsBLE.cerca(d=>noto? d.id===noto : BIL_NOMI.test(d.nome||''), d=>{ bilCollega(d); }))
    .catch(e=>{ bilStato('errore','errore',(e&&e.message)||String(e)); BIL.attivo=false; }); }
async function bilCollega(d){
  if(BIL.collegando || BIL.id || !BIL.attivo) return;
  BIL.collegando=true;
  try{ await window.tmsBLE.fermaRicerca(); }catch(e){}
  BIL.outSeq=0; BIL.parte1=null; BIL.visteLive=false; BIL.ultimiGrammi=-1; BIL.live=null; BIL.fattoConn=false;
  try{ await window.tmsBLE.collega(d.id,{onDati:bilMessaggio, onStaccato:bilStaccata}, BIL_BLE); }
  catch(e){ BIL.collegando=false; if(BIL.attivo) setTimeout(bilCerca,1500); return; }
  BIL.collegando=false;
  if(!BIL.attivo){ try{ window.tmsBLE.stacca(d.id); }catch(e){} return; }
  BIL.id=d.id; try{ localStorage.setItem(BIL_KEY_ID, d.id); }catch(e){}
  if(BIL.stato!=='fatto') bilStato('collegata');
  renderBil(); }
function bilStaccata(){
  BIL.id=''; BIL.parte1=null;
  if(BIL.attivo){ if(BIL.stato!=='fatto') bilStato('cerco'); setTimeout(bilCerca,1500); } }
function bilEsci(){
  if(!BIL.attivo && !BIL.id) return;
  BIL.attivo=false; BIL.gen++; clearTimeout(BIL.timer);
  if(window.tmsBLE){ try{ Promise.resolve(window.tmsBLE.fermaRicerca()).catch(()=>{}); }catch(e){}
    if(BIL.id){ try{ Promise.resolve(window.tmsBLE.stacca(BIL.id)).catch(()=>{}); }catch(e){} } }
  BIL.id=''; BIL.collegando=false;
  if(SCAN.on) scanChiudi(); SCAN.via=false; }
