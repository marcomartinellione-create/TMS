/* ════ 🔗 TELEFONO COLLEGATO: PERSONAL (questo TMS) ↔ CLIENTI (app TMS Scheda), ATTRAVERSO L'HUB ════
   17/11/2026, Marco: «Più che mandare al telefono la scheda vorrei linkarla: le modifiche di uno modificano
   l'altra e solo a Salva si cristallizza la scheda.»  Una scheda sola, due schermi.
   24/11/2026, Marco: l'app vale per più utenti. Due tipi: i PERSONAL (il TMS sul PC) e i CLIENTI (l'APK).
   Ogni personal ha uno o più clienti, ogni cliente un personal. Cloudflare fa da «hub di smistamento e
   non deposito»: lo storico vero resta sul PC del personal; pesate e foto il PC le scarica e le toglie
   subito dall'hub. Google Drive è tolto («sostituiamo direttamente drive»). Progetto in
   Doc/hub-cloudflare/PROGETTO.md; l'hub è hub/worker.js.

   Per ogni cliente collegato c'è un LEGAME sull'hub, coi suoi file:
     dal-pc/stato.json          profilo, settimana, ricevute                         (scrive SOLO il PC)
     dal-pc/scheda.json         la scheda collegata + dieta, riscaldamento, «ultima volta», catalogo (SOLO il PC)
     dal-pc/video.json          i video degli esercizi in scheda                     (SOLO il PC)
     dal-telefono/scheda.json   la scheda collegata vista dal telefono               (SOLO il telefono)
     dal-telefono/eventi/*      una pesata o una foto per file: il PC le salva e le toglie

   CODICI (24 e 20 segni dall'alfabeto senza I, O, 0, 1):
     · CODICE DI RECUPERO del personal: nasce qui all'attivazione (serve un codice d'invito di Marco) e
       basta lui per ritrovare tutto su un PC nuovo;
     · CODICE DEL CLIENTE, uno per profilo: lo si scrive una volta sul telefono del cliente.
   Da un codice, con HKDF-SHA256 (sale «tms-hub-v1»), si ricavano: l'id (pid o lid), il gettone d'accesso
   all'hub (l'hub ne tiene solo l'impronta) e la chiave AES-GCM. L'hub non vede mai codici né chiavi: ogni
   file è cifrato con la chiave del SUO cliente. L'etichetta del legame ({slug, nome, codice} del cliente)
   è cifrata con la chiave del personal: la legge solo lui, e serve al recupero su un PC nuovo.

   La SCHEDA COLLEGATA: ogni riga ha un id stabile (`uid`, anche nella scheda Pesi) e ogni campo l'ora
   dell'ultima modifica. A ogni giro ognuno: (1) confronta la sua scheda con l'ultima unita («ombra»)
   e data adesso i campi cambiati qui (una riga sparita lascia un segno di «tolta»); (2) legge il file
   dell'altro; (3) unisce campo per campo — VINCE L'ORA PIÙ RECENTE; (4) applica il risultato e scrive
   il suo file. Un solo scrittore per file, quindi niente file in conflitto, e i due arrivano allo
   stesso risultato. «💾 Salva nello Storico» CRISTALLIZZA: la settimana va nello Storico, il numero
   della settimana sale, fatica, durata e spunte ✔ si azzerano anche sul telefono; la scheda resta
   collegata e fa da base alla settimana dopo.
   File illeggibili: si saltano e si riprovano al giro dopo. Lo stato del collegamento (codici,
   settimana, ombra, ricevute) sta nel localStorage di questo computer, come le altre impostazioni. */

const TEL_KEY='tms-telefono';
const TEL_ALFA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   /* 32 segni senza I, O, 0, 1: 5 bit a segno */
const TEL_SALE='tms-hub-v1';
const TEL_LUNGO_PERSONAL=24, TEL_LUNGO_CLIENTE=20;  /* 120 e 100 bit */
/* l'hub di Marco di prima (24/11/2026). Dal 06/12/2026 ogni personal ha il suo (15f-hub.js, TEL.personal.hub): questo resta
   per chi era già attivo senza indirizzo, e per i suoi telefoni. window.TMS_HUB sostituisce tutto nelle prove */
const TEL_HUB='https://tms-hub.marco-martinellione.workers.dev';
const TEL_OGNI=20000;                                /* un giro ogni 20 s a TMS aperto (e al ritorno sulla finestra) */
/* `sost` (B8, 02/12/2026): l'esercizio che il cliente fa al posto di quello della scheda, scelto fra le alternative del
   coach (06h-sostituzione.js). Un telefono più vecchio non lo conosce: per lui il campo non c'è e vince quello del PC */
/* `noteCli` e `nota` (07/12/2026, dialogo col cliente, 15g-report-cliente.js): la nota del cliente per riga e per giorno,
   scritte sul telefono; qui si leggono e basta. Un telefono più vecchio non le conosce: per lui vince quello del PC */
/* `fatto` (07/12/2026, piano e fatto, 06j-previsto.js): il segno ✔ della riga, scritto solo dal telefono; qui si legge e si
   azzera a settimana salvata. Un telefono più vecchio non lo manda: resta falso (e «Salva» non chiede niente, righeFatte) */
const TEL_CAMPI=['giorno','esercizio','serie','rip','peso','rir','note','rest','test','pos','del','sost','noteCli','fatto'];
const TEL_CAMPI_S=['rpe','min','fatto','nota'];
const TEL_TOLTE_GIORNI=30;                           /* i segni delle righe tolte si tengono un mese */
let TEL=null, _telId={}, _telGiroIn=false, _telTimer=null, _telModT=null, _telUltimoGiro=null, _telErr='', _telInterno=false, _telMostraRec=false;
let _telSporco=false, _telChiudi=false, _telChiusuraIn=false;   /* modifiche non ancora mandate; chiusura della finestra */

function telHubUrl(){ return String(window.TMS_HUB||hubDelPersonal()||'').replace(/\/+$/,''); }
function telDisponibile(){ return !!(telHubUrl() && typeof fetch==='function' && window.crypto && crypto.subtle); }
function telStato(){
  if(TEL) return TEL;
  try{ TEL=JSON.parse(localStorage.getItem(TEL_KEY)||'null'); }catch(e){ TEL=null; }
  if(!TEL||typeof TEL!=='object') TEL={};
  if(!TEL.profili||typeof TEL.profili!=='object') TEL.profili={};
  /* fino al 24/11/2026 c'era un codice solo per tutti, con la cartella di Google Drive: i profili tengono
     settimana, ombra e ricevute, ma vanno ricollegati col loro codice nuovo */
  if(TEL.v!==2){ delete TEL.codice;
    Object.keys(TEL.profili).forEach(s=>{ const p=TEL.profili[s]; if(!p.lid){ delete p.codice; p.firmaScheda=''; p.firmaStato=''; p.videoFirma=''; } });
    TEL.v=2; }
  return TEL;
}
function telSalva(){ try{ localStorage.setItem(TEL_KEY, JSON.stringify(telStato())); }catch(e){ logErrore('telefono/salva', e); } }
function telProf(slug){ return telStato().profili[slug||activeProfile]||null; }
function telPersonal(){ const p=telStato().personal; return (p && p.codice && p.attivo)? p : null; }
function telCollegato(p){ return !!(p && p.codice && p.lid); }
function telNuovoCodice(n){ n=n||TEL_LUNGO_CLIENTE; const b=new Uint8Array(n); crypto.getRandomValues(b); let s=''; for(let i=0;i<n;i++) s+=TEL_ALFA[b[i]&31]; return s; }
function telCodicePulito(c){ return String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,''); }
function telCodiceBello(c){ return telCodicePulito(c).replace(/(.{4})(?=.)/g,'$1-'); }
function telUid(){ return 'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function telHash(s){ s=String(s); let h=0x811c9dc5; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193)>>>0; } return h.toString(16)+':'+s.length; }

/* ── dal codice: id, gettone d'accesso all'hub e chiave AES-GCM (HKDF-SHA256). Identico nell'app del telefono. ── */
function telB64(u8){ let s=''; for(let i=0;i<u8.length;i+=0x8000) s+=String.fromCharCode.apply(null, Array.from(u8.subarray(i,i+0x8000))); return btoa(s); }
function telDaB64(s){ const bin=atob(String(s||'')); const out=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i); return out; }
function telHex(u8){ return Array.from(u8, b=>b.toString(16).padStart(2,'0')).join(''); }
async function telIdentita(codice){
  const c=telCodicePulito(codice);
  if(!c) throw new Error(t('manca il codice di collegamento'));
  if(_telId[c]) return _telId[c];
  const enc=new TextEncoder(), sale=enc.encode(TEL_SALE);
  const base=await crypto.subtle.importKey('raw', enc.encode(c), 'HKDF', false, ['deriveBits','deriveKey']);
  const bits=async(scopo,n)=>new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF', hash:'SHA-256', salt:sale, info:enc.encode(scopo)}, base, n*8));
  const id=telHex(await bits('id',8));
  const gettone=telB64(await bits('gettone',32)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const chiave=await crypto.subtle.deriveKey({name:'HKDF', hash:'SHA-256', salt:sale, info:enc.encode('chiave')}, base, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
  return (_telId[c]={id:id, gettone:gettone, chiave:chiave});
}
async function telImpronta(s){ return telHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s))))); }
async function telCifra(obj, codice){
  const iv=new Uint8Array(12); crypto.getRandomValues(iv);
  const enc=new TextEncoder();
  const ct=await crypto.subtle.encrypt({name:'AES-GCM', iv:iv, additionalData:enc.encode(TEL_SALE)}, (await telIdentita(codice)).chiave, enc.encode(JSON.stringify(obj)));
  return JSON.stringify({tms:'hub', v:1, iv:telB64(iv), dati:telB64(new Uint8Array(ct))});
}
/* → l'oggetto; lancia se il file è a metà, cifrato con un altro codice o non è nostro */
async function telDecifra(testo, codice){
  const env=JSON.parse(testo);
  if(!env || env.tms!=='hub' || env.v!==1 || !env.iv || !env.dati) throw new Error('non è un file di scambio del TMS');
  const pt=await crypto.subtle.decrypt({name:'AES-GCM', iv:telDaB64(env.iv), additionalData:new TextEncoder().encode(TEL_SALE)}, (await telIdentita(codice)).chiave, telDaB64(env.dati));
  return JSON.parse(new TextDecoder().decode(pt));
}

/* ── l'hub: chiamate col gettone del personal ── */
const TEL_ERRORI={gettone:'il codice di recupero non è valido su questo hub', invito:'codice d\'invito sconosciuto o già usato', legame:'il collegamento di questo profilo non c\'è più sull\'hub',
  pieno:'spazio del collegamento pieno sull\'hub', grande:'file troppo grande per l\'hub'};
async function telHub(metodo, percorso, opz){
  opz=opz||{};
  const h={}; if(opz.gettone) h.Authorization='Bearer '+opz.gettone;
  let body;
  if(opz.corpo!==undefined){ body=JSON.stringify(opz.corpo); h['Content-Type']='application/json'; }
  else if(opz.testo!==undefined){ body=String(opz.testo); h['Content-Type']='text/plain; charset=utf-8'; }
  let r;
  /* opz.hub: l'hub a cui ci si attiva (prima che questo TMS sia un personal) */
  const base=window.TMS_HUB? telHubUrl() : String(opz.hub||telHubUrl()).replace(/\/+$/,'');
  try{ r=await fetch(base+percorso, {method:metodo, headers:h, body:body, cache:'no-store'}); }
  catch(e){ throw new Error(t('hub del TMS non raggiungibile (rete?)')); }
  return r;
}
async function telErrHub(r){
  let c=''; try{ c=(await r.json()).errore||''; }catch(e){}
  const e=new Error(TEL_ERRORI[c]? t(TEL_ERRORI[c]) : t('l\'hub del TMS ha risposto con un errore')+' ('+r.status+(c?' '+c:'')+')');
  e.stato=r.status; e.codice=c; return e;
}
async function telGettone(){ const pe=telPersonal(); if(!pe) throw new Error(t('questo TMS non è ancora attivo come personal')); return (await telIdentita(pe.codice)).gettone; }
async function telScrivi(p, percorso, testo){ const r=await telHub('PUT', '/v1/f/'+p.lid+'/'+percorso, {gettone:await telGettone(), testo:testo}); if(!r.ok) throw await telErrHub(r); }
async function telTogli(p, percorso){ const r=await telHub('DELETE', '/v1/f/'+p.lid+'/'+percorso, {gettone:await telGettone()}); if(!r.ok && r.status!==404) throw await telErrHub(r); }
/* i file del telefono (scheda ed eventi), col contenuto, in una chiamata sola */
async function telLista(p){
  const r=await telHub('GET', '/v1/f/'+p.lid+'?dir=dal-telefono/&testo=1', {gettone:await telGettone()});
  if(!r.ok) throw await telErrHub(r);
  const j=await r.json(); return Array.isArray(j.file)? j.file : [];
}

/* ── attivazione come personal, recupero su un PC nuovo, legami coi clienti ── */
/* `condizioni` (06/12/2026, 15e-kit.js): il giorno e la versione delle condizioni d'uso accettate prima di attivare.
   `hub` (06/12/2026, 15f-hub.js): l'indirizzo dell'hub del personal; senza, quello di prima (TEL_HUB) */
async function telAttiva(invito, condizioni, hub){
  if(telPersonal()) return telPersonal();
  hub=String(hub||'').replace(/\/+$/,'');
  const codice=telNuovoCodice(TEL_LUNGO_PERSONAL), id=await telIdentita(codice);
  const r=await telHub('POST', '/v1/personal', {gettone:id.gettone, corpo:{pid:id.id, invito:telCodicePulito(invito)}, hub:hub});
  if(!r.ok) throw await telErrHub(r);
  telStato().personal={codice:codice, pid:id.id, attivo:true, dal:new Date().toISOString()};
  if(hub) telStato().personal.hub=hub;
  if(condizioni && +condizioni.versione>0) telStato().personal.condizioni={versione:+condizioni.versione, data:String(condizioni.data||'')};
  telSalva();
  _telMostraRec=true;
  return telPersonal();
}
/* il codice di recupero ridà questo personal e i suoi clienti (solo i profili che ci sono su questo PC).
   `hub`: l'indirizzo del suo hub (06/12/2026); senza, quello di prima */
async function telRecupera(codice, hub){
  hub=String(hub||'').replace(/\/+$/,'');
  codice=telCodicePulito(codice);
  if(codice.length!==TEL_LUNGO_PERSONAL) throw new Error(t('il codice di recupero ha 24 lettere e numeri'));
  const id=await telIdentita(codice);
  const r=await telHub('POST', '/v1/personal', {gettone:id.gettone, corpo:{pid:id.id}, hub:hub});
  if(!r.ok){ const e=await telErrHub(r); if(e.codice==='invito') throw new Error(t('codice di recupero sconosciuto su questo hub')); throw e; }
  const st=telStato(), prima=st.personal; st.personal={codice:codice, pid:id.id, attivo:true, dal:new Date().toISOString()};
  if(hub) st.personal.hub=hub;
  if(prima && prima.pid===id.id && prima.condizioni) st.personal.condizioni=prima.condizioni;   /* le condizioni già accettate restano */
  const rl=await telHub('GET', '/v1/legami', {gettone:id.gettone});
  if(!rl.ok) throw await telErrHub(rl);
  let n=0;
  for(const l of ((await rl.json()).legami||[])){
    let et; try{ et=await telDecifra(l.etichetta, codice); }catch(e){ continue; }
    if(!et || et.tipo!=='tms-etichetta' || !et.slug || !profili.some(x=>x.slug===et.slug)) continue;
    const p=st.profili[et.slug]=st.profili[et.slug]||{ricevute:[], settimana:1};
    Object.assign(p, {codice:et.codice, lid:l.lid, firmaScheda:'', firmaStato:'', videoFirma:''}); n++;
    try{ await telRiprendi(p); }catch(e){ logErrore('telefono/recupero', e); }
  }
  telSalva(); return n;
}
/* 24/11/2026, Marco: «miglioralo». Su un PC nuovo il collegamento torna col codice di recupero, ma settimana,
   ricevute e l'ultima scheda unita («ombra») stavano nelle impostazioni del PC vecchio: senza, la settimana
   ripartiva da 1 e il primo giro dava ragione al PC su ogni campo (con un backup vecchio, le ultime modifiche
   del telefono si perdevano). Si riprendono da quello che il PC vecchio aveva scritto sull'hub (dal-pc/stato.json
   e dal-pc/scheda.json, cifrati col codice del cliente); la scheda dei Pesi del profilo riparte da lì al suo
   primo giro (`riparti`, vedi telSincronizza). */
async function telRiprendi(p){
  const r=await telHub('GET', '/v1/f/'+p.lid+'?dir=dal-pc/&testo=1&salta=video.json', {gettone:await telGettone()});
  if(!r.ok) return false;
  const file=(await r.json()).file||[];
  const leggi=async nome=>{ const f=file.find(x=>x.nome===nome); if(!f || typeof f.testo!=='string') return null;
    try{ return await telDecifra(f.testo, p.codice); }catch(e){ return null; } };
  const st=await leggi('stato.json'), sc=await leggi('scheda.json');
  if(st && st.tipo==='tms-stato'){
    p.settimana=+st.settimana||+p.settimana||1;
    if(Array.isArray(st.ricevute)) p.ricevute=[...new Set((p.ricevute||[]).concat(st.ricevute.map(String)))].slice(-400);
  }
  if(sc && sc.tipo==='tms-collegata' && Array.isArray(sc.righe)){
    p.ombra={righe:sc.righe, sedute:sc.sedute||{}}; p.riparti=true;
    if(!(st && st.tipo==='tms-stato')) p.settimana=+sc.settimana||+p.settimana||1;
  }
  return true;
}
async function telRegistraLegame(slug, codiceCliente){
  const pe=telPersonal(); if(!pe) throw new Error(t('questo TMS non è ancora attivo come personal'));
  const idC=await telIdentita(codiceCliente);
  const nome=(profili.find(x=>x.slug===slug)||{}).nome||slug;
  const etichetta=await telCifra({tipo:'tms-etichetta', slug:slug, nome:nome, codice:telCodicePulito(codiceCliente)}, pe.codice);
  const r=await telHub('PUT', '/v1/legami/'+idC.id, {gettone:await telGettone(), corpo:{th:await telImpronta(idC.gettone), etichetta:etichetta}});
  if(!r.ok) throw await telErrHub(r);
  return idC.id;
}
async function telTogliLegame(lid){
  const r=await telHub('DELETE', '/v1/legami/'+lid, {gettone:await telGettone()});
  if(!r.ok && r.status!==404) throw await telErrHub(r);
}
/* collega il profilo a un telefono (codice nuovo). Con un collegamento già fatto è «Nuovo codice»: il telefono
   vecchio smette di funzionare, settimana, ombra e ricevute restano. Per un telefono NUOVO non serve (lo stesso codice
   vale su più telefoni): serve per un telefono perso o rubato. Chi lo chiama fa prima un giro (impostazioni), così
   quello che il telefono vecchio aveva già lasciato sull'hub arriva prima che il legame vecchio sparisca coi suoi file. */
async function telCollega(slug){
  slug=slug||activeProfile;
  const st=telStato(), vecchio=st.profili[slug]||null, lidVecchio=vecchio? vecchio.lid : '', codice=telNuovoCodice(TEL_LUNGO_CLIENTE);
  const lid=await telRegistraLegame(slug, codice);
  const p=st.profili[slug]=Object.assign(vecchio||{ricevute:[], settimana:1}, {codice:codice, lid:lid, firmaScheda:'', firmaStato:'', videoFirma:'', dal:new Date().toISOString()});
  delete p.ultimoTelefono; delete p.rip;   /* i file del cambio di telefono stavano sul legame vecchio: se ne vanno con lui */
  telSalva();
  if(lidVecchio && lidVecchio!==lid){ try{ await telTogliLegame(lidVecchio); }catch(e){ logErrore('telefono/legame-vecchio', e); } }
  return p;
}
async function telStacca(slug){
  slug=slug||activeProfile;
  const p=telProf(slug);
  if(p && p.lid) await telTogliLegame(p.lid);
  delete telStato().profili[slug]; telSalva();
}

/* ── la scheda collegata: funzioni pure (le stesse nell'app del telefono, col prefisso col) ── */
function telNorm(c,v){
  if(c==='serie'||c==='rip'||c==='peso'||c==='pos') return +v||0;
  if(c==='rir') return (v===''||v==null||isNaN(+v))? null : +v;
  if(c==='test'||c==='fatto') return !!v;
  if(c==='del') return v? 1 : 0;
  return String(v==null?'':v).trim();
}
function telNormS(c,v){ return c==='fatto'? !!v : c==='nota'? String(v==null?'':v).trim().slice(0, NOTA_CLI_MAX) : ((+v>0)? +v : null); }
/* data i campi cambiati rispetto all'ultima scheda unita (ombra); le righe sparite diventano «tolte» */
/* un campo che l'ombra non ha ancora (campo nuovo, come noteCli e nota) e che qui è vuoto non è un cambio */
function telUguale(o, c, v){ return !!o && (o[c]===v || (o[c]===undefined && (v==='' || v===false))); }
function telTimbra(righe, sedute, ombra, adesso){
  const om=new Map(((ombra&&ombra.righe)||[]).map(r=>[r.uid,r]));
  const out=[];
  righe.forEach((r,i)=>{ const o=om.get(r.uid), n={uid:r.uid, t:{}};
    TEL_CAMPI.forEach(c=>{ const v=(c==='pos')? i : (c==='del'? 0 : telNorm(c, r[c])); n[c]=v;
      n.t[c]=telUguale(o, c, v)? ((o.t&&o.t[c])||0) : adesso; });
    om.delete(r.uid); out.push(n); });
  om.forEach(o=>{ out.push(o.del? o : Object.assign({}, o, {del:1, t:Object.assign({}, o.t, {del:adesso})})); });
  const os=(ombra&&ombra.sedute)||{}, s={};
  new Set(Object.keys(sedute||{}).concat(Object.keys(os))).forEach(g=>{ const x=(sedute||{})[g]||{}, o=os[g], n={t:{}};
    TEL_CAMPI_S.forEach(c=>{ const v=telNormS(c, x[c]); n[c]=v; n.t[c]=telUguale(o, c, v)? ((o.t&&o.t[c])||0) : adesso; });
    s[g]=n; });
  return {righe:out, sedute:s};
}
/* unione campo per campo: vince l'ora più recente (a parità resta la propria) */
function telUnisci(a, b){
  if(!b) return {righe:a.righe.slice(), sedute:Object.assign({}, a.sedute)};
  const campo=(x,y,lista)=>{ const n={t:{}}; lista.forEach(c=>{ const tx=(x.t&&x.t[c])||0, ty=(y.t&&y.t[c])||0;
    n[c]=(ty>tx)? y[c] : x[c]; n.t[c]=Math.max(tx,ty); }); return n; };
  const mb=new Map((b.righe||[]).map(r=>[r.uid,r])), visti=new Set(), righe=[];
  a.righe.forEach(r=>{ visti.add(r.uid); const o=mb.get(r.uid); righe.push(o? Object.assign({uid:r.uid}, campo(r,o,TEL_CAMPI)) : r); });
  (b.righe||[]).forEach(r=>{ if(r && r.uid && !visti.has(r.uid)) righe.push(r); });
  const sedute={}, sb=b.sedute||{};
  new Set(Object.keys(a.sedute||{}).concat(Object.keys(sb))).forEach(g=>{ const x=(a.sedute||{})[g], y=sb[g];
    sedute[g]=(x&&y)? campo(x,y,TEL_CAMPI_S) : (x||y); });
  return {righe, sedute};
}
function telOrdine(a,b){ return ((+a.pos||0)-(+b.pos||0)) || String(a.uid).localeCompare(String(b.uid)); }
/* i soli valori (senza ore): serve a capire se c'è qualcosa da cambiare qui */
const TEL_CAMPI_V=TEL_CAMPI.filter(c=>c!=='pos' && c!=='del');   /* i campi coi valori (l'ordine e le righe tolte si guardano a parte) */
function telValori(d){
  return JSON.stringify([(d.righe||[]).filter(r=>!r.del).slice().sort(telOrdine).map(r=>[r.uid].concat(TEL_CAMPI_V.map(c=>r[c]))),
    Object.keys(d.sedute||{}).sort().map(g=>[g].concat(TEL_CAMPI_S.map(c=>d.sedute[g][c])))]);
}
function telPota(d, adesso){ const lim=adesso-TEL_TOLTE_GIORNI*86400000; d.righe=d.righe.filter(r=>!(r.del && ((r.t&&r.t.del)||0)<lim)); return d; }

/* ── la scheda Pesi di questo PC ↔ scheda collegata ── */
/* 24/11/2026, Marco: «se aggiungo un esercizio dal telefono, quando lo importa crea un nuovo giorno con lo stesso
   nome, con solo quell'esercizio». Il telefono mette l'esercizio nuovo in fondo all'elenco (lui mostra per giorno),
   e la tabella dei Pesi fa un giorno per ogni blocco di righe consecutive: le righe di uno stesso giorno si
   tengono INSIEME, nell'ordine in cui i giorni compaiono la prima volta (pura: torna un elenco nuovo) */
function telRaggruppa(rows){
  const giorni=[], per=new Map();
  (rows||[]).forEach(r=>{ const g=String((r&&r.giorno)||''); if(!per.has(g)){ per.set(g, []); giorni.push(g); } per.get(g).push(r); });
  return [].concat(...giorni.map(g=>per.get(g)));
}
function telLocale(p){
  let riordinata=false;   /* un giorno spezzato in due blocchi (schede unite prima del 24/11/2026): si rimette insieme e si salva */
  if(DOC.scheda && Array.isArray(DOC.scheda.settimanale)){
    const g=telRaggruppa(DOC.scheda.settimanale);
    if(g.some((r,i)=>r!==DOC.scheda.settimanale[i])){ DOC.scheda.settimanale=g; riordinata=true; if(curTab==='allenamento') setTimeout(()=>{ if(curTab==='allenamento') renderAllenamento(); }, 0); }
  }
  const rows=(DOC.scheda && Array.isArray(DOC.scheda.settimanale))? DOC.scheda.settimanale : [];
  const visti=new Set(), righe=[]; let nuovi=riordinata;
  rows.forEach(r=>{ if(!r || !String(r.esercizio||'').trim()) return;     /* un giorno appena aggiunto, ancora vuoto: resta qui */
    if(!r.uid || visti.has(r.uid)){ r.uid=telUid(); nuovi=true; }           /* ＋set copia la riga: l'id va rifatto */
    visti.add(r.uid); righe.push(r); });
  const rp=(DOC.scheda && DOC.scheda.rpe && DOC.scheda.rpe.settimanale)||{}, om=(p.ombra&&p.ombra.sedute)||{}, sedute={};
  new Set(righe.map(r=>String(r.giorno||'')).concat(Object.keys(rp), Object.keys(om))).forEach(g=>{ if(!g) return; const x=rp[g]||{};
    sedute[g]={rpe:x.rpe, min:x.min, fatto:!!(om[g] && om[g].fatto), nota:x.nota||''}; });   /* «giorno fatto» si spunta solo sul telefono, la nota la scrive il cliente */
  return {righe, sedute, nuovi};
}
function telApplica(d, senzaPrevisto){
  if(!DOC.scheda || typeof DOC.scheda!=='object') DOC.scheda={settimanale:[],mensile:[]};
  const prima=Array.isArray(DOC.scheda.settimanale)? DOC.scheda.settimanale : [];
  const perUid=new Map(prima.filter(r=>r && r.uid).map(r=>[r.uid,r]));
  const nuove=(d.righe||[]).filter(r=>!r.del).slice().sort(telOrdine).map(r=>{ const prev=perUid.get(r.uid);
    const n=Object.assign({}, prev||{}, {uid:r.uid,
      giorno:r.giorno, esercizio:r.esercizio, serie:r.serie, rip:r.rip, peso:r.peso, rir:(r.rir==null? '' : r.rir), note:r.note, rest:r.rest, test:!!r.test});
    if(r.noteCli) n.noteCli=String(r.noteCli); else delete n.noteCli;   /* la nota del cliente (15g) */
    if(r.fatto) n.fatto=true; else delete n.fatto;   /* piano e fatto (06j): il segno ✔ del telefono */
    if(!senzaPrevisto) prevApplica(n, prev);   /* e il previsto del personal, se il telefono ha cambiato un valore */
    sostApplica(n, prev, r.sost);   /* B8: l'esercizio cambiato dal cliente, col piano della riga di prima (06h) */
    return n; });
  prima.forEach(r=>{ if(r && !String(r.esercizio||'').trim()) nuove.push(r); });
  DOC.scheda.settimanale=telRaggruppa(nuove);
  if(!DOC.scheda.rpe || typeof DOC.scheda.rpe!=='object') DOC.scheda.rpe={};
  const rpe={}; Object.keys(d.sedute||{}).forEach(g=>{ const s=d.sedute[g]; if(s && (s.rpe||s.min||s.nota)){ rpe[g]={rpe:s.rpe||'', min:s.min||''}; if(s.nota) rpe[g].nota=String(s.nota); } });
  DOC.scheda.rpe.settimanale=rpe;
}
/* quello che va al telefono ma lì non si cambia: dieta, riscaldamento, «ultima volta», catalogo… */
function telExtra(p){
  const d=costruisciSchedaJSON({}, true), videoDi={};
  (d.righe||[]).forEach(r=>{ if(r.video) videoDi[r.esercizio]=r.video; });
  (d.riscaldamento||[]).forEach(r=>{ if(r.video) videoDi[r.esercizio]=r.video; });
  collectAltVideos().forEach(v=>{ if(!videoDi[v.nome]) videoDi[v.nome]=v.file; });   /* B8: i video delle alternative */
  const dati={app:d.app, rpe:d.rpe, corpo:d.corpo, riscaldamento:d.riscaldamento, ultima:d.ultima, dieta:d.dieta, diete:d.diete, catalogo:d.catalogo,
    videoDi:videoDi, videoFirma:p.videoFirma||''};
  /* settimana di scarico (A3) e % del massimale per riga (A4, per uid): solo da leggere sul telefono, quindi fra gli extra */
  if(d.scarico) dati.scarico=true;
  if(d.bilanciere && d.bilanciere.length) dati.bilanciere=d.bilanciere;   /* B6: esercizi col bilanciere (telefoni 1.13.0) */
  if(d.attrezzi && Object.keys(d.attrezzi).length) dati.attrezzi=d.attrezzi;   /* bilanciere, EZ e manubri (telefoni dalla 1.14.0) */
  if(d.palestra) dati.palestra=d.palestra;   /* la palestra del coach per il set aperto (P1): sul telefono in sola lettura */
  /* G34 (telefoni dalla 1.17): «I miei record» e serie di costanza. Solo dati grezzi e impostazioni, il telefono ricalcola */
  Object.assign(dati, {storia:d.storia, corpoSett:d.corpoSett, quote:d.quote, e1rm:d.e1rm, rirNel1rm:d.rirNel1rm, fatti:d.fatti});
  const pct={}; ((DOC.scheda && DOC.scheda.settimanale)||[]).forEach(r=>{ const v=pctDi(r); if(r && r.uid && v!=null) pct[r.uid]=v; });
  if(Object.keys(pct).length) dati.pct=pct;
  /* B8: le alternative del coach per riga (per uid), solo da leggere sul telefono: con queste la riga ha «⇄ Cambia» */
  /* i nomi restano stringhe (il telefono 1.15.0 legge solo quelle); i campi scritti dal coach per ogni alternativa
     vanno a parte, in altv = {uid: {nome: {serie, rip, kg, rir, rest, note}}}, che un telefono più vecchio ignora */
  const alt={}, altv={}; ((DOC.scheda && DOC.scheda.settimanale)||[]).forEach(r=>{ const a=altDi(r); if(r && r.uid && a.length){ alt[r.uid]=a; const v=altValori(r); if(v) altv[r.uid]=v; } });
  if(Object.keys(alt).length) dati.alt=alt;
  if(Object.keys(altv).length) dati.altv=altv;
  /* piano e fatto (06j): il previsto del personal per ogni riga, {uid: [serie, rip, kg, RIR]}; il telefono lo mostra nel sommario */
  dati.previsto=previstoPerTelefono((DOC.scheda && DOC.scheda.settimanale)||[]);
  return {dati:dati, firma:telHash(JSON.stringify(dati))};
}
async function telVideo(slug, p){
  if(!dirHandle) return;
  const files=[...new Set(collectSchedaVideos().concat(collectRiscaldamentoVideos(), collectAltVideos()).map(v=>v.file))].sort();   /* con le alternative (B8) */
  const firma=telHash(files.join('|'));
  if(firma===p.videoFirma) return;
  const map=files.length? await embedVideoFiles(files) : {};
  await telScrivi(p, 'dal-pc/video.json', await telCifra({tipo:'tms-video', firma:firma, video:map}, p.codice));
  p.videoFirma=firma;
}
async function telScriviStato(slug, p){
  const s={tipo:'tms-stato', profilo:{slug:slug, nome:(profili.find(x=>x.slug===slug)||{}).nome||slug},
    settimana:+p.settimana||1, ricevute:(p.ricevute||[]).slice(-400), scritto:new Date().toISOString()};
  await telScrivi(p, 'dal-pc/stato.json', await telCifra(s, p.codice));
  p.firmaStato=telHash(JSON.stringify([s.settimana, s.ricevute, s.profilo.nome]));
}
/* giorni rinumerati sul PC (rinumeraGiorni, 06-allenamento.js): la seduta di ogni giorno (fatica, durata,
   «giorno fatto») segue il suo giorno anche nell'ombra, così non si perde e il telefono la riceve col nome
   nuovo; quella col nome vecchio, senza più righe, si svuota al giro dopo */
function telRinominaGiorni(mappa){ const p=telProf(); if(!p || !p.ombra || !p.ombra.sedute) return;
  const os=p.ombra.sedute, copia={};
  Object.keys(mappa||{}).forEach(v=>{ if(os[v]) copia[mappa[v]]=JSON.parse(JSON.stringify(os[v])); });
  Object.assign(os, copia); telSalva(); }
/* clienti che tacciono (06/12/2026): l'ultima cosa fatta dal cliente nell'app (ms), come la manda il telefono nella scheda
   (azione, dalla pagina 5.31). Un dato misurato dal telefono, come ultimoTelefono; si tiene il più recente. */
function telSegnaAzione(p, remota){ const a=+(remota && remota.azione)||0;
  if(p && a>0 && a<=Date.now()+86400000 && a>(+p.azione||0)){ p.azione=a; return true; } return false; }
/* un giro sulla scheda: data le modifiche fatte qui, unisce quelle del telefono, applica, scrive */
async function telSincronizza(slug, p, lista){
  /* primo giro dopo il recupero su un PC nuovo: la scheda dei Pesi riparte dall'ultima unita (presa dall'hub),
     non dal backup, che può essere più vecchio */
  if(p.riparti && p.ombra){
    if(activeProfile!==slug) return false;
    telApplica(p.ombra, true); delete p.riparti;
    _telInterno=true; try{ persist('scheda'); } finally{ _telInterno=false; }
    if(curTab==='allenamento') renderAllenamento();
  }
  const adesso=Date.now(), loc=telLocale(p);
  const timbrata=telTimbra(loc.righe, loc.sedute, p.ombra, adesso);
  /* piano e fatto (06j): un campo cambiato qui dall'ultimo giro (Progressioni, % del massimale, …) è il previsto nuovo */
  loc.righe.forEach((r,i)=>{ const n=timbrata.righe[i]; if(!r.prev || !n || n.uid!==r.uid) return; PREV_CAMPI.forEach(c=>{ if(n.t[c]===adesso) prevTogli(r, c); }); });
  let remota=null;
  const f=(lista||[]).find(x=>x.nome==='scheda.json');
  if(f && typeof f.testo==='string'){ try{ const d=await telDecifra(f.testo, p.codice); if(d && d.tipo==='tms-collegata' && Array.isArray(d.righe)) remota=d; }catch(e){ /* illeggibile: al giro dopo */ } }
  if(remota && remota.aggiornata) p.ultimoTelefono=String(remota.aggiornata);
  telSegnaAzione(p, remota);   /* clienti che tacciono: l'ultima cosa fatta dal cliente nell'app */
  if(remota){ if(remota.righeFatte) p.fattoRighe=true; else delete p.fattoRighe; }   /* piano e fatto: il telefono manda il segno «fatto» */
  const unita=telPota(telUnisci(timbrata, remota), adesso);
  const cambia=telValori(unita)!==telValori(timbrata);
  _telNoteNuove=cambia? telNoteNuove(timbrata, unita) : 0;
  if(cambia){
    if(activeProfile!==slug) return false;
    /* si sta scrivendo nella tabella dei Pesi: si unisce al giro dopo, per non togliere il campo sotto le dita
       (e l'ombra resta com'era, così le modifiche del telefono non vengono scambiate per cancellazioni) */
    const ae=document.activeElement;
    if(ae && ae.closest && ae.closest('#panel-allenamento') && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return false;
    telApplica(unita);
  }
  p.ombra=unita;
  if(loc.nuovi || cambia){ _telInterno=true; try{ persist('scheda'); } finally{ _telInterno=false; } }
  if(cambia && curTab==='allenamento') renderAllenamento();
  try{ await telVideo(slug, p); }catch(e){ logErrore('telefono/video', e); }
  const ex=telExtra(p), settimana=+p.settimana||1;
  const firma=telHash(JSON.stringify([settimana, unita.righe, unita.sedute]))+'|'+ex.firma;
  if(firma!==p.firmaScheda){
    await telScrivi(p, 'dal-pc/scheda.json', await telCifra({tipo:'tms-collegata', v:1,
      profilo:{slug:slug, nome:profNome()}, settimana:settimana, righe:unita.righe, sedute:unita.sedute, extra:ex.dati, aggiornata:new Date().toISOString()}, p.codice));
    p.firmaScheda=firma;
  }
  telSalva();
  return cambia && !!remota;
}

/* le note del cliente (per riga e per giorno) arrivate in questo giro: scritte o cambiate, non vuote */
let _telNoteNuove=0;
function telNoteNuove(prima, dopo){
  const pr=new Map((prima.righe||[]).map(r=>[r.uid, r])); let n=0;
  (dopo.righe||[]).forEach(r=>{ if(r.del || !r.noteCli) return; const o=pr.get(r.uid); if(!o || o.noteCli!==r.noteCli) n++; });
  Object.keys(dopo.sedute||{}).forEach(g=>{ const s=dopo.sedute[g], o=(prima.sedute||{})[g]; if(s && s.nota && (!o || o.nota!==s.nota)) n++; });
  return n; }
/* ogni modifica della scheda (o della dieta) fatta qui parte verso il telefono 2 s dopo l'ultima.
   La chiamano persist('scheda') e persist('alimentazione'). */
function telSchedaToccata(){
  if(_telInterno || !telDisponibile() || !telCollegato(telProf())) return;
  _telSporco=true;
  clearTimeout(_telModT); _telModT=setTimeout(()=>{ telGiro(); }, 2000);
}
/* 24/11/2026, Marco: «quando chiudo l'app da PC fa che si aggiorni con il server per non lasciare nessuna modifica
   in sospeso». Se alla chiusura della finestra c'è una modifica non ancora mandata (o un giro a metà), la chiusura
   si trattiene: ultimo giro con l'hub (al massimo 10 s, anche senza rete), poi la finestra si chiude da sola.
   Solo nell'app desktop (window.tmsFS): nel browser trattenere la chiusura mostrerebbe la domanda del browser. */
function telChiusura(e){
  if(_telChiudi || !window.tmsFS || !telDisponibile() || !telPersonal() || !telCollegato(telProf())) return false;
  if(!_telSporco && !_telGiroIn) return false;
  if(e){ e.preventDefault(); e.returnValue=false; }
  if(_telChiusuraIn) return true;
  _telChiusuraIn=true; clearTimeout(_telModT);
  telNotizia(t('Mando le ultime modifiche al telefono, poi chiudo…'));
  let chiusa=false;
  const fine=()=>{ if(chiusa) return; chiusa=true; _telChiudi=true; window.close(); };
  const tempo=setTimeout(fine, 10000);
  (async()=>{ while(_telGiroIn) await new Promise(r=>setTimeout(r,50)); await telGiro(); })().catch(()=>{}).then(()=>{ clearTimeout(tempo); fine(); });
  return true;
}
/* «💾 Salva nello Storico» CRISTALLIZZA: la settimana dopo riparte con fatica, durata e spunte vuote,
   anche sul telefono; la scheda resta collegata */
function telSettimanaSalvata(code){
  const p=telProf();
  if(!telDisponibile() || !telCollegato(p)) return;
  p.settimana=(+p.settimana||1)+1;
  p.ultimaSalvata={quando:new Date().toISOString(), codice:+code||0};
  const adesso=Date.now();
  if(p.ombra && p.ombra.sedute) Object.keys(p.ombra.sedute).forEach(g=>{
    p.ombra.sedute[g]={rpe:null, min:null, fatto:false, nota:'', t:{rpe:adesso, min:adesso, fatto:adesso, nota:adesso}}; });
  if(DOC.scheda && DOC.scheda.rpe) DOC.scheda.rpe.settimanale={};
  /* le note del cliente sulle righe sono già nello Storico (15g): ripartono vuote, sul PC e sul telefono */
  if(p.ombra && Array.isArray(p.ombra.righe)) p.ombra.righe.forEach(r=>{ if(r && r.noteCli){ r.noteCli=''; r.t=Object.assign({}, r.t, {noteCli:adesso}); } });
  /* e i segni «fatto» delle righe (piano e fatto, 06j): la settimana nuova parte da zero */
  if(p.ombra && Array.isArray(p.ombra.righe)) p.ombra.righe.forEach(r=>{ if(r && r.fatto){ r.fatto=false; r.t=Object.assign({}, r.t, {fatto:adesso}); } });
  ((DOC.scheda && DOC.scheda.settimanale)||[]).forEach(r=>{ if(r){ delete r.noteCli; delete r.fatto; } });
  telSalva(); telAggiornaVista();
  _telSporco=true;
  clearTimeout(_telModT); _telModT=setTimeout(()=>{ telGiro(); }, 300);
}

/* ── pesate e foto dal telefono: si importano, si SALVANO, poi si tolgono dall'hub ── */
/* i file arrivati dal telefono (pesate, foto, giorni della dieta, sedute della fascia cardio), decifrati;
   quelli illeggibili restano sull'hub */
async function telEventi(p, lista){
  const pesate=[], foto=[], dieta=[], cardio=[], sedFc=[], notti=[], giorni=[], brac=[], palestre=[], allen=[], pisolini=[], repcli=[], rip=[], ripLetti=[], fatti=[];
  const arrivati=(lista||[]).filter(x=>/^eventi\//.test(x.nome) && typeof x.testo==='string');
  for(const f of arrivati.slice().sort((a,b)=>a.nome<b.nome?-1:1)){
    let ev; try{ ev=await telDecifra(f.testo, p.codice); }catch(e){ continue; }   /* illeggibile: si lascia */
    if(ev && ev.tipo==='tms-pesata' && ev.pesata && pulisciPesata(ev.pesata)){ pesate.push(ev.pesata); fatti.push({nome:f.nome, id:String(ev.pesata.id)}); }
    else if(ev && ev.tipo==='tms-foto' && ev.foto && ev.foto.id && /^data:image\//.test(String(ev.foto.img||''))){ foto.push(ev.foto); fatti.push({nome:f.nome, id:String(ev.foto.id)}); }
    else if(ev && ev.tipo==='tms-dieta' && ev.id && /^\d{4}-\d\d-\d\d$/.test(String(ev.data||''))){ dieta.push(ev); fatti.push({nome:f.nome, id:String(ev.id)}); }
    else if(ev && ev.tipo==='tms-cardio' && ev.seduta && pulisciCardioTel(ev.seduta)){ cardio.push(ev.seduta); fatti.push({nome:f.nome, id:String(ev.seduta.id)}); }
    /* battito di una seduta coi pesi: va nella scheda del profilo, quindi solo col profilo aperto */
    else if(ev && ev.tipo==='tms-seduta-fc' && ev.seduta && pulisciSedutaFc(ev.seduta)){ sedFc.push(ev.seduta); fatti.push({nome:f.nome, id:String(ev.seduta.id), soloAperto:true}); }
    /* sonno e dati del giorno dal bracciale (27/11/2026): vanno nel Recupero del tab Corpo (09e-recupero.js) */
    else if(ev && ev.tipo==='tms-sonno' && ev.id && pulisciNotte(ev.notte)){ notti.push(ev.notte); fatti.push({nome:f.nome, id:String(ev.id)}); }
    else if(ev && ev.tipo==='tms-giorno' && ev.id && pulisciGiorno(ev.giorno)){ giorni.push(ev.giorno); fatti.push({nome:f.nome, id:String(ev.id)}); }
    /* S1: i pisolini scritti dal cliente sul telefono, la lista intera di un giorno (09m-pisolini.js) */
    else if(ev && ev.tipo==='tms-pisolini' && ev.id && /^\d{4}-\d\d-\d\d$/.test(String(ev.data||'')) && Array.isArray(ev.pisolini)){ pisolini.push(ev); fatti.push({nome:f.nome, id:String(ev.id)}); }
    /* i CAMPIONI di un giorno del bracciale (APK 1.10.0, regola dei dati grezzi): vanno nei file del mese (09f-bracciale.js) */
    else if(ev && ev.tipo==='tms-bracciale' && ev.id && pulisciBracciale(ev.giorno)){ brac.push(ev.giorno); fatti.push({nome:f.nome, id:String(ev.id), brData:String(ev.giorno.data)}); }
    /* la palestra scritta dal cliente sul telefono (B6, fino alla 1.13.0): vale solo se il coach non ne ha scelta una */
    else if(ev && ev.tipo==='tms-palestra' && ev.id){ const pa=pulisciPalestra(ev.palestra); if(pa){ palestre.push(pa); fatti.push({nome:f.nome, id:String(ev.id)}); } }
    /* G34: un giorno della scheda segnato fatto (o tolto) sul telefono: va nella scheda del profilo, quindi solo col profilo aperto */
    else if(ev && ev.tipo==='tms-allenamento' && ev.id && pulisciFatto(ev)){ allen.push(ev); fatti.push({nome:f.nome, id:String(ev.id), soloAperto:true}); }
    /* il report che il personal ha chiesto al cliente (15g-report-cliente.js): va in corpo.json, anche coi profili non aperti */
    else if(ev && ev.tipo==='tms-report-cliente' && pulisciRepcli(ev.report)){ repcli.push(ev.report); fatti.push({nome:f.nome, id:String(ev.report.id)}); }
    /* cambio di telefono (15h-cambio-telefono.js): il telefono nuovo chiede la sua storia, e poi dice di averla letta */
    else if(ev && ev.tipo==='tms-ripristino' && ripIdOk(ev.id)){ rip.push(ev.id); fatti.push({nome:f.nome, id:ev.id, rip:ev.id}); }
    else if(ev && ev.tipo==='tms-ripristino-letto' && ripIdOk(ev.id)){ ripLetti.push(ev.id); fatti.push({nome:f.nome, id:ev.id+'-letto'}); }
  }
  return {pesate, foto, dieta, cardio, sedFc, notti, giorni, brac, palestre, allen, pisolini, repcli, rip, ripLetti, fatti};
}
/* arrivati e salvati: il telefono li vede «al PC» e dall'hub se ne vanno */
async function telConfermaEventi(slug, p, fatti){
  const ric=new Set(p.ricevute||[]); fatti.forEach(f=>ric.add(f.id)); p.ricevute=[...ric].slice(-400); telSalva();
  await telScriviStato(slug, p);
  for(const f of fatti){ try{ await telTogli(p, 'dal-telefono/'+f.nome); }catch(e){ logErrore('telefono/togli', e); } }
}
async function telLeggiEventi(slug, p, lista){
  const {pesate, foto, dieta, cardio, sedFc, notti, giorni, brac, palestre, allen, pisolini, repcli, rip, ripLetti, fatti:arrivati}=await telEventi(p, lista);
  let fatti=arrivati;
  if(!fatti.length || activeProfile!==slug) return null;
  const pd=profileDir;
  let rp=null, nFoto=0, nDieta=0, nCardio=0, nSedFc=0, nRec=0, nAllen=0, nRepcli=0;
  /* i campioni del bracciale si scrivono subito nei file dei mesi; un mese che non si legge resta sull'hub */
  if(brac.length){ const r=await braccialeUnisci(pd, brac); nRec+=r.giorni; if(r.falliti.size) fatti=fatti.filter(f=>!(f.brData && r.falliti.has(f.brData))); }
  /* il grezzo delle sedute (battito al secondo, GPS) nel suo file; una seduta che non si scrive resta sull'hub */
  const sfa=await sgSalvaArrivate(pd, cardio.concat(sedFc));
  if(sfa.size){ fatti=fatti.filter(f=>!sfa.has(f.id)); for(let i=cardio.length-1;i>=0;i--) if(sfa.has(String(cardio[i].id))) cardio.splice(i,1);
    for(let i=sedFc.length-1;i>=0;i--) if(sfa.has(String(sedFc[i].id))) sedFc.splice(i,1); }
  if(pesate.length) rp=await importaPesate(pesate);
  if(foto.length) nFoto=await importaFotoRientro(foto);
  if(dieta.length) nDieta=telDietaApplica(dieta);
  if(cardio.length) nCardio=importaCardioTel(cardio, new Set(p.ricevute||[]));   /* già ricevuta = non torna */
  if(sedFc.length){ nSedFc=sedutaFcUnisci(DOC, sedFc, p, new Set(p.ricevute||[])); if(nSedFc){ persist('scheda'); persist('corpo'); } }
  if(notti.length || giorni.length){ const r=recuperoUnisci(DOC, {notti:notti, giorni:giorni}); nRec+=r.notti+r.giorni; if(r.notti+r.giorni) persist('corpo'); }
  if(pisolini.length){ const k=pisoliniUnisci(DOC, pisolini); nRec+=k; if(k) persist('corpo'); }   /* S1 */
  if(palestre.length){ if(!DOC.dati_utente || typeof DOC.dati_utente!=='object') DOC.dati_utente={}; if(palestraUnisci(DOC.dati_utente, palestre)) persist('corpo'); }
  if(allen.length){ nAllen=telFattiUnisci(DOC, allen); if(nAllen){ _telInterno=true; try{ persist('scheda'); } finally{ _telInterno=false; } } }   /* G34 */
  if(repcli.length){ if(!DOC.dati_utente || typeof DOC.dati_utente!=='object') DOC.dati_utente={};
    nRepcli=repcliUnisci(DOC, repcli); if(nRepcli){ persist('corpo'); if(typeof cruscottoInvalida==='function') cruscottoInvalida(); } }
  /* salvataggio VERO su disco prima di togliere qualcosa dall'hub */
  clearTimeout(saveTimer); await flushSaves();
  if(activeProfile!==slug) return null;
  /* il telefono nuovo ha chiesto la sua storia (o l'ha letta): una richiesta non servita resta sull'hub */
  let nRip=0;
  if(rip.length || ripLetti.length){ const r=await ripRispondi(slug, p, rip, ripLetti, corpoFile(DOC), pd); nRip=r.fatti;
    if(r.falliti.size) fatti=fatti.filter(f=>!(f.rip && r.falliti.has(f.rip)));
    if(activeProfile!==slug) return null; }
  await telConfermaEventi(slug, p, fatti);                    /* il telefono vedrà ✔ «arrivata al PC» */
  if(curTab==='corpo') renderCorpo();
  if(nDieta && curTab==='alimentazione') renderAlimentazione();
  if(nCardio && curTab==='cardio') renderCardio();
  if(nSedFc && curTab==='allenamento') renderAllenamento();
  if(nSedFc && curTab==='storico') renderStorico();
  if(nRec && curTab==='corpo') renderCorpo();
  if(nRepcli && curTab==='profilo') renderProfilo();
  return {pesate:rp, foto:nFoto, dieta:nDieta, cardio:nCardio, sedFc:nSedFc, recupero:nRec, allenamento:nAllen, repcli:nRepcli, rip:nRip};
}
/* «dieta seguita» segnata dal cliente sul telefono: DOC.alimentazione.aderenza = {data: {v:'si'|'no'|'', t:ora
   del cambio}}. Vince il cambio più recente (uno più vecchio arrivato dopo non torna indietro); un giorno
   tolto resta con v vuoto, così un vecchio «sì» in ritardo non lo rimette. */
function telDietaApplica(lista){
  const n=telDietaUnisci(DOC.alimentazione=DOC.alimentazione||{bulk:[],mant:[],cut:[]}, lista);
  if(n){ _telInterno=true; try{ persist('alimentazione'); } finally{ _telInterno=false; } }
  return n;
}
function telDietaUnisci(A, lista){
  const ad=A.aderenza=(A.aderenza && typeof A.aderenza==='object' && !Array.isArray(A.aderenza))? A.aderenza : {};
  let n=0;
  lista.slice().sort((a,b)=>String(a.ora||'').localeCompare(String(b.ora||''))).forEach(e=>{
    const d=String(e.data), v=(e.valore==='si'||e.valore==='no')? e.valore : '', ora=String(e.ora||'');
    const c=ad[d]; if(c && c.t && ora && ora<c.t) return;
    ad[d]={v:v, t:ora}; n++; });
  return n;
}

/* G34: i giorni della scheda segnati fatti sul telefono → DOC.scheda.fatti = {chiave: {s, g, d, p, v, t}}: settimana della
   scheda, giorno, data del gesto, giorni in programma, fatto 1/0, ora. Vince il gesto più recente (uno più vecchio arrivato
   dopo non torna indietro); un giorno tolto resta con v 0, così un vecchio «fatto» in ritardo non lo rimette. */
function pulisciFatto(ev){
  return typeof ev.chiave==='string' && ev.chiave.length>0 && ev.chiave.length<=160 && /^\d{4}-\d\d-\d\d$/.test(String(ev.d||'')) &&
    typeof ev.g==='string' && ev.g.length>0 && ev.g.length<=80 && (+ev.p>=0 && +ev.p<=14) && (ev.v===0 || ev.v===1) && typeof ev.ora==='string';
}
function telFattiUnisci(D, lista){
  if(!D.scheda || typeof D.scheda!=='object') D.scheda={settimanale:[],mensile:[]};
  const F=D.scheda.fatti=(D.scheda.fatti && typeof D.scheda.fatti==='object' && !Array.isArray(D.scheda.fatti))? D.scheda.fatti : {};
  let n=0;
  lista.slice().sort((a,b)=>String(a.ora||'').localeCompare(String(b.ora||''))).forEach(e=>{ const k=String(e.chiave), c=F[k], ora=String(e.ora||'');
    if(c && c.t && ora && ora<c.t) return;
    F[k]={s:+e.s||0, g:String(e.g), d:String(e.d), p:+e.p||0, v:e.v? 1 : 0, t:ora}; n++; });
  return n;
}

/* ── i CLIENTI NON APERTI (25/11/2026, richiesta di Marco): il PC controlla anche i loro telefoni, uno alla
      volta, e salva pesate, foto e giorni della dieta direttamente nei file di quel profilo (corpo.json,
      alimentazione.json, foto/), senza aprirlo: così non aspettano sull'hub (dove scadono dopo 30 giorni) e
      lo storico resta completo. Regole di sicurezza: un file illeggibile non si riscrive mai; i valori dello
      Storico misure scritti a mano restano (le pesate si salvano comunque); se intanto apri o cambi profilo
      (profiloCambi) non si conferma niente, i file restano sull'hub e arrivano al giro dopo, senza doppioni
      (gli id). La scheda di un cliente non aperto si unisce quando apri il suo profilo (sull'hub non scade). ── */
const TEL_ALTRI_OGNI=90000;
let _telAltroIdx=0, _telAltriT=null;
const TEL_PANORAMICA={};   /* slug → {controllato, ultimo, arrivati} per la panoramica nelle Impostazioni */
function telAltriCollegati(){
  const st=telStato();
  return profili.map(x=>x.slug).filter(s=>s!==activeProfile && telCollegato(st.profili[s])); }
async function telGiroAltri(){
  if(_telGiroIn || !telDisponibile() || scrittureBloccate || !dataDir || !telPersonal()) return;
  const altri=telAltriCollegati(); if(!altri.length) return;
  const slug=altri[_telAltroIdx++ % altri.length], p=telProf(slug), cambi=profiloCambi;
  _telGiroIn=true;
  try{
    const lista=await telLista(p);
    try{ await ripScadenza(p); }catch(e){ logErrore('telefono/ripristino-scade', e); }
    const pan=TEL_PANORAMICA[slug]=TEL_PANORAMICA[slug]||{};
    pan.controllato=new Date().toISOString();
    const ore=lista.map(x=>+x.ora||0).filter(Boolean); if(ore.length) pan.ultimo=new Date(Math.max(...ore)).toISOString();
    /* clienti che tacciono: l'ultima cosa fatta dal cliente sta nella scheda del telefono (che si unisce solo aprendo il profilo) */
    { const fs=lista.find(x=>x.nome==='scheda.json');
      if(fs && typeof fs.testo==='string'){ try{ const d=await telDecifra(fs.testo, p.codice); if(d && d.tipo==='tms-collegata' && telSegnaAzione(p, d)) telSalva(); }catch(e){ /* illeggibile: al giro dopo */ } } }
    const ev=await telEventi(p, lista), {pesate, foto, dieta, cardio, notti, giorni, brac, palestre, pisolini, repcli}=ev;
    /* il battito delle sedute coi pesi resta sull'hub finché non si apre il profilo (va nella sua scheda) */
    let fatti=ev.fatti.filter(f=>!f.soloAperto);
    if(!fatti.length) return;
    const pd=await dataDir.getDirectoryHandle(slug, {create:false});
    const rc=await leggiJson(pd, FILES.corpo), ra=await leggiJson(pd, FILES.alimentazione);
    if(rc.stato==='illeggibile' || ra.stato==='illeggibile') return;      /* mai sopra un file che non si legge */
    if(profiloCambi!==cambi || activeProfile===slug) return;
    /* il grezzo delle sedute cardio nel suo file, prima di unirle */
    const sfa=await sgSalvaArrivate(pd, cardio);
    if(sfa.size){ fatti=fatti.filter(f=>!sfa.has(f.id)); for(let i=cardio.length-1;i>=0;i--) if(sfa.has(String(cardio[i].id))) cardio.splice(i,1); }
    const co=(rc.stato==='ok' && rc.dati && typeof rc.dati==='object')? rc.dati : corpoFile({});
    const al=(ra.stato==='ok' && ra.dati && typeof ra.dati==='object')? ra.dati : {bulk:[],mant:[],cut:[]};
    const rp=await pesateUnisci(co, pesate, async()=>false);          /* i valori scritti a mano restano */
    const nFoto=await fotoUnisci(co, foto, async(fname, bytes)=>{ const fd=await pd.getDirectoryHandle('foto',{create:true});
      const fh=await fd.getFileHandle(fname,{create:true}); const wr=await fh.createWritable(); await wr.write(bytes); await wr.close(); });
    const nDieta=telDietaUnisci(al, dieta);
    const nCardio=cardioUnisci(co, cardio, new Set(p.ricevute||[]));
    const rRec=(notti.length || giorni.length)? recuperoUnisci(co, {notti:notti, giorni:giorni}) : {notti:0, giorni:0};
    if(palestre.length && (!co.dati_utente || typeof co.dati_utente!=='object')) co.dati_utente={};
    const nPal=palestre.length? palestraUnisci(co.dati_utente, palestre) : 0;   /* B6: la palestra del cliente */
    const nPis=pisolini.length? pisoliniUnisci(co, pisolini) : 0;   /* S1 */
    if(repcli.length && (!co.dati_utente || typeof co.dati_utente!=='object')) co.dati_utente={};
    const nRepcli=repcli.length? repcliUnisci(co, repcli) : 0;   /* il report del cliente (15g) */
    let nRec=rRec.notti+rRec.giorni+nPis;
    if(profiloCambi!==cambi || activeProfile===slug) return;         /* aperto nel frattempo: ci pensa il suo giro */
    if(brac.length){ const r=await braccialeUnisci(pd, brac); nRec+=r.giorni; if(r.falliti.size) fatti=fatti.filter(f=>!(f.brData && r.falliti.has(f.brData))); }
    if(rp.nuove || nFoto || nCardio || rRec.notti+rRec.giorni || nPis || nPal || nRepcli) await writeJson(pd, FILES.corpo, co);
    if(nDieta) await writeJson(pd, FILES.alimentazione, al);
    if(profiloCambi!==cambi || activeProfile===slug) return;         /* aperto mentre scrivevo: si rifà dopo */
    let nRip=0;   /* il telefono nuovo ha chiesto la sua storia (15h-cambio-telefono.js) */
    if(ev.rip.length || ev.ripLetti.length){ const r=await ripRispondi(slug, p, ev.rip, ev.ripLetti, co, pd); nRip=r.fatti;
      if(r.falliti.size) fatti=fatti.filter(f=>!(f.rip && r.falliti.has(f.rip)));
      if(profiloCambi!==cambi || activeProfile===slug) return; }
    await telConfermaEventi(slug, p, fatti);
    pan.arrivati={ora:new Date().toISOString(), pesate:rp.nuove, foto:nFoto, dieta:nDieta, cardio:nCardio, recupero:nRec};
    const pz=[];
    if(rp.nuove) pz.push(rp.nuove+' '+(rp.nuove===1?t('pesata nuova'):t('pesate nuove')));
    if(nFoto) pz.push(nFoto+' '+t('foto'));
    if(nDieta) pz.push(nDieta===1? t('un giorno della dieta') : nDieta+' '+t('giorni della dieta'));
    if(nCardio) pz.push(nCardio===1? t('una seduta cardio') : nCardio+' '+t('sedute cardio'));
    if(nRec) pz.push(t('sonno e recupero dal bracciale'));
    if(nRepcli){ pz.push(nRepcli===1? t('un report del cliente') : nRepcli+' '+t('report del cliente')); if(typeof cruscottoInvalida==='function') cruscottoInvalida(); }
    if(nRip) pz.push(t('la sua storia mandata al telefono nuovo'));
    const nome=(profili.find(x=>x.slug===slug)||{}).nome||slug;
    if(pz.length) telNotizia(t('Dal telefono di')+' '+nome+': '+pz.join(' · '));
  }catch(e){ logErrore('telefono/altri', e); }
  finally{ _telGiroIn=false; }
}
/* il QR del codice del cliente: il telefono lo inquadra (TMS Scheda › Collegamento › «Inquadra il QR») */
function telQrModal(indietro){
  const p=telProf(); if(!telCollegato(p)) return;
  modal(`${croceModal()}<h3>${t('Collega il telefono di')} «${esc(profNome())}»</h3>
    <div class="tel-qr">${qrSvg(qrTestoCodice(p.codice), 240)}</div>
    <div class="lat-nota" style="text-align:center">${t('Sul telefono del cliente: TMS Scheda › Impostazioni › «Inquadra il QR», e punta la fotocamera qui. Oppure scrivi il codice:')}<br><code class="tel-codice">${esc(telCodiceBello(p.codice))}</code>${hubDiPrima(hubDelPersonal())? '' : `<br>${t('e l\'hub:')} <code class="tel-codice">${esc(hubNomeCorto(hubDelPersonal()))}</code>`}</div>
    <div class="lat-nota tel-avviso" style="text-align:center">${t('Chi inquadra questo QR può leggere i dati di questo cliente: mostralo solo a lui.')}</div>
    <div class="modal__actions"><button class="btn" id="tel-qr-indietro">${ico('indietro','p')}${t('Torna alle Impostazioni')}</button></div>`);
  document.getElementById('tel-qr-indietro').onclick=()=>indietro();
  modalChiudibile();
}
/* panoramica dei clienti collegati (Impostazioni › Telefono collegato) */
function telPanoramicaHtml(){
  const st=telStato(), coll=profili.filter(x=>telCollegato(st.profili[x.slug]));
  if(coll.length<2) return '';
  const righe=coll.map(x=>{ const p=st.profili[x.slug], pan=TEL_PANORAMICA[x.slug]||{}, att=x.slug===activeProfile;
    const ultimo=att? p.ultimoTelefono : (pan.ultimo || p.ultimoTelefono);
    const arr=pan.arrivati, pz=[];
    if(arr){ if(arr.pesate) pz.push(arr.pesate+' '+t(arr.pesate===1?'pesata':'pesate')); if(arr.foto) pz.push(arr.foto+' '+t('foto')); if(arr.dieta) pz.push(arr.dieta+' '+t(arr.dieta===1?'giorno della dieta':'giorni della dieta')); if(arr.cardio) pz.push(arr.cardio+' '+t(arr.cardio===1?'seduta cardio':'sedute cardio')); if(arr.recupero) pz.push(t('sonno e recupero dal bracciale')); }
    const cc=telCollegamento(p, ultimo), tit=cc.tel==='on'? t('Il telefono raggiunge l\'hub') : cc.tel==='warn'? t('Il telefono non si fa sentire da più di 7 giorni') : cc.tel==='err'? t('Il telefono non si è ancora collegato') : t('Dal telefono non è ancora arrivato niente');
    return `<div class="tel-cliente${att?' is-on':''}"><b><span class="conn ${TEL_CONN[cc.tel]}" title="${esc(tit)}"><span class="conn__dot"></span></span>${esc(x.nome||x.slug)}</b><span>${ultimo? t('ultimo dal telefono')+' '+esc(telOra(ultimo)) : t('il telefono non ha ancora scritto niente')}${pz.length? ' · '+t('arrivate')+' '+esc(pz.join(', ')) : ''}</span>
      ${att? `<em>${t('aperto')}</em>` : `<button class="btn btn--sm" data-tel-apri="${esc(x.slug)}">${t('Apri')}</button>`}</div>`; }).join('');
  return `<div class="imp-etich" style="margin-top:10px">${t('Clienti collegati')}</div><div class="tel-clienti">${righe}</div>
    <div class="lat-nota">${t('Il TMS controlla anche i telefoni dei profili non aperti e ne salva pesate, foto, giorni della dieta e sedute cardio; le modifiche alla scheda si uniscono quando apri il profilo.')}</div>`;
}

/* ── il giro: pesate e foto, scheda, stato. Solo il profilo ATTIVO (gli altri al loro turno). ── */
async function telGiro(){
  if(_telGiroIn || !telDisponibile() || scrittureBloccate || !profileDir) return;
  const slug=activeProfile, p=telProf(slug);
  if(!telPersonal() || !telCollegato(p)) return;
  _telGiroIn=true; _telSporco=false;   /* una modifica fatta durante il giro lo rimette a true */
  try{
    const lista=await telLista(p);
    try{ await ripScadenza(p); }catch(e){ logErrore('telefono/ripristino-scade', e); }
    const ev=await telLeggiEventi(slug, p, lista);
    const sc=await telSincronizza(slug, p, lista);
    const fs=telHash(JSON.stringify([+p.settimana||1, (p.ricevute||[]).slice(-400), profNome()]));
    if(fs!==p.firmaStato) await telScriviStato(slug, p);
    _telUltimoGiro=new Date(); _telErr=''; telSalva();
    try{ await telVisti(); }catch(e){ logErrore('telefono/visti', e); }   /* l'ultimo contatto dei telefoni (indicatore del collegamento) */
    const pz=[];
    if(ev && ev.pesate && ev.pesate.nuove) pz.push(ev.pesate.nuove+' '+(ev.pesate.nuove===1?t('pesata nuova'):t('pesate nuove')));
    if(ev && ev.foto) pz.push(ev.foto+' '+t('foto nel tab Corpo'));
    if(ev && ev.dieta) pz.push(ev.dieta===1? t('un giorno della dieta') : ev.dieta+' '+t('giorni della dieta'));
    if(ev && ev.cardio) pz.push(ev.cardio===1? t('una seduta cardio') : ev.cardio+' '+t('sedute cardio'));
    if(ev && ev.sedFc) pz.push(ev.sedFc===1? t('il battito di una seduta') : ev.sedFc+' '+t('battiti di sedute'));
    if(ev && ev.recupero) pz.push(t('sonno e recupero dal bracciale'));
    if(ev && ev.repcli) pz.push(ev.repcli===1? t('un report del cliente') : ev.repcli+' '+t('report del cliente'));
    if(ev && ev.rip) pz.push(t('la sua storia mandata al telefono nuovo'));
    if(sc && _telNoteNuove) pz.push(_telNoteNuove===1? t('una nota del cliente nella scheda') : _telNoteNuove+' '+t('note del cliente nella scheda'));
    else if(sc) pz.push(t('scheda aggiornata dal telefono'));
    if(pz.length) telNotizia(t('Dal telefono:')+' '+pz.join(' · '));
  }catch(e){ _telSporco=true; _telErr=String((e&&e.message)||e); logErrore('telefono/giro', e); }
  finally{ _telGiroIn=false; telAggiornaVista(); }
}
/* ALL'AVVIO, TUTTI I CLIENTI (01/12/2026, Marco: «ad ogni apertura dell'app pc ... si aggiornano tutti i clienti»):
   subito un giro su ogni cliente collegato, uno dopo l'altro, invece di uno ogni 90 secondi (con tanti clienti pesate,
   foto e sedute arrivavano dopo minuti). Poi si continua col giro lento di sempre. */
async function telGiroTutti(){
  const altri=telAltriCollegati(); if(!altri.length) return 0;
  telNotizia(t('Controllo i telefoni dei clienti…')+' ('+altri.length+')');
  for(let i=0;i<altri.length;i++){
    while(_telGiroIn) await new Promise(r=>setTimeout(r,200));
    await telGiroAltri();   /* ognuna passa al cliente dopo (_telAltroIdx): così li fa tutti una volta */
  }
  return altri.length;
}
function telAvvia(){
  if(!telDisponibile()) return;
  clearInterval(_telTimer); _telTimer=setInterval(()=>{ telGiro(); }, TEL_OGNI);
  clearInterval(_telAltriT); _telAltriT=setInterval(()=>{ telGiroAltri(); }, TEL_ALTRI_OGNI);
  setTimeout(()=>{ telGiroTutti().catch(e=>logErrore('telefono/avvio', e)); }, 6000);
  setTimeout(()=>{ hubControlla().catch(e=>logErrore('hub/controllo', e)); }, 9000);   /* l'hub è più vecchio del TMS? (15f-hub.js) */
  window.addEventListener('focus', ()=>{ telGiro(); });
  setTimeout(()=>{ telGiro(); }, 2500);
}

/* ── avviso discreto in basso a destra (gli arrivi in automatico non fermano il lavoro) ── */
function telNotizia(testo){
  let el=document.getElementById('tel-notizia');
  if(!el){ el=document.createElement('div'); el.id='tel-notizia'; el.className='tel-notizia no-print'; el.setAttribute('role','status'); document.body.appendChild(el); }
  el.textContent=testo; el.classList.add('is-on');
  clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove('is-on'), 7000);
}
function telOra(iso){ if(!iso) return ''; try{ const d=new Date(iso); return d.toLocaleString(LANG==='en'?'en-GB':'it-IT',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}); }catch(e){ return String(iso); } }

/* ── 🔗 INDICATORE DEL COLLEGAMENTO (Marco, 06/12/2026: «metti un indicatore chiaro quando sono collegati sia al server sia
   fra di loro, senza non possono funzionare»): PC ● — ● hub — ● telefono. Il PC sa del suo giro con l'hub; del telefono sa
   quando l'hub l'ha sentito l'ultima volta (/v1/legami, «visto», hub v3: un dato misurato dall'hub); con un hub più vecchio,
   l'ultima volta che il telefono ha scritto. Verde: collegati. Ambra: il telefono non si fa sentire da più di 7 giorni (il
   collegamento c'è, l'app non viene aperta). Rosso: il PC non raggiunge l'hub, o il telefono non si è mai collegato. ── */
const TEL_SILENZIO=7*86400000;
let _telVisti=null, _telVistiQuando=0;   /* {lid: ora} dall'hub; null: hub senza «visto» (più vecchio della v3) */
async function telVisti(forza){
  if(!forza && Date.now()-_telVistiQuando<60000) return;
  _telVistiQuando=Date.now();
  const r=await telHub('GET', '/v1/legami', {gettone:await telGettone()});
  if(!r.ok) return;
  const l=(await r.json()).legami||[];
  if(l.length) _telVisti=l.every(x=>x && ('visto' in x))? Object.fromEntries(l.map(x=>[x.lid, x.visto])) : null;
}
/* lo stato dei due tratti: pc = PC ↔ hub, tel = telefono ↔ hub ('on' | 'warn' | 'err' | 'attesa'); ora = ultimo contatto */
function telCollegamento(p, ultimo){
  p=p||telProf();
  const pc=_telErr? 'err' : _telUltimoGiro? 'on' : 'attesa';
  const vh=(_telVisti && p && p.lid && +_telVisti[p.lid]) || 0;   /* l'hub ha sentito il telefono */
  const u=ultimo || (p && p.ultimoTelefono), ut=(u && Date.parse(u)) || 0;   /* l'ultimo file arrivato dal telefono */
  const ora=Math.max(vh, ut) || null;
  const tel=ora? (Date.now()-ora>TEL_SILENZIO? 'warn' : 'on') : (_telVisti? 'err' : 'attesa');
  return {pc:pc, tel:tel, ora:ora, daHub:!!vh};
}
const TEL_CONN={on:'is-on', warn:'is-warn', err:'is-err', attesa:''};
/* i tre pallini e i due tratti: lo stato di ognuno e la frase che lo dice */
function telStati(p){
  const c=telCollegamento(p), hub=(c.pc==='on' || c.tel==='on' || c.tel==='warn')? 'on' : c.pc;
  const tPc=c.pc==='on'? t('Il PC raggiunge l\'hub') : c.pc==='err'? t('Il PC non raggiunge l\'hub') : t('Il PC non ha ancora controllato l\'hub');
  const tTel=c.tel==='on'? t('Il telefono raggiunge l\'hub') : c.tel==='warn'? t('Il telefono non si fa sentire da più di 7 giorni') : c.tel==='err'? t('Il telefono non si è ancora collegato') : t('Dal telefono non è ancora arrivato niente');
  return {pc:c.pc, hub:hub, tel:c.tel, ora:c.ora, daHub:c.daHub, tPc:tPc, tTel:tTel};
}
function telCatenaHtml(p){
  const S=telStati(p);
  const nodo=(st, txt, tit)=>`<span class="conn ${TEL_CONN[st]}" title="${esc(tit)}"><span class="conn__dot"></span>${esc(txt)}</span>`;
  const filo=(st, tit)=>`<span class="tel-filo ${TEL_CONN[st]}" title="${esc(tit)}"></span>`;
  return `<span class="tel-catena" aria-label="${esc(S.tPc+' · '+S.tTel)}">${nodo(S.pc,'PC',S.tPc)}${filo(S.pc,S.tPc)}${nodo(S.hub,'hub',t('L\'hub, da dove passano i dati'))}${filo(S.tel,S.tTel)}${nodo(S.tel,t('telefono'),S.tTel)}</span>`;
}
/* la frase sotto la catena: cosa vuol dire e, se manca qualcosa, cosa fare */
function telCatenaFrase(p){
  const c=telCollegamento(p), nome='«'+profNome()+'»', quando=c.ora? telOra(new Date(c.ora).toISOString()) : '';
  if(c.pc==='err') return {cls:'tel-avviso', testo:t('Il PC non raggiunge l\'hub: finché non si ricollega, fra PC e telefono non passa niente. Controlla la connessione a internet.')+' ('+_telErr+')'};
  if(c.tel==='err') return {cls:'tel-avviso', testo:t('Il telefono di')+' '+nome+' '+t('non si è ancora collegato: sul telefono, TMS Scheda › Impostazioni › «Inquadra il QR» (o scrivi hub e codice). Finché non lo fa, PC e telefono non si parlano.')};
  if(c.tel==='warn') return {cls:'tel-avviso', testo:t('Il telefono di')+' '+nome+' '+t('non si fa sentire da')+' '+Math.floor((Date.now()-c.ora)/86400000)+' '+t('giorni')+' ('+quando+'): '+t('il collegamento c\'è, ma l\'app non viene aperta.')};
  if(c.pc==='on' && c.tel==='on') return {cls:'hub-ok', testo:'✓ '+t('PC e telefono di')+' '+nome+' '+t('sono collegati all\'hub e fra loro: scheda, dieta, pesate e foto passano da sole.')+' '+(c.daHub? t('Ultimo contatto del telefono:') : t('Ultimo dal telefono:'))+' '+quando+'.'};
  if(c.tel==='attesa' && c.pc==='on') return {cls:'', testo:t('Il telefono di')+' '+nome+' '+t('non ha ancora scritto niente: se non si è collegato, sul telefono TMS Scheda › Impostazioni › «Inquadra il QR».')};
  return {cls:'', testo:t('Controllo il collegamento con l\'hub…')};
}

/* ── 🔗 IL SIMBOLO o-o-o NELLA FILA DELLE SCHEDE (Marco, 07/12/2026: «lo stato di connessione pc-hub-telefono spostiamolo
   (come solo simbolo) nella zona cerchiata e il simbolo è o-o-o dove i pallini si illuminano di vari colori a seconda dello
   stato della connessione; se ci clicco sopra si apre un piccolo diagramma di cosa indica e di come funziona
   l'indicatore»). In fondo a destra nella fila delle schede, solo se il profilo aperto è collegato a un telefono: primo
   pallino il PC, in mezzo l'hub, ultimo il telefono; ogni tratto ha il colore del collegamento che unisce i due pallini.
   Cambia solo il colore: la misura resta quella. Col clic, lo schema (#tel-schema) sotto il simbolo. ── */
function telSimboloHtml(S){
  const p=st=>`<i class="tel-simbolo__p ${TEL_CONN[st]}"></i>`, f=st=>`<i class="tel-simbolo__f ${TEL_CONN[st]}"></i>`;
  return p(S.pc)+f(S.pc)+p(S.hub)+f(S.tel)+p(S.tel);
}
function telSimboloAggiorna(){
  const b=document.getElementById('tel-simbolo'); if(!b) return;
  let p=null; try{ p=telDisponibile()? telProf() : null; }catch(e){ p=null; }
  if(!telCollegato(p)){ b.hidden=true; b.innerHTML=''; telSchemaChiudi(); return; }
  const S=telStati(p), tit=t('Collegamento PC, hub e telefono')+': '+S.tPc+' · '+S.tTel;
  b.innerHTML=telSimboloHtml(S); b.title=tit; b.setAttribute('aria-label', tit); b.hidden=false;
  if(!b.onclick) b.onclick=e=>{ e.stopPropagation(); if(document.getElementById('tel-schema')) telSchemaChiudi(); else telSchemaApri(); };
  if(document.getElementById('tel-schema')) telSchemaDisegna();
}
/* lo schema: i tre pallini grandi coi nomi, cosa dice ognuno adesso, cosa vogliono dire i colori, come funziona */
function telSchemaHtml(){
  const p=telProf(), S=telStati(p), f=telCatenaFrase(p), quando=S.ora? telOra(new Date(S.ora).toISOString()) : '';
  const giro=_telUltimoGiro? ' ('+t('controllato alle')+' '+_telUltimoGiro.toLocaleTimeString(LANG==='en'?'en-GB':'it-IT',{hour:'2-digit',minute:'2-digit'})+')' : '';
  const nodo=(st, lab)=>`<span class="tel-schema__nodo"><i class="tel-simbolo__p ${TEL_CONN[st]}"></i><span>${esc(lab)}</span></span>`;
  const filo=st=>`<i class="tel-schema__filo tel-simbolo__f ${TEL_CONN[st]}"></i>`;
  const riga=(st, txt)=>`<li><i class="tel-simbolo__p ${TEL_CONN[st]}"></i><span>${txt}</span></li>`;
  return `<h4>${esc(t('Collegamento con il telefono di'))} ${esc(profNome())}</h4>
    <div class="tel-schema__diag">${nodo(S.pc,'PC')}${filo(S.pc)}${nodo(S.hub,'hub')}${filo(S.tel)}${nodo(S.tel,t('telefono'))}</div>
    <ul class="tel-schema__stati">${riga(S.pc, '<b>'+esc(t('PC e hub'))+'</b> · '+esc(S.tPc+giro))}${riga(S.tel, '<b>'+esc(t('Telefono e hub'))+'</b> · '+esc(S.tTel)+(quando? ' · '+esc(t('ultimo contatto'))+' '+esc(quando) : ''))}</ul>
    ${f.cls==='tel-avviso'? `<div class="lat-nota tel-avviso">${esc(f.testo)}</div>` : ''}
    <div class="tel-schema__tit">${esc(t('I colori'))}</div>
    <ul class="tel-schema__leg">${riga('on', esc(t('verde: si sentono, i dati passano da soli')))}${riga('warn', esc(t('giallo: il telefono non si fa sentire da più di 7 giorni (il collegamento c\'è, l\'app non viene aperta)')))}${riga('err', esc(t('rosso: il PC non raggiunge l\'hub, o il telefono non si è mai collegato')))}${riga('attesa', esc(t('grigio: non ancora controllato')))}</ul>
    <div class="tel-schema__tit">${esc(t('Come funziona'))}</div>
    <p class="tel-schema__testo">${esc(t('Il primo pallino è questo PC, quello in mezzo l\'hub (su internet, da dove passano scheda, dieta, pesate e foto, cifrate), l\'ultimo il telefono del cliente. Ogni tratto ha il colore del collegamento fra i due pallini. Il PC controlla l\'hub ogni 20 secondi mentre è aperto il profilo del cliente; il telefono ogni minuto mentre l\'app è aperta, e l\'hub segna quando l\'ha sentito l\'ultima volta.'))}</p>
    <div class="tel-schema__piede"><button type="button" class="btn btn--sm" id="tel-schema-imp">${ico('ingranaggio','p')}${esc(t('Impostazioni › Telefono collegato'))}</button></div>`;
}
function telSchemaDisegna(){
  const box=document.getElementById('tel-schema'); if(!box) return;
  box.innerHTML=telSchemaHtml();
  const b=document.getElementById('tel-schema-imp');
  if(b) b.onclick=()=>{ telSchemaChiudi(); Promise.resolve(impostazioniModal()).then(()=>{ const x=document.getElementById('imp-tel'); if(x){ try{ x.scrollIntoView({block:'start'}); }catch(e){} } }).catch(e=>logErrore('telefono/schema', e)); };
  telSchemaPosiziona();
}
function telSchemaPosiziona(){
  const box=document.getElementById('tel-schema'), b=document.getElementById('tel-simbolo'); if(!box || !b) return;
  const r=b.getBoundingClientRect();
  box.style.top=Math.round(r.bottom+6)+'px';
  box.style.right=Math.max(8, Math.round(window.innerWidth-r.right))+'px';
  box.style.maxHeight=Math.max(200, window.innerHeight-r.bottom-20)+'px';
}
function telSchemaApri(){
  telSchemaChiudi();
  const box=document.createElement('div'); box.id='tel-schema'; box.className='tel-schema no-print'; box.setAttribute('role','dialog');
  box.setAttribute('aria-label', t('Collegamento PC, hub e telefono'));
  document.body.appendChild(box);
  const b=document.getElementById('tel-simbolo'); if(b){ b.setAttribute('aria-expanded','true'); b.classList.add('is-aperto'); }
  telSchemaDisegna();
  document.addEventListener('mousedown', _telSchemaFuori, true);
  document.addEventListener('keydown', _telSchemaTasti, true);
  window.addEventListener('resize', telSchemaChiudi);
}
function telSchemaChiudi(){
  const box=document.getElementById('tel-schema'); if(box) box.remove();
  const b=document.getElementById('tel-simbolo'); if(b){ b.setAttribute('aria-expanded','false'); b.classList.remove('is-aperto'); }
  document.removeEventListener('mousedown', _telSchemaFuori, true);
  document.removeEventListener('keydown', _telSchemaTasti, true);
  window.removeEventListener('resize', telSchemaChiudi);
}
function _telSchemaFuori(e){ const box=document.getElementById('tel-schema'), b=document.getElementById('tel-simbolo');
  if(!box || box.contains(e.target) || (b && b.contains(e.target))) return; telSchemaChiudi(); }
function _telSchemaTasti(e){ if(e.key!=='Escape') return; e.preventDefault(); e.stopPropagation(); telSchemaChiudi();
  const b=document.getElementById('tel-simbolo'); if(b){ try{ b.focus({preventScroll:true}); }catch(_){} } }

/* riga nel tab Pesi: la scheda è collegata al telefono */
function telRigaPesi(){
  if(!telDisponibile()) return '';
  const p=telProf(); if(!telCollegato(p)) return '';
  const s=t('Scheda collegata al telefono')+' · '+t('settimana')+' <b>'+(+p.settimana||1)+'</b>'+
    ' · '+(p.ultimoTelefono? t('ultimo dal telefono')+' <b>'+esc(telOra(p.ultimoTelefono))+'</b>' : t('il telefono non ha ancora scritto niente'))+
    '<br><span class="muted">'+t('Quello che cambi qui o sul telefono si allinea da solo. «Salva nello Storico» chiude la settimana anche sul telefono; la scheda resta collegata per la settimana dopo.')+'</span>';
  return `<div class="tel-riga no-print" id="tel-riga"><span>${s}</span></div>`;   /* lo stato del collegamento: il simbolo o-o-o nella fila delle schede */
}
/* riga nella finestra di «Salva nello Storico»: quanto è fresco quello che è arrivato dal telefono */
function telRigaSalva(){
  if(!telDisponibile()) return '';
  const p=telProf(); if(!telCollegato(p)) return '';
  return `<p class="muted" style="font-size:13px;margin:6px 0 0">${p.ultimoTelefono? t('Ultimo aggiornamento dal telefono:')+' <b>'+esc(telOra(p.ultimoTelefono))+'</b>' : t('Dal telefono non è ancora arrivato niente.')} ${t('Salvando, la settimana si chiude anche sul telefono.')}</p>`;
}
function telAggiornaVista(){
  const r=document.getElementById('tel-riga');
  if(r){ const tmp=document.createElement('div'); tmp.innerHTML=telRigaPesi(); const nuovo=tmp.firstElementChild; if(nuovo) r.replaceWith(nuovo); }
  const s=document.getElementById('imp-tel-stato'); if(s) s.innerHTML=telStatoHtml();
  telSimboloAggiorna();
}
function telAggancia(){ /* la riga dei Pesi non ha più comandi: la scheda è sempre collegata */ }

/* ── ⚙ Impostazioni › Telefono collegato ── */
/* Impostazioni › Telefono collegato: la catena PC — hub — telefono, cosa vuol dire, e i dettagli */
function telStatoHtml(){
  const p=telProf();
  if(!telCollegato(p)) return `<div class="lat-nota">${esc(t('Il profilo attivo non è collegato.'))}</div>`;
  const f=telCatenaFrase(p);
  return `<div class="tel-collegamento">${telCatenaHtml(p)}</div><div class="lat-nota${f.cls? ' '+f.cls : ''}" id="imp-tel-frase">${esc(f.testo)}</div><div class="lat-nota">${telTestoStato()}</div>`;
}
function telTestoStato(){
  const p=telProf();
  if(!telCollegato(p)) return t('Il profilo attivo non è collegato.');
  const pz=[t('settimana')+' '+(+p.settimana||1)];
  if(p.ultimoTelefono) pz.push(t('ultimo dal telefono')+' '+telOra(p.ultimoTelefono));
  if(p.ultimaSalvata) pz.push(t('ultima settimana salvata il')+' '+telOra(p.ultimaSalvata.quando));
  if((p.ricevute||[]).length) pz.push((p.ricevute||[]).length+' '+t('pesate e foto ricevute'));
  if(_telUltimoGiro) pz.push(t('controllato alle')+' '+_telUltimoGiro.toLocaleTimeString(LANG==='en'?'en-GB':'it-IT',{hour:'2-digit',minute:'2-digit'}));
  return esc(pz.join(' · '));
}
function telSezioneImpostazioni(){
  const intro=`<div class="lat-nota" style="margin:0 0 8px">${t('Il TMS (il personal) e l\'app TMS Scheda di ogni cliente condividono la scheda dei Pesi (si modifica da tutte e due le parti) e si passano dieta, pesate e foto attraverso l\'hub del TMS su internet. Ogni cliente ha il suo codice e i suoi file sono cifrati con quello: l\'hub vede solo file illeggibili e non tiene lo storico, che resta su questo PC.')}</div>`;
  if(!telDisponibile()) return `<div class="imp-sez" id="imp-tel"><h4>${t('Telefono collegato')}</h4>${intro}<div class="lat-nota">${t('L\'hub del TMS non è ancora configurato in questa versione.')}</div></div>`;
  const pe=telPersonal(), p=telProf(), nome=esc(profNome());
  if(!pe) return hubSezioneNuovo(intro);   /* crea il tuo hub, o collegati a quello che hai (15f-hub.js) */
  const rec=_telMostraRec? `<div class="imp-riga imp-codice"><span>${t('Codice di recupero')}</span><code class="tel-codice" id="imp-tel-rec">${esc(telCodiceBello(pe.codice))}</code><span class="gruppo"><button class="btn btn--sm" id="imp-tel-copia-rec">${t('Copia')}</button></span></div>
      <div class="lat-nota tel-avviso">${t('Conservalo in un posto sicuro: serve per passare a un PC nuovo senza ricollegare i clienti. Chi lo ha può leggere i dati dei tuoi clienti sull\'hub.')}</div>`
    : `<div class="imp-riga"><span>${t('Personal attivo')}</span><span class="gruppo"><button class="btn btn--sm" id="imp-tel-mostra-rec">${t('Mostra il codice di recupero')}</button></span></div>`;
  /* le condizioni d'uso (15e-kit.js): accettate all'«Attiva»; chi era già personal, o ha una versione vecchia, le accetta qui */
  const ca=condAccettate(), cond=condInRegola()
    ? `<div class="imp-riga"><span>${t('Condizioni d\'uso')}</span><span class="muted" id="imp-tel-cond-stato">${t('accettate il')} ${esc(kitData(ca.data))} · ${t('versione')} ${+ca.versione}</span><span class="gruppo"><button class="btn btn--sm" id="imp-tel-cond">${t('Leggi')}</button></span></div>`
    : `<div class="imp-riga"><span>${t('Condizioni d\'uso')}</span><span class="gruppo"><button class="btn btn--sm btn--ember" id="imp-tel-cond">${t('Leggi e accetta')}</button></span></div>
      <div class="lat-nota tel-avviso" id="imp-tel-cond-stato">${ca? t('Le condizioni d\'uso sono cambiate: leggi e accetta la versione nuova.') : t('Non le hai ancora accettate: per i dati dei tuoi clienti il titolare sei tu, e li informi tu.')}</div>`;
  const hubC=hubDelPersonal(), hubRiga=hubDiPrima(hubC)? '' : `<div class="imp-riga"><span>${t('Hub da scrivere sul telefono')}</span><code class="tel-codice" id="imp-tel-hub">${esc(hubNomeCorto(hubC))}</code></div>`;
  const prof=telCollegato(p)? hubRiga+`<div class="imp-riga imp-codice"><span>${t('Codice del telefono di')} «${nome}»</span><code class="tel-codice" id="imp-tel-codice">${esc(telCodiceBello(p.codice))}</code><span class="gruppo"><button class="btn btn--sm" id="imp-tel-copia">${t('Copia')}</button><button class="btn btn--sm" id="imp-tel-qr">${t('QR')}</button></span></div>
      <div class="imp-riga imp-codice-azioni">${coachSoloMe()? '' : `<span class="gruppo"><button class="btn btn--sm btn--ember" id="imp-tel-kit">${t('Kit di benvenuto')}</button></span>`}<span class="gruppo"><button class="btn btn--sm" id="imp-tel-nuovo">${t('Nuovo codice')}</button><button class="btn btn--sm" id="imp-tel-togli">${t('Stacca')}</button></span></div>
      <div class="lat-nota">${t('Sul telefono del cliente: TMS Scheda › Impostazioni › «Inquadra il QR» (pulsante QR qui sopra) o scrivi questo codice. Si fa una volta sola.')}${coachSoloMe()? '' : ' '+t('Il Kit di benvenuto mette tutto in un PDF da stampare o mandare: come si installa l\'app, il codice, l\'informativa e il consenso da firmare.')}</div>
      <div id="imp-tel-stato">${telStatoHtml()}</div>`
    : `<div class="imp-riga"><span>${t('Profilo')} «${nome}»</span><span class="gruppo"><button class="btn btn--sm btn--ember" id="imp-tel-prof">${t('Collega un telefono')}</button></span></div>
      <div class="lat-nota">${t('Crea il codice da scrivere sul telefono di questo cliente (o sul tuo, se il profilo è il tuo).')}</div>`;
  return `<div class="imp-sez" id="imp-tel">
      <h4>${t('Telefono collegato')}</h4>${intro}${rec}${hubRigheAttivo()}${cond}${prof}${telPanoramicaHtml()}
    </div>`;
}
function telAgganciaImpostazioni(riapri){
  const m=document.getElementById('modal'); if(!m || !document.getElementById('imp-tel')) return;
  const su=(id,fn)=>{ const b=document.getElementById(id); if(b) b.onclick=async()=>{ try{ await fn(); }catch(e){ logErrore('telefono/impostazioni', e); avviso(String((e&&e.message)||e)); } riapri(); }; };
  /* creare l'hub, collegarsi a uno che c'è già, aggiornarlo (15f-hub.js); prima di attivare, le condizioni d'uso */
  hubAggancia(riapri);
  { const b=document.getElementById('imp-tel-cond'); if(b) b.onclick=()=>condModal(condInRegola()? {indietro:riapri} : {indietro:riapri, accetta:async c=>{ condSalva(c); }}); }
  { const b=document.getElementById('imp-tel-kit'); if(b) b.onclick=()=>kitModal(riapri); }
  su('imp-tel-mostra-rec', async()=>{ _telMostraRec=true; });
  { const b=document.getElementById('imp-tel-qr'); if(b) b.onclick=()=>telQrModal(riapri); }
  document.querySelectorAll('[data-tel-apri]').forEach(b=>{ b.onclick=async()=>{ closeModal(); await switchProfile(b.getAttribute('data-tel-apri')); }; });
  su('imp-tel-copia-rec', async()=>{ try{ await navigator.clipboard.writeText(telCodiceBello(telPersonal().codice)); telNotizia(t('Codice copiato.')); }catch(e){} });
  su('imp-tel-prof', async()=>{ await telCollega(activeProfile); await telGiro(); if(curTab==='allenamento') renderAllenamento(); });
  su('imp-tel-nuovo', async()=>{
    if(!await conferma(t('Per un telefono nuovo non serve un codice nuovo: sul telefono nuovo il cliente inquadra lo stesso QR e con «Riprendi i miei dati dal personal» ritrova sedute, sonno, pesate e foto.')+' '+
      t('Il codice nuovo serve se il telefono è perso o rubato: quello vecchio smette di funzionare e quello che non aveva ancora mandato resta lì. Continuo?'))) return;
    /* prima si prende quello che il telefono vecchio ha già lasciato sull'hub: col legame vecchio se ne andrebbe */
    while(_telGiroIn) await new Promise(r=>setTimeout(r, 50));
    try{ await telGiro(); }catch(e){ logErrore('telefono/nuovo-codice', e); }
    await telCollega(activeProfile); await telGiro(); });
  su('imp-tel-copia', async()=>{ try{ await navigator.clipboard.writeText(telCodiceBello(telProf().codice)); telNotizia(t('Codice copiato.')); }catch(e){} });
  su('imp-tel-togli', async()=>{ if(!await conferma(t('La scheda di questo profilo non è più collegata al telefono: l\'hub cancella i suoi file e quello che il telefono manda non arriva più. Continuo?'))) return;
    await telStacca(activeProfile); if(curTab==='allenamento') renderAllenamento(); });
}
