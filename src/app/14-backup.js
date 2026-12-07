/* ════ BACKUP / RIPRISTINO ════
   Dal 26/11/2026 il backup è il file .tmsb (14c-backup-tmsb.js): tutto quello che c'è nella cartella dei dati,
   foto e video personali compresi. Qui restano il ripristino dei VECCHI backup .json (con le foto come data-URI
   nel «backup completo» di allora), il backup automatico di ogni settimana, la copia di sicurezza prima di un
   ripristino e la copia nella cartella scelta: tutti fatti col .tmsb. */
async function fotoScriviDataUri(pd, nome, dataUri){
  const m=String(dataUri||'').match(/^data:[^;]*;base64,(.+)$/);
  if(!m) return false;
  const bin=atob(m[1]); const bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
  const fd=await pd.getDirectoryHandle('foto',{create:true});
  const fh=await fd.getFileHandle(String(nome),{create:true});
  const wr=await fh.createWritable(); await wr.write(bytes); await wr.close();
  return true;
}
/* ── QUALI COPIE SI TENGONO (26/11/2026): le ultime AUTOBK_MAX settimanali PIÙ la più vecchia di ogni mese
      (la prima copia di quel mese fra quelle presenti) per gli ultimi AUTOBK_MESI mesi, quello di oggi compreso.
      Così, se ci si accorge tardi di un errore, c'è ancora una copia buona di qualche mese fa. Non si fanno
      copie in più: si sceglie solo quali tenere. Vale per backup_automatici/ e per la cartella fuori dal PC
      (non per le copie di sicurezza «prima del ripristino», che hanno la loro regola). Funzione pura:
      prende nomi di file o date (anche oggetti {file,data} dell'indice) e torna due sottoinsiemi
      dell'elenco, nell'ordine dato: «tieni» (tutte quelle da tenere) e «mensili» (quelle tenute SOLO perché
      sono la copia del mese). Quello che non ha una data riconoscibile si tiene: non si cancella ciò che
      non si capisce. ── */
const AUTOBK_DIR='backup_automatici', AUTOBK_MAX=5, AUTOBK_GIORNI=7, AUTOBK_MESI=12;
function bkDataDi(v){
  const s=typeof v==='string'? v : String((v&&(v.data||v.file))||'');
  const m=s.match(/(\d{4})-(\d\d)-(\d\d)/); return m? m[0] : ''; }
function bkDaTenere(nomiODate, oggi){
  const elenco=Array.isArray(nomiODate)? nomiODate : [];
  const og=typeof oggi==='string'? oggi.slice(0,10) : new Date(oggi||Date.now()).toISOString().slice(0,10);
  const meseNum=d=>(+d.slice(0,4))*12+(+d.slice(5,7))-1, primoMese=meseNum(og)-(AUTOBK_MESI-1);
  const nome=v=>typeof v==='string'? v : String((v&&v.file)||'');
  const conData=elenco.map((v,i)=>({v,i,d:bkDataDi(v)})).filter(x=>x.d)
    .sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:(nome(a.v)<nome(b.v)?-1:nome(a.v)>nome(b.v)?1:a.i-b.i));
  const ultime=new Set(conData.slice(Math.max(0, conData.length-AUTOBK_MAX)).map(x=>x.i));
  const delMese=new Set(), visti=new Set();
  conData.forEach(x=>{ const m=meseNum(x.d); if(m<primoMese || visti.has(m)) return; visti.add(m); delMese.add(x.i); });
  const tieni=[], mensili=[];
  elenco.forEach((v,i)=>{ const d=bkDataDi(v);
    if(!d || ultime.has(i) || delMese.has(i)) tieni.push(v);
    if(d && delMese.has(i) && !ultime.has(i)) mensili.push(v); });
  return {tieni, mensili}; }
/* l'ora di adesso per i backup (le prove la spostano avanti per simulare le settimane) */
function bkAdesso(){ return new Date(); }
/* ── backup AUTOMATICO (P-backup, v1.0.72): uno snapshot a settimana in
      TMS_Dati/backup_automatici/, si tengono quelli che dice bkDaTenere.
      Niente listing di directory nel ponte: l'elenco vive in indice.json. ── */
async function backupAutomaticoSeServe(){
  try{
    if(!dataDir) return false;
    const dir=await dataDir.getDirectoryHandle(AUTOBK_DIR,{create:true});
    let indice=null; try{ indice=await readJson(dir,'indice.json'); }catch(e){}
    if(!indice||!Array.isArray(indice.list)) indice={list:[]};
    const oggi=bkAdesso().toISOString().slice(0,10);
    const ultimo=indice.list.length?indice.list[indice.list.length-1]:null;
    if(ultimo && ultimo.data && (Date.parse(oggi)-Date.parse(ultimo.data)) < AUTOBK_GIORNI*86400000) return false;
    const nomeFile='TMS-auto-'+oggi+'.tmsb';
    /* a deposito (27/11/2026): i file grandi una volta sola in backup_automatici/deposito (14c-backup-tmsb.js) */
    const dep=await bkDepLocale(), r=await bkCostruisciDeposito(dep, nomeFile);
    await bkScriviBin(dir, nomeFile, r.bytes);
    indice.list=indice.list.filter(x=>x&&x.file!==nomeFile);
    indice.list.push({file:nomeFile,data:oggi});
    const tieni=bkDaTenere(indice.list, oggi).tieni;
    for(const vecchio of indice.list.filter(x=>!tieni.includes(x))){ try{ await dir.removeEntry(vecchio.file); }catch(e){} }
    indice.list=tieni;
    await writeJson(dir,'indice.json',indice);
    await bkDepPulisci(dep, r.ind, tieni.map(x=>x.file).concat((indice.sicurezza||[]).map(x=>x.file)));
    return true;
  }catch(e){ logErrore('backupAutomatico', e); return false; }
}
/* ── COPIA DI SICUREZZA prima di un ripristino (2026-11-11) ───────────────────────
   Il ripristino sostituisce TUTTI i profili con quelli del file: scegliendo il file
   sbagliato (o uno vecchio) non c'era modo di tornare indietro. Ora, un attimo prima,
   l'app fotografa lo stato attuale in backup_automatici/ e lo elenca fra i backup
   ripristinabili. Si tengono le ultime SICUR_MAX, a parte dalle copie settimanali. */
const SICUR_MAX=3;
async function salvaCopiaDiSicurezza(){
  if(!dataDir||scrittureBloccate) return null;
  const dir=await dataDir.getDirectoryHandle(AUTOBK_DIR,{create:true});
  let indice=null; try{ indice=await readJson(dir,'indice.json'); }catch(e){}
  if(!indice||!Array.isArray(indice.list)) indice={list:[]};
  if(!Array.isArray(indice.sicurezza)) indice.sicurezza=[];
  const ora=new Date().toISOString();
  const nomeFile='TMS-prima-del-ripristino-'+ora.slice(0,19).replace(/[:T]/g,'-')+'.tmsb';
  const dep=await bkDepLocale(), r=await bkCostruisciDeposito(dep, nomeFile);   /* a deposito, come i settimanali */
  await bkScriviBin(dir, nomeFile, r.bytes);
  indice.sicurezza.push({file:nomeFile,data:ora.slice(0,10),ora:ora.slice(11,16)});
  while(indice.sicurezza.length>SICUR_MAX){ const v=indice.sicurezza.shift(); try{ await dir.removeEntry(v.file); }catch(e){} }
  await writeJson(dir,'indice.json',indice);
  await bkDepPulisci(dep, r.ind, (indice.list||[]).map(x=>x.file).concat(indice.sicurezza.map(x=>x.file)));
  return nomeFile;
}
/* ── COPIA FUORI DAL PC (25/11/2026, richiesta di Marco): lo storico di tutti i clienti vive solo su questo
      PC, e i backup automatici stanno nella stessa cartella dei dati. Una volta a settimana il backup
      completo (foto comprese) va anche in una cartella scelta da Marco — dentro OneDrive, Google Drive,
      MEGA o su una chiavetta — così sopravvive anche se il PC si rompe. La cartella la sceglie il selettore
      di Windows attraverso il ponte window.tmsScambio di electron/main.js: il percorso lo tiene main.js
      (userData/scambio.json), la pagina chiede solo nomi di file, le scritture restano chiuse lì dentro
      (solo .json e .tmsb, scrittura atomica). Fra le copie col nostro nome (anche i vecchi .json) si tengono quelle
      che dice bkDaTenere; gli altri file della cartella non si toccano. Il percorso vale solo se è stato
      scelto da qui (`scelta`): una cartella rimasta dal vecchio scambio con Google Drive non si usa da sola.
      Lo stato in localStorage (tms-bk-esterno): scelta, sceltaIl (quando è stata scelta la cartella),
      ultima (data e ora dell'ultima copia RIUSCITA) e file, errore/tentato (l'ultimo tentativo andato male).
      Se da BKEST_AVVISO_GIORNI giorni non ne riesce una, il tab Profilo lo dice (copiaFuoriRiquadro). ── */
const BKEST_KEY='tms-bk-esterno', BKEST_NOME=/^TMS-backup-\d{4}-\d\d-\d\d\.(json|tmsb)$/, BKEST_AVVISO_GIORNI=14;
let _bkEstCartella='', _bkEstIn=false;
function bkEstStato(){ try{ return JSON.parse(localStorage.getItem(BKEST_KEY)||'{}')||{}; }catch(e){ return {}; } }
function bkEstSalva(o){ try{ localStorage.setItem(BKEST_KEY, JSON.stringify(o)); }catch(e){} }
function bkEstDisponibile(){ return !!(window.tmsScambio && typeof window.tmsScambio.scegli==='function'); }
async function bkEstCartella(){
  _bkEstCartella='';
  if(!bkEstDisponibile() || !bkEstStato().scelta) return '';
  try{ _bkEstCartella=String(await window.tmsScambio.cartella()||''); }catch(e){ _bkEstCartella=''; }
  return _bkEstCartella; }
async function bkEstScegli(){
  if(!bkEstDisponibile()) return '';
  const c=String(await window.tmsScambio.scegli()||'');
  if(c){ const s=bkEstStato(); s.scelta=true; s.sceltaIl=bkAdesso().toISOString(); delete s.errore; delete s.tentato; bkEstSalva(s); }
  return await bkEstCartella(); }
/* da quando la copia fuori dal PC non riesce: l'ultima riuscita, o (se non ce n'è mai stata una) il giorno della
   scelta. Torna null se va tutto bene o se non c'è una cartella; altrimenti {dal, mai, motivo}. */
function bkEstRitardo(){
  if(!bkEstDisponibile()) return null;
  const st=bkEstStato(); if(!st.scelta) return null;
  const dal=String(st.ultima||st.sceltaIl||''); if(!dal) return null;
  const ms=Date.parse(dal); if(!isFinite(ms) || bkAdesso().getTime()-ms <= BKEST_AVVISO_GIORNI*86400000) return null;
  const motivo=st.errore && String(st.tentato||'')>=dal? String(st.errore) : '';
  return {dal, mai:!st.ultima, motivo}; }
async function bkEstTogli(){
  if(bkEstDisponibile()){ try{ await window.tmsScambio.scollega(); }catch(e){} }
  bkEstSalva({}); _bkEstCartella=''; }
/* la copia: una a settimana (forza=true: adesso). Torna true se l'ha scritta. */
async function bkEstCopia(forza){
  if(_bkEstIn || !bkEstDisponibile() || !dataDir) return false;
  const st=bkEstStato(), adesso=bkAdesso(), oggi=adesso.toISOString().slice(0,10);
  if(!st.scelta) return false;
  if(!st.ultima && !st.sceltaIl){ st.sceltaIl=adesso.toISOString(); bkEstSalva(st); }   /* cartella scelta prima che si segnasse il giorno */
  if(!forza && st.ultima && (Date.parse(oggi)-Date.parse(String(st.ultima).slice(0,10))) < AUTOBK_GIORNI*86400000) return false;
  const fallita=motivo=>{ const s=bkEstStato(); s.errore=motivo; s.tentato=bkAdesso().toISOString(); bkEstSalva(s); return false; };
  if(!(await bkEstCartella())) return fallita(t('il TMS non trova più la cartella scelta'));
  _bkEstIn=true;
  try{
    const nome='TMS-backup-'+oggi+'.tmsb';
    /* a deposito (27/11/2026): i file grandi una volta sola in <cartella>/deposito, il .tmsb porta il resto e l'elenco */
    const dep=bkDepEsterno(), r=await bkCostruisciDeposito(dep, nome);
    await window.tmsScambio.scrivi(nome, r.bytes);
    try{ const nostri=((await window.tmsScambio.elenca(''))||[]).filter(n=>BKEST_NOME.test(n)), tieni=bkDaTenere(nostri, oggi).tieni;
      for(const v of nostri.filter(n=>!tieni.includes(n))) await window.tmsScambio.togli(v);
      await bkDepPulisci(dep, r.ind, tieni); }
    catch(e){ logErrore('backupEsterno/rotazione', e); }
    bkEstSalva({scelta:true, sceltaIl:st.sceltaIl, ultima:bkAdesso().toISOString(), file:nome});
    { const r=document.getElementById('prof-copia-ko'); if(r) r.remove(); }   /* l'avviso nel tab Profilo non serve più */
    return true;
  }catch(e){
    logErrore('backupEsterno', e);
    return fallita(String((e&&e.message)||e));
  }finally{ _bkEstIn=false; }
}
function bkEstTestoStato(){
  const st=bkEstStato(), q=d=>{ try{ return new Date(d).toLocaleString(LANG==='en'?'en-GB':'it-IT',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}); }catch(e){ return String(d); } };
  if(_bkEstIn) return t('Copia in corso…');
  if(st.errore && (!st.ultima || String(st.tentato||'')>=String(st.ultima))) return t('L’ultima copia non è riuscita')+' ('+esc(st.errore)+'): '+t('riprovo al prossimo avvio. Se la cartella è su un disco esterno, collegalo.');
  if(st.ultima) return t('Ultima copia:')+' '+esc(q(st.ultima))+' · <span class="mono">'+esc(st.file||'')+'</span>';
  return t('Ancora nessuna copia.'); }
function bkSezioneImpostazioni(){
  if(!bkEstDisponibile()) return '';
  const c=_bkEstCartella;
  return `<div class="imp-sez" id="imp-bk"><h4>${t('Copia dei backup')}</h4>
    <div class="lat-nota" style="margin:0 0 8px">${t('Ogni settimana il TMS fa un backup completo di tutti i profili, foto comprese. Scegli una cartella fuori da questo PC, per esempio dentro OneDrive, Google Drive o MEGA, o su una chiavetta: lì ne va una copia, così lo storico dei clienti resta al sicuro anche se il PC si rompe. Si tengono le ultime cinque copie e, per un anno, la prima di ogni mese. Le foto e gli altri file grandi stanno una volta sola nella sottocartella «deposito», che serve a tutte le copie: non toglierla.')}</div>
    <div class="imp-riga imp-codice"><span>${t('Cartella')}</span><code class="tel-codice imp-bk-percorso" id="imp-bk-cartella">${c? esc(c) : esc(t('nessuna'))}</code>
      <span class="gruppo"><button class="btn btn--sm${c?'':' btn--ember'}" id="imp-bk-scegli">${t(c?'Cambia…':'Scegli…')}</button>${c?`<button class="btn btn--sm" id="imp-bk-ora">${t('Copia adesso')}</button><button class="btn btn--sm" id="imp-bk-togli">${t('Togli')}</button>`:''}</span></div>
    ${c? `<div class="lat-nota" id="imp-bk-stato">${bkEstTestoStato()}</div>
    <div class="lat-nota">${t('La copia non è cifrata: usa una cartella che vedi solo tu. Per riprenderla: tab Profilo › Ripristina, e scegli il file da quella cartella (su un PC nuovo, prima scegli qui la stessa cartella: le foto le prende dal suo deposito).')}</div>` : ''}
  </div>`; }
function bkAgganciaImpostazioni(riapri){
  const su=(id,fn)=>{ const b=document.getElementById(id); if(b) b.onclick=async()=>{ b.disabled=true;
    try{ await fn(b); }catch(e){ logErrore('backupEsterno/impostazioni', e); avviso(String((e&&e.message)||e)); } riapri(); }; };
  su('imp-bk-scegli', async()=>{ if(await bkEstScegli()) await bkEstCopia(true); });
  su('imp-bk-ora', async b=>{ b.textContent=t('Copia in corso…'); await bkEstCopia(true); });
  su('imp-bk-togli', async()=>{ if(await conferma(t('Smetto di copiare i backup in questa cartella? Le copie già fatte restano lì.'))) await bkEstTogli(); });
}
async function listaCopieDiSicurezza(){
  try{ if(!dataDir) return [];
    const dir=await dataDir.getDirectoryHandle(AUTOBK_DIR,{create:false});
    const ind=await readJson(dir,'indice.json');
    return (ind&&Array.isArray(ind.sicurezza))? ind.sicurezza.slice().reverse() : [];
  }catch(e){ return []; }
}
async function listaBackupAutomatici(){
  try{
    if(!dataDir) return [];
    const dir=await dataDir.getDirectoryHandle(AUTOBK_DIR,{create:false});
    const ind=await readJson(dir,'indice.json');
    if(!ind||!Array.isArray(ind.list)) return [];
    const mensili=bkDaTenere(ind.list, bkAdesso()).mensili;   /* le copie tenute come «copia del mese» si distinguono */
    return ind.list.map(x=>mensili.includes(x)? Object.assign({}, x, {mensile:true}) : x).reverse();
  }catch(e){ return []; }
}
async function ripristinaBackupAutomatico(nomeFile){
  try{
    const dir=await dataDir.getDirectoryHandle(AUTOBK_DIR,{create:false});
    const fh=await dir.getFileHandle(String(nomeFile),{create:false}), f=await fh.getFile();
    if(/\.tmsb$/i.test(String(nomeFile))) await backupApri(new Uint8Array(await f.arrayBuffer())); else await restoreDataJson(f);
  }catch(e){ avviso(t('Backup automatico non leggibile:')+' '+e.message); logErrore('ripristinoAuto', e); }
}

/* ── aggiornamenti con l'interfaccia dell'app (v1.0.73): il wrapper manda gli eventi
      dell'updater via window.tmsUpdate, qui si mostrano i modali in stile pergamena ── */
function modalAggiornamento(d){
  const nota=String((d&&d.note)||'').trim();
  modal(`<h3>${d&&d.maggiore?t('Aggiornamento MAGGIORE'):t('Aggiornamento disponibile')}</h3>
   <div class="callout ${d&&d.maggiore?'callout--ember':'callout--info'}"><div>${t('È pronta la versione')} <b>v${esc(d.versione)}</b> <span class="muted">(${t('hai la v')}${esc(d.attuale)})</span>. ${d&&d.locale? t('L’installatore è nella cartella <b>release</b> del progetto. Confermando, l’app salva, si chiude, installa la nuova versione e si riapre da sola (serve qualche secondo).') : t('Confermando, il download prosegue in background: vedrai la <b>percentuale nel titolo</b> della finestra e sulla taskbar.')}</div></div>
   ${nota?`<div class="sec">${t('Novità di questa versione')}</div>
   <div style="max-height:240px;overflow:auto;white-space:pre-wrap;font-size:12.5px;line-height:1.55;color:var(--ink-2);border:1px solid var(--border);border-radius:var(--r-sm);padding:10px 12px;background:var(--paper-2)">${esc(nota)}</div>`:''}
   <div class="modal__actions"><button class="btn" id="upd-dopo">${t('Più tardi')}</button><button class="btn btn--ember" id="upd-vai">${d&&d.locale? ico('ricarica')+t('Installa e riavvia') : ico('scarica')+t('Scarica e installa')}</button></div>`);
  { const b=document.getElementById('upd-vai'); if(b) b.onclick=()=>{ closeModal(); try{ window.tmsUpdate.rispondi('scarica'); }catch(e){} }; }
  { const b=document.getElementById('upd-dopo'); if(b) b.onclick=()=>{ closeModal(); try{ window.tmsUpdate.rispondi('dopo'); }catch(e){} }; }
  { const m=document.getElementById('modal'); if(m) m.style.maxWidth='620px'; }
}
function modalRiavvio(d){
  modal(`<h3>${t('Aggiornamento pronto')}</h3>
   <div class="callout callout--info"><div>${t('La versione')} <b>v${esc(d.versione)}</b> ${t('è scaricata e pronta. Vuoi <b>riavviare ora</b> per installarla? Altrimenti si installa da sola alla prossima chiusura.')}</div></div>
   <div class="modal__actions"><button class="btn" id="upd-rdopo">${t('Più tardi')}</button><button class="btn btn--ember" id="upd-riavvia">${ico('ricarica')}${t('Riavvia ora')}</button></div>`);
  { const b=document.getElementById('upd-riavvia'); if(b) b.onclick=()=>{ try{ window.tmsUpdate.rispondi('riavvia'); }catch(e){} }; }
  { const b=document.getElementById('upd-rdopo'); if(b) b.onclick=()=>{ closeModal(); try{ window.tmsUpdate.rispondi('dopo'); }catch(e){} }; }
}

/* log errori interni: modale di consultazione (5 click sulla scritta «TMS» in alto) */
function mostraLogErrori(){
  const righe=LOG_ERRORI.slice().reverse().map(v=>v.t+'  ['+v.dove+']  '+v.msg).join('\n');
  modal(`<h3>${t('Log errori interni')} <span class="pill">${LOG_ERRORI.length} ${t('voci')}</span></h3>
   <div class="muted" style="font-size:12px;margin-bottom:6px">${t('Diagnostica per l\'assistenza: se qualcosa non funziona, copia questo testo e invialo insieme alla segnalazione.')}</div>
   <textarea readonly style="width:100%;min-height:260px;font-family:var(--font-mono);font-size:11px">${esc(righe)||t('Nessun errore registrato in questa sessione.')}</textarea>
   <div class="modal__actions"><button class="btn" id="log-copia">${ico('appunti','p')}${t('Copia')}</button><button class="btn" onclick="closeModal()">${t('Chiudi')}</button></div>`);
  const c=document.getElementById('log-copia');
  if(c) c.onclick=()=>{ try{ navigator.clipboard.writeText(righe); c.textContent=t('Copiato'); }catch(e){} };
}
/* «Ripristina»: il backup completo .tmsb (14c-backup-tmsb.js), oppure un vecchio backup .json */
async function restoreData(file){
  const nome=String((file&&file.name)||'');
  if(file && typeof file.arrayBuffer==='function' && !/\.json$/i.test(nome)){
    const b=new Uint8Array(await file.arrayBuffer());
    if(b.length>4 && b[0]===0x50 && b[1]===0x4b) return backupApri(b); }
  return restoreDataJson(file); }
async function restoreDataJson(file){
  let snap; try{ snap=JSON.parse(await file.text()); }catch(e){ avviso(t('File non leggibile.')); logErrore('ripristino', e); return; }
  if(!snap||snap._tms!=='backup'||!snap.profiles){ avviso(t('Questo non è un backup TMS valido.')); return; }
  const np=Object.keys(snap.profiles).length;
  if(!await conferma(t('Ripristinare il backup del')+' '+String(snap.date||'').slice(0,10)+'?\n'+t('Sostituirà i dati attuali (')+np+' '+t('profili).'))) return;
  /* prima di sostituire: fotografia dello stato attuale (se è leggibile) */
  try{ await salvaCopiaDiSicurezza(); }catch(e){ logErrore('copiaDiSicurezza', e); }
  clearTimeout(saveTimer); pendingSaves.clear();
  sbloccaScritture();   /* un ripristino è il modo per uscire dal blocco «dati illeggibili» */
  profili=(snap.profili&&snap.profili.length)?snap.profili:Object.keys(snap.profiles).map(s=>({slug:s,nome:s,creato:''}));
  if(snap.esercizi&&snap.esercizi.length) DOC.esercizi=snap.esercizi; rebuildEs();
  if(Array.isArray(snap.ricette)) DOC.ricette=snap.ricette;   /* i backup di prima delle ricette condivise non le toccano */
  if(Array.isArray(snap.palestre)) DOC.palestre=snap.palestre.map(pulisciPalestraCoach).filter(Boolean);   /* idem le palestre (P1) */
  if(Array.isArray(snap.modelli)) DOC.modelli=snap.modelli.map(pulisciModello).filter(Boolean);   /* e i modelli del coach */
  if(snap.coach && typeof snap.coach==='object') DOC.coach=pulisciCoach(snap.coach);   /* e il tuo profilo (un backup di prima lo lascia com'è) */
  activeProfile=(profili[0]&&profili[0].slug)||PROFILO_DEMO.slug;
  applyProfileData(snap.profiles[activeProfile]||blankDOC());
  let fotoRipristinate=0;
  if(dataDir){
    for(const slug of Object.keys(snap.profiles)){
      const pd=await dataDir.getDirectoryHandle(slug,{create:true}); const d=snap.profiles[slug]||blankDOC();
      await writeJson(pd,FILES.scheda,d.scheda||{settimanale:[],mensile:[]});
      await writeJson(pd,FILES.storico,d.storico||[]);
      await writeJson(pd,FILES.corpo,corpoFile(d));
      await writeJson(pd,FILES.alimentazione,d.alimentazione||{bulk:[],mant:[],cut:[]});
      /* backup completo: rimette anche le immagini nella cartella foto/ del profilo */
      const ff=d.fotoFiles||{};
      for(const nome of Object.keys(ff)){
        try{ if(await fotoScriviDataUri(pd, nome, ff[nome])) fotoRipristinate++; }
        catch(e){ logErrore('ripristinoFoto:'+nome, e); }
      }
    }
    await writeJson(dataDir,FILES.esercizi,DOC.esercizi);
    await writeJson(dataDir,FILES.ricette,DOC.ricette||[]);
    await writeJson(dataDir,FILES.palestre,DOC.palestre||[]);
    await writeJson(dataDir,FILES.modelli,DOC.modelli||[]);
    await writeJson(dataDir,FILES.coach,coach());
    await writeJson(dataDir,FILES.profili,{list:profili,active:activeProfile});
    profileDir=await dataDir.getDirectoryHandle(activeProfile,{create:true});
  } else {
    const data={}; Object.keys(snap.profiles).forEach(s=>data[s]=snap.profiles[s]);
    try{ localStorage.setItem(CACHE_KEY,JSON.stringify({esercizi:DOC.esercizi,ricette:DOC.ricette||[],profili:profili,active:activeProfile,data:data})); }catch(e){}
  }
  saveCache(); avviso(t('Backup ripristinato (')+np+' '+t('profili).')+(fotoRipristinate?' '+fotoRipristinate+' '+t('foto rimesse al loro posto.'):'')); renderAll(); showTab('profilo');
}

