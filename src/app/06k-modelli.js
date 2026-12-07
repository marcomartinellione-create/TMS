/* ════════════════ MODELLI DI PROGRAMMA (decisione 8 B di OPINIONI, 07/12/2026) ════════════════
   Marco, 07/12/2026: «facciamo la B con dei modelli inclusi nell'app, usiamo tutti i dati degli esercizi finora raccolti per
   costruirli e dividiamoli in categorie, corpo libero, powerlifting, ipertrofia etc». Analisi e soluzioni nella decisione 8
   di Doc/coordinamento/OPINIONI_APP_2026-12-06.md.
   Un Training Set nuovo può partire, oltre che dalla scheda vuota o da un altro set dello stesso cliente, da:
     · un MODELLO INCLUSO (src/dati/08-modelli.js, MODELLI_INCLUSI), diviso per categoria. Li genera
       tools/modelli/genera-modelli.py dalle schede pubblicate raccolte per la ragnatela: almeno 5 schede per modello,
       nessuna copiata (per ogni giorno gli esercizi più usati nei giorni simili delle schede, con le serie e le
       ripetizioni più comuni). Niente kg: sono di ogni cliente;
     · un MODELLO DEL COACH, in TMS_Dati/modelli.json accanto a esercizi, ricette e palestre (nei backup, non nel file .tms
       del cliente, non al telefono). Si salva dal menù dei Training Set («Salva come modello…»); si guarda, si cambia e si
       toglie in Impostazioni › I tuoi modelli;
     · il Training Set di un ALTRO CLIENTE (soluzione A), letto in sola lettura.
   Cosa passa: giorni, esercizi, serie, ripetizioni, RIR, %, recupero, test ★, note del personal, alternative, riscaldamento,
   regole di Progressioni, tipo di allenamento. Non passa niente di quello che ha scritto o segnato il cliente: previsto
   (`prev`, si riprende il valore del personal), «Fatto», note del cliente, sostituzioni (`sost`, si riprende il `piano`).
   In una settimana di scarico (06e) passa la scheda messa da parte, cioè il programma, non la settimana alleggerita.
   I kg sono del cliente di partenza; si sceglie (MOD_KG):
     · 'pct', di serie: dove il cliente di partenza ha il massimale dell'esercizio (massimaleRif, 06f-percentuale.js) la riga
       diventa in % del massimale, sul carico totale come in 06f (per trazioni e dip si conta il corpo), arrotondata a 0,5;
       i kg li calcola il TMS dal massimale di chi riceve (pctRicalcola). Dove il massimale non c'è restano serie,
       ripetizioni e RIR;
     · 'no': senza kg (le righe già in % restano in %);
     · 'uguali': i kg così come sono (manubri da 10, kettlebell da 16).
   Dati grezzi: le % calcolate si vedono prima di salvare o copiare; una volta scritte sono la scheda del personal, come i kg
   che propone Progressioni e il personal applica. Un modello non resta legato ai clienti: cambiarlo o toglierlo non tocca i
   Training Set già creati. ── */
const MOD_CAMPI=['giorno','esercizio','note','serie','rip','rir','rest','test','pct','alt'];
const MOD_RISC_CAMPI=['giorno','esercizio','serie','rip','min','note'];
const MOD_KG=['pct','no','uguali'];
/* categorie: quelle dei modelli inclusi, più «Resistenza muscolare» e «Altro» per i modelli del coach */
const MOD_CATEGORIE=[{k:'corpo-libero', it:'Corpo libero', en:'Bodyweight'}, {k:'manubri', it:'Manubri (casa)', en:'Dumbbells (home)'},
  {k:'powerlifting', it:'Powerlifting', en:'Powerlifting'}, {k:'forza', it:'Forza', en:'Strength'}, {k:'ipertrofia', it:'Ipertrofia', en:'Hypertrophy'},
  {k:'potenza', it:'Potenza', en:'Power'}, {k:'resistenza', it:'Resistenza muscolare', en:'Muscular endurance'},
  {k:'generale', it:'Allenamento generale', en:'General training'}, {k:'altro', it:'Altro', en:'Other'}];
const MOD_LIVELLO={principiante:'principiante', intermedio:'intermedio', avanzato:'avanzato'};

function modCatNome(k){ const c=MOD_CATEGORIE.find(x=>x.k===k); return c? (LANG==='en'? c.en : c.it) : String(k||''); }
function modLivNome(l){ return MOD_LIVELLO[l]? t(MOD_LIVELLO[l]) : t('tutti i livelli'); }
function modInclusi(){ return (typeof MODELLI_INCLUSI!=='undefined' && MODELLI_INCLUSI && Array.isArray(MODELLI_INCLUSI.modelli))? MODELLI_INCLUSI.modelli : []; }
function modIncluso(id){ return modInclusi().find(m=>m.id===id)||null; }
function modNuovoId(){ return 'mod-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }

/* ── righe: solo quello che ha scritto il personal ── */
function modRigaPulita(r){
  if(!r || typeof r!=='object') return null;
  const b=Object.assign({}, r);
  /* sostituita dal cliente: valgono i valori del personal di prima (piano); cambiata dal cliente: il previsto (prev) */
  if(typeof sostDi==='function' && sostDi(r)){ if(r.piano && typeof r.piano==='object') ['serie','rip','peso','rir','rest','note'].forEach(c=>{ if(c in r.piano) b[c]=r.piano[c]; }); }
  else if(r.prev && typeof r.prev==='object') ['serie','rip','peso','rir'].forEach(c=>{ if(c in r.prev) b[c]=r.prev[c]; });
  const o={};
  MOD_CAMPI.forEach(k=>{ const v=b[k]; if(v===undefined || v===null || (k==='test' && !v)) return; o[k]=(typeof v==='object')? tsCopy(v) : v; });
  o.giorno=String(o.giorno||'').trim(); o.esercizio=String(o.esercizio||'').trim();
  if(!o.esercizio) return null;
  if(o.note==null) o.note='';
  o.peso=+b.peso||0;
  return o; }
function modRiscPulita(r){ if(!r || typeof r!=='object' || !String(r.esercizio||'').trim()) return null;
  const o={}; MOD_RISC_CAMPI.forEach(k=>{ if(r[k]!==undefined && r[k]!==null) o[k]=r[k]; }); return o; }
/* i kg di una riga secondo il modo scelto; st conta le righe in % (pct), quelle senza massimale (senza) e quelle già in % (gia) */
function modKgRiga(o, modo, mxDi, corpoDi, st){
  const pc=pctDi(o);
  if(pc!=null) st.gia++;
  if(modo==='uguali') return;
  if(modo==='pct' && pc==null && o.peso>0){
    /* i test ★ non vanno in %: il loro carico è del cliente di partenza */
    const mx=o.test? null : mxDi(o.esercizio), v=(mx && mx.kg>0)? Math.round((o.peso+corpoDi(o.esercizio))/mx.kg*200)/2 : 0;
    if(v>0 && v<=PCT_MAX){ o.pct=v; st.pct++; } else st.senza++; }
  else if(modo==='no' && pc==null && o.peso>0) st.tolti++;
  o.peso=0;
  /* i kg scritti per le alternative (06h) sono del cliente di partenza anche loro */
  if(Array.isArray(o.alt)) o.alt=o.alt.map(a=>{ if(a && typeof a==='object' && 'kg' in a){ const x=Object.assign({}, a); delete x.kg; return Object.keys(x).length>1? x : altNome(x); } return a; }); }
/* massimali e peso del corpo di un altro cliente: si scambiano in memoria solo le parti che servono, e si rimettono */
function modConDati(d, fn){
  if(!d) return fn();
  const k=['storico','storico_io','dati_utente'], prima={}; k.forEach(x=>{ prima[x]=DOC[x]; });
  try{ DOC.storico=Array.isArray(d.storico)? d.storico : []; DOC.storico_io=Array.isArray(d.storico_io)? d.storico_io : []; DOC.dati_utente=d.dati_utente||{}; return fn(); }
  finally{ k.forEach(x=>{ DOC[x]=prima[x]; }); } }
/* da un Training Set (fotografia: settimanale, mensile, riscaldamento, progressione, tipoAllenamento) al contenuto di un
   modello o di una copia: righe pulite e kg col modo scelto. dati = i dati del cliente di partenza (null = quello aperto) */
function modDaSet(src, modo, dati){
  src=src||{}; modo=MOD_KG.includes(modo)? modo : 'pct';
  const st={righe:0, pct:0, senza:0, gia:0, tolti:0};
  return modConDati(dati, ()=>{
    const cache={}, mxDi=n=>(n in cache)? cache[n] : (cache[n]=massimaleRif(n));
    const corpoDi=n=>{ const q=quotaCorpo(n); return q>0? pesoCorpoScheda(0)*q : 0; };
    const righe=l=>(Array.isArray(l)? l : []).map(r=>{ const o=modRigaPulita(r); if(!o) return null; st.righe++; modKgRiga(o, modo, mxDi, corpoDi, st); return o; }).filter(Boolean);
    /* in una settimana di scarico (06e) la scheda del programma è quella messa da parte, non quella alleggerita */
    const sc=src.scarico, daSc=m=>(sc && typeof sc==='object' && sc.modo===m && Array.isArray(sc.righe))? sc.righe : src[m];
    const f={settimanale:righe(daSc('settimanale')), mensile:righe(daSc('mensile'))};
    const ri=src.riscaldamento, rf={};
    if(ri && typeof ri==='object' && !Array.isArray(ri)) ['settimanale','mensile'].forEach(m=>{ const l=(Array.isArray(ri[m])? ri[m] : []).map(modRiscPulita).filter(Boolean); if(l.length) rf[m]=l; });
    if(Object.keys(rf).length) f.riscaldamento=rf;
    const nomi=new Set(f.settimanale.concat(f.mensile).map(r=>r.esercizio)), pg=src.progressione;
    if(pg && typeof pg==='object' && !Array.isArray(pg)){ const p={}; Object.keys(pg).forEach(n=>{ if(nomi.has(n) && pg[n] && typeof pg[n]==='object') p[n]=tsCopy(pg[n]); }); if(Object.keys(p).length) f.progressione=p; }
    if(TIPI_ALLEN.includes(src.tipoAllenamento)) f.tipoAllenamento=src.tipoAllenamento;
    return {foto:f, st}; }); }

/* ── i modelli del coach (TMS_Dati/modelli.json) ── */
function pulisciModello(m){
  if(!m || typeof m!=='object') return null;
  const nome=String(m.nome||'').replace(/\s+/g,' ').trim().slice(0,80); if(!nome) return null;
  const r=l=>(Array.isArray(l)? l : []).map(modRigaPulita).filter(Boolean);
  const o={id:String(m.id||'')||modNuovoId(), nome, categoria:MOD_CATEGORIE.some(c=>c.k===m.categoria)? m.categoria : 'altro',
    descrizione:String(m.descrizione||'').replace(/\s+/g,' ').trim().slice(0,200), creato:/^\d{4}-\d{2}-\d{2}$/.test(String(m.creato||''))? m.creato : '',
    settimanale:r(m.settimanale)};
  /* niente kg del cliente in un modello salvato con «in %» o «senza kg»: lo dice il modo con cui è stato salvato */
  if(MOD_KG.includes(m.kg)) o.kg=m.kg;
  const me=r(m.mensile); if(me.length) o.mensile=me;
  const ri=m.riscaldamento, rf={};
  if(ri && typeof ri==='object' && !Array.isArray(ri)) ['settimanale','mensile'].forEach(k=>{ const l=(Array.isArray(ri[k])? ri[k] : []).map(modRiscPulita).filter(Boolean); if(l.length) rf[k]=l; });
  if(Object.keys(rf).length) o.riscaldamento=rf;
  if(m.progressione && typeof m.progressione==='object' && !Array.isArray(m.progressione)) o.progressione=tsCopy(m.progressione);
  if(TIPI_ALLEN.includes(m.tipoAllenamento)) o.tipoAllenamento=m.tipoAllenamento;
  return o; }
function modelliCoach(){ return Array.isArray(DOC.modelli)? DOC.modelli.filter(m=>m && m.id && m.nome) : []; }
function modelloCoach(id){ return modelliCoach().find(m=>m.id===id)||null; }
function modNomeUsato(nome, tranneId){ const n=String(nome||'').trim().toLowerCase(); return modelliCoach().find(m=>m.id!==tranneId && m.nome.toLowerCase()===n)||null; }

/* ── la fotografia da cui nasce il Training Set nuovo ── */
function modFotoIncluso(m){
  const f={settimanale:(m.settimanale||[]).map(r=>Object.assign({}, r, {peso:0, note:r.note||''}))};
  if(m.progressione && typeof m.progressione==='object') f.progressione=tsCopy(m.progressione);
  if(TIPI_ALLEN.includes(m.tipo)) f.tipoAllenamento=m.tipo;
  return f; }
function modFotoCoach(m){ const f={settimanale:tsCopy(m.settimanale||[]), mensile:tsCopy(m.mensile||[])};
  ['riscaldamento','progressione'].forEach(k=>{ if(m[k]) f[k]=tsCopy(m[k]); });
  if(TIPI_ALLEN.includes(m.tipoAllenamento)) f.tipoAllenamento=m.tipoAllenamento;
  return f; }
/* crea il Training Set dalla fotografia (righe già pulite) e calcola i kg delle righe in % dal massimale di chi riceve */
function modApplica(foto, nome, gruppo){
  const s=ensureSets(); nome=String(nome||'').trim();
  if(!nome || nome===s.setAttivo || s.setsSalvati[nome]) return false;
  const f=tsCopy(foto||{}); delete f.gruppo;
  creaTrainingSetDa(nome, f, gruppo);
  let n=0; ['settimanale','mensile'].forEach(m=>{ if(Array.isArray(DOC.scheda[m])) n+=pctRicalcola(DOC.scheda[m]); });
  if(n){ persist('scheda'); renderAllenamento(); }
  return true; }

/* ── testo di una riga: 4 × 8–12 · 75 % · RIR 2 · 2:00 ── */
function modRipTesto(r, prog){ const p=prog && prog[r.esercizio];
  if(p && p.regola==='doppia' && +p.min>0 && +p.max>+p.min && (+r.rip||0)<=+p.min) return nf(+p.min,0)+'–'+nf(+p.max,0);
  return String(r.rip==null || r.rip===''? '—' : r.rip); }
function modPrescrizione(r, prog){
  const v=[nf(+r.serie||0,0)+' × '+modRipTesto(r, prog)];
  const pc=pctDi(r);
  if(pc!=null) v.push('<b>'+pctNf(pc)+' %</b>'); else if((+r.peso||0)>0) v.push(esc(prevKg(r.peso))+' kg');
  if(r.rir!=='' && r.rir!=null && !isNaN(+r.rir)) v.push('RIR '+esc(r.rir));
  if(r.rest) v.push(esc(r.rest));
  if(r.test) v.push('★ '+t('test'));
  return v.join(' · '); }
/* anteprima dei giorni; i nomi che non sono nel catalogo esercizi restano con un avviso */
function modAnteprimaHtml(foto, divisione){
  const righe=(foto && foto.settimanale)||[], prog=(foto && foto.progressione)||{}, giorni=schedaDays(righe);
  if(!righe.length) return `<div class="tsm-vuoto">${t('Questo Training Set non ha esercizi.')}</div>`;
  return giorni.map((g,i)=>{ const d=divisione && divisione[i];
    return `<div class="tsm-gr"><div class="tsm-gr__tit"><b>${esc(giornoNome(g))}</b>${d? `<span class="tsm-tipo">${esc(d)}</span>` : ''}</div>`+
      righe.filter(r=>r.giorno===g).map(r=>`<div class="tsm-riga mod-riga"><span class="mod-es">${esc(exName(r.esercizio))}`+
        (esLookup(r.esercizio)? '' : ` <span class="mod-manca" title="${esc(t('Non è nel catalogo esercizi: la riga resta col nome, ma senza muscoli né video finché non lo aggiungi in Esercizi.'))}">${ico('attenzione','p')}${t('non è nel catalogo')}</span>`)+
        `</span><span class="spacer"></span><span class="mod-pr">${modPrescrizione(r, prog)}</span></div>`).join('')+`</div>`; }).join(''); }
function modMancano(foto){ const v=[]; ((foto && foto.settimanale)||[]).concat((foto && foto.mensile)||[]).forEach(r=>{ if(r.esercizio && !esLookup(r.esercizio) && v.indexOf(r.esercizio)<0) v.push(r.esercizio); }); return v; }
/* esercizi = esercizi diversi di ogni giorno (le righe dei «＋set» dello stesso esercizio contano una volta) */
function modConta(foto){ const r=(foto && foto.settimanale)||[]; return {giorni:schedaDays(r).length, esercizi:new Set(r.map(x=>x.giorno+'|'+x.esercizio)).size}; }
function modRiassunto(foto){ const c=modConta(foto); return c.giorni+' '+(c.giorni===1? t('giorno') : t('giorni'))+' · '+c.esercizi+' '+(c.esercizi===1? t('esercizio') : t('esercizi')); }
/* la riga sui kg dopo la conversione */
function modKgTesto(st, modo, chi){
  if(!st || !st.righe) return '';
  const p=[];
  if(modo==='pct'){
    if(st.pct) p.push(st.pct+' '+(st.pct===1? t('riga diventa in % del massimale di') : t('righe diventano in % del massimale di'))+' '+chi);
    if(st.senza) p.push(st.senza+' '+(st.senza===1? t('riga senza massimale resta senza kg') : t('righe senza massimale restano senza kg')));
  } else if(modo==='no'){ if(st.tolti) p.push(st.tolti+' '+(st.tolti===1? t('riga perde i kg') : t('righe perdono i kg'))); }
  else p.push(t('i kg restano quelli scritti, uguali per chi riceve'));
  if(st.gia && modo!=='uguali') p.push(st.gia+' '+(st.gia===1? t('riga era già in %') : t('righe erano già in %')));
  const x=p.join('; ');
  return x? x.charAt(0).toUpperCase()+x.slice(1)+'.' : t('Nessuna riga con dei kg.'); }
function modKgOpzioni(v, chi){ return `<option value="pct"${v==='pct'?' selected':''}>${t('In % del massimale di')} ${esc(chi)} (${t('di serie')})</option>`+
  `<option value="no"${v==='no'?' selected':''}>${t('Senza kg: restano serie, ripetizioni e RIR')}</option>`+
  `<option value="uguali"${v==='uguali'?' selected':''}>${t('Uguali: i kg così come sono')}</option>`; }

/* ════════ «Nuovo da un modello…»: Inclusi · I miei · Altri clienti, poi l'anteprima e «Crea il Training Set» ════════ */
let _mod=null;
/* elenco e anteprima sono la stessa finestra, di misura fissa: cambiando scheda, filtro o vista non si allunga né si
   accorcia (Marco, 07/12/2026: «l'effetto fisarmonica è molto fastidioso»); scorre solo l'elenco */
const MOD_FINESTRA={chiave:'modelli', fissa:true};
/* opz: {nome, gruppo} già scritti in «Nuovo Training Set» */
function modelliModal(opz){ opz=opz||{};
  _mod={scheda:_mod && _mod.scheda || 'inclusi', cat:'', gg:0, sel:null, cliente:'', dati:{}, kg:'pct', nome:opz.nome||'', gruppo:opz.gruppo, letti:{}};
  modDisegna(); }
function modDisegna(){
  if(!_mod) return;
  if(_mod.sel){ modDisegnaAnteprima(); return; }
  const nMiei=modelliCoach().length, altri=profili.filter(p=>p.slug!==activeProfile);
  modal(`${croceModal()}<h3>${t('Nuovo Training Set da un modello')}</h3>
    <div class="muted mod-nota">${t('Parti da un modello incluso nel TMS, da un modello tuo o dal Training Set di un altro cliente. Passano giorni, esercizi, serie, ripetizioni, RIR, recupero e note; niente di quello che ha scritto il cliente.')}</div>
    <div class="mod-schede"><span class="gruppo">`+
      `<button type="button" class="btn${_mod.scheda==='inclusi'?' is-on':''}" data-mod-sch="inclusi">${t('Inclusi')} <span class="mod-n">${modInclusi().length}</span></button>`+
      `<button type="button" class="btn${_mod.scheda==='miei'?' is-on':''}" data-mod-sch="miei">${t('I miei')} <span class="mod-n">${nMiei}</span></button>`+
      `<button type="button" class="btn${_mod.scheda==='clienti'?' is-on':''}" data-mod-sch="clienti">${t('Altri clienti')} <span class="mod-n">${altri.length}</span></button></span></div>
    <div id="mod-corpo" class="modal__corpo"></div>
    <div class="modal__actions"><button class="btn" id="mod-chiudi">${t('Annulla')}</button></div>`, MOD_FINESTRA);
  const m=document.getElementById('modal'); if(m) m.style.maxWidth='720px';
  modalChiudibile();
  m.querySelectorAll('[data-mod-sch]').forEach(b=>b.onclick=()=>{ _mod.scheda=b.dataset.modSch; modDisegna(); });
  document.getElementById('mod-chiudi').onclick=()=>{ _mod=null; closeModal(); };
  if(_mod.scheda==='miei') modDisegnaMiei(); else if(_mod.scheda==='clienti') modDisegnaClienti(); else modDisegnaInclusi(); }
function modVoce(attr, tit, righe){ return `<button type="button" class="mod-voce" ${attr}><b>${esc(tit)}</b>${righe.filter(Boolean).map(x=>`<small>${x}</small>`).join('')}</button>`; }
function modDisegnaInclusi(){
  const box=document.getElementById('mod-corpo'); if(!box) return;
  const tutti=modInclusi(), cats=MOD_CATEGORIE.filter(c=>tutti.some(m=>m.categoria===c.k));
  const perCat=tutti.filter(m=>!_mod.cat || m.categoria===_mod.cat), gg=[...new Set(perCat.map(m=>m.giorni))].sort((a,b)=>a-b);
  if(_mod.gg && gg.indexOf(_mod.gg)<0) _mod.gg=0;
  const el=perCat.filter(m=>!_mod.gg || m.giorni===_mod.gg);
  const chip=(attr,v,on,lab,n)=>`<button type="button" class="tnd-chip${on?' is-on':''}" ${attr}="${esc(v)}">${esc(lab)} <span>${n}</span></button>`;
  const en=LANG==='en';
  box.innerHTML=`<div class="mod-filtri"><div class="mod-chips"><span class="mod-etich">${t('Categoria')}</span>`+chip('data-mod-cat','',!_mod.cat,t('Tutte'),tutti.length)+
      cats.map(c=>chip('data-mod-cat',c.k,_mod.cat===c.k,modCatNome(c.k),tutti.filter(m=>m.categoria===c.k).length)).join('')+`</div>`+
    `<div class="mod-chips"><span class="mod-etich">${t('Sedute a settimana')}</span>`+chip('data-mod-gg','0',!_mod.gg,t('Tutte'),perCat.length)+
      gg.map(g=>chip('data-mod-gg',String(g),_mod.gg===g,String(g),perCat.filter(m=>m.giorni===g).length)).join('')+`</div></div>`+
    `<div class="mod-lista">`+(el.map(m=>modVoce(`data-mod-inc="${esc(m.id)}"`, en? m.nomeEn : m.nome, [
      esc((en? m.divisioneEn : m.divisione).join(' · ')),
      esc(modRiassunto(m))+' · '+t('da')+' '+m.schede.length+' '+t('schede pubblicate')])).join('') || `<div class="tsm-vuoto">${t('Nessun modello con questi filtri.')}</div>`)+`</div>`+
    `<div class="lat-nota">${t('Costruiti dalle schede pubblicate raccolte per la ragnatela dei riferimenti, almeno')} ${(typeof MODELLI_INCLUSI!=='undefined' && MODELLI_INCLUSI.minimo)||5} ${t('per modello: per ogni giorno gli esercizi più usati nei giorni simili delle schede, con le serie e le ripetizioni più comuni. Nessuna scheda è copiata, e non ci sono kg: i carichi sono di ogni cliente.')}</div>`;
  box.querySelectorAll('[data-mod-cat]').forEach(b=>b.onclick=()=>{ _mod.cat=b.dataset.modCat; modDisegnaInclusi(); });
  box.querySelectorAll('[data-mod-gg]').forEach(b=>b.onclick=()=>{ _mod.gg=+b.dataset.modGg||0; modDisegnaInclusi(); });
  box.querySelectorAll('[data-mod-inc]').forEach(b=>b.onclick=()=>{ const m=modIncluso(b.dataset.modInc); if(!m) return;
    _mod.sel={tipo:'incluso', id:m.id, titolo:en? m.nomeEn : m.nome, foto:modFotoIncluso(m), divisione:en? m.divisioneEn : m.divisione,
      meta:modMeta(modCatNome(m.categoria), TIPO_NOME[m.tipo]? t(TIPO_NOME[m.tipo]) : '', modLivNome(m.livello)), schede:m.schede};
    modDisegna(); }); }
function modDisegnaMiei(){
  const box=document.getElementById('mod-corpo'); if(!box) return;
  const el=modelliCoach();
  if(!el.length){ box.innerHTML=`<div class="tsm-vuoto mod-vuoto">${t('Non hai ancora modelli tuoi. Apri un Training Set che usi spesso e scegli «Salva come modello…» nel menù dei Training Set: lo ritrovi qui per i prossimi clienti.')}</div>`; return; }
  const cats=MOD_CATEGORIE.filter(c=>el.some(m=>m.categoria===c.k));
  box.innerHTML=`<div class="mod-lista">`+cats.map(c=>`<div class="mod-cat-tit">${esc(modCatNome(c.k))}</div>`+el.filter(m=>m.categoria===c.k).map(m=>modVoce(`data-mod-mio="${esc(m.id)}"`, m.nome, [
      m.descrizione? esc(m.descrizione) : '', esc(modRiassunto(m))+(m.tipoAllenamento? ' · '+esc(t(TIPO_NOME[m.tipoAllenamento])) : '')])).join('')).join('')+`</div>`+
    `<div class="lat-nota">${t('I tuoi modelli si cambiano e si tolgono in Impostazioni › I tuoi modelli.')}</div>`;
  box.querySelectorAll('[data-mod-mio]').forEach(b=>b.onclick=()=>{ const m=modelloCoach(b.dataset.modMio); if(!m) return;
    _mod.sel={tipo:'mio', id:m.id, titolo:m.nome, foto:modFotoCoach(m), descrizione:m.descrizione,
      meta:modMeta(modCatNome(m.categoria), m.tipoAllenamento? t(TIPO_NOME[m.tipoAllenamento]) : '')};
    modDisegna(); }); }
/* categoria · tipo di allenamento · livello, senza ripetere il tipo quando ha lo stesso nome della categoria */
function modMeta(){ const v=[]; [].slice.call(arguments).forEach(x=>{ if(x && v.indexOf(x)<0) v.push(x); }); return v.join(' · '); }
function modNomeProfilo(slug){ const p=profili.find(x=>x.slug===slug); return p? (p.nome||p.slug) : slug; }
/* i Training Set di un altro cliente: nome → fotografia (il set aperto sta nella scheda stessa) */
function modSetDi(scheda){ const s=scheda||{}, o={}, att=(typeof s.setAttivo==='string' && s.setAttivo)? s.setAttivo : 'Base';
  o[att]=s; const sv=(s.setsSalvati && typeof s.setsSalvati==='object')? s.setsSalvati : {};
  Object.keys(sv).forEach(n=>{ if(n!==att && sv[n] && typeof sv[n]==='object') o[n]=sv[n]; });
  const ord=(Array.isArray(s.setsOrdine)? s.setsOrdine : []).filter(n=>o[n]);
  Object.keys(o).forEach(n=>{ if(ord.indexOf(n)<0) ord.push(n); });
  return {ordine:ord, set:o}; }
function modDisegnaClienti(){
  const box=document.getElementById('mod-corpo'); if(!box) return;
  const altri=profili.filter(p=>p.slug!==activeProfile);
  if(!altri.length){ box.innerHTML=`<div class="tsm-vuoto mod-vuoto">${t('Non ci sono altri clienti: i Training Set di questo cliente si copiano da «Nuovo Training Set…».')}</div>`; return; }
  if(!_mod.cliente || !altri.some(p=>p.slug===_mod.cliente)) _mod.cliente=altri[0].slug;
  const sl=_mod.cliente, d=_mod.letti[sl];
  box.innerHTML=`<div class="field mod-cliente"><label>${t('Cliente')}</label><select id="mod-cli">${altri.map(p=>`<option value="${esc(p.slug)}"${p.slug===sl?' selected':''}>${esc(p.nome||p.slug)}</option>`).join('')}</select></div>`+
    `<div class="mod-lista" id="mod-cli-lista">${d? '' : `<div class="tsm-vuoto">${t('Lettura dei Training Set…')}</div>`}</div>`+
    `<div class="lat-nota">${t('Si legge soltanto: il cliente di partenza non cambia. I kg sono suoi, e nell’anteprima scegli cosa farne.')}</div>`;
  document.getElementById('mod-cli').onchange=e=>{ _mod.cliente=e.target.value; modDisegnaClienti(); };
  if(!d){ readProfileFull(sl).catch(()=>blankDOC()).then(x=>{ if(!_mod) return; _mod.letti[sl]=x||blankDOC(); if(_mod.cliente===sl && !_mod.sel && _mod.scheda==='clienti') modDisegnaClienti(); }); return; }
  const S=modSetDi(d.scheda), lista=document.getElementById('mod-cli-lista');
  lista.innerHTML=S.ordine.map(n=>{ const o=S.set[n], tipo=TIPI_ALLEN.includes(o.tipoAllenamento)? t(TIPO_NOME[o.tipoAllenamento]) : '', gr=tsGruppoNorm(o.gruppo);
    return modVoce(`data-mod-set="${esc(n)}"`, n, [esc(modRiassunto({settimanale:(o.settimanale||[]).filter(r=>r && String(r.esercizio||'').trim())}))+(tipo? ' · '+esc(tipo) : '')+(gr? ' · '+esc(gr) : '')]); }).join('')
    || `<div class="tsm-vuoto">${t('Questo cliente non ha Training Set.')}</div>`;
  lista.querySelectorAll('[data-mod-set]').forEach(b=>b.onclick=()=>{ const n=b.dataset.modSet; if(!S.set[n]) return;
    _mod.sel={tipo:'cliente', slug:sl, set:n, titolo:n, sorgente:S.set[n], meta:t('Training Set di')+' '+modNomeProfilo(sl)};
    if(!_mod.nome) _mod.nome='';
    modDisegna(); }); }
/* anteprima: giorni ed esercizi, fonti (inclusi), kg (altri clienti), nome e gruppo del Training Set nuovo */
function modDisegnaAnteprima(){
  const S=_mod.sel, s=ensureSets(), chi=S.tipo==='cliente'? modNomeProfilo(S.slug) : '';
  let conv=null;
  if(S.tipo==='cliente'){ conv=modDaSet(S.sorgente, _mod.kg, _mod.letti[S.slug]||blankDOC()); S.foto=conv.foto; }
  const foto=S.foto, manca=modMancano(foto);
  const nomeDi=()=>{ let n=String(S.titolo||'').trim()||t('Nuovo'), b=n, i=2; while(n===s.setAttivo || s.setsSalvati[n]) n=b+' ('+(i++)+')'; return n; };
  const nome=_mod.nome || nomeDi();
  const fonti=S.schede && S.schede.length? `<details class="mod-fonti"><summary>${t('Costruito da')} ${S.schede.length} ${t('schede pubblicate')}</summary><ul>`+
    S.schede.map(x=>`<li>${x.url? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.titolo||x.url)}</a>` : esc(x.titolo||'')}</li>`).join('')+`</ul></details>` : '';
  const me=(foto.mensile||[]).length;
  modal(`${croceModal()}<h3>${esc(S.titolo)}</h3>
    <div class="muted mod-nota">${esc(S.meta||'')}${S.descrizione? '<br>'+esc(S.descrizione) : ''}</div>
    ${fonti}
    ${conv? `<div class="field"><label>${t('Kg di')} ${esc(chi)}</label><select id="mod-kg">${modKgOpzioni(_mod.kg, chi)}</select><div class="lat-nota" id="mod-kg-nota">${esc(modKgTesto(conv.st, _mod.kg, chi))}</div></div>` : ''}
    <div class="mod-lista mod-anteprima">${modAnteprimaHtml(foto, S.divisione)}</div>
    ${me? `<div class="lat-nota">${t('E la scheda mensile:')} ${me} ${me===1? t('riga') : t('righe')}.</div>` : ''}
    ${manca.length? `<div class="lat-nota mod-manca-nota">${ico('attenzione','p')}${manca.length===1? t('Un esercizio non è nel tuo catalogo: la riga resta col nome.') : manca.length+' '+t('esercizi non sono nel tuo catalogo: le righe restano col nome.')}</div>` : ''}
    <div class="row mod-crea">
      <div class="field"><label>${t('Nome del Training Set')}</label><input id="mod-nome" value="${esc(nome)}" maxlength="80" autocomplete="off"></div>
      <div class="field"><label>${t('Gruppo (facoltativo)')}</label><select id="mod-gr">${tsOpzioniGruppo(_mod.gruppo!=null && _mod.gruppo!=='__nuovo__'? _mod.gruppo : modGruppoProposto())}</select>
        <input id="mod-gr-nuovo" placeholder="${t('Nome del gruppo nuovo, es. Corpo libero')}" style="width:100%;margin-top:6px" hidden></div>
    </div>
    <div class="modal__actions"><button class="btn" id="mod-indietro">${ico('indietro')}${t('Indietro')}</button><span class="spacer"></span><button class="btn btn--ember" id="mod-ok">${t('Crea il Training Set')}</button></div>`, MOD_FINESTRA);
  const m=document.getElementById('modal'); if(m) m.style.maxWidth='720px';
  modalChiudibile();
  const kg=document.getElementById('mod-kg');
  if(kg) kg.onchange=()=>{ _mod.kg=kg.value; _mod.nome=document.getElementById('mod-nome').value; const g=document.getElementById('mod-gr'); if(g && g.value!=='__nuovo__') _mod.gruppo=g.value; modDisegnaAnteprima(); };
  const gs=document.getElementById('mod-gr'), gn=document.getElementById('mod-gr-nuovo');
  gs.onchange=()=>{ gn.hidden=gs.value!=='__nuovo__'; if(!gn.hidden){ try{ gn.focus(); }catch(e){} } };
  document.getElementById('mod-indietro').onclick=()=>{ _mod.sel=null; _mod.nome=''; modDisegna(); };
  document.getElementById('mod-ok').onclick=()=>{ const n=(document.getElementById('mod-nome').value||'').trim();
    if(!n){ avviso(t('Dai un nome al Training Set.')); return; }
    if(n===s.setAttivo || s.setsSalvati[n]){ avviso(t('Esiste già un Training Set con questo nome.')); return; }
    let g=gs.value;
    if(g==='__nuovo__'){ g=tsGruppoNorm(gn.value); if(!g || g===TS_TUTTI || g===TS_SENZA){ avviso(t('Dai un nome al gruppo.')); return; } }
    _mod=null; closeModal(); modApplica(foto, n, g); }; }
/* gruppo proposto: quello filtrato nella barra dei Pesi, altrimenti nessuno */
function modGruppoProposto(){ const fv=tsFiltroGet('pesi'); return (fv!==TS_TUTTI && fv!==TS_SENZA)? fv : ''; }

/* ════════ «Salva come modello…» (menù dei Training Set) ════════ */
function salvaModelloModal(){
  const s=ensureSets(), nome0=s.setAttivo, foto=tsFoto(s);
  if(!(foto.settimanale||[]).concat(foto.mensile||[]).some(r=>r && String(r.esercizio||'').trim())){ avviso(t('Questo Training Set non ha esercizi.')); return; }
  const cat0=foto.tipoAllenamento && MOD_CATEGORIE.some(c=>c.k===foto.tipoAllenamento)? foto.tipoAllenamento : 'altro';
  let kg='pct';
  modal(`<h3>${t('Salva come modello')}</h3>
    <div class="muted mod-nota">${t('Il Training Set')} «${esc(nome0)}» ${t('diventa un modello tuo, da cui partire per i prossimi clienti (menù dei Training Set › Nuovo da un modello…). Passano giorni, esercizi, serie, ripetizioni, RIR, recupero, note del personal, riscaldamento e regole di Progressioni; niente di quello che ha scritto il cliente. Cambiare il modello dopo non tocca questo Training Set.')}</div>
    <div class="field"><label>${t('Nome')}</label><input id="msm-nome" value="${esc(nome0)}" maxlength="80" autocomplete="off"></div>
    <div class="field"><label>${t('Categoria')}</label><select id="msm-cat">${MOD_CATEGORIE.map(c=>`<option value="${c.k}"${c.k===cat0?' selected':''}>${esc(modCatNome(c.k))}</option>`).join('')}</select></div>
    <div class="field"><label>${t('Descrizione (facoltativa)')}</label><input id="msm-desc" maxlength="200" autocomplete="off" placeholder="${t('es. Principiante, 3 giorni, tutto il corpo con i manubri')}"></div>
    <div class="field"><label>${t('Kg')}</label><select id="msm-kg">${modKgOpzioni(kg, t('questo cliente'))}</select><div class="lat-nota" id="msm-kg-nota"></div></div>
    <div class="modal__actions"><button class="btn" id="msm-annulla">${t('Annulla')}</button><button class="btn btn--ember" id="msm-ok">${t('Salva il modello')}</button></div>`);
  const nota=()=>{ const x=modDaSet(foto, kg, null), el=document.getElementById('msm-kg-nota'); if(el) el.textContent=modKgTesto(x.st, kg, t('questo cliente')); };
  nota();
  document.getElementById('msm-kg').onchange=e=>{ kg=e.target.value; nota(); };
  document.getElementById('msm-annulla').onclick=()=>closeModal();
  document.getElementById('msm-ok').onclick=async()=>{
    const nome=String(document.getElementById('msm-nome').value||'').replace(/\s+/g,' ').trim();
    if(!nome){ avviso(t('Dai un nome al modello.')); return; }
    const cat=document.getElementById('msm-cat').value, desc=document.getElementById('msm-desc').value;
    const doppio=modNomeUsato(nome);
    if(doppio && !await conferma(t('Hai già un modello')+' «'+doppio.nome+'». '+t('Sostituirlo con questo Training Set? I Training Set creati da quello restano come sono.'), {titolo:t('Salva come modello'), testoOk:t('Sostituisci')})) return;
    const x=modDaSet(foto, kg, null);
    /* sostituendo un modello senza scrivere una descrizione nuova, resta quella di prima */
    const descr=String(desc||'').trim()? desc : (doppio? doppio.descrizione : '');
    const mod=pulisciModello(Object.assign({}, x.foto, {id:doppio? doppio.id : modNuovoId(), nome, categoria:cat, descrizione:descr, kg, creato:new Date().toISOString().slice(0,10)}));
    if(!mod) return;
    const el=modelliCoach();
    DOC.modelli=doppio? el.map(m=>m.id===doppio.id? mod : m) : el.concat([mod]);
    persist('modelli'); closeModal();
    avviso(t('Modello salvato:')+' «'+mod.nome+'». '+t('Lo trovi nel menù dei Training Set › Nuovo da un modello…, fra i tuoi.'), t('Salva come modello')); }; }

/* ════════ Impostazioni › I tuoi modelli: guarda, cambia nome, categoria e descrizione, togli ════════ */
function modSezioneImpostazioni(){
  const el=modelliCoach();
  return `<div class="imp-sez" id="imp-mod">
      <h4>${t('I tuoi modelli')}</h4>
      <div class="lat-nota" style="margin:0 0 8px">${t('I programmi che riusi fra i clienti: si salvano dal menù dei Training Set («Salva come modello…») e si usano con «Nuovo da un modello…», accanto ai modelli inclusi nel TMS. Cambiarli o toglierli non tocca i Training Set già creati.')}</div>
      ${el.length? el.map(m=>`<div class="imp-riga pal-riga"><span><b>${esc(m.nome)}</b><small>${esc(modCatNome(m.categoria))} · ${esc(modRiassunto(m))}${m.descrizione? ' · '+esc(m.descrizione) : ''}</small></span>
        <span class="pal-azioni"><button class="btn btn--sm" data-mod-guarda="${esc(m.id)}">${ico('occhio','p')}${t('Guarda')}</button><button class="btn btn--sm" data-mod-cambia="${esc(m.id)}">${ico('matita','p')}${t('Modifica')}</button><button class="btn btn--sm btn--danger" data-mod-togli="${esc(m.id)}" title="${t('Togli questo modello')}">${ico('x','p')}</button></span></div>`).join('')
      : `<div class="imp-riga"><span class="muted">${t('Nessun modello tuo, per ora.')}</span></div>`}
    </div>`; }
function modAgganciaImpostazioni(riapri){
  const m=document.getElementById('modal'); if(!m || !document.getElementById('imp-mod')) return;
  m.querySelectorAll('[data-mod-guarda]').forEach(b=>b.onclick=()=>modGuardaModal(b.dataset.modGuarda, riapri));
  m.querySelectorAll('[data-mod-cambia]').forEach(b=>b.onclick=()=>modCambiaModal(b.dataset.modCambia, riapri));
  m.querySelectorAll('[data-mod-togli]').forEach(b=>b.onclick=async()=>{ const x=modelloCoach(b.dataset.modTogli); if(!x) return;
    if(!await conferma(t('Togliere il modello')+' «'+x.nome+'»? '+t('I Training Set creati da questo modello restano come sono.'), {titolo:t('Togli il modello'), testoOk:t('Togli'), pericolo:true})) return;
    DOC.modelli=modelliCoach().filter(y=>y.id!==x.id); persist('modelli'); riapri(); }); }
function modGuardaModal(id, riapri){ const x=modelloCoach(id); if(!x) return;
  modal(`<h3>${esc(x.nome)}</h3>
    <div class="muted mod-nota">${esc(modMeta(modCatNome(x.categoria), x.tipoAllenamento? t(TIPO_NOME[x.tipoAllenamento]) : ''))}${x.creato? ' · '+t('salvato il')+' '+esc(new Date(x.creato+'T12:00:00').toLocaleDateString(LANG==='en'?'en-GB':'it-IT')) : ''}${x.descrizione? '<br>'+esc(x.descrizione) : ''}</div>
    <div class="mod-lista mod-anteprima">${modAnteprimaHtml(x, null)}</div>
    <div class="modal__actions"><button class="btn" id="mod-g-ok">${ico('indietro')}${t('Indietro')}</button></div>`);
  const m=document.getElementById('modal'); if(m) m.style.maxWidth='720px';
  document.getElementById('mod-g-ok').onclick=()=>riapri(); }
function modCambiaModal(id, riapri){ const x=modelloCoach(id); if(!x) return;
  modal(`<h3>${t('Modello')}</h3>
    <div class="field"><label>${t('Nome')}</label><input id="mcm-nome" value="${esc(x.nome)}" maxlength="80" autocomplete="off"></div>
    <div class="field"><label>${t('Categoria')}</label><select id="mcm-cat">${MOD_CATEGORIE.map(c=>`<option value="${c.k}"${c.k===x.categoria?' selected':''}>${esc(modCatNome(c.k))}</option>`).join('')}</select></div>
    <div class="field"><label>${t('Descrizione (facoltativa)')}</label><input id="mcm-desc" value="${esc(x.descrizione||'')}" maxlength="200" autocomplete="off"></div>
    <div class="lat-nota">${t('Gli esercizi del modello si cambiano così: crea un Training Set dal modello, correggilo e salvalo di nuovo come modello con lo stesso nome.')}</div>
    <div class="modal__actions"><button class="btn" id="mcm-annulla">${t('Annulla')}</button><button class="btn btn--ember" id="mcm-ok">${t('Salva')}</button></div>`);
  document.getElementById('mcm-annulla').onclick=()=>riapri();
  document.getElementById('mcm-ok').onclick=()=>{ const nome=String(document.getElementById('mcm-nome').value||'').replace(/\s+/g,' ').trim();
    if(!nome){ avviso(t('Dai un nome al modello.')); return; }
    if(modNomeUsato(nome, x.id)){ avviso(t('Esiste già un modello con questo nome.')); return; }
    const n=pulisciModello(Object.assign({}, x, {nome, categoria:document.getElementById('mcm-cat').value, descrizione:document.getElementById('mcm-desc').value}));
    DOC.modelli=modelliCoach().map(y=>y.id===x.id? n : y); persist('modelli'); riapri(); }; }
