/* ── FASCIA CARDIO Bluetooth (solo nell'APK: il trasporto è window.tmsBLE, in nativo.js). Fase 1a dello
      studio del bracciale (Doc/bracciale/PROPOSTA.md, 26/11/2026): profilo standard Bluetooth SIG
      «Heart Rate», servizio 0x180D, misura 0x2A37 (notify). Va con qualunque fascia cardio standard
      (Polar, Garmin, Wahoo, Coospo…) e coi bracciali che condividono il battito (Amazfit Helio Strap con
      «Heart Rate Push» acceso in Zepp). Formato della misura (Bluetooth SIG, Heart Rate Service 1.0,
      caratteristica «Heart Rate Measurement»): byte 0 = flags — bit0 battito su 2 byte (altrimenti 1),
      bit1 contatto con la pelle rilevato, bit2 contatto supportato, bit3 energia spesa presente (2 byte),
      bit4 intervalli RR presenti (2 byte ciascuno, in 1/1024 di secondo, anche più d'uno); i numeri su
      2 byte sono little-endian.
      Il battito si VEDE sempre (anche durante la seduta coi pesi, nella barra in alto); si REGISTRA solo
      con «Registra»: alla «Fine» la seduta cardio (sport, durata, FC media e picco, traccia ogni 5 s)
      resta sul telefono (IndexedDB, chiave per profilo) e va da sola al PC collegato (file cifrato
      tms-cardio sull'hub, come le pesate), dove entra nel tab Cardio. Il collegamento resta aperto
      anche fuori da questa pagina; con l'app in secondo piano si chiude, tranne durante una registrazione
      (che tiene lo schermo acceso). Una registrazione interrotta (app chiusa) non si perde: la bozza è
      salvata ogni 15 secondi e alla riapertura si chiude come una seduta finita. ── */
const FC_SERV='180d', FC_MISURA='2a37', FC_KEY_ID='tms-fascia-id', FC_KEY_NOME='tms-fascia-nome';
const FC_PASSO=5, FC_SILENZIO=15000, FC_BOZZA_OGNI=15000;
/* nomi delle fasce e dei bracciali più diffusi (la fascia che dichiara il servizio 0x180D va bene comunque) */
const FC_NOMI=/polar|hrm|heart|helio|amazfit|tickr|wahoo|garmin|coospo|magene|suunto|kalenji|decathlon|cardio|verity|moofit|xoss|igpsport|scosche|whoop|fitcare|h10\b|h9\b/i;
const FC_ZONE=[[0.5,'Zona 1','molto leggera'],[0.6,'Zona 2','leggera'],[0.7,'Zona 3','moderata'],[0.8,'Zona 4','intensa'],[0.9,'Zona 5','massimale']];
/* gli sport sono gli stessi del tab Cardio del TMS (il nome italiano è il dato, tradotto solo a schermo) */
const FC_SPORT=['Corsa','Tapis roulant','Camminata veloce','Bici','Cyclette','Nuoto','Vogatore','Ellittica','Sci di fondo','Salto della corda','HIIT'];
/* DISCIPLINE e SOTTOCATEGORIE (27/11/2026, Marco: «quando clicco su una disciplina tipo bici, si apre la pagina
   dell'inizio della registrazione con solo la selezione delle sottocategorie, tipo cyclette, all'aperto…»).
   Allenamento › Cardio elenca le discipline; aprendone una si sceglie solo fra le sue varianti. Ogni variante:
   [nome a schermo, sport del tab Cardio del TMS (il dato che va al PC), GPS (1 = all'aperto: percorso, distanza,
   dislivello)]. La variante va al PC accanto allo sport (campo «variante»). */
const FC_DISC=[
  {n:'Corsa', v:[['All’aperto','Corsa',1], ['Tapis roulant','Tapis roulant',0], ['Pista','Corsa',1], ['Trail','Corsa',1]]},
  {n:'Camminata', v:[['All’aperto','Camminata veloce',1], ['Escursione','Camminata veloce',1], ['Tapis roulant','Tapis roulant',0]]},
  {n:'Bici', v:[['Strada','Bici',1], ['Mountain bike','Bici',1], ['Gravel','Bici',1], ['Cyclette','Cyclette',0], ['Spinning','Cyclette',0]]},
  {n:'Nuoto', v:[['Piscina','Nuoto',0], ['Acque libere','Nuoto',1]]},
  {n:'Vogatore', v:[['Al chiuso','Vogatore',0], ['Canottaggio','Vogatore',1]]},
  {n:'Ellittica', v:[['Ellittica','Ellittica',0]]},
  {n:'Sci di fondo', v:[['Sulla neve','Sci di fondo',1], ['Skierg','Sci di fondo',0]]},
  {n:'Salto della corda', v:[['Salto della corda','Salto della corda',0]]},
  {n:'HIIT', v:[['HIIT','HIIT',0]]},
  {n:'Altro', v:[['Al chiuso','Altro',0], ['All’aperto','Altro',1]]}];
/* la disciplina di uno sport del TMS (le sedute registrate prima delle discipline hanno solo lo sport) */
function fcDiscDi(s){ if(s && s.disc) return s.disc; const t=s && s.tipo;
  const d=FC_DISC.find(x=>x.n===t) || FC_DISC.find(x=>x.v.some(v=>v[1]===t)); return d? d.n : 'Altro'; }
function fcDiscOgg(n){ return FC_DISC.find(d=>d.n===n) || FC_DISC[0]; }
function fcVarMappa(){ try{ return JSON.parse(localStorage.getItem('tms-fc-var')||'{}')||{}; }catch(e){ return {}; } }
/* la variante scelta per una disciplina (la si ricorda): [nome, sport del TMS, GPS] */
function fcVarDi(n){ const d=fcDiscOgg(n), k=+fcVarMappa()[d.n]||0; return d.v[k]||d.v[0]; }
function fcVarScegli(n, k){ const m=fcVarMappa(); m[n]=k; try{ localStorage.setItem('tms-fc-var', JSON.stringify(m)); }catch(e){} }
function fcDiscCorrente(){ if(FC.reg) return fcDiscDi(FC.reg); if(FC.chiudi) return fcDiscDi(FC.chiudi);
  if(FC.disc) return FC.disc; try{ const x=localStorage.getItem('tms-fc-disc'); if(x && FC_DISC.some(d=>d.n===x)) return x; }catch(e){}
  return FC.sport? fcDiscDi({tipo:FC.sport}) : 'Corsa'; }
const FC={voluto:false, riprendi:false, id:'', nome:'', collegando:false, cercando:false, cercaDa:0, trovati:[], stato:'', motivo:'', msg:'',
  bpm:null, contatto:null, rr:false, ultimoBuono:0, dalCollegamento:0, gen:0, timer:null, reg:null, bozzaT:0, chiudi:null, scarta:false, togli:'', lock:null, sport:'', km:''};
let SEDUTE_FC=[];
function fcSlug(){ return (((SCHEDA&&SCHEDA.profilo)||{}).slug)||'cliente'; }
function fcKey(){ return 'tms-fc-sedute-'+fcSlug(); }
function fcBozzaKey(){ return 'tms-fc-bozza-'+fcSlug(); }
async function fcScriviKv(k, v){   /* v null = togli */
  const s=(v==null)? null : JSON.stringify(v);
  try{ if(typeof indexedDB!=='undefined'){ await idbReq('readwrite',st=>(s==null? st.delete(k) : st.put(s,k))); return; } }catch(e){}
  try{ if(s==null) localStorage.removeItem(k); else localStorage.setItem(k,s); }catch(e){} }
async function fcLeggiKv(k){
  try{ if(typeof indexedDB!=='undefined'){ const s=await idbReq('readonly',st=>st.get(k)); if(s) return JSON.parse(s); } }catch(e){}
  try{ const s=localStorage.getItem(k); if(s) return JSON.parse(s); }catch(e){}
  return null; }
function fcSalva(){ return fcScriviKv(fcKey(), SEDUTE_FC); }
/* all'avvio (o quando arriva la scheda): sedute salvate e registrazione rimasta a metà */
async function fcCarica(){
  const slug=fcSlug();
  let l=null, b=null; try{ l=await fcLeggiKv(fcKey()); b=await fcLeggiKv(fcBozzaKey()); }catch(e){}
  if(slug!==fcSlug()) return;
  SEDUTE_FC=Array.isArray(l)? l : [];
  for(const s of SEDUTE_FC){ if(!s) continue;
    if(s.grezzo){ let g=null; try{ g=await fcLeggiKv(fcGrezzoKey(s.id)); }catch(e){}
      if(slug!==fcSlug()) return; if(g) fcAttacca(s, fcDaGrezzo(s, g)); }
    if(!(+s.distanza>0) && +s.distanzaScritta>0) fcAttacca(s, {distanza:+s.distanzaScritta}); }
  if(b && !FC.reg && !FC.chiudi){
    if(b.chiudi) FC.chiudi=b.chiudi;
    else if(b.reg && b.reg.inizio){ FC.chiudi=fcComponi(b.reg, +b.reg.ultimo||+b.reg.inizio, b.nome||''); fcScriviKv(fcBozzaKey(), {chiudi:FC.chiudi}); } }
  renderFc(); }

/* — la misura del battito (caratteristica 0x2A37) — */
function fcDecodifica(b){
  if(!Array.isArray(b) || b.length<2) return null;
  const f=b[0]&255, u16=(i)=>(b[i]&255)|((b[i+1]&255)<<8);
  let i, bpm;
  if(f&1){ if(b.length<3) return null; bpm=u16(1); i=3; } else { bpm=b[1]&255; i=2; }
  const contatto=(f&4)? !!(f&2) : null;
  let energia=null; if(f&8){ if(i+1<b.length) energia=u16(i); i+=2; }
  const rr=[]; if(f&16){ for(; i+1<b.length; i+=2) rr.push(Math.round(u16(i)*1000/1024)); }
  return {bpm, contatto, energia, rr}; }
/* FC max: quella del Profilo del TMS se c'è, altrimenti stimata dall'età (Tanaka 2001), come il TMS */
function fcMaxScheda(){ const c=(SCHEDA&&SCHEDA.corpo)||{};
  if(+c.fcMax>0) return {v:+c.fcMax, da:'profilo'};
  if(+c.eta>=10) return {v:Math.round(208-0.7*(+c.eta)), da:'eta'};
  return null; }
function fcZona(bpm){ const m=fcMaxScheda(); if(!m || !(bpm>0)) return null;
  const p=bpm/m.v; let n=0; FC_ZONE.forEach((z,k)=>{ if(p>=z[0]) n=k+1; }); return {n, pct:Math.round(p*100)}; }
function fcDati(car, b){
  if(car!==FC_MISURA) return;
  const m=fcDecodifica(b); if(!m) return;
  const ora=Date.now();
  FC.contatto=m.contatto; if(m.rr.length) FC.rr=true;
  if(m.bpm>=25 && m.bpm<=250 && m.contatto!==false){
    FC.bpm=m.bpm; FC.ultimoBuono=ora;
    if(FC.reg) fcCampione(ora, m.bpm); else if(SED.s) sedCampione(ora, m.bpm);
    if(FC.stato!=='collegata') fcStato('collegata'); else fcMostraBattito(); }
  else if(m.contatto===false){ FC.bpm=null; if(FC.stato!=='contatto') fcStato('contatto'); else fcMostraBattito(); }
  fcChip(); sedZonaFc(); }

/* — collegamento: la prima volta si sceglie la fascia fra quelle trovate, poi la si ritrova da sola — */
function fcIdNoto(){ try{ return localStorage.getItem(FC_KEY_ID)||''; }catch(e){ return ''; } }
function fcNomeNoto(){ try{ return localStorage.getItem(FC_KEY_NOME)||''; }catch(e){ return ''; } }
function fcPapabile(d){ return (d.servizi||[]).indexOf(FC_SERV)>=0 || FC_NOMI.test(d.nome||''); }
async function fcAvvia(){
  if(!window.tmsBLE) return;
  FC.voluto=true;
  if(FC.id || FC.collegando || FC.cercando){ renderFc(); return; }
  const gen=++FC.gen; fcStato('preparo');
  let r=null; try{ r=await window.tmsBLE.prepara(); }catch(e){ r={ok:false, motivo:'errore', msg:(e&&e.message)||String(e)}; }
  if(gen!==FC.gen || !FC.voluto) return;
  if(!r||!r.ok){ FC.voluto=false; fcStato('errore', r&&r.motivo, r&&r.msg); return; }
  fcCerca(); }
function fcCerca(){
  if(!window.tmsBLE || !FC.voluto || FC.id || FC.collegando) return;
  const noto=fcIdNoto();
  if(noto && SEMPRE.st && SEMPRE.st.collegato && SEMPRE.st.id===noto){ fcStato('collego'); fcCollega({id:noto, nome:fcNomeNoto()||''}); return; }
  FC.trovati=[]; FC.cercaDa=Date.now(); FC.cercando=true;
  fcStato(noto? 'cerco-nota' : 'cerco');
  Promise.resolve(window.tmsBLE.cerca(d=>(noto? d.id===noto : fcPapabile(d)), d=>{ if(noto) fcCollega(d); else fcTrovato(d); }))
    .catch(e=>{ FC.cercando=false; FC.voluto=false; fcStato('errore','errore',(e&&e.message)||String(e)); }); }
function fcTrovato(d){
  if(!FC.cercando || FC.trovati.some(x=>x.id===d.id)) return;
  FC.trovati.push(d); fcRenderTrovati(); }
async function fcCollega(d){
  if(FC.collegando || FC.id || !FC.voluto) return;
  FC.collegando=true; FC.cercando=false; const gen=FC.gen;
  try{ await window.tmsBLE.fermaRicerca(); }catch(e){}
  FC.nome=d.nome||fcNomeNoto()||''; FC.trovati=[]; fcStato('collego');
  try{ await window.tmsBLE.collega(d.id, {onDati:fcDati, onStaccato:fcStaccata}, {servizio:FC_SERV, notifiche:[FC_MISURA]}); }
  catch(e){
    FC.collegando=false;
    if(e && e.motivo==='notifiche'){ FC.voluto=false; fcStato('errore','rifiutata',(e&&e.message)||''); return; }
    if(FC.voluto && gen===FC.gen) setTimeout(()=>{ if(FC.voluto && !FC.id) fcCerca(); }, 2000);
    return; }
  FC.collegando=false;
  if(!FC.voluto || gen!==FC.gen){ try{ Promise.resolve(window.tmsBLE.stacca(d.id)).catch(()=>{}); }catch(e){} return; }
  FC.id=d.id; FC.bpm=null; FC.contatto=null; FC.dalCollegamento=Date.now(); FC.ultimoBuono=0;
  if(natAttiva()) natAggiorna();   /* il servizio della seduta si collega anche lui alla fascia */
  try{ localStorage.setItem(FC_KEY_ID, d.id); if(FC.nome) localStorage.setItem(FC_KEY_NOME, FC.nome); }catch(e){}
  natSempre();
  clearInterval(FC.timer); FC.timer=setInterval(fcTic, 1000);
  fcStato('attesa'); renderFc(); }
function fcStaccata(){
  FC.id=''; FC.bpm=null; clearInterval(FC.timer); FC.timer=null;
  if(FC.voluto){ fcStato('persa'); setTimeout(()=>{ if(FC.voluto && !FC.id && !FC.cercando) fcCerca(); }, 1500); }
  else fcStato('');
  fcAggiornaMenu(); }
/* «Scollega» o app in secondo piano: si ferma tutto (non durante una registrazione) */
function fcScollega(){
  FC.voluto=false; FC.gen++; FC.cercando=false; FC.trovati=[]; clearInterval(FC.timer); FC.timer=null;
  if(window.tmsBLE){ try{ Promise.resolve(window.tmsBLE.fermaRicerca()).catch(()=>{}); }catch(e){}
    if(FC.id){ try{ Promise.resolve(window.tmsBLE.stacca(FC.id)).catch(()=>{}); }catch(e){} } }
  FC.id=''; FC.bpm=null; FC.collegando=false; fcStato(''); fcAggiornaMenu(); }
/* uscendo dalla pagina: se la fascia è collegata resta collegata (il battito si vede nella barra);
   se la si stava ancora cercando, la ricerca si ferma */
function fcLasciaPagina(){ if(FC.cercando && !FC.id && !FC.reg && !SED.s) fcScollega(); }
function fcDimentica(){
  fcScollega();
  try{ localStorage.removeItem(FC_KEY_ID); localStorage.removeItem(FC_KEY_NOME); }catch(e){}
  FC.nome=''; natSempre(); fcAvvia(); }
/* ogni secondo, da collegati: il tempo della registrazione e il battito che non arriva */
function fcTic(){
  if(!FC.id) return;
  const ora=Date.now(), rif=Math.max(FC.ultimoBuono, FC.dalCollegamento);
  if(ora-rif>FC_SILENZIO){ const s=(FC.contatto===false)? 'contatto' : 'silenzio';
    if(FC.stato!==s){ FC.bpm=null; fcStato(s); fcChip(); } }
  fcRenderReg(true); }

/* — registrazione: campioni raccolti in secchielli di 5 secondi — */
/* lo sport del TMS della variante scelta nella disciplina aperta (è il dato che va al PC) */
function fcSportScelto(){ return fcVarDi(fcDiscCorrente())[1]; }
async function fcRegistra(){
  if(FC.reg || FC.chiudi || SED.s || FC.avvio) return;
  const disc=fcDiscCorrente(), v=fcVarDi(disc);
  /* all'aperto: prima il permesso della posizione (Android lo chiede una volta); senza, si registra senza percorso */
  let gps=!!v[2]; GPS.stato='';
  if(gps){ FC.avvio=true; sedZona(); const ok=await gpsPermesso(); FC.avvio=false; if(!ok){ gps=false; GPS.stato='negato'; } }
  if(FC.reg || FC.chiudi || SED.s) return;
  const ora=Date.now();
  FC.reg={inizio:ora, ultimo:ora, picco:0, secchi:{}, hr:[], fix:gps? [] : null, tipo:v[1], disc:disc, variante:v[0], gps:gps? gpsTraccia() : null}; FC.annulla=false;
  FC.bozzaT=0; fcSalvaBozza(true); fcSchermo(true); fcTicReg(true);
  renderFc(); fcAggiornaMenu(); natAggiorna();
  if(FC.reg && FC.reg.gps) gpsAvvia(); }
function fcCampione(ora, bpm){
  const r=FC.reg, k=Math.floor((ora-r.inizio)/1000/FC_PASSO); if(k<0) return;
  const s=r.secchi[k]||(r.secchi[k]=[0,0]); s[0]+=bpm; s[1]++;
  if(Array.isArray(r.hr)) r.hr[Math.floor((ora-r.inizio)/1000)]=bpm;   /* il grezzo: un battito al secondo */
  if(bpm>r.picco) r.picco=bpm; r.ultimo=ora;
  fcSalvaBozza(false); }
function fcSalvaBozza(subito){
  if(!FC.reg) return; const ora=Date.now();
  if(!subito && ora-FC.bozzaT<FC_BOZZA_OGNI) return;
  FC.bozzaT=ora; fcScriviKv(fcBozzaKey(), {reg:FC.reg, nome:FC.nome}); }
/* ── DATI GREZZI DELLE SEDUTE (APK 1.10.0; regola di Marco: «tutti i dati vengono salvati come tali e non come risultato
      di calcoli»). Si conservano il battito al secondo e i punti GPS così come arrivano; FC media e picco, traccia ogni 5 s,
      distanza, dislivello, tempo in movimento, parziali e percorso si CALCOLANO quando la seduta si carica (fcDaGrezzo) e si
      attaccano alla seduta in memoria come proprietà NON enumerabili: JSON.stringify non le vede, quindi non finiscono né
      nella memoria del telefono né al PC (che li ricalcola lui, 06c-sedute-grezze.js, con lo stesso codice).
      Grezzo di una seduta cardio, voce sua «tms-fc-g-<profilo>|<id>»: {hr: base64, un byte per secondo dall'inizio (0 =
      niente), fix: [[ms dall'inizio, lat×1e6, lon×1e6, quota dm, precisione dm, velocità cm/s, pressione Pa]…] (null = niente)}.
      Le sedute coi pesi tengono il loro hr (base64) dentro la voce, sono piccole. Le sedute di prima (≤ 1.9.0) hanno solo i
      valori calcolati allora e restano come sono. ── */
const FC_CALCOLATI=['fcMedia','fcPicco','fc','fcPasso','distanza','quota','discesa','tempoMov','parziali','percorso','migliori'];
function fcGrezzoKey(id){ return 'tms-fc-g-'+fcSlug()+'|'+id; }
function fcFix(r, p){ if(!r || !Array.isArray(r.fix)) return; const t=+p[0]; if(!(t>0)) return;
  const R=(v,k)=>(v==null || v==='' || !isFinite(+v))? null : Math.round(+v*k);
  r.fix.push([t-r.inizio, R(p[1],1e6), R(p[2],1e6), R(p[3],10), R(p[4],10), R(p[5],100), R(p[6],100)]); }
function fcHrB64(hr){ const n=(hr||[]).length, u=new Uint8Array(n); for(let i=0;i<n;i++){ const v=+hr[i]; u[i]=(v>=25 && v<=250)? v : 0; } return zpB64(u); }
function fcHrDa64(s){ try{ const b=atob(String(s||'')), u=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return u; }catch(e){ return new Uint8Array(0); } }
/* i valori di una seduta dal suo grezzo: battito a 5 s, media e picco; il GPS ripassato punto per punto come in diretta */
function fcDaGrezzo(s, g){
  const out={}, hr=fcHrDa64(g && g.hr), n=hr.length;
  if(n){ const fc=[]; let somma=0, c=0, picco=0;
    for(let k=0;k*FC_PASSO<n;k++){ let a=0, b=0;
      for(let j=k*FC_PASSO;j<Math.min(n, (k+1)*FC_PASSO);j++) if(hr[j]){ a+=hr[j]; b++; if(hr[j]>picco) picco=hr[j]; }
      if(b){ const v=Math.round(a/b); fc.push(v); somma+=v; c++; } else fc.push(null); }
    while(fc.length && fc[fc.length-1]==null) fc.pop();
    out.fc=fc; out.fcPasso=FC_PASSO; out.fcMedia=c? Math.round(somma/c) : null; out.fcPicco=picco||null; }
  if(g && Array.isArray(g.fix) && g.fix.length){ const tr=gpsTraccia(), ini=+s.inizio||0, disc=s.disc||fcDiscDi(s), D=(v,k)=>v==null? null : v/k;
    g.fix.forEach(f=>{ if(Array.isArray(f)) gpsPunto(tr, [ini+f[0], D(f[1],1e6), D(f[2],1e6), D(f[3],10), D(f[4],10), D(f[5],100), D(f[6],100)], disc, false); });
    Object.assign(out, gpsRiassunto(tr, ini)); }
  if(!(out.distanza>0) && +(s&&s.distanzaScritta)>0) out.distanza=+s.distanzaScritta;   /* senza GPS: quella letta sul display */
  return out; }
/* SECONDI E DISTANZA DAL DISPLAY (05/12/2026, Marco: «Sì, fallo»). La seduta tiene anche i secondi del cronometro
   (durataSec, misura) accanto ai minuti; dove serve il tempo preciso (leghe della corsa e del vogatore) si usano quelli,
   se tornano coi minuti. Le sedute al chiuso (vogatore, tapis roulant, cyclette, piscina…) non hanno il GPS: alla fine si
   può scrivere la distanza letta sul display della macchina (distanzaScritta, km: un dato scritto, non calcolato). Per
   vogatore, piscina e skierg un numero da 100 in su è in metri (i loro display contano i metri). */
const FC_SENZA_KM=['Ellittica','Salto della corda','HIIT'], FC_KM_METRI=['Vogatore','Nuoto','Sci di fondo'];
function fcMinuti(s){ const d=+(s&&s.durata)||0, ds=Math.round(+(s&&s.durataSec)); return (ds>0 && Math.max(1, Math.round(ds/60))===Math.round(d))? ds/60 : d; }
function fcKm(s){ return +(s&&s.distanza) || +(s&&s.distanzaScritta) || 0; }
function fcChiediKm(c){ return !!c && !(+c.distanza>0) && !FC_SENZA_KM.includes(fcDiscDi(c)); }
function fcKmLetti(v, disc){ let n=parseFloat(String(v==null? '' : v).replace(',', '.')); if(!(n>0)) return 0;
  if(n>=100 && FC_KM_METRI.includes(disc)) n/=1000;
  return n<=1000? Math.round(n*1000)/1000 : 0; }
/* i valori calcolati attaccati alla seduta in memoria, invisibili a JSON.stringify */
function fcAttacca(s, v){ FC_CALCOLATI.forEach(k=>{ if(v && v[k]!==undefined) Object.defineProperty(s, k, {value:v[k], enumerable:false, writable:true, configurable:true}); }); return s; }
/* la seduta da una registrazione: durata, FC media (dei secchielli con dati), picco, traccia ogni 5 s */
function fcComponi(r, fine, nome){
  const n=Math.max(0, Math.ceil((fine-r.inizio)/1000/FC_PASSO)), fc=[]; let s=0, c=0;
  for(let k=0;k<n;k++){ const x=r.secchi&&r.secchi[k];
    if(x && x[1]){ const v=Math.round(x[0]/x[1]); fc.push(v); s+=v; c++; } else fc.push(null); }
  while(fc.length && fc[fc.length-1]==null) fc.pop();
  const d=new Date(r.inizio);
  const out={data:dataLoc(d), ora:oraLoc(d), durataSec:Math.max(0, Math.round((fine-r.inizio)/1000)),
    fcMedia:c? Math.round(s/c) : null, fcPicco:r.picco||null, fc:fc, passo:FC_PASSO, dispositivo:nome||'', tipo:r.tipo||'',
    disc:r.disc||'', variante:r.variante||''};
  if(r.gps) Object.assign(out, gpsRiassunto(r.gps, r.inizio));
  /* il grezzo va con la seduta; i valori si rifanno dal grezzo, come li rifarà il PC */
  if(Array.isArray(r.hr) || Array.isArray(r.fix)){ out.inizio=r.inizio; out.hr=fcHrB64(r.hr||[]); if(Array.isArray(r.fix)) out.fix=r.fix.slice();
    const v=fcDaGrezzo({inizio:r.inizio, disc:r.disc, tipo:r.tipo}, {hr:out.hr, fix:out.fix});
    if(r.hr && r.hr.some(x=>x>0)){ out.fc=v.fc; out.fcMedia=v.fcMedia; out.fcPicco=v.fcPicco; }
    if(out.fix) ['distanza','quota','discesa','tempoMov','parziali','percorso','migliori'].forEach(k=>{ if(v[k]!==undefined) out[k]=v[k]; else delete out[k]; }); }
  return out; }
async function fcFine(){
  const r=FC.reg; if(!r) return;
  const fine=Date.now();
  await natRecupera();   /* i battiti presi dal servizio a schermo spento entrano prima di chiudere */
  if(r.gps) await gpsLeggi();   /* e le ultime posizioni del GPS */
  if(FC.reg!==r) return;
  FC.reg=null; FC.chiudi=fcComponi(r, fine, FC.nome||sedutaNome()); FC.scarta=false; FC.rpe=null; gpsFerma(); fcTicReg(false);
  fcScriviKv(fcBozzaKey(), {chiudi:FC.chiudi}); fcSchermo(false);
  renderFc(); fcAggiornaMenu(); natAggiorna(); }
async function fcSalvaSeduta(){
  const c=FC.chiudi; if(!c) return;
  azioneSegna();
  const tipo=c.tipo||fcSportScelto();
  FC.sport=tipo; try{ localStorage.setItem('tms-fc-sport', tipo); }catch(e){}
  const s={id:c.data+'T'+c.ora+'|fc', data:c.data, ora:c.ora, tipo:tipo, durata:Math.max(1, Math.round(c.durataSec/60)),
    durataSec:Math.max(1, Math.round(c.durataSec)), rpe:(FC.rpe==null? '' : +FC.rpe), dispositivo:c.dispositivo||''};
  if(c.disc) s.disc=c.disc; if(c.variante) s.variante=c.variante;
  const km=fcChiediKm(c)? fcKmLetti(FC.km, fcDiscDi(c)) : 0; if(km) s.distanzaScritta=km;   /* letta sul display della macchina */
  if(c.hr!=null || c.fix){
    /* dalla 1.10.0: il grezzo nella sua voce, i valori calcolati solo in memoria */
    s.inizio=c.inizio; s.grezzo=1;
    if(!SEDUTE_FC.some(x=>x.id===s.id)) await fcScriviKv(fcGrezzoKey(s.id), {hr:c.hr||'', fix:c.fix||[]});
    fcAttacca(s, fcDaGrezzo(s, {hr:c.hr, fix:c.fix})); }
  else { Object.assign(s, {fcMedia:c.fcMedia, fcPicco:c.fcPicco, fc:c.fc, fcPasso:c.passo});
    ['distanza','quota','discesa','tempoMov','percorso','parziali'].forEach(k=>{ if(c[k]!=null) s[k]=c[k]; });
    if(km && !(+s.distanza>0)) fcAttacca(s, {distanza:km}); }
  const legheCorsa=(corsaSeduta(s) || vogaSeduta(s))? corsaLegheOra() : null;   /* le leghe della corsa e del vogatore prima di questa seduta */
  if(!SEDUTE_FC.some(x=>x.id===s.id)) SEDUTE_FC.push(s);
  FC.chiudi=null; FC.scarta=false; FC.rpe=null; FC.km='';
  await fcSalva(); await fcScriviKv(fcBozzaKey(), null);
  try{ if(navigator.vibrate) navigator.vibrate(80); }catch(e){}
  renderFc(); fcAggiornaMenu(); colPresto();
  if(legheCorsa) corsaFesta(legheCorsa, s.id); }
/* «annulla registrazione»: avviata per sbaglio, non si salva niente */
async function fcAnnullaReg(){ if(!FC.reg) return; FC.reg=null; FC.annulla=false; fcSchermo(false); gpsFerma(); fcTicReg(false);
  await fcScriviKv(fcBozzaKey(), null); renderFc(); fcAggiornaMenu(); natAggiorna(); }
/* «Collega la fascia» (pagina Cardio, zona della seduta): quella ricordata si cerca subito, altrimenti si sceglie in Impostazioni */
function fcCollegaDa(){ if(!window.tmsBLE) return; if(fcIdNoto()){ fcAvvia(); return; } colApri('sens'); fcAvvia(); }
async function fcScartaSeduta(){ FC.chiudi=null; FC.scarta=false; FC.rpe=null; FC.km=''; await fcScriviKv(fcBozzaKey(), null); renderFc(); fcAggiornaMenu(); }
/* schermo acceso durante la registrazione (se il telefono lo permette): con lo schermo spento Android
   può fermare la pagina e il battito di quei minuti mancherebbe */
function fcSchermo(on){
  try{ if(FC.lock){ FC.lock.release(); FC.lock=null; } }catch(e){}
  if(!on) return;
  try{ if(navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(l=>{ if(FC.reg) FC.lock=l; else { try{ l.release(); }catch(e){} } }).catch(()=>{}); }catch(e){} }
/* app in secondo piano / di nuovo davanti */
function fcVisibilita(nascosta){
  if(nascosta){ try{ salLiveFerma(); }catch(e){}   /* i passi in diretta solo con la Salute davanti */
    if(!FC.reg && !SED.s && (FC.id || FC.cercando || FC.collegando)){ FC.riprendi=true; fcScollega(); } return; }
  try{ if($('sal') && !$('sal').hidden) setTimeout(()=>{ if(!$('sal').hidden) salLiveAvvia(); }, 600); }catch(e){}
  if(SED.s){ sedControlla(); sedZona(); }
  natRecupera().then(n=>{ if(n){ try{ renderFc(); sedZona(); }catch(e){} } });
  if(FC.reg && FC.reg.gps) gpsLeggi().then(()=>{ try{ fcAggiornaGps(); gpsDisegna(); }catch(e){} });
  if(FC.reg) fcSchermo(true);
  if(FC.riprendi){ FC.riprendi=false; fcAvvia(); } }

/* — pagina — */
const FC_ERR={
  permesso:'Senza il permesso «Dispositivi nelle vicinanze» l’app non può parlare con la fascia. Tocca «Riprova» e poi «Consenti».',
  spento:'Il Bluetooth del telefono è spento: accendilo e tocca «Riprova».',
  posizione:'Su questo telefono, per cercare la fascia, Android vuole la Posizione accesa: accendila e tocca «Riprova». L’app non la usa e non la salva.',
  rifiutata:'La fascia si collega ma non lascia leggere il battito senza un abbinamento. Con un Amazfit Helio Strap: in Zepp accendi «Heart Rate Push», poi chiudi Zepp e tocca «Riprova». Se ancora non va, per quel bracciale serve il collegamento con la sua chiave, che arriverà in una versione successiva.',
  errore:'Il Bluetooth non risponde.'};
function fcStato(s, motivo, msg){
  FC.stato=s;
  if(s==='errore' && motivo!==undefined){ FC.motivo=motivo||'errore'; FC.msg=msg||''; }
  const st=$('fc-stato'), so=$('fc-sotto'), rp=$('fc-riprova');
  if(st){
    let a='', b='';
    const nn=FC.nome||fcNomeNoto(), nome=nn? '«'+nn+'»' : tt('la fascia');
    if(s==='preparo') a=tt('Preparo il Bluetooth…');
    else if(s==='cerco'){ a=tt('Indossa la fascia (o il bracciale): cerco i dispositivi vicini…');
      b=tt('Tocca la tua quando compare qui sotto.'); }
    else if(s==='cerco-nota'){ a=tt('Cerco')+' '+nome+'…';
      if(Date.now()-FC.cercaDa>20000) b=tt('Non la trovo ancora. Indossala: molte fasce si accendono solo a contatto con la pelle. Se sul telefono c’è l’app del produttore, chiudila: la fascia accetta un collegamento alla volta.'); }
    else if(s==='collego') a=tt('Mi collego a')+' '+nome+'…';
    else if(s==='attesa') a=tt('Collegata a')+' '+nome+': '+tt('aspetto il battito…');
    else if(s==='collegata') a=tt('Collegata a')+' '+nome;
    else if(s==='contatto'){ a=tt('Non sento il contatto con la pelle.'); b=tt('Inumidisci gli elettrodi e stringi la fascia sotto il petto (o il bracciale sul braccio).'); }
    else if(s==='silenzio'){ a=tt('Collegata, ma il battito non arriva.');
      b=tt('Stringi la fascia o il bracciale sulla pelle. Con un Amazfit Helio Strap: in Zepp accendi «Heart Rate Push» e chiudi Zepp. Se continua, per quel bracciale serve il collegamento con la sua chiave, che arriverà in una versione successiva.'); }
    else if(s==='persa'){ a=tt('Collegamento perso: riprovo…'); if(FC.reg) b=tt('La registrazione continua: i secondi senza battito restano vuoti.'); }
    else if(s==='errore'){ a=tt(FC_ERR[FC.motivo]||FC_ERR.errore); if(FC.motivo==='errore' && FC.msg) b=String(FC.msg); }
    else a=fcIdNoto()? tt('Fascia scollegata.') : '';
    st.textContent=a; if(so) so.textContent=b;
    const cn=$('fc-conn');
    if(cn){ const libera=(s==='' || s==='errore') && !FC.id;
      cn.innerHTML=!window.tmsBLE? '' : '<div class="bil-stato">'+esc(libera && s===''? tt('Nessuna fascia collegata.') : a)+'</div>'+
        (libera? '<button type="button" class="btn-lite" id="fc-collega">'+ico('cuore')+'<span>'+esc(tt('Collega la fascia'))+'</span></button>' : '');
      const bc=$('fc-collega'); if(bc) bc.onclick=()=>fcCollegaDa(); } }
  if(rp) rp.hidden=!(s==='errore' || s==='');
  const rt=$('fc-riprova-t'); if(rt) rt.textContent=tt(s==='errore'? 'Riprova' : 'Collega');
  fcMostraBattito(); fcRenderTrovati(); fcChip();
  const sc=$('fc-scollega'); if(sc) sc.hidden=!(FC.id && !FC.reg);
  const fp=$('fc-pill'); if(fp){ fp.textContent=FC.id? tt('collegata') : fcIdNoto()? (FC.nome||fcNomeNoto()||tt('ricordata')) : ''; fp.classList.toggle('si', !!FC.id); }
  impTendina('fc-imp', !!FC.id);
  sedZonaFc();
}
function fcMostraBattito(){
  const el=$('fc-bpm'), zz=$('fc-zona'), zb=$('fc-zone'); if(!el) return;
  const v=(FC.id && FC.bpm)? FC.bpm : null, z=v? fcZona(v) : null;
  el.innerHTML=v? esc(String(v))+' <small>bpm</small>' : '—';
  el.className='fc-bpm'+(z? ' z'+z.n : '');
  if(zz) zz.textContent=z? (z.n? tt(FC_ZONE[z.n-1][1])+' · '+tt(FC_ZONE[z.n-1][2]) : tt('Sotto la zona 1'))+' · '+z.pct+' % '+tt('della FC max') : '';
  if(zb) zb.innerHTML=fcMaxScheda()? FC_ZONE.map((x,k)=>'<i class="z'+(k+1)+(z&&z.n===k+1?' on':'')+'"></i>').join('') : ''; }
function fcRenderTrovati(){
  const box=$('fc-trovati'); if(!box) return;
  if(!(FC.cercando && FC.stato==='cerco')){ box.innerHTML=''; return; }
  box.innerHTML=FC.trovati.length? FC.trovati.map((d,i)=>'<button type="button" class="fc-disp" data-fcd="'+i+'">'+ico('cuore')+
      '<span><b>'+esc(d.nome||tt('Senza nome'))+'</b><small>'+esc(d.id)+'</small></span></button>').join('')
    : (Date.now()-FC.cercaDa>20000? '<div class="fine">'+tt('Non trovo ancora nulla. Indossa la fascia: molte si accendono solo a contatto con la pelle. Se sul telefono c’è l’app del produttore, chiudila.')+'</div>' : '');
  box.querySelectorAll('[data-fcd]').forEach(b=>{ b.onclick=()=>{ const d=FC.trovati[+b.getAttribute('data-fcd')]; if(d) fcCollega(d); }; }); }
const fcDur=sec=>{ sec=Math.max(0,Math.round(sec)); const h=Math.floor(sec/3600), m=Math.floor(sec%3600/60), s=sec%60, z=n=>String(n).padStart(2,'0');
  return (h? h+':'+z(m) : m)+':'+z(s); };
function fcMediaReg(r){ let s=0, c=0; Object.keys(r.secchi).forEach(k=>{ const x=r.secchi[k]; if(x[1]){ s+=x[0]/x[1]; c++; } }); return c? Math.round(s/c) : null; }
