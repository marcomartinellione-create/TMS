/* ════════════════ CAMBIO DI TELEFONO (07/12/2026, decisione 9 di OPINIONI, Marco: «Fai la B») ════════════════
   Sul telefono nuovo il cliente inquadra lo STESSO QR (lo stesso codice vale su più telefoni) e tocca «Riprendi i miei
   dati dal personal»: il telefono lascia sull'hub l'evento tms-ripristino {id}. Al giro di quel cliente, aperto o no, il
   PC prepara la storia che il telefono mostra coi suoi dati e che un telefono nuovo non ha:
     · le sedute cardio registrate col telefono, col grezzo (battito al secondo e GPS): tornano anche record e leghe;
     · sonno, pisolini e campioni del bracciale degli ultimi giorni (le tendenze di Salute, l'avviso di malattia);
     · le pesate, l'ultima foto di ogni vista (la «foto di prima» della fotocamera) e gli ultimi report.
   Sono i dati grezzi che il PC ha salvato così come li aveva mandati il telefono: la regola dei dati grezzi non cambia.
   ── FILE SULL'HUB (cifrati col codice del cliente) ── dal-pc/rip/<id>-<k>.json, i pezzi (al massimo RIP_PEZZO caratteri
   di dati l'uno: foto e GPS pesano), e per ultimo dal-pc/rip/<id>.json, l'indice {tipo:'tms-ripristino', id, pezzi, conta}.
   Dalla versione 4 l'hub non li mette nell'elenco col contenuto (il telefono li legge uno alla volta); con un hub più
   vecchio finirebbero nell'elenco che ogni telefono del cliente legge a ogni giro, quindi la storia è ridotta a
   RIP_LEGGERO caratteri (le cose piccole, poi i giorni del bracciale, le foto e le sedute più recenti finché ci stanno).
   Il telefono li legge, li unisce (niente doppioni: gli id) e manda tms-ripristino-letto {id}: il PC toglie i file. Se il
   telefono non li prende entro un giorno il PC li toglie lo stesso (l'hub smista, non conserva) e il telefono li può
   chiedere di nuovo. I file scritti stanno in telStato().profili[slug].rip = {id, nomi, ora}. ── */
const RIP_PEZZO=1000000, RIP_SCADE=86400000, RIP_GIORNI=70, RIP_GIORNI_BR=32, RIP_REPORT=12, RIP_MAX_PEZZI=60;
const RIP_HUB=4, RIP_LEGGERO=2000000;   /* l'hub che tiene la storia fuori dall'elenco; il tetto con un hub più vecchio */
const RIP_VISTE=['fronte','lato','retro'];
function ripIdOk(id){ return typeof id==='string' && /^rip-[a-z0-9]{4,30}$/.test(id); }
function ripVuoto(){ return {pesate:[], foto:[], cardio:[], notti:[], pisolini:{}, bracciale:[], report:[]}; }
/* una foto del profilo come data URI (FileReader, come il rapporto: vale nel browser e in Electron) */
async function ripFotoUri(pd, file){
  const fd=await pd.getDirectoryHandle('foto', {create:false}), f=await (await fd.getFileHandle(String(file), {create:false})).getFile();
  let du=await new Promise((res, rej)=>{ const fr=new FileReader(); fr.onload=()=>res(fr.result); fr.onerror=()=>rej(fr.error); fr.readAsDataURL(f); });
  if(!/^data:image\//.test(du)){ const e=String(file).toLowerCase(); const ti=e.endsWith('.png')?'image/png':e.endsWith('.webp')?'image/webp':e.endsWith('.gif')?'image/gif':'image/jpeg';
    du=du.replace(/^data:[^;,]*/, 'data:'+ti); }
  return du; }
/* la seduta cardio come la manda il telefono (colEventi): i campi scritti, e il grezzo dal suo file se c'è; le sedute di
   prima (senza grezzo) coi valori di allora */
async function ripSeduta(s, dir){
  const sd={id:String(s.id), data:s.data, ora:s.ora||'', tipo:s.tipo, durata:s.durata, rpe:(s.rpe==null? '' : s.rpe)};
  ['durataSec','dispositivo','disc','variante','distanzaScritta'].forEach(k=>{ if(s[k]!=null && s[k]!=='') sd[k]=s[k]; });
  if(s.grezzo && dir){ const r=await leggiJson(dir, sgNomeFile(s.id)), g=(r.stato==='ok')? sgPulisci(r.dati) : null;
    if(g){ sd.inizio=g.inizio; sd.hr=g.hr||''; sd.fix=g.fix||[]; return sd; } }
  SG_CALCOLATI.forEach(k=>{ if(Object.prototype.propertyIsEnumerable.call(s, k) && s[k]!=null && s[k]!=='') sd[k]=s[k]; });
  return sd; }
/* la storia da rimandare: co = corpo del profilo (corpoFile(DOC) per quello aperto, corpo.json per gli altri), pd = la sua
   cartella (grezzo delle sedute, mesi del bracciale, foto). Un file che non si legge si salta (si dice nel registro) */
async function ripPrepara(co, pd){
  co=co||{}; const out=ripVuoto(), oggi=recYmd(new Date()), da=recPiuGiorni(oggi, -RIP_GIORNI), daBr=recPiuGiorni(oggi, -RIP_GIORNI_BR);
  out.pesate=(Array.isArray(co.pesate)? co.pesate : []).map(pulisciPesata).filter(Boolean);
  const rec=recuperoNorm(co.recupero);
  out.notti=rec.notti.filter(n=>n && String(n.id||'')>=da && n.inizio && n.fine).map(n=>{
    const x={id:String(n.id), inizio:n.inizio, fine:n.fine, fasi:Array.isArray(n.fasi)? n.fasi : []};
    if(n.punteggio!=null && n.punteggio!=='') x.punteggio=n.punteggio; if(Array.isArray(n.sonnellini) && n.sonnellini.length) x.sonnellini=n.sonnellini;
    return x; });
  const pis=(rec.pisolini && typeof rec.pisolini==='object')? rec.pisolini : {};
  Object.keys(pis).forEach(d=>{ const v=pis[d]; if(d>=da && v && Array.isArray(v.l)) out.pisolini[d]={l:v.l.map(z=>({inizio:z.inizio, fine:z.fine})), t:String(v.t||'')}; });
  out.report=(Array.isArray(co.report_cliente)? co.report_cliente : []).map(pulisciRepcli).filter(Boolean).slice(-RIP_REPORT);
  if(!pd) return out;
  /* i campioni del bracciale, dai file dei mesi */
  const brDir=await brCartella(pd, false);
  if(brDir) for(const m of brMesiTra(daBr, oggi)){
    const r=await leggiJson(brDir, m+'.json');
    if(r.stato==='illeggibile'){ logErrore('ripristino/bracciale '+m, r.errore||new Error('illeggibile')); continue; }
    const giorni=(r.stato==='ok' && r.dati && r.dati.giorni && typeof r.dati.giorni==='object')? r.dati.giorni : {};
    Object.keys(giorni).sort().forEach(d=>{ if(d<daBr || d>oggi) return; const g=pulisciBracciale(giorni[d]); if(g && g.data===d) out.bracciale.push(g); }); }
  /* l'ultima foto di ogni vista */
  const per={};
  (Array.isArray(co.foto)? co.foto : []).forEach(f=>{ const tag=String((f && f.tag)||'').trim().toLowerCase();
    if(!f || !f.file || RIP_VISTE.indexOf(tag)<0) return; if(!per[tag] || String(f.data||'')>=String(per[tag].data||'')) per[tag]=f; });
  for(const tag of RIP_VISTE){ const f=per[tag]; if(!f) continue;
    try{ out.foto.push({id:String(f.id||('pc-'+f.file)), tag:tag, data:String(f.data||'').slice(0,10), img:await ripFotoUri(pd, f.file)}); }
    catch(e){ logErrore('ripristino/foto '+f.file, e); } }
  /* le sedute cardio registrate col telefono (id «data T ora|fc»), dalla più recente: se i pezzi non bastano restano fuori le più vecchie */
  let sgDir=null; try{ sgDir=await pd.getDirectoryHandle(SG_DIR, {create:false}); }catch(e){ sgDir=null; }
  const sedute=(Array.isArray(co.cardio)? co.cardio : []).filter(s=>s && /\|fc$/.test(String(s.id||'')) && s.data)
    .sort((a,b)=>(String(b.data)+String(b.ora||'')).localeCompare(String(a.data)+String(a.ora||'')));
  for(const s of sedute){ try{ out.cardio.push(await ripSeduta(s, sgDir)); }catch(e){ logErrore('ripristino/seduta '+s.id, e); } }
  return out; }
/* i dati divisi in pezzi: le cose piccole nel primo, poi giorni del bracciale (dal più recente), foto e sedute finché ci
   stanno. tetto = caratteri in tutto (con un hub più vecchio della v4); quello che non ci sta resta fuori */
function ripPezzi(dati, tetto){
  tetto=tetto||Infinity;
  const pezzi=[]; let cur=ripVuoto(), tot=0, pieno=false;
  cur.pesate=dati.pesate; cur.notti=dati.notti; cur.pisolini=dati.pisolini; cur.report=dati.report;
  let dim=JSON.stringify(cur).length; tot=dim;
  const metti=(k, v)=>{ if(pieno) return; const peso=JSON.stringify(v).length;
    if(tot+peso>tetto){ pieno=true; return; }                                    /* il resto (più vecchio) non ci sta */
    if(dim>200 && dim+peso>RIP_PEZZO){ if(pezzi.length+1>=RIP_MAX_PEZZI){ pieno=true; return; } pezzi.push(cur); cur=ripVuoto(); dim=0; }
    cur[k].push(v); dim+=peso; tot+=peso; };
  dati.bracciale.slice().sort((a,b)=>String(b.data).localeCompare(String(a.data))).forEach(g=>metti('bracciale', g));
  pieno=false; dati.foto.forEach(f=>metti('foto', f));
  pieno=false; dati.cardio.forEach(s=>metti('cardio', s));
  pezzi.push(cur);
  return pezzi; }
function ripConta(pezzi){ const c={pesate:0, foto:0, cardio:0, notti:0, pisolini:0, bracciale:0, report:0};
  pezzi.forEach(x=>{ ['pesate','foto','cardio','notti','bracciale','report'].forEach(k=>{ c[k]+=x[k].length; }); c.pisolini+=Object.keys(x.pisolini).length; });
  return c; }
/* scrive pezzi e indice sull'hub; se qualcosa va storto toglie quello che aveva già scritto */
async function ripScrivi(p, id, dati, tetto){
  const pezzi=ripPezzi(dati, tetto), nomi=[];
  try{
    for(let k=0;k<pezzi.length;k++){ const nome='rip/'+id+'-'+k+'.json';
      await telScrivi(p, 'dal-pc/'+nome, await telCifra(Object.assign({tipo:'tms-ripristino-pezzo', id:id, k:k}, pezzi[k]), p.codice)); nomi.push(nome); }
    const conta=ripConta(pezzi), nome='rip/'+id+'.json';
    await telScrivi(p, 'dal-pc/'+nome, await telCifra({tipo:'tms-ripristino', id:id, pezzi:pezzi.length, conta:conta, scritto:new Date().toISOString()}, p.codice));
    nomi.push(nome);
    return {nomi:nomi, conta:conta};
  }catch(e){ for(const n of nomi){ try{ await telTogli(p, 'dal-pc/'+n); }catch(e2){} } throw e; } }
async function ripTogli(p){
  if(!p || !p.rip) return;
  for(const n of (p.rip.nomi||[])){ try{ await telTogli(p, 'dal-pc/'+n); }catch(e){ logErrore('ripristino/togli', e); return; } }   /* resta segnato: si riprova al giro dopo */
  delete p.rip; telSalva(); }
/* a ogni giro di quel cliente: i file non presi entro un giorno se ne vanno */
async function ripScadenza(p){ if(p && p.rip && Date.now()-(+p.rip.ora||0)>RIP_SCADE) await ripTogli(p); }
/* le richieste arrivate (chieste) e le conferme di lettura (lette) di un cliente. Restituisce quante richieste ha servito e
   gli id di quelle che non è riuscito a servire (chi chiama non le conferma: restano sull'hub e si riprova) */
async function ripRispondi(slug, p, chieste, lette, co, pd){
  const out={fatti:0, falliti:new Set(), conta:null};
  if(p.rip && (lette||[]).indexOf(p.rip.id)>=0) await ripTogli(p);
  const id=(chieste||[]).length? chieste[chieste.length-1] : '';   /* più richieste insieme: vale l'ultima */
  if(!id) return out;
  if(p.rip && p.rip.id===id){ out.fatti=1; return out; }            /* già pronta (giro interrotto prima della conferma) */
  if(p.rip){ await ripTogli(p); if(p.rip){ out.falliti.add(id); return out; } }   /* una richiesta di prima mai letta (se non si toglie, si riprova) */
  try{ const v=await hubSalute(telHubUrl()), dati=await ripPrepara(co, pd), r=await ripScrivi(p, id, dati, v>=RIP_HUB? 0 : RIP_LEGGERO);
    p.rip={id:id, nomi:r.nomi, ora:Date.now()}; telSalva(); out.fatti=1; out.conta=r.conta; }
  catch(e){ logErrore('ripristino/'+slug, e); out.falliti.add(id); }
  return out; }
