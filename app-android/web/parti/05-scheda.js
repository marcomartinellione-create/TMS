/* ── storage della scheda: IndexedDB → fallback localStorage → memoria ── */
const SKEY='tms-scheda-corrente';
let memScheda=null;
function idbReq(mode,fn){ return new Promise((res,rej)=>{
  const r=indexedDB.open('tms-scheda-app',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('kv');
  r.onerror=()=>rej(r.error);
  r.onsuccess=()=>{ const db=r.result, tx=db.transaction('kv',mode), rq=fn(tx.objectStore('kv'));
    tx.oncomplete=()=>{ db.close(); res(rq&&rq.result); };
    tx.onerror=()=>{ db.close(); rej(tx.error); } };
});}
/* ── copia durevole delle chiavi 'tms-*' di localStorage. Nell'app Android, se il sistema
   chiude l'app di forza, localStorage perde le scritture recenti (anche di minuti prima);
   IndexedDB no. Ogni scrittura/cancellazione di una chiave 'tms-*' va anche in IndexedDB
   ('ls:'+chiave; null = cancellata) e all'avvio, prima di tutto, localStorage si rimette
   come in IndexedDB. La prima volta si copia in IndexedDB quello che c'è già. ── */
const DUR={coda:new Map(), timer:0, catena:Promise.resolve(), pronta:false};
function durChiave(k){ return typeof k==='string' && k.indexOf('tms-')===0 && !/^tms-(scheda-corrente|foto-|pesate-)/.test(k); }  /* quelle stanno già in IndexedDB */
function durLS(){ try{ return window.localStorage; }catch(e){ return null; } }
function durScarica(){ DUR.timer=0; if(!DUR.coda.size) return DUR.catena;
  const voci=[...DUR.coda]; DUR.coda.clear();
  return DUR.catena=DUR.catena.then(()=>idbReq('readwrite',st=>{ voci.forEach(([k,v])=>st.put(v,'ls:'+k)); })).catch(()=>{}); }
(function(){
  if(typeof indexedDB==='undefined' || typeof Storage==='undefined') return;
  const P=Storage.prototype, set0=P.setItem, del0=P.removeItem;
  const metti=(st,k,v)=>{ if(st===durLS() && durChiave(k)){ DUR.coda.set(k,v); if(!DUR.timer) DUR.timer=setTimeout(durScarica,0); } };
  P.setItem=function(k,v){ set0.call(this,k,v); metti(this,String(k),String(v)); };
  P.removeItem=function(k){ del0.call(this,k); metti(this,String(k),null); };
  DUR.set0=set0; DUR.del0=del0;
})();
async function durRipristina(){
  const ls=durLS(); if(!ls || !DUR.set0) return false;
  let cambiaLingua=false;
  try{
    const voci=[];
    await idbReq('readonly',st=>{ const c=st.openCursor(IDBKeyRange.bound('ls:','ls:￿'));
      c.onsuccess=()=>{ const cur=c.result; if(cur){ voci.push([String(cur.key).slice(3), cur.value]); cur.continue(); } }; return null; });
    if(!voci.some(([k])=>k==='tms-durevole')){
      for(let i=0;i<ls.length;i++){ const k=ls.key(i); if(durChiave(k)) DUR.coda.set(k, ls.getItem(k)); }
      DUR.coda.set('tms-durevole','1'); await durScarica();
    } else voci.forEach(([k,v])=>{
      if(!durChiave(k) || k==='tms-durevole' || ls.getItem(k)===v) return;
      try{ if(v==null) DUR.del0.call(ls,k); else DUR.set0.call(ls,k,String(v)); }catch(e){}
      if(k==='tms-scheda-lang' && ls.getItem(k)===v) cambiaLingua=true; });
  }catch(e){}
  DUR.pronta=true; return cambiaLingua; }
async function salvaScheda(dati){ memScheda=dati; const s=JSON.stringify(dati);
  try{ if(typeof indexedDB!=='undefined'){ await idbReq('readwrite',st=>st.put(s,SKEY)); return; } }catch(e){}
  try{ localStorage.setItem(SKEY,s); }catch(e){} }
async function leggiScheda(){ if(memScheda) return memScheda;
  try{ if(typeof indexedDB!=='undefined'){ const s=await idbReq('readonly',st=>st.get(SKEY)); if(s) return memScheda=JSON.parse(s); } }catch(e){}
  try{ const s=localStorage.getItem(SKEY); if(s) return memScheda=JSON.parse(s); }catch(e){}
  return null; }

/* ── stato ── */
let SCHEDA=null, GIORNI=[], BK='', WROWS=[], ridSeq=0;
const stOk=(()=>{ try{ localStorage.setItem('t','1'); localStorage.removeItem('t'); return true; }catch(e){ return false; } })();

function validaScheda(d){ return d && d.tipo==='tms-scheda' && Array.isArray(d.righe) && d.righe.length>0; }
function giorniDi(righe){ const seen=[]; righe.forEach(r=>{ const g=String(r.giorno||''); if(g&&seen.indexOf(g)<0) seen.push(g); }); return seen; }

/* ── modello di lavoro (WROWS): righe MODIFICABILI con id STABILE (rid). Parte dalle
      righe del coach (rid = indice) e, se la bozza contiene la struttura salvata
      (_wrows: aggiunte/eliminazioni/rinomine/spostamenti/★ test), riprende quella.
      I valori «fatti» (serie/rip/peso/RIR/note) restano nei campi + bozza piatta come prima. ── */
function normRow(r,rid){ return {rid:+rid, uid:String(r.uid||''), giorno:String(r.giorno||''), esercizio:String(r.esercizio||''),
  note:r.note||'', video:r.video||'', serie:+r.serie||0, rip:+r.rip||0, peso:+r.peso||0,
  rir:(r.rir===''||r.rir==null)?null:+r.rir, rest:r.rest||'', custom:!!r.custom, test:!!r.test,
  pct:(r.pct===''||r.pct==null||!(+r.pct>0))?null:+r.pct,   /* % del massimale scritta dal coach (A4): solo da leggere */
  /* B8: alternative del coach (scheda da file; con la scheda collegata arrivano negli extra), esercizio scelto dal cliente
     al posto di quello della scheda e, finché è cambiato, i campi di prima (per tornare all'originale) */
  alt:Array.isArray(r.alt)? r.alt.map(x=>String((x && typeof x==='object')? (x.n||'') : (x||'')).trim()).filter(Boolean) : null, sost:String(r.sost||'').trim(),
  altv:(r.altv && typeof r.altv==='object')? r.altv : null,   /* kg e ripetizioni del coach per le alternative (scheda da file) */
  piano:(r.piano && typeof r.piano==='object')? r.piano : null,
  noteCli:String(r.noteCli||'')}; }   /* la nota del cliente (scheda collegata), come l'ha unita il PC */
function buildWrows(){
  WROWS=[]; ridSeq=0; let saved=null;
  if(stOk){ try{ const raw=localStorage.getItem(BK); if(raw){ const o=JSON.parse(raw); if(Array.isArray(o._wrows)&&o._wrows.length) saved=o._wrows; } }catch(e){} }
  WROWS=saved ? saved.map((r,i)=>normRow(r,(r.rid==null?i:r.rid))) : SCHEDA.righe.map((r,i)=>normRow(r,i));
  WROWS.forEach(r=>{ if(r.rid>=ridSeq) ridSeq=r.rid+1; });
}
function rowById(rid){ rid=+rid; return WROWS.find(r=>r.rid===rid); }
function wrowsDelGiorno(g){ return WROWS.filter(r=>r.giorno===g); }
/* scheda MODIFICABILE (scelta dal coach all'export): abilita aggiungi/elimina/modifica/★.
   Se il campo manca (file vecchi) → scheda FISSA. Il timer resta in entrambe le modalità. */
function canEdit(){ return !!(SCHEDA && SCHEDA.modificabile); }
/* il coach usa il Session-RPE? Se il file non lo dice (schede vecchie) si assume SÌ. */
function useRpeScheda(){ return !(SCHEDA && SCHEDA.rpe===false); }
/* riscaldamento del giorno (sola lettura, NON torna nel rientro). Assente nei file vecchi. */
function warmDelGiorno(g){ return ((SCHEDA&&SCHEDA.riscaldamento)||[]).filter(r=>r&&String(r.giorno||'')===g&&String(r.esercizio||'').trim()); }
/* «l'ultima volta» dallo Storico del TMS (mappa nome esercizio → {peso,rip,rir}) */
function ultimaDi(nome){ const u=(SCHEDA&&SCHEDA.ultima)||null; return (u&&u[String(nome||'').trim()])||null; }

/* ── render ── */
function avvia(){
  const ben=$('benvenuto');
  document.querySelectorAll('.day-page').forEach(p=>p.remove());
  if(!SCHEDA){ { const ct=$('ciao-t'); if(ct) ct.hidden=true; $('sub').hidden=false; $('sub').textContent=tt("Il taccuino digitale del Training Monitor System: qui annoti l'allenamento in palestra."); }
    ben.hidden=false; ['menu','home','alim','foto','bil','fc','sal','col'].forEach(s=>{ $(s).hidden=true; }); mostraInstallHint(); colRender(); avvPianifica(); return; }
  ben.hidden=true;
  GIORNI=giorniDi(SCHEDA.righe);
  BK='tms-bozza-'+(((SCHEDA.profilo||{}).slug)||'cliente')+'-'+(SCHEDA.esportata||'');
  buildWrows();
  WROWS.forEach(r=>{ if(r.giorno && GIORNI.indexOf(r.giorno)<0) GIORNI.push(r.giorno); });
  { const ct=$('ciao-t'), nome=((SCHEDA.profilo||{}).nome)||''; if(ct){ ct.textContent=tt('Ciao')+(nome?' '+nome:''); ct.hidden=false; } }
  $('sub').hidden=true;   /* con la scheda, in alto c'è solo «Ciao Nome» */
  $('scheda-info').innerHTML=ico('appunti')+'<span>'+tt('Scheda del')+' <b>'+esc((SCHEDA.profilo||{}).nome||'')+'</b> · '+tt('esportata il')+' <b>'+esc(corsaDataTel(SCHEDA.esportata||'?'))+'</b>'+(SCHEDA.app?' · TMS v'+esc(SCHEDA.app):'')+'</span>'+pillScarico();
  colIntestazione();
  $('vai-alim').disabled=!haDietaScheda();
  alimMeta();
  renderAlim();
  renderScheda();
  fotoLeggi().then(f=>{ FOTO=f||{}; renderFoto(); }).catch(()=>{ FOTO={}; renderFoto(); });
  /* pesate della bilancia (per profilo): quelle salvate senza composizione la prendono adesso,
     se la scheda porta altezza ed età */
  PESATE=[]; PES_TOGLI=''; bilAggiornaMenu();
  pesLeggi().then(l=>{ PESATE=Array.isArray(l)?l:[]; const prima=JSON.stringify(PESATE);
    /* la composizione dalle impedenze, ogni volta (le pesate di prima la avevano salvata: al prossimo salvataggio se ne va) */
    PESATE.forEach(p=>{ if(p&&p.imp) pesComponi(p); });
    if(JSON.stringify(PESATE)!==prima) pesSalva(); renderBil(); avvPianifica(); }).catch(()=>{ PESATE=[]; renderBil(); });
  /* sedute della fascia cardio (per profilo) e registrazione rimasta a metà */
  SEDUTE_FC=[]; fcAggiornaMenu(); fcCarica().catch(()=>{});
  /* seduta in corso (aperta aprendo un giorno) e battito delle sedute coi pesi */
  SED.s=null; SED.chiudi=false; SED.dimenticata=false; sedTimer(); SEDUTE_PESI_FC=[]; sedCarica().catch(()=>{});
  mostra('menu'); mostraInstallHint(); colRender(); avvPianifica();
}
/* ricostruisce lista giorni e pagine-giorno dal modello WROWS; poi riaggancia gli
   eventi, ricarica i valori compilati (bozza piatta) e gli stati ✔ */
function renderScheda(){
  $('meta-scheda').textContent=GIORNI.length+' '+tt(GIORNI.length===1?'giorno':'giorni')+' · '+WROWS.length+' '+tt(WROWS.length===1?'esercizio':'esercizi');
  let days='';
  GIORNI.forEach((g,gi)=>{ const cnt=wrowsDelGiorno(g).length;
    days+='<button type="button" class="day-card" data-go="'+gi+'">'+
      '<span class="day-l"><span class="day-name">'+esc(g)+'</span><span class="day-meta" id="dmeta-'+gi+'">'+cnt+' '+tt(cnt===1?'esercizio':'esercizi')+'</span></span>'+
      '<span class="day-r"><span class="day-done" id="stato-'+gi+'"></span><span class="chev">'+ico('avanti')+'</span></span></button>'; });
  $('days').innerHTML=days;
  let pagine=''; GIORNI.forEach((g,gi)=>{ pagine+=paginaGiorno(g,gi); });
  $('pagine').innerHTML=pagine;
  wire(); caricaBozza(); aggiornaStato(); palRigheTutte();
}
/* una giornata = una SEDUTA in fasi: 🔥 riscaldamento (se c'è) · 🏋 esercizi · ✅ fine */
function paginaGiorno(g,gi){
  const warm=warmDelGiorno(g), haW=warm.length>0;
  const rows=wrowsDelGiorno(g);
  let esercizi=''; rows.forEach(r=>{ esercizi+=rigaEsercizio(r); });
  const faseW=haW?('<div class="fase" data-fase="w" hidden><div class="box">'+
      warm.map(r=>{
        const vb=(r.video&&SCHEDA.video&&SCHEDA.video[r.video])?'<button type="button" class="vbtn solo" data-v="'+esc(r.video)+'" title="'+esc(tt('Guarda il video'))+'" aria-label="'+esc(tt('Guarda il video'))+'">'+ico('play','p')+'</button>':'';
        /* cardio di base (tapis roulant, cyclette…): solo i minuti; stretching: serie×rip */
        const q=(+r.min||0)?((+r.min)+' '+tt('min')):((+r.serie||0)?((+r.serie)+'×'+(+r.rip||0)):'');
        return '<div class="w-row"><span class="w-nm">'+esc(r.esercizio)+(r.note?'<span class="w-note"> · '+esc(r.note)+'</span>':'')+'</span>'+
          (q?'<span class="w-q">'+q+'</span>':'')+vb+'</div>'; }).join('')+
      '</div><div class="fine">'+tt('Solo da leggere: il riscaldamento lo decide il coach e non torna indietro.')+'</div></div>'):'';
  return '<div class="day-page" id="day-'+gi+'" hidden>'+
    '<div class="giorno-testa"><div class="prog"><i id="prog-'+gi+'"></i></div><div class="plab" id="plab-'+gi+'"></div></div>'+
    /* le linguette solo col riscaldamento; senza, resta la sola lista degli esercizi (niente tab inutile) */
    (haW?'<div class="fasi">'+
      '<button type="button" data-f="w" data-gi="'+gi+'">'+tt('Riscaldamento')+'</button>'+
      '<button type="button" data-f="e" data-gi="'+gi+'" class="on">'+tt('Esercizi')+'</button>'+
    '</div>':'')+
    faseW+
    '<div class="fase" data-fase="e">'+esercizi+
      (canEdit()?'<button type="button" class="add-ex" data-add="'+gi+'">'+ico('piu')+tt('Aggiungi esercizio')+'</button>':'')+
      /* la fine giornata: prima in una tab «Fine» a parte, dall'11/12/2026 è il box in fondo agli esercizi (Marco) */
      '<div class="seduta fine-box" id="fine-'+gi+'"><div class="seduta-t">'+tt('Fine giornata')+'</div>'+
      /* il coach usa la fatica di seduta? se no (campo `rpe` false nel file) niente RPE e
         durata: resta solo la casella per dire «questo giorno l'ho fatto». */
      (useRpeScheda()
        ? '<div class="f"><label>'+tt('Fatica seduta (RPE 0–10)')+'</label><input id="rpe-'+gi+'" type="number" inputmode="decimal" min="0" max="10" step="0.5" placeholder="–"></div>'+
          '<div class="f"><label>'+tt('Durata (min)')+'</label><input id="min-'+gi+'" type="number" inputmode="numeric" min="0" step="1" placeholder="–"></div>'
        : '<label class="f fatto"><input id="fatto-'+gi+'" type="checkbox"><span>'+tt('Giorno completato')+'</span></label>')+
      (colCollegata()? '<div class="f note"><label for="nd-'+gi+'">'+tt('Nota per il tuo personal')+'</label><input class="nome" id="nd-'+gi+'" type="text" maxlength="300" placeholder="'+esc(tt('com’è andata la giornata?'))+'"></div>' : '')+
      '<div class="rec-oggi" id="recoggi-'+gi+'" hidden></div>'+   /* G34 */
      '</div>'+
      '<button type="button" class="btn-lite" data-back>'+ico('indietro')+tt('Torna ai giorni')+'</button>'+
    '</div>'+
    '</div>';
}
/* il previsto del personal (07/12/2026, piano e fatto): il PC lo manda negli extra (previsto = {uid: [serie, rip, kg, RIR]}), così
   resta a vista nel sommario anche dopo che il cliente ci ha scritto sopra. Un TMS più vecchio non lo manda: niente riga */
function previstoTel(r){
  const v=((SCHEDA && SCHEDA.extra && SCHEDA.extra.previsto)||{})[r && r.uid]; if(!Array.isArray(v)) return '';
  return tt('previsto')+' '+(+v[0]||0)+' × '+(+v[1]||0)+' × '+(+v[2]||0)+' kg'+((v[3]!=null && v[3]!=='')? ' · RIR '+(+v[3]) : ''); }
/* riga esercizio: sommario compatto sempre visibile + corpo coi campi (si apre a schermo
   pieno sulla STESSA riga: un solo set di input nel DOM, gli id restano s-/r-/p-/rir-/n-). */
function rigaEsercizio(r){
  const i=r.rid, ed=canEdit();
  const rir=(r.rir===''||r.rir==null)?null:+r.rir;
  const coll=colCollegata();
  /* B8: con la sostituzione la riga è dell'esercizio fatto (nome, video, ultima volta, cosa caricare); la % del
     massimale è di quello della scheda e non si mostra */
  const fatto=nomeFatto(r), sost=fatto!==r.esercizio, alt=altDiRiga(r);
  const pc=(!sost && r.pct!=null&&+r.pct>0)? (+r.pct)+' %' : '';
  const prev=coll? [sost? '' : previstoTel(r), r.rest?('rest '+esc(r.rest)):'', pc].filter(Boolean).join(' · ') : (+r.serie||0)+' × '+(+r.rip||0)+' × '+(+r.peso||0)+' kg'+(pc?' ('+pc+')':'')+(rir!=null?(' · RIR '+rir):'')+(r.rest?(' · rest '+esc(r.rest)):'');
  const u=ultimaDi(fatto);
  const ultima=u?('<div class="ex-last">'+tt('ultima volta:')+' <b>'+(+u.peso||0)+' kg × '+(+u.rip||0)+'</b>'+(u.rir!=null?(' · RIR '+u.rir):'')+'</div>'):'';
  const vid=sost? videoDiNome(fatto) : r.video;
  const vb=(vid&&SCHEDA.video&&SCHEDA.video[vid])?'<button type="button" class="vbtn" data-v="'+esc(vid)+'" title="'+esc(tt('Guarda il video'))+'">'+ico('play','p')+tt('Video')+'</button>':'';
  const sec=restSec(r.rest);
  const rec=sec>0?'<button type="button" class="mini rec" data-rec="'+i+'" title="'+esc(tt('Avvia il timer di recupero'))+'">'+ico('timer','p')+fmtSec(sec)+'</button>':'';
  const star='<button type="button" class="mini'+(r.test?' on':'')+'" data-star="'+i+'" title="'+esc(tt('Segna come test del massimale (1RM): il coach lo vedrà a parte, escluso dalla progressione.'))+'">'+ico('stella','p')+tt('Test')+'</button>';
  return '<div class="ex-row'+(r.custom?' custom':'')+'" id="ex-'+i+'">'+
    '<div class="ex-sum">'+
      '<div class="ex-hd"><span class="ex-nm">'+esc(fatto||tt('Nuovo esercizio'))+'</span>'+
        (r.custom?'<span class="ex-tag">'+tt('aggiunto')+'</span>':'')+
        /* B8 (Marco, 02/12): nel sommario, non nella fila dei pulsanti; solo se il coach ha dato alternative */
        ((alt.length||sost)?'<button type="button" class="ex-tag" data-cambia="'+i+'" aria-label="'+esc(tt('Cambia esercizio'))+'">⇄ '+tt('Cambia')+'</button>':'')+
        '<span class="ex-tag ex-rec" data-rid="'+i+'" hidden>'+ico('coppa','p')+tt('Record')+'</span>'+   /* G34: sopra ogni settimana prima */
        /* la spunta: verde se fatto, tratteggiata se no; toccata fa come «Fatto» (Marco, 07/12/2026) */
        '<button type="button" class="ex-ck'+(exFatto(i)?' on':'')+'" id="ck-'+i+'" data-okc="'+i+'" aria-pressed="'+(exFatto(i)?'true':'false')+'" aria-label="'+esc(tt('Fatto'))+'" title="'+esc(tt('Segna l’esercizio come fatto (come previsto, o coi valori che hai scritto); toccalo di nuovo per toglierlo'))+'">'+(exFatto(i)?SPUNTA:'')+'</button></div>'+
      (sost?'<div class="ex-sub">⇄ '+tt('al posto di')+' <b>'+esc(r.esercizio)+'</b></div>':'')+
      ((r.custom||!prev)?'':'<div class="ex-sub">'+prev+'</div>')+ultima+
    '</div>'+
    '<div class="ex-body">'+
      (r.note?'<div class="ex-coach">'+esc(r.note)+'</div>':'')+
      '<div class="grid2">'+
        '<div class="fld"><label>'+tt('Serie')+'</label><input id="s-'+i+'" type="number" inputmode="numeric" min="0" step="1" value="'+(+r.serie||'')+'"></div>'+
        '<div class="fld"><label>'+tt('Rip.')+'</label><input id="r-'+i+'" type="number" inputmode="numeric" min="0" step="1" value="'+(+r.rip||'')+'"></div>'+
        '<div class="fld"><label>'+tt('Peso')+' (kg)</label><input id="p-'+i+'" type="number" inputmode="decimal" min="0" step="0.5" value="'+(+r.peso||'')+'"></div>'+
        '<div class="fld"><label>RIR</label><input id="rir-'+i+'" type="number" inputmode="numeric" min="0" max="9" step="1" value="'+(coll&&rir!=null?rir:'')+'" placeholder="–" title="'+esc(tt('Quante ripetizioni avevi ancora in canna: si compila DOPO l’allenamento'))+'"></div>'+
        '<div class="fld wide"><label>'+tt('Note')+'</label><input id="n-'+i+'" type="text" value="'+(coll?esc(r.noteCli||''):'')+'" placeholder="'+esc(tt('com’è andata?'))+'"></div>'+
      '</div>'+
      (attrezzoDi(fatto)?'<div class="ex-dischi" id="dischi-'+i+'"></div>':'')+
      '<div class="ex-actions">'+vb+rec+(ed?(star+
        '<button type="button" class="mini solo dx" data-edit="'+i+'" title="'+esc(tt('Modifica'))+'" aria-label="'+esc(tt('Modifica'))+'">'+ico('matita')+'</button>'+
        '<button type="button" class="mini del solo" data-del="'+i+'" title="'+esc(tt('Elimina'))+'" aria-label="'+esc(tt('Elimina'))+'">'+ico('cestino')+'</button>'):'')+'</div>'+
      (ed?'<div class="ex-edit" id="edit-'+i+'" hidden></div>':'')+
    '</div></div>';
}
function mostra(id){ ['menu','home','rec','alim','foto','bil','fc','sal','col'].forEach(s=>{ $(s).hidden=(id!==s); });
  notifAggiorna();   /* i pallini delle notifiche: si cambia pagina (i gialli visti si spengono uscendo) */
  if(id!=='bil') bilEsci();   /* fuori dalla pagina Bilancia il Bluetooth si ferma */
  if(id!=='fc' && id!=='col' && id!=='sal') fcLasciaPagina();   /* la fascia collegata resta collegata; la ricerca si ferma */
  if(id==='menu'){ colPresto(); alimMeta(); }   /* di nuovo al menu: è il momento giusto per gli aggiornamenti dal PC */
  document.querySelectorAll('.day-page').forEach(p=>{ p.hidden=(p.id!==id); });
  try{ sedZona(); }catch(e){}   /* i dettagli dell'allenamento in corso seguono su ogni pagina */
  try{ window.scrollTo(0,0); }catch(e){} }
/* ── barra in alto: il marchio al menu; nelle altre schermate «‹ indietro» e il titolo. Si aggiorna
      da sola quando una schermata compare o sparisce (attributo hidden): così ogni strada (menu,
      tasto indietro del telefono, promemoria, collegamento) la tiene giusta. ── */
const BARRA_TIT={home:'Allenamento', rec:'I miei record', alim:'Alimentazione', foto:'Foto progressi', bil:'Bilancia', fc:'Cardio', sal:'Salute', col:'Impostazioni'};
function barraAggiorna(){
  if(!document || !document.body || !$('barra-ind')) return;   /* pagina già chiusa */
  const giorno=[...document.querySelectorAll('.day-page')].find(p=>!p.hidden);
  const id=giorno? 'giorno' : (Object.keys(BARRA_TIT).find(x=>$(x)&&!$(x).hidden)||'menu');
  let tit='', ind='';
  if(giorno){ tit=GIORNI[+giorno.id.slice(4)]||''; ind=tt('Giorni'); }
  else if(id!=='menu'){ tit=tt(BARRA_TIT[id]); ind=(id==='col'&&!SCHEDA)? tt('Indietro') : (id==='fc'||id==='rec')? tt('Allenamento') : tt('Menu');
    if(id==='rec' && (REC_SEL || REC_SCEGLI || REC_CORSA)){ tit=REC_CORSA? corsaNomeTel(corsaRiga(REC_CORSA)) : REC_SEL || tt('Scegli gli esercizi'); ind=tt('I miei record'); }
    if(id==='col' && IMP_SEZ){ const v=IMP_VOCI.find(x=>x[0]===IMP_SEZ); if(v) tit=tt(v[1]); ind=tt('Impostazioni'); } }
  if(document.body.dataset.schermo!==id){ document.body.dataset.schermo=id; try{ window.scrollTo(0,0); }catch(e){} }
  $('barra-ind').hidden=(id==='menu'); $('barra-ind-t').textContent=ind;
  $('barra-titolo').hidden=(id==='menu'); $('barra-titolo').textContent=tit;
  $('barra-marchio').hidden=(id!=='menu');
  sedZona();
}
$('barra-ind').onclick=()=>navIndietro();
{ const oss=new MutationObserver(barraAggiorna);
  ['benvenuto','menu','home','rec','alim','foto','bil','fc','sal','col'].forEach(x=>{ const el=$(x); if(el) oss.observe(el,{attributes:true,attributeFilter:['hidden']}); });
  oss.observe($('pagine'),{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']}); }
/* fase visibile dentro la pagina-giorno ('w' riscaldamento · 'e' esercizi, con in fondo il box di fine giornata) */
function mostraFase(gi,fase){
  const page=$('day-'+gi); if(!page) return;
  page.querySelectorAll('.fase').forEach(f=>{ f.hidden=(f.dataset.fase!==fase); });
  page.querySelectorAll('.fasi button').forEach(b=>{ b.classList.toggle('on', b.dataset.f===fase); });
  try{ window.scrollTo(0,0); }catch(e){}
}
/* apre il giorno: parte dal riscaldamento se c'è e non hai ancora segnato niente */
function apriGiorno(gi){
  if(allenBloccato({giorno:GIORNI[gi]})) return;
  const g=GIORNI[gi]; mostra('day-'+gi);
  const haW=warmDelGiorno(g).length>0;
  const iniziato=wrowsDelGiorno(g).some(r=>exFatto(r.rid));
  mostraFase(gi,(haW&&!iniziato)?'w':'e');
  sedApri(gi);   /* la seduta parte qui (e non riparte se è già aperta) */
}
/* ── IL TUO PERSONAL (07/12/2026): il PC manda in SCHEDA.corpo.coach il nome del personal e i titoli che ha dichiarato nel
      suo profilo (15i-profilo-coach.js), con ordine o ente e numero, così il cliente può controllarli (Impostazioni › TMS sul
      PC). Con un titolo che in Italia permette la dieta su misura (medico, dietologo, biologo nutrizionista, dietista) la «i»
      del piano alimentare non si mostra; nemmeno sul profilo del personal stesso o col TMS solo per sé (corpo.consenso
      {mio:true}). Niente si salva: arriva con la scheda. ── */
const COACH_TIPI={'pt':'Personal trainer o istruttore', 'scienze-motorie':'Laurea in scienze motorie', 'preparatore':'Preparatore atletico', 'medico':'Medico',
  'dietologo':'Medico dietologo', 'biologo-nutrizionista':'Biologo nutrizionista', 'dietista':'Dietista', 'fisioterapista':'Fisioterapista', 'altro':'Altro'};
const COACH_DIETA_TEL=['medico', 'dietologo', 'biologo-nutrizionista', 'dietista'];
function coachTel(){ const c=SCHEDA && SCHEDA.corpo && SCHEDA.corpo.coach; if(!c || typeof c!=='object') return null;
  return {nome:String(c.nome||''), titoli:(Array.isArray(c.titoli)? c.titoli : []).filter(x=>x && COACH_TIPI[x.tipo])}; }
function pianoMio(){ const c=SCHEDA && SCHEDA.corpo; return !!(c && c.consenso && c.consenso.mio); }
function dietaInfoServe(){ if(pianoMio()) return false; const c=coachTel(); return !(c && c.titoli.some(x=>COACH_DIETA_TEL.includes(x.tipo))); }
function coachTelHtml(){ const c=coachTel(); if(!c || pianoMio() || !(c.nome || c.titoli.length)) return '';
  return '<span>'+esc(tt('Il tuo personal'))+(c.nome? ': <b>'+esc(c.nome)+'</b>' : '')+'</span>'+
    c.titoli.map(x=>'<small>'+esc([tt(COACH_TIPI[x.tipo]), String(x.descrizione||''), [String(x.ente||''), x.numero? tt('n.')+' '+x.numero : ''].filter(Boolean).join(' ')].filter(Boolean).join(' · '))+'</small>').join(''); }
/* piano alimentare del coach (sola lettura): pasti nell'ordine del piano, grammi in evidenza */
function renderAlim(){
  notifAggiorna();
  const box=$('alim-body'); if(!box) return; const D=SCHEDA&&SCHEDA.dieta;
  if(!D||!Array.isArray(D.righe)||!D.righe.length){ box.innerHTML='<div class="avviso">'+tt('Il coach non ha incluso l’alimentazione in questo file.')+'</div>'; return; }
  const pasti=[], byP={};
  D.righe.forEach(r=>{ const m=(r.pasto||'').trim()||'Piano'; if(!byP[m]){ byP[m]=[]; pasti.push(m); } byP[m].push(r); });
  const mac=(v,n)=>'<span><b>'+(+v||0)+' <small>g</small></b><i>'+tt(n)+'</i></span>';
  /* (i) in alto a sinistra: cos'è il piano e chi in Italia può fare una dieta su misura (Marco, 07/12/2026) */
  let h='<div class="box alim-sint"><div class="alim-piano"><span class="alim-piano-t">'+(dietaInfoServe()? infoBtn('dieta-piano') : '')+'<span>'+tt('Piano')+'</span></span><b>'+esc(tt(D.label||D.fase||''))+'</b></div>'+
    (D.tot?((kcalDieta()? '<div class="alim-kcal"><b>'+(D.tot.kcal||0)+'</b><span>'+tt('kcal/giorno')+'</span></div>' : '')+   /* le kcal: le nasconde il personal */
      '<div class="alim-macro">'+mac(D.tot.proteine,'Proteine')+mac(D.tot.grassi,'Grassi')+mac(D.tot.carboidrati,'Carboidrati')+'</div>'):'')+
    '<div class="alim-nota">'+tt('Segui i grammi indicati: è il piano della tua fase attuale (lo cambia il coach).')+'</div></div>';
  pasti.forEach(m=>{ const rs=byP[m]; const kc=Math.round(rs.reduce((a,r)=>a+(+r.kcal||0),0));
    h+='<div class="box"><div class="pasto-t"><span class="ex-nm">'+esc(m)+'</span>'+(kcalDieta()? '<span class="al-kcal">'+kc+' kcal</span>' : '')+'</div>'+
      rs.map(r=>'<div class="al-row"><span class="al-nome">'+esc(r.alimento)+'</span><span class="al-g">'+(+r.grammi||0)+' g</span>'+(kcalDieta()? '<span class="al-kcal">'+Math.round(+r.kcal||0)+' kcal</span>' : '')+'</div>').join('')+'</div>'; });
  const adesso=new Date();
  box.innerHTML=dietaDomanda(adesso)+h+dietaCalendario(adesso);
  box.querySelectorAll('[data-dq]').forEach(b=>{ b.onclick=()=>{ dietaSegna(b.getAttribute('data-dd'), b.getAttribute('data-dq')); }; });
  /* tocco su un giorno: si seleziona (matita) e sotto il calendario si sceglie fra «seguita» e «non seguita» */
  box.querySelectorAll('[data-dg]').forEach(b=>{ b.onclick=()=>{ const d=b.getAttribute('data-dg'); DIETA_SEL=(DIETA_SEL===d)? '' : d; renderAlim();
    const m=$('dieta-mod'); if(m && m.scrollIntoView) try{ m.scrollIntoView({block:'nearest', behavior:'smooth'}); }catch(e){} }; });
  box.querySelectorAll('[data-dv]').forEach(b=>{ b.onclick=()=>{ const d=DIETA_SEL; DIETA_SEL=''; dietaSegna(d, b.getAttribute('data-dv')); }; });
  box.querySelectorAll('[data-dx]').forEach(b=>{ b.onclick=()=>{ DIETA_SEL=''; renderAlim(); }; });
  box.querySelectorAll('[data-dm]').forEach(b=>{ b.onclick=()=>{ const oggi=dataLoc(new Date()).slice(0,7), m=DIETA_MESE||oggi;
    const d=new Date(+m.slice(0,4), +m.slice(5,7)-1+(+b.getAttribute('data-dm')), 1), nuovo=dataLoc(d).slice(0,7);
    DIETA_MESE=nuovo>=oggi? '' : nuovo; DIETA_SEL=''; renderAlim(); }; });
}
/* ── 🍽 DIETA SEGUITA? (richiesta di Marco, 25/11/2026). Dall'ora dei promemoria (di serie le 21)
      l'Alimentazione chiede se oggi il piano è stato rispettato; se ieri è rimasto in sospeso, lo chiede
      fino all'ora dei promemoria del giorno dopo. Il calendario mostra i giorni: verde sì, rosso no;
      toccando un giorno lo si cambia (sì → no → vuoto). Sta sul telefono (chiave per profilo, nella copia
      durevole) e ogni cambio va al PC del personal come le pesate: un file cifrato sull'hub
      (tipo 'tms-dieta', con l'ora del cambio), che il PC salva nel profilo e toglie. `mod` = ora
      dell'ultimo cambio di ogni giorno, `ev` = quando è partito, `pc` = il cambio che il PC ha confermato. ── */
let DIETA_MESE='';   /* 'AAAA-MM' del calendario in vista; vuoto = il mese in corso */
let DIETA_SEL='';    /* il giorno toccato nel calendario, in modifica */
function dietaKey(){ return 'tms-dieta-'+(((SCHEDA&&SCHEDA.profilo)||{}).slug||'cliente'); }
function dietaLeggi(){
  try{ const o=JSON.parse(localStorage.getItem(dietaKey())||'null');
    if(o && typeof o==='object' && o.giorni && typeof o.giorni==='object'){
      const mappa=x=>(x && typeof x==='object')? x : {};
      const r={dal:String(o.dal||''), giorni:o.giorni, mod:mappa(o.mod), ev:mappa(o.ev), pc:mappa(o.pc)};
      Object.keys(r.giorni).forEach(d=>{ if(!r.mod[d]) r.mod[d]=d+'T12:00:00.000Z'; });   /* segnati prima che andassero al PC */
      return r; } }catch(e){}
  return {dal:'', giorni:{}, mod:{}, ev:{}, pc:{}}; }
function dietaId(d, mod){ return 'dieta|'+d+'|'+(Date.parse(mod)||0).toString(36); }
function dietaScrivi(o){ try{ localStorage.setItem(dietaKey(), JSON.stringify(o)); }catch(e){} }
function haDietaScheda(){ const d=SCHEDA&&SCHEDA.dieta; return !!(d&&Array.isArray(d.righe)&&d.righe.length); }
/* il primo giorno con un piano sul telefono: prima di quello non si chiede niente */
function dietaDal(adesso){ const o=dietaLeggi(); if(!o.dal && haDietaScheda()){ o.dal=dataLoc(adesso||new Date()); dietaScrivi(o); } return o.dal; }
function dietaMinuti(){ const hm=avvConf().ora.split(':').map(Number); return hm[0]*60+hm[1]; }
/* il giorno da chiedere adesso: oggi dall'ora dei promemoria; prima di quell'ora ieri, se è in sospeso */
function dietaDaChiedere(adesso){
  adesso=adesso||new Date(); if(!haDietaScheda()) return null;
  const dal=dietaDal(adesso), g=dietaLeggi().giorni, oggi=dataLoc(adesso);
  if(adesso.getHours()*60+adesso.getMinutes()>=dietaMinuti()) return g[oggi]? null : oggi;
  const ieri=dataLoc(new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate()-1));
  return (!g[ieri] && dal && ieri>=dal)? ieri : null; }
function dietaSegna(data, val){
  if(!/^\d{4}-\d\d-\d\d$/.test(String(data||''))) return;
  const o=dietaLeggi();
  if(val==='si'||val==='no') o.giorni[data]=val; else delete o.giorni[data];
  if(!o.dal || data<o.dal) o.dal=data;
  o.mod[data]=new Date().toISOString(); delete o.ev[data];   /* parte al PC al prossimo giro */
  dietaScrivi(o); azioneSegna(); renderAlim(); alimMeta(); avvPianifica(); colPresto(); }
function dietaDomanda(adesso){
  const d=dietaDaChiedere(adesso); if(!d) return '';
  const oggi=d===dataLoc(adesso||new Date());
  return '<div class="box dieta-q"><div class="pick-title">'+ico('pasto')+'<span>'+tt(oggi?'Oggi hai seguito la dieta?':'Ieri hai seguito la dieta?')+'</span></div>'+
    '<div class="dieta-bt"><button type="button" class="btn-big si" data-dq="si" data-dd="'+d+'">'+ico('check')+tt('Sì')+'</button>'+
    '<button type="button" class="btn-big no" data-dq="no" data-dd="'+d+'">'+ico('x')+tt('No')+'</button></div></div>'; }
function dietaCalendario(adesso){
  adesso=adesso||new Date();
  const o=dietaLeggi(), oggi=dataLoc(adesso), mese=DIETA_MESE||oggi.slice(0,7), y=+mese.slice(0,4), m=+mese.slice(5,7)-1;
  const loc=LANGP==='en'?'en-GB':'it-IT', primo=new Date(y,m,1), quanti=new Date(y,m+1,0).getDate();
  let titolo=mese; try{ titolo=primo.toLocaleDateString(loc,{month:'long',year:'numeric'}); }catch(e){}
  let celle='';
  for(let i=0;i<7;i++){ let n=''; try{ n=new Date(2024,0,1+i).toLocaleDateString(loc,{weekday:'narrow'}); }catch(e){} celle+='<span class="cal-n">'+esc(n)+'</span>'; }
  celle+='<span></span>'.repeat((primo.getDay()+6)%7);
  let si=0, no=0, aperti=0;
  for(let g=1; g<=quanti; g++){
    const d=mese+'-'+String(g).padStart(2,'0'), v=o.giorni[d]||'', dopo=d>oggi;
    if(v==='si') si++; else if(v==='no') no++; else if(!dopo && d<oggi && o.dal && d>=o.dal) aperti++;
    const lab=giornoBreve(d)+(v==='si'?' — '+tt('dieta seguita'):(v==='no'?' — '+tt('dieta non seguita'):''));
    const sel=d===DIETA_SEL && !dopo;
    celle+='<button type="button" class="cal-g'+(v?' '+v:'')+(d===oggi?' oggi':'')+(sel?' sel':'')+'" data-dg="'+d+'"'+(dopo?' disabled':'')+' aria-label="'+esc(lab)+'"'+(sel?' aria-pressed="true"':'')+'>'+g+
      (sel?'<span class="cal-mat">'+ico('matita')+'</span>':'')+'</button>'; }
  /* la modifica del giorno toccato: le due scelte (e «togli» se è già segnato) */
  let mod='';
  if(DIETA_SEL && DIETA_SEL.slice(0,7)===mese && DIETA_SEL<=oggi){ const v=o.giorni[DIETA_SEL]||'';
    mod='<div class="cal-mod'+(v?' ha':'')+'" id="dieta-mod"><div class="cal-mod-t">'+ico('matita')+'<span>'+tt('Modifica')+' · <b>'+esc(giornoBreve(DIETA_SEL))+'</b></span>'+
      '<button type="button" class="mini solo" data-dx="1" aria-label="'+esc(tt('Chiudi'))+'">'+ico('x')+'</button></div>'+
      '<div class="dieta-bt"><button type="button" class="btn-big si'+(v==='si'?' scelto':'')+'" data-dv="si">'+ico('check')+tt('Seguita')+'</button>'+
      '<button type="button" class="btn-big no'+(v==='no'?' scelto':'')+'" data-dv="no">'+ico('x')+tt('Non seguita')+'</button></div>'+
      (v?'<button type="button" class="btn-lite quieto" data-dv="">'+tt('Togli la scelta')+'</button>':'')+'</div>'; }
  return '<div class="box" id="dieta-cal"><div class="pick-title">'+ico('calendario')+'<span>'+tt('Calendario della dieta')+'</span></div>'+
    '<div class="cal-testa"><button type="button" class="mini solo" data-dm="-1" aria-label="'+esc(tt('Mese prima'))+'">'+ico('indietro')+'</button><b>'+esc(titolo)+'</b>'+
    '<button type="button" class="mini solo" data-dm="1"'+(mese<oggi.slice(0,7)?'':' disabled')+' aria-label="'+esc(tt('Mese dopo'))+'">'+ico('avanti')+'</button></div>'+
    '<div class="cal">'+celle+'</div>'+mod+
    '<div class="cal-somma"><span><i class="cal-pt si"></i>'+tt('seguita')+' <b>'+si+'</b></span><span><i class="cal-pt no"></i>'+tt('non seguita')+' <b>'+no+'</b></span>'+
      (aperti?'<span>'+tt('da segnare')+' <b>'+aperti+'</b></span>':'')+dietaSegnoPc(o)+'</div>'+
    (mod?'':'<div class="fine" style="margin:8px 0 0">'+tt('Tocca un giorno per modificarlo.')+'</div>')+'</div>'; }
/* col telefono collegato: i giorni sono arrivati al PC del personal? */
function dietaSegnoPc(o){
  if(!colAttivo() || !Object.keys(o.mod).length) return '';
  const via=Object.keys(o.mod).filter(d=>o.pc[d]!==o.mod[d]).length;
  return via? '<span class="pc-via">⏳ '+via+' '+tt(via===1?'in viaggio verso il PC':'in viaggio verso il PC (giorni)')+'</span>'
    : '<span class="pc-ok">'+ico('check')+tt('al PC')+'</span>'; }
/* la riga «Alimentazione» del menu: il piano e, se c'è, la dieta da segnare */
function alimMeta(){
  notifAggiorna();
  const mt=$('meta-alim'); if(!mt) return;
  if(!haDietaScheda()){ mt.textContent=tt('non inclusa in questo file'); return; }
  const D=SCHEDA.dieta, d=dietaDaChiedere(new Date());
  mt.textContent=tt(D.label||D.fase||'piano')+((D.tot && kcalDieta())?(' · '+(D.tot.kcal||0)+' '+tt('kcal/giorno')):'')+
    (d? ' · '+tt(d===dataLoc(new Date())? 'segna la dieta di oggi' : 'segna la dieta di ieri') : ''); }
document.addEventListener('visibilitychange',()=>{ if(document.hidden || !SCHEDA) return; alimMeta(); if(!$('alim').hidden) renderAlim(); });

