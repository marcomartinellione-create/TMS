/* ════ LA SCHEDA COME LA VEDE IL TELEFONO ════
   Dal 17/11/2026 (Marco: «togliamo importa esporta scheda / rientro») PC e app del telefono non si
   passano più file a mano: la scheda è COLLEGATA attraverso l'hub del TMS (15c-telefono.js).
   Qui restano i pezzi che servono a quel collegamento: le righe della scheda settimanale, il piano
   alimentare coi valori già calcolati (il telefono non ha la banca alimenti), il riscaldamento e i
   suoi video, «l'ultima volta» dallo Storico, il catalogo degli esercizi, altezza/età/sesso per la
   bilancia, e le foto che arrivano dal telefono. */

function righeSchedaCliente(){ return ((DOC.scheda&&DOC.scheda.settimanale)||[]).filter(r=>r&&r.esercizio&&String(r.esercizio).trim()); }

/* piano alimentare della fase ATTIVA per l'app del cliente, coi valori precalcolati
   (il cliente non ha la banca alimenti USAV): pasto, alimento, grammi, kcal e macro per
   riga + totale giornaliero. null se il piano è vuoto (l'app mostra «non inclusa»). */
function costruisciDietaJSON(){
  const fase=faseAlimActive(); const rows=((DOC.alimentazione&&DOC.alimentazione[fase])||[]).filter(r=>r&&r.alimento&&String(r.alimento).trim());
  if(!rows.length) return null;
  const righe=rows.map(r=>({pasto:String(r.pasto||'').trim(), alimento:String(r.alimento).trim(), grammi:+r.grammi||0,
    kcal:Math.round(foodVal(r.alimento,r.grammi,'kcal')),
    proteine:+foodVal(r.alimento,r.grammi,'proteine').toFixed(1),
    grassi:+foodVal(r.alimento,r.grammi,'grassi').toFixed(1),
    carboidrati:+foodVal(r.alimento,r.grammi,'zuccheri').toFixed(1),
    fibre:+foodVal(r.alimento,r.grammi,'fibre').toFixed(1)}));
  const t=faseTot(rows);
  return {fase:fase, label:FASE_LAB[fase]||fase,
    tot:{kcal:Math.round(t.kcal||0), proteine:+(t.proteine||0).toFixed(1), grassi:+(t.grassi||0).toFixed(1),
      carboidrati:+(t.zuccheri||0).toFixed(1), fibre:+(t.fibre||0).toFixed(1)}, righe:righe};
}

/* file scheda per l'app del cliente: solo dati (niente markup). I video degli esercizi
   viaggiano come data-URI nella mappa `video` (nome file → URI), come nel Report digitale;
   `dieta` è il piano alimentare della fase attiva (null se vuoto). */
/* `modificabile`: scelto dal coach all'export (popup). true = il cliente può
   aggiungere/eliminare/modificare esercizi e segnare i test 1RM nell'app; false =
   scheda "fissa", sola compilazione (il timer di recupero resta in entrambi i casi). */
/* riscaldamento del Training Set attivo (modalità settimanale) per l'app del cliente:
   sola lettura, NON torna nel rientro e non entra in nessun calcolo — solo informativo. */
function righeRiscaldamentoCliente(){
  const w=(DOC.scheda&&DOC.scheda.riscaldamento&&DOC.scheda.riscaldamento.settimanale)||[];
  return w.filter(r=>r&&r.esercizio&&String(r.esercizio).trim());
}
/* video degli esercizi di riscaldamento (separati da collectSchedaVideos, che serve
   anche al Report: lì gli stretching non c'entrano). */
function collectRiscaldamentoVideos(){
  const seen={}, out=[];
  righeRiscaldamentoCliente().forEach(r=>{ const file=videoOf(r.esercizio);
    if(file && !seen[file]){ seen[file]=1; out.push({file:file, nome:r.esercizio}); } });
  return out;
}
/* «l'ultima volta»: per ogni esercizio della scheda, l'ultima prestazione registrata
   nello Storico (peso/rip/RIR). Il cliente la vede sotto il previsto, per capire dove
   ripartire. Mappa nome esercizio → valori; assente se non c'è storico. */
function ultimaPerEsercizio(righe){
  const out={};
  righe.forEach(r=>{ const n=String(r.esercizio||'').trim(); if(!n||out[n]) return;
    const lp=lastPerf(n); if(!lp) return;
    out[n]={peso:+lp.peso||0, rip:+lp.rip||0, rir:(lp.rir===''||lp.rir==null)?null:+lp.rir}; });
  return out;
}
/* G34, «I miei record» sul telefono: per ogni esercizio dello Storico la serie migliore di ogni settimana, scelta col
   massimale stimato del PC (sRM: carico vero e, se attivo, RIR). Si mandano solo dati grezzi: [codice della settimana,
   kg scritti, ripetizioni, RIR]; massimale, record e lega il telefono li ricalcola con la stessa formula (e1rm, rirNel1rm).
   Cardio e stretching restano fuori; al massimo le ultime 260 settimane per esercizio. */
const STORIA_TEL_MAX=260;
function storiaPerTelefono(){
  const per={};
  (DOC.storico||[]).forEach(r=>{ const n=String((r&&r.esercizio)||'').trim(); if(!n || !(+r.rip>0) || !(+r.scheda>0)) return;
    const e=esLookup(n); if(e && (isCardio(e)||isStretching(e))) return;
    const m=sRM(r); if(!(m>0)) return;
    const k=n+'|'+(+r.scheda), x=per[k];
    if(!x || m>x.m) per[k]={n, m, v:[+r.scheda, +r.peso||0, +r.rip||0, (r.rir===''||r.rir==null)? null : +r.rir]}; });
  const out={}; Object.values(per).sort((a,b)=>a.v[0]-b.v[0]).forEach(x=>{ (out[x.n]=out[x.n]||[]).push(x.v); });
  Object.keys(out).forEach(n=>{ if(out[n].length>STORIA_TEL_MAX) out[n]=out[n].slice(-STORIA_TEL_MAX); });
  return out;
}
/* il peso del corpo di ogni settimana della storia (la misura di quella scheda o la più vicina, come per le trazioni del
   PC): serve alla lega del record, che si confronta con chi pesa uguale; 0 = nessuna misura */
function corpoSettPerTelefono(storia){
  const o={}; Object.values(storia||{}).forEach(L=>L.forEach(v=>{ if(o[v[0]]==null){ const p=pesoCorpoScheda(v[0]); if(p>0) o[v[0]]=Math.round(p*10)/10; } }));
  return o;
}
/* quota del corpo che entra nel carico (trazioni e dip 1, leg raise una frazione): per gli esercizi della storia, della
   scheda e del catalogo che ne hanno una. Il telefono la somma alla zavorra come caricoEff del PC */
function quotePerTelefono(nomi){
  const o={}; [...new Set(nomi.map(n=>String(n||'').trim()).filter(Boolean))].forEach(n=>{ const q=quotaCorpo(n); if(q>0) o[n]=q; });
  return o;
}
/* i giorni della scheda segnati fatti sul telefono (G34, registro grezzo: settimana della scheda, giorno, data, giorni
   in programma, fatto sì/no, ora del gesto). Tornano al telefono, che ne ricava la serie di costanza: così la serie
   resta anche cambiando telefono. Si tengono gli ultimi due anni. */
function fattiPerTelefono(){
  const F=(DOC.scheda && DOC.scheda.fatti && typeof DOC.scheda.fatti==='object' && !Array.isArray(DOC.scheda.fatti))? DOC.scheda.fatti : {};
  const limite=new Date(Date.now()-730*86400000).toISOString().slice(0,10), o={};
  Object.keys(F).forEach(k=>{ const x=F[k]; if(x && typeof x==='object' && String(x.d||'')>=limite) o[k]=x; });
  return o;
}
/* attrezzo degli esercizi della scheda che hanno una riga «cosa caricare» sul telefono: {nome: 'bilanciere'|'bilanciere ez'|'manubri'} */
function attrezziScheda(rows){ const o={};
  (rows||[]).forEach(r=>{ const a=String((esLookup(r.esercizio)||{}).attrezzatura||'').toLowerCase(); if(['bilanciere','bilanciere ez','manubri'].includes(a)) o[r.esercizio]=a; });
  return o; }
function costruisciSchedaJSON(videoMap, modificabile){
  videoMap=videoMap||{};
  const righe=righeSchedaCliente();
  const rows=righe.map(r=>{ const o={giorno:r.giorno, esercizio:String(r.esercizio).trim(),
    serie:+r.serie||0, rip:+r.rip||0, peso:+r.peso||0, rest:r.rest||'',
    rir:(r.rir===''||r.rir==null)?null:+r.rir, test:!!r.test, note:r.note||'', video:videoOf(r.esercizio)||'',
    pct:pctDi(r)};   /* A4: carico in % del massimale scritto dal personal (il telefono lo mostra accanto ai kg) */
    if(altDi(r).length){ o.alt=altDi(r);   /* B8: le alternative scritte dal coach (il telefono mostra «⇄ Cambia»); i nomi, come sempre */
      const v=altValori(r); if(v) o.altv=v; }   /* e a parte i campi scritti dal coach per ognuna (serie, rip, kg, rir, rest, note), se ci sono */
    return o; });
  /* le alternative hanno anche loro «l'ultima volta», l'attrezzo e il video, come gli esercizi della scheda (B8) */
  const conAlt=rows.concat(altNomiScheda(righe).map(n=>({esercizio:n})));
  const warm=righeRiscaldamentoCliente().map(r=>({giorno:String(r.giorno||''), esercizio:String(r.esercizio).trim(),
    serie:+r.serie||0, rip:+r.rip||0, min:+r.min||0, note:r.note||'', video:videoOf(r.esercizio)||''}));
  /* `rpe`: il profilo usa il Session-RPE? Se no, l'app del cliente non mostra fatica e
     durata — resta solo una casella per spuntare il giorno come completato. */
  /* scheda MODIFICABILE: il cliente può aggiungere esercizi dal telefono, e devono essere
     quelli che il coach ha davvero a catalogo, altrimenti all'import il TMS li carica senza
     muscoli né fattore (safe check 2). Quindi si allega l'elenco: nome + gruppo, solo gli
     esercizi da pesi (cardio e stretching non vanno nella scheda). ~30 KB, meno dei video. */
  const catalogo = modificabile ? (DOC.esercizi||[]).filter(e=>e&&e.nome&&!isCardio(e)&&!isStretching(e))
    .map(e=>({n:String(e.nome).trim(), g:String(e.macro||e.gruppo||'')})) : undefined;
  /* `corpo` (2026-11-15, bilancia Bluetooth nell'app del telefono): la formula della
     composizione corporea usa altezza, età e sesso, e alcune bilance li vogliono ricevere
     prima di misurare. Solo questi tre dati; 0 o '' se il profilo non li ha.
     Dal 26/11/2026 (fascia cardio nell'app del telefono) anche FC max e FC a riposo del Profilo, se
     scritte: servono alle zone del battito (senza FC max il telefono la stima dall'età, come il TMS).
     Dal 27/11/2026 anche peso e massa grassa (frazione): servono alla stima delle calorie bruciate del telefono */
  const u=DOC.dati_utente||{};
  const storia=storiaPerTelefono();   /* G34: «I miei record» */
  return {tipo:'tms-scheda', versione:1, app:APP_VERSION, modificabile:!!modificabile, rpe:useRpeActive(),
    profilo:{slug:activeProfile, nome:profNome()}, esportata:new Date().toISOString().slice(0,10),
    corpo:{altezza:+u.altezza||0, sesso:(u.sesso==='F'||u.sesso==='M')?u.sesso:'', eta:etaOf(u)||0, fcMax:+u.fcMax||0, fcRiposo:+u.fcRiposo||0,
      peso:+u.peso||0, massa_grassa:+u.massa_grassa||0,   /* peso e grasso: per la stima delle calorie del telefono (1.10.0) */
      /* per il suggerimento della dieta del telefono (1.11.0): la fase scelta, l'esperienza, metabolismo basale e livello di
         attività (il fabbisogno, se mancano i giorni col bracciale). Dati scritti nel profilo, non calcoli. */
      fase:['bulk','mant','cut'].includes(u.faseAlim)? u.faseAlim : '', esperienza:ESPERIENZE.includes(u.esperienza)? u.esperienza : '',
      metab_basale:+u.metab_basale||0, livello_attivita:+u.livello_attivita||0,
      /* E23 (telefono dalla 1.15): il peso obiettivo scritto dal coach e i punti della tendenza del peso che ha il PC (pesate e
         misure scritte a mano degli ultimi 120 giorni, [data, kg]): il telefono fa gli stessi calcoli sugli stessi punti */
      peso_obiettivo:(+u.peso_obiettivo>0)? +u.peso_obiettivo : 0, pesi:pesoPuntiTelefono(DOC),
      /* C17: il bisogno di sonno scritto dal coach (0 = quello per l'età, che il telefono calcola dall'età qui sopra) */
      sonno_bisogno:(+u.sonno_bisogno>=SONNO_MIN && +u.sonno_bisogno<=SONNO_MAX)? +u.sonno_bisogno : 0,
      /* C20: la prova più recente di Forma e andature (gara o Cooper: data, tipo, metri, secondi), solo se il coach ha acceso le
         andature nel Profilo; il telefono calcola VDOT e andature con le stesse formule. null = niente andature */
      andature:cfPerTelefono(),
      /* G34 (05/12/2026): per le leghe della corsa nei record del telefono, i dati SCRITTI che il telefono non ha (gare e test di
         «Test e gare», corse senza grezzo); le corse col GPS il telefono le ha già col loro grezzo. null = niente */
      corsa:corsaPerTelefono(), voga:vogaPerTelefono(),   /* G34: record del vogatore (08c-leghe-corsa.js) */
      /* 06/12/2026: l'informativa privacy firmata e registrata dal personal nel profilo (data scritta o messa caricando il foglio
         firmato; {mio:true} per il profilo del personal). null = non ancora: il telefono ricorda al cliente di firmarla e
         riportarla. Dati scritti; il nome del foglio resta sul PC */
      consenso:consensoPerTelefono(u),
      coach:coachPerTelefono(),   /* il tuo nome e i titoli dichiarati (15i-profilo-coach.js): con un titolo da dieta il telefono non mostra la «i» del piano */
     reportCliente:repcliPerTelefono(u, repcliLista(DOC)),   /* il report che chiede il personal (15g-report-cliente.js) */
     /* le kcal della dieta (07/12/2026): false = il telefono non le mostra (piano, pasti, dieta suggerita); l'unica scelta del
        personal su cosa vede il cliente, il resto lo sceglie il cliente in Impostazioni › Cosa vedi */
     kcalDieta:u.kcalDietaTel!==false},
    righe:rows, riscaldamento:warm, ultima:ultimaPerEsercizio(conAlt),
    scarico:scaricoAttivoPer('settimanale'),   /* settimana di scarico preparata dal personal (A3): il telefono mostra la pill */
    /* esercizi col bilanciere (attrezzatura del catalogo, B6): il telefono dice cosa caricare per lato */
    bilanciere:[...new Set(rows.filter(r=>String((esLookup(r.esercizio)||{}).attrezzatura||'').toLowerCase()==='bilanciere').map(r=>r.esercizio))],
    attrezzi:attrezziScheda(conAlt),   /* bilanciere, EZ e manubri (01/12/2026): il telefono dice cosa caricare, anche per le alternative */
    palestra:palestraPerTelefono(),   /* la palestra scelta dal coach per il set aperto (P1): null = valori di serie */
    video:videoMap, dieta:costruisciDietaJSON(), diete:dietePerTelefono(), catalogo:catalogo,   /* diete: periodi per la digestione (09g) */
    /* G34 (telefoni dalla 1.17): storia dei record, peso del corpo per settimana, quote del corpo libero, formula del massimale
       e giorni fatti (serie di costanza). Tutti dati grezzi o impostazioni: il telefono ricalcola */
    storia:storia, corpoSett:corpoSettPerTelefono(storia),
    quote:quotePerTelefono(Object.keys(storia).concat(conAlt.map(r=>r.esercizio), (catalogo||[]).map(e=>e.n))),
    e1rm:e1rmFormula(), rirNel1rm:useRirActive(), fatti:fattiPerTelefono()};
}

/* FOTO dal telefono → file binari in TMS_Dati/<profilo>/foto/ + metadati in corpo.json, identici alle
   foto aggiunte a mano dal tab Corpo (così Riproduzione e Confronto le leggono senza sapere da dove
   arrivano). Ritorna quante ne ha salvate. */
async function importaFotoRientro(foto){
  if(!Array.isArray(foto) || !foto.length || !profileDir) return 0;
  const n=await fotoUnisci(DOC, foto, async(fname, bytes)=>{ const fh=await fotoHandle(fname,true); const wr=await fh.createWritable(); await wr.write(bytes); await wr.close(); });
  if(n) persist('corpo');
  return n;
}
/* il cuore, su un profilo qualsiasi (T = DOC, o il corpo.json di un profilo non aperto): `scrivi(nome, byte)`
   mette il file nella cartella foto/ di quel profilo */
async function fotoUnisci(T, foto, scrivi){
  let n=0;
  /* `id` (dal telefono collegato, 2026-11-17): la stessa foto arrivata due volte non si duplica */
  const gia=new Set((T.foto||[]).map(x=>x&&x.id).filter(Boolean));
  for(const f of foto){
    const fid=String((f&&f.id)||'').slice(0,80);
    if(fid && gia.has(fid)) continue;
    const m=String((f&&f.img)||'').match(/^data:image\/([a-z0-9+]+);base64,(.+)$/i);
    if(!m) continue;
    let ext=m[1].toLowerCase(); if(ext==='jpeg') ext='jpg';
    if(['jpg','png','webp','gif'].indexOf(ext)<0) ext='jpg';
    let bytes;
    try{ const bin=atob(m[2]); bytes=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i); }
    catch(e){ logErrore('importFoto/base64', e); continue; }   /* immagine corrotta: si salta, ma resta tracciata */
    const fname='f'+Date.now()+'-'+Math.random().toString(36).slice(2,6)+'.'+ext;
    try{ await scrivi(fname, bytes); }
    catch(e){ logErrore('importFoto', e); continue; }
    /* `sostituisce` (2026-11-17): la foto è stata spostata o ritagliata sul telefono dopo che la vecchia era
       già partita. Prende il posto della vecchia (stessa data e vista), senza aggiungersi; il file vecchio
       resta su disco, non si cancella niente. */
    const sost=String((f&&f.sostituisce)||'').slice(0,80);
    const vecchia=sost? (T.foto||[]).find(x=>x&&x.id===sost) : null;
    if(vecchia){ vecchia.file=fname; if(fid){ vecchia.id=fid; gia.add(fid); } n++; continue; }
    const voce={file:fname,
      data:String((f&&f.data)||'').slice(0,10)||new Date().toISOString().slice(0,10),
      tag:String((f&&f.tag)||'').trim()};
    if(fid){ voce.id=fid; gia.add(fid); }
    (T.foto=T.foto||[]).push(voce);
    n++;
  }
  return n;
}
