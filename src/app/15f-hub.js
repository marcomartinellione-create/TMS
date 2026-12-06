/* ════ ☁ L'HUB DEL PERSONAL, SUL SUO ACCOUNT CLOUDFLARE (06/12/2026, soluzione B) ════
   Marco, 06/12/2026: «andiamo di B … l'unica mia preoccupazione è che sia future proof». Ogni personal ha il SUO hub
   (hub/worker.js + un database D1) sul suo account Cloudflare gratuito: i dati dei suoi clienti passano solo da lì, e
   Marco resta l'autore del programma (non tratta i dati di nessuno). Decisioni in Doc/coordinamento/HUB_PER_PERSONAL.md.
   · CREAZIONE, solo nell'app per PC (l'API di Cloudflare non risponde alle pagine web: la chiama electron/main.js, ponte
     window.tmsCloud, solo verso api.cloudflare.com): il personal crea l'account e una chiave (API token) con tre permessi,
     la incolla qui e accetta le condizioni d'uso; il TMS crea indirizzo …workers.dev, database, tabelle, programma e
     pulizia notturna, scrive un invito nel database e si attiva da solo con quello.
   · AGGIORNAMENTO: il programma dell'hub è dentro il TMS (src/dati/07-hub.js, generato da hub/worker.js e schema.sql) con
     HUB_VERSIONE. All'avvio il TMS chiede all'hub la sua versione: se è più vecchia lo ripubblica con la chiave salvata;
     senza chiave lo dice in Impostazioni. Mai all'indietro: un hub più nuovo (aggiornato da un altro PC) resta com'è.
     Per questo l'hub deve sempre capire anche le app più vecchie (telefoni non ancora aggiornati).
   · La chiave e i numeri dell'account stanno con lo stato del collegamento (localStorage 'tms-telefono', TEL.cf): nel
     backup vanno solo con la password, come il codice di recupero.
   · L'indirizzo dell'hub va al cliente col QR e col kit: «TMS:<NOME>/<CODICE>», dove NOME è il sottodominio
     (tms-hub.<nome>.workers.dev) o l'indirizzo intero. L'hub di Marco di prima (TEL_HUB) resta col QR di prima. */
const HUB_NOME='tms-hub', HUB_CRON='17 3 * * *', HUB_COMPAT='2025-09-01';
const HUB_CF_ISCRIZIONE='https://dash.cloudflare.com/sign-up';
const HUB_CF_CHIAVI='https://dash.cloudflare.com/profile/api-tokens';
/* la pagina della chiave già compilata da Cloudflare (modello per indirizzo, 06/12/2026: nome «TMS», i tre permessi, tutti
   gli account; developers.cloudflare.com/fundamentals/api/how-to/account-owned-token-template): il personal preme solo
   «Continua al riepilogo» e «Crea token». Un permesso che Cloudflare non riconoscesse più lo toglierebbe in silenzio: per
   questo il TMS controlla la chiave appena incollata (hubControllaChiave) e dice quale permesso manca. */
const HUB_CF_PERMESSI=[{key:'workers_scripts', type:'edit'}, {key:'d1', type:'edit'}, {key:'account_settings', type:'read'}];
const HUB_CF_CHIAVE_NUOVA=HUB_CF_CHIAVI+'?permissionGroupKeys='+encodeURIComponent(JSON.stringify(HUB_CF_PERMESSI))+'&accountId=%2A&zoneId=all&name=TMS';
const HUB_CF_P={workers:'Workers Scripts · Edit', d1:'D1 · Edit', account:'Account Settings · Read'};
const HUB_PASSI=['Controllo la chiave', 'Indirizzo dell\'hub', 'Database', 'Tabelle', 'Programma dell\'hub e pulizia notturna', 'Aspetto che l\'hub risponda', 'Attivazione'];
let _hubSalute=null;          /* {versione, quando}: l'ultima risposta dell'hub del personal */
let _hubAggiornaIn=false, _hubErr='';
let _hubScritto={chiave:'', nome:'', indirizzo:'', codice:''};   /* quello che si è scritto, se si torna alle Impostazioni */
let _hubEsito=null;           /* {chiave, ok, testo}: l'ultimo controllo della chiave incollata */

/* ── indirizzi ── */
/* da quello che si scrive (nome corto, host o indirizzo intero) → «https://host»; '' se vuoto; null se non va bene.
   Il nome corto, senza punti, è il sottodominio di Cloudflare: «marco-rossi» → https://tms-hub.marco-rossi.workers.dev */
function hubIndirizzo(testo){
  let s=String(testo||'').trim().toLowerCase(); if(!s) return '';
  s=s.replace(/^https?:\/\//,'').replace(/[/?#].*$/,'').replace(/\.+$/,'');
  if(s.indexOf('.')<0) s=HUB_NOME+'.'+s+'.workers.dev';
  return /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/.test(s)? 'https://'+s : null;
}
/* il nome da dare al cliente: il sottodominio per gli hub su workers.dev, altrimenti l'host intero */
function hubNomeCorto(url){
  const h=String(url||'').replace(/^https?:\/\//,'').replace(/\/.*$/,'').toLowerCase();
  const m=/^tms-hub\.([a-z0-9-]+)\.workers\.dev$/.exec(h); return m? m[1] : h; }
/* l'hub di questo personal (chi era attivo prima del 06/12/2026 non ha l'indirizzo: è quello di Marco) */
function hubDelPersonal(){ const p=telStato().personal; return String((p && p.hub) || TEL_HUB).replace(/\/+$/,''); }
function hubDiPrima(url){ return String(url||'').replace(/\/+$/,'')===TEL_HUB; }
/* il nome per l'indirizzo …workers.dev: minuscole, cifre e trattini (63 al massimo) */
function hubNomePulito(s){
  return [...String(s||'').normalize('NFD')].filter(c=>c.charCodeAt(0)<128).join('').toLowerCase()
    .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,63).replace(/-+$/,''); }
function hubNomeProposto(){ try{ return hubNomePulito((kitTitolare()||{}).nome||''); }catch(e){ return ''; } }

/* ── l'hub risponde? (senza gettone: GET /v1/salute → {ok, hub:'tms', versione}) ── */
async function hubSalute(url){
  try{ const r=await fetch(String(window.TMS_HUB||url).replace(/\/+$/,'')+'/v1/salute', {cache:'no-store'});
    if(!r.ok) return 0; const j=await r.json(); return (j && j.hub==='tms')? (+j.versione||1) : 0; }
  catch(e){ return 0; }
}
async function hubAspetta(url, ms, ogni){
  const fine=Date.now()+ms;
  for(;;){ const v=await hubSalute(url); if(v) return v; if(Date.now()>=fine) return 0; await new Promise(r=>setTimeout(r, ogni||3000)); }
}

/* ── Cloudflare (solo nell'app per PC) ── */
function hubPuoCreare(){ return !!(window.tmsCloud && typeof window.tmsCloud.chiama==='function'); }
function hubChiavePulita(s){
  const k=String(s||'').replace(/\s+/g,'');
  if(!/^[\w-]{20,200}$/.test(k)) throw new Error(t('La chiave di Cloudflare non sembra giusta: copiala intera (è lunga una quarantina di segni).'));
  return k; }
const hubNegata=e=>!!(e && (e.stato===401 || e.stato===403));
async function hubCf(token, metodo, percorso, opz){
  let r;
  try{ r=await window.tmsCloud.chiama(Object.assign({metodo:metodo, percorso:percorso, token:token}, opz||{})); }
  catch(e){ throw new Error(t('Collegamento con Cloudflare non riuscito (rete?)')+': '+String((e&&e.message)||e).replace(/^Error invoking remote method '[^']*': (Error: )?/,'')); }
  const j=(r && r.json) || {};
  if(r && r.stato>=200 && r.stato<300 && j.success!==false) return j.result;
  const er=(Array.isArray(j.errors) && j.errors[0]) || {};
  const e=new Error(r && (r.stato===401 || r.stato===403)
    ? t('Cloudflare non accetta la chiave per questa operazione: controlla i tre permessi e l\'account scelto quando l\'hai creata.')+(er.message? ' ('+er.message+')' : '')
    : t('Cloudflare ha risposto con un errore')+' ('+(r? r.stato : '?')+(er.code? ' '+er.code : '')+(er.message? ': '+er.message : '')+')');
  e.stato=r? r.stato : 0; e.cf=er.code||0; throw e;
}
/* la chiave va bene? Valida e attiva, apre un account (chi si iscrive ne ha uno solo: il primo), ha i tre permessi.
   Ogni permesso si prova con una lettura che chiede proprio quello. → {token, account, nome, mancano:[…], senzaAccount} */
async function hubControllaChiave(chiave){
  const token=hubChiavePulita(chiave), mancano=[];
  let v;
  try{ v=await hubCf(token, 'GET', '/user/tokens/verify'); }
  catch(e){ if(e.stato===400 || hubNegata(e)) throw new Error(t('Cloudflare non riconosce questa chiave: copiala intera, oppure creane una nuova (passo 2).')); throw e; }
  if(v && v.status && v.status!=='active') throw new Error(t('Questa chiave di Cloudflare è disattivata o scaduta: creane una nuova (passo 2).'));
  let l=null;
  try{ l=await hubCf(token, 'GET', '/accounts'); }catch(e){ if(!hubNegata(e)) throw e; }
  if(!Array.isArray(l) || !l.length || !l[0].id) return {token:token, account:'', nome:'', mancano:[HUB_CF_P.account], senzaAccount:true};
  const acc=String(l[0].id);
  const prova=async(percorso, p)=>{ try{ await hubCf(token, 'GET', percorso); }catch(e){ if(hubNegata(e)) mancano.push(p); else if(e.stato!==404) throw e; } };
  await prova('/accounts/'+acc, HUB_CF_P.account);
  await prova('/accounts/'+acc+'/workers/subdomain', HUB_CF_P.workers);   /* 404: niente indirizzo …workers.dev ancora, va bene */
  await prova('/accounts/'+acc+'/d1/database?name='+HUB_NOME, HUB_CF_P.d1);
  return {token:token, account:acc, nome:String(l[0].name||''), mancano:mancano};
}
function hubTestoMancano(ck){
  const rifai=t('Creane una nuova col pulsante «Crea la chiave su Cloudflare»: la pagina è già compilata, tu premi solo «Continua al riepilogo» e «Crea token».');
  if(ck.senzaAccount) return t('La chiave non apre il tuo account Cloudflare.')+' '+rifai;
  return (ck.mancano.length===1? t('Alla chiave manca un permesso:') : t('Alla chiave mancano dei permessi:'))+' '+ck.mancano.map(p=>'«'+p+'»').join(', ')+'. '+rifai;
}
/* un rifiuto di Cloudflare a metà strada: dice quale permesso serviva */
function hubSenza(e, p){ if(hubNegata(e)) throw new Error(hubTestoMancano({mancano:[p]})); throw e; }
/* il controllo per le Impostazioni: {chiave, ok, testo} */
async function hubEsitoChiave(chiave){
  const k=String(chiave||'').replace(/\s+/g,'');
  try{ const ck=await hubControllaChiave(k);
    return ck.mancano.length? {chiave:k, ok:false, testo:hubTestoMancano(ck)}
      : {chiave:k, ok:true, testo:'✓ '+t('La chiave va bene: apre l\'account')+(ck.nome? ' «'+ck.nome+'»' : '')+' '+t('e ha i tre permessi.')}; }
  catch(e){ return {chiave:k, ok:false, testo:String((e&&e.message)||e)}; }
}
/* il sottodominio …workers.dev dell'account: '' se non c'è ancora */
async function hubSottodominio(token, acc){
  try{ const r=await hubCf(token, 'GET', '/accounts/'+acc+'/workers/subdomain'); return (r && r.subdomain)? String(r.subdomain) : ''; }
  catch(e){ if(hubNegata(e)) throw e; return ''; }
}
async function hubCreaSottodominio(token, acc, nome){
  const s=hubNomePulito(nome);
  if(!s) throw new Error(t('Scegli un nome per il tuo hub: lettere, numeri e trattini (per esempio nome-cognome).'));
  try{ const r=await hubCf(token, 'PUT', '/accounts/'+acc+'/workers/subdomain', {json:{subdomain:s}}); return String((r && r.subdomain) || s); }
  catch(e){ if(hubNegata(e)) throw e; throw new Error(t('Cloudflare non accetta il nome')+' «'+s+'»: '+t('forse è già preso, scegline un altro.')+' ('+e.message+')'); }
}
/* il database «tms-hub» dell'account (in Europa: giurisdizione UE, o almeno l'Europa occidentale); crea=false: solo cercarlo */
async function hubDatabase(token, acc, crea){
  const l=await hubCf(token, 'GET', '/accounts/'+acc+'/d1/database?name='+HUB_NOME);
  const c=(Array.isArray(l)? l : []).find(x=>x && x.name===HUB_NOME && x.uuid);
  if(c) return String(c.uuid);
  if(!crea) throw new Error(t('Su questo account Cloudflare non c\'è il database dell\'hub: la chiave è di un altro account?'));
  let r;
  try{ r=await hubCf(token, 'POST', '/accounts/'+acc+'/d1/database', {json:{name:HUB_NOME, jurisdiction:'eu'}}); }
  catch(e){ if(hubNegata(e)) throw e; r=await hubCf(token, 'POST', '/accounts/'+acc+'/d1/database', {json:{name:HUB_NOME, primary_location_hint:'weur'}}); }
  if(!r || !r.uuid) throw new Error(t('Cloudflare non ha dato il numero del database.'));
  return String(r.uuid);
}
/* le tabelle, un'istruzione alla volta (lo schema si può rieseguire: IF NOT EXISTS, i dati restano) */
async function hubTabelle(token, acc, db){
  for(const sql of HUB_SCHEMA.split(';').map(x=>x.trim()).filter(Boolean))
    await hubCf(token, 'POST', '/accounts/'+acc+'/d1/database/'+db+'/query', {json:{sql:sql}});
}
/* il programma (modulo ES col database collegato come DB), la pulizia notturna e l'indirizzo …workers.dev acceso */
async function hubProgramma(token, acc, db){
  const per='/accounts/'+acc+'/workers/scripts/'+HUB_NOME, moduli=[{nome:'worker.js', testo:HUB_SORGENTE}];
  const meta=b=>({main_module:'worker.js', compatibility_date:HUB_COMPAT, bindings:[Object.assign({type:'d1', name:'DB'}, b)]});
  try{ await hubCf(token, 'PUT', per, {metadata:meta({database_id:db}), moduli:moduli}); }
  catch(e){ if(hubNegata(e)) throw e; await hubCf(token, 'PUT', per, {metadata:meta({id:db}), moduli:moduli}); }   /* la forma più vecchia del collegamento */
  await hubCf(token, 'PUT', per+'/schedules', {json:[{cron:HUB_CRON}]});
  try{ await hubCf(token, 'POST', per+'/subdomain', {json:{enabled:true, previews_enabled:false}}); }
  catch(e){ if(hubNegata(e)) throw e; logErrore('hub/indirizzo', e); }   /* di solito è già acceso: se l'hub risponde va bene così */
}
async function hubInvito(token, acc, db){
  const codice=telNuovoCodice(12);
  await hubCf(token, 'POST', '/accounts/'+acc+'/d1/database/'+db+'/query', {json:{sql:'INSERT INTO inviti (codice, creato) VALUES (?, ?)', params:[codice, Date.now()]}});
  return codice;
}

/* crea (o ritrova) l'hub sull'account del personal e attiva questo TMS. passo(i) dice a che punto è (HUB_PASSI).
   Se si ferma a metà, la chiave e i numeri restano: rilanciandolo riprende (tutto si può rifare senza danni). */
async function hubCrea(chiave, nome, condizioni, passo, attesaMs){
  passo=passo||(()=>{});
  if(telPersonal()) return hubDelPersonal();
  const st=telStato(), token=hubChiavePulita(chiave || (st.cf && st.cf.token));
  passo(0); const ck=await hubControllaChiave(token); if(ck.mancano.length) throw new Error(hubTestoMancano(ck));
  const acc=ck.account;
  passo(1); let sub; try{ sub=(await hubSottodominio(token, acc)) || (await hubCreaSottodominio(token, acc, nome)); }catch(e){ hubSenza(e, HUB_CF_P.workers); }
  const url='https://'+HUB_NOME+'.'+sub+'.workers.dev';
  passo(2); let db; try{ db=await hubDatabase(token, acc, true); }catch(e){ hubSenza(e, HUB_CF_P.d1); }
  st.cf={token:token, account:acc, db:db, sub:sub}; st.hubNuovo=url; telSalva();
  passo(3); try{ await hubTabelle(token, acc, db); }catch(e){ hubSenza(e, HUB_CF_P.d1); }
  passo(4); try{ await hubProgramma(token, acc, db); }catch(e){ hubSenza(e, HUB_CF_P.workers); }
  passo(5); const v=await hubAspetta(url, attesaMs==null? 120000 : attesaMs);
  if(!v) throw new Error(t('L\'hub è creato ma non risponde ancora: la prima volta Cloudflare può metterci qualche minuto. Riprova «Crea l\'hub» fra poco: riprende da qui.'));
  passo(6); await telAttiva(await hubInvito(token, acc, db), condizioni, url);
  delete st.hubNuovo; telSalva();
  _hubSalute={versione:v, quando:Date.now()}; _hubErr='';
  return url;
}
/* ripubblica programma e tabelle sull'hub di questo personal (i dati restano). chiave: quella nuova, se la si cambia */
async function hubAggiorna(chiave){
  const pe=telPersonal(); if(!pe) throw new Error(t('questo TMS non è ancora attivo come personal'));
  const st=telStato(), cf=st.cf||{}, token=hubChiavePulita(chiave || cf.token);
  let acc=cf.account;
  if(!acc || cf.token!==token){ const ck=await hubControllaChiave(token); if(ck.mancano.length) throw new Error(hubTestoMancano(ck)); acc=ck.account; }
  const url=hubDelPersonal();
  let sub; try{ sub=await hubSottodominio(token, acc); }catch(e){ hubSenza(e, HUB_CF_P.workers); }
  if(/\.workers\.dev$/.test(url) && hubNomeCorto(url)!==sub)
    throw new Error(t('Questa chiave è di un altro account Cloudflare: l\'hub di questo TMS è')+' '+url.replace(/^https:\/\//,''));
  let db; try{ db=(cf.db && cf.account===acc)? cf.db : await hubDatabase(token, acc, false); }catch(e){ hubSenza(e, HUB_CF_P.d1); }
  try{ await hubTabelle(token, acc, db); }catch(e){ hubSenza(e, HUB_CF_P.d1); }
  try{ await hubProgramma(token, acc, db); }catch(e){ hubSenza(e, HUB_CF_P.workers); }
  st.cf={token:token, account:acc, db:db, sub:sub}; telSalva();
  const v=await hubAspetta(url, 60000);
  _hubSalute={versione:v, quando:Date.now()}; _hubErr='';
  return v;
}
/* all'avvio: che versione ha l'hub? Se è più vecchia di quella dentro il TMS e c'è la chiave, lo aggiorna da solo */
async function hubControlla(){
  if(!telPersonal()) return;
  const v=await hubSalute(hubDelPersonal()); if(!v) return;
  _hubSalute={versione:v, quando:Date.now()};
  const cf=telStato().cf;
  if(v>=HUB_VERSIONE || _hubAggiornaIn || !hubPuoCreare() || !cf || !cf.token) return;
  _hubAggiornaIn=true;
  try{ const nv=await hubAggiorna(); if(nv>=HUB_VERSIONE) telNotizia(t('Hub aggiornato alla versione')+' '+nv+'.'); }
  catch(e){ logErrore('hub/aggiorna', e); _hubErr=String((e&&e.message)||e); }
  finally{ _hubAggiornaIn=false; }
}

/* ── ⚙ Impostazioni › Telefono collegato ── */
/* un personal attivo: indirizzo e versione dell'hub, «Aggiorna l'hub» */
function hubRigheAttivo(){
  const url=hubDelPersonal(), v=_hubSalute && _hubSalute.versione;
  const stato=v? t('versione')+' '+v+(v<HUB_VERSIONE? ' · '+t('c\'è la')+' '+HUB_VERSIONE : '') : t('versione non ancora controllata');
  const vecchio=v && v<HUB_VERSIONE, chiave=!!(telStato().cf && telStato().cf.token);
  const bott=hubPuoCreare()? `<span class="gruppo"><button class="btn btn--sm${vecchio? ' btn--ember' : ''}" id="imp-hub-aggiorna">${t('Aggiorna l\'hub')}</button></span>` : '';
  const nota=_hubAggiornaIn? t('Aggiorno l\'hub…')
    : _hubErr? _hubErr
    : vecchio? (hubPuoCreare()? (chiave? t('L\'hub si aggiorna da solo: se non ci riesce, prova «Aggiorna l\'hub».') : t('Per aggiornarlo serve la chiave di Cloudflare: «Aggiorna l\'hub» te la chiede.')) : t('L\'hub si aggiorna dall\'app per PC.'))
    : '';
  return `<div class="imp-riga"><span>${t('Il tuo hub')}</span><span class="muted" id="imp-hub-stato">${esc(url.replace(/^https:\/\//,''))} · ${esc(stato)}</span>${bott}</div>
    ${nota? `<div class="lat-nota${_hubErr||vecchio? ' tel-avviso' : ''}" id="imp-hub-nota">${esc(nota)}</div>` : ''}`;
}
/* chi non è ancora personal: crea il suo hub (app per PC) o si collega a uno che ha già */
function hubSezioneNuovo(intro){
  const S=_hubScritto, cf=telStato().cf, pc=hubPuoCreare(), a=(u,id,txt)=>`<button class="btn btn--sm" id="${id}" data-hub-url="${esc(u)}">${txt}</button>`;
  const ripresa=cf && cf.token && telStato().hubNuovo
    ? `<div class="lat-nota tel-avviso">${t('La creazione si era fermata a metà')} (${esc(String(telStato().hubNuovo).replace(/^https:\/\//,''))}): ${t('«Crea l\'hub» riprende da lì, anche senza riscrivere la chiave.')}</div>` : '';
  const es=_hubEsito && _hubEsito.chiave===String(S.chiave||'').replace(/\s+/g,'')? _hubEsito : null;
  const crea=pc? `
      <div class="lat-nota" style="margin:0 0 10px">${t('Per collegare i telefoni dei tuoi clienti ti serve il tuo hub: un piccolo programma gratuito sul tuo account Cloudflare, da dove passano (cifrati) i dati dei tuoi clienti. Lo crea e lo aggiorna il TMS: tu fai questi quattro passi, una volta sola.')}</div>
      <div class="imp-riga"><span>1 · ${t('Crea il tuo account Cloudflare (gratuito)')}</span>${a(HUB_CF_ISCRIZIONE,'imp-hub-iscrizione',t('Apri Cloudflare'))}</div>
      <div class="lat-nota hub-nota">${t('Iscriviti con la tua email e conferma il messaggio che Cloudflare ti manda. Se hai già un account, passa al 2.')}</div>
      <div class="imp-riga"><span>2 · ${t('Crea la chiave per il TMS')}</span>${a(HUB_CF_CHIAVE_NUOVA,'imp-hub-chiavi',t('Crea la chiave su Cloudflare'))}</div>
      <ol class="lat-nota hub-passi">
        <li>${t('Si apre Cloudflare con la chiave già compilata: nome «TMS» e i tre permessi. Se ti chiede di entrare, entra e premi di nuovo il pulsante.')}</li>
        <li>${t('Non cambiare niente: scorri in fondo alla pagina e premi «Continua al riepilogo», poi «Crea token».')} <span class="muted">${t('(in inglese: «Continue to summary» › «Create Token»)')}</span></li>
        <li>${t('Copia la chiave che compare (accanto c\'è il pulsante per copiarla): Cloudflare la mostra una volta sola.')}</li>
      </ol>
      <details class="anag-tit hub-gia hub-mano"><summary>${t('La pagina di Cloudflare non è compilata?')}</summary>
        <div class="imp-riga"><span>${t('Pagina delle chiavi di Cloudflare')}</span>${a(HUB_CF_CHIAVI,'imp-hub-chiavi-mano',t('Apri la pagina delle chiavi'))}</div>
        <ol class="lat-nota hub-passi">
          <li>${t('Premi «Crea token», poi «Inizia da zero».')} <span class="muted">${t('(in inglese: «Create Token» › «Custom token»)')}</span></li>
          <li>${t('Come nome scrivi TMS e aggiungi tre permessi, tutti di tipo «Account»:')} <b>Workers Scripts › ${t('Modifica')}</b>, <b>D1 › ${t('Modifica')}</b>, <b>Account Settings › ${t('Lettura')}</b>. <span class="muted">${t('(in inglese: Edit, Edit, Read)')}</span></li>
          <li>${t('Fra le risorse scegli il tuo account (o tutti gli account), poi «Continua al riepilogo» › «Crea token» e copia la chiave.')}</li>
        </ol>
      </details>
      <div class="imp-riga"><span>3 · ${t('Incolla qui la chiave')}</span><span class="gruppo"><input type="password" id="imp-hub-chiave" class="imp-tel-campo" autocomplete="off" spellcheck="false" placeholder="${cf && cf.token? esc(t('già salvata')) : ''}" value="${esc(S.chiave)}"><button class="btn btn--sm" id="imp-hub-controlla">${t('Controlla')}</button></span></div>
      <div class="lat-nota${es? (es.ok? ' hub-ok' : ' tel-avviso') : ''}" id="imp-hub-esito">${es? esc(es.testo) : esc(t('Appena la incolli, il TMS controlla che vada bene e ti dice se manca qualcosa.'))}</div>
      <div class="imp-riga"><span>4 · ${t('Scegli il nome del tuo hub')}</span><span class="gruppo"><input type="text" id="imp-hub-nome" class="imp-tel-campo" autocomplete="off" spellcheck="false" placeholder="${esc(t('per esempio nome-cognome'))}" value="${esc(S.nome||hubNomeProposto())}"><button class="btn btn--sm btn--ember" id="imp-hub-crea">${t('Crea l\'hub')}</button></span></div>
      <div class="lat-nota">${t('Il nome entra nell\'indirizzo dell\'hub (tms-hub.nome.workers.dev) e i tuoi clienti lo scrivono sul telefono: corto e riconoscibile. Se il tuo account Cloudflare ha già un indirizzo …workers.dev, si usa quello. Prima di creare leggi e accetti le condizioni d\'uso: per i dati dei tuoi clienti il titolare sei tu.')}</div>${ripresa}`
    : `<div class="lat-nota" style="margin:0 0 10px">${t('Per collegare i telefoni dei tuoi clienti ti serve il tuo hub, sul tuo account Cloudflare: lo crea l\'app per PC (il TMS installato). Qui puoi collegarti a un hub che hai già.')}</div>`;
  return `<div class="imp-sez" id="imp-tel">
      <h4>${t('Telefono collegato')}</h4>${intro}${crea}
      <details class="anag-tit hub-gia"${pc? '' : ' open'}><summary>${t('Ho già un hub')} <span>· ${t('PC nuovo, o hub creato a mano')}</span></summary>
        <div class="imp-riga" style="margin-top:10px"><span>${t('Indirizzo dell\'hub')}</span><span class="gruppo"><input type="text" id="imp-hub-indirizzo" class="imp-tel-campo" autocomplete="off" spellcheck="false" placeholder="${esc(t('per esempio nome-cognome'))}" value="${esc(S.indirizzo)}"></span></div>
        <div class="imp-riga"><span>${t('Codice di recupero o d\'invito')}</span><span class="gruppo"><input type="text" id="imp-hub-codice" class="imp-tel-campo" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-…" value="${esc(S.codice)}"><button class="btn btn--sm" id="imp-hub-collega">${t('Collega')}</button></span></div>
        <div class="lat-nota">${t('Su un PC nuovo: il nome (o l\'indirizzo) del tuo hub e il codice di recupero; tornano i collegamenti dei profili che ci sono anche qui. Con un codice d\'invito: un hub creato a mano (hub/pubblica-hub.cjs) o di qualcun altro.')}</div>
      </details>
    </div>`;
}
/* i comandi della sezione (riapri = ridisegna le Impostazioni) */
function hubAggancia(riapri){
  const val=id=>{ const el=document.getElementById(id); return el? el.value : ''; };
  const ricorda=()=>{ _hubScritto={chiave:val('imp-hub-chiave'), nome:val('imp-hub-nome'), indirizzo:val('imp-hub-indirizzo'), codice:val('imp-hub-codice')}; };
  document.querySelectorAll('#imp-tel [data-hub-url]').forEach(b=>{ b.onclick=()=>{ try{ window.open(b.getAttribute('data-hub-url'), '_blank'); }catch(e){} }; });
  /* la chiave si controlla appena incollata (o con «Controlla») */
  { const inp=document.getElementById('imp-hub-chiave'), out=document.getElementById('imp-hub-esito'), bc=document.getElementById('imp-hub-controlla');
    if(inp && out){
      let tmo=0;
      const controlla=async()=>{ const k=inp.value.replace(/\s+/g,'');
        if(!k){ out.className='lat-nota tel-avviso'; out.textContent=t('Prima incolla la chiave che ti ha dato Cloudflare.'); return; }
        out.className='lat-nota'; out.textContent=t('Controllo la chiave…');
        const es=await hubEsitoChiave(k);
        if(inp.value.replace(/\s+/g,'')!==k) return;   /* intanto è cambiata */
        _hubEsito=es; out.className='lat-nota'+(es.ok? ' hub-ok' : ' tel-avviso'); out.textContent=es.testo; };
      inp.addEventListener('input', ()=>{ clearTimeout(tmo); _hubEsito=null; if(/^[\w-]{20,200}$/.test(inp.value.replace(/\s+/g,''))) tmo=setTimeout(controlla, 500); });
      if(bc) bc.onclick=()=>{ clearTimeout(tmo); controlla(); };
    } }
  { const b=document.getElementById('imp-hub-crea'); if(b) b.onclick=()=>{ ricorda();
      const S=_hubScritto, cf=telStato().cf;
      try{ hubChiavePulita(S.chiave || (cf && cf.token)); }catch(e){ avviso(e.message); return; }
      if(_hubEsito && !_hubEsito.ok && _hubEsito.chiave===String(S.chiave||'').replace(/\s+/g,'')){ avviso(_hubEsito.testo); return; }
      condModal({bottone:t('Accetto e creo l\'hub'), indietro:riapri, accetta:async c=>{
        hubAvanzamento(-1);
        await hubCrea(S.chiave, S.nome, c, hubAvanzamento);
        _hubScritto={chiave:'', nome:'', indirizzo:'', codice:''};
        telNotizia(t('Il tuo hub è pronto: adesso collega i telefoni dei clienti, un profilo alla volta.')); }}); }; }
  { const b=document.getElementById('imp-hub-collega'); if(b) b.onclick=async()=>{ ricorda();
      const S=_hubScritto, url=hubIndirizzo(S.indirizzo), cod=telCodicePulito(S.codice);
      if(!url){ avviso(t('Scrivi il nome o l\'indirizzo del tuo hub (per esempio nome-cognome, o tms-hub.nome-cognome.workers.dev).')); return; }
      if(cod.length===TEL_LUNGO_PERSONAL){
        try{ const n=await telRecupera(cod, url); _hubScritto={chiave:'', nome:'', indirizzo:'', codice:''};
          telNotizia(n? t('Personal ritrovato:')+' '+n+' '+t('profili ricollegati') : t('Personal ritrovato.')); hubControlla().catch(()=>{}); await telGiro(); }
        catch(e){ logErrore('hub/recupero', e); avviso(String((e&&e.message)||e)); }
        riapri(); return; }
      if(!cod){ avviso(t('Scrivi il codice: quello di recupero (24 segni) o un codice d\'invito.')); return; }
      condModal({bottone:t('Accetto e attivo'), indietro:riapri, accetta:async c=>{ await telAttiva(cod, c, url); _hubScritto={chiave:'', nome:'', indirizzo:'', codice:''}; hubControlla().catch(()=>{}); }}); }; }
  { const b=document.getElementById('imp-hub-aggiorna'); if(b) b.onclick=()=>{
      const cf=telStato().cf, vai=async chiave=>{ _hubAggiornaIn=true; _hubErr=''; riapri();
        try{ const v=await hubAggiorna(chiave); telNotizia(v? t('Hub aggiornato alla versione')+' '+v+'.' : t('Hub ripubblicato: non risponde ancora, riprova fra qualche minuto.')); }
        catch(e){ logErrore('hub/aggiorna', e); _hubErr=String((e&&e.message)||e); }
        finally{ _hubAggiornaIn=false; } riapri(); };
      if(cf && cf.token) vai(); else hubChiaveModal(riapri, vai); }; }
}
/* la chiave di Cloudflare per aggiornare un hub (chi l'ha creato a mano, o su un PC nuovo) */
function hubChiaveModal(indietro, poi){
  modal(`${croceModal()}<h3>${t('Aggiorna l\'hub')}</h3>
    <p class="muted" style="font-size:13px">${t('Per ripubblicare il tuo hub il TMS ha bisogno di una chiave di Cloudflare del tuo account. I dati dei clienti restano dove sono.')}</p>
    <ol class="lat-nota hub-passi">
      <li>${t('Premi «Crea la chiave su Cloudflare»: si apre la pagina già compilata, col nome «TMS» e i tre permessi.')}</li>
      <li>${t('Non cambiare niente: scorri in fondo, premi «Continua al riepilogo», poi «Crea token», e copia la chiave.')}</li>
      <li>${t('Incollala qui sotto e premi «Aggiorna l\'hub».')}</li>
    </ol>
    <div class="imp-riga"><span>${t('Chiave')}</span><button class="btn btn--sm" id="hub-chiave-pagina">${t('Crea la chiave su Cloudflare')}</button></div>
    <div class="imp-riga"><span></span><span class="gruppo"><input type="password" id="hub-chiave-nuova" class="imp-tel-campo" autocomplete="off" spellcheck="false" placeholder="${esc(t('incolla qui la chiave'))}"></span></div>
    <div class="modal__actions"><button class="btn" id="hub-chiave-indietro">${ico('indietro','p')}${t('Torna alle Impostazioni')}</button><button class="btn btn--ember" id="hub-chiave-ok">${t('Aggiorna l\'hub')}</button></div>`);
  document.getElementById('hub-chiave-pagina').onclick=()=>{ try{ window.open(HUB_CF_CHIAVE_NUOVA, '_blank'); }catch(e){} };
  document.getElementById('hub-chiave-indietro').onclick=()=>indietro();
  document.getElementById('hub-chiave-ok').onclick=()=>{ const k=document.getElementById('hub-chiave-nuova').value;
    try{ hubChiavePulita(k); }catch(e){ avviso(e.message); return; } poi(k); };
  modalChiudibile();
}
/* l'avanzamento della creazione, nella finestra (i=-1: la apre) */
function hubAvanzamento(i){
  if(i<0 || !document.getElementById('hub-passi-vivi')){
    modal(`<h3>${t('Creo il tuo hub')}</h3><ol class="hub-passi hub-passi-vivi" id="hub-passi-vivi">${HUB_PASSI.map((p,k)=>`<li data-k="${k}">${esc(t(p))}</li>`).join('')}</ol>
      <p class="muted" style="font-size:12.5px">${t('Ci vuole un minuto o due. Non chiudere il TMS.')}</p>`);
    if(i<0) return; }
  document.querySelectorAll('#hub-passi-vivi li').forEach(li=>{ const k=+li.getAttribute('data-k');
    li.className=k<i? 'fatto' : k===i? 'ora' : ''; });
}
