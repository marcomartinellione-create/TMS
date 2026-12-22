/* ── SEMPRE COLLEGATO (APK 1.8.1, 27/11/2026; Marco: «quando chiudo l'app si scollega, deve rimanere SEMPRE
      connesso»). Interruttore «Tieni sempre collegato» in Impostazioni › Sensori, ACCESO di serie
      (localStorage 'tms-sempre' = '0' solo se spento). Con un bracciale (chiave salvata e bracciale già trovato) o
      una fascia salvati, la pagina passa al servizio Android (window.tmsSeduta.sempre) quale dispositivo tenere:
      il servizio resta acceso anche ad app chiusa, riparte all'accensione del telefono, si ricollega da solo e, con
      la chiave, ogni 30 minuti fa sincronizzare sonno e dati del giorno (TmsSedutaService.java).
      Il PONTE (window.tmsPonte): quando il servizio tiene già il bracciale, la pagina gli parla attraverso il
      servizio (scrivi, leggi, notifiche) invece di aprire un secondo collegamento; un bracciale collegato di
      solito non si fa più trovare nelle ricerche. Lo definisce nativo.js (pagina dell'app, plugin TmsSeduta)
      oppure, qui sotto, la PAGINA INVISIBILE del servizio (window.TmsServizio, ad app chiusa): quella pagina
      scarica il bracciale, manda gli eventi al PC attraverso l'hub e dice al servizio che ha finito. ── */
const SEMPRE_KEY='tms-sempre';
const SEMPRE={st:null};
function sempreVoluto(){ try{ return localStorage.getItem(SEMPRE_KEY)!=='0'; }catch(e){ return true; } }
/* cosa tenere collegato: il bracciale con la chiave (se è già stato trovato una volta), altrimenti la fascia */
function sempreDispositivo(){
  let zid=''; try{ zid=localStorage.getItem(ZP_KEY_ID)||''; }catch(e){}
  if(ZP.chiave && zid) return {dispositivo:zid, nome:ZP.nome||'', tipo:'bracciale', chiave:true};
  const f=fcIdNoto(), n=fcNomeNoto()||'';
  if(f) return {dispositivo:f, nome:n, tipo:ZP_NOMI.test(n)? 'bracciale' : 'fascia', chiave:false};
  return null; }
function natSempre(){
  const ts=window.tmsSeduta; if(!ts || !ts.sempre) return;
  const d=sempreDispositivo(), on=sempreVoluto() && !!d;
  const o=on? Object.assign({attivo:true, lingua:LANGP, batteria:ZP.batteria!=null? ZP.batteria : -1}, d) : {attivo:false};
  try{ Promise.resolve(ts.sempre(o)).catch(()=>{}); }catch(e){}
  if(on) natBatteria(true);
  sempreRender(); }
/* all'apertura e al ritorno nell'app: «Scollega» toccato nella notifica spegne anche l'interruttore */
async function natSempreAvvio(){
  const ts=window.tmsSeduta; if(!ts || !ts.stato) return;
  let r=null; try{ r=await ts.stato(); }catch(e){}
  if(r && r.spentoDaNotifica){ try{ localStorage.setItem(SEMPRE_KEY, '0'); }catch(e){} }
  if(r) SEMPRE.st=r;
  natSempre();
  /* il test del battito provvisorio (1.25.2 e 1.25.3) non c'è più: via i suoi dati e, se una sua prova era rimasta aperta,
     il servizio che aveva avviato */
  try{ const p=JSON.parse(localStorage.getItem('fc-prova')||'null'); if(p && p.t0>0 && !natAttiva()) Promise.resolve(ts.ferma()).catch(()=>{});
    ['fc-test', 'fc-test-log', 'fc-prova'].forEach(k=>localStorage.removeItem(k)); }catch(e){} }
window.tmsSempreStato=function(st){ SEMPRE.st=st||null; sempreRender(); try{ salAggiornaMenu(); renderSal(); }catch(e){} if(!FC.id && (SED.s || FC.reg)){ try{ sedZona(); }catch(e){} } };
function sempreRender(){
  notifAggiorna();
  const box=$('sempre-box'); if(!box) return;
  box.hidden=!(window.tmsSeduta && window.tmsSeduta.sempre) || !(dispVuole('zepp') || dispVuole('battito'));
  const on=sempreVoluto(), d=sempreDispositivo(), st=SEMPRE.st||{};
  const cb=$('sempre-on'); if(cb) cb.checked=on;
  const ok=!!(on && d && st.collegato);
  const pill=$('sempre-pill'); if(pill){ pill.textContent=!on? tt('spento') : !d? '' : ok? tt('collegato') : tt('in ricerca'); pill.classList.toggle('si', ok); }
  const s=$('sempre-stato'); if(!s) return;
  let a='';
  if(!on) a=tt('Spento: il bracciale si collega solo con l’app aperta.');
  else if(!d) a=tt('Collega prima la fascia o salva la chiave del bracciale: poi resta collegato da solo.');
  else if(st.bluetooth===false) a=tt('Bluetooth spento: si ricollega quando lo riaccendi.');
  else if(ok){ const pz=[d.tipo==='fascia'? tt('Fascia collegata') : tt('Bracciale collegato')];
    if(st.bpm>0) pz.push('♥ '+st.bpm);
    if(st.batteria>=0) pz.push(tt('batteria')+' '+st.batteria+' %');
    if(st.ultimaSinc>0) pz.push(tt('sincronizzato alle')+' '+oraLoc(new Date(st.ultimaSinc)).slice(0,5));
    a=pz.join(' · '); }
  else if(st.attivo) a=tt('In ricerca: si ricollega da solo quando torna vicino.');
  s.textContent=a; }
/* il trasporto del bracciale per zpApri: attraverso il servizio se lo tiene già, altrimenti il Bluetooth diretto */
let ZP_PONTE_CB=null;
function zpBlePonte(P, st){
  return {ponte:true,
    prepara:async()=>({ok:true}),
    cerca:async(filtro, trovato)=>{ const d={id:st.id, nome:st.nome||'', servizi:['fee0']}; if(filtro(d)) setTimeout(()=>trovato(d), 0); },
    fermaRicerca:async()=>{},
    collega:async(id, cb, opz)=>{ ZP_PONTE_CB=cb; P.ascolta((car, b)=>{ const k=ZP_PONTE_CB; if(k && k.onDati) k.onDati(car, b); });
      try{ await P.notifiche(opz.servizio, opz.notifiche, true); }
      catch(e){ ZP_PONTE_CB=null; const x=new Error('notifiche'); x.motivo='notifiche'; throw x; } },
    scrivi:(id, car, b, serv)=>P.scrivi(serv, car, b),
    leggi:(id, serv, car)=>P.leggi(serv, car),
    stacca:async()=>{ ZP_PONTE_CB=null; try{ await P.notifiche(ZP_FEE0, [ZP_IN, ZP_OUT, ZP_DATI], false); }catch(e){} } }; }
async function zpBle(){
  const P=window.tmsPonte;
  if(P){ let st=null; try{ st=await P.stato(); }catch(e){}
    if(st && st.collegato && st.id && st.tipo==='bracciale'){
      let noto=''; try{ noto=localStorage.getItem(ZP_KEY_ID)||''; }catch(e){}
      if(!noto || noto===st.id) return zpBlePonte(P, st); } }
  return window.tmsBLE || null; }
function zpHaBle(){ return !!(window.tmsBLE || window.tmsPonte); }
/* una sincronizzazione alla volta fra la pagina dell'app e quella invisibile del servizio (stessi dati) */
const ZP_LOCK='tms-zp-lock';
function zpLockPreso(){ try{ const t=+localStorage.getItem(ZP_LOCK)||0; return Date.now()-t<5*60000; }catch(e){ return false; } }
function zpLock(on){ try{ if(on) localStorage.setItem(ZP_LOCK, String(Date.now())); else localStorage.removeItem(ZP_LOCK); }catch(e){} }
/* sono passati 30 minuti (evento «sincronizza» del servizio, app viva anche in secondo piano): scarica, manda, rispondi */
async function zpSincEManda(){
  const e=await zpSincronizza(false);
  if(e && colPuo()){ for(let k=0;k<150 && COL.inCorso;k++) await new Promise(r=>setTimeout(r, 100)); await colGiro(); }
  return e; }
window.tmsSincServizio=async function(){
  let e=null; try{ e=await zpSincEManda(); }catch(x){}
  const ts=window.tmsSeduta;
  try{ if(ts && ts.sincFatta) await ts.sincFatta({ok:!!e, batteria:ZP.batteria!=null? ZP.batteria : -1}); }catch(x){} };
/* ── PAGINA INVISIBILE DEL SERVIZIO (window.TmsServizio, interfaccia Java di TmsSedutaService): niente Capacitor,
      il bracciale si raggiunge solo attraverso il servizio. Risposte con tmsPonteEsito(id, ok, valore), dati con
      tmsPonteDati(caratteristica, valore), valori in esadecimale «00 a2 …». ── */
if(window.TmsServizio){
  const T=window.TmsServizio, attese={}; let n=0, ascolto=null;
  const hex=b=>Array.from(b||[]).map(x=>('0'+((x&255).toString(16))).slice(-2)).join(' ');
  const byte=v=>{ const h=String(v||'').replace(/[^0-9a-f]/gi,''), o=[]; for(let i=0;i+1<h.length;i+=2) o.push(parseInt(h.slice(i,i+2),16)); return o; };
  window.tmsPonteEsito=(id, ok, v)=>{ const a=attese[id]; if(!a) return; delete attese[id]; if(ok) a.ok(byte(v)); else a.no(new Error(String(v||'errore'))); };
  window.tmsPonteDati=(car, v)=>{ if(ascolto) ascolto(String(car||''), byte(v)); };
  const chiedi=o=>new Promise((ok, no)=>{ const id=++n; attese[id]={ok:ok, no:no}; try{ T.richiesta(id, JSON.stringify(o)); }catch(e){ delete attese[id]; no(e); } });
  window.tmsPonte={
    stato:async()=>{ try{ return JSON.parse(T.stato()||'{}'); }catch(e){ return {}; } },
    notifiche:(serv, car, on)=>chiedi({op:'notifiche', servizio:serv, caratteristiche:car, on:!!on}),
    scrivi:(serv, car, b)=>chiedi({op:'scrivi', servizio:serv, caratteristica:car, valore:hex(b)}),
    leggi:(serv, car)=>chiedi({op:'leggi', servizio:serv, caratteristica:car}),
    ascolta:cb=>{ ascolto=cb; } };
}
function servizioFine(e){ try{ window.TmsServizio.fine(JSON.stringify(e||null)); }catch(x){} }
async function servizioGiro(){
  /* i compiti per cui il servizio l'ha aperta (dal 15/12/2026): vibrazioni e/o sincronizzazione; senza elenco solo la sincronizzazione */
  let lista=[]; try{ lista=JSON.parse((window.TmsServizio.compiti && window.TmsServizio.compiti()) || '[]') || []; }catch(x){ lista=[]; }
  if(!Array.isArray(lista) || !lista.length) lista=[{tipo:'sinc'}];
  try{ await vbCompiti(lista); }catch(x){}
  let e=null; if(lista.some(c=>c && c.tipo==='sinc')){ try{ e=await zpSincEManda(); }catch(x){} }
  servizioFine(e); }
/* ── 📳 VIBRAZIONI, SVEGLIE E NOTIFICHE SUL BRACCIALE (15/12/2026, Marco: «dato che l'Helio Strap possiede la possibilità di
      impostare allarmi vediamo se riusciamo a farlo anche noi, allarmi e notifiche dall'app»; poi: «vibrazione automatica solo
      fine recupero, poi mettiamo le sveglie…, le notifiche dalle altre app sceglie la persona», «si può modificare lo stile di
      vibrazione per distinguere le sveglie?»). Protocollo Zepp OS come in Gadgetbridge (ZeppOsFindDeviceService,
      ZeppOsAlarmsService, ZeppOsVibrationPatternsService); l'Helio Strap ha tutti e tre gli endpoint (000f in chiaro, 001a e
      0018 cifrati), non quello delle notifiche con testo (001e): senza schermo una notifica è comunque una vibrazione.
      · VIBRARE: 0x001A «trova il bracciale»: 03 = vibra, 06 = basta. Un colpo = 03, attesa, 06 (Gadgetbridge: 500 ms).
      · SVEGLIE: 0x000F: 09 → 0a numero + {flag, posizione, ora, minuti, ripetizione, 5 byte}; 03 01 flag posizione ora minuti
        ripetizione 00×5 crea o riscrive (→ 04 stato); 05 01 posizione toglie (→ 06 stato). Flag: 04 accesa, 01 intelligente
        (vibra nel sonno leggero prima dell'ora). Ripetizione: lun 1, mar 2, mer 4, gio 8, ven 16, sab 32, dom 64; 0 = una volta.
        Il bracciale tiene 10 sveglie (posizioni 0–9); la fonte vera sono quelle sul bracciale: il telefono ricorda solo
        l'ultima lettura, per mostrarle (dati scritti dalla persona: niente calcoli salvati).
      · VIBRAZIONE DELLE SVEGLIE: 0x0018: 03 tipo (05 = sveglia) personalizzata(1/0) prova(1/0) coppie + {acceso, spento} ms
        int16 LE, al massimo 10 s (→ 04 stato).
      A fine recupero e per le notifiche il bracciale vibra a colpi diversi da quelli della sveglia. Le vibrazioni automatiche
      le fa partire il servizio del «sempre collegato» (TmsSedutaService, compiti): la pagina gli dice l'ora di fine del
      recupero (vibraAlle), il servizio le notifiche delle app scelte (TmsNotificheService); i compiti li esegue vbCompiti, qui
      o nella pagina invisibile. ── */
const VB_KEY='tms-vibra', SV_KEY='tms-sveglie', VB_ATTESA_MAX=60000;
const VB_SCHEMI={recupero:[[350,250],[350,250],[350,0]], notifica:[[600,0]], prova:[[350,250],[350,250],[350,0]]};
const SV_STILI={
  lunga:{it:'Lunga e insistente', en:'Long and insistent', on:[[500,1000],[500,1000],[500,1000],[500,1000],[500,1000],[500,1000]]},
  squilli:{it:'A squilli', en:'Ringing', on:[[300,200],[600,2000],[300,200],[600,2000],[300,200],[600,2000]]},
  impulsi:{it:'A impulsi rapidi', en:'Quick pulses', on:Array.from({length:24}, (x,i)=>(i%6===5)? [150,900] : [150,150])},
  bracciale:{it:'Quella del bracciale', en:'The band’s own', on:null}};
const SV_GIORNI=[['L','M'],['M','T'],['M','W'],['G','T'],['V','F'],['S','S'],['D','S']], SV={stato:'', err:'', nota:''}, NT={st:null, elenco:null, cerca:''};
function vbConf(){ try{ const o=JSON.parse(localStorage.getItem(VB_KEY)||'{}')||{}; return {recupero:o.recupero!==false, stile:SV_STILI[o.stile]? o.stile : 'lunga'}; }catch(e){ return {recupero:true, stile:'lunga'}; } }
function vbSalvaConf(c){ try{ localStorage.setItem(VB_KEY, JSON.stringify(c)); }catch(e){} }
function svLette(){ try{ const o=JSON.parse(localStorage.getItem(SV_KEY)||'null'); if(o && Array.isArray(o.lista)) return o; }catch(e){} return null; }
function svRicorda(lista){ try{ localStorage.setItem(SV_KEY, JSON.stringify({t:Date.now(), lista:lista})); }catch(e){} }
/* — i comandi al bracciale (sessione già aperta) — */
async function zpVibra(S, schema){
  for(const x of (schema||VB_SCHEMI.notifica)){ await zpManda(S, 0x001A, [0x03]); await zpPausa(x[0]); await zpManda(S, 0x001A, [0x06]); if(x[1]) await zpPausa(x[1]); } }
function zpSveglieDecodifica(r){
  if(!r || r[0]!==0x0a || r.length<2) return null; const n=r[1]; if(r.length<2+n*10) return null; const out=[];
  for(let k=0;k<n;k++){ const o=2+k*10, f=r[o]; out.push({pos:r[o+1], on:!!(f&0x04), smart:!!(f&0x01), h:r[o+2], m:r[o+3], rip:r[o+4]&0x7f}); }
  return out.sort((a,b)=>(a.h*60+a.m)-(b.h*60+b.m) || a.pos-b.pos); }
async function zpSveglieLeggi(S){
  await zpManda(S, 0x000F, [0x09]);
  const r=await zpAspetta(S, 0x000F, 6000, p=>p[0]===0x0a);
  zpDiag('sveglie: '+zpHex(r, 22));
  const l=zpSveglieDecodifica(r); if(!l){ const e=new Error('risposta'); e.motivo='risposta'; throw e; } return l; }
async function zpSvegliaScrivi(S, a){
  const f=(a.on? 0x04 : 0)|(a.smart? 0x01 : 0);
  await zpManda(S, 0x000F, [0x03, 0x01, f, a.pos&255, a.h&255, a.m&255, (a.rip||0)&0x7f, 0, 0, 0, 0, 0]);
  const r=await zpAspetta(S, 0x000F, 6000, p=>p[0]===0x04); zpDiag('sveglia scritta: '+zpHex(r, 6)); return r[1]; }
async function zpSvegliaTogli(S, pos){
  await zpManda(S, 0x000F, [0x05, 0x01, pos&255]);
  const r=await zpAspetta(S, 0x000F, 6000, p=>p[0]===0x06); zpDiag('sveglia tolta: '+zpHex(r, 6)); return r[1]; }
async function zpVibrazioneSveglia(S, stile, prova){
  const on=(SV_STILI[stile]||SV_STILI.lunga).on, p=[0x03, 0x05, on? 1 : 0, prova? 1 : 0, on? on.length : 0];
  (on||[]).forEach(x=>{ x.forEach(v=>{ p.push(v&255, (v>>8)&255); }); });
  await zpManda(S, 0x0018, p);
  const r=await zpAspetta(S, 0x0018, 6000, q=>q[0]===0x04); zpDiag('vibrazione delle sveglie: '+zpHex(r, 4)); return r[1]; }
/* — i COMPITI del servizio (vibrazioni): qui, se l'app è viva, o nella pagina invisibile. Quelli scaduti si scartano
     (fine del recupero passata da più di 20 s, notifica di più di un minuto fa) — */
async function vbCompiti(lista){
  const ora=Date.now();
  lista=(Array.isArray(lista)? lista : []).filter(c=>c && c.tipo==='vibra' && ((+c.quando>0)? ora<+c.quando+20000 : ora-(+c.t||ora)<60000));
  if(!lista.length || !zpHaBle() || !ZP.chiave) return false;
  for(let k=0;k<60 && (ZP.inCorso || zpLockPreso());k++) await zpPausa(1000);
  if(ZP.inCorso || zpLockPreso()) return false;
  ZP.inCorso=true; zpLock(true); const prima={stato:ZP.stato, motivo:ZP.motivo}; let c=null, ok=false;
  zpDiagInizia('Vibrazione del bracciale ('+lista.map(x=>x.modo).join(', ')+')');
  try{ c=await zpApri({soloPonte:true});
    for(const x of lista){ const q=+x.quando||0; if(q>Date.now()) await zpPausa(Math.min(VB_ATTESA_MAX, q-Date.now()));
      if(x.modo==='recupero' && !vbRecuperoVale(q)){ zpDiag('recupero chiuso o cambiato: niente vibrazione'); continue; }
      await zpVibra(c.S, VB_SCHEMI[x.modo]||VB_SCHEMI.notifica); }
    ok=true; zpDiag('fatto'); }
  catch(e){ c=c||(e && e.ctx); zpDiag('ERRORE: '+((e && e.motivo) || 'errore')+(e && e.message? ' ('+e.message+')' : '')); zpDiagSalva(); }
  finally{ await zpChiudi(c); ZP.inCorso=false; zpLock(false); ZP.stato=prima.stato; ZP.motivo=prima.motivo; try{ zpRender(); }catch(e){} }
  return ok; }
/* nell'app viva il timer è lì: se nel frattempo è stato chiuso, messo in pausa o spostato, quella fine non vale più
   (nella pagina invisibile il timer non c'è: vale quello che ha programmato il servizio) */
function vbRecuperoVale(q){ if(window.TmsServizio) return true; return !!timerFine && !timerPaused && Math.abs(timerFine-q)<1500; }
window.tmsCompitiServizio=function(lista){
  try{ const ts=window.tmsSeduta; if(ts && ts.compitiPresi) Promise.resolve(ts.compitiPresi()).catch(()=>{}); }catch(e){}
  return vbCompiti(lista).catch(()=>false); };
/* — la fine del recupero al servizio: col timer che corre l'ora di fine, se no niente — */
function vbRecupero(){
  const ts=window.tmsSeduta; if(!ts || !ts.vibraAlle) return;
  try{ if(vbConf().recupero && ZP.chiave && sempreVoluto() && timerFine && !timerPaused) Promise.resolve(ts.vibraAlle({quando:timerFine, modo:'recupero'})).catch(()=>{});
    else Promise.resolve(ts.vibraVia()).catch(()=>{}); }catch(e){} }
/* — operazioni dalle Impostazioni (sveglie, prova): aprono il canale, fanno, chiudono — */
async function svConBracciale(cosa, fn){
  if(!zpHaBle() || !ZP.chiave) return null;
  if(FC.reg || SED.s){ SV.err='occupato'; svRender(); return null; }
  if(ZP.inCorso || zpLockPreso()){ SV.err='inCorso'; svRender(); return null; }
  ZP.inCorso=true; zpLock(true); SV.stato='lavoro'; SV.err=''; SV.nota=''; svRender();
  const prima={stato:ZP.stato, motivo:ZP.motivo}; let c=null, r=null, aperto=false;
  zpDiagInizia(cosa);
  try{ c=await zpApri(); aperto=true; r=await fn(c.S); if(r==null) r=true; zpDiag('fatto'); }
  catch(e){ c=c||(e && e.ctx); r=null; const m=(e && e.motivo) || 'errore';
    SV.err=aperto? m : (ZP_TESTI[m]? 'zp:'+m : 'errore');   /* prima del canale: i testi del collegamento; dopo: quelli delle sveglie */
    zpDiag('ERRORE: '+m+(e && e.message? ' ('+e.message+')' : '')); }
  finally{ await zpChiudi(c); ZP.inCorso=false; zpLock(false); zpDiagSalva(); ZP.stato=prima.stato; ZP.motivo=prima.motivo; SV.stato=''; try{ zpRender(); }catch(e){} svRender(); }
  return r; }
async function svLeggi(){ const l=await svConBracciale('Sveglie: lettura', S=>zpSveglieLeggi(S)); if(Array.isArray(l)){ svRicorda(l); SV.nota='lette'; svRender(); } return l; }
async function svScrivi(a){
  const l=await svConBracciale('Sveglie: scrittura', async S=>{ try{ await zpVibrazioneSveglia(S, vbConf().stile, false); }catch(e){ zpDiag('vibrazione delle sveglie: non accettata'); }
    await zpSvegliaScrivi(S, a); return zpSveglieLeggi(S); });
  if(Array.isArray(l)){ svRicorda(l); SV.nota='salvata'; svRender(); } return l; }
async function svTogli(pos){
  const l=await svConBracciale('Sveglie: togli', async S=>{ await zpSvegliaTogli(S, pos); return zpSveglieLeggi(S); });
  if(Array.isArray(l)){ svRicorda(l); SV.nota='tolta'; svRender(); } return l; }
async function svStile(stile){
  const c=vbConf(); c.stile=SV_STILI[stile]? stile : 'lunga'; vbSalvaConf(c);
  const r=await svConBracciale('Sveglie: vibrazione', S=>zpVibrazioneSveglia(S, c.stile, true)); if(r!=null){ SV.nota='stile'; svRender(); } }
async function vbProva(){ const r=await svConBracciale('Prova della vibrazione', S=>zpVibra(S, VB_SCHEMI.prova)); if(r!=null){ SV.nota='prova'; svRender(); } }
function svGiorniTesto(rip){
  rip=(+rip||0)&0x7f; if(!rip) return tt('una volta'); if(rip===0x7f) return tt('tutti i giorni'); if(rip===0x1f) return tt('dal lunedì al venerdì'); if(rip===0x60) return tt('sabato e domenica');
  const n=LANGP==='en'? ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'] : ['lun','mar','mer','gio','ven','sab','dom'];
  return n.filter((x,i)=>rip&(1<<i)).join(', '); }
const svOra=a=>String(a.h).padStart(2,'0')+':'+String(a.m).padStart(2,'0');
function svEditor(a){
  const l=(svLette()||{lista:[]}).lista, usate=new Set(l.map(x=>x.pos));
  let pos=a? a.pos : -1; if(pos<0){ for(let k=0;k<10;k++) if(!usate.has(k)){ pos=k; break; } }
  if(pos<0){ SV.err='piene'; svRender(); return; }
  const x=a? Object.assign({}, a) : {pos:pos, on:true, smart:false, h:7, m:0, rip:0x1f};
  const html='<h3>'+esc(tt(a? 'Sveglia' : 'Nuova sveglia'))+'</h3>'+
    '<input type="time" class="sv-ora-in" id="sv-e-ora" value="'+svOra(x)+'">'+
    '<div class="vb-sez">'+esc(tt('Giorni'))+'</div><div class="sv-giorni">'+SV_GIORNI.map((g,i)=>'<button type="button" class="sv-g'+((x.rip&(1<<i))? ' on' : '')+'" data-g="'+i+'" aria-pressed="'+!!(x.rip&(1<<i))+'">'+esc(LANGP==='en'? g[1] : g[0])+'</button>').join('')+'</div>'+
    '<div class="fine">'+esc(tt('Nessun giorno: suona una volta sola.'))+'</div>'+
    '<label class="col-riga"><input type="checkbox" id="sv-e-smart"'+(x.smart? ' checked' : '')+'><span>'+esc(tt('Sveglia intelligente'))+'</span></label>'+
    '<div class="fine">'+esc(tt('Nella mezz’ora prima dell’ora scelta il bracciale vibra quando sei nel sonno leggero.'))+'</div>'+
    '<label class="col-riga"><input type="checkbox" id="sv-e-on"'+(x.on? ' checked' : '')+'><span>'+esc(tt('Accesa'))+'</span></label>'+
    '<button type="button" class="btn-big" id="sv-e-salva">'+ico('check')+'<span>'+esc(tt('Salva sul bracciale'))+'</span></button>'+
    (a? '<button type="button" class="btn-lite quieto" id="sv-e-togli">'+esc(tt('Togli la sveglia'))+'</button>' : '');
  foglioApri(html, c=>{
    c.querySelectorAll('[data-g]').forEach(b=>{ b.onclick=()=>{ const i=+b.dataset.g; x.rip^=(1<<i); b.classList.toggle('on', !!(x.rip&(1<<i))); b.setAttribute('aria-pressed', String(!!(x.rip&(1<<i)))); }; });
    c.querySelector('#sv-e-salva').onclick=()=>{ const v=String(c.querySelector('#sv-e-ora').value||''), m=v.match(/^(\d\d):(\d\d)/); if(!m) return;
      x.h=+m[1]; x.m=+m[2]; x.smart=c.querySelector('#sv-e-smart').checked; x.on=c.querySelector('#sv-e-on').checked; foglioChiudi(); svScrivi(x); };
    const t=c.querySelector('#sv-e-togli'); if(t) t.onclick=()=>{ foglioChiudi(); svTogli(x.pos); }; }); }
const SV_TESTI={occupato:'Durante una seduta o una registrazione le sveglie non si cambiano: chiudila prima.', inCorso:'Il TMS sta già usando il bracciale: riprova fra un minuto.',
  silenzio:'Il bracciale non ha risposto: forse questo modello non accetta le sveglie dal TMS.', risposta:'Il bracciale ha risposto in un modo che il TMS non conosce.',
  piene:'Il bracciale tiene al massimo 10 sveglie: togline una.', ponte:'Serve il «Sempre collegato».'};
function svRender(){
  const box=$('vb-box'); if(!box) return;
  box.hidden=!(window.tmsSeduta && window.tmsSeduta.vibraAlle) || !ZP.chiave || !dispVuole('zepp');
  if(box.hidden) return;
  const c=vbConf(), sempre=sempreVoluto(), lav=SV.stato==='lavoro';
  const rc=$('vb-recupero'); if(rc) rc.checked=c.recupero;
  const st=$('vb-stato'); if(st) st.textContent=!sempre? tt('Accendi «Tieni sempre collegato» (in Smart band e orologi): le vibrazioni automatiche passano da lì.') : (SV.nota==='prova'? tt('Fatto: il bracciale ha vibrato?') : '');
  const pill=$('vb-pill'); if(pill){ pill.textContent=sempre? tt('attive') : tt('spente'); pill.classList.toggle('si', sempre); }
  const sl=$('sv-stile'); if(sl){ if(!sl.options.length) sl.innerHTML=Object.keys(SV_STILI).map(k=>'<option value="'+k+'">'+esc(SV_STILI[k][LANGP==='en'? 'en' : 'it'])+'</option>').join(''); sl.value=c.stile; sl.disabled=lav; }
  const L=svLette(), ls=$('sv-lista');
  if(ls) ls.innerHTML=!L? '<div class="fine">'+esc(tt('Tocca «Leggi le sveglie dal bracciale» per vedere quelle che ha già.'))+'</div>'
    : !L.lista.length? '<div class="fine">'+esc(tt('Nessuna sveglia sul bracciale.'))+'</div>'
    : L.lista.map(a=>'<div class="sv-riga'+(a.on? '' : ' spenta')+'"><span class="sv-ora">'+svOra(a)+'</span><span class="sv-dett">'+esc(svGiorniTesto(a.rip))+(a.smart? ' · '+esc(tt('intelligente')) : '')+(a.on? '' : ' · '+esc(tt('spenta')))+'</span>'+
      '<button type="button" class="mini" data-sv="'+a.pos+'" aria-label="'+esc(tt('Cambia la sveglia'))+'">'+ico('matita')+'</button></div>').join('');
  if(ls) ls.querySelectorAll('[data-sv]').forEach(b=>{ b.onclick=()=>{ const a=(svLette()||{lista:[]}).lista.find(x=>x.pos===+b.dataset.sv); if(a) svEditor(a); }; });
  const ss=$('sv-stato'); if(ss) ss.textContent=lav? tt('Parlo col bracciale…') : SV.err? tt(/^zp:/.test(SV.err)? ZP_TESTI[SV.err.slice(3)] : (SV_TESTI[SV.err] || ZP_TESTI[SV.err] || ZP_TESTI.errore))
    : SV.nota==='salvata'? tt('Sveglia salvata sul bracciale.') : SV.nota==='tolta'? tt('Sveglia tolta dal bracciale.') : SV.nota==='stile'? tt('Vibrazione delle sveglie cambiata sul bracciale.') : '';
  ['sv-nuova', 'sv-leggi', 'vb-prova'].forEach(id=>{ const b=$(id); if(b) b.disabled=lav; });
  const nv=$('sv-nuova'); if(nv) nv.hidden=!L;
  ntRender(); }
/* — NOTIFICHE DELLE ALTRE APP: l'interruttore, il permesso di Android, le app scelte — */
async function ntStato(){ const ts=window.tmsSeduta; if(!ts || !ts.notificheStato) return null; try{ NT.st=await ts.notificheStato(); }catch(e){ NT.st=null; } ntRender(); return NT.st; }
function ntRender(){
  const st=NT.st, on=$('nt-on'), s=$('nt-stato'), pb=$('nt-permesso'), sb=$('nt-scegli'), t=$('nt-scegli-t'); if(!on) return;
  const app=(st && Array.isArray(st.app))? st.app : [];
  on.checked=!!(st && st.attivo); on.disabled=!st;
  if(pb) pb.hidden=!(st && st.attivo && !st.permesso);
  if(sb) sb.hidden=!(st && st.attivo);
  if(t) t.textContent=app.length? tt('App scelte:')+' '+app.length : tt('Scegli le app');
  if(s) s.textContent=!st? '' : !st.attivo? '' : !st.permesso? tt('Android deve dare al TMS l’accesso alle notifiche: tocca qui sotto e accendi «TMS Scheda».')
    : !app.length? tt('Nessuna app scelta.') : ''; }
async function ntScegli(attivo, app){ const ts=window.tmsSeduta; if(!ts || !ts.notificheScegli) return;
  try{ await ts.notificheScegli({attivo:!!attivo, app:app||[]}); }catch(e){} await ntStato(); }
async function ntApri(){
  const ts=window.tmsSeduta; if(!ts || !ts.notificheApp) return;
  if(!NT.elenco){ try{ const r=await ts.notificheApp(); NT.elenco=(r && Array.isArray(r.app))? r.app : []; }catch(e){ NT.elenco=[]; } }
  const scelte=new Set((NT.st && NT.st.app) || []);
  const riga=a=>'<label class="col-riga" data-nome="'+esc(String(a.nome||'').toLowerCase())+'"><input type="checkbox" data-pkg="'+esc(a.pkg)+'"'+(scelte.has(a.pkg)? ' checked' : '')+'><span>'+esc(a.nome||a.pkg)+'</span></label>';
  foglioApri('<h3>'+esc(tt('App che fanno vibrare il bracciale'))+'</h3><input type="search" class="col-in vb-in nt-cerca" id="nt-cerca" placeholder="'+esc(tt('Cerca'))+'">'+
    '<div class="nt-elenco">'+(NT.elenco.length? NT.elenco.map(riga).join('') : '<div class="fine">'+esc(tt('Nessuna app trovata.'))+'</div>')+'</div>'+
    '<button type="button" class="btn-big" id="nt-salva">'+ico('check')+'<span>'+esc(tt('Salva'))+'</span></button>', c=>{
    c.querySelector('#nt-cerca').oninput=e=>{ const q=String(e.target.value||'').toLowerCase().trim(); c.querySelectorAll('.nt-elenco [data-nome]').forEach(r=>{ r.hidden=!!q && r.dataset.nome.indexOf(q)<0; }); };
    c.querySelector('#nt-salva').onclick=()=>{ const app=Array.from(c.querySelectorAll('[data-pkg]')).filter(x=>x.checked).map(x=>x.dataset.pkg); foglioChiudi(); ntScegli(true, app); }; }); }
