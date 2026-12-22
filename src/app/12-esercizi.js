/* ════════════════ RENDER: ESERCIZI (reference) ════════════════ */
let exFilt='';
/* ── Sottocategoria: famiglia di movimento (Panca, Affondi, Squat…) per raggruppare il
      catalogo DENTRO il macro gruppo. Derivata dal nome con le regole sotto (prima che
      combacia vince); override manuale per esercizio col campo `sotto` (✎ → Sottocategoria). ── */
/* [categoria, parole nel nome, gruppi muscolari in cui vale]: senza i gruppi «Curl femorale» finiva fra i Curl bicipiti,
   «Crunch incrociato» fra le Croci e «Contrazioni isometriche del petto» fra le Trazioni (22/12/2026). */
const SOTTO_REGOLE=[
  ['Allungamento',          /allungament|stretch/],
  ['Affondi',               /affond|lunge|split squat|step.?up/, ['Gambe']],
  ['Squat',                 /squat|accosciat|pistol/, ['Gambe']],
  ['Stacco',                /stacco|deadlift|good morning/, ['Gambe','Schiena']],
  ['Leg curl / extension',  /leg curl|leg extension|curl femoral/, ['Gambe']],
  ['Polpacci',              /\bcalf\b|polpacc/, ['Gambe']],
  ['Pressa',                /pressa|leg press/, ['Gambe']],
  ['Hip thrust / Glutei',   /hip thrust|hip lift|glute|\bponte\b/, ['Gambe']],
  ['Curl bicipiti',         /\bcurl\b/, ['Braccia']],
  ['Tricipiti',             /tricipit|french press|pushdown|push.?down|skull/, ['Braccia']],
  ['Rematore',              /rematore|\browing\b|\brow\b/, ['Schiena','Spalle']],
  ['Alzate',                /\balzat/, ['Spalle','Pettorali']],
  ['Croci / Fly',           /\bcroci\b|crossover|\bfly\b|pec deck/, ['Pettorali','Spalle','Schiena']],
  ['Panca / Distensioni',   /panca piana|panca inclinata|panca declinata|panca stretta|distension|chest press|floor press|\bbench\b/, ['Pettorali','Braccia']],
  ['Piegamenti / Dip',      /piegament|push.?up|\bdip\b/, ['Pettorali','Braccia','Spalle']],
  ['Lento avanti / Military',/military|lento avanti|overhead|sopra la testa|arnold|shoulder press|distension/, ['Spalle']],
  ['Trazioni',              /\btrazion|pull.?up|chin.?up/, ['Schiena']],
  ['Lat machine / Pulldown',/pulldown|lat machine|pull.?over|lat pull/, ['Schiena','Pettorali']],
  ['Shrug / Trapezi',       /shrug|scrollat/, ['Schiena','Spalle']],
  ['Core / Addome',         /crunch|plank|sit.?up|twist|dragon|hollow|rollout|leg raise|addominal|russian|v.?up|bird dog|mountain climber|hyperextension/, ['Core','Schiena']],
  ['Olimpici / Esplosivi',  /\bclean\b|snatch|jerk|swing|\bjump\b|\bbox\b|burpee|slam|sprint|sled/],
];
function sottoOf(e){
  if(!e) return 'Varie';
  const man=(e.sotto||'').trim(); if(man) return man;
  const n=String(e.nome||'').toLowerCase();
  const g=String(e.macro||e.gruppo||''), noto=GRUPPI.indexOf(g)>=0;   /* un gruppo che non è fra quelli dell'app: valgono tutte le regole */
  if(g==='Braccia' && !/allungament|stretch/.test(n) && !isStretching(e) && (e.muscoli_primari||[]).indexOf('avambracci')>=0) return 'Avambracci / Presa';
  for(const [lab,re,gruppi] of SOTTO_REGOLE){ if((!gruppi || !noto || gruppi.indexOf(g)>=0) && re.test(n)) return lab; }
  /* fallback: la natura dell'esercizio (campo `categoria` del database) */
  const cat=String(e.categoria||'').toLowerCase();
  if(cat==='stretching') return 'Allungamento';
  if(cat==='pliometria'||cat==='sollevamento pesi olimpico') return 'Olimpici / Esplosivi';
  if(cat==='strongman') return 'Strongman';
  if(cat==='cardio') return 'Cardio';
  if(g==='Core') return 'Core / Addome';
  return 'Varie';
}
/* ── EDITOR ESERCIZIO (nuovo / modifica / duplica) ─────────────────────────────
   Vincoli del 2026-09-14, dopo che i 10 esercizi CUSTOM erano nati senza muscoli:
   - il SALVATAGGIO AGGIORNA l'oggetto invece di sostituirlo. Prima «Modifica» + Salva
     senza toccare nulla cancellava sette campi che il form non mostra (muscoli,
     istruzioni, livello, attrezzatura, categoria, id): da v1.1.13 i muscoli governano il
     conteggio del volume, quindi bastava aprire e salvare per mutilare un esercizio.
   - i MUSCOLI si scelgono dai 17 nomi del catalogo (chip a tre stati: primario →
     secondario → nessuno); `target` è derivato da lì, non più scritto a mano.
   - `tipo` da elenco: decide chi entra in Spinta·Trazione (cerca «multi» in testa).
   - `fattore` fra 0 e 2: un 15 al posto di 1,5 gonfierebbe il TL per sempre.
   - sottocategoria libera ma con le esistenti proposte mentre si digita.
   - DUPLICA: copia integrale (muscoli e istruzioni compresi) col nome «… (copia)». */
const TIPI_ESERCIZIO=['Multi-articolare','Isolamento','Stretching','Pliometria','Cardio','Accessorio'];
const MUSCOLI_CATALOGO=Object.keys(MUSCOLO_GRUPPO);   /* i 17 nomi, nell'ordine della mappa */
const FATTORE_MIN=0, FATTORE_MAX=2;
function capitalizza(m){ m=String(m||''); return m? m.charAt(0).toUpperCase()+m.slice(1) : m; }
/* target leggibile a partire dai muscoli: «Pettorali, Spalle, Tricipiti», come nel catalogo */
function targetDaMuscoli(prim, sec){ return [].concat(prim||[], sec||[]).map(capitalizza).join(', '); }
function exEdit(name, opt){
  opt=opt||{};
  name = name? String(name).trim() : '';
  const sorgente = name? (DOC.esercizi.find(e=>String(e.nome).trim()===name)||{}) : {};
  const duplica=!!opt.duplica && !!name;
  /* in duplica si lavora su una COPIA completa: l'originale non si tocca */
  const ex = duplica? Object.assign(JSON.parse(JSON.stringify(sorgente)), {nome:sorgente.nome+' '+t('(copia)'), id:undefined}) : sorgente;
  const isNew=!name || duplica;
  const opts=GRUPPI.map(g=>`<option value="${g}"${(ex.macro||ex.gruppo)===g?' selected':''}>${t(g)}</option>`).join('')
    + ((ex.macro&&!GRUPPI.includes(ex.macro))?`<option selected>${esc(ex.macro)}</option>`:'');
  const tipoAttuale=String(ex.tipo||'').trim();
  const tipiOpts=TIPI_ESERCIZIO.map(x=>`<option value="${x}"${tipoAttuale===x?' selected':''}>${t(x)}</option>`).join('')
    + ((tipoAttuale&&!TIPI_ESERCIZIO.includes(tipoAttuale))?`<option value="${esc(tipoAttuale)}" selected>${esc(tipoAttuale)}</option>`:'');
  /* sottocategorie già esistenti, per il suggerimento mentre si digita */
  const sottoEsist=[...new Set((DOC.esercizi||[]).map(e=>sottoOf(e)).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  const stato={}; (ex.muscoli_primari||[]).forEach(m=>{ stato[normMuscolo(m)]='p'; }); (ex.muscoli_secondari||[]).forEach(m=>{ if(!stato[normMuscolo(m)]) stato[normMuscolo(m)]='s'; });
  const chips=MUSCOLI_CATALOGO.map(m=>`<button type="button" class="mchip${stato[m]==='p'?' is-p':(stato[m]==='s'?' is-s':'')}" data-m="${esc(m)}">${esc(t(capitalizza(m)))}</button>`).join('');
  modal(`<h3>${duplica?t('Duplica esercizio'):(isNew?t('Nuovo esercizio'):t('Modifica esercizio'))}</h3>
    ${duplica?`<div class="muted" style="font-size:12px;margin-bottom:8px">${t('Copia integrale di')} <b>${esc(exName(name))}</b> ${t('— muscoli, istruzioni e video compresi. Cambia quello che serve e salva.')}</div>`:''}
    <div class="field"><label>${t('Nome')}</label><input id="ex-nome" value="${esc(ex.nome||'')}"></div>
    <div class="row">
      <div class="field"><label>${t('Gruppo muscolare')}</label><select id="ex-macro">${opts}</select></div>
      <div class="field"><label>${t('Tipo')}</label><select id="ex-tipo">${tipiOpts}</select></div>
      <div class="field"><label>${t('Fattore TL')} <span class="muted" style="text-transform:none;font-family:var(--font-body)">${t('(0–2; il catalogo va da 0 a 1,05)')}</span></label><input id="ex-fatt" type="number" step="0.05" min="${FATTORE_MIN}" max="${FATTORE_MAX}" value="${ex.fattore??1}"></div>
    </div>
    <div class="field"><label>${t('Muscoli')} <span class="muted" style="text-transform:none;font-family:var(--font-body)">${t('— clicca: primario → secondario → nessuno. I primari valgono una serie piena nel Bilanciamento, i secondari mezza.')}</span></label>
      <div class="mchips" id="ex-muscoli">${chips}</div>
      <div class="muted" id="ex-target-anteprima" style="font-size:11.5px;margin-top:4px"></div></div>
    <div class="field"><label>${t('Sottocategoria')} <span class="muted" style="text-transform:none;font-family:var(--font-body)">${t('— raggruppa nel catalogo (es. Panca, Affondi); vuota = automatica dal nome')}${isNew?'':(': «'+esc(t(sottoOf(Object.assign({},ex,{sotto:''}))))+'»')}</span></label><input id="ex-sotto" list="ex-sotto-list" value="${esc(ex.sotto||'')}" placeholder="${t('automatica')}"><datalist id="ex-sotto-list">${sottoEsist.map(x=>`<option value="${esc(x)}">`).join('')}</datalist></div>
    <div class="field"><label>Video <span class="muted" style="text-transform:none;font-family:var(--font-body)">${t('— nome file in')} <span class="mono">TMS/database/video/</span> ${t('(es. squat.mp4)')}</span></label><input id="ex-video" value="${esc(ex.video||'')}" placeholder="${t('es. squat.mp4')}"></div>
    ${isNew?'':`<div class="field"><label>${t('Video personale')} <span class="muted" style="text-transform:none;font-family:var(--font-body)">${t('— un tuo file al posto del predefinito (in')} <span class="mono">TMS_Dati/video/</span>${t('); si attiva col toggle "Video personali" del tab Esercizi')}</span></label>
      <div class="bar" style="margin:0;align-items:center">
        <span class="pill" id="exv-stato">…</span>
        <label class="btn btn--sm" style="cursor:pointer">${ico('carica')}${t('Carica video personale…')}<input type="file" id="exv-file" accept="video/mp4,video/webm,video/*" style="display:none"></label>
        <button class="btn btn--sm btn--danger" id="exv-del" style="display:none">${ico('x')}${t('Rimuovi personale')}</button>
      </div></div>`}
    <div class="ex-err" id="ex-err" hidden></div>
    <div class="modal__actions">
      ${isNew?'':`<button class="btn btn--danger" id="ex-del">${t('Elimina')}</button><button class="btn" id="ex-dup" title="${t('Crea un nuovo esercizio partendo da questo')}">⧉ ${t('Duplica')}</button><span style="flex:1"></span>`}
      <button class="btn" onclick="closeModal()">${t('Annulla')}</button>
      <button class="btn btn--ember" id="ex-ok">${t('Salva')}</button></div>`);
  const m0=document.getElementById('modal'); if(m0) m0.style.maxWidth='680px';
  /* chip a tre stati + anteprima del target derivato */
  const muscoliScelti=()=>{ const p=[],s=[];
    document.querySelectorAll('#ex-muscoli .mchip').forEach(c=>{ if(c.classList.contains('is-p')) p.push(c.dataset.m); else if(c.classList.contains('is-s')) s.push(c.dataset.m); });
    return {p:p,s:s}; };
  const anteprima=()=>{ const {p,s}=muscoliScelti(); const el=document.getElementById('ex-target-anteprima'); if(!el) return;
    el.innerHTML= (p.length||s.length)? `${t('Target')}: <b>${esc(targetDaMuscoli(p,s))}</b>` : t('Nessun muscolo scelto: serve almeno un primario.'); };
  document.querySelectorAll('#ex-muscoli .mchip').forEach(c=>{ c.onclick=()=>{
    if(c.classList.contains('is-p')){ c.classList.remove('is-p'); c.classList.add('is-s'); }
    else if(c.classList.contains('is-s')){ c.classList.remove('is-s'); }
    else c.classList.add('is-p');
    anteprima(); }; });
  anteprima();
  const errore=msg=>{ const e=document.getElementById('ex-err'); if(!e) return; e.textContent=msg; e.hidden=false; };
  document.getElementById('ex-ok').onclick=()=>{
    const nome=document.getElementById('ex-nome').value.trim();
    if(!nome){ errore(t('Il nome è obbligatorio.')); return; }
    const fatt=parseFloat(document.getElementById('ex-fatt').value);
    if(!isFinite(fatt)||fatt<FATTORE_MIN||fatt>FATTORE_MAX){ errore(t('Fattore TL fuori dai limiti: deve stare fra 0 e 2 (nel catalogo va da 0 a 1,05).')); return; }
    const {p,s}=muscoliScelti();
    if(!p.length){ errore(t('Scegli almeno un muscolo primario: senza, l’esercizio non entra nel Bilanciamento né in Spinta·Trazione.')); return; }
    const macro=document.getElementById('ex-macro').value;
    const campi={nome:nome,macro:macro,gruppo:macro,
      muscoli_primari:p, muscoli_secondari:s, target:targetDaMuscoli(p,s),
      tipo:document.getElementById('ex-tipo').value.trim(), fattore:fatt,
      video:document.getElementById('ex-video').value.trim(),
      sotto:document.getElementById('ex-sotto').value.trim()};
    if(isNew){
      if(DOC.esercizi.some(e=>String(e.nome).trim()===nome)){ errore(t('Esiste già un esercizio con questo nome.')); return; }
      /* un esercizio NUOVO che prende un nome lasciato libero da una rinomina è un altro
         esercizio: quel nome smette di essere un alias del vecchio */
      DOC.esercizi.forEach(e=>{ if(e&&Array.isArray(e.alias)) e.alias=e.alias.filter(a=>String(a).trim()!==nome); });
      /* in duplica si parte dalla copia (istruzioni, livello, attrezzatura…), altrimenti da zero */
      DOC.esercizi.push(Object.assign(duplica?ex:{}, campi, {custom:true}));
    } else {
      const idx=DOC.esercizi.findIndex(e=>String(e.nome).trim()===name);
      if(nome!==name && DOC.esercizi.some(e=>String(e.nome).trim()===nome)){ errore(t('Nome già in uso.')); return; }
      /* AGGIORNA, non sostituire: i campi che il form non mostra restano com'erano */
      if(idx>=0){
        if(nome!==name){
          /* RINOMINA: il vecchio nome diventa un alias e le righe del profilo aperto passano
             subito al nome nuovo (gli altri profili si allineano quando vengono caricati) */
          const vecchi=(DOC.esercizi[idx].alias||[]).concat([name]);
          campi.alias=[...new Set(vecchi.map(a=>String(a).trim()))].filter(a=>a&&a!==nome);
        }
        DOC.esercizi[idx]=Object.assign({}, DOC.esercizi[idx], campi);
      }
    }
    rebuildEs();
    if(!isNew && nome!==name && migrateExNames()){ persist('storico'); persist('scheda'); cruscottoInvalida(); }
    persist('esercizi'); closeModal(); renderEsercizi();
  };
  const dup=document.getElementById('ex-dup');
  if(dup) dup.onclick=()=>{ exEdit(name,{duplica:true}); };
  const del=document.getElementById('ex-del');
  if(del) del.onclick=()=>{ chiediConferma(t('Elimino l’esercizio'), `<b>${esc(exName(name))}</b><br>${t('Sparisce dal catalogo; lo storico resta invariato.')}`,
    ()=>{ DOC.esercizi=DOC.esercizi.filter(e=>String(e.nome).trim()!==name); rebuildEs(); persist('esercizi'); renderEsercizi(); }, {testoOk:t('Elimina')});
    const no=document.getElementById('cc-no'); if(no) no.onclick=()=>exEdit(name); };
  if(!isNew){
    const stato=document.getElementById('exv-stato'), fIn=document.getElementById('exv-file'), bDel=document.getElementById('exv-del');
    const nomeFile=()=>document.getElementById('ex-video').value.trim();
    const aggiorna=async()=>{ if(!stato) return; const f=nomeFile();
      if(!f){ stato.textContent=t('imposta prima il campo Video'); if(bDel) bDel.style.display='none'; return; }
      if(!dataDir){ stato.textContent=t('dati non connessi'); if(bDel) bDel.style.display='none'; return; }
      let ce=false; try{ await videoCustomHandle(f,false); ce=true; }catch(e){}
      stato.textContent= ce? t('personale presente') : t('personale assente');
      if(bDel) bDel.style.display= ce? '' : 'none'; };
    aggiorna();
    if(fIn) fIn.onchange=async()=>{
      const file=fIn.files&&fIn.files[0]; if(!file) return;
      const f=nomeFile();
      if(!f){ avviso(t('Imposta prima il campo Video (nome file, es. squat.mp4): il personale usa lo stesso nome.')); fIn.value=''; return; }
      if(!dataDir){ avviso(t('Connetti i dati prima di caricare un video.')); fIn.value=''; return; }
      try{
        const fh=await videoCustomHandle(f,true);
        const wr=await fh.createWritable(); await wr.write(file); await wr.close();
        if(!videoPersonaliOn() && await conferma(t('Video personale salvato. Vuoi attivare ora i "Video personali"? (Si cambia anche dal tab Esercizi.)'))) setVideoPersonali(true);
      }catch(e){ avviso(t('Errore nel salvataggio del video:')+' '+e.message); logErrore('videoPersonale', e); }
      fIn.value=''; aggiorna(); };
    if(bDel) bDel.onclick=async()=>{
      const f=nomeFile(); if(!f) return;
      if(!await conferma(t('Rimuovere il tuo video personale per questo esercizio? (Il predefinito resta.)'))) return;
      try{ const vd=await videoCustomDir(false); await vd.removeEntry(String(f).replace(/^video\//,'')); }catch(e){}
      aggiorna(); };
  }
}
/* ── Video personali: override dell'utente in TMS_Dati/video/ (stesso nome file del
      catalogo). Col toggle "Video personali" attivo si usa il file dell'utente dove
      esiste, altrimenti il predefinito integrato in database/video/. Su desktop i
      personali finiscono nei dati locali (sopravvivono agli aggiornamenti). ── */
function videoPersonaliOn(){ try{ return localStorage.getItem('tms-video-pers')==='1'; }catch(e){ return false; } }
function setVideoPersonali(on){ try{ localStorage.setItem('tms-video-pers', on?'1':'0'); }catch(e){} }
async function videoCustomDir(create){ if(!dataDir) throw new Error('dati non connessi'); return await dataDir.getDirectoryHandle('video',{create:!!create}); }
async function videoCustomHandle(file,create){ const vd=await videoCustomDir(create); return await vd.getFileHandle(String(file).replace(/^video\//,''),{create:!!create}); }
async function videoSorgente(file){
  const fname=String(file).replace(/^video\//,'');
  if(videoPersonaliOn()){
    try{ return {fh:await videoCustomHandle(fname,false), fonte:'personale'}; }catch(e){ /* nessun personale: predefinito */ }
  }
  const dbdir=await dirHandle.getDirectoryHandle('database',{create:false});
  const vdir=await dbdir.getDirectoryHandle('video',{create:false});
  return {fh:await vdir.getFileHandle(fname,{create:false}), fonte:'predefinito'};
}
let lastVideoUrl=null;
async function playVideo(nome){
  const file=videoOf(nome); if(!file) return;
  if(!dirHandle){ avviso(t('Per vedere i video collega la cartella TMS (i video vanno in TMS/database/video/).')); return; }
  let url=null, fonte='predefinito';
  try{
    const s=await videoSorgente(file); fonte=s.fonte;
    url=URL.createObjectURL(await s.fh.getFile());
  }catch(e){ avviso(t('Video non trovato: TMS/database/video/')+file); return; }
  if(lastVideoUrl){ try{ URL.revokeObjectURL(lastVideoUrl); }catch(e){} } lastVideoUrl=url;
  modal(`<h3 style="margin-bottom:8px">${esc(exName(nome))}${fonte==='personale'?` <span class="pill">${t('video personale')}</span>`:''}</h3>`+
    `<video src="${url}" controls autoplay playsinline style="width:100%;max-height:70vh;border-radius:var(--r-sm);background:#000"></video>`+
    `<div class="modal__actions"><button class="btn" onclick="closeModal()">${t('Chiudi')}</button></div>`);
  const m=document.getElementById('modal'); if(m) m.style.maxWidth='760px';
}
/* ricerca «a parole»: trova se TUTTE le parole digitate compaiono (in qualunque ordine)
   in nome+target+gruppo+sottocategoria, PIÙ il nome inglese originale del catalogo.
   Es. «panca piana bilanciere» trova «Panca piana con bilanciere - presa media», e così
   anche «bench press»: capita di ricordare un esercizio in inglese e non in italiano.
   I RISULTATI restano nella lingua dell'interfaccia: l'inglese serve solo a trovarli.
   Usata sia nel tab Esercizi sia nel picker di Allenamento. */
/* Aggettivi da palestra che in inglese e in italiano non si somigliano: senza questi
   «flat bench» non troverebbe la panca piana, perché il catalogo originale la chiama
   «Barbell Bench Press - Medium Grip» — «flat» non compare da nessuna parte. Ogni parola
   digitata vale se trova sé stessa OPPURE il suo equivalente. Solo termini in cui le due
   lingue divergono: dove la parola è già uguale (squat, curl, press, plank…) non serve. */
const SIN_RICERCA={
  flat:'piana', incline:'inclinat', declined:'declinat', decline:'declinat',
  bench:'panca', barbell:'bilanciere', dumbbell:'manubri', cable:'cav', machine:'macchina',
  seated:'sedut', standing:'in piedi', lying:'sdraiat', kneeling:'ginocchio',
  grip:'presa', close:'stretta', narrow:'stretta', wide:'larga', reverse:'invers',
  overhead:'sopra la testa', behind:'dietro', arm:'braccio', arms:'braccia',
  leg:'gamb', legs:'gamb', chest:'pettoral', back:'schiena', shoulder:'spall',
  shoulders:'spalle', biceps:'bicipiti', triceps:'tricipiti', abs:'addominali',
  calf:'polpacc', calves:'polpacc', glute:'glute', glutes:'glutei',
  hamstring:'ischiocrural', hamstrings:'ischiocrural', quad:'quadricipit', quads:'quadricipit',
  lat:'dorsal', lats:'dorsal', trap:'trapez', traps:'trapez', forearm:'avambracc',
  pull:'trazion', pullup:'trazioni', chinup:'trazioni', deadlift:'stacco', row:'rematore',
  raise:'alzat', raises:'alzat', fly:'croci', flyes:'croci', flies:'croci',
  extension:'estension', shrug:'scrollate', shrugs:'scrollate', lunge:'affond', lunges:'affond',
  hip:'anca'
};
function exMatch(e,q){
  q=String(q||'').trim().toLowerCase(); if(!q) return true;
  const hay=(e.nome+' '+(e.target||'')+' '+(e.macro||e.gruppo||'')+' '+sottoOf(e)+' '+
             (ESEN[e.nome]||'')).toLowerCase();
  return q.split(/\s+/).every(tok=>{
    if(hay.includes(tok)) return true;
    const s=SIN_RICERCA[tok];
    return !!s && hay.includes(s);
  });
}
/* un esercizio è "cardio" se sta nel gruppo Cardio o ha categoria cardio (database):
   serve a tenerlo FUORI dal selettore dei Pesi (le attività cardio vivono nel tab Cardio). */
function isCardio(e){ if(!e) return false;
  return String(e.macro||e.gruppo||'').toLowerCase()==='cardio' || String(e.categoria||'').toLowerCase()==='cardio'; }
/* un esercizio è "stretching/allungamento" (categoria del database): serve a mostrare SOLO
   stretching nel Riscaldamento e a tenerlo FUORI dalla scheda Pesi (dove vanno gli esercizi
   di allenamento). Gli esercizi personalizzati (senza categoria) restano nella scheda. */
function isStretching(e){ if(!e) return false; return String(e.categoria||'').toLowerCase()==='stretching'; }
let exSel='';   /* esercizio mostrato nel pannello a lato del catalogo */
/* ── scheda dell'esercizio (pannello laterale del catalogo): muscoli, dati, come si fa, e
      che cosa ne dice lo storico del profilo aperto (ultima volta, record, progressione) */
function pannelloEsercizio(nome){
  const e=nome? esLookup(nome) : null;
  if(!e){
    const uso={}; (DOC.storico||[]).forEach(r=>{ if(r.esercizio&&esLookup(r.esercizio)) uso[r.esercizio]=(uso[r.esercizio]||0)+1; });
    const top=Object.keys(uso).sort((a,b)=>uso[b]-uso[a]).slice(0,10);
    return `<div class="lat"><h4>${t('Scheda dell’esercizio')}</h4><div class="lat-nota" style="margin:0 0 8px">${t('Clicca una riga del catalogo: qui compaiono muscoli, istruzioni e ciò che dice il tuo storico (ultima volta, record, progressione).')}</div>
      ${top.length?`<div class="lat-num"><span class="muted">${t('I più usati in questo profilo')}</span></div>`+top.map(n=>`<div class="lat-num"><a href="#" data-exvai="${esc(n)}" style="color:var(--ember-2)">${esc(exName(n))}</a><span class="mono muted">${uso[n]}</span></div>`).join(''):''}</div>`;
  }
  const chip=(m,c)=>`<span class="mchip ${c}">${esc(t(capitalizza(normMuscolo(m))))}</span>`;
  const lp=lastPerf(e.nome), rec=realMax(e.nome), prog=exProgression(e.nome);
  const nSett=new Set((DOC.storico||[]).filter(r=>r.esercizio===e.nome).map(r=>+r.scheda)).size;
  const inScheda=elenchiScheda().reduce((a,el)=>a+el.filter(r=>r&&r.esercizio===e.nome).length,0);
  const q=quotaCorpo(e.nome), istr=Array.isArray(e.istruzioni)? e.istruzioni : [];
  return `<div class="lat"><h4 style="font-size:15px">${esc(exName(e.nome))}</h4>
      <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px"><span class="pill">${esc(t(e.macro||e.gruppo||'—'))}</span>${e.tipo?`<span class="pill">${esc(t(e.tipo))}</span>`:''}<span class="pill">${t('Fattore')} ${nf(e.fattore??1,2)}</span>${e.attrezzatura?`<span class="pill">${esc(e.attrezzatura)}</span>`:''}${e.livello?`<span class="pill">${esc(e.livello)}</span>`:''}${q?`<span class="pill">${Math.round(q*100)}% ${t('del peso corporeo')}</span>`:''}${e.custom?`<span class="pill">${t('personalizzato')}</span>`:''}</div>
      <div class="mchips">${(e.muscoli_primari||[]).map(m=>chip(m,'is-p')).join('')}${(e.muscoli_secondari||[]).map(m=>chip(m,'is-s')).join('')}</div>
      <div class="lat-nota">${t('pieno = muscolo primario (una serie intera nel Bilanciamento) · tenue = secondario (mezza)')}</div>
      <div class="bar" style="margin:10px 0 0">${videoOf(e.nome)?`<button class="btn btn--sm" data-exvid="${esc(e.nome)}">${ico('play','p')}${t('Video')}</button>`:''}<button class="btn btn--sm" data-exmod="${esc(e.nome)}">${ico('matita','p')}${t('Modifica')}</button></div></div>
    <div class="lat"><h4>${t('Nel tuo storico')}${spiegaBtn('progressione')}</h4>
      ${nSett? `<div class="lat-num"><span>${t('Settimane in cui l’hai fatto')}</span><b>${nSett}</b></div>
        ${lp?`<div class="lat-num"><span>${t('Ultima volta')} <span class="muted">(${esc(schedaLabel(lp.scheda))})</span></span><b>${nf(lp.peso,1)} kg × ${nf(lp.rip,0)}</b></div>`:''}
        ${rec?`<div class="lat-num"><span>${t('Record')} <span class="muted">(${esc(schedaLabel(rec.scheda))})</span></span><b>${nf(rec.peso,1)} kg × ${nf(rec.rip,0)}</b></div>`:''}
        ${prog.length>1? lineChart([{name:t('1RM stimato'),color:'var(--orange-b)',data:prog.map(p=>({x:schedaLabel(p.scheda),y:p.rm||null}))}],{labels:prog.map(p=>schedaLabel(p.scheda)),h:150,w:400,fs:11}) : ''}`
        : `<div class="lat-nota" style="margin:0">${t('Mai registrato in questo profilo.')}</div>`}
      <div class="lat-num"><span>${t('Righe nelle schede e nei Training Set')}</span><b>${inScheda}</b></div></div>
    ${istr.length?`<div class="lat"><h4>${t('Come si esegue')}</h4><ol class="lat-istr">${istr.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div>`:''}`;
}
function wireExSide(){
  const s=document.getElementById('ex-side'); if(!s) return;
  s.querySelectorAll('[data-exvid]').forEach(b=>b.onclick=()=>playVideo(b.dataset.exvid));
  s.querySelectorAll('[data-exmod]').forEach(b=>b.onclick=()=>exEdit(b.dataset.exmod));
  s.querySelectorAll('[data-exvai]').forEach(a=>a.onclick=ev=>{ ev.preventDefault(); exSel=a.dataset.exvai; s.innerHTML=pannelloEsercizio(exSel); s.scrollTop=0; wireExSide(); });
}
let exSottoAperte={};  /* "macro::sotto" -> true se il menù a tendina è aperto */
function renderEsercizi(){
  const list=EX_BASE.filter(e=>exMatch(e,exFilt));
  const gi=g=>{const i=GRUPPI.indexOf(g); return i<0?99:i;};
  const so=s=>s==='Varie'?'zzz':s.toLowerCase();  /* "Varie" in coda al suo gruppo */
  const sorted=[...list].sort((a,b)=>{ const ga=a.macro||a.gruppo||'',gb=b.macro||b.gruppo||''; return gi(ga)-gi(gb)||ga.localeCompare(gb)||so(sottoOf(a)).localeCompare(so(sottoOf(b)))||String(a.nome).localeCompare(String(b.nome)); });
  /* conteggio esercizi per (gruppo, sottocategoria) */
  const conta={}; sorted.forEach(e=>{ const k=(e.macro||e.gruppo||'Altro')+'::'+sottoOf(e); conta[k]=(conta[k]||0)+1; });
  let body='',lastG=null,lastS=null;
  sorted.forEach(e=>{ const g=e.macro||e.gruppo||'Altro'; if(g!==lastG){lastG=g; lastS=null; body+=`<tr class="day-sep"><td colspan="6">▌ ${esc(t(g))}</td></tr>`;}
    const s=sottoOf(e), key=g+'::'+s, aperta=!!exFilt||!!exSottoAperte[key];  /* la ricerca apre tutto */
    if(s!==lastS){lastS=s; body+=`<tr data-sub="${esc(key)}" style="cursor:pointer" title="${aperta?t('Chiudi'):t('Apri')} ${esc(t(s))}"><td colspan="6" class="l" style="background:var(--paper-2);color:var(--ink-3);font-size:11px;letter-spacing:.4px;text-transform:uppercase;padding:5px 12px;user-select:none">${aperta?'▾':'▸'} ${esc(t(s))} <span style="opacity:.65;text-transform:none;letter-spacing:0">(${conta[key]})</span></td></tr>`;}
    if(!aperta) return;
    body+=`<tr data-exrow="${esc(e.nome)}"${exSel===e.nome?' class="is-sel"':''}><td class="l">${esc(exName(e.nome))}${videoOf(e.nome)?`<button class="vidbtn no-print" data-vid="${esc(e.nome)}" title="${t('Guarda il video')}">${ico('play','p')}</button>`:''}</td><td class="l">${esc(e.target||'')}</td><td>${esc(t(g))}</td><td class="l">${esc(e.tipo||'')}</td><td class="num cell-out">${nf(e.fattore,2)}</td>
      <td class="no-print"><button class="btn btn--sm" data-edit="${esc(e.nome)}" title="${t('modifica')}">${ico('matita','p')}</button></td></tr>`;});
  document.getElementById('panel-esercizi').innerHTML=`
   <div class="bar"><div class="field"><label>${t('Cerca')}</label><input class="search" id="ex-s" value="${esc(exFilt)}" placeholder="${t('nome, muscolo, gruppo…')}"></div>
     <div class="spacer"></div><label class="pill no-print" style="cursor:pointer;display:inline-flex;align-items:center;gap:5px" title="${t('Se attivo, dove hai caricato un tuo video (TMS_Dati/video/) si usa quello al posto del predefinito; dove non c\'è, resta il predefinito')}"><input type="checkbox" id="ex-vid-pers" style="width:auto;flex:0 0 auto"${videoPersonaliOn()?' checked':''}> ${t('Video personali')}</label><button class="btn btn--ember no-print" id="ex-add">${t('＋ Nuovo esercizio')}</button><span class="pill">${list.length} / ${EX_BASE.length}</span></div>
   <div class="pag"><div class="pag__main">
   <div class="tbl-wrap"><table><thead><tr><th class="l">${t('Esercizio')}</th><th class="l">${t('Target muscolare')}</th><th>${t('Gruppo')}</th><th class="l">${t('Tipo')}</th><th>${t('Fattore')}</th><th class="no-print"></th></tr></thead><tbody>${body||`<tr><td colspan="6" class="empty">${t('Catalogo vuoto. Collega la cartella TMS: gli esercizi vengono caricati dal database (esercizi.json).')}</td></tr>`}</tbody></table></div>
   </div><aside class="pag__side no-print" id="ex-side">${pannelloEsercizio(exSel)}</aside></div>`;
  document.getElementById('ex-s').oninput=e=>{ const pos=e.target.selectionStart; exFilt=e.target.value; renderEsercizi();
    const n=document.getElementById('ex-s'); if(n){ n.focus(); try{ n.setSelectionRange(pos,pos); }catch(_){} } };
  { const tv=document.getElementById('ex-vid-pers'); if(tv) tv.onchange=e=>setVideoPersonali(e.target.checked); }
  document.querySelectorAll('#panel-esercizi [data-sub]').forEach(h=>h.onclick=()=>{ if(exFilt)return; const k=h.dataset.sub; exSottoAperte[k]=!exSottoAperte[k]; renderEsercizi(); });
  document.getElementById('ex-add').onclick=()=>exEdit('');
  /* un click sulla riga (non sui suoi bottoni) apre la scheda dell'esercizio nel pannello a lato */
  document.querySelectorAll('#panel-esercizi tr[data-exrow]').forEach(tr=>tr.onclick=ev=>{ if(ev.target.closest('button')) return;
    exSel=tr.dataset.exrow; document.querySelectorAll('#panel-esercizi tr.is-sel').forEach(x=>x.classList.remove('is-sel')); tr.classList.add('is-sel');
    const s=document.getElementById('ex-side'); if(s){ s.innerHTML=pannelloEsercizio(exSel); s.scrollTop=0; wireExSide(); } });
  wireExSide();
  document.querySelectorAll('#panel-esercizi [data-vid]').forEach(b=>b.onclick=()=>playVideo(b.dataset.vid));
  document.querySelectorAll('#panel-esercizi [data-edit]').forEach(b=>b.onclick=()=>exEdit(b.dataset.edit));
}

/* ── Selettore esercizio in sovraimpressione (usato in Allenamento al posto del menù a
      tendina): barra di ricerca + lista per categoria, come nel tab Esercizi. La ricerca
      aggiorna SOLO la lista (l'input resta vivo: niente cursore che salta). onPick riceve
      il nome scelto, oppure '' se si svuota. ── */
/* esercizi usati di recente: prima quelli della scheda corrente, poi lo storico dalle
   settimane più recenti (nomi distinti) — per i «Recenti» in cima al picker. */
function exRecentiNomi(){
  const seen=new Set(), out=[];
  ((DOC.scheda&&DOC.scheda.settimanale)||[]).forEach(r=>{ const n=String((r&&r.esercizio)||'').trim(); if(n&&!seen.has(n)){ seen.add(n); out.push(n); } });
  (DOC.storico||[]).slice().sort((a,b)=>(+b.scheda||0)-(+a.scheda||0)).forEach(r=>{ const n=String((r&&r.esercizio)||'').trim(); if(n&&!seen.has(n)){ seen.add(n); out.push(n); } });
  return out;
}
/* il catalogo diviso per gruppo e sottocategoria, nell'ordine del tab Esercizi; itemHtml disegna la voce
   (lo usano la scelta dell'esercizio e quella delle alternative, 06h-sostituzione.js) */
function expCatalogo(list, itemHtml){
  const gi=g=>{const i=GRUPPI.indexOf(g);return i<0?99:i;};
  const so=s=>s==='Varie'?'zzz':s.toLowerCase();
  const arr=list.slice().sort((a,b)=>{const ga=a.macro||a.gruppo||'',gb=b.macro||b.gruppo||'';return gi(ga)-gi(gb)||ga.localeCompare(gb)||so(sottoOf(a)).localeCompare(so(sottoOf(b)))||String(a.nome).localeCompare(String(b.nome));});
  let html='',lastG=null,lastS=null;
  arr.forEach(e=>{ const g=e.macro||e.gruppo||'Altro';
    if(g!==lastG){lastG=g;lastS=null; html+='<div class="exp-grp">▌ '+esc(t(g))+'</div>';}
    const s=sottoOf(e); if(s!==lastS){lastS=s; html+='<div class="exp-sub">'+esc(t(s))+'</div>';}
    html+=itemHtml(e); });
  return html; }
/* opt.palestra (P1, 01/12/2026): la palestra del set aperto. Se è una palestra del coach (con l'elenco degli attrezzi)
   si vedono solo gli esercizi che ci si fanno; la spunta in cima, tolta, li mostra tutti */
function pickExercise(current, onPick, filtro, opt){
  current=String(current||'').trim(); opt=opt||{};
  /* una palestra con tutti gli attrezzi («Tutto incluso») non filtra niente: niente spunta */
  const pal=(opt.palestra && Array.isArray(opt.palestra.attrezzi) && !palestraCompleta(opt.palestra))? opt.palestra : null; let soloPal=!!pal;
  const ok=e=>(!filtro || filtro(e)) && (!soloPal || palestraHa(pal, e));
  const itemHtml=e=>{ const sel=String(e.nome).trim()===current, fav=!!e.fav;
    return '<div class="exp-it'+(sel?' sel':'')+'" data-nome="'+esc(e.nome)+'">'+
      '<button type="button" class="exp-star'+(fav?' on':'')+'" data-fav="'+esc(e.nome)+'" title="'+(fav?t('togli dai preferiti'):t('aggiungi ai preferiti'))+'">'+ico('stella',fav?'p pieno':'p')+'</button>'+
      '<span style="flex:1">'+(sel?ico('check','p ok')+' ':'')+esc(exName(e.nome))+(e.target?' <span class="muted">· '+esc(e.target)+'</span>':'')+'</span></div>'; };
  const catalogo=list=>expCatalogo(list, itemHtml);
  function righe(q){
    q=(q||'').trim().toLowerCase();
    const all=(DOC.esercizi||[]).filter(ok);
    if(q){ const list=all.filter(e=>exMatch(e,q));
      if(!list.length){ const fuori=soloPal && (DOC.esercizi||[]).some(e=>(!filtro || filtro(e)) && exMatch(e,q));
        return '<div class="muted" style="padding:16px;text-align:center">'+t('Nessun esercizio per «')+esc(q)+'».'+(fuori? ' '+t('Ce ne sono con attrezzi che questa palestra non ha: togli la spunta qui sopra per vederli.') : '')+'</div>'; }
      /* i PREFERITI che corrispondono vanno in cima: cercando «trazioni» il primo
         risultato dev'essere quello che usi davvero, non il primo in ordine di gruppo */
      const fav=list.filter(e=>e.fav).sort((a,b)=>String(a.nome).localeCompare(String(b.nome)));
      const resto=list.filter(e=>!e.fav);
      if(!fav.length) return catalogo(list);
      return '<div class="exp-grp">'+t('Preferiti')+'</div>'+fav.map(itemHtml).join('')+
             (resto.length? catalogo(resto) : ''); }
    /* query vuota: preferiti + recenti in cima, poi tutto il catalogo */
    let html=''; const favSet=new Set();
    const fav=all.filter(e=>e.fav).sort((a,b)=>String(a.nome).localeCompare(String(b.nome)));
    if(fav.length){ html+='<div class="exp-grp">'+t('Preferiti')+'</div>'; fav.forEach(e=>{ favSet.add(e.nome); html+=itemHtml(e); }); }
    const rec=[]; exRecentiNomi().forEach(n=>{ if(rec.length>=10)return; const e=esLookup(n); if(e&&ok(e)&&!favSet.has(n)) rec.push(e); });
    if(rec.length){ html+='<div class="exp-grp">'+t('Recenti')+'</div>'; rec.forEach(e=>html+=itemHtml(e)); }
    return html+catalogo(all);
  }
  modal('<h3>'+t('Scegli esercizio')+'</h3>'+
    '<div class="field" style="margin:6px 0"><input id="exp-q" placeholder="'+t('cerca per nome, muscolo, gruppo…')+'" autocomplete="off" style="width:100%"></div>'+
    (pal? '<label class="optchk exp-pal"><input type="checkbox" id="exp-pal" checked> <span>'+t('Solo gli esercizi che si fanno con gli attrezzi di')+' <b>'+esc(pal.nome||t('questa palestra'))+'</b></span></label>' : '')+
    '<div id="exp-list" style="max-height:52vh;overflow:auto;border:1px solid var(--border);border-radius:var(--r-sm);background:var(--paper-2)">'+righe('')+'</div>'+
    '<div class="modal__actions">'+(current?'<button class="btn btn--danger" id="exp-clear" style="margin-right:auto">'+t('Svuota')+'</button>':'')+'<button class="btn" onclick="closeModal()">'+t('Annulla')+'</button></div>');
  const m=document.getElementById('modal'); if(m) m.style.maxWidth='640px';
  const q=document.getElementById('exp-q'), listEl=document.getElementById('exp-list');
  const bind=()=>{
    listEl.querySelectorAll('.exp-it').forEach(b=>b.onclick=()=>{ closeModal(); onPick(b.dataset.nome); });
    listEl.querySelectorAll('.exp-star').forEach(s=>s.onclick=ev=>{ ev.stopPropagation(); const e=esLookup(s.dataset.fav); if(e){ e.fav=!e.fav; persist('esercizi'); const y=listEl.scrollTop; listEl.innerHTML=righe(q.value); bind(); listEl.scrollTop=y; } });
  };
  bind();
  q.oninput=()=>{ listEl.innerHTML=righe(q.value); bind(); };  /* solo la lista: l'input non si ricrea */
  { const pc=document.getElementById('exp-pal'); if(pc) pc.onchange=()=>{ soloPal=pc.checked; listEl.innerHTML=righe(q.value); bind(); }; }
  q.onkeydown=e=>{ if(e.key==='Enter'){ const f=listEl.querySelector('.exp-it'); if(f){ e.preventDefault(); closeModal(); onPick(f.dataset.nome); } } };
  { const c=document.getElementById('exp-clear'); if(c) c.onclick=()=>{ closeModal(); onPick(''); }; }
  setTimeout(()=>{ try{ q.focus(); }catch(e){} },0);
}

