/* ════ 🔗 SCHEDA COLLEGATA COL TMS DEL PERSONAL, 🔔 PROMEMORIA, ⬆ AGGIORNAMENTO DELL'APK (solo nell'APK) ════
   Dal 24/11/2026 telefono e PC si passano i file attraverso l'HUB DEL TMS (Cloudflare, hub/worker.js),
   non più attraverso una cartella di Google Drive. Il cliente scrive una volta il CODICE che gli dà il suo
   personal (20 segni): dal codice, con HKDF-SHA256, si ricavano l'id del legame, il gettone d'accesso
   all'hub e la chiave AES-GCM (stesso calcolo del TMS, src/app/15c-telefono.js). L'hub vede solo file
   cifrati e non tiene lo storico: quello resta sul PC del personal.
     dal-pc/stato.json, scheda.json, video.json      li scrive SOLO il PC
     dal-telefono/scheda.json, eventi/*               li scrive SOLO il telefono
   · SCHEDA COLLEGATA (richiesta di Marco: «le modifiche di uno modificano l'altra e solo a Salva si
     cristallizza»): una scheda sola, due schermi. Ogni riga ha un id stabile e ogni campo l'ora
     dell'ultima modifica; a ogni giro si datano i campi cambiati qui, si legge il file del PC, si
     unisce campo per campo (VINCE L'ORA PIÙ RECENTE) e si scrive il proprio. Stesse regole del TMS.
     «💾 Salva nello Storico» sul PC alza il numero della settimana: qui si azzerano fatica, durata e
     spunte ✔, e la scheda resta collegata.
   · ogni pesata e ogni foto diventa un file: il PC la salva, la toglie dall'hub e la segna fra le
     «ricevute» → qui compare ✔ «al PC».
   File illeggibili si saltano e si riprovano al giro dopo (ogni minuto ad app aperta, e pochi secondi
   dopo ogni modifica). */
const COL_KEY='tms-col', COL_SALE='tms-hub-v1', COL_OGNI=60000, COL_LUNGO=20;
/* l'hub di Marco di prima (TEL_HUB in src/app/15c-telefono.js). Dal 06/12/2026 ogni personal ha il suo hub (src/app/15f-hub.js):
   il cliente lo scrive col codice, o arriva col QR («TMS:<HUB>/<CODICE>»), e sta nel collegamento (colConf().hub).
   Chi era collegato prima non ce l'ha: per lui resta questo. */
const COL_HUB='https://tms-hub.marco-martinellione.workers.dev';
const COL={stato:'', ultimo:null, errore:'', inCorso:false, chiesto:{}, apk:null, chiestoApk:'', id:null, idDi:'', modT:null, inviata:null, timer:null, prestoT:null, msg:'', rifiutata:false, attesa:false, pcVisto:null, pcHub:false, ioQuando:0};
/* ── CLIENTI CHE TACCIONO (06/12/2026, soluzione B scelta da Marco): l'ora dell'ultima cosa fatta dal cliente nell'app
      (campi della scheda e giorno segnato, seduta, cardio, pesata, dieta, foto, pisolini, «Incolla i dati di Salute»). Un dato
      misurato (quando l'ha fatto), per profilo collegato; va al PC con la scheda (azione) e il semaforo del personal dice da
      quanti giorni il cliente tace. Gli scaricamenti del bracciale in sottofondo non contano. ── */
function azioneKey(){ return 'tms-azione-'+(colConf().slug||'cliente'); }
function azioneSegna(){ try{ localStorage.setItem(azioneKey(), String(Date.now())); }catch(e){} }
function azioneUltima(){ try{ const v=+(localStorage.getItem(azioneKey())||0); return v>0? v : 0; }catch(e){ return 0; } }
function colConf(){ try{ const o=JSON.parse(localStorage.getItem(COL_KEY)||'{}'); return (o&&typeof o==='object')?o:{}; }catch(e){ return {}; } }
function colSalvaConf(o){ try{ localStorage.setItem(COL_KEY, JSON.stringify(o||{})); }catch(e){} }
function colHubUrl(){ return String(window.TMS_HUB||COL.hubProva||colConf().hub||COL_HUB||'').replace(/\/+$/,''); }
/* da quello che si scrive (o dal QR) → «https://host»; '' se vuoto; null se non va. Il nome corto, senza punti, è quello di
   Cloudflare: «marco-rossi» → https://tms-hub.marco-rossi.workers.dev (come hubIndirizzo nel TMS) */
function colHubDa(testo){
  let s=String(testo||'').trim().toLowerCase(); if(!s) return '';
  s=s.replace(/^https?:\/\//,'').replace(/[/?#].*$/,'').replace(/\.+$/,'');
  if(s.indexOf('.')<0) s='tms-hub.'+s+'.workers.dev';
  return /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/.test(s)? 'https://'+s : null;
}
function colHubCorto(url){ const h=String(url||'').replace(/^https?:\/\//,'').replace(/\/.*$/,''); const m=/^tms-hub\.([a-z0-9-]+)\.workers\.dev$/.exec(h); return m? m[1] : h; }
/* il collegamento c'è solo nell'APK, con l'hub configurato */
/* l'APK, o la web app per iPhone sul sito (hub/prepara-app.cjs scrive TMS_WEB_VERSIONE) */
function colPuo(){ return !!((window.TMS_APK_VERSIONE || window.TMS_WEB_VERSIONE) && colHubUrl() && typeof fetch==='function' && window.crypto && crypto.subtle); }
function colAttivo(){ const c=colConf(); return !!(colPuo() && c.codice && c.lid); }
function colPulito(c){ return String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,''); }
/* dal codice: id del legame, gettone d'accesso all'hub e chiave AES-GCM. Identico al TMS (src/app/15c-telefono.js). */
function colB64(u8){ let s=''; for(let i=0;i<u8.length;i+=0x8000) s+=String.fromCharCode.apply(null, Array.from(u8.subarray(i,i+0x8000))); return btoa(s); }
function colDaB64(s){ const bin=atob(String(s||'')); const out=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i); return out; }
function colHex(u8){ return Array.from(u8, b=>b.toString(16).padStart(2,'0')).join(''); }
async function colIdentita(codice){
  const c=colPulito(codice||colConf().codice); if(!c) throw new Error(tt('manca il codice di collegamento'));
  if(COL.id && COL.idDi===c) return COL.id;
  const enc=new TextEncoder(), sale=enc.encode(COL_SALE);
  const base=await crypto.subtle.importKey('raw', enc.encode(c), 'HKDF', false, ['deriveBits','deriveKey']);
  const bits=async(scopo,n)=>new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF', hash:'SHA-256', salt:sale, info:enc.encode(scopo)}, base, n*8));
  const id={lid:colHex(await bits('id',8)), gettone:colB64(await bits('gettone',32)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),
    chiave:await crypto.subtle.deriveKey({name:'HKDF', hash:'SHA-256', salt:sale, info:enc.encode('chiave')}, base, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt'])};
  COL.id=id; COL.idDi=c; return id;
}
async function colCifra(obj){
  const iv=new Uint8Array(12); crypto.getRandomValues(iv); const enc=new TextEncoder();
  const ct=await crypto.subtle.encrypt({name:'AES-GCM', iv:iv, additionalData:enc.encode(COL_SALE)}, (await colIdentita()).chiave, enc.encode(JSON.stringify(obj)));
  return JSON.stringify({tms:'hub', v:1, iv:colB64(iv), dati:colB64(new Uint8Array(ct))});
}
async function colDecifra(testo, codice){
  const env=JSON.parse(testo);
  if(!env || env.tms!=='hub' || env.v!==1 || !env.iv || !env.dati) throw new Error('non è un file di scambio del TMS');
  const pt=await crypto.subtle.decrypt({name:'AES-GCM', iv:colDaB64(env.iv), additionalData:new TextEncoder().encode(COL_SALE)}, (await colIdentita(codice)).chiave, colDaB64(env.dati));
  return JSON.parse(new TextDecoder().decode(pt));
}
/* l'hub, col gettone di questo cliente: si vedono solo i file del suo legame */
async function colHub(metodo, percorso, testo, codice){
  const id=await colIdentita(codice), h={Authorization:'Bearer '+id.gettone};
  if(testo!==undefined) h['Content-Type']='text/plain; charset=utf-8';
  let r; try{ r=await fetch(colHubUrl()+percorso, {method:metodo, headers:h, body:testo, cache:'no-store'}); }
  catch(e){ throw new Error(tt('hub del TMS non raggiungibile (rete?)')); }
  if(r.status===401 || r.status===403){ const e=new Error(tt('Il collegamento non vale più: sul PC è stato creato un codice nuovo o il profilo è stato staccato.')); e.stato=r.status; throw e; }
  return r;
}
function colErrHub(r){ return new Error(tt('l\'hub del TMS ha risposto con un errore')+' ('+r.status+')'); }
async function colScrivi(percorso, testo){ const r=await colHub('PUT', '/v1/f/'+colConf().lid+'/'+percorso, String(testo)); if(!r.ok) throw colErrHub(r); }
async function colLeggi(percorso){ const r=await colHub('GET', '/v1/f/'+colConf().lid+'/'+percorso); if(r.status===404) return null; if(!r.ok) throw colErrHub(r); return await r.text(); }
/* stato e scheda del PC in una chiamata sola (il video a parte, solo quando cambia) */
async function colListaPc(codice, lid){
  const salta=['video.json'].concat(codice? [] : ripSalta()).map(encodeURIComponent).join(',');   /* la storia per un telefono nuovo: un file alla volta */
  const r=await colHub('GET', '/v1/f/'+(lid||colConf().lid)+'?dir=dal-pc/&testo=1&salta='+salta, undefined, codice);
  if(!r.ok) throw colErrHub(r);
  const j=await r.json(); return Array.isArray(j.file)? j.file : [];
}
function colNomeFile(tipo,id){ return tipo+'-'+String(id||'').replace(/[^A-Za-z0-9-]+/g,'_').slice(0,80)+'.json'; }
function colQuando(d){ if(!d) return ''; try{ return new Date(d).toLocaleString(LANGP==='en'?'en-GB':'it-IT',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}); }catch(e){ return String(d); } }
function colOraBreve(d){ try{ return new Date(d).toLocaleTimeString(LANGP==='en'?'en-GB':'it-IT',{hour:'2-digit',minute:'2-digit'}); }catch(e){ return ''; } }

/* ── il giro: stato del PC, scheda, ricevute, pesate e foto da mandare ── */
async function colGiro(){
  if(COL.inCorso || !colPuo()) return;
  COL.inCorso=true;
  try{
    if(!colAttivo()) return;
    let lista;
    try{ lista=await colListaPc(); }catch(e){ if(e.stato){ COL.stato='staccato'; COL.errore=e.message; return; } throw e; }
    const fs=lista.find(x=>x.nome==='stato.json');
    if(!fs || typeof fs.testo!=='string'){ COL.stato='attesa'; return; }
    let st; try{ st=await colDecifra(fs.testo); }catch(e){ COL.stato='illeggibile'; return; }
    if(!st || st.tipo!=='tms-stato'){ COL.stato='illeggibile'; return; }
    COL.stato='ok'; COL.ultimo=new Date(); COL.errore='';
    await colPcVisto(fs);
    { const c=colConf(), pr=st.profilo||{};
      if((pr.nome && pr.nome!==c.nome) || (pr.slug && pr.slug!==c.slug)){ c.nome=pr.nome||c.nome; c.slug=pr.slug||c.slug; colSalvaConf(c); } }
    await colRicevute(st);
    const giaScheda=colCollegata();   /* la storia si unisce quando pesate, foto e sedute di questo profilo sono già caricate */
    await colSincronizza(lista);
    if(giaScheda) await ripLeggi(lista);
    await colEventi();
  }catch(e){ COL.stato='errore'; COL.errore=String((e&&e.message)||e); }
  finally{ COL.inCorso=false; colRender(); }
}
/* quando l'hub ha sentito il PC del personal l'ultima volta: l'hub dalla v3 lo dice (/v1/io), uno più vecchio no
   (allora vale il file di stato del PC). Al massimo una domanda al minuto. */
const COL_SILENZIO=7*86400000;
async function colPcVisto(fs){
  const dalFile=(fs && +fs.ora) || null;
  if(Date.now()-COL.ioQuando<60000){ if(!COL.pcHub) COL.pcVisto=dalFile; return; }
  COL.ioQuando=Date.now();
  let j=null; try{ const r=await colHub('GET', '/v1/io'); if(r.ok) j=await r.json(); }catch(e){}
  COL.pcHub=!!(j && typeof j==='object' && ('pc_visto' in j));
  COL.pcVisto=(COL.pcHub && +j.pc_visto) || dalFile;
}
/* i due tratti: tel = telefono ↔ hub, pc = PC ↔ hub ('on' | 'warn' | 'err' | '' finché non si sa) */
function colCollegamento(){
  const s=COL.stato;
  const tel=(s==='ok' || s==='attesa' || s==='illeggibile')? 'on' : (s==='staccato' || s==='errore')? 'err' : '';
  const pc=s==='ok'? ((COL.pcHub && COL.pcVisto && Date.now()-COL.pcVisto>COL_SILENZIO)? 'warn' : 'on') : (s==='attesa' || s==='illeggibile')? 'err' : '';
  return {tel:tel, pc:pc};
}
function colCatenaHtml(c){
  const nodo=(st, txt)=>'<span class="col-nodo'+(st? ' '+st : '')+'"><i></i>'+esc(txt)+'</span>';
  const filo=st=>'<span class="col-filo'+(st? ' '+st : '')+'"></span>';
  return nodo(c.tel, tt('telefono'))+filo(c.tel)+nodo(c.tel, 'hub')+filo(c.pc)+nodo(c.pc, 'PC');
}
function colCatenaDetta(c){
  const a=c.tel==='on'? tt('Il telefono raggiunge l\'hub') : c.tel==='err'? tt('Il telefono non raggiunge l\'hub') : '';
  const b=c.pc==='on'? tt('Il PC raggiunge l\'hub') : c.pc==='warn'? tt('Il PC non si fa sentire da più di 7 giorni') : c.pc==='err'? tt('Il PC non ha ancora scritto niente') : '';
  return [a, b].filter(Boolean).join(' · ');
}
function colPresto(){ if(!colPuo()) return; clearTimeout(COL.prestoT); COL.prestoT=setTimeout(()=>{ colGiro(); }, 600); }
function colAvvia(){
  /* aggiornamenti dell'app da GitHub: non servono il collegamento col PC */
  if(window.tmsAggiorna){ colApk(); clearInterval(COL.apkTimer); COL.apkTimer=setInterval(()=>{ if(!document.hidden) colApk(); }, APK_RIPROVA); }
  if(!colPuo()) return;
  clearInterval(COL.timer); COL.timer=setInterval(()=>{ if(!document.hidden) colGiro(); }, COL_OGNI);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden){ colPresto(); avvPianifica(); colApk(); } });
  colPresto();
}

/* pesate e foto che il PC ha salvato: ✔ */
async function colRicevute(st){
  const ric=new Set((st.ricevute||[]).map(String));
  let cp=false, cf=false;
  PESATE.forEach(p=>{ if(p && !p.pc && ric.has(String(p.id))){ p.pc=true; cp=true; } });
  FOTO_VISTE.forEach(v=>{ const f=FOTO[v]; if(f && f.id && !f.pc && ric.has(String(f.id))){ f.pc=true; cf=true; } });
  if(cp){ await pesSalva(); if(!$('bil').hidden) renderBil(); }
  if(cf){ await fotoSalva(); renderFoto(); }
  let cc=false; SEDUTE_FC.forEach(x=>{ if(x && !x.pc && ric.has(String(x.id))){ x.pc=true; cc=true; } });
  if(cc){ await fcSalva(); if(!$('fc').hidden) renderFc(); }
  let cpf=false; SEDUTE_PESI_FC.forEach(x=>{ if(x && !x.pc && ric.has(String(x.id))){ x.pc=true; cpf=true; } });
  if(cpf) await fcpSalva();
  await zpEventiRicevuti(ric);
  { const pa=palLeggi(); if(pa && pa.id && !pa.pc && ric.has(String(pa.id))){ pa.pc=true; palScrivi(pa); if(!$('col').hidden) palRender(); } }
  if(SCHEDA){ const o=dietaLeggi(); let cd=false;
    Object.keys(o.mod).forEach(d=>{ if(o.pc[d]!==o.mod[d] && ric.has(dietaId(d, o.mod[d]))){ o.pc[d]=o.mod[d]; cd=true; } });
    if(cd){ dietaScrivi(o); if(!$('alim').hidden) renderAlim(); } }
  if(SCHEDA){ const o=pisLeggi(); let cps=false;   /* S1: pisolini arrivati al PC */
    Object.keys(o.mod).forEach(d=>{ if(o.pc[d]!==o.mod[d] && ric.has(pisId(d, o.mod[d]))){ o.pc[d]=o.mod[d]; cps=true; } });
    if(cps) pisScrivi(o); }
  if(SCHEDA){ const o=repcliLeggi(); let cr=false;   /* report arrivati al PC */
    o.lista.forEach(x=>{ if(x && !x.pc && ric.has(String(x.id))){ x.pc=true; cr=true; } });
    if(cr) repcliScrivi(o); }
  if(SCHEDA){ const o=allenLeggi(); let ca=false;   /* G34: giorni fatti arrivati al PC */
    Object.keys(o.e).forEach(k=>{ const x=o.e[k]; if(x && o.pc[k]!==x.t && ric.has(allenId(k, x.t))){ o.pc[k]=x.t; ca=true; } });
    if(ca) allenScrivi(o); }
  { const s=ripStato(); let cr=false;   /* cambio di telefono: il PC ha preparato la storia / ha visto che è stata letta */
    if(s && !s.pc && ric.has(s.id)){ s.pc=new Date().toISOString(); cr=true; }
    if(s && s.fatto && !s.lettoPc && ric.has(s.id+'-letto')){ s.lettoPc=new Date().toISOString(); cr=true; }
    if(cr) ripSalvaStato(s); }
}

/* ── SCHEDA COLLEGATA: funzioni pure (le stesse del TMS, col prefisso tel) ── */
/* `sost` (B8, 1.15.0): l'esercizio fatto al posto di quello della scheda, scelto fra le alternative del coach. Un TMS più
   vecchio non lo conosce: per lui il campo non c'è e qui resta quello del telefono */
/* `noteCli` e `nota` (07/12/2026, dialogo col personal): la nota del cliente per ogni riga («com'è andata?») e per ogni giorno.
   `note` resta quella del personal, che qui si legge e basta. Un TMS più vecchio non le conosce: qui restano quelle del telefono */
/* `fatto` (07/12/2026, piano e fatto): il segno ✔ della riga (exFatto), che scrive solo il telefono; il PC lo azzera a settimana
   salvata. Un TMS più vecchio non lo conosce e lo ignora */
const COL_CAMPI=['giorno','esercizio','serie','rip','peso','rir','note','rest','test','pos','del','sost','noteCli','fatto'], COL_CAMPI_S=['rpe','min','fatto','nota'];
const COL_CAMPI_V=COL_CAMPI.filter(c=>c!=='pos' && c!=='del');   /* i campi coi valori (l'ordine e le righe tolte si guardano a parte) */
function colCollegata(){ return !!(SCHEDA && SCHEDA.collegata); }
function colUid(){ return 'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function colNorm(c,v){
  if(c==='serie'||c==='rip'||c==='peso'||c==='pos') return +v||0;
  if(c==='rir') return (v===''||v==null||isNaN(+v))? null : +v;
  if(c==='test'||c==='fatto') return !!v;
  if(c==='del') return v? 1 : 0;
  return String(v==null?'':v).trim(); }
function colNormS(c,v){ return c==='fatto'? !!v : c==='nota'? String(v==null?'':v).trim().slice(0, COL_NOTA_MAX) : ((+v>0)? +v : null); }
const COL_NOTA_MAX=300;
/* un campo che l'ombra non ha ancora (campo nuovo, come noteCli e nota) e che qui è vuoto non è un cambio */
function colUguale(o, c, v){ return !!o && (o[c]===v || (o[c]===undefined && (v==='' || v===false))); }
function colTimbra(righe, sedute, ombra, adesso){
  const om=new Map(((ombra&&ombra.righe)||[]).map(r=>[r.uid,r])), out=[];
  righe.forEach((r,i)=>{ const o=om.get(r.uid), n={uid:r.uid, t:{}};
    COL_CAMPI.forEach(c=>{ const v=(c==='pos')? i : (c==='del'? 0 : colNorm(c, r[c])); n[c]=v;
      n.t[c]=colUguale(o, c, v)? ((o.t&&o.t[c])||0) : adesso; });
    om.delete(r.uid); out.push(n); });
  om.forEach(o=>{ out.push(o.del? o : Object.assign({}, o, {del:1, t:Object.assign({}, o.t, {del:adesso})})); });
  const os=(ombra&&ombra.sedute)||{}, sd={};
  new Set(Object.keys(sedute||{}).concat(Object.keys(os))).forEach(g=>{ const x=(sedute||{})[g]||{}, o=os[g], n={t:{}};
    COL_CAMPI_S.forEach(c=>{ const v=colNormS(c, x[c]); n[c]=v; n.t[c]=colUguale(o, c, v)? ((o.t&&o.t[c])||0) : adesso; });
    sd[g]=n; });
  return {righe:out, sedute:sd}; }
function colUnisci(a, b){
  if(!b) return {righe:a.righe.slice(), sedute:Object.assign({}, a.sedute)};
  const campo=(x,y,lista)=>{ const n={t:{}}; lista.forEach(c=>{ const tx=(x.t&&x.t[c])||0, ty=(y.t&&y.t[c])||0;
    n[c]=(ty>tx)? y[c] : x[c]; n.t[c]=Math.max(tx,ty); }); return n; };
  const mb=new Map((b.righe||[]).map(r=>[r.uid,r])), visti=new Set(), righe=[];
  a.righe.forEach(r=>{ visti.add(r.uid); const o=mb.get(r.uid); righe.push(o? Object.assign({uid:r.uid}, campo(r,o,COL_CAMPI)) : r); });
  (b.righe||[]).forEach(r=>{ if(r && r.uid && !visti.has(r.uid)) righe.push(r); });
  const sedute={}, sb=b.sedute||{};
  new Set(Object.keys(a.sedute||{}).concat(Object.keys(sb))).forEach(g=>{ const x=(a.sedute||{})[g], y=sb[g];
    sedute[g]=(x&&y)? campo(x,y,COL_CAMPI_S) : (x||y); });
  return {righe:righe, sedute:sedute}; }
function colOrdine(a,b){ return ((+a.pos||0)-(+b.pos||0)) || String(a.uid).localeCompare(String(b.uid)); }
function colValori(d){
  return JSON.stringify([(d.righe||[]).filter(r=>!r.del).slice().sort(colOrdine).map(r=>[r.uid].concat(COL_CAMPI_V.map(c=>r[c]))),
    Object.keys(d.sedute||{}).sort().map(g=>[g].concat(COL_CAMPI_S.map(c=>d.sedute[g][c])))]); }
function colPota(d, adesso){ const lim=adesso-30*86400000; d.righe=d.righe.filter(r=>!(r.del && ((r.t&&r.t.del)||0)<lim)); return d; }
function colHash(x){ const s=String(x); let h=0x811c9dc5; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193)>>>0; } return h.toString(16)+':'+s.length; }
function colChiaveOmbra(){ const c=colConf(); return 'tms-col-ombra-'+(c.lid||c.slug); }
function colOmbra(){ try{ return JSON.parse(localStorage.getItem(colChiaveOmbra())||'null'); }catch(e){ return null; } }
function colSalvaOmbra(d){ try{ localStorage.setItem(colChiaveOmbra(), JSON.stringify(d)); }catch(e){} }

/* la scheda di questo telefono (struttura + quello che c'è nei campi) */
function colLocale(){
  const righe=[], visti=new Set(); let nuovi=false;
  /* fino alla pagina 5.31 il campo «Note» della scheda collegata conteneva la nota del personal: finché l'ombra non ha
     noteCli, un campo uguale alla nota del personal non è una nota del cliente */
  const omb=new Map(((colOmbra()||{}).righe||[]).map(r=>[r.uid, r])), vecchio=w=>{ const o=omb.get(w.uid); return !!o && !('noteCli' in o); };
  WROWS.forEach(w=>{ const nome=String(w.esercizio||'').trim(); if(!nome) return;
    if(!w.uid || visti.has(w.uid)){ w.uid=colUid(); nuovi=true; } visti.add(w.uid);
    const nt=$('n-'+w.rid);
    righe.push({uid:w.uid, giorno:w.giorno, esercizio:nome, serie:num('s-'+w.rid)||0, rip:num('r-'+w.rid)||0, peso:num('p-'+w.rid)||0,
      rir:num('rir-'+w.rid), note:w.note||'', rest:w.rest||'', test:!!w.test, sost:w.sost||'', fatto:exFatto(w.rid),
      noteCli:nt? ((vecchio(w) && nt.value.trim()===String(w.note||'').trim())? '' : nt.value) : (w.noteCli||'')}); });
  const sedute={};
  GIORNI.forEach((g,gi)=>{ const c=$('fatto-'+gi), nd=$('nd-'+gi); sedute[g]={rpe:num('rpe-'+gi), min:num('min-'+gi), fatto:!!(c&&c.checked), nota:nd? nd.value : ''}; });
  if(nuovi) salvaBozza();
  return {righe:righe, sedute:sedute}; }
/* la scheda unita → questo telefono: scheda, valori dei campi, spunte (✔ tenute per riga, azzerate a settimana nuova) */
function colApplica(d, ex, prima){
  const slug=colConf().slug, sett=+d.settimana||1, settPrima=colCollegata()? (+((SCHEDA.sync||{}).settimana)||0) : 0;
  ex=ex||(SCHEDA&&SCHEDA.extra)||{};
  const stessa=colCollegata() && sett===settPrima;
  const tocc=new Set();
  if(stessa){ WROWS.forEach(w=>{ if(w.uid) ['s-','r-','p-','rir-','n-','ok-'].forEach(px=>{ if(TOCCATI.has(px+w.rid)) tocc.add(px+w.uid); }); });
    GIORNI.forEach((g,gi)=>{ ['rpe-','min-','fatto-','nd-'].forEach(px=>{ if(TOCCATI.has(px+gi)) tocc.add(px+'|'+g); }); }); }
  /* B8: la sostituzione che resta tiene i campi di prima (per tornare all'originale); le alternative arrivano negli extra */
  const pianoDi={}; WROWS.forEach(w=>{ if(w && w.uid && w.sost && w.piano) pianoDi[w.uid]=w.piano; });
  const righe=(d.righe||[]).filter(r=>!r.del).slice().sort(colOrdine).map(r=>{ const s=String(r.sost||'').trim(), so=(s && s!==r.esercizio)? s : '';
    return {uid:r.uid, giorno:r.giorno, esercizio:r.esercizio,
    serie:r.serie, rip:r.rip, peso:r.peso, rir:r.rir, note:r.note, noteCli:r.noteCli||'', rest:r.rest, test:!!r.test, video:(ex.videoDi||{})[r.esercizio]||'',
    pct:(ex.pct||{})[r.uid], alt:(ex.alt||{})[r.uid]||null, sost:so, piano:so? (pianoDi[r.uid]||null) : null}; });
  const vecchia=colCollegata()? SCHEDA : null;
  const nuova={tipo:'tms-scheda', versione:1, collegata:true, modificabile:true, app:ex.app||'', rpe:ex.rpe!==false,
    profilo:{slug:slug, nome:colConf().nome||slug}, esportata:'collegata', corpo:ex.corpo||{}, righe:righe,
    riscaldamento:ex.riscaldamento||[], ultima:ex.ultima||{}, dieta:ex.dieta||null, diete:Array.isArray(ex.diete)? ex.diete : null, catalogo:ex.catalogo||[],
    video:(vecchia&&vecchia.video)||{}, videoFirma:(vecchia&&vecchia.videoFirma)||'', extra:ex, sync:{settimana:sett}};
  const n={_t:[], _wrows:righe.map((r,i)=>({rid:i, uid:r.uid, giorno:r.giorno, esercizio:r.esercizio, note:r.note, noteCli:r.noteCli, video:r.video,
    serie:r.serie, rip:r.rip, peso:r.peso, rir:r.rir, rest:r.rest, custom:false, test:r.test, pct:r.pct, alt:r.alt, sost:r.sost, piano:r.piano}))};
  righe.forEach((r,i)=>{ if(r.serie) n['s-'+i]=String(r.serie); if(r.rip) n['r-'+i]=String(r.rip); if(r.peso) n['p-'+i]=String(r.peso);
    if(r.rir!=null) n['rir-'+i]=String(r.rir); if(r.noteCli) n['n-'+i]=r.noteCli;
    ['s-','r-','p-','rir-','n-','ok-'].forEach(px=>{ if(tocc.has(px+r.uid)) n._t.push(px+i); }); });
  giorniDi(righe).forEach((g,gi)=>{ const sd=(d.sedute||{})[g]; if(sd){ if(sd.rpe) n['rpe-'+gi]=String(sd.rpe); if(sd.min) n['min-'+gi]=String(sd.min); if(sd.fatto) n['fatto-'+gi]='1'; if(sd.nota) n['nd-'+gi]=String(sd.nota); }
    ['rpe-','min-','fatto-','nd-'].forEach(px=>{ if(tocc.has(px+'|'+g)) n._t.push(px+gi); }); });
  try{ localStorage.setItem('tms-bozza-'+slug+'-collegata', JSON.stringify(n)); }catch(e){}
  salvaScheda(nuova); SCHEDA=nuova;
  if(prima){ navLivelli=0; avvia(); return; }
  colRidisegna();
  if(settPrima && sett>settPrima) colAvvisoMenu(tt('Settimana salvata nello Storico sul PC: fatica, durata e spunte ripartono da zero, la scheda resta collegata.'));
}
/* ridisegna la scheda restando dove sei (giorno e fase aperti compresi) */
function colRidisegna(){
  const vis=[...document.querySelectorAll('.day-page')].find(p=>!p.hidden);
  const giorno=vis? GIORNI[+String(vis.id).replace('day-','')] : null;
  const faseEl=vis && vis.querySelector('.fase:not([hidden])'), fase=faseEl? faseEl.getAttribute('data-fase') : null;
  GIORNI=giorniDi(SCHEDA.righe); BK='tms-bozza-'+(((SCHEDA.profilo||{}).slug)||'cliente')+'-'+(SCHEDA.esportata||'');
  buildWrows(); WROWS.forEach(r=>{ if(r.giorno && GIORNI.indexOf(r.giorno)<0) GIORNI.push(r.giorno); });
  colIntestazione(); renderAlim(); renderScheda();
  try{ privMenu(); }catch(e){}   /* il consenso registrato sul PC arriva con la scheda: la riga del menu si spegne */
  try{ repcliMenu(); }catch(e){}   /* il report chiesto (o tolto) dal personal arriva con la scheda */
  if(giorno!=null && GIORNI.indexOf(giorno)>=0){ const gi=GIORNI.indexOf(giorno); mostra('day-'+gi); if(fase) mostraFase(gi, fase); }
}
function colIntestazione(){
  if(!colCollegata()) return;
  const si=$('scheda-info'); if(si) si.innerHTML=ico('link')+'<span>'+esc(tt('Scheda collegata al TMS sul PC'))+' · '+esc(tt('settimana'))+' <b>'+(+((SCHEDA.sync||{}).settimana)||1)+'</b></span>'+pillScarico();
}
/* settimana di scarico (A3, 30/11/2026): la prepara il personal sul PC; qui solo la pill accanto alla scheda.
   Scheda collegata: arriva con gli extra; scheda da file: nel file. */
function schedaScarico(){ return !!(SCHEDA && (SCHEDA.scarico || (SCHEDA.extra && SCHEDA.extra.scarico))); }
function pillScarico(){ return schedaScarico()? '<span class="ex-tag" id="pill-scarico" style="margin-top:0">'+esc(tt('settimana di scarico'))+'</span>' : ''; }
/* un giro sulla scheda: data le modifiche fatte qui, unisce quelle del PC, applica, scrive */
async function colSincronizza(lista){
  let remota=null;
  const f=(lista||[]).find(x=>x.nome==='scheda.json');
  if(f && typeof f.testo==='string'){ try{ const d=await colDecifra(f.testo); if(d && d.tipo==='tms-collegata' && Array.isArray(d.righe)) remota=d; }catch(e){ /* illeggibile: al giro dopo */ } }
  if(!remota) return;
  const ex=remota.extra||{};
  if(!colCollegata()){
    /* la prima volta si prende la scheda del PC; se qui ce n'è una caricata da file, si chiede una volta */
    if(SCHEDA){ if(COL.rifiutata) return;
      if(!COL.chiesto.collega){ COL.chiesto.collega=1;
        if(!confirm(tt('Il TMS sul PC ha collegato la sua scheda a questo telefono.')+'\n'+tt('La uso al posto di quella caricata da file? (Quello che hai scritto in quella resta salvato sul telefono.)'))){ COL.rifiutata=true; colRender(); return; } } }
    colSalvaOmbra({righe:remota.righe, sedute:remota.sedute||{}});
    colApplica(remota, ex, true);
    await colScriviScheda({righe:remota.righe, sedute:remota.sedute||{}, settimana:+remota.settimana||1});
    await colVideo(ex); return;
  }
  const loc=colLocale(), adesso=Date.now();
  const timbrata=colTimbra(loc.righe, loc.sedute, colOmbra(), adesso);
  const unita=colPota(colUnisci(timbrata, remota), adesso); unita.settimana=+remota.settimana||1;
  const cambia=colValori(unita)!==colValori(timbrata) || unita.settimana!==(+((SCHEDA.sync||{}).settimana)||0) ||
    colHash(JSON.stringify(ex))!==colHash(JSON.stringify(SCHEDA.extra||{}));
  if(cambia){
    /* stai scrivendo in un campo: si unisce al giro dopo (l'ombra resta com'era, così niente si perde) */
    const ae=document.activeElement;
    if(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.closest && ae.closest('.day-page,.ex-edit')){ COL.attesa=true; return; }
    colApplica(unita, ex, false);
  }
  COL.attesa=false;
  colSalvaOmbra(unita);
  await colScriviScheda(unita);
  await colVideo(ex);
}
/* la scheda uguale non si riscrive: la firma dell'ultima scritta resta anche chiudendo l'app (prima stava solo in memoria e
   ogni apertura, o giro in sottofondo del «Sempre collegato», la riscriveva, così il PC la credeva cambiata). Al massimo una
   volta ogni COL_VIVO si riscrive lo stesso: è il segno di vita del telefono per gli hub senza «visto» (più vecchi della v3). */
const COL_SCRITTA_KEY='tms-col-scritta', COL_VIVO=20*3600000;
function colScritta(){ try{ const o=JSON.parse(localStorage.getItem(COL_SCRITTA_KEY)||'null'); return (o && o.slug===colConf().slug)? o : null; }catch(e){ return null; } }
function colScrittaAzzera(){ try{ localStorage.removeItem(COL_SCRITTA_KEY); }catch(e){} }
async function colScriviScheda(d){
  const az=azioneUltima(), firma=colHash(JSON.stringify([d.settimana, d.righe, d.sedute, az])), st=colScritta();
  if(st && st.firma===firma && Date.now()-(+st.t||0)<COL_VIVO) return;
  await colScrivi('dal-telefono/scheda.json', await colCifra({tipo:'tms-collegata', v:1, profilo:{slug:colConf().slug},
    settimana:d.settimana, righe:d.righe, sedute:d.sedute, aggiornata:new Date().toISOString(), azione:az||undefined,
    righeFatte:1}));   /* piano e fatto (07/12/2026): questo telefono manda il segno «fatto» di ogni riga */
  COL.firmaScritta=firma; COL.inviata=new Date();
  try{ localStorage.setItem(COL_SCRITTA_KEY, JSON.stringify({slug:colConf().slug, firma:firma, t:Date.now()})); }catch(e){}
}
/* i video degli esercizi arrivano a parte, solo quando cambiano */
async function colVideo(ex){
  if(!ex || !ex.videoFirma || !colCollegata() || ex.videoFirma===SCHEDA.videoFirma) return;
  const testo=await colLeggi('dal-pc/video.json'); if(testo==null) return;
  let v; try{ v=await colDecifra(testo); }catch(e){ return; }
  if(!v || v.firma!==ex.videoFirma) return;     /* il file nuovo non è ancora arrivato */
  SCHEDA.video=v.video||{}; SCHEDA.videoFirma=v.firma; await salvaScheda(SCHEDA); colRidisegna();
}
/* una modifica fatta qui parte verso il PC pochi secondi dopo l'ultima */
function colModificata(){
  if(!colAttivo() || !colCollegata()) return;
  clearTimeout(COL.modT); COL.modT=setTimeout(()=>{ colGiro(); }, 2500);
}

/* ── pesate e foto verso il PC: un file per ciascuna sull'hub. Rimandata se dopo due giorni non è arrivata
      (l'hub toglie quelle mai ritirate dopo 30 giorni: finché il PC non conferma, il telefono le tiene). ── */
async function colEventi(){
  const dir='dal-telefono/eventi/', vecchio=Date.now()-2*86400000;
  const daMandare=x=>x && !x.pc && (!x.ev || Date.parse(x.ev)<vecchio);
  let cp=false, cf=false;
  for(const p of PESATE){ if(!daMandare(p)) continue;
    await colScrivi(dir+colNomeFile('pesata', p.id), await colCifra({tipo:'tms-pesata', pesata:p}));
    p.ev=new Date().toISOString(); cp=true; }
  for(const v of FOTO_VISTE){ const f=FOTO[v]; if(!f || !f.img || !daMandare(f)) continue;
    if(!f.id) f.id='f'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    await colScrivi(dir+colNomeFile('foto', f.id), await colCifra({tipo:'tms-foto', foto:{id:f.id, tag:v, data:f.data||dataLoc(new Date()), img:f.img, sostituisce:f.sostituisce||undefined}}));
    f.ev=new Date().toISOString(); cf=true; }
  /* sedute della fascia cardio: una per file, come le pesate */
  let cc=false;
  for(const s of SEDUTE_FC){ if(!daMandare(s)) continue;
    const sd={id:s.id, data:s.data, ora:s.ora, tipo:s.tipo, durata:s.durata, durataSec:s.durataSec, rpe:s.rpe, dispositivo:s.dispositivo, disc:s.disc, variante:s.variante,
      distanzaScritta:s.distanzaScritta};
    if(s.grezzo){ let g=null; try{ g=await fcLeggiKv(fcGrezzoKey(s.id)); }catch(e){}
      if(!g) continue;                                   /* il grezzo non si legge: si riprova dopo */
      Object.assign(sd, {inizio:s.inizio, hr:g.hr||'', fix:g.fix||[]}); }
    else FC_CALCOLATI.forEach(k=>{ if(s[k]!=null) sd[k]=s[k]; });   /* sedute di prima: i valori di allora, GPS compreso */
    await colScrivi(dir+colNomeFile('cardio', s.id), await colCifra({tipo:'tms-cardio', seduta:sd}));
    s.ev=new Date().toISOString(); cc=true; }
  if(cp) await pesSalva();
  if(cf) await fotoSalva();
  if(cc) await fcSalva();
  /* battito delle sedute coi pesi: un file per seduta, legato al giorno della scheda */
  let cpf=false;
  for(const x of SEDUTE_PESI_FC){ if(!daMandare(x)) continue;
    const sd={id:x.id, giorno:x.giorno, settimana:x.settimana, data:x.data, ora:x.ora, durataSec:x.durataSec, dispositivo:x.dispositivo, rpe:(x.rpe==null? '' : x.rpe)};
    if(x.hr) Object.assign(sd, {inizio:x.inizio, hr:x.hr}); else Object.assign(sd, {fcMedia:x.fcMedia, fcPicco:x.fcPicco, fc:x.fc, fcPasso:x.fcPasso});
    await colScrivi(dir+colNomeFile('sedutafc', x.id), await colCifra({tipo:'tms-seduta-fc', seduta:sd}));
    x.ev=new Date().toISOString(); cpf=true; }
  if(cpf) await fcpSalva();
  /* la palestra scritta qui fino alla 1.13.0 (B6): se non era ancora partita, parte (il PC la usa solo se il coach non ne
     ha scelta una); dalla 1.14.0 la palestra la scrive il coach e qui non si scrive più */
  { const pa=palLeggi(); if(pa && pa.id && daMandare(pa)){
      await colScrivi(dir+colNomeFile('palestra', pa.id), await colCifra({tipo:'tms-palestra', id:pa.id, palestra:{bil:pa.bil, ez:pa.ez, dischi:pa.dischi, man:pa.man, data:pa.data}}));
      pa.ev=new Date().toISOString(); palScrivi(pa); } }
  /* sonno e dati del giorno dal bracciale: un file per notte e uno per giorno (il più recente prende il posto) */
  await zpEventiDaMandare(daMandare, async (nome, corpo)=>{ await colScrivi(dir+nome, await colCifra(corpo)); });
  /* i giorni della dieta: un file per ogni cambio (sì, no o tolto), finché il PC non lo conferma */
  if(SCHEDA){ const o=dietaLeggi(), partiti=[];
    for(const d of Object.keys(o.mod).sort()){
      if(o.pc[d]===o.mod[d] || (o.ev[d] && Date.parse(o.ev[d])>=vecchio)) continue;
      const id=dietaId(d, o.mod[d]);
      await colScrivi(dir+colNomeFile('dieta', id), await colCifra({tipo:'tms-dieta', id, data:d, valore:o.giorni[d]||'', ora:o.mod[d]}));
      partiti.push([d, o.mod[d], new Date().toISOString()]); }
    /* si rilegge: durante l'invio il cliente può aver cambiato un giorno, e quel cambio non si perde */
    if(partiti.length){ const f=dietaLeggi(); partiti.forEach(([d, mod, ora])=>{ if(f.mod[d]===mod) f.ev[d]=ora; }); dietaScrivi(f); } }
  /* S1: i pisolini scritti qui, la lista intera di ogni giorno cambiato (vuota se tolti tutti), finché il PC non la conferma */
  if(SCHEDA){ const o=pisLeggi(), partiti=[];
    for(const d of Object.keys(o.mod).sort()){
      if(o.pc[d]===o.mod[d] || (o.ev[d] && Date.parse(o.ev[d])>=vecchio)) continue;
      const id=pisId(d, o.mod[d]), l=(Array.isArray(o.giorni[d])? o.giorni[d] : []).map(z=>({inizio:z.inizio, fine:z.fine}));
      await colScrivi(dir+colNomeFile('pisolini', id), await colCifra({tipo:'tms-pisolini', id, data:d, pisolini:l, ora:o.mod[d]}));
      partiti.push([d, o.mod[d], new Date().toISOString()]); }
    if(partiti.length){ const f=pisLeggi(); partiti.forEach(([d, mod, ora])=>{ if(f.mod[d]===mod) f.ev[d]=ora; }); pisScrivi(f); } }
  /* il report chiesto dal personal (07/12/2026): un file per report, finché il PC non lo conferma */
  if(SCHEDA){ const o=repcliLeggi(), partiti=[];
    for(const x of o.lista){ if(!x || !x.id || !daMandare(x)) continue;
      await colScrivi(dir+colNomeFile('repcli', x.id), await colCifra({tipo:'tms-report-cliente', report:{id:x.id, ora:x.ora, data:x.data, chiesto:x.chiesto||'',
        energia:x.energia, fame:x.fame, sonno:x.sonno, stress:x.stress, testo:x.testo||''}}));
      partiti.push([x.id, new Date().toISOString()]); }
    if(partiti.length){ const f=repcliLeggi(); partiti.forEach(([id, ora])=>{ const y=f.lista.find(z=>z && z.id===id); if(y) y.ev=ora; }); repcliScrivi(f); } }
  /* G34: i giorni della scheda segnati fatti o tolti: un file per gesto, finché il PC non lo conferma */
  if(SCHEDA){ const o=allenLeggi(), partiti=[];
    for(const k of Object.keys(o.e).sort()){ const x=o.e[k];
      if(!x || o.pc[k]===x.t || (o.ev[k] && Date.parse(o.ev[k])>=vecchio)) continue;
      const id=allenId(k, x.t);
      await colScrivi(dir+colNomeFile('allen', id), await colCifra({tipo:'tms-allenamento', id, chiave:k, s:x.s, g:x.g, d:x.d, p:x.p, v:x.v, ora:x.t}));
      partiti.push([k, x.t, new Date().toISOString()]); }
    if(partiti.length){ const f=allenLeggi(); partiti.forEach(([k, t, ora])=>{ if(f.e[k] && f.e[k].t===t) f.ev[k]=ora; }); allenScrivi(f); } }
  /* cambio di telefono: la richiesta della storia e, quando è letta, la conferma (il PC toglie i file) */
  { const s=ripStato();
    if(s && !s.pc && !s.fatto && !s.perso && daMandare({ev:s.ev})){
      await colScrivi(dir+colNomeFile('ripristino', s.id), await colCifra({tipo:'tms-ripristino', id:s.id}));
      const f=ripStato(); if(f && f.id===s.id){ f.ev=new Date().toISOString(); ripSalvaStato(f); } }
    if(s && s.fatto && !s.lettoPc && daMandare({ev:s.lettoEv})){
      await colScrivi(dir+colNomeFile('ripletto', s.id), await colCifra({tipo:'tms-ripristino-letto', id:s.id}));
      const f=ripStato(); if(f && f.id===s.id){ f.lettoEv=new Date().toISOString(); ripSalvaStato(f); } } }
}
