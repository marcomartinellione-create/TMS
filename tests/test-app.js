'use strict';
/*
 * test-app.js — suite jsdom del TMS (OBBLIGATORIA prima di ogni release, vedi CLAUDE.md).
 *
 * Carica l'artefatto `Training Monitor System.html` e verifica il comportamento reale
 * nelle tre modalità: desktop (stub window.tmsFS, come in Electron), browser con FSA,
 * browser senza FSA. La versione attesa è letta da src/app/01-costanti.js: il test non
 * va aggiornato ad ogni bump.
 *
 * Limiti noti (verificare in app): stampa PDF, riproduzione video, picker FSA reale.
 */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const ARTEFATTO = path.join(ROOT, 'Training Monitor System.html');

const costanti = fs.readFileSync(path.join(ROOT, 'src', 'app', '01-costanti.js'), 'utf8');
const VERSIONE = (costanti.match(/APP_VERSION='([^']+)'/) || [])[1];
if (!VERSIONE) { console.error('ERRORE: APP_VERSION non trovata in src/app/01-costanti.js'); process.exit(2); }

let pass = 0, fail = 0;
function ok(cond, label){ if(cond){ pass++; console.log('  OK   ' + label); } else { fail++; console.log('  FAIL ' + label); } }

/* ── mock IndexedDB minimale (jsdom non la implementa) ── */
function makeIDB(seedHandle){
  const dbs = {};
  function getDb(name){ if(!dbs[name]) dbs[name] = { stores:{}, version:0 }; return dbs[name]; }
  if(seedHandle){ const d = getDb('tms-store'); d.stores['handles'] = new Map([['dirHandle', seedHandle]]); d.version = 1; }
  return {
    _dbs: dbs,
    open(name, ver){
      const req = {};
      setTimeout(()=>{
        const d = getDb(name);
        const db = {
          objectStoreNames: { contains: sn => !!d.stores[sn] },
          createObjectStore(sn){ d.stores[sn] = d.stores[sn] || new Map(); return {}; },
          close(){},
          transaction(sn){
            const tx = {}; const pending = [];
            tx.objectStore = n => ({
              get(k){ const rq = {}; pending.push(()=>{ rq.result = d.stores[n] ? d.stores[n].get(k) : undefined; rq.onsuccess && rq.onsuccess(); }); return rq; },
              put(v,k){ const rq = {}; pending.push(()=>{ (d.stores[n] = d.stores[n] || new Map()).set(k,v); rq.onsuccess && rq.onsuccess(); }); return rq; },
              delete(k){ const rq = {}; pending.push(()=>{ d.stores[n] && d.stores[n].delete(k); rq.onsuccess && rq.onsuccess(); }); return rq; }
            });
            setTimeout(()=>{ pending.forEach(f=>f()); tx.oncomplete && tx.oncomplete(); }, 0);
            return tx;
          }
        };
        if((ver||1) > d.version){ d.version = ver||1; req.result = db; req.onupgradeneeded && req.onupgradeneeded(); }
        req.result = db;
        req.onsuccess && req.onsuccess();
      }, 0);
      return req;
    }
  };
}

/* ── stub del ponte desktop window.tmsFS (filesystem in memoria) ── */
/* la «fotografia» del backup completo .tmsb (stessa forma dei vecchi backup .json) */
const SNAP_BK = 'backupCostruisci(null).then(function(r){ return backupLeggi(r.bytes, function(){ return Promise.resolve(null); }); }).then(function(b){ return b.snap; })';
const SNAP_BK_JSON = SNAP_BK + '.then(function(s){ return JSON.stringify(s); })';
/* legge un .tmsb (byte) dentro la finestra: il contenuto, come lo dà backupLeggi */
/* la cartella fuori dal PC finta (ponte tmsScambio): elenca per sottocartella e legge testo, come electron/main.js */
function estElenca(est, rel){ rel = String(rel || ''); return [...est.keys()].filter(k => rel ? (k.startsWith(rel + '/') && !k.slice(rel.length + 1).includes('/')) : !k.includes('/')).map(k => rel ? k.slice(rel.length + 1) : k); }
function estLeggi(est, n){ if (!est.has(n)) return { stato: 'assente' }; const v = est.get(n); return { stato: 'ok', testo: typeof v === 'string' ? v : Buffer.from(v).toString('utf8') }; }
async function leggiTmsb(w, bytes, pw){ w.__bkLeggi = bytes; return JSON.parse(await w.eval('backupLeggi(window.__bkLeggi, function(){ return Promise.resolve(' + JSON.stringify(pw || null) + '); }).then(function(b){ return JSON.stringify(b ? {man:b.man, snap:b.snap, file:Object.keys(b.file).reduce(function(o,k){ o[k]=b.file[k].map(function(f){ return f.nome; }); return o; },{}), orfani:Object.keys(b.orfani), video:b.video.map(function(v){ return v.nome+":"+v.dati.length; }), libreria:b.libreria.map(function(f){ return f.nome; }), impostazioni:b.impostazioni, telefono:b.telefono} : null); })')); }

function makeTmsFS(){
  const files = new Map(); const dirs = new Set(['']);
  return {
    _files: files,
    exists: async p => files.has(p) || dirs.has(p),
    readFile: async p => { if(!files.has(p)) throw new Error('ENOENT '+p); return files.get(p); },
    writeFile: async (p,data)=>{ files.set(p, data); const parts = p.split('/'); parts.pop(); let acc=''; for(const part of parts){ acc = acc ? acc+'/'+part : part; dirs.add(acc); } },
    mkdir: async p => { dirs.add(p); },
    remove: async p => { files.delete(p); },   /* come fs.rm senza recursive: una cartella resta dov'è */
    cestina: async p => {
      const parti = p.split('/'), nome = parti.pop(), madre = parti.join('/');
      const dest = (madre ? madre + '/' : '') + '_eliminati/' + nome + '-' + Date.now();
      let n = 0;
      for (const k of [...files.keys()]) if (k.startsWith(p + '/')) { files.set(dest + k.slice(p.length), files.get(k)); files.delete(k); n++; }
      for (const k of [...dirs]) if (k === p || k.startsWith(p + '/')) dirs.delete(k);
      dirs.add((madre ? madre + '/' : '') + '_eliminati'); dirs.add(dest);
      return n || true ? dest : null;
    },
    /* elenco di una cartella (come tmsfs:elenca del processo principale): [{nome, cartella}] */
    elenca: async p => {
      const pre = p ? p + '/' : '', vis = new Map();
      for (const k of files.keys()) if (k.startsWith(pre)) { const r = k.slice(pre.length), i = r.indexOf('/'); vis.set(i < 0 ? r : r.slice(0, i), i >= 0 || (vis.get(r) || false)); }
      for (const d of dirs) if (d.startsWith(pre) && d !== p) { const r = d.slice(pre.length), i = r.indexOf('/'); vis.set(i < 0 ? r : r.slice(0, i), true); }
      return [...vis.entries()].filter(([n]) => n).map(([nome, cartella]) => ({ nome, cartella }));
    }
  };
}

/* ── handle FSA "stantio" (vecchia modalità cartella collegata): permesso mai concedibile ── */
function makeStaleHandle(){
  const calls = { query:0, request:0 };
  return { calls, handle: {
    name: 'Quantum Moon',
    queryPermission: async ()=>{ calls.query++; return 'prompt'; },
    requestPermission: async ()=>{ calls.request++; const e = new Error('User activation is required'); e.name='SecurityError'; throw e; },
    getDirectoryHandle: async ()=>{ const e = new Error('stale'); e.name='NotFoundError'; throw e; }
  }};
}

/* jsdom non ha crypto.subtle (cifratura dello scambio col telefono): si presta quella di Node */
function conCrypto(win){
  try{ Object.defineProperty(win, 'crypto', { value: require('crypto').webcrypto, configurable: true }); }catch(e){}
  if(!win.TextEncoder) win.TextEncoder = require('util').TextEncoder;
  if(!win.TextDecoder) win.TextDecoder = require('util').TextDecoder;
}
/* l'hub del TMS (hub/worker.js) su un database D1 finto (hub/d1-finto.cjs, node:sqlite): il PC e il telefono
   delle prove lo chiamano con fetch come farebbero con quello vero su Cloudflare. */
async function makeHub(){
  const W = (await import(pathToFileURL(path.join(ROOT, 'hub', 'worker.js')).href)).default;
  const { nuovoD1 } = require('../hub/d1-finto.cjs');
  const env = { DB: nuovoD1() }, sql = env.DB._sql;
  sql.prepare('INSERT INTO inviti (codice, creato) VALUES (?, ?)').run('INVITOPROVA1', 1);
  const H = { env, sql, URL: 'https://hub.test', chiamate: 0, installati: [] };
  H.fetch = async (url, init) => { H.chiamate++; init = init || {};
    return W.fetch(new Request(String(url), { method: init.method || 'GET', headers: init.headers || {}, body: init.body }), env); };
  H.fetchSolo = (url, init) => String(url).startsWith(H.URL) ? H.fetch(url, init) : Promise.reject(new Error('offline'));
  H.file = (lid, percorso) => { const r = sql.prepare('SELECT testo FROM file WHERE lid = ? AND percorso = ? ORDER BY parte').all(lid, percorso); return r.length ? r.map(x => x.testo).join('') : null; };
  H.nomi = (lid, pre) => sql.prepare('SELECT DISTINCT percorso FROM file WHERE lid = ? AND substr(percorso, 1, ?) = ? ORDER BY percorso').all(lid, pre.length, pre).map(x => x.percorso);
  H.metti = (lid, percorso, testo) => { sql.prepare('DELETE FROM file WHERE lid = ? AND percorso = ?').run(lid, percorso);
    sql.prepare('INSERT INTO file (lid, percorso, parte, testo, ora) VALUES (?, ?, ?, ?, ?)').run(lid, percorso, 0, testo, Date.now()); };
  H.agg = { scarica: async (url, sha) => { H.installati.push([url, sha]); return { permesso: true, avviato: true }; } };
  return H;
}
function load(opts){
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if(!/not implemented/i.test(String(e.message))) errors.push(String(e.message)+' '+String(e.detail&&e.detail.message||'')); });
  return JSDOM.fromFile(ARTEFATTO, {
    runScripts: 'dangerously',
    url: 'https://tms.test/index.html',  /* origine non-opaca: serve a localStorage (toggle video, tema) */
    virtualConsole: vc,
    beforeParse(window){
      if(opts.lang) window.localStorage.setItem('tms-lang', opts.lang);
      window.fetch = opts.fetch || (() => Promise.reject(new Error('offline')));
      if(opts.hub) window.TMS_HUB = opts.hub;   /* l'hub del TMS (finto, vedi makeHub) */
      if(!window.matchMedia) window.matchMedia = ()=>({matches:false,addListener(){},removeListener(){}});
      if(opts.idb) window.indexedDB = opts.idb;
      if(opts.tmsFS) window.tmsFS = opts.tmsFS;
      conCrypto(window);
      if(opts.fsa) window.showDirectoryPicker = async ()=>{ const e = new Error('abort'); e.name='AbortError'; throw e; };
      if(!window.URL.createObjectURL){ window.URL.createObjectURL = ()=>'blob:test'; window.URL.revokeObjectURL = ()=>{}; }
      /* stub del canale aggiornamenti del wrapper (v1.0.73) */
      window.__upd = { cb: null, risposte: [] };
      window.tmsUpdate = { onEvento: cb => { window.__upd.cb = cb; }, rispondi: a => { window.__upd.risposte.push(a); } };
      window.addEventListener('error', ev => errors.push(String(ev.message)));
    }
  }).then(dom => {
    /* avvisi e conferme sono riquadri dell'app (asincroni). Per gli scenari che non li
       stanno provando, li si riporta a window.alert / window.confirm, che ogni test
       sostituisce a piacere; opts.dialoghiVeri lascia quelli veri. */
    if (!opts.dialoghiVeri) dom.window.eval('avviso=function(x){ try{ window.alert(x); }catch(e){} return Promise.resolve(); }; conferma=function(x){ var r=false; try{ r=!!window.confirm(x); }catch(e){} return Promise.resolve(r); };');
    return { dom, errors };
  });
}
const settle = ms => new Promise(r => setTimeout(r, ms||600));
/* attende che l'avvio desktop completi davvero (connessione shim + prima scrittura),
   invece di un'attesa fissa: il runner CI è lento e l'app è grande, 600ms non bastano. */
async function settleConnect(dom, fsmem){
  const w = dom.window;
  const pronto = () => { try { return fsmem._files.has('TMS_Dati/profili.json') &&
    !!w.eval('typeof dirHandle!=="undefined" && dirHandle && dirHandle._local'); } catch(e){ return false; } };
  for (let k=0; k<100 && !pronto(); k++) await settle(100);  /* fino a ~10s */
  await settle(200);
}

(async () => {

console.log('Versione attesa (da src): ' + VERSIONE);

console.log('--- T1: desktop (tmsFS + FSA come in Electron) con handle stantio in IndexedDB ---');
{
  const stale = makeStaleHandle();
  const idb = makeIDB(stale.handle);
  const fsmem = makeTmsFS();
  const { dom, errors } = await load({ idb, tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document;
  ok(errors.length === 0, 'nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  ok(w.eval('APP_VERSION') === VERSIONE, 'APP_VERSION coerente con il sorgente');
  ok(d.getElementById('overlay').classList.contains('hidden'), 'nessun gate all\'avvio');
  ok(w.eval('dirHandle && dirHandle._local === true'), 'connesso con lo shim dati locali');
  ok(stale.calls.request === 0, 'requestPermission del vecchio handle mai chiamata');
  ok(idb._dbs['tms-store'].stores['handles'].has('dirHandle') === false, 'handle stantio rimosso da IndexedDB');
  ok(fsmem._files.has('TMS_Dati/profili.json'), 'persistAll scrive via ponte (TMS_Dati/profili.json)');
  ok(fsmem._files.has('TMS_Dati/esercizi.json'), 'catalogo scritto (TMS_Dati/esercizi.json)');
  let pj = null; try { pj = JSON.parse(fsmem._files.get('TMS_Dati/profili.json')); } catch(e){}
  ok(pj && pj.list && pj.list.length >= 1, 'profili.json valido con profilo attivo ' + (pj && pj.active));
  ok(d.getElementById('dir-warn') === null, 'banner "cartella inattesa" assente (rimosso in v1.0.57)');
  ok(d.getElementById('conn').style.display === 'none', 'indicatore percorso nascosto a connessione riuscita (v1.0.58)');
  ok(d.getElementById('btn-disconnect') === null && w.eval('typeof disconnectDirectory') === 'undefined', 'bottone e funzione Disconnetti rimossi (v1.0.59)');
  ok(d.getElementById('tab-dev') === null && d.getElementById('panel-dev') === null, 'tab e pannello Dev rimossi (v1.0.59)');
  ok(w.eval('typeof renderDev') === 'undefined' && w.eval('typeof loadDev') === 'undefined' && w.eval('typeof SHARE_ENABLED') === 'undefined', 'funzioni e costante del tab Dev rimosse');
  const tabs = ['profilo','allenamento','cardio','storico','progressi','corpo','storicocorpo','alimentazione','analisi','esercizi','report','guida'];
  let tabErr = null;
  for(const t of tabs){ try { w.eval('showTab(' + JSON.stringify(t) + ')'); } catch(e){ tabErr = t + ': ' + e.message; break; } }
  ok(!tabErr, 'navigazione 12 tab senza eccezioni (incl. Cardio e Analisi vuote)' + (tabErr ? ' -> ' + tabErr : ''));
  /* v1.0.x: tab Allenamento rinominato "Pesi" + nuovo tab "Cardio" */
  ok(d.querySelector('.tab[data-tab="allenamento"]').textContent.includes('Pesi'), 'tab Allenamento rinominato "Pesi"');
  ok(d.querySelector('.tab[data-tab="cardio"]') !== null && d.getElementById('panel-cardio') !== null, 'nuovo tab e pannello "Cardio" presenti');
  /* regressione v1.0.63: "Nuovo profilo" usava prompt(), che Electron non supporta */
  w.eval('showTab("profilo")');
  d.getElementById('prof-new').click();
  ok(!d.getElementById('modal-bk').classList.contains('hidden') && d.getElementById('ct-in') !== null, '"Nuovo profilo" apre il modale di input (niente prompt)');
  w.eval('document.getElementById("ct-in").value = "Cliente Prova"');
  d.getElementById('ct-ok').click();
  await settle(500);
  ok(w.eval('profili.length') === 2 && w.eval('profili[1].nome') === 'Cliente Prova', 'profilo creato dal bottone (bug risolto)');
  /* il QR in alto è stato tolto (2026-11-13): l'app è solo sul PC */
  ok(d.getElementById('qr-ig') === null && d.querySelector('.topbar__qr') === null, 'barra in alto: niente QR');
  /* v1.0.76: guida per AI — testo incorporato, bottone nel tab Guida, download .md versionato */
  const gai = w.eval('guidaAITesto()');
  ok(gai.startsWith('# Training Monitor System (TMS) — documentazione per assistenti AI') && gai.includes('Versione app: ' + VERSIONE) && gai.length > 8000, 'guida AI: testo completo con la versione corrente (' + gai.length + ' caratteri)');
  ok(gai.includes('Istruzioni per te, assistente AI') && gai.includes('Bug noti e limitazioni') && gai.includes('Le due app: TMS (principale) e TMS Scheda (taccuino)') && gai.includes('taccuino digitale da palestra') && gai.includes('Formule e concetti'), 'guida AI: sezioni chiave presenti (incl. concetto principale/taccuino)');
  w.eval('showTab("guida")');
  const gbtn = d.getElementById('g-ai');
  ok(gbtn !== null && gbtn.textContent.includes('Scarica documentazione per AI'), 'bottone "Scarica documentazione per AI" accanto a Rapida/Completa');
  const nomeAI = w.eval('(()=>{ let cap=null; const oc=HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){ cap=this.download; }; try{ scaricaGuidaAI(); } finally { HTMLAnchorElement.prototype.click=oc; } return cap; })()');
  ok(nomeAI === 'TMS-guida-AI-v' + VERSIONE + '.md', 'download guida AI col nome versionato (' + nomeAI + ')');
  /* v1.0.85: l'export scheda è un JSON per l'app cliente (PWA), non più una pagina HTML */
  const schedaJs = w.eval('costruisciSchedaJSON({})');
  ok(schedaJs && schedaJs.tipo === 'tms-scheda' && schedaJs.versione === 1 && Array.isArray(schedaJs.righe) && typeof schedaJs.video === 'object', 'export scheda: JSON tms-scheda (righe + mappa video)');
  /* 16/11/2026: l'app del cliente è solo l'APK Android: il file non porta più il link alla PWA */
  ok(w.eval('typeof APP_CLIENTE_URL') === 'undefined' && !('appCliente' in schedaJs), 'export scheda: niente più link alla PWA nel file (solo APK)');
  ok(w.eval('typeof costruisciSchedaCliente') === 'undefined', 'export HTML rimosso (sostituito dall\'app cliente)');
  /* v1.0.72: backup automatico settimanale + mini-log errori (P4) */
  ok([...fsmem._files.keys()].some(k => /^TMS_Dati\/backup_automatici\/TMS-auto-\d{4}-\d{2}-\d{2}\.tmsb$/.test(k)) && fsmem._files.has('TMS_Dati/backup_automatici/indice.json'), 'backup automatico creato all\'avvio (backup completo .tmsb + indice)');
  ok(await w.eval('backupAutomaticoSeServe()') === false, 'stesso giorno: nessun backup doppione');
  ok((await w.eval('listaBackupAutomatici()')).length === 1, 'lista backup automatici: 1 voce');
  const bkAuto = await leggiTmsb(w, [...fsmem._files.entries()].find(([k]) => k.includes('TMS-auto-'))[1]);
  const snapAuto = bkAuto.snap;
  ok(bkAuto.man.formato === 'tms-backup' && snapAuto._tms === 'backup' && snapAuto.profiles && Object.keys(snapAuto.profiles).length >= 1, 'backup automatico valido (tutti i profili, si rilegge)');
  ok(bkAuto.telefono === null, 'backup automatico (senza password): i collegamenti dei telefoni non ci sono');
  w.eval('showTab("profilo")');
  await settle(300);
  ok(d.getElementById('prof-autobk') !== null && d.getElementById('prof-autobk').innerHTML.includes('Backup automatici'), 'riga backup automatici nel pannello Profilo');
  w.eval('logErrore("test", new Error("boom di prova"))');
  ok(w.eval('LOG_ERRORI.length') >= 1 && w.eval('LOG_ERRORI[LOG_ERRORI.length-1].msg') === 'boom di prova', 'logErrore registra nel ring buffer');
  w.eval('mostraLogErrori()');
  ok(d.getElementById('modal').innerHTML.includes('boom di prova'), 'modale log errori (5 click sulla versione) con la voce');
  /* ── 2026-09-07 — SEGNALAZIONI (🐞): modulo bug/idee con scheda tecnica allegata ── */
  w.eval('closeModal()');
  /* barra in alto simmetrica (Marco, 16/11/2026): lingua, giorno/notte e ⚙ in un blocco di tre;
     📕 Guida e 🐞 Segnala stanno dentro ⚙ Impostazioni */
  { const bar = d.querySelector('.topbar'), com = bar.querySelector('.gruppo.topbar__comandi');
    ok(com && [...com.querySelectorAll(':scope > button')].map(b => b.id).join(',') === 'btn-lang,btn-theme,btn-impost' && bar.querySelectorAll('.gruppo').length === 1,
      'barra in alto: un solo blocco di tre comandi uguali — lingua, giorno/notte, ⚙');
    ok(!bar.querySelector('#fab-guida') && !bar.querySelector('#fab-segnala') && d.getElementById('fab-segnala') === null, 'barra in alto: 📕 e 🐞 non ci sono più, stanno nelle Impostazioni');
    d.getElementById('btn-impost').click();
    ok(d.querySelector('#modal #fab-guida') && d.querySelector('#modal #fab-segnala') && d.querySelector('#fab-guida use[href="#i-libro"]') && /Guida/.test(d.getElementById('fab-guida').textContent) && /Segnala/.test(d.getElementById('fab-segnala').textContent) && /guida/i.test(d.getElementById('fab-guida').title),
      'Impostazioni: nella sezione «Aiuto» ci sono Guida e Segnala (con le icone disegnate)');
    d.getElementById('fab-segnala').click();
    ok(!d.querySelector('#modal #fab-guida') && /Segnala|scheda tecnica/i.test(d.getElementById('modal').textContent), 'Impostazioni: 🐞 Segnala apre il modulo delle segnalazioni');
    w.eval('closeModal()');
    d.getElementById('btn-impost').click(); d.getElementById('fab-guida').click();
    ok(w.eval('curTab') === 'guida' && w.eval('document.getElementById("modal-bk").classList.contains("hidden")'), 'Impostazioni: 📕 Guida chiude la finestra e apre la guida');
    ok(!d.querySelector('.footer') && !/dati locali, nessun cloud/.test(d.body.textContent), 'niente fascia in fondo alle pagine');
    ok(d.getElementById('app-ver').closest('.topbar__mark') && d.querySelector('.topbar__mark').title.includes('v' + w.eval('APP_VERSION')), 'la versione si legge passando su «TMS» in alto');
    for (let k = 0; k < 5; k++) d.getElementById('app-ver').click();
    ok(d.getElementById('modal').innerHTML.includes('boom di prova'), '5 click su «TMS» aprono il log errori');
    w.eval('closeModal()');
    w.eval('showTab("profilo")');
    ok(d.querySelector('#panel-profilo .prof-item #lnk-storico') && d.querySelector('#panel-profilo .prof-item #lnk-misure') && d.getElementById('dot-storico') && d.getElementById('dot-storico').title !== '' && !d.querySelector('.prof-archivio'),
      'Profilo: Storico e Misure nella riga del profilo attivo, coi pallini di stato');
    ok(d.querySelectorAll('#panel-profilo .prof-item').length === d.querySelectorAll('#panel-profilo .prof-item [data-parch="storico"]').length, 'Profilo: ogni profilo ha i suoi pulsanti Storico e Misure');
    { const g = [...d.querySelectorAll('#panel-profilo .prof-item:first-child .gruppo')];
      ok(g.length === 1 && !d.querySelector('#panel-profilo [data-pexs]') && !d.querySelector('#panel-profilo [data-prin]'), 'Profilo: niente più Esporta scheda / Importa rientro (la scheda è collegata al telefono)'); }
    ok(!/Il <b>pallino<\/b> accanto al nome/.test(d.getElementById('panel-profilo').innerHTML), 'Profilo: niente guida in cima alla pagina');
    ok(d.getElementById('prof-autobk') !== null && d.querySelector('.topbar .gruppo #btn-impost') && d.querySelector('.topbar .gruppo #btn-lang'), 'barra in alto: ⚙ e la lingua nello stesso blocco');
    d.getElementById('lnk-storico').click();
    ok(w.eval('curTab') === 'storico' && d.querySelector('.tab[data-tab="profilo"]').classList.contains('is-active'), 'Profilo → 📜 Storico apre lo Storico (resta acceso il tab Profilo)');
    w.eval('showTab("profilo")'); d.getElementById('lnk-misure').click();
    ok(w.eval('curTab') === 'storicocorpo', 'Profilo → 📏 Misure apre le Misure');
    w.eval('showTab("profilo")'); }
  /* ── Ctrl+Z / Ctrl+Y: annulla e rifà le modifiche ai dati ── */
  { const tasto = (k, o) => d.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, ctrlKey: true, bubbles: true, cancelable: true }, o || {})));
    const schedaOrig = w.eval('JSON.stringify(DOC.scheda)');
    w.eval('DOC.scheda.settimanale=[{giorno:"Lunedì",esercizio:"Squat con bilanciere",serie:3,rip:5,peso:100}]; undoAzzera(); showTab("allenamento")');
    const prima = w.eval('JSON.stringify(DOC.scheda)');
    w.eval('DOC.scheda.settimanale[0].serie=99; persist("scheda")');
    ok(w.eval('undoPila.length') === 1, 'annulla: una modifica salvata finisce nella pila');
    w.eval('DOC.scheda.settimanale[0].serie=98; persist("scheda")');
    ok(w.eval('undoPila.length') === 1, 'annulla: due modifiche ravvicinate alla stessa parte sono un passo solo');
    tasto('z');
    ok(w.eval('JSON.stringify(DOC.scheda)') === prima, 'Ctrl+Z: la scheda torna com\'era');
    ok(d.getElementById('undo-avviso') && d.getElementById('undo-avviso').classList.contains('on') && /Annullata/.test(d.getElementById('undo-avviso').textContent), 'Ctrl+Z: avviso in basso con cosa è stato annullato');
    tasto('y');
    ok(w.eval('DOC.scheda.settimanale[0].serie') === 98, 'Ctrl+Y: la modifica torna');
    tasto('z', { shiftKey: false }); tasto('z', { shiftKey: true });
    ok(w.eval('DOC.scheda.settimanale[0].serie') === 98, 'Ctrl+Maiusc+Z rifà come Ctrl+Y');
    tasto('z');
    w.eval('DOC.storico_io.push({scheda:202601,peso:80}); persist("corpo")');
    w.eval('undoUltimo.ora=0; DOC.dati_utente.altezza=181; persist("corpo")');
    ok(w.eval('undoPila.length') === 2 && w.eval('redoPila.length') === 0, 'annulla: una modifica nuova svuota il «rifai»');
    tasto('z'); tasto('z');
    ok(w.eval('DOC.storico_io.some(function(r){return r.scheda===202601&&r.peso===80;})') === false, 'Ctrl+Z due volte: tolte anche le misure aggiunte');
    w.eval('modal("<input id=x>")'); w.eval('DOC.scheda.settimanale[0].serie=77; persist("scheda")'); tasto('z');
    ok(w.eval('DOC.scheda.settimanale[0].serie') === 77, 'Ctrl+Z non tocca i dati mentre è aperta una finestra');
    w.eval('closeModal()'); tasto('z');
    ok(w.eval('JSON.stringify(DOC.scheda)') === prima, 'Ctrl+Z dopo aver chiuso la finestra annulla');
    w.eval('applyProfileData(docProfileData())');
    ok(w.eval('undoPila.length') === 0, 'annulla: caricando i dati di un profilo la pila si svuota');
    w.eval('DOC.scheda=' + schedaOrig + '; persist("scheda"); undoAzzera(); showTab("profilo")'); await settle(400); }
  { const st = w.eval('segnSchedaTecnica()');
    ok(st.includes('TMS v') && /Modalità|Mode/.test(st) && /Tab/.test(st), 'segnalazioni: la scheda tecnica porta versione, modalità e tab aperto');
    ok(st.includes('boom di prova'), 'segnalazioni: allega gli ULTIMI ERRORI interni — è ciò che rende la segnalazione diagnosticabile');
    const testo = w.eval('segnTesto({tipo:"bug",cosa:"il TL resta a zero",passi:"salvo la scheda",gravita:"blocca"})');
    ok(testo.includes('il TL resta a zero') && testo.includes('salvo la scheda') && testo.includes('TMS v'),
       'segnalazioni: il testo unisce racconto dell\'utente e scheda tecnica');
    /* l\'indirizzo GitHub non deve superare il limite pratico: oltre, i browser troncano in silenzio */
    const url = w.eval('segnUrlGitHub("[bug] prova", ' + JSON.stringify('x'.repeat(20000)) + ')');
    ok(url.startsWith(w.eval('GH_REPO_URL') + '/issues/new') && url.length <= 6000,
       'segnalazioni: la issue GitHub viene accorciata sotto il limite (' + url.length + ' caratteri) invece di essere troncata dal browser');
    ok(w.eval('segnUrlGitHub("t","corto")').includes('body=corto'), 'segnalazioni: un testo breve passa intero nell\'indirizzo');
    /* il modulo si apre e mostra l\'anteprima già compilata */
    w.eval('segnalaModal()');
    ok(d.getElementById('sg-testo') !== null && d.getElementById('sg-testo').value.includes('TMS v'),
       'segnalazioni: il modulo mostra in anteprima il testo completo prima di mandarlo');
    ok(d.getElementById('sg-github') !== null && d.getElementById('sg-copia') !== null && d.getElementById('sg-file') !== null,
       'segnalazioni: tre strade — GitHub, copia, salva su file (chi non ha GitHub non resta a piedi)');
    ok(d.getElementById('sg-ig') !== null, 'segnalazioni: GitHub e Instagram come scelta paritaria (dove preferisce contattare)');
    w.eval('closeModal()'); }
  /* ── TACCUINO dell'autore: 5 click sul ✦ del titolo (gesto gemello del log errori,
     che sta invece sulla versione nel footer). Note locali + specchio delle issue. ── */
  { const sigil = d.querySelector('.topbar__mark .sigil');
    ok(sigil !== null, 'taccuino: il ✦ accanto a «TMS» è il punto del gesto');
    ok(d.querySelector('.hero') === null && d.querySelector('.topbar .topbar__mark') !== null, 'intestazione: niente fascia del titolo, «TMS» nella barra in alto');
    for (let i = 0; i < 5; i++) sigil.click();
    await settle(120);
    ok(d.getElementById('tacc-testo') !== null, 'taccuino: 5 click sul ✦ lo aprono');
    ok(d.getElementById('tacc-note') !== null && d.getElementById('tacc-iss') !== null,
       'taccuino: due elenchi separati — le mie note e quelle da GitHub');
    /* una nota scritta a mano deve sopravvivere su disco */
    d.getElementById('tacc-testo').value = 'ACWR non si aggiorna cambiando Training Set';
    await w.eval('(function(){ document.getElementById("tacc-add").click(); })()');
    await settle(150);
    ok(w.eval('TACC.note.length') === 1 && w.eval('TACC.note[0].testo').startsWith('ACWR'), 'taccuino: la nota entra nell\'elenco');
    { let salvato = null; try { salvato = JSON.parse(fsmem._files.get('TMS_Dati/taccuino.json')); } catch(e){}
      ok(salvato && Array.isArray(salvato.note) && salvato.note.length === 1,
         'taccuino: le note vivono nella cartella dati (taccuino.json), quindi funzionano offline'); }
    /* lo specchio GitHub: nessuna rete nei test, si simula la risposta */
    w.fetch = async () => ({ ok:true, json: async () => ([
      { number:12, title:'Il TL resta a zero', html_url:'https://x/12', labels:[{name:'bug'}], created_at:'2026-09-01T10:00:00Z' },
      { number:13, title:'Non è una issue', html_url:'https://x/13', labels:[], created_at:'2026-09-02T10:00:00Z', pull_request:{} }
    ]) });
    const n = await w.eval('taccScaricaIssues()');
    ok(n === 1, 'taccuino: le pull request vengono scartate, restano le issue vere (' + n + ')');
    ok(w.eval('TACC.github.issues[0].n') === 12 && w.eval('TACC.github.issues[0].etichette[0]') === 'bug',
       'taccuino: numero, titolo ed etichette rispecchiati da GitHub');
    ok(w.eval('!!TACC.github.aggiornato'), 'taccuino: l\'ultima lettura resta salvata, così l\'elenco si vede anche senza rete');
    /* errore di rete: deve dirlo, non sparire in silenzio */
    w.fetch = async () => ({ ok:false, status:403 });
    let messaggio = '';
    try { await w.eval('taccScaricaIssues()'); } catch(e){ messaggio = String(e && e.message || e); }
    ok(/403/.test(messaggio), 'taccuino: se GitHub rifiuta la lettura lo dice invece di fallire in silenzio');
    w.eval('closeModal()'); }
  w.eval('closeModal()');
  /* v1.0.73: dialoghi di aggiornamento in stile app (via canale tmsUpdate) */
  w.eval('window.__upd.cb({tipo:"disponibile", versione:"9.9.9", attuale:APP_VERSION, maggiore:true, note:"Novita di prova"})');
  const updHtml = d.getElementById('modal').innerHTML;
  ok(!d.getElementById('modal-bk').classList.contains('hidden') && updHtml.includes('MAGGIORE') && updHtml.includes('v9.9.9') && updHtml.includes('Novita di prova'), 'annuncio aggiornamento in stile app (maggiore + note)');
  d.getElementById('upd-vai').click();
  ok(w.eval('window.__upd.risposte[0]') === 'chiedi', 'aggiornamenti: appena in ascolto la pagina richiede l\'avviso al wrapper (non va perso se arriva prima)');
  ok(w.eval('window.__upd.risposte.filter(function(x){return x!=="chiedi";}).join(",")') === 'scarica' && d.getElementById('modal-bk').classList.contains('hidden'), 'Scarica e installa -> risposta al wrapper, modale chiuso');
  w.eval('window.__upd.cb({tipo:"pronto", versione:"9.9.9"})');
  ok(d.getElementById('modal').innerHTML.includes('Aggiornamento pronto'), 'modale "pronto, riavviare?" in stile app');
  d.getElementById('upd-riavvia').click();
  ok(w.eval('window.__upd.risposte.filter(function(x){return x!=="chiedi";}).join(",")') === 'scarica,riavvia', 'Riavvia ora -> risposta al wrapper');
  /* ── 2026-11-13 — Report a blocchi: anteprima in fogli A4 a sinistra, strumenti a destra ── */
  w.eval('closeModal(); repEdit={profilo:null, blocchi:{}}; repSel={blocco:null, el:null}; repInModifica=null; showTab("report")'); await settle(30);
  ok(d.querySelector('#panel-report .pag--report #rep-pagine .pg') && d.getElementById('rep-strumenti') && d.querySelector('#rep-sorgente.rep-doc'), 'report: fogli A4 dell\'anteprima a sinistra, strumenti a destra');
  ok(d.querySelector('#rep-pagine .u[data-blocco="copertina"]') && d.querySelector('#rep-pagine .u[data-blocco="piede"]') && d.querySelectorAll('#rep-lista [data-selblocco]').length >= 13, 'report: copertina, blocchi e piè di pagina, tutti nell\'elenco');
  ok(d.querySelector('#rep-pagine .u[data-blocco="profilo"] .rep-maniglia[draggable="true"]') && !d.querySelector('#rep-pagine .u[data-blocco="copertina"] .rep-maniglia') && !d.querySelector('#rep-sorgente .rep-maniglia'), 'report: manico ⠿ per trascinare i blocchi spostabili, solo nell\'anteprima');
  /* scelta di un blocco dall'anteprima → impostazioni */
  d.querySelector('#rep-pagine .u[data-blocco="profilo"] .cards').click(); await settle(10);
  ok(w.eval('repSel.blocco') === 'profilo' && w.eval('repSel.el') === '0' && d.querySelector('#rep-imp h4').textContent.includes('Profilo') && d.querySelector('#rep-el') && d.querySelector('#rep-pagine .u[data-blocco="profilo"].is-sel'), 'report: un clic nel foglio sceglie blocco ed elemento, con le loro impostazioni');
  d.querySelector('[data-imp-testo="g"]').click(); await settle(10);
  d.querySelector('[data-imp-colore="ok"]').click(); await settle(10);
  d.querySelector('[data-imp="nuovaPagina"]').click(); await settle(10);
  d.querySelector('[data-imp="mostraDescr"]').click(); await settle(10);
  { const b = w.eval('JSON.stringify(DOC.dati_utente.report.blocchi.profilo)');
    ok(b === JSON.stringify({ mostraDescr: false, nuovaPagina: true, testo: 'g', colore: 'ok' }), 'report: le impostazioni del blocco si salvano per profilo (solo quelle cambiate)');
    const s = d.querySelector('#rep-sorgente [data-blocco="profilo"]');
    ok(s.classList.contains('t-g') && s.classList.contains('col-ok') && s.classList.contains('rep-no-descr') && s.getAttribute('data-nuovapagina') === '1', 'report: le impostazioni diventano classi del blocco (valgono per fogli, PDF e digitale)');
    const u = w.eval('buildReportUnits(document, document.getElementById("rep-sorgente")).filter(function(x){return x.getAttribute("data-blocco")==="profilo";}).map(function(x){return x.className+"|"+(x.getAttribute("data-nuovapagina")||"");})');
    ok(u.length >= 1 && u[0].includes('t-g') && u[0].endsWith('|1'), 'report: i pezzi del PDF portano le impostazioni e il salto pagina'); }
  d.getElementById('rep-imp-reset').click(); await settle(10);
  ok(!w.eval('DOC.dati_utente.report.blocchi.profilo'), 'report: «Impostazioni iniziali» toglie le impostazioni del blocco');
  /* titolo personalizzato */
  w.eval('repSalvaImp(DOC.dati_utente.report,"record",Object.assign({},REP_DEF_IMP,{titolo:"I miei record"})); renderReport();');
  ok(d.querySelector('#rep-sorgente [data-blocco="record"] .rep-tit').textContent === 'I miei record', 'report: titolo del blocco cambiato dalle impostazioni');
  w.eval('repSalvaImp(DOC.dati_utente.report,"record",Object.assign({},REP_DEF_IMP)); renderReport();');
  /* elementi: togliere e spostare valgono solo per il documento */
  d.querySelector('#rep-pagine .u[data-blocco="profilo"] .rep-descr').click(); await settle(10);
  d.querySelector('[data-elop="su"]').click(); await settle(10);
  ok(d.querySelector('#rep-sorgente [data-blocco="profilo"]').firstElementChild.nextElementSibling.classList.contains('rep-descr') && d.querySelector('#rep-lista [data-selblocco="profilo"] .pill--avviso'), 'report: «▲ Su» sposta l\'elemento dentro il blocco (blocco segnato come ritoccato)');
  w.eval('repSel={blocco:"profilo", el:document.querySelector("#rep-sorgente [data-blocco=profilo] .rep-descr").getAttribute("data-el")}'); w.eval('repElemento("via")');
  ok(!d.querySelector('#rep-sorgente [data-blocco="profilo"] .rep-descr'), 'report: «✕ Togli elemento» lo toglie dal documento');
  ok(!JSON.stringify(w.eval('DOC.dati_utente.report')).includes('rep-descr'), 'report: i ritocchi agli elementi non finiscono nei dati salvati');
  /* riordino: frecce e trascinamento portano allo stesso risultato */
  w.eval('repSposta(DOC.dati_utente.report,"record","profilo",false)');
  ok(w.eval('DOC.dati_utente.report.ordine[0]') === 'record' && d.querySelector('#rep-sorgente').children[1].getAttribute('data-blocco') === 'record', 'report: trascinare un blocco sopra un altro lo sposta lì (anche nei fogli)');
  w.eval('repSposta(DOC.dati_utente.report,"record","copertina",false)');
  ok(d.querySelector('#rep-sorgente').firstElementChild.getAttribute('data-blocco') === 'copertina', 'report: la copertina resta sempre in cima');
  w.eval('delete DOC.dati_utente.report.ordine; renderReport();');
  /* modifica sul posto: doppio clic, si scrive nel foglio, il blocco si ricompone (anche le tabelle divise) */
  d.querySelector('#rep-pagine .u[data-blocco="copertina"]').dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true })); await settle(10);
  ok(w.eval('repInModifica') === 'copertina' && d.querySelector('#rep-pagine .u[data-blocco="copertina"][contenteditable="true"]') && d.getElementById('rep-fine'), 'report: doppio clic su un blocco → si scrive nel foglio');
  d.querySelector('#rep-pagine .u[data-blocco="copertina"] h1').textContent = 'Report di prova';
  d.getElementById('rep-fine').click(); await settle(10);
  ok(d.querySelector('#rep-pagine h1').textContent === 'Report di prova' && !d.querySelector('#rep-pagine [contenteditable="true"]') && !d.querySelector('#rep-sorgente [contenteditable], #rep-sorgente .rep-maniglia'), 'report: «Fine modifica» tiene il testo nuovo, il documento resta pulito');
  ok(w.eval('buildReportUnits(document, document.getElementById("rep-sorgente")).some(function(u){ return u.textContent.indexOf("Report di prova")>=0; })'), 'report: il PDF prende il testo modificato');
  w.eval('repSel={blocco:"record", el:null}; repInModifica="record"; renderReport();');
  { const righe0 = d.querySelectorAll('#rep-pagine .u[data-blocco="record"] tbody tr').length;
    const td = d.querySelector('#rep-pagine .u[data-blocco="record"] tbody tr:not(.day-sep) td');
    const rg = d.createRange(); rg.selectNodeContents(td); rg.collapse(true); const sel = w.getSelection(); sel.removeAllRanges(); sel.addRange(rg);
    d.querySelector('[data-repop="riga-sotto"]').click(); await settle(10);
    ok(d.querySelectorAll('#rep-sorgente [data-blocco="record"] tbody tr').length === righe0 + 1 && d.querySelectorAll('#rep-sorgente [data-blocco="record"] .tbl-wrap').length === 1, 'report in modifica: «Riga sotto» aggiunge una riga, la tabella resta una sola'); }
  w.eval('repInModifica=null; renderReport();');
  w.eval('window.__cfOrig=conferma; conferma=function(){ return Promise.resolve(true); }');
  w.eval('repSel={blocco:"copertina", el:null}; renderReport();'); d.getElementById('rep-rifai').click(); await settle(30);
  w.eval('conferma=window.__cfOrig');
  ok(d.querySelector('#rep-pagine h1').textContent !== 'Report di prova' && !w.eval('repEdits().copertina'), 'report: «↺ Rifai dai dati» riporta il blocco ai dati');
  /* ── 2026-11-13 — scorrimento conservato e aggiornamento in tempo reale ── */
  w.eval('repSel={blocco:"profilo", el:null}; renderReport();'); await settle(10);
  { const side=d.getElementById('rep-strumenti'); side.scrollTop=123;
    d.querySelector('#rep-lista [data-selblocco="record"]').click(); await settle(10);
    ok(w.eval('repSel.blocco')==='record' && side.scrollTop===123, 'report: scegliere un altro blocco non fa saltare in cima il pannello degli strumenti'); }
  { const goal=d.getElementById('rep-goal'); goal.value='ricomposizione corporea'; goal.dispatchEvent(new w.Event('input',{bubbles:true}));
    ok(d.querySelector('#rep-pagine [data-blocco="copertina"] .rep-obiettivo-txt').textContent==='ricomposizione corporea'
      && d.querySelector('#rep-sorgente [data-blocco="copertina"] .rep-obiettivo-txt').textContent==='ricomposizione corporea'
      && !d.querySelector('#rep-pagine [data-blocco="copertina"] .rep-obiettivo').classList.contains('rep-obiettivo--vuoto'),
      'report: scrivendo l\'obiettivo il foglio si aggiorna SUBITO, senza aspettare il ridisegno');
    goal.value=''; goal.dispatchEvent(new w.Event('input',{bubbles:true}));
    ok(d.querySelector('#rep-pagine [data-blocco="copertina"] .rep-obiettivo').classList.contains('rep-obiettivo--vuoto'), 'report: obiettivo svuotato → la riga sparisce subito'); }
  { const nota=d.getElementById('rep-nota'); nota.value='Bel lavoro questa settimana'; nota.dispatchEvent(new w.Event('input',{bubbles:true}));
    ok(d.querySelector('#rep-pagine [data-blocco="note"] .rep-nota').textContent==='Bel lavoro questa settimana'
      && d.querySelector('#rep-sorgente [data-blocco="note"] .rep-nota').textContent==='Bel lavoro questa settimana',
      'report: le note si aggiornano subito nel foglio, mentre si scrive'); }
  w.eval('repSel={blocco:"record", el:null}; renderReport();'); await settle(10);
  { const ti=d.getElementById('rep-imp-titolo'); const tit0=d.querySelector('#rep-pagine [data-blocco="record"] .rep-tit').textContent;
    ti.value='I miei record'; ti.dispatchEvent(new w.Event('input',{bubbles:true}));
    ok(d.querySelector('#rep-pagine [data-blocco="record"] .rep-tit').textContent==='I miei record', 'report: il titolo del blocco cambia subito nel foglio, senza aspettare');
    ti.value=''; ti.dispatchEvent(new w.Event('input',{bubbles:true}));
    ok(d.querySelector('#rep-pagine [data-blocco="record"] .rep-tit').textContent===tit0, 'report: titolo svuotato → torna subito al titolo predefinito'); }
  w.eval('DOC.dati_utente.report.obiettivo=""; DOC.dati_utente.report.nota=""; delete DOC.dati_utente.report.blocchi.record; repEdit={profilo:null, blocchi:{}}; repSel={blocco:null, el:null}; renderReport();');
  w.eval('closeModal()');
  dom.window.close();
}

console.log('--- T1b: desktop con il SEED REALE (TMS_Dati) e profilo template ---');
/* T1b legge la TMS_Dati/ locale (dati vivi, volutamente NON nel repo): dove non esiste
   — ad es. in CI su GitHub — lo scenario si salta e restano gli altri (T1, T1c, T2–T5).
   La suite completa gira sempre in locale, dove partono le release. */
if (!fs.existsSync(path.join(ROOT, 'TMS_Dati', 'profili.json'))) {
  console.log('  SKIP scenario T1b: TMS_Dati/ assente (normale in CI; in locale è un problema!)');
} else {
  const idb = makeIDB(null);
  const fsmem = makeTmsFS();
  // precarica lo stub con i file veri del seed distribuito
  const TD = path.join(ROOT, 'TMS_Dati');
  const metti = (rel, abs) => { fsmem._files.set(rel, fs.readFileSync(abs, 'utf8')); };
  metti('TMS_Dati/profili.json', path.join(TD, 'profili.json'));
  metti('TMS_Dati/esercizi.json', path.join(TD, 'esercizi.json'));
  for (const slug of ['wander', 'template'])
    for (const f of ['scheda.json', 'storico.json', 'corpo.json', 'alimentazione.json'])
      metti('TMS_Dati/' + slug + '/' + f, path.join(TD, slug, f));
  await fsmem.mkdir('TMS_Dati'); await fsmem.mkdir('TMS_Dati/wander'); await fsmem.mkdir('TMS_Dati/template');

  const { dom, errors } = await load({ idb, tmsFS: fsmem, fsa: true });
  await settle(900);
  const w = dom.window, d = w.document;
  ok(errors.length === 0, 'nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  ok(d.getElementById('overlay').classList.contains('hidden'), 'avvio senza gate sul seed reale');
  ok(w.eval('activeProfile') === 'wander', 'profilo attivo iniziale: wander');
  ok(w.eval('profili.length') === 2 && w.eval('profili[1].slug') === 'template', 'profilo "Atleta Template" registrato');
  let swErr = null;
  try { await w.eval('switchProfile("template")'); } catch(e){ swErr = e.message; }
  ok(!swErr, 'switchProfile("template") senza eccezioni' + (swErr ? ' -> ' + swErr : ''));
  ok(w.eval('activeProfile') === 'template', 'profilo attivo: template');
  /* profilo dimostrativo del 18/11/2026 (tools/genera-profilo-template.py): 62 settimane, cinque Training Set */
  ok(w.eval('DOC.scheda.settimanale.length') === 24, 'scheda template caricata (24 righe, Training Set «Ipertrofia B»)');
  ok(w.eval('DOC.storico.length') === 1134, 'storico template caricato (1134 righe)');
  ok(w.eval('DOC.storico_rpe.length') === 257, 'storico_rpe popolato (257 sedute durata+intensità)');
  ok(w.eval('Array.isArray(DOC.cardio) && DOC.cardio.length') === 75, 'template: 75 sedute cardio demo caricate (Corsa/Bici/HIIT)');
  ok(w.eval('ensureSets().setsOrdine.join("|")') === 'Ipertrofia A|Forza|Powerlifting|Casa · manubri|Ipertrofia B' &&
     w.eval('Object.keys(DOC.scheda.setsSalvati).map(function(n){ return DOC.scheda.setsSalvati[n].tipoAllenamento; }).concat(DOC.scheda.tipoAllenamento).join(",")') === 'ipertrofia,forza,powerlifting,generale,ipertrofia',
     'template: cinque Training Set, ognuno col suo tipo di allenamento');
  ok(w.eval('DOC.pesate.length') === 56 && w.eval('DOC.storico_io.filter(rigaIoDaPesate).length') === 8 && w.eval('DOC.foto.length') === 45,
     'template: 56 pesate della bilancia (8 settimane nello Storico misure) e 45 foto segnaposto');
  ok(TD && JSON.parse(fs.readFileSync(path.join(TD, 'template', 'corpo.json'), 'utf8')).foto.every(f => fs.existsSync(path.join(TD, 'template', 'foto', f.file))),
     'template: ogni foto elencata in corpo.json ha il suo file');
  ok(w.eval('DOC.dati_utente.useRpe') === true && w.eval('DOC.dati_utente.altezza') === 178, 'dati utente template (useRpe, 178 cm)');
  const tabs = ['profilo','allenamento','cardio','progressi','corpo','storicocorpo','alimentazione','analisi','report'];
  let tabErr = null;
  for(const t of tabs){ try { w.eval('showTab(' + JSON.stringify(t) + ')'); } catch(e){ tabErr = t + ': ' + e.message; break; } }
  ok(!tabErr, 'tab sul profilo template senza eccezioni' + (tabErr ? ' -> ' + tabErr : ''));
  /* v1.0.68: periodi alimentari + tab Analisi */
  ok(w.eval('DOC.alimentazione.periodi.map(function(p){ return p.fase; }).join(",")') === 'bulk,cut,mant,cut,bulk' &&
     w.eval('DOC.alimentazione.periodi.filter(periodoInCorso).length') === 1 && w.eval('periodoInCorso(DOC.alimentazione.periodi[4])'),
     'template con 5 periodi alimentari (bulk/cut/mant/cut/bulk), l\'ultimo in corso');
  ok(w.eval('plateauList("").map(function(p){ return p.nome; }).sort().join("|")') === 'Alzate laterali|French press',
     'template: «In stallo» segnala solo i due stalli voluti (Alzate laterali, French press)');
  { const ip = JSON.parse(w.eval('JSON.stringify(indiceProgresso(""))'));
    ok(ip && ip.salti.length === 3 && ip.var.forza > 5 && ip.var.forza < 40, 'template: «Progresso reale» salta 3 cambi scheda e la forza cresce in modo credibile (+' + (ip ? ip.var.forza.toFixed(0) : '?') + ' %)'); }
  ok(w.eval('settimaneTra("2025-11-03","2025-11-17").join(",")') === '202545,202546,202547', 'settimaneTra: intervallo date -> settimane ISO');
  ok(w.eval('settConsecutive(202552,202601)') === true && w.eval('settConsecutive(202545,202547)') === false, 'settConsecutive: cambio anno e buchi gestiti');
  ok(Math.abs(w.eval('pearson([1,2,3,4],[2,4,6,8])') - 1) < 1e-9, 'pearson: correlazione perfetta = 1');
  ok(w.eval('kcalPiano(DOC.alimentazione.periodi[0].righe)') > 1000, 'kcal/giorno del periodo calcolate dal piano');
  w.eval('showTab("analisi")');
  const pan = d.getElementById('panel-analisi').innerHTML;
  ok(pan.includes('Timeline') && pan.includes('bilancio calorico') && pan.includes('ritardo') && pan.includes('Confronto fasi'), 'tab Analisi: 4 grafici presenti');
  ok((pan.match(/<svg/g) || []).length >= 4, 'tab Analisi: SVG renderizzati (' + (pan.match(/<svg/g) || []).length + ')');
  ok(!d.getElementById('ader-analisi'), 'tab Analisi: senza giorni di dieta segnati niente sezione «Dieta seguita e peso»');
  /* dieta seguita e peso (25/11/2026): giorni segnati dal cliente sotto il peso, % per settimana, confronto */
  { const salva = w.eval('JSON.stringify({a:DOC.alimentazione.aderenza||null, p:DOC.pesate||[]})');
    w.eval(`(function(){ var g=function(k){ var x=new Date(); x.setDate(x.getDate()-k); return dataLocale(x); };
      DOC.alimentazione.aderenza={}; DOC.pesate=[]; var peso=80;
      var dow=(new Date().getDay()+6)%7; for(var k=41;k>=0;k--){ var buona=Math.floor((k-dow+6)/7)<=2, v=buona? 'si' : (k%2? 'si':'no'); DOC.alimentazione.aderenza[g(k)]={v:v, t:g(k)+'T20:00:00Z'};
        peso+= buona? -0.1 : 0.08; DOC.pesate.push({id:g(k)+'T07:00:00|'+peso.toFixed(2), data:g(k), ora:'07:00:00', peso:+peso.toFixed(2)}); }
      showTab("analisi"); })()`);
    const sez = d.getElementById('ader-analisi');
    ok(sez && sez.querySelectorAll('svg')[0].querySelectorAll('rect.ader-giorno.si').length > 10 && sez.querySelectorAll('svg')[0].querySelectorAll('rect.ader-giorno.no').length > 0 && sez.querySelector('.ader-pct'),
       'tab Analisi: sezione «Dieta seguita e peso» con la striscia dei giorni (verde sì, rosso no) e la % di ogni settimana');
    ok(/% dei giorni segnati/.test(sez.textContent) && /dieta seguita.*kg in media.*non seguita.*kg in media/.test(sez.querySelector('.ader-conf').textContent.replace(/\s+/g, ' ')),
       'tab Analisi: percentuale dei giorni segnati e confronto del peso fra settimane con e senza dieta seguita');
    const D = JSON.parse(w.eval('JSON.stringify(aderenzaDati().conf)'));
    ok(D.seguite < 0 && D.no > 0, 'tab Analisi: nelle settimane con la dieta seguita il peso scende, nelle altre sale (dati di prova)');
    w.eval('(function(){ var s=' + JSON.stringify(salva) + '; s=JSON.parse(s); if(s.a) DOC.alimentazione.aderenza=s.a; else delete DOC.alimentazione.aderenza; DOC.pesate=s.p; })()'); }
  w.eval('showTab("alimentazione")');
  ok(d.getElementById('panel-alimentazione').innerHTML.includes('Periodi') && d.getElementById('per-add') !== null, 'sezione Periodi nel tab Alimentazione');
  /* periodi IN CORSO (Marco, 15/11/2026): si avviano senza data di fine e si terminano dopo */
  { const salvaPer = w.eval('JSON.stringify(DOC.alimentazione.periodi)');
    w.eval('DOC.alimentazione.periodi=[]; DOC.dati_utente.faseAlim="mant"; renderAlimentazione();');
    const oggi = w.eval('dataOggi()'), dueSett = w.eval('(function(){ var x=new Date(); x.setDate(x.getDate()-14); return dataLocale(x); })()');
    ok(/^\d{4}-\d{2}-\d{2}$/.test(oggi) && w.eval('giornoPrima("2026-03-01")') === '2026-02-28' && w.eval('periodoFine({dal:"2026-01-05",al:""})') === oggi,
       'periodi in corso: data di oggi in ora locale, giorno prima, fine = oggi se manca la data di fine');
    ok(d.getElementById('per-start') !== null, 'periodi in corso: pulsante «▶ Avvia un periodo…» nel tab Alimentazione');
    /* avvio con una data nel futuro: rifiutato */
    w.eval('avviaPeriodo()'); d.getElementById('per-dal').value = '2999-01-01'; d.getElementById('per-avvia').click();
    ok(w.eval('DOC.alimentazione.periodi.length') === 0, 'periodi in corso: una data d\'inizio nel futuro non avvia nulla');
    w.eval('closeModal()');
    /* avvio due settimane fa */
    w.eval('avviaPeriodo()'); d.getElementById('per-fase').value = 'mant'; d.getElementById('per-dal').value = dueSett; d.getElementById('per-avvia').click();
    w.eval('closeModal()');
    const p1 = JSON.parse(w.eval('JSON.stringify(DOC.alimentazione.periodi[0]||null)'));
    ok(p1 && p1.fase === 'mant' && p1.dal === dueSett && p1.al === '' && p1.righe.length > 0 && w.eval('!!periodoAperto()'),
       'periodi in corso: avviato senza data di fine, con la fotografia del piano');
    const pan2 = d.getElementById('panel-alimentazione').innerHTML;
    ok(/per-live/.test(pan2) && /in corso/.test(pan2) && d.querySelector('[data-perstop="0"]') !== null,
       'periodi in corso: la riga dice «in corso» e ha il pulsante ⏹ Termina');
    ok(w.eval('(function(){ var w0=isoWeek(new Date()); return !!periodiPerSettimana()[schedaCode(w0.anno,w0.sett)]; })()'),
       'periodi in corso: nell\'Analisi il periodo arriva fino alla settimana di oggi');
    /* un secondo avvio chiude il primo il giorno prima */
    w.eval('avviaPeriodo()'); d.getElementById('per-fase').value = 'cut'; d.getElementById('per-dal').value = oggi; d.getElementById('per-avvia').click();
    w.eval('closeModal()');
    const P2 = JSON.parse(w.eval('JSON.stringify(DOC.alimentazione.periodi)'));
    ok(P2.length === 2 && P2[0].al === w.eval('giornoPrima(dataOggi())') && P2[1].fase === 'cut' && P2[1].al === '' && P2.filter(p => !p.al).length === 1,
       'periodi in corso: avviandone un altro, quello in corso si chiude il giorno prima (uno solo in corso)');
    /* termina, con la fotografia aggiornata perché il piano è cambiato */
    w.eval('DOC.alimentazione.cut.push({pasto:"Prova",alimento:DOC.alimentazione.cut.find(function(r){return r.alimento;}).alimento,grammi:50});');
    w.eval('terminaPeriodo(1)');
    ok(d.getElementById('per-foto') !== null, 'periodi in corso: terminando, se il piano è cambiato si può aggiornare la fotografia');
    d.getElementById('per-al').value = '2000-01-01'; d.getElementById('per-stop').click();
    ok(w.eval('DOC.alimentazione.periodi[1].al') === '', 'periodi in corso: una data di fine prima dell\'inizio non termina il periodo');
    w.eval('closeModal(); terminaPeriodo(1)');
    d.getElementById('per-al').value = oggi; d.getElementById('per-foto').checked = true; d.getElementById('per-stop').click();
    w.eval('closeModal()');
    ok(w.eval('DOC.alimentazione.periodi[1].al') === oggi && w.eval('DOC.alimentazione.periodi[1].righe.length') === w.eval('fotografiaPiano("cut").righe.length') && !w.eval('periodoAperto()'),
       'periodi in corso: terminato con la data scelta e la fotografia aggiornata; nessun periodo resta in corso');
    w.eval('DOC.alimentazione.cut.pop(); DOC.alimentazione.periodi=' + salvaPer + '; renderAlimentazione();'); }
  /* alimentazione (richieste Marco): selettore fase nel tab, riordino pasti, preferiti/recenti + ricerca a parole sugli alimenti */
  ok(d.querySelector('#panel-alimentazione [data-fasesel]') !== null, 'alimentazione: selettore fase nel tab (non più nel Profilo)');
  w.eval('DOC.dati_utente.faseAlim="bulk"; renderAlimentazione();');
  d.querySelector('#panel-alimentazione [data-fasesel="cut"]').click();
  ok(w.eval('DOC.dati_utente.faseAlim')==='cut', 'alimentazione: il selettore imposta la fase attiva (cut)');
  w.eval('DOC.dati_utente.faseAlim="bulk"; renderAlimentazione();');
  ok(w.eval('foodMatch({nome:"Riso integrale, secco",categoria:"Cereali"},"riso secco")')===true && w.eval('foodMatch({nome:"Riso integrale, secco",categoria:"Cereali"},"riso pollo")')===false, 'alimenti: ricerca «a parole» (tutte le parole presenti)');
  { const ord=w.eval('(function(){var s=[];(DOC.alimentazione.bulk||[]).forEach(function(r){var m=((r.pasto||"").trim())||"Senza pasto";if(s.indexOf(m)<0)s.push(m);});return s;})()');
    ok(ord.length>=2, 'alimentazione: la fase bulk ha più pasti');
    /* nuova banca alimenti: due fonti, due macro categorie, nomi storici intatti */
    ok(w.eval('FOOD.length')>4000 && w.eval('FOOD.every(function(f){return (f.tipo==="S"||f.tipo==="R"||f.tipo==="I")&&(f.fonte==="CH"||f.fonte==="FR"||f.fonte==="IN")&&f.nome&&f.per100&&f.per100.kcal!=null;})'), 'banca alimenti: oltre 4000 voci, ognuna con tipo (semplice/ricetta), fonte ed energia');
    ok(w.eval('new Set(FOOD.map(function(f){return f.nome;})).size===FOOD.length'), 'banca alimenti: nessun nome doppio (il nome è la chiave dei piani salvati)');
    ok(['Fiocchi di avena','Banana, cruda','Acciuga sott\'olio, sgocciolata','Tacchino, petto, scaloppina o sminuzzato, crudo','Burro di arachidi'].every(n=>w.eval('!!FOODBYNAME['+JSON.stringify(n)+'] && FOODBYNAME['+JSON.stringify(n)+'].fonte==="CH"')), 'banca alimenti: i nomi della banca precedente ci sono ancora, identici (sono le chiavi dei piani salvati)');
    ok(w.eval('FOODBYNAME["Banana, cruda"].tipo')==='S' && w.eval('FOODBYNAME["Pollo, petto senza pelle, crudo"].tipo')==='S' && w.eval('FOODBYNAME["Lenticchie, intere, secche"].tipo')==='S'
       && w.eval('FOOD.filter(function(f){return /^(Pollo|Lenticchie|Riso|Patat).*\\bcott[oae]\\b/.test(f.nome);}).length')>5 && w.eval('FOOD.filter(function(f){return /^(Pollo|Lenticchie|Riso|Patat).*\\bcott[oae]\\b/.test(f.nome);}).every(function(f){return f.tipo==="R";})'), 'banca alimenti: il crudo è «semplice»; pollo, riso, patate e lenticchie cotti sono «ricette»');
    ok(w.eval('FOODBYNAME["Prosciutto cotto di coscia"].tipo')==='S', 'banca alimenti: un salume che si compra già cotto resta «semplice»');
    { const wp=w.eval('(function(){var f=FOODBYNAME["Whey Protein PBN"];return f?{c:f.categoria,t:f.tipo,k:f.per100.kcal,p:f.per100.proteine,g:f.per100.grassi,s:f.per100.saturi,z:f.per100.zuccheri,zz:f.per100.zucch,fi:f.per100.fibre,na:f.per100.sodio}:null;})()');
      ok(wp && wp.c==='Integratori/Proteine in polvere' && wp.t==='I' && wp.k===396 && wp.p===78 && wp.g===5.9 && wp.s===3.6 && wp.z===7.3 && wp.zz===6 && wp.fi===1 && wp.na===160,
        'banca alimenti: Whey Protein PBN nella categoria Integratori, valori per 100 g dall\'etichetta (sale 0,4 g = sodio 160 mg)');
      ok(w.eval('FOOD.filter(function(f){return foodMatch(f,"integratori");}).some(function(f){return f.nome==="Whey Protein PBN";})'), 'banca alimenti: cercando «integratori» si trova la whey'); }
    { w.eval('openFoodPicker("bulk",0)');
      const nTutti=d.querySelector('#modal h3 .pill').textContent;
      d.querySelector('#modal [data-fptipo="R"]').click();
      ok(d.querySelector('#modal h3 .pill').textContent!==nTutti && w.eval('fpTipo')==='R' && [...d.querySelectorAll('#modal .fp-row')].every(tr=>w.eval('FOODBYNAME['+JSON.stringify(tr.dataset.nome)+'].tipo')==='R'), 'selettore alimenti: il filtro «Ricette» mostra solo ricette');
      d.querySelector('#modal [data-fptipo="S"]').click();
      ok([...d.querySelectorAll('#modal .fp-row')].length>0 && [...d.querySelectorAll('#modal .fp-row')].every(tr=>w.eval('FOODBYNAME['+JSON.stringify(tr.dataset.nome)+'].tipo')==='S'), 'selettore alimenti: il filtro «Alimenti semplici» mostra solo quelli');
      d.querySelector('#modal [data-fptipo="I"]').click();
      ok([...new Set([...d.querySelectorAll('#modal .fp-row')].map(tr=>tr.dataset.nome))].join('|')==='Whey Protein PBN' && d.querySelector('#modal .fp-row .fp-ric') && w.eval('foodTipo(FOODBYNAME["Whey Protein PBN"])')==='I', 'selettore alimenti: terza macro categoria «Integratori» con la whey (e il bollino «integratore»; la whey del piano compare anche fra i recenti)');
      w.eval('fpTipo=""; closeModal(); showTab("alimentazione")');
      ok(d.querySelector('#panel-alimentazione .pag__main').getAttribute('data-titolo') === 'Piano alimentare' && d.querySelector('#panel-alimentazione .pag__side').getAttribute('data-titolo') === 'Sintesi del piano',
        'colonne: ogni colonna ha il suo titolo fisso in cima');
      ok(w.eval('Object.keys(TITOLI_PAG).every(function(k){ return RENDERERS[k]; })'), 'colonne: titoli definiti solo per tab che esistono');
      w.eval('fpTipo=""; closeModal(); renderAlimentazione();'); }
    ok(d.querySelector('#panel-alimentazione [data-mealup]')===null && d.querySelectorAll('#panel-alimentazione tr[data-mealrow] .drag-h').length===ord.length, 'alimentazione: niente frecce ▲▼, ogni pasto ha il manico per trascinarlo');
    ok(w.eval('trascinaPasto("bulk", '+JSON.stringify(ord[0])+', '+JSON.stringify(ord[1])+', true)')===true, 'alimentazione: trascina il primo pasto sotto il secondo');
    const ord2=w.eval('(function(){var s=[];(DOC.alimentazione.bulk||[]).forEach(function(r){var m=((r.pasto||"").trim())||"Senza pasto";if(s.indexOf(m)<0)s.push(m);});return s;})()');
    ok(ord2[0]===ord[1] && ord2[1]===ord[0], 'alimentazione: riordino pasti per trascinamento (il primo va sotto il secondo, coi suoi alimenti)');
    ok(w.eval('trascinaPasto("bulk", '+JSON.stringify(ord[0])+', '+JSON.stringify(ord[0])+', true)')===false, 'alimentazione: rilasciare un pasto su sé stesso non cambia nulla');
    w.eval('trascinaPasto("bulk", '+JSON.stringify(ord[0])+', '+JSON.stringify(ord[1])+', false);');
    const ordine = () => w.eval('(function(){var s=[];DOC.alimentazione.bulk.forEach(function(r){var m=((r.pasto||"").trim())||"Senza pasto";if(s.indexOf(m)<0)s.push(m);});return s.join("|");})()');
    ok(ordine()===ord.join('|'), 'alimentazione: riportato sopra, l\'ordine torna quello di partenza');
    { const n=w.eval('DOC.alimentazione.bulk.length');
      w.eval('window.__P0='+JSON.stringify(ord[0])+'; window.__P1='+JSON.stringify(ord[1])+'; window.__i0=DOC.alimentazione.bulk.findIndex(function(r){return (r.pasto||"")===window.__P0;}); window.__el=DOC.alimentazione.bulk[window.__i0];');
      ok(w.eval('trascinaAlimento("bulk", window.__i0, window.__P1, true)')===true && w.eval('DOC.alimentazione.bulk.length')===n && w.eval('window.__el.pasto===window.__P1'), 'alimentazione: un alimento trascinato sulla barra di un altro pasto cambia pasto (nessuna riga persa)');
      w.eval('trascinaAlimento("bulk", DOC.alimentazione.bulk.indexOf(window.__el), DOC.alimentazione.bulk.findIndex(function(r){return (r.pasto||"")===window.__P0;}), false)');
      ok(w.eval('window.__el.pasto===window.__P0 && DOC.alimentazione.bulk.find(function(r){return (r.pasto||"")===window.__P0;})===window.__el') && w.eval('DOC.alimentazione.bulk.length')===n && ordine()===ord.join('|'), 'alimentazione: trascinato sopra un alimento del pasto di partenza torna al suo posto'); } }
  { const nome=w.eval('(DOC.alimentazione.bulk.find(function(r){return r.alimento;})||{}).alimento');
    ok(typeof nome==='string' && nome.length>0, 'alimentazione: un alimento del piano per testare i preferiti');
    w.eval('foodToggleFav('+JSON.stringify(nome)+');');
    ok(w.eval('foodIsFav('+JSON.stringify(nome)+')')===true && w.eval('DOC.alimentazione.fav.indexOf('+JSON.stringify(nome)+')>=0'), 'alimenti preferiti: la stellina aggiunge (DOC.alimentazione.fav)');
    w.eval('openFoodPicker("bulk", 0);');
    ok(d.getElementById('modal').innerHTML.includes('Preferiti') && d.getElementById('modal').innerHTML.includes('Recenti'), 'food picker: gruppi Preferiti e Recenti in cima');
    { const fq=d.getElementById('fp-q'); fq.value='riso secco'; fq.dispatchEvent(new w.Event('input',{bubbles:true})); }
    ok([...d.querySelectorAll('#modal .fp-row')].length>0, 'food picker: ricerca a parole trova risultati');
    w.eval('closeModal(); foodToggleFav('+JSON.stringify(nome)+');'); }
  /* ── 2026-11-13 — Stampa dieta: STESSO motore a blocchi del Report, a schermo intero ── */
  w.eval('DOC.dati_utente.faseAlim="bulk"; renderAlimentazione();');
  ok(d.querySelector('#panel-alimentazione #dieta-pdf-btn') && d.getElementById('dieta-pdf-btn').getAttribute('onclick')==='apriStampaDieta()', 'alimentazione: bottone «Stampa dieta» apre l\'editor');
  d.getElementById('dieta-pdf-btn').click();
  ok(!d.getElementById('dieta-overlay').classList.contains('hidden') && w.eval('repCtx.pre')==='dre', 'stampa dieta: si apre a schermo intero (dre = contesto della dieta)');
  { const sorg=d.getElementById('dre-sorgente');
    ok(sorg.firstElementChild.getAttribute('data-blocco')==='intro' && sorg.lastElementChild.getAttribute('data-blocco')==='totale', 'stampa dieta: blocco intro fisso in cima, totale fisso in fondo');
    ok(sorg.querySelectorAll('[data-blocco]').length>2, 'stampa dieta: un blocco per ogni pasto del piano');
    const pasto=d.querySelector('#dre-sorgente [data-blocco]:not([data-blocco="intro"]):not([data-blocco="totale"])');
    ok(pasto.querySelector('.sec .pill').textContent.includes('kcal'), 'stampa dieta: ogni pasto mostra le sue kcal nel titolo');
    ok(sorg.querySelector('[data-blocco="totale"] .cards'), 'stampa dieta: il totale giornaliero è una scheda di valori, non più una riga di tabella'); }
  ok(d.querySelector('#dre-pagine .pg') && d.querySelector('#dre-pagine').classList.contains('orizzontale'), 'stampa dieta: fogli dell\'anteprima in A4 orizzontale');
  { const pastoK=w.eval('DOC.alimentazione.stampa.bulk.ordine[0]');
    w.eval('document.querySelector(\'#dre-lista [data-selblocco="'+pastoK+'"] [data-rep]\').click()');
    ok(w.eval('DOC.alimentazione.stampa.bulk['+JSON.stringify(pastoK)+']')===false && !d.querySelector('#dre-sorgente [data-blocco="'+pastoK+'"]'), 'stampa dieta: nascondere un pasto lo toglie dal documento (si salva per fase)');
    w.eval('document.querySelector(\'#dre-lista [data-selblocco="'+pastoK+'"] [data-rep]\').click()'); }
  { const ordinePrima=w.eval('DOC.alimentazione.stampa.bulk.ordine.slice()');
    w.eval('repSposta(DOC.alimentazione.stampa.bulk, repUltimo.ordine[1], repUltimo.ordine[0], false)');
    ok(w.eval('DOC.alimentazione.stampa.bulk.ordine[0]')===ordinePrima[1], 'stampa dieta: i pasti si trascinano per riordinarli (stesso meccanismo del Report)');
    ok(w.eval('repCtx.pre')==='dre', 'stampa dieta: dopo aver trascinato un pasto il motore resta sulla dieta (non scivola sul Report)'); }
  /* ── 2026-11-13 — regressione: «✕ Togli riga» (dentro «✎ Modifica testo») chiamava renderReport()
     invece di repCtx.render(), facendo scivolare il motore condiviso sul Report: dopo un solo uso
     qualunque altra interazione nell'editor della dieta (scegliere un blocco, trascinare…) andava
     a vuoto, perché repCtx restava puntato sul Report. Bug segnalato da Marco. ── */
  { const k=w.eval('DOC.alimentazione.stampa.bulk.ordine[0]');
    w.eval('document.querySelector(\'#dre-pagine [data-blocco="'+k+'"]\').click()');
    w.eval('document.getElementById("dre-modifica").click()');
    const righePrima=d.querySelectorAll('#dre-pagine [data-blocco="'+k+'"] tbody tr').length;
    w.eval(`(function(){
      var tr=document.querySelector('#dre-pagine [data-blocco="${k}"] tbody tr');
      var range=document.createRange(); range.selectNodeContents(tr.querySelector('td'));
      var sel=window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
    })()`);
    w.eval('document.querySelector(\'[data-repop="riga-via"]\').click()');
    ok(w.eval('repCtx.pre')==='dre', 'stampa dieta: «✕ Togli riga» non fa più scivolare il motore sul Report');
    ok(d.querySelectorAll('#dre-pagine [data-blocco="'+k+'"] tbody tr').length===righePrima-1, 'stampa dieta: «✕ Togli riga» toglie davvero la riga dall\'anteprima');
    w.eval('document.getElementById("dre-fine").click()');
    const pastoAltro=w.eval('DOC.alimentazione.stampa.bulk.ordine[1]');
    w.eval('document.querySelector(\'#dre-pagine [data-blocco="'+pastoAltro+'"]\').click()');
    ok(w.eval('repSel.blocco')===pastoAltro, 'stampa dieta: dopo «✕ Togli riga» l\'editor resta vivo (si può ancora scegliere un altro blocco)'); }
  d.getElementById('dieta-ov-chiudi').click();
  ok(d.getElementById('dieta-overlay').classList.contains('hidden') && d.getElementById('panel-dieta').innerHTML==='', 'stampa dieta: «← Chiudi» nasconde l\'editor e libera la pagina');
  /* ── 2026-11-13 — regressione: nome pasto con spazio (es. «Primo Spuntino») non deve mandare in crash
     l'anteprima (DOMTokenList.add() rifiuta gli spazi in una classe CSS: bug segnalato da Marco) ── */
  { const primaRiga=w.eval('DOC.alimentazione.bulk.find(function(r){return r.alimento;})');
    const pastoOriginale=primaRiga.pasto;
    w.eval('DOC.alimentazione.bulk.find(function(r){return r.alimento;}).pasto="Primo Spuntino";');
    let crashato=false;
    try{ w.eval('renderAlimentazione(); document.getElementById("dieta-pdf-btn").click();'); }
    catch(e){ crashato=true; }
    ok(!crashato && !d.getElementById('dieta-overlay').classList.contains('hidden'), 'stampa dieta: un pasto chiamato «Primo Spuntino» (con spazio) non manda in crash l\'anteprima');
    ok(d.querySelector('#dre-sorgente [data-blocco="Primo Spuntino"]')!==null, 'stampa dieta: il blocco del pasto con lo spazio nel nome resta identificabile (data-blocco)');
    d.getElementById('dieta-ov-chiudi').click();
    w.eval('DOC.alimentazione.bulk.find(function(r){return r.alimento && r.pasto==="Primo Spuntino";}).pasto='+JSON.stringify(pastoOriginale)+'; renderAlimentazione();'); }
  { const land=w.eval('(function(){var p=imagesToPdf([{bytes:new Uint8Array([0,1,2]),w:8,h:8}], true); return Array.from(p).map(function(c){return String.fromCharCode(c);}).join("");})()');
    const port=w.eval('(function(){var p=imagesToPdf([{bytes:new Uint8Array([0,1,2]),w:8,h:8}]); return Array.from(p).map(function(c){return String.fromCharCode(c);}).join("");})()');
    ok(land.includes('841.8898 595.2756'), 'imagesToPdf(landscape): MediaBox A4 orizzontale (841.8898 × 595.2756)');
    ok(port.includes('595.2756 841.8898'), 'imagesToPdf(default): MediaBox A4 verticale invariato (Report)'); }
  w.eval('showTab("report")');
  ok(d.getElementById('panel-report').innerHTML.includes('Dieta × allenamento'), 'report con la sezione Dieta × allenamento');
  /* il Report include la sezione Cardio (il template ha 75 sedute) + la casella sezione */
  ok(d.querySelector('#panel-report .rep-doc').innerHTML.includes('Cardio · attività e carico interno'), 'report: sezione Cardio (attività + sRPE) presente');
  ok(d.querySelector('#panel-report [data-rep="cardio"]') !== null, 'report: casella sezione Cardio nei toggle');
  /* riordino sezioni del report (richiesta Marco): ordine di default + frecce + applicazione + handler */
  let repDoc = d.querySelector('#panel-report .rep-doc').innerHTML;
  ok(repDoc.indexOf('composizione corporea') > 0 && repDoc.indexOf('Note del coach') > repDoc.indexOf('composizione corporea'), 'report: ordine di default (Profilo prima di Note)');
  ok(d.querySelector('#panel-report [data-repmove]') !== null, 'report: frecce di riordino ▲▼ presenti');
  w.eval('DOC.dati_utente.report.ordine=["note","profilo","riepilogo","scheda","andamento","progressione","record","alimentazione","analisi"]; renderReport();');
  repDoc = d.querySelector('#panel-report .rep-doc').innerHTML;
  ok(repDoc.indexOf('Note del coach') < repDoc.indexOf('composizione corporea'), 'report: ordine personalizzato applicato (Note prima di Profilo)');
  d.querySelector('#panel-report [data-repmove="profilo"][data-dir="-1"]').click(); await settle(10);  /* il riordino è asincrono: prima controlla se il report era ritoccato a mano */
  ok(w.eval('DOC.dati_utente.report.ordine[0]') === 'profilo', 'report: freccia ▲ riporta Profilo in cima (handler + persistenza)');
  repDoc = d.querySelector('#panel-report .rep-doc').innerHTML;
  ok(repDoc.indexOf('composizione corporea') < repDoc.indexOf('Note del coach'), 'report: render coerente dopo lo spostamento');
  w.eval('delete DOC.dati_utente.report.ordine; renderReport();'); /* ripristina il default per i test seguenti */
  /* v1.0.72: lo snapshot include storico_rpe anche dei profili NON attivi (fix backup) + getProfileData (fix lint) */
  const snapFix = await w.eval(SNAP_BK);
  ok(Array.isArray(snapFix.profiles['wander'].storico_rpe) && snapFix.profiles['wander'].storico_rpe.length === 1, 'snapshot: storico_rpe del profilo non attivo incluso (fix)');
  ok((await w.eval('getProfileData("wander")')).dati_utente.nome === 'Wander', 'getProfileData legge i parametri di un profilo non attivo (fix lint)');
  ok(snapFix.profiles['template'].fotoFiles === undefined, 'backup: le immagini non stanno nella fotografia dei dati (viaggiano come file a parte nel .tmsb)');
  /* 2026-08-19 — ▦ COLONNE della scheda Pesi: 12 colonne sono troppe su schermi
     piccoli. Si nascondono solo visivamente: i valori restano calcolati e salvati. */
  w.eval('showTab("allenamento")');
  ok(d.getElementById('btn-colonne') !== null, 'Pesi: bottone ▦ Colonne nella barra');
  { const tab = () => d.querySelector('#panel-allenamento table');
    ok(tab().querySelectorAll('th.col-rm').length === 2 && tab().querySelector('th.col-dtl') !== null, 'Pesi: 1RM/%1RM e Δ TL set marcate come colonne facoltative');
    ok(!/hide-rm/.test(tab().className) && !/hide-note/.test(tab().className), 'Pesi: di default si vedono tutte le colonne (come prima)');
    w.eval('colonnePesi().rm=false; colonnePesi().dtl=false; renderAllenamento();');
    ok(/hide-rm/.test(tab().className) && /hide-dtl/.test(tab().className), 'Pesi: le colonne deselezionate spariscono dalla tabella');
    ok(w.getComputedStyle(tab().querySelector('th.col-rm')).display === 'none', 'Pesi: 1RM davvero non visibile (regola CSS applicata)');
    /* il dato NON si perde: la cella c'è ancora e il TL resta calcolato */
    ok(tab().querySelector('td.col-rm') !== null && tab().querySelector('td.col-tl').textContent.trim() !== '', 'Pesi: nascondere è solo visivo — i valori restano nella tabella e nei calcoli');
    ok(w.eval('JSON.parse(JSON.stringify(docProfileData())).dati_utente.colonnePesi.rm') === false, 'Pesi: la scelta delle colonne si salva nel profilo (ogni atleta la sua)');
    w.eval('COLONNE_PESI.forEach(c=>colonnePesi()[c.k]=true); renderAllenamento();');
    ok(!/hide-/.test(tab().className.replace('hide-rir', '')), 'Pesi: «Mostra tutte» riporta la tabella completa'); }
  /* v1.0.70: bottone Rinomina profilo (P1) e Zwieback disambiguato (P11) */
  w.eval('showTab("profilo")');
  /* v1.0.75: bottoni di scambio nella riga di ogni profilo, visibili a tendina chiusa */
  w.eval('profOpen = null; renderProfilo()');
  ok(d.querySelectorAll('#panel-profilo [data-pexs]').length === 0 && d.querySelectorAll('#panel-profilo [data-prin]').length === 0, 'niente più pulsanti di scambio della scheda nella riga dei profili (la scheda è collegata al telefono)');
  ok(d.getElementById('prof-exscheda') === null && d.getElementById('prof-rientro') === null, 'bottoni scambio globali rimossi dal fondo pagina');
  ok(d.getElementById('prof-backup') !== null && d.getElementById('panel-profilo').innerHTML.includes('tutti i profili'), 'backup di tutti i profili resta in fondo pagina');
  w.eval('profOpen = activeProfile; renderProfilo()');
  ok(d.querySelector('#panel-profilo [data-pren]') !== null, 'bottone "Rinomina" nel pannello profilo (P1)');
  ok(w.eval('!!FOODBYNAME["Zwieback"] && !!FOODBYNAME["Zwieback (Fette biscottate integrali)"]'), 'Zwieback disambiguato nella banca alimenti (P11)');
  /* v1.0.70: vecchio checkUpdate web rimosso (P3) */
  ok(w.eval('typeof checkUpdate') === 'undefined' && w.eval('typeof UPDATE_URL') === 'undefined' && d.getElementById('update-banner') === null, 'checkUpdate/UPDATE_URL/banner web rimossi (P3)');
  /* sottocategorie (v1.0.63) sul catalogo reale */
  ok(w.eval('sottoOf(esLookup("Panca piana con bilanciere - presa media"))') === 'Panca / Distensioni', 'sottocategoria derivata: Panca / Distensioni');
  ok(w.eval('sottoOf(esLookup("Affondi / Split squat"))') === 'Affondi', 'sottocategoria derivata: Affondi');
  ok(w.eval('sottoOf({nome:"X", sotto:" Mia categoria "})') === 'Mia categoria', 'override manuale della sottocategoria');
  ok(w.eval('sottoOf({nome:"Boh", categoria:"stretching"})') === 'Allungamento', 'fallback dalla categoria del database');
  w.eval('showTab("esercizi")');
  ok(d.getElementById('panel-esercizi').innerHTML.indexOf('▸') >= 0, 'catalogo raggruppato con intestazioni di sottocategoria');
  /* v1.0.66: sottocategorie a tendina (chiuse di default, click apre) */
  ok(d.querySelector('#panel-esercizi .pag__main').innerHTML.indexOf('Panca piana con bilanciere - presa media') < 0, 'tendine chiuse di default (esercizi nascosti nella tabella del catalogo)');
  w.eval('(function(){ const e=esLookup("Panca piana con bilanciere - presa media"); exSottoAperte[(e.macro||e.gruppo)+"::"+sottoOf(e)]=true; renderEsercizi(); })()');
  ok(d.getElementById('panel-esercizi').innerHTML.indexOf('Panca piana con bilanciere - presa media') >= 0, 'click sulla tendina mostra gli esercizi della famiglia');
  /* fix ricerca Esercizi: la ricostruzione ad ogni tasto ripristina il cursore (niente testo «al contrario») */
  w.eval('exFilt=""; renderEsercizi();');
  { const s=d.getElementById('ex-s'); s.value='squat'; try{ s.setSelectionRange(5,5); }catch(e){} s.dispatchEvent(new w.Event('input',{bubbles:true})); }
  ok(w.eval('exFilt')==='squat', 'ricerca Esercizi: filtro aggiornato dall\'input');
  { const s=d.getElementById('ex-s'); ok(d.activeElement===s && s.selectionStart===5, 'ricerca Esercizi: cursore ripristinato in coda (no testo invertito)'); }
  /* ricerca «a parole»: tutte le parole presenti, anche non contigue */
  w.eval('exFilt="panca piana bilanciere"; renderEsercizi();');
  ok(d.getElementById('panel-esercizi').innerHTML.includes('Panca piana con bilanciere'), 'ricerca Esercizi: match a parole (panca piana bilanciere → Panca piana con bilanciere)');
  /* ricerca anche col nome INGLESE: capita di ricordare un esercizio in inglese.
     I risultati restano in italiano — l'inglese serve solo a trovarli. */
  { const trovaPanca = q => w.eval('DOC.esercizi.some(function(e){return e.nome==="Panca piana con bilanciere - presa media" && exMatch(e,' + JSON.stringify(q) + ');})');
    ok(trovaPanca('bench press'), 'ricerca EN: «bench press» trova la panca piana col bilanciere');
    ok(trovaPanca('barbell bench'), 'ricerca EN: «barbell bench» la trova (nome inglese del catalogo)');
    ok(trovaPanca('flat bench'), 'ricerca EN: «flat bench» la trova via sinonimo flat→piana (il catalogo inglese non dice «flat»)');
    ok(w.eval('DOC.esercizi.some(function(e){return e.nome==="Stacco rumeno" && exMatch(e,"romanian deadlift");})'),
       'ricerca EN: «romanian deadlift» trova «Stacco rumeno»');
    ok(!trovaPanca('bench squat'), 'ricerca EN: servono TUTTE le parole (bench squat non la trova)');
    /* nessuna regressione sull\'italiano: stesso numero di risultati di prima */
    ok(w.eval('DOC.esercizi.filter(function(e){return exMatch(e,"panca piana bilanciere");}).length') === 3,
       'ricerca IT: «panca piana bilanciere» resta sui suoi 3 risultati (i sinonimi non allargano l\'italiano)');
    w.eval('exFilt="bench press"; renderEsercizi();');
    const h = d.getElementById('panel-esercizi').innerHTML;
    ok(h.includes('Panca piana con bilanciere') && !h.includes('Barbell Bench Press'),
       'ricerca EN: in elenco compare il nome ITALIANO, non quello inglese'); }
  w.eval('exFilt=""; renderEsercizi();');
  /* ── editor esercizio: aggiorna invece di sostituire, muscoli a chip, tipo da elenco,
        fattore con limiti, duplica ── */
  { const N = 'Panca piana con bilanciere - presa media';
    const prima = JSON.parse(w.eval('JSON.stringify(esLookup(' + JSON.stringify(N) + '))'));
    w.eval('exEdit(' + JSON.stringify(N) + ')');
    ok(d.getElementById('ex-tipo') && d.getElementById('ex-tipo').tagName === 'SELECT' &&
       [...d.querySelectorAll('#ex-tipo option')].some(o => o.value === 'Multi-articolare') && d.getElementById('ex-tipo').value === 'Multi-articolare',
       'editor: Tipo è un elenco, con il valore attuale selezionato');
    ok(d.querySelectorAll('#ex-muscoli .mchip').length === 17 && d.querySelector('#ex-muscoli .mchip.is-p[data-m="pettorali"]') !== null &&
       d.querySelector('#ex-muscoli .mchip.is-s[data-m="tricipiti"]') !== null,
       'editor: 17 chip dei muscoli, con primari e secondari dell\'esercizio già segnati');
    ok(d.getElementById('ex-target') === null && d.getElementById('ex-target-anteprima').textContent.includes('Pettorali'),
       'editor: via il target a testo libero, al suo posto l\'anteprima derivata dai muscoli');
    ok(d.getElementById('ex-sotto').getAttribute('list') === 'ex-sotto-list' && d.querySelectorAll('#ex-sotto-list option').length > 5,
       'editor: la sottocategoria propone quelle esistenti mentre si digita');
    ok(d.getElementById('ex-dup') !== null, 'editor: c\'è il pulsante ⧉ Duplica');
    /* Salva senza toccare nulla: NON deve perdere i campi che il form non mostra */
    d.getElementById('ex-ok').click();
    const dopo = JSON.parse(w.eval('JSON.stringify(esLookup(' + JSON.stringify(N) + '))'));
    const persi = Object.keys(prima).filter(k => !(k in dopo));
    ok(persi.length === 0, 'editor: Salva senza modifiche NON perde nessun campo (prima si perdevano: ' + ['istruzioni', 'livello', 'categoria', 'muscoli…'].join(', ') + ')');
    ok(JSON.stringify(dopo.muscoli_primari) === JSON.stringify(prima.muscoli_primari) && JSON.stringify(dopo.muscoli_secondari) === JSON.stringify(prima.muscoli_secondari) &&
       JSON.stringify(dopo.istruzioni) === JSON.stringify(prima.istruzioni),
       'editor: muscoli e istruzioni identici a prima del salvataggio');
    ok(w.eval('JSON.stringify(quoteGruppi(' + JSON.stringify(N) + '))') === '{"Pettorali":1,"Spalle":0.5,"Braccia":0.5}',
       'editor: il conteggio del Bilanciamento resta intatto dopo un salvataggio');
    /* chip a tre stati: primario → secondario → nessuno */
    w.eval('exEdit(' + JSON.stringify(N) + ')');
    const chip = d.querySelector('#ex-muscoli .mchip[data-m="pettorali"]');
    chip.click(); ok(chip.classList.contains('is-s') && !chip.classList.contains('is-p'), 'chip muscolo: primario → secondario');
    chip.click(); ok(!chip.classList.contains('is-s') && !chip.classList.contains('is-p'), 'chip muscolo: secondario → nessuno');
    chip.click(); ok(chip.classList.contains('is-p'), 'chip muscolo: nessuno → primario');
    w.eval('closeModal()');
    /* validazioni: niente primario, fattore fuori limite */
    w.eval('exEdit("")');
    d.getElementById('ex-nome').value = 'Prova senza muscoli';
    d.getElementById('ex-ok').click();
    ok(!d.getElementById('ex-err').hidden && d.getElementById('ex-err').textContent.includes('primario') &&
       !w.eval('DOC.esercizi.some(function(e){return e.nome==="Prova senza muscoli";})'),
       'editor: senza un muscolo primario NON salva e lo dice nel form (niente alert)');
    d.querySelector('#ex-muscoli .mchip[data-m="bicipiti"]').click();
    d.getElementById('ex-fatt').value = '15';
    d.getElementById('ex-ok').click();
    ok(!d.getElementById('ex-err').hidden && d.getElementById('ex-err').textContent.includes('Fattore') &&
       !w.eval('DOC.esercizi.some(function(e){return e.nome==="Prova senza muscoli";})'),
       'editor: fattore 15 rifiutato (limite 0–2): un errore di battitura non gonfia il TL per sempre');
    d.getElementById('ex-fatt').value = '0.7';
    d.getElementById('ex-ok').click();
    const nuovo = JSON.parse(w.eval('JSON.stringify(esLookup("Prova senza muscoli")||null)'));
    ok(nuovo && nuovo.custom === true && JSON.stringify(nuovo.muscoli_primari) === '["bicipiti"]' && nuovo.target === 'Bicipiti' && nuovo.fattore === 0.7,
       'editor: esercizio nuovo salvato con muscoli, target derivato, fattore e custom:true');
    /* duplica: copia integrale, originale intatto */
    const nPrima = w.eval('DOC.esercizi.length');
    w.eval('exEdit(' + JSON.stringify(N) + ',{duplica:true})');
    ok(d.querySelector('#modal h3').textContent.includes('Duplica') && d.getElementById('ex-nome').value === N + ' (copia)' &&
       d.querySelector('#ex-muscoli .mchip.is-p[data-m="pettorali"]') !== null,
       'duplica: editor in modalità nuovo, nome «… (copia)», muscoli già copiati');
    d.getElementById('ex-nome').value = 'Panca piana con bilanciere - presa mediissima';
    d.getElementById('ex-ok').click();
    const copia = JSON.parse(w.eval('JSON.stringify(esLookup("Panca piana con bilanciere - presa mediissima")||null)'));
    ok(copia && copia.custom === true && JSON.stringify(copia.muscoli_secondari) === JSON.stringify(prima.muscoli_secondari) &&
       JSON.stringify(copia.istruzioni) === JSON.stringify(prima.istruzioni) && w.eval('DOC.esercizi.length') === nPrima + 1,
       'duplica: la copia porta con sé muscoli e istruzioni ed è un esercizio in più');
    ok(JSON.stringify(w.eval('JSON.stringify(esLookup(' + JSON.stringify(N) + '))')) === JSON.stringify(JSON.stringify(dopo)),
       'duplica: l\'originale è rimasto identico');
    /* eliminazione con conferma in stile app */
    w.eval('exEdit("Prova senza muscoli")');
    d.getElementById('ex-del').click();
    ok(d.getElementById('cc-si') !== null && d.getElementById('cc-no') !== null, 'editor: Elimina chiede conferma in stile app (niente confirm() di sistema)');
    d.getElementById('cc-si').click();
    ok(!w.eval('DOC.esercizi.some(function(e){return e.nome==="Prova senza muscoli";})'), 'editor: dopo la conferma l\'esercizio è eliminato');
    w.eval('DOC.esercizi=DOC.esercizi.filter(function(e){return e.nome!=="Panca piana con bilanciere - presa mediissima";}); rebuildEs(); renderEsercizi();');
  }
  /* enhancement: selettore esercizio in Allenamento = barra di ricerca + lista (niente più <select>) */
  w.eval('showTab("allenamento")');
  ok(d.querySelector('#panel-allenamento .ex-pick') !== null && d.querySelector('#panel-allenamento select.ex-sel') === null, 'Allenamento: cella esercizio è un pulsante picker (via il menù a tendina)');
  w.eval('window.__pick=null; pickExercise("", function(n){ window.__pick=n; });');
  ok(d.getElementById('exp-q') !== null && d.querySelectorAll('#exp-list .exp-it').length > 50, 'picker esercizi: barra di ricerca + lista per categoria popolata');
  const nTot = d.querySelectorAll('#exp-list .exp-it').length;
  { const q=d.getElementById('exp-q'); q.value='squat'; q.dispatchEvent(new w.Event('input',{bubbles:true})); }
  const nFilt = d.querySelectorAll('#exp-list .exp-it').length;
  ok(nFilt > 0 && nFilt < nTot, 'picker esercizi: la ricerca filtra la lista (' + nFilt + '/' + nTot + ')');
  { const q=d.getElementById('exp-q'); q.value='panca piana bilanciere'; q.dispatchEvent(new w.Event('input',{bubbles:true})); }
  ok([...d.querySelectorAll('#exp-list .exp-it')].some(b=>/Panca piana con bilanciere/i.test(b.dataset.nome)), 'picker esercizi: ricerca a parole trova «Panca piana con bilanciere» da «panca piana bilanciere»');
  d.querySelector('#exp-list .exp-it').click();
  ok(typeof w.eval('window.__pick')==='string' && w.eval('window.__pick').length>0 && d.getElementById('modal-bk').classList.contains('hidden'), 'picker esercizi: clic seleziona, richiama onPick e chiude il modale');
  /* picker: preferiti + recenti (a query vuota) e stellina che aggiunge/toglie dai preferiti */
  w.eval('pickExercise("", function(){});');
  ok(d.getElementById('exp-list').innerHTML.includes('Recenti'), 'picker: gruppo «Recenti» a query vuota (dallo storico)');
  { const star=d.querySelector('#exp-list .exp-star'), nome=star.dataset.fav; star.click();
    ok(w.eval('!!(esLookup('+JSON.stringify(nome)+')||{}).fav'), 'picker: la stellina aggiunge l\'esercizio ai preferiti (su catalogo)');
    ok(d.getElementById('exp-list').innerHTML.includes('Preferiti'), 'picker: l\'esercizio compare nel gruppo «Preferiti»');
    const on=d.querySelector('#exp-list .exp-star.on'); if(on) on.click();
    ok(!w.eval('!!(esLookup('+JSON.stringify(nome)+')||{}).fav'), 'picker: ri-cliccando la stellina si toglie dai preferiti'); }
  w.eval('closeModal()');
  /* il picker dei Pesi esclude le attività cardio (filtro e=>!isCardio(e)) */
  ok(w.eval('isCardio({macro:"Cardio"})')===true && w.eval('isCardio({categoria:"cardio"})')===true && w.eval('isCardio({macro:"Pettorali"})')===false, 'isCardio: riconosce gruppo/categoria cardio');
  w.eval('pickExercise("", function(){}, function(e){ return !isCardio(e); });');
  ok([...d.querySelectorAll('#exp-list .exp-it')].every(b=>!w.eval('isCardio(esLookup('+JSON.stringify(b.dataset.nome)+'))')), 'picker Pesi: nessuna attività cardio in lista');
  w.eval('closeModal()');
  /* ── Cardio: sRPE (Foster) + TRIMP (Banister), dati in DOC.cardio ── */
  ok(w.eval('srpeCardio({rpe:6,durata:40})')===240, 'Cardio: sRPE = RPE×min (240 AU)');
  ok(w.eval('trimpCardio({rpe:6,durata:40})')===null, 'Cardio: TRIMP nullo senza FC media');
  ok(typeof w.eval('trimpCardio({durata:40,fcMedia:140})')==='number' && w.eval('trimpCardio({durata:40,fcMedia:140})')>0, 'Cardio: TRIMP calcolato con FC media (FC max da età)');
  /* cardio più preciso: FC max/riposo dal Profilo (la max impostata ha la precedenza sulla stima) */
  ok(w.eval('(function(){ DOC.dati_utente.fcMax=190; var v=fcMaxStimata(); DOC.dati_utente.fcMax=""; return v; })()')===190, 'FC max: il valore del Profilo ha la precedenza sulla stima');
  ok(w.eval('fcMaxStimata()')===w.eval('Math.round(208-0.7*etaOf(DOC.dati_utente))'), 'FC max stimata = Tanaka(età) quando non impostata');
  { const a=w.eval('trimpCardio({durata:40,fcMedia:140})'); w.eval('DOC.dati_utente.fcRiposo=50;'); const b=w.eval('trimpCardio({durata:40,fcMedia:140})'); w.eval('DOC.dati_utente.fcRiposo="";');
    ok(typeof a==='number' && typeof b==='number' && a!==b, 'TRIMP cambia con la FC a riposo impostata nel Profilo'); }
  const _nomeProf = w.eval('(profili.find(p=>p.slug===activeProfile)||{}).nome');
  w.eval('showTab("profilo"); anagraficaModal();');
  ok(d.getElementById('m-fcrip')!==null && d.getElementById('m-fcmax')!==null, 'anagrafica: campi FC riposo e FC max presenti');
  ok(d.getElementById('m-fase')===null, 'anagrafica: fase alimentare rimossa dal Profilo (si sceglie in Alimentazione)');
  w.eval('document.getElementById("m-fcrip").value="55"; document.getElementById("m-fcmax").value="192";');
  d.getElementById('m-ok').click();
  ok(w.eval('DOC.dati_utente.fcRiposo')===55 && w.eval('DOC.dati_utente.fcMax')===192, 'anagrafica: FC riposo/max salvate nel profilo');
  /* ripristina lo stato toccato dal salvataggio anagrafica (FC + nome profilo) per i test seguenti */
  w.eval('DOC.dati_utente.fcRiposo=""; DOC.dati_utente.fcMax=""; var p=profili.find(x=>x.slug===activeProfile); if(p)p.nome='+JSON.stringify(_nomeProf)+';');
  w.eval('showTab("cardio")');
  ok(d.getElementById('panel-cardio').innerHTML.includes('sRPE') && d.getElementById('panel-cardio').innerHTML.includes('TRIMP') && d.getElementById('cardio-add')!==null, 'tab Cardio: colonne sRPE/TRIMP + bottone aggiungi');
  const nCard = w.eval('Array.isArray(DOC.cardio)?DOC.cardio.length:0');
  w.eval('cardioModal(-1)');
  w.eval('document.getElementById("c-data").value="2026-06-13"; document.getElementById("c-tipo").value="Corsa"; document.getElementById("c-min").value="40"; document.getElementById("c-rpe").value="6"; document.getElementById("c-fc").value="140";');
  d.getElementById('c-ok').click();
  ok(w.eval('DOC.cardio.length')===nCard+1, 'Cardio: nuova attività aggiunta a DOC.cardio');
  { const last=w.eval('DOC.cardio[DOC.cardio.length-1]'); ok(last.tipo==='Corsa' && last.durata===40 && last.rpe===6 && last.fcMedia===140, 'Cardio: dati attività salvati (tipo/min/rpe/FC)'); }
  ok(d.getElementById('panel-cardio').innerHTML.includes('Corsa') && d.getElementById('panel-cardio').innerHTML.includes('240'), 'Cardio: la tabella mostra l\'attività con sRPE');
  ok(Array.isArray((await w.eval(SNAP_BK)).profiles['template'].cardio) && (await w.eval(SNAP_BK)).profiles['template'].cardio.length>=1, 'Cardio: incluso nello snapshot di backup');
  /* cardio nel radar "Equilibrio volume": 2 h/sett (120 min) ≈ 12 serie-equivalenti (min÷10) */
  w.eval('DOC.cardio.push({data:"2025-01-15",tipo:"Bici",durata:120,rpe:5})');
  { const code=w.eval('(function(){var w=isoWeek(new Date("2025-01-15T12:00:00"));return schedaCode(w.anno,w.sett);})()');
    ok(w.eval('cardioMinByWeek()['+code+']')===120 && w.eval('cardioEquivSets('+code+')')===12, 'cardio nel radar: 120 min (2h) → 12 serie-equivalenti'); }
  ok(w.eval('cardioEquivSets(999999)')===0, 'cardio nel radar: settimana senza cardio → 0');
  /* import «avanzato»: file attività .TCX (namespaced) e .GPX → modale precompilato */
  const tcx='<?xml version="1.0"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Running"><Id>2026-06-13T08:00:00Z</Id><Lap><TotalTimeSeconds>1800</TotalTimeSeconds><DistanceMeters>5000</DistanceMeters><Track><Trackpoint><Time>2026-06-13T08:00:00Z</Time><AltitudeMeters>100</AltitudeMeters><HeartRateBpm><Value>150</Value></HeartRateBpm></Trackpoint><Trackpoint><Time>2026-06-13T08:30:00Z</Time><AltitudeMeters>160</AltitudeMeters><HeartRateBpm><Value>170</Value></HeartRateBpm></Trackpoint></Track></Lap></Activity></Activities></TrainingCenterDatabase>';
  w.eval('window.__tcx='+JSON.stringify(tcx));
  { const p=w.eval('parseAttivitaCardio(window.__tcx)'); ok(p&&p.tipo==='Corsa'&&p.durata===30&&p.fcMedia===160&&p.fcPicco===170&&p.fcMax===''&&p.distanza===5&&p.quota===60, 'import TCX: tipo/durata/FC media/FC max/distanza/D+ estratti'); }
  const gpx='<?xml version="1.0"?><gpx><trk><type>cycling</type><trkseg><trkpt lat="45.00" lon="9.00"><time>2026-06-13T08:00:00Z</time><extensions><gpxtpx:hr xmlns:gpxtpx="u">120</gpxtpx:hr></extensions></trkpt><trkpt lat="45.00" lon="9.00"><time>2026-06-13T08:20:00Z</time><extensions><gpxtpx:hr xmlns:gpxtpx="u">140</gpxtpx:hr></extensions></trkpt></trkseg></trk></gpx>';
  w.eval('window.__gpx='+JSON.stringify(gpx));
  { const g=w.eval('parseAttivitaCardio(window.__gpx)'); ok(g&&g.tipo==='Bici'&&g.durata===20&&g.fcMedia===130&&g.fcPicco===140&&g.fcMax==='', 'import GPX: tipo/durata/FC dalla traccia hr'); }
  ok(w.eval('parseAttivitaCardio("<x>non valido</x>")')===null, 'import: file non-attività → null (errore chiaro all\'utente)');
  /* import .FIT (binario Garmin): costruisco un mini file FIT con un messaggio «session» */
  {
    const u32=v=>[v&0xFF,(v>>>8)&0xFF,(v>>>16)&0xFF,(v>>>24)&0xFF], u16=v=>[v&0xFF,(v>>>8)&0xFF];
    const fitTs=Math.floor(Date.parse('2026-06-12T08:00:00Z')/1000)-631065600;
    const def=[0x40,0x00,0x00,0x12,0x00,0x07, 8,4,0x86, 9,4,0x86, 16,1,0x02, 17,1,0x02, 22,2,0x84, 5,1,0x00, 2,4,0x86];
    const data=[0x00].concat(u32(2400*1000)).concat(u32(8000*100)).concat([150,170]).concat(u16(60)).concat([1]).concat(u32(fitTs));
    const body=def.concat(data);
    const header=[12,0x10,0,0].concat(u32(body.length)).concat([0x2E,0x46,0x49,0x54]);
    dom.window.__fit=new Uint8Array(header.concat(body).concat([0,0]));
    const p=w.eval('parseFIT(window.__fit)');
    ok(p && p.tipo==='Corsa' && p.durata===40 && p.distanza===8 && p.fcMedia===150 && p.fcPicco===170 && p.fcMax==='' && p.quota===60 && p.data==='2026-06-12', 'import FIT: messaggio session estratto (durata/distanza/FC/D+/sport/data)');
  }
  ok(w.eval('parseFIT(new Uint8Array([1,2,3]))')===null, 'import FIT: file non valido → null');
  w.eval('showTab("cardio")');
  ok(d.getElementById('cardio-imp')!==null, 'tab Cardio: input per importare .tcx/.gpx');
  w.eval('cardioModal(-1, parseAttivitaCardio(window.__tcx))');
  ok(d.getElementById('c-tipo').value==='Corsa' && +d.getElementById('c-min').value===30 && +d.getElementById('c-fc').value===160 && d.getElementById('c-fcmax').value==='' && d.getElementById('modal').textContent.includes('170'), 'import: modale precompilato coi dati del file (RPE da aggiungere; il picco è mostrato, non usato come FC max)');
  w.eval('closeModal()');
  /* sport con metadati: guidano campi del modale e ritmo (passo/velocità) */
  ok(w.eval('sportInfo("Corsa").dist')===true && w.eval('sportInfo("Corsa").ritmo')==='passo' && w.eval('sportInfo("Corsa").quota')===true, 'sport Corsa: distanza + passo + dislivello');
  ok(w.eval('sportInfo("HIIT").dist')===false, 'sport HIIT: niente distanza');
  ok(w.eval('passoMinKm({durata:30,distanza:5})')===6 && w.eval('fmtPasso(6)')==='6:00', 'cardio: passo 30 min / 5 km = 6:00 /km');
  ok(w.eval('velocitaKmh({durata:60,distanza:30})')===30, 'cardio: velocità 60 min / 30 km = 30 km/h');
  ok(/\/km$/.test(w.eval('cardioRitmo({tipo:"Corsa",durata:30,distanza:5})')) && /km\/h$/.test(w.eval('cardioRitmo({tipo:"Bici",durata:60,distanza:30})')), 'cardio: la colonna Ritmo è passo per la corsa, velocità per la bici');
  /* modale: i campi compaiono in base allo sport */
  w.eval('showTab("cardio"); cardioModal(-1);');
  w.eval('var s=document.getElementById("c-tipo"); s.value="HIIT"; s.onchange();');
  ok(d.getElementById('c-dist-wrap').style.display==='none', 'modale cardio: HIIT nasconde la distanza');
  w.eval('var s=document.getElementById("c-tipo"); s.value="Corsa"; s.onchange();');
  ok(d.getElementById('c-dist-wrap').style.display!=='none' && d.getElementById('c-quota-wrap').style.display!=='none', 'modale cardio: Corsa mostra distanza e dislivello');
  w.eval('closeModal()');
  /* Progressi: grafici cardio per sport (Corsa con più sedute → passo/distanza/FC) */
  w.eval('DOC.cardio.push({data:"2025-01-08",tipo:"Corsa",durata:30,rpe:6,distanza:5,fcMedia:150}); DOC.cardio.push({data:"2025-01-15",tipo:"Corsa",durata:32,rpe:6,distanza:5.5,fcMedia:148});');
  w.eval('progCardioSport="Corsa"; showTab("progressi");');
  { const pr=d.getElementById('panel-progressi').innerHTML;
    ok(pr.includes('Cardio · progressione per sport') && d.getElementById('prog-cardio-sport')!==null, 'Progressi: sezione cardio per sport con selettore');
    ok(pr.includes('Passo') && pr.includes('Distanza') && pr.includes('FC media'), 'Progressi cardio: grafici passo/distanza/FC per la Corsa'); }
  /* regola dei dati grezzi (27/11/2026): il gruppo muscolare di una riga dello storico si ricava dal catalogo di oggi */
  ok(w.eval('macroDi({esercizio:"Squat con bilanciere"})') === w.eval('gruppoOf("Squat con bilanciere")') && w.eval('gruppoOf("Squat con bilanciere")') !== '' &&
     w.eval('macroDi({esercizio:"Esercizio che non esiste più", macro:"Pettorali"})') === 'Pettorali' && w.eval('macroDi({esercizio:"Squat con bilanciere", macro:"Vecchio"})') !== 'Vecchio',
     'storico: il gruppo muscolare viene dal catalogo di oggi (quello scritto nelle righe vecchie vale solo per un esercizio tolto dal catalogo)');
  /* v1.1.4: selettore «Dati da analizzare» — tutto il percorso oppure un singolo Training Set */
  { const stoPre = w.eval('DOC.storico.length');
    ok(w.eval('schedeAggr("__tutti__").length') === w.eval('schedeAggr().length'), 'Progressi/filtro: «tutto il percorso» equivale a nessun filtro (chiamanti esistenti invariati)');
    /* due settimane etichettate con Training Set diversi */
    w.eval('DOC.storico.push({scheda:202701,esercizio:"Panca piana con bilanciere - presa media",seduta:1,macro:"Pettorali",serie:3,rip:8,peso:60,rir:null,test:false,set:"Palestra"});');
    w.eval('DOC.storico.push({scheda:202702,esercizio:"Piegamenti sulle braccia",seduta:1,macro:"Pettorali",serie:3,rip:20,peso:0,rir:null,test:false,set:"Casa"});');
    ok(w.eval('setDiStorico().indexOf("Palestra")>=0 && setDiStorico().indexOf("Casa")>=0', 'setDiStorico'), 'Progressi/filtro: i Training Set presenti nello storico compaiono tra le scelte');
    ok(w.eval('schedeAggr("Palestra").length') === 1 && w.eval('schedeAggr("Palestra")[0].scheda') === 202701, 'Progressi/filtro: scegliendo «Palestra» resta solo la sua settimana');
    ok(w.eval('schedeAggr("Casa").length') === 1 && w.eval('schedeAggr("Casa")[0].scheda') === 202702, 'Progressi/filtro: scegliendo «Casa» resta solo la sua settimana');
    /* il profilo dimostrativo ha ogni settimana etichettata: per la prova se ne aggiunge una vecchia senza set */
    ok(w.eval('senzaEtichetta()') === false && (w.eval('DOC.storico.push({scheda:202703,esercizio:"Panca piana con bilanciere - presa media",seduta:1,macro:"Pettorali",serie:3,rip:8,peso:60,rir:null,test:false}); 1'), w.eval('senzaEtichetta()')) === true,
       'Progressi/filtro: rileva le settimane vecchie senza etichetta (avviso all\'utente)');
    w.eval('DOC.storico.pop()');
    w.eval('progSetSet("Palestra"); showTab("progressi");');
    ok(d.getElementById('prog-set') !== null && d.getElementById('prog-set').value === 'Palestra', 'Progressi/filtro: selettore in pagina con il set attivo selezionato');
    d.getElementById('prog-set').click();
    ok(d.querySelector('#tnd-pop .tnd-testa[data-tnd-v="__tutti__"]') !== null && d.getElementById('tnd-pop').textContent.includes('Tutto il percorso'), 'Progressi/filtro: tra le scelte del menù c\'è «Tutto il percorso»');
    w.eval('tendinaChiudi(false)');
    /* i MASSIMALI non seguono il filtro: un record è un record (richiesta di Marco) */
    { const valori=[...d.querySelectorAll('#panel-progressi .pr-card .pr-val')].map(e=>e.textContent.trim());
      const conDati=valori.filter(v=>v && !v.startsWith('—')).length;
      ok(valori.length>0 && conDati===valori.length, 'Progressi/record: i massimali restano tutti valorizzati anche filtrando un Training Set ('+conDati+'/'+valori.length+')');
      ok(d.getElementById('panel-progressi').textContent.includes('su tutto il percorso'), 'Progressi/record: avvisa che i record sono su tutto il percorso');
      /* confronto diretto: card = massimo di TUTTO lo storico, non del solo set filtrato (col «1RM stimato», di serie, il
         massimale stimato più alto: legaMassimale su tutto DOC.storico) */
      const attesoPrimo=w.eval('(function(){var b=legaMassimale(nomeAttuale(MAINLIFTS[0].nome));return b?nf(rmMostrato(b.r),0):"—";})()');
      ok(valori[0].indexOf(attesoPrimo)===0, 'Progressi/record: il valore mostrato è il massimo di tutto lo storico ('+attesoPrimo+')'); }
    /* il filtro scelto si ricorda: vive nel profilo, non solo in memoria */
    w.eval('progSetSet("Casa");');
    ok(w.eval('DOC.dati_utente.progSet') === 'Casa', 'Progressi/filtro: la scelta finisce nel profilo (dati_utente)');
    ok(w.eval('progSetGet()') === 'Casa', 'Progressi/filtro: al rientro riparte dall\'ultimo scelto, non da «Tutto il percorso»');
    ok(w.eval('typeof _progSet') === 'undefined', 'Progressi/filtro: nessuna copia in memoria (si legge sempre dal profilo attivo)');
    /* bug 2026-09-29: cambiando profilo si vedeva il filtro dell'ULTIMO profilo aperto */
    { const salvato = w.eval('JSON.stringify(DOC.dati_utente)');
      w.eval('DOC.dati_utente=JSON.parse(JSON.stringify(DOC.dati_utente)); DOC.dati_utente.progSet=undefined;');   /* simula un altro profilo, senza scelta */
      ok(w.eval('progSetGet()') === '__tutti__', 'Progressi/filtro: un profilo che non ha scelto nulla parte da «Tutto il percorso», non dal filtro del profilo precedente');
      w.eval('DOC.dati_utente=' + salvato + ';');
      ok(w.eval('progSetGet()') === 'Casa', 'Progressi/filtro: tornando al profilo di prima ritrova la SUA scelta'); }
    w.eval('DOC.dati_utente.progSet="SetSparito";');
    ok(w.eval('progSetGet()') === '__tutti__', 'Progressi/filtro: se il Training Set salvato non esiste più si torna a «Tutto il percorso»');
    w.eval('progSetSet("__tutti__"); showTab("progressi");');
    w.eval('progSetSet("__tutti__"); DOC.storico.length=' + stoPre + '; showTab("progressi");'); }
  w.eval('showTab("esercizi")');
  /* v1.0.66: il tab Profilo mostra il nome del profilo attivo */
  ok(d.querySelector('.tab[data-tab="profilo"]').textContent.includes('Atleta Template'), 'tab Profilo = nome del profilo attivo');
  /* v1.0.85: scambio scheda trainer ↔ cliente via APP CLIENTE (pagina in app-android/web/, impacchettata nell'APK) + file JSON */
  const vfileCli = w.eval('(costruisciSchedaJSON({}).righe.find(r => r.video) || {}).video || ""');
  ok(vfileCli !== '', 'export scheda JSON: almeno un esercizio del template ha il video associato');
  const mapCli = {}; if (vfileCli) mapCli[vfileCli] = 'data:video/mp4;base64,AAAA';
  /* v2.0: il riscaldamento del Training Set attivo viaggia nella scheda (sola lettura per il cliente) */
  { const g1 = w.eval('costruisciSchedaJSON({}).righe[0].giorno');
    w.eval('ensureSets(); DOC.scheda.riscaldamento={settimanale:['
      + '{giorno:' + JSON.stringify(g1) + ',esercizio:"Allungamento dei flessori dell\'anca",serie:2,rip:30,min:0,note:"per lato"},'
      + '{giorno:' + JSON.stringify(g1) + ',esercizio:"Cyclette",serie:0,rip:0,min:10,note:""}'
      + '],mensile:[]};');
    /* l'export reale incorpora anche i video del riscaldamento: li aggiungo alla mappa */
    w.eval('collectRiscaldamentoVideos().map(function(v){return v.file;})').forEach(f=>{ if(f) mapCli[f]='data:video/mp4;base64,AAAA'; }); }
  const schedaCli = w.eval('costruisciSchedaJSON(' + JSON.stringify(mapCli) + ', true)');
  ok(schedaCli.tipo === 'tms-scheda' && schedaCli.profilo.slug === 'template' && schedaCli.profilo.nome === 'Atleta Template' && schedaCli.righe.length > 0, 'export scheda JSON: meta profilo + righe della scheda del template');
  ok(schedaCli.modificabile === true && w.eval('costruisciSchedaJSON({}).modificabile') === false && w.eval('costruisciSchedaJSON({}, true).modificabile') === true, 'export scheda JSON: flag modificabile (default false = scheda fissa)');
  ok(w.eval('typeof chiediModalitaScheda') === 'undefined' && w.eval('typeof esportaSchedaCliente') === 'undefined' && w.eval('typeof importaRientroFile') === 'undefined', 'niente più export della scheda né import del rientro come file');
  ok(schedaCli.righe.every(r => r.giorno && r.esercizio && typeof r.serie === 'number') && schedaCli.video[vfileCli].startsWith('data:video/'), 'export scheda JSON: righe complete + video come data-URI');
  ok(schedaCli.righe.every(r => typeof r.test === 'boolean'), 'export scheda JSON: ogni riga porta il flag test (★ 1RM), default false');
  /* v2.0: riscaldamento (sola lettura) + «l'ultima volta» dallo Storico nel file per il cliente */
  ok(Array.isArray(schedaCli.riscaldamento) && schedaCli.riscaldamento.length === 2
     && schedaCli.riscaldamento[0].esercizio.startsWith('Allungamento') && schedaCli.riscaldamento[0].serie === 2 && schedaCli.riscaldamento[0].rip === 30,
     'export scheda JSON: riscaldamento del Training Set incluso (esercizio/serie/rip/note)');
  { const c = schedaCli.riscaldamento[1];
    ok(c.esercizio === 'Cyclette' && c.min === 10 && c.serie === 0 && c.video, 'export scheda JSON: riscaldamento cardio a tempo (10 min, col video)'); }
  ok(schedaCli.riscaldamento[0].note === 'per lato' && typeof schedaCli.riscaldamento[0].video === 'string', 'export scheda JSON: il riscaldamento porta note e (se c\'è) il video');
  ok(typeof schedaCli.riscaldamento[0].min === 'number', 'export scheda JSON: il riscaldamento porta i minuti (cardio a tempo)');
  /* v1.1.7: l'export dice se il profilo usa il Session-RPE (se no, il telefono mostra solo la casella «giorno completato») */
  ok(schedaCli.rpe === w.eval('useRpeActive()'), 'export scheda JSON: porta il flag rpe del profilo (' + schedaCli.rpe + ')');
  { const senzaRpe = w.eval('(function(){var o=DOC.dati_utente.useRpe; DOC.dati_utente.useRpe=false; var s=costruisciSchedaJSON({},true); DOC.dati_utente.useRpe=o; return s.rpe;})()');
    ok(senzaRpe === false, 'export scheda JSON: con Session-RPE disattivato il flag è false'); }
  { const u = schedaCli.ultima || {}, nomi = Object.keys(u);
    ok(nomi.length > 0 && typeof u[nomi[0]].peso === 'number' && typeof u[nomi[0]].rip === 'number',
       'export scheda JSON: «ultima volta» per esercizio dallo Storico (' + nomi.length + ' esercizi)'); }
  w.eval('DOC.scheda.riscaldamento={settimanale:[],mensile:[]};');  /* ripulisce il seed: i test desktop del riscaldamento partono da vuoto */
  /* dieta della fase attiva inclusa nell'export (valori precalcolati: il cliente non ha la banca USAV) */
  ok(schedaCli.dieta && schedaCli.dieta.fase === 'bulk' && Array.isArray(schedaCli.dieta.righe) && schedaCli.dieta.righe.length > 0, 'export scheda JSON: piano alimentare della fase attiva incluso (' + (schedaCli.dieta ? schedaCli.dieta.righe.length : 0) + ' righe)');
  ok(schedaCli.dieta.tot.kcal > 1000 && schedaCli.dieta.righe.every(r => r.alimento && typeof r.kcal === 'number' && typeof r.grammi === 'number'), 'export scheda JSON: kcal/macro precalcolate per riga + totale giornaliero (' + schedaCli.dieta.tot.kcal + ' kcal)');
  /* l'app cliente (PWA) viene caricata in un jsdom dedicato come farebbe il telefono del cliente */
  const PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  ok(fs.existsSync(PWA) && fs.existsSync(path.join(ROOT, 'app-android', 'web', 'manifest.webmanifest')) && fs.existsSync(path.join(ROOT, 'app-android', 'web', 'sw.js')), 'app cliente: index.html + manifest + service worker presenti in docs/app/');
  const giorniCli = [...new Set(schedaCli.righe.map(r => r.giorno))];
  const bozzaKey = 'tms-bozza-template-' + schedaCli.esportata;
  {
    const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
      beforeParse(win){ win.localStorage.setItem('tms-scheda-lang','it'); win.localStorage.setItem('tms-scheda-corrente', JSON.stringify(schedaCli)); } });
    await settle(400);
    const sd = sub.window.document;
    ok(sd.getElementById('benvenuto').hidden === true && sd.getElementById('menu').hidden === false && sd.getElementById('home').hidden === true, 'app cliente: scheda memorizzata → parte dal MENU (Scheda + Alimentazione)');
    ok(sd.getElementById('vai-scheda') !== null && sd.getElementById('vai-alim') !== null, 'app cliente: due macro-sezioni nel menu');
    /* pulsante QR (dal 27/11/2026 nelle Impostazioni) + pannello «By Wander» (Instagram/YouTube/GitHub), come nel desktop */
    ok(sd.getElementById('qr-btn') !== null && sd.getElementById('qrov') !== null && sd.getElementById('col').contains(sd.getElementById('qr-btn')), 'app cliente: pulsante QR nelle Impostazioni + pannello');
    sd.getElementById('qr-btn').click();
    ok(sd.getElementById('qrov').style.display === 'flex' && sd.querySelectorAll('#qrov .qr-item').length === 3 && /instagram\.com/.test(sd.getElementById('qrov').innerHTML) && /youtube\.com/.test(sd.getElementById('qrov').innerHTML) && /github\.com/.test(sd.getElementById('qrov').innerHTML), 'app cliente: pannello QR coi tre riquadri (Instagram, YouTube, GitHub)');
    sd.getElementById('qrclose').click();
    ok(sd.getElementById('qrov').style.display === 'none', 'app cliente: il pannello QR si chiude');
    /* alimentazione: card attiva, pagina con pasti e totale */
    ok(sd.getElementById('vai-alim').disabled === false && sd.getElementById('meta-alim').textContent.includes('kcal/giorno'), 'app cliente: card Alimentazione attiva col riassunto kcal');
    sd.getElementById('vai-alim').click();
    ok(sd.getElementById('alim').hidden === false && sd.querySelectorAll('#alim-body .al-row').length === schedaCli.dieta.righe.length, 'app cliente: pagina Alimentazione con tutte le righe del piano');
    await settle(20);
    ok(sd.getElementById('barra-ind').hidden === false && sd.getElementById('barra-ind-t').textContent === 'Menu' && sd.getElementById('barra-titolo').textContent === 'Alimentazione' && sd.getElementById('barra-marchio').hidden === true,
       'app cliente: barra in alto con «‹ Menu» e il titolo della pagina Alimentazione');
    sd.getElementById('barra-ind').click();
    /* scheda: menu → giorni → giorno, con bottoni di ritorno evidenti */
    sd.getElementById('vai-scheda').click();
    ok(sd.getElementById('home').hidden === false && sd.querySelectorAll('#days .day-card').length === giorniCli.length && sd.querySelectorAll('.day-page').length === giorniCli.length, 'app cliente: menu → Scheda: una card e una pagina per ogni giorno');
    ok(sd.getElementById('s-0') !== null && +sd.getElementById('s-0').value === schedaCli.righe[0].serie, 'app cliente: campi precompilati col previsto del coach');
    ok(sd.getElementById('rir-0') !== null && sd.getElementById('rir-0').value === '', 'app cliente: RIR NON precompilato (si inserisce dopo l\'allenamento)');
    await settle(20);
    ok(sd.getElementById('barra-titolo').textContent === 'Allenamento' && sd.getElementById('barra-ind-t').textContent === 'Menu', 'app cliente: nella lista dei giorni la barra in alto riporta al menu');
    ok(sd.querySelector('.vbtn') !== null, 'app cliente: bottone ▶ video presente (video nel file)');
    /* v2.0: la giornata è una SEDUTA in fasi (🔥 riscaldamento · 🏋 esercizi · ✅ fine) */
    { const pag0 = sd.getElementById('day-0');
      ok(pag0.querySelector('.fasi') !== null && pag0.querySelectorAll('.fase').length === 3, 'app cliente v2: la pagina-giorno ha le 3 fasi (riscaldamento, esercizi, fine)');
      ok(pag0.querySelector('[data-fase="w"] .w-row') !== null && /Allungamento/.test(pag0.querySelector('[data-fase="w"]').textContent), 'app cliente v2: fase Riscaldamento con l\'esercizio del coach');
      ok(pag0.querySelector('[data-fase="w"] input') === null, 'app cliente v2: il riscaldamento è SOLA LETTURA (nessun campo da compilare)');
      { const w0=pag0.querySelector('[data-fase="w"]');
        ok(/2×30/.test(w0.textContent), 'app cliente v2: riscaldamento stretching mostrato come serie×ripetizioni');
        ok(/Cyclette/.test(w0.textContent) && /10 min/.test(w0.textContent), 'app cliente v2: riscaldamento cardio mostrato coi MINUTI (Cyclette 10 min)');
        ok(w0.querySelectorAll('.vbtn').length >= 1, 'app cliente v2: video ▶ disponibile nel riscaldamento'); }
      /* il giorno senza riscaldamento non mostra la fase (niente spazi vuoti) */
      const senzaW = [...sd.querySelectorAll('.day-page')].find(p => p.id !== 'day-0');
      ok(!senzaW || senzaW.querySelector('[data-fase="w"]') === null, 'app cliente v2: i giorni senza riscaldamento non mostrano la fase');
      /* i tab cambiano fase */
      pag0.querySelector('.fasi [data-f="f"]').click();
      ok(pag0.querySelector('[data-fase="f"]').hidden === false && pag0.querySelector('[data-fase="e"]').hidden === true, 'app cliente v2: il tab ✅ Fine mostra RPE e durata');
      pag0.querySelector('.fasi [data-f="e"]').click();
      ok(pag0.querySelector('[data-fase="e"]').hidden === false, 'app cliente v2: si torna al tab 🏋 Esercizi'); }
    /* «l'ultima volta» dallo Storico, sotto il previsto */
    ok(sd.querySelector('#ex-0 .ex-last') !== null && /kg/.test(sd.querySelector('#ex-0 .ex-last').textContent), 'app cliente v2: «ultima volta» mostrata sotto l\'esercizio');
    /* 30/11/2026 (Marco: «Sì»): il sommario usa «×» come la finestra Progressioni del PC, niente «@» */
    { const sub0 = sd.querySelector('#ex-0 .ex-sub');
      ok(sub0 && /^\d+ × \d+ × [\d.]+ kg/.test(sub0.textContent) && !/@/.test(sub0.textContent), 'app cliente: sommario «serie × ripetizioni × kg», senza «@»'); }
    /* settimana di scarico (A3): la pill accanto alla scheda c'è solo se il personal l'ha preparata */
    ok(!sd.getElementById('pill-scarico') && sub.window.eval('pillScarico()') === '' && /settimana di scarico/.test(sub.window.eval('SCHEDA.scarico=true; var _p=pillScarico(); delete SCHEDA.scarico; _p')),
       'app cliente: pill «settimana di scarico» solo con la scheda di scarico');
    /* carichi in % del massimale (A4): la % scritta dal coach accanto ai kg, solo da leggere */
    ok(/^4 × 5 × 80 kg \(75 %\)/.test(sub.window.eval('(function(){var d=document.createElement("div"); d.innerHTML=rigaEsercizio(normRow({giorno:"G",esercizio:"Squat",serie:4,rip:5,peso:80,pct:75},900)); return d.querySelector(".ex-sub").textContent;})()'))
       && sub.window.eval('normRow({esercizio:"x"},1).pct') === null, 'app cliente: «4 × 5 × 80 kg (75 %)» con la % del massimale; senza % niente');
    /* B6 · la mia palestra: cosa caricare per lato (funzione pura) */
    { const C = (kg, pal) => JSON.parse(sub.window.eval('JSON.stringify(palCarica(' + kg + ',' + JSON.stringify(pal || null) + '))'));
      ok(C(72.5).lato.join('+') === '25+1.25' && C(72.5).vicino === undefined, 'dischi: 72,5 kg col bilanciere da 20 → per lato 25 + 1,25');
      ok(C(81).vicino === 80 && C(81.5).vicino === 82.5 && C(20).lato.length === 0 && C(15).sotto === true, 'dischi: kg che non si caricano → il più vicino (81 → 80, 81,5 → 82,5); 20 = solo il bilanciere; sotto il bilanciere lo dice');
      ok(C(60, { bil: 20, dischi: [15, 10] }).lato.join('+') === '10+10' && C(52.5, { bil: 15, dischi: [20, 10, 5, 2.5, 1.25] }).lato.join('+') === '10+5+2.5+1.25',
         'dischi: si cerca la combinazione vera, non solo la più golosa (20 per lato con 15 e 10 = 10 + 10), col bilanciere della palestra');
      ok(sub.window.eval('palTesto(72.5)') === 'Bilanciere 20 kg · per lato: 25 + 1,25' && /più vicino: 80 kg/.test(sub.window.eval('palTesto(81)')), 'dischi: il testo della riga, coi decimali italiani'); }
    /* manubri a set (di serie ogni 1 kg fino a 10, poi ogni 2 fino a 50) ed EZ (01/12/2026) */
    ok(sub.window.eval('palTesto(14,"manubri")') === 'Manubri da 14 kg' && /più vicino: 12 kg/.test(sub.window.eval('palTesto(13,"manubri")')) && /più pesanti di 50 kg/.test(sub.window.eval('palTesto(60,"manubri")'))
       && sub.window.eval('palTesto(30,"bilanciere ez")') === 'EZ 10 kg · per lato: 10' && sub.window.eval('JSON.stringify(palPesiSet({tipo:"set",p1:1,fino:10,p2:2,max:16}))') === '[1,2,3,4,5,6,7,8,9,10,12,14,16]',
       'manubri a set: il peso che c\'è o il più vicino; EZ col suo bilanciere; il set di serie va di 1 in 1 fino a 10 e poi di 2 in 2');
    ok(sub.window.eval('JSON.stringify(palMan(2))') === JSON.stringify({ tipo: 'set', p1: 2, fino: 50, p2: 2, max: 50 }), 'manubri: il passo salvato dalla 1.13.0 diventa un set');
    /* la riga «cosa caricare» c'è solo sotto gli esercizi con bilanciere, EZ o manubri (mappa che arriva con la scheda) e segue il peso scritto */
    { const at = schedaCli.attrezzi || {}, i0 = schedaCli.righe.findIndex(r => at[r.esercizio] === 'bilanciere'), iN = schedaCli.righe.findIndex(r => !at[r.esercizio]);
      ok(Object.keys(at).length > 0 && i0 >= 0 && sd.getElementById('dischi-' + i0) && (iN < 0 || !sd.getElementById('dischi-' + iN)), 'app cliente: riga «cosa caricare» solo per gli esercizi con bilanciere, EZ o manubri');
      const p = sd.getElementById('p-' + i0); p.value = '72.5'; p.dispatchEvent(new sub.window.Event('input', { bubbles: true }));
      ok(/per lato: 25 \+ 1,25/.test(sd.getElementById('dischi-' + i0).textContent), 'app cliente: scrivendo il peso la riga dei dischi si aggiorna'); }
    /* Impostazioni › La mia palestra (P1): la sceglie il coach, qui si legge e basta */
    sub.window.eval('palRender()');
    ok(sd.getElementById('pal-pill').textContent === 'di serie' && sd.getElementById('pal-nome').textContent === 'Valori di serie' && sd.querySelectorAll('#pal-elenco .pal-disco').length === 7
       && !sd.querySelector('#pal-box input') && !sd.getElementById('pal-salva'),
       'La mia palestra: senza la palestra del coach i valori di serie (bilanciere 20, sette dischi), senza campi da scrivere');
    sub.window.eval('SCHEDA.palestra={nome:"FitClub", bil:15, ez:10, dischi:[25,20,15,10,5,2.5,0.5], man:{tipo:"mod", manico:2.5}, attrezzi:["bilanciere","manubri","cavi"]}; palRender()');
    { const tx = sd.getElementById('pal-elenco').textContent;
      ok(sd.getElementById('pal-nome').textContent === 'FitClub' && sd.getElementById('pal-pill').textContent === 'dal tuo coach' && /15 kg/.test(tx) && !/EZ/.test(tx)
         && /modulari, manubrio scarico 2,5 kg/.test(tx) && /Cavi/.test(tx) && !/Kettlebell/.test(tx),
         'La mia palestra: quella del coach col suo nome, bilanciere, dischi, manubri e attrezzi (l\'EZ solo se c\'è)');
      ok(sub.window.eval('palTesto(45)') === 'Bilanciere 15 kg · per lato: 15' && /^Manubrio 2,5 kg · per lato: 5$/.test(sub.window.eval('palTesto(12.5,"manubri")')),
         'cosa caricare: col bilanciere e i manubri modulari della palestra del coach'); }
    /* Impostazioni a sotto-pagine, come le discipline del Cardio */
    sub.window.eval('colApri()');
    { const voci = [...sd.querySelectorAll('#imp-voci [data-imp-vai]')].map(b => b.dataset.impVai);
      ok(voci.indexOf('pal') >= 0 && sd.getElementById('imp-voci').hidden === false && [...sd.querySelectorAll('#col .imp-pag')].every(p => p.hidden) && sd.getElementById('imp-app').hidden === false,
         'Impostazioni: prima l\'elenco delle voci (con «La mia palestra»), lingua e QR sotto; le sezioni chiuse');
      ok(/FitClub/.test(sd.querySelector('#imp-voci [data-imp-vai="pal"]').textContent), 'Impostazioni: ogni voce ha la sua riga di stato sotto il nome (la palestra: il suo nome)');
      sd.querySelector('#imp-voci [data-imp-vai="pal"]').click();
      ok(sd.querySelector('#col .imp-pag[data-imp="pal"]').hidden === false && sd.getElementById('imp-voci').hidden === true && sd.getElementById('barra-titolo').textContent === 'La mia palestra'
         && sd.getElementById('barra-ind-t').textContent === 'Impostazioni', 'Impostazioni › La mia palestra: sotto-pagina col titolo in alto e «‹ Impostazioni» per tornare');
      sub.window.eval('risali()');
      ok(sd.getElementById('imp-voci').hidden === false && sd.querySelector('#col .imp-pag[data-imp="pal"]').hidden === true && !sd.getElementById('col').hidden, 'Indietro dalla sotto-pagina torna all\'elenco delle Impostazioni');
      sub.window.eval('colEsci()'); }
    sub.window.eval('delete SCHEDA.palestra'); sub.window.localStorage.removeItem('tms-palestra');
    /* v2.2 (richiesta Marco): NIENTE sotto-menù — i campi di ogni esercizio sono già tutti
       visibili nella lista, senza tocchi per aprire e senza barra avanti/indietro */
    ok(sub.window.eval('document.querySelectorAll("#s-0").length') === 1, 'app cliente v2: un solo campo Serie per esercizio nel DOM (nessun doppione)');
    { const corpi = [...sd.querySelectorAll('#day-0 [data-fase="e"] .ex-body')];
      const attesi = schedaCli.righe.filter(r => r.giorno === giorniCli[0]).length;
      ok(corpi.length === attesi && corpi.every(c => sub.window.getComputedStyle(c).display !== 'none'),
         'app cliente v2.2: i campi di TUTTI gli esercizi sono visibili insieme (' + corpi.length + ' esercizi, nessun click per aprirli)');
      ok(sd.getElementById('exnav') === null && sub.window.eval('typeof apriEx') === 'undefined', 'app cliente v2.2: via la vista a schermo pieno e la barra avanti/indietro');
      ok(sd.querySelector('#ex-0 .chev') === null, 'app cliente v2.2: via la freccia ›  dalla riga (non c\'è più nulla da aprire)'); }
    /* compila un campo → bozza autosalvata */
    sd.getElementById('n-0').value = 'fatto tutto';
    sd.getElementById('s-0').value = '5';
    sd.getElementById('s-0').dispatchEvent(new sub.window.Event('input', { bubbles: true }));
    const salvata = JSON.parse(sub.window.localStorage.getItem(bozzaKey) || '{}');
    ok(salvata['s-0'] === '5' && salvata['n-0'] === 'fatto tutto', 'app cliente: bozza autosalvata in localStorage al primo input');
    /* quello che il telefono manda al PC (scheda collegata): i campi così come sono */
    { const loc = JSON.parse(sub.window.eval('JSON.stringify(colLocale())'));
      ok(loc.righe.length === schedaCli.righe.length && loc.righe[0].serie === 5 && loc.righe[0].note === 'fatto tutto' && loc.righe[0].rir === null && loc.righe[0].uid,
         'app cliente: la scheda vista dal telefono riflette ciò che è stato scritto (ogni riga con un id suo)');
      ok(!loc.righe.some(r => /Allungamento/.test(r.esercizio)), 'app cliente v2: il riscaldamento non entra (solo informativo)'); }
    /* avanzamento della seduta + spunta sull'esercizio compilato */
    ok(sd.getElementById('ck-0').textContent === '✔' && /1\//.test(sd.getElementById('plab-0').textContent), 'app cliente v2: spunta ✔ sull\'esercizio e avanzamento «1/n fatti»');
    ok(sd.getElementById('prog-0').style.width !== '' && sd.getElementById('prog-0').style.width !== '0%', 'app cliente v2: la barra di avanzamento si riempie');
    ok(!sd.getElementById('invia') && !sd.getElementById('riepilogo'), 'app cliente: niente più «Crea il file per il coach» né riepilogo per il file');
    sd.getElementById('barra-ind').click(); await settle(60); sd.getElementById('vai-scheda').click();
    /* v2.2: il tasto INDIETRO del telefono risale nell'app invece di chiuderla */
    sd.querySelector('#days .day-card').click();                       /* entra nel giorno */
    ok(sd.getElementById('day-0').hidden === false, 'app cliente v2.2: si entra nel giorno');
    await settle(20);
    ok(sd.getElementById('barra-ind-t').textContent === 'Giorni' && sd.getElementById('barra-titolo').textContent === sd.querySelector('#days .day-card .day-name').textContent && sd.body.dataset.schermo === 'giorno',
       'app cliente: nel giorno la barra in alto ha «‹ Giorni» e il nome del giorno');
    sub.window.history.back();                                    /* = tasto indietro del telefono */
    await settle(60);
    ok(sd.getElementById('home').hidden === false && sd.getElementById('day-0').hidden === true, 'app cliente v2.2: il tasto indietro torna alla lista dei giorni (non chiude l\'app)');
    sub.window.history.back();
    await settle(60);
    ok(sd.getElementById('menu').hidden === false, 'app cliente v2.2: un altro indietro torna al menu');
    ok(sub.window.eval('risali()') === false, 'app cliente v2.2: al menu non c\'è più nulla sopra (da lì l\'app può chiudersi)');
    /* v2.2: sezione FOTO — tre riquadri (fronte/lato/retro) che vanno al PC */
    ok(sd.getElementById('vai-foto') !== null && sd.getElementById('foto') !== null, 'app cliente foto: card nel menu + schermata dedicata');
    sd.getElementById('vai-foto').click();
    await settle(30);
    ok(sd.getElementById('foto').hidden === false && sd.querySelectorAll('#foto-grid .foto-box').length === 3, 'app cliente foto: tre riquadri (fronte/lato/retro)');
    ok([...sd.querySelectorAll('#foto-grid .foto-box')].map(b=>b.dataset.foto).join(',') === 'fronte,lato,retro', 'app cliente foto: i tag sono quelli che il TMS si aspetta');
    ok(sd.getElementById('foto-file') !== null && sd.getElementById('foto-file').accept === 'image/*' && !sd.getElementById('foto-file').hasAttribute('capture'),
       'app cliente foto: il selettore accetta immagini e lascia scegliere fotocamera o galleria');
    /* simula due scatti già ridimensionati */
    sub.window.eval('FOTO={fronte:{img:"data:image/jpeg;base64,AAAA",data:"2026-08-17"},retro:{img:"data:image/jpeg;base64,BBBB",data:"2026-08-17"}}; renderFoto();');
    ok(sd.querySelectorAll('#foto-grid .foto-box.pieno').length === 2 && sd.querySelectorAll('#foto-grid .foto-x').length === 2, 'app cliente foto: i riquadri pieni mostrano l\'anteprima e il tasto per togliere');
    ok(/2 /.test(sd.getElementById('meta-foto').textContent), 'app cliente foto: il menu conta le foto scattate');
    ok(/arrivano da sole sul PC/.test(sd.getElementById('foto').textContent), 'app cliente foto: le foto vanno da sole al PC (niente file)');
    sub.window.close();
  }
  {
    /* riapertura dell'app: scheda ritrovata + bozza ricaricata (persistenza sul telefono) */
    const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
      beforeParse(win){ win.localStorage.setItem('tms-scheda-lang','it'); win.localStorage.setItem('tms-scheda-corrente', JSON.stringify(schedaCli));
        win.localStorage.setItem(bozzaKey, JSON.stringify({ 'n-0': 'ripresa', 's-0': '7' })); } });
    await settle(400);
    const sd = sub.window.document;
    ok(sd.getElementById('n-0').value === 'ripresa' && sd.getElementById('s-0').value === '7', 'app cliente: bozza ricaricata alla riapertura dell\'app');
    /* REGRESSIONE (2026-08-18): aver solo compilato gli esercizi NON marca il giorno come
       «completato» — la spunta ✔ arriva solo con la fine-seduta esplicita (fatica+durata,
       o la casella «Giorno completato» in modalità senza RPE). */
    ok(sd.getElementById('stato-0').textContent === '', 'app cliente: modificare gli esercizi NON marca il giorno completato');
    sd.getElementById('rpe-0').value = '7'; sd.getElementById('rpe-0').dispatchEvent(new sub.window.Event('input', { bubbles: true }));
    sd.getElementById('min-0').value = '55'; sd.getElementById('min-0').dispatchEvent(new sub.window.Event('input', { bubbles: true }));
    ok(sd.getElementById('stato-0').textContent === '✔', 'app cliente: la spunta ✔ appare a seduta conclusa (fatica + durata)');
    sub.window.close();
  }
  {
    /* app appena installata, senza scheda: schermata di benvenuto che porta al collegamento col PC */
    const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html' });
    await settle(300);
    const sd = sub.window.document;
    ok(sd.getElementById('benvenuto').hidden === false && sd.getElementById('file-scheda') === null && sd.getElementById('ben-solo-apk').hidden === false, 'app cliente: senza scheda mostra il benvenuto (nel browser: il collegamento c\'è nell\'app Android)');
    ok(sub.window.eval('LANGP') === 'en' && (sd.querySelector('#benvenuto [data-i18n]')||{}).textContent === 'Welcome', 'app cliente EN: lingua auto-rilevata + benvenuto tradotto');
    ok(sub.window.eval('validaScheda({tipo:"x"})') === false && sub.window.eval('validaScheda(' + JSON.stringify(schedaCli) + ')') === true, 'app cliente: validazione del file scheda (tipo tms-scheda)');
    sub.window.close();
  }
  {
    /* modalità SENZA Session-RPE: la fase Fine mostra solo la casella «Giorno completato».
       REGRESSIONE bug 1 (2026-08-18): spuntare e poi TOGLIERE la spunta deve riportare il
       giorno a «non completato» (prima restava segnato per sempre). */
    const sNoRpe = JSON.parse(JSON.stringify(schedaCli)); sNoRpe.rpe = false;
    const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
      beforeParse(win){ win.localStorage.setItem('tms-scheda-lang','it'); win.localStorage.setItem('tms-scheda-corrente', JSON.stringify(sNoRpe)); } });
    await settle(400);
    const sd = sub.window.document;
    ok(sd.getElementById('rpe-0') === null && sd.getElementById('fatto-0') !== null, 'app cliente senza RPE: la fase Fine ha la casella «Giorno completato», non RPE/durata');
    const box = sd.getElementById('fatto-0');
    box.checked = true; box.dispatchEvent(new sub.window.Event('input', { bubbles: true }));
    ok(sd.getElementById('stato-0').textContent === '✔', 'app cliente senza RPE: la spunta marca il giorno ✔');
    ok(sub.window.eval('colLocale().sedute[GIORNI[0]].fatto') === true, 'app cliente senza RPE: la spunta parte verso il PC come «giorno fatto»');
    box.checked = false; box.dispatchEvent(new sub.window.Event('input', { bubbles: true }));
    ok(sd.getElementById('stato-0').textContent === '', 'app cliente senza RPE: TOGLIERE la spunta rimuove il completato (bug corretto)');
    ok(sub.window.eval('colLocale().sedute[GIORNI[0]].fatto') === false, 'app cliente senza RPE: tolta la spunta, il giorno non è più «fatto»');
    sub.window.close();
  }
  /* v1.5: la PWA può aggiungere / eliminare / modificare esercizi + segnare i test 1RM + timer di recupero */
  {
    const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
      beforeParse(win){ win.localStorage.setItem('tms-scheda-lang','it'); win.localStorage.setItem('tms-scheda-corrente', JSON.stringify(schedaCli)); } });
    await settle(400);
    const sd = sub.window.document, sw = sub.window;
    /* timer di recupero: parser del Rest + barra fissa in basso */
    ok(sw.eval('restSec("1:30")') === 90 && sw.eval('restSec("90")') === 90 && sw.eval('restSec("2min")') === 120 && sw.eval('restSec("")') === 0, 'app cliente/timer: restSec legge m:ss, secondi puri e «2min»');
    ok(sw.eval('fmtSec(90)') === '1:30' && sw.eval('fmtSec(5)') === '0:05', 'app cliente/timer: fmtSec formatta mm:ss');
    sw.eval('startTimer("Test", 90)');
    ok(sd.getElementById('tbar').classList.contains('show') && sd.getElementById('t-time').textContent === '1:30', 'app cliente/timer: startTimer mostra la barra col tempo del Rest (1:30)');
    sd.getElementById('t-x').click();
    ok(!sd.getElementById('tbar').classList.contains('show'), 'app cliente/timer: ✕ chiude la barra');
    sd.getElementById('vai-scheda').click();
    /* ★ test 1RM sul primo esercizio */
    const star0 = sd.querySelector('[data-star]');
    ok(star0 !== null, 'app cliente/1RM: bottone ★ Test presente su ogni esercizio');
    star0.click();
    ok(star0.classList.contains('on'), 'app cliente/1RM: il ★ si accende al tocco');
    /* aggiungi un esercizio nel primo giorno */
    const before = sw.eval('WROWS.length');
    sd.querySelector('[data-add="0"]').click();
    const newRid = sw.eval('WROWS[WROWS.length-1].rid');
    ok(sw.eval('WROWS.length') === before + 1 && sw.eval('WROWS[WROWS.length-1].custom') === true, 'app cliente/esercizi: ➕ aggiunge una riga custom nel giorno scelto');
    ok(sd.getElementById('ename-' + newRid) !== null, 'app cliente/esercizi: il nuovo esercizio apre subito il pannello Modifica per il nome');
    sd.getElementById('ename-' + newRid).value = 'Plank';
    sd.getElementById('savedit-' + newRid).click();
    ok(sw.eval('WROWS.find(r=>r.rid===' + newRid + ').esercizio') === 'Plank', 'app cliente/esercizi: la Modifica salva il nome del nuovo esercizio');
    /* ── validazione sul catalogo del coach (v2.5): gli esercizi aggiunti devono esistere nel suo TMS ── */
    ok(Array.isArray(schedaCli.catalogo) && schedaCli.catalogo.length > 500 && schedaCli.catalogo.every(e => e.n && 'g' in e),
       'export modificabile: il file porta il catalogo del coach (' + (schedaCli.catalogo || []).length + ' esercizi, nome + gruppo)');
    ok(!schedaCli.catalogo.some(e => /^(Corsa|Cyclette|Ellittica)/.test(e.n)) && !schedaCli.catalogo.some(e => /^Allungamento/.test(e.n)),
       'export modificabile: nel catalogo allegato niente cardio né stretching (non vanno nella scheda)');
    ok(w.eval('costruisciSchedaJSON({}).catalogo') === undefined, 'export FISSA: nessun catalogo allegato (il cliente non può aggiungere esercizi)');
    { sd.querySelector('[data-add="0"]').click();
      const rid2 = sw.eval('WROWS[WROWS.length-1].rid');
      const inp = sd.getElementById('ename-' + rid2);
      ok(sd.getElementById('sugg-' + rid2) !== null && /catalogo del coach/.test(sd.getElementById('sugg-' + rid2).textContent),
         'app cliente/catalogo: sotto il nome c\'è la ricerca sul catalogo del coach');
      inp.value = 'panca pia'; inp.dispatchEvent(new sub.window.Event('input', { bubbles: true }));
      const picks = [...sd.querySelectorAll('#sugg-' + rid2 + ' [data-pick]')].map(b => b.getAttribute('data-pick'));
      ok(picks.includes('Panca piana con bilanciere - presa media') && picks.length <= 14,
         'app cliente/catalogo: «panca pia» propone la panca piana col bilanciere (max 14 voci)');
      /* nome inventato → rifiutato, con messaggio, e la riga non cambia */
      inp.value = 'Esercizio inventato'; inp.dispatchEvent(new sub.window.Event('input', { bubbles: true }));
      sd.getElementById('savedit-' + rid2).click();
      ok(sw.eval('WROWS.find(r=>r.rid===' + rid2 + ').esercizio') === '' && sd.getElementById('eerr-' + rid2) !== null && sd.getElementById('eerr-' + rid2).hidden === false,
         'app cliente/catalogo: un nome che il coach NON ha viene rifiutato, con avviso nel pannello');
      /* tocco su un suggerimento → il nome entra esatto */
      inp.value = 'stacco rume'; inp.dispatchEvent(new sub.window.Event('input', { bubbles: true }));
      const b = sd.querySelector('#sugg-' + rid2 + ' [data-pick="Stacco rumeno"]');
      ok(b !== null, 'app cliente/catalogo: «stacco rume» propone «Stacco rumeno»');
      b.click();
      ok(inp.value === 'Stacco rumeno', 'app cliente/catalogo: il tocco sul suggerimento compila il nome');
      /* maiuscole diverse → si salva il nome ESATTO del catalogo (è la chiave dei dati del coach) */
      inp.value = 'stacco RUMENO';
      sd.getElementById('savedit-' + rid2).click();
      ok(sw.eval('WROWS.find(r=>r.rid===' + rid2 + ').esercizio') === 'Stacco rumeno', 'app cliente/catalogo: salvato col nome esatto del catalogo anche se scritto diverso');
      sw.confirm = () => true; sd.querySelector('[data-del="' + rid2 + '"]').click(); }
    sd.getElementById('s-' + newRid).value = '3';
    sd.getElementById('s-' + newRid).dispatchEvent(new sub.window.Event('input', { bubbles: true }));
    const loc2 = JSON.parse(sw.eval('JSON.stringify(colLocale())'));
    ok(loc2.righe.length === before + 1 && loc2.righe.some(r => r.esercizio === 'Plank'), 'app cliente/esercizi: l\'esercizio aggiunto parte verso il PC');
    ok(loc2.righe[0].test === true, 'app cliente/1RM: il flag test parte verso il PC (★ sul 1° esercizio)');
    sw.eval('WROWS[0].rest="2:15";');
    ok(JSON.parse(sw.eval('JSON.stringify(colLocale())')).righe[0].rest === '2:15', 'app cliente/timer: il recupero (rest) parte verso il PC');
    const bozza2 = JSON.parse(sw.localStorage.getItem(bozzaKey) || '{}');
    ok(Array.isArray(bozza2._wrows) && bozza2._wrows.some(r => r.esercizio === 'Plank') && bozza2._wrows[0].test === true, 'app cliente: la bozza salva la STRUTTURA (_wrows: esercizio aggiunto + ★) → sopravvive al riavvio');
    /* elimina il primo esercizio (confirm stubbato) */
    sw.confirm = () => true;
    const firstRid = sw.eval('WROWS[0].rid');
    sd.querySelector('[data-del="' + firstRid + '"]').click();
    ok(sw.eval('WROWS.some(r=>r.rid===' + firstRid + ')') === false && sw.eval('WROWS.length') === before, 'app cliente/esercizi: 🗑 elimina la riga (dopo +1/−1 il totale torna all\'originale)');
    sub.window.close();
  }
  /* 25/11/2026 (richieste di Marco per l'APK): in alto solo «Ciao Nome», timer contato dall'ora di fine,
     andamento delle pesate come in borsa, dieta seguita con la domanda della sera e il calendario */
  {
    const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html', pretendToBeVisual: true,
      beforeParse(win){ win.localStorage.setItem('tms-scheda-lang','it'); win.localStorage.setItem('tms-scheda-corrente', JSON.stringify(schedaCli)); } });
    await settle(400);
    const sd = sub.window.document, sw = sub.window;
    ok(sd.getElementById('ciao-t').textContent === 'Ciao Atleta Template' && sd.getElementById('sub').hidden === true, 'app cliente: in alto solo «Ciao Nome», senza la riga del taccuino');
    ok(!sd.getElementById('col-home'), 'app cliente: nella scheda niente spiegazione su come si salva (lo fa il coach sul PC)');
    /* timer: il tempo viene dall'ora di fine, anche se la pagina è rimasta ferma (app in secondo piano) */
    sw.eval('startTimer("Panca", 90); timerFine -= 61000; timerTick();');
    ok(sd.getElementById('t-time').textContent === '0:29', 'app cliente/timer: dopo un minuto «fermo» in secondo piano segna il tempo giusto (0:29), non quello dei tic');
    sw.eval('timerToggle(); timerFine = 0;');
    ok(sw.eval('timerPaused') === true && sw.eval('timerResta()') === 29, 'app cliente/timer: in pausa il tempo resta fermo');
    sw.eval('timerToggle(); timerAdjust(15);');
    ok(sd.getElementById('t-time').textContent === '0:44' && Math.abs(sw.eval('timerFine - Date.now()') - 44000) < 1500, 'app cliente/timer: ripreso e +15 s, l\'ora di fine si sposta (0:44)');
    sw.eval('timerFine = Date.now() - 1; timerTick();');
    ok(sd.getElementById('tbar').classList.contains('done') && sd.getElementById('t-time').textContent === '0:00' && sw.eval('timerId') === null, 'app cliente/timer: passata l\'ora di fine il recupero è finito');
    sw.eval('timerClose()');
    /* andamento delle pesate: una al giorno, variazione in kg e %, verde/rosso secondo la fase */
    sw.eval(`(function(){ const d=k=>{ const x=new Date(); x.setDate(x.getDate()-k); return dataLoc(x); };
      PESATE=[[9,80.0],[6,80.6],[3,80.2],[1,80.0],[0,80.4]].map(([k,p])=>({id:d(k)+'T07:00:00|'+p, data:d(k), ora:'07:00:00', peso:p}));
      PESATE.push({id:d(0)+'T20:00:00|81', data:d(0), ora:'20:00:00', peso:81}); renderBil(); })()`);
    const and = () => sd.getElementById('bil-and');
    ok(/Andamento del peso/.test(and().textContent) && and().querySelector('.and-peso').textContent === '80,4 kg', 'app cliente/bilancia: andamento del peso con l\'ultima pesata che conta (la prima del giorno)');
    { const pill = and().querySelector('.and-pill');
      ok(pill.textContent === '▲ +0,4 kg · +0,5 %' && /rgba\(47, ?125, ?79/.test(pill.getAttribute('style')), 'app cliente/bilancia: variazione dal giorno prima in kg e % (in massa la salita è verde)'); }
    ok(and().querySelectorAll('.and-sf i').length === 4 && and().querySelector('svg.bil-graf path') !== null, 'app cliente/bilancia: grafico ad area e una sfumatura per ogni variazione (4 nel mese)');
    ok(/Dal .*: ▲ \+0,4 kg · \+0,5 %/.test(and().querySelector('.and-somma').textContent), 'app cliente/bilancia: variazione dell\'intero periodo, come in borsa');
    and().querySelector('[data-bp="7"]').click();
    ok(and().querySelector('[data-bp="7"]').classList.contains('on') && and().querySelectorAll('.and-sf i').length === 3, 'app cliente/bilancia: «7 g» restringe il grafico all\'ultima settimana');
    ok([...sd.querySelectorAll('#bil-lista .and-mini')].map(e => e.textContent).join('|') === '+0,4|−0,2|−0,4|+0,6', 'app cliente/bilancia: nella lista ogni pesata che conta ha la variazione dal giorno prima');
    sw.eval('SCHEDA.dieta.fase="cut"; renderBil();');
    ok(/rgba\(176, ?32, ?32/.test(and().querySelector('.and-pill').getAttribute('style')) && /definizione/.test(and().textContent), 'app cliente/bilancia: in definizione la stessa salita è rossa');
    sw.eval('SCHEDA.dieta.fase="bulk"; PESATE=PESATE.slice(-1); renderBil();');
    ok(and().innerHTML === '', 'app cliente/bilancia: con un giorno solo di pesate niente andamento');
    /* dieta seguita: la domanda arriva dall'ora dei promemoria, il giorno prima del primo piano non si chiede */
    sw.eval('localStorage.removeItem("tms-dieta-template"); localStorage.removeItem("tms-avvisi");');
    ok(sw.eval('dietaDaChiedere(new Date(2026,10,25,20,0))') === null, 'dieta: prima delle 21 del primo giorno non si chiede niente (ieri non c\'era il piano)');
    ok(sw.eval('dietaDaChiedere(new Date(2026,10,25,21,5))') === '2026-11-25', 'dieta: dalle 21 chiede di oggi');
    sw.eval('dietaSegna("2026-11-25","si")');
    ok(sw.eval('dietaDaChiedere(new Date(2026,10,25,22,0))') === null && sw.eval('dietaDaChiedere(new Date(2026,10,26,10,0))') === null, 'dieta: segnata, non la chiede più (né la mattina dopo)');
    ok(sw.eval('dietaDaChiedere(new Date(2026,10,27,10,0))') === '2026-11-26', 'dieta: la mattina chiede di ieri, se è rimasto in sospeso');
    sw.eval('DIETA_MESE="2026-11"');
    { const cal = sw.eval('dietaCalendario(new Date(2026,10,27,10,0))');
      ok(/class="cal-g si" data-dg="2026-11-25"/.test(cal) && /data-dg="2026-11-28" disabled/.test(cal) && /seguita <b>1<\/b>/.test(cal) && /da segnare <b>1<\/b>/.test(cal),
         'dieta: calendario del mese (25 verde, 26 da segnare, i giorni a venire non si toccano)'); }
    ok(sw.eval('avvLista(new Date(2030,0,10,12,0)).map(x=>x.id).join(",")') === Array.from({ length: 28 }, (_, k) => 7050 + k).join(','), 'dieta: coi promemoria della pesata spenti restano le 28 domande della sera sulla dieta');
    sw.eval('localStorage.setItem("tms-avvisi", JSON.stringify({on:true, dieta:true, ora:"21:00"}))');
    ok(sw.eval('avvLista(new Date(2030,0,10,12,0)).length') === 56 && sw.eval('avvLista(new Date(2030,0,10,12,0))[1].pagina') === 'alim', 'dieta: coi promemoria accesi pesata e dieta, ogni sera');
    sw.eval('localStorage.setItem("tms-avvisi", JSON.stringify({on:false, dieta:false, ora:"21:00"}))');
    ok(sw.eval('avvLista(new Date(2030,0,10,12,0)).length') === 0, 'dieta: con la casella spenta niente domanda della sera');
    /* l'Alimentazione: domanda in cima (qui con l'ora dei promemoria a mezzanotte, così vale sempre) e calendario in fondo */
    sw.eval('localStorage.setItem("tms-avvisi", JSON.stringify({on:false, dieta:true, ora:"00:00"})); localStorage.removeItem("tms-dieta-template"); DIETA_MESE="";');
    sd.getElementById('vai-alim').click();
    const oggi = sw.eval('dataLoc(new Date())');
    ok(sd.getElementById('alim').hidden === false && /Oggi hai seguito la dieta\?/.test((sd.querySelector('#alim-body .dieta-q') || {}).textContent || '') && sd.getElementById('dieta-cal') !== null,
       'dieta: nell\'Alimentazione la domanda di oggi in cima e il calendario');
    sw.eval('alimMeta()');
    ok(/segna la dieta di oggi/.test(sd.getElementById('meta-alim').textContent), 'dieta: nel menu la riga Alimentazione ricorda di segnarla');
    sd.querySelector('#alim-body [data-dq="si"]').click();
    ok(sw.eval('dietaLeggi().giorni[' + JSON.stringify(oggi) + ']') === 'si' && !sd.querySelector('#alim-body .dieta-q') && sd.querySelector('#dieta-cal [data-dg="' + oggi + '"]').classList.contains('si') && !/segna/.test(sd.getElementById('meta-alim').textContent),
       'dieta: «Sì» la segna, la domanda sparisce e il giorno diventa verde');
    /* tocco su un giorno: niente cambi a ripetizione, si apre la modifica con le due scelte */
    sd.querySelector('#dieta-cal [data-dg="' + oggi + '"]').click();
    { const cella = sd.querySelector('#dieta-cal [data-dg="' + oggi + '"]'), mod = sd.getElementById('dieta-mod');
      ok(sw.eval('dietaLeggi().giorni[' + JSON.stringify(oggi) + ']') === 'si' && cella.classList.contains('sel') && cella.querySelector('.cal-mat') && mod
         && mod.querySelector('[data-dv="si"]').classList.contains('scelto') && mod.querySelector('[data-dv="no"]') && mod.querySelector('[data-dv=""]'),
         'dieta: toccando un giorno non cambia niente: compare la matita e sotto la modifica con «Seguita» / «Non seguita» (e «Togli la scelta»)'); }
    sd.querySelector('#dieta-mod [data-dv="no"]').click();
    ok(sw.eval('dietaLeggi().giorni[' + JSON.stringify(oggi) + ']') === 'no' && sd.querySelector('#dieta-cal [data-dg="' + oggi + '"]').classList.contains('no') && !sd.getElementById('dieta-mod'),
       'dieta: «Non seguita» segna il giorno in rosso e chiude la modifica');
    sd.querySelector('#dieta-cal [data-dg="' + oggi + '"]').click(); sd.querySelector('#dieta-mod [data-dx]').click();
    ok(!sd.getElementById('dieta-mod') && sw.eval('dietaLeggi().giorni[' + JSON.stringify(oggi) + ']') === 'no', 'dieta: la ✕ chiude la modifica senza cambiare niente');
    sd.querySelector('#dieta-cal [data-dg="' + oggi + '"]').click(); sd.querySelector('#dieta-mod [data-dv=""]').click();
    ok(sw.eval('dietaLeggi().giorni[' + JSON.stringify(oggi) + ']') === undefined && sd.querySelector('#alim-body .dieta-q') !== null, 'dieta: «Togli la scelta» lo lascia vuoto, e la domanda torna');
    ok(!sd.getElementById('foto-nota') && !/rimpicciolite/.test(sd.body.textContent), 'foto progressi: niente più scritta sulle foto rimpicciolite');
    sd.querySelector('#dieta-cal [data-dm="-1"]').click();
    ok(sw.eval('DIETA_MESE') !== '' && sd.querySelector('#dieta-cal [data-dm="1"]').disabled === false, 'dieta: il calendario va al mese prima e torna avanti');
    ok(sw.eval('["Andamento del peso","Calendario della dieta","Oggi hai seguito la dieta?","⏱ Recupero finito","🍽 Com’è andata la dieta?","Scansione corporea","Analisi completata"].every(k=>TT.en[k])'), 'app cliente EN: i testi nuovi hanno la traduzione');
    /* schermata d'analisi della pesata (animazione da videogioco, grafica dell'app) */
    sw.HTMLMediaElement.prototype.play = function(){ sw.__suona = this.src; return Promise.resolve(); };
    sw.HTMLMediaElement.prototype.pause = function(){ sw.__suona = ''; };
    sw.eval('mostra("bil"); BIL.live=80.4; BIL.liveStato=1; bilStato("misura");');
    ok(sd.getElementById('scan').hidden === false && sw.eval('SCAN.fase') === 1 && /80,4/.test(sd.getElementById('scan-peso').textContent) && /musica-pesata\.mp3$/.test(sw.__suona || ''),
       'bilancia/analisi: col primo peso in diretta si apre la schermata d\'analisi e parte la traccia della pesata');
    sw.eval('BIL.liveStato=2; bilStato("misura"); for(let i=0;i<40;i++) scanPasso();');
    ok(sw.eval('SCAN.fase') === 2 && sw.eval('SCAN.prog') > 50 && /Peso stabile/.test(sd.getElementById('scan-log').textContent) && sd.querySelector('#scan .zona.att') !== null,
       'bilancia/analisi: peso fermo → analisi della composizione, un pezzo del corpo alla volta');
    { const p1 = sw.eval('SCAN.prog'); sw.eval('BIL.liveStato=1; bilStato("misura"); scanPasso();');
      ok(sw.eval('SCAN.prog') >= p1 && sw.eval('SCAN.fase') === 2, 'bilancia/analisi: la percentuale non torna mai indietro'); }
    sw.eval('BIL.ultima={peso:80.4, grasso:16.6, muscolo:62.1}; bilStato("fatto"); for(let i=0;i<30;i++) scanPasso();');
    ok(sw.eval('SCAN.fine') === true && sw.eval('SCAN.prog') === 100 && sd.getElementById('scan').classList.contains('fine') && /Analisi completata/.test(sd.getElementById('scan-tit').textContent)
       && /16,6 %/.test(sd.getElementById('scan-ris').textContent) && sw.__suona === '' && !sw.eval('SCAN.audio') && !sw.eval('SCAN.synth'),
       'bilancia/analisi: al risultato «Analisi completata», i valori, la musica si ferma');
    sd.getElementById('scan').click();
    ok(sd.getElementById('scan').hidden === true && sw.eval('SCAN.on') === false, 'bilancia/analisi: un tocco la chiude');
    sw.eval('BIL.liveStato=1; bilStato("misura"); bilStato("errore","spento");');
    ok(sd.getElementById('scan').hidden === true && sw.__suona === '', 'bilancia/analisi: se la bilancia si perde, la schermata si chiude e la musica si ferma');
    ok(!/#2ee9ff|Courier|scanlines|text-transform:uppercase/.test(sd.querySelector('style').textContent.slice(sd.querySelector('style').textContent.indexOf('#scan{'), sd.querySelector('style').textContent.indexOf('barra del timer di recupero'))),
       'bilancia/analisi: la schermata usa la grafica dell\'app (niente colori, caratteri o maiuscole da videogioco)');
    /* collegamento col QR del PC */
    { const q = s => sw.eval('JSON.stringify(qrCodiceDa(' + JSON.stringify(s) + '))');
      ok(q('TMS:ABCD-EFGH-JKLM-NPQR-STUV') === JSON.stringify({ codice: 'ABCDEFGHJKLMNPQRSTUV', hub: '' }) &&
         q('TMS:MARCO-ROSSI/ABCD-EFGH-JKLM-NPQR-STUV') === JSON.stringify({ codice: 'ABCDEFGHJKLMNPQRSTUV', hub: 'https://tms-hub.marco-rossi.workers.dev' }) &&
         q('TMS:HUB.PALESTRA.IT/ABCD-EFGH-JKLM-NPQR-STUV') === JSON.stringify({ codice: 'ABCDEFGHJKLMNPQRSTUV', hub: 'https://hub.palestra.it' }) &&
         q('https://esempio.it') === 'null' && q('TMS:ABC') === 'null' && q('TMS:-NO-/ABCD-EFGH-JKLM-NPQR-STUV') === 'null',
         'collegamento col QR: legge solo i QR del TMS col codice giusto, con l\'hub del personal (nome corto o indirizzo) o senza (l\'hub di prima)'); }
    ok(sw.eval('colHubDa("")') === '' && sw.eval('colHubDa(" Marco-Rossi ")') === 'https://tms-hub.marco-rossi.workers.dev' && sw.eval('colHubDa("https://tms-hub.marco-rossi.workers.dev/app/")') === 'https://tms-hub.marco-rossi.workers.dev' &&
       sw.eval('colHubDa("marco rossi")') === null && sw.eval('colHubCorto("https://tms-hub.marco-rossi.workers.dev")') === 'marco-rossi' && sw.eval('colHubCorto("https://hub.palestra.it")') === 'hub.palestra.it',
       'telefono: l\'hub si scrive col nome corto (vale tms-hub.<nome>.workers.dev) o con l\'indirizzo; un nome con gli spazi non va');
    ok(sd.getElementById('col-qr').hidden === true, 'collegamento col QR: senza il lettore di Android il pulsante non c\'è (si scrive il codice)');
    sw.BarcodeDetector = function(){ this.detect = () => Promise.resolve([{ rawValue: 'TMS:MARCO-ROSSI/ABCD-EFGH-JKLM-NPQR-STUV' }]); };
    let fermata = 0;
    Object.defineProperty(sw.navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop(){ fermata++; } }] }) } });
    await sw.eval('qrApri()'); await settle(60);
    ok(sd.getElementById('qrscan').hidden === true && sd.getElementById('col-codice').value === 'ABCD-EFGH-JKLM-NPQR-STUV' && sd.getElementById('col-hub').value === 'marco-rossi' && fermata === 1,
       'collegamento col QR: inquadrato il QR, hub e codice entrano da soli, la fotocamera si spegne e il collegamento parte');
    sub.window.close();
  }
  /* v1.5: scheda FISSA (modificabile:false) → niente aggiungi/modifica/elimina/★, ma il timer resta */
  {
    const schedaFissa = JSON.parse(JSON.stringify(schedaCli)); schedaFissa.modificabile = false; schedaFissa.righe[0].rest = '1:30';
    const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
      beforeParse(win){ win.localStorage.setItem('tms-scheda-lang','it'); win.localStorage.setItem('tms-scheda-corrente', JSON.stringify(schedaFissa)); } });
    await settle(400);
    const sd = sub.window.document;
    sd.getElementById('vai-scheda').click();
    ok(sub.window.eval('canEdit()') === false, 'app cliente/fissa: canEdit() = false');
    ok(sd.querySelector('[data-add]') === null && sd.querySelector('[data-del]') === null && sd.querySelector('[data-edit]') === null && sd.querySelector('[data-star]') === null, 'app cliente/fissa: nessun comando di modifica (➕ 🗑 ✎ ★)');
    ok(sd.querySelector('[data-rec]') !== null, 'app cliente/fissa: il timer di recupero resta disponibile');
    ok(sd.getElementById('s-0') !== null && +sd.getElementById('s-0').value === schedaFissa.righe[0].serie, 'app cliente/fissa: i campi da compilare restano (sola compilazione, come prima)');
    sub.window.close();
  }
  /* Δ TL per SET (richiesta Marco): ogni set incrementale ha il suo Δ vs il set di pari posizione */
  ok(Array.isArray(w.eval('lastBlockSets("__inesistente__",1)')) && w.eval('lastBlockSets("__inesistente__",1)').length === 0, 'lastBlockSets: array vuoto se l\'esercizio non è nello storico');
  w.eval('DOC.storico.push({scheda:202699,esercizio:"Squat con bilanciere",seduta:1,serie:1,rip:5,peso:100,test:false,macro:"Gambe"},{scheda:202699,esercizio:"Squat con bilanciere",seduta:1,serie:1,rip:5,peso:110,test:false,macro:"Gambe"});');
  { const s = w.eval('lastBlockSets("Squat con bilanciere",1)'); ok(Array.isArray(s) && s.length === 2 && s[1] > s[0], 'lastBlockSets: TL dei due set in ordine (110 kg > 100 kg)'); }
  w.eval('schedaMode="settimanale"; DOC.scheda.settimanale=[{giorno:"Lunedì",esercizio:"Squat con bilanciere",serie:1,rip:5,peso:105,rir:""},{giorno:"Lunedì",esercizio:"Squat con bilanciere",serie:1,rip:5,peso:115,rir:""}]; showTab("allenamento");');
  { const trs = [...d.querySelectorAll('#panel-allenamento tbody tr[data-i]')];
    ok(trs.length === 2 && /%/.test(trs[0].children[10].textContent) && /%/.test(trs[1].children[10].textContent), 'Δ TL per set: ENTRAMBI i set incrementali mostrano il proprio Δ (non solo il primo)');
    ok(trs[0].children[10].textContent.includes('▲') && trs[1].children[10].textContent.includes('▲'), 'Δ TL per set: set 1 (105 vs 100) e set 2 (115 vs 110) entrambi in crescita'); }
  /* Co-pilota LED passivo (richiesta Marco): pallino accanto al Peso, solo visivo, zero scrittura */
  ok(Array.isArray(w.eval('lastBlockPesi("Squat con bilanciere",1)')) && w.eval('lastBlockPesi("Squat con bilanciere",1)').join(',') === '100,110', 'LED: lastBlockPesi = pesi dei set della scorsa scheda');
  { const tr0 = d.querySelector('#panel-allenamento tbody tr[data-i="0"]');
    const led0 = tr0.children[0].querySelector('.carico-led');  /* nella cella esercizio, accanto alle frecce ▲▼ */
    ok(led0 !== null && led0.style.display !== 'none', 'LED: pallino visibile accanto alle frecce ▲▼ (con storico del set)'); }
  ok(w.eval('caricoLED(130,100,null,null).level') === 'danger', 'LED soglie: +30% → 🔴 (salto troppo grande)');
  ok(w.eval('caricoLED(115,100,null,null).level') === 'warn', 'LED soglie: +15% → 🟡 (aumento deciso)');
  ok(w.eval('caricoLED(105,100,null,null).level') === 'ok', 'LED soglie: +5% → 🟢 (progressione sensata)');
  ok(w.eval('caricoLED(80,100,null,null).level') === 'warn', 'LED soglie: calo marcato −20% → 🟡 (scarico?)');
  ok(w.eval('caricoLED(106,100,1,null).level') === 'warn', 'LED soglie: aumento ma scorsa al limite (RIR≤1) → 🟡');
  ok(w.eval('caricoLED(105,100,null,{sovraccarico:true,acwr:1.7}).level') === 'danger', 'LED soglie: aumento con ACWR>1.5 → 🔴 (meglio scaricare)');
  ok(w.eval('caricoLED(0,100,null,null)') === null && w.eval('caricoLED(105,0,null,null)') === null, 'LED: niente pallino senza peso o senza storico del set');
  w.eval('DOC.storico.pop(); DOC.storico.pop();');
  /* 2026-09-08: via le frecce ▲▼ di riordino (Marco: «non servono») — la riga sotto il
     nome era affollata e con l'etichetta del corpo libero andava a capo */
  ok(d.querySelector('#panel-allenamento [data-mvup]') === null && d.querySelector('#panel-allenamento [data-mvdn]') === null,
     'Pesi: via le frecce ▲▼ dalla cella esercizio');
  /* ＋set: il nuovo set deve finire SUBITO SOTTO quello da cui nasce, non in fondo */
  { w.eval('DOC.scheda.settimanale=[{giorno:"Lunedì",esercizio:"Squat con bilanciere",serie:3,rip:5,peso:100},{giorno:"Lunedì",esercizio:"Panca piana con bilanciere - presa media",serie:3,rip:8,peso:70},{giorno:"Martedì",esercizio:"Stacco da terra con bilanciere",serie:3,rip:5,peso:120}]; renderAllenamento();');
    d.querySelector('#panel-allenamento tbody tr[data-i="0"] [data-set]').click();
    const ordine = w.eval('DOC.scheda.settimanale.map(r=>r.esercizio+"|"+r.giorno).join(" / ")');
    ok(w.eval('DOC.scheda.settimanale.length') === 4 && w.eval('DOC.scheda.settimanale[1].esercizio') === 'Squat con bilanciere',
       'Pesi/＋set: il set nuovo si infila subito sotto il suo (' + ordine.slice(0, 90) + '…)');
    ok(w.eval('DOC.scheda.settimanale[3].giorno') === 'Martedì', 'Pesi/＋set: non finisce in fondo alla scheda'); }
  /* ── 2026-09-08 — ELIMINA per settimana, al posto di «Annulla ultimo» ── */
  ok(d.getElementById('btn-undo-sched') === null && w.eval('typeof undoScheda') === 'undefined',
     'Storico: via «Annulla ultimo» (sapeva togliere solo l\'ultima scheda)');
  { w.eval('DOC.storico=[{scheda:202601,esercizio:"Squat con bilanciere",macro:"Gambe",serie:3,rip:5,peso:100},{scheda:202602,esercizio:"Panca piana con bilanciere - presa media",macro:"Pettorali",serie:3,rip:8,peso:70}]; stFilt={esercizio:"",macro:"",scheda:""}; showTab("storico");');
    const bottoni = [...d.querySelectorAll('#panel-storico [data-delsched]')];
    ok(bottoni.length === 2, 'Storico: un tasto ELIMINA nella barra nera di OGNI settimana (' + bottoni.length + ')');
    /* la conferma è un modale DELL'APP, non più la finestra grigia di sistema */
    bottoni.find(b => b.dataset.delsched === '202601').click();
    ok(d.getElementById('cc-si') !== null && d.getElementById('cc-no') !== null,
       'Storico: la conferma è un modale in stile app (non il confirm di Windows)');
    ok(w.eval('DOC.storico.length') === 2, 'Storico: finché non confermi non viene tolto nulla');
    d.getElementById('cc-si').click();
    ok(w.eval('DOC.storico.length') === 1 && w.eval('DOC.storico[0].scheda') === 202602,
       'Storico: elimina la settimana scelta, non l\'ultima (resta la 202602)');
    /* si può togliere una settimana in mezzo: era proprio il limite del vecchio Annulla */
    ok(w.eval('typeof eliminaScheda') === 'function', 'Storico: eliminaScheda disponibile'); }
  /* stesso approccio per le misure */
  { w.eval('DOC.storico_io=[{scheda:202601,peso:70},{scheda:202602,peso:71}]; showTab("storicocorpo");');
    const bm = [...d.querySelectorAll('#panel-storicocorpo [data-delmis]')];
    ok(bm.length === 2, 'Misure: un tasto ELIMINA per ogni rilevazione (' + bm.length + ')');
    bm.find(b => b.dataset.delmis === '202601').click();
    d.getElementById('cc-si').click();
    ok(w.eval('DOC.storico_io.length') === 1 && w.eval('DOC.storico_io[0].scheda') === 202602,
       'Misure: elimina la rilevazione scelta'); }
  w.eval('showTab("allenamento")');
  /* ── manici di trascinamento al posto delle frecce ▲▼ ── */
  { w.eval('DOC.scheda.settimanale=[{giorno:"Lunedì",esercizio:"Squat con bilanciere",serie:3,rip:5,peso:100},{giorno:"Lunedì",esercizio:"Curl con bilanciere",serie:3,rip:10,peso:30}]; renderAllenamento();');
    const manici = d.querySelectorAll('#panel-allenamento tr[data-i] .drag-h');
    ok(manici.length === 2, 'Riordino: un manico di trascinamento per ogni riga della scheda (' + manici.length + ')');
    ok(d.querySelector('#panel-allenamento tr[data-i]').ondragstart !== null &&
       d.querySelector('#panel-allenamento tr[data-i]').ondrop !== null,
       'Riordino: le righe rispondono a trascinamento e rilascio');
    ok(d.querySelectorAll('#panel-allenamento [data-up],#panel-allenamento [data-down]').length === 0,
       'Riordino: nessuna freccia ▲▼ rimasta in giro'); }
  /* ── ⚖ Bilanciamento della settimana in costruzione (cardio escluso) ── */
  { w.eval('DOC.scheda.settimanale=[{giorno:"Lunedì",esercizio:"Squat con bilanciere",serie:4,rip:5,peso:100},{giorno:"Lunedì",esercizio:"Panca piana con bilanciere - presa media",serie:3,rip:8,peso:70}]; renderAllenamento();');
    ok(d.getElementById('btn-bilanc') === null && d.getElementById('btn-colonne') !== null, 'Pesi: niente più pulsante Bilanciamento (la ragnatela è nel pannello accanto alla scheda), resta Colonne');
    const bil = JSON.parse(w.eval('JSON.stringify(bilanciamentoSerie())'));
    const o = bil.per;
    ok(o['Gambe'] === 4 && o['Pettorali'] === 3, 'Bilanciamento: serie piene sui muscoli primari (Gambe 4, Pettorali 3)');
    ok(o['Spalle'] === 1.5 && o['Braccia'] === 1.5, 'Bilanciamento: mezza serie ai secondari (3 di panca → Spalle e Braccia 1,5)');
    ok(o['Schiena'] === 2, 'Bilanciamento: i secondari contano anche fuori dal macro (squat → lombari → Schiena 2)');
    ok(bil.tot === 7, 'Bilanciamento: «serie in scheda» resta il conteggio reale (7), non la somma delle quote');
    ok(!('Cardio' in o), 'Bilanciamento: il Cardio è ESCLUSO da questo grafico (richiesta di Marco)');
    ok(w.eval('quoteGruppi("Girata e spinta (clean and press)").Spalle') === 1,
       'quoteGruppi: un muscolo sia primario sia secondario vale 1, non 1,5');
    ok(bil.dir.spinta === 3 && bil.dir.trazione === 0,
       'Bilanciamento: Spinta·Trazione conta solo la parte alta (panca = spinta, squat senza direzione)');
    ok(w.eval('direzioneOf("Trazioni presa supina (chin-up)")') === 'trazione',
       'direzioneOf: il gran dorsale come primario dà trazione');
    ok(w.eval('direzioneOf("Curl con bilanciere")') === '' && w.eval('direzioneOf("Alzate laterali")') === '',
       'direzioneOf: gli ISOLAMENTI restano fuori (un curl non è una trazione, le alzate laterali non una spinta)');
    ok(w.eval('RIF_GRUPPO.Braccia.max > RIF_GRUPPO.Pettorali.max') && w.eval('RIF_GRUPPO.Core.sotto') === 0,
       'Fasce: una per gruppo (Braccia più larga dei Pettorali), e il Core non viene mai segnalato come scarso');
    /* riordino per trascinamento: il gesto non è provabile in jsdom, l'aritmetica sì */
    { const abc = () => w.eval('JSON.stringify(spostaRiga([{n:"a",giorno:"Lun"},{n:"b",giorno:"Lun"},{n:"c",giorno:"Lun"}],0,2,true).map(function(x){return x.n;}))');
      ok(abc() === '["b","c","a"]', 'spostaRiga: trascinata in fondo (rilascio sotto) → a va per ultima');
      ok(w.eval('JSON.stringify(spostaRiga([{n:"a"},{n:"b"},{n:"c"}],2,0,false).map(function(x){return x.n;}))') === '["c","a","b"]',
         'spostaRiga: trascinata in cima (rilascio sopra) → c va per prima');
      ok(w.eval('JSON.stringify(spostaRiga([{n:"a"},{n:"b"},{n:"c"}],0,1,false).map(function(x){return x.n;}))') === '["a","b","c"]',
         'spostaRiga: rilascio sopra la riga seguente non cambia nulla (niente scarti di indice)');
      ok(w.eval('spostaRiga([{n:"a",giorno:"Lunedì"},{n:"b",giorno:"Venerdì"}],0,1,true)[1].giorno') === 'Venerdì',
         'spostaRiga: portando una riga in un altro giorno le cambia anche il giorno');
      ok(w.eval('JSON.stringify(spostaRiga([{n:"a"},{n:"b"}],0,5,true).map(function(x){return x.n;}))') === '["a","b"]',
         'spostaRiga: indice fuori portata → array intatto'); }
    w.eval('bilanciamentoModal()');
    const hb = d.getElementById('modal').innerHTML;
    ok(/Bilanciamento|Balance/.test(hb) && d.querySelector('#modal svg') !== null,
       'Bilanciamento: si apre col radar delle serie per gruppo');
    ok(/fill-rule="evenodd"/.test(hb), 'Bilanciamento: il radar disegna la fascia di riferimento 10-20 serie');
    ok(/lbl-fuori/.test(hb), 'Bilanciamento: i gruppi fuori fascia hanno l\'etichetta in rosso');
    /* 18/11/2026: giorni che partono dal 6 (set copiato, giorni aggiunti dopo e vecchi tolti) → «Rinumera da 1» */
    { const salva = w.eval('JSON.stringify({s:DOC.scheda.settimanale, r:DOC.scheda.rpe, w:DOC.scheda.riscaldamento})');
      w.eval('closeModal(); schedaMode="settimanale"; DOC.scheda.settimanale=[' +
        '{giorno:"Giorno 6",esercizio:"Squat con bilanciere",serie:3,rip:5,peso:80},{giorno:"Giorno 6",esercizio:"Panca piana con bilanciere - presa media",serie:3,rip:8,peso:60},' +
        '{giorno:"Giorno 8",esercizio:"Stacco da terra con bilanciere",serie:3,rip:5,peso:100},{giorno:"Giorno 9",esercizio:"Military press in piedi",serie:3,rip:8,peso:40}];' +
        'DOC.scheda.rpe=DOC.scheda.rpe||{}; DOC.scheda.rpe.settimanale={"Giorno 6":{rpe:7,min:60},"Giorno 8":{rpe:8,min:55},"Giorno 1":{rpe:9,min:10}};' +
        'DOC.scheda.riscaldamento=DOC.scheda.riscaldamento||{}; DOC.scheda.riscaldamento.settimanale=[{giorno:"Giorno 9",esercizio:"Cyclette",serie:1,rip:5}];' +
        'renderAllenamento();');
      ok(d.getElementById('giorni-avviso') !== null && /6, 8, 9/.test(d.getElementById('giorni-avviso').textContent),
         'giorni che non partono da 1: nei Pesi l\'avviso li elenca (6, 8, 9) con «Rinumera da 1»');
      d.getElementById('btn-rinumera').click(); await settle(20);
      const sc = JSON.parse(w.eval('JSON.stringify({g:DOC.scheda.settimanale.map(function(r){return r.giorno;}), r:DOC.scheda.rpe.settimanale, w:DOC.scheda.riscaldamento.settimanale[0].giorno})'));
      ok(sc.g.join(',') === 'Giorno 1,Giorno 1,Giorno 2,Giorno 3' && sc.w === 'Giorno 3',
         'Rinumera da 1: i giorni diventano 1, 2, 3 nello stesso ordine, riscaldamento compreso');
      ok(sc.r['Giorno 1'] && sc.r['Giorno 1'].rpe === 7 && sc.r['Giorno 2'].rpe === 8 && !sc.r['Giorno 6'] && !sc.r['Giorno 8'],
         'Rinumera da 1: la fatica delle sedute segue il suo giorno (e un vecchio «Giorno 1» rimasto senza righe non la copre)');
      ok(d.getElementById('giorni-avviso') === null && w.eval('giorniDaRinumerare()') === null, 'Rinumera da 1: poi l\'avviso sparisce');
      /* 01/12/2026 (scheda vera di Marco): giorni 6–9 nella scheda, ma il riscaldamento ha ancora i giorni 1–5 di un set copiato.
         Prima l'avviso non compariva (1…9 sembravano di seguito). */
      w.eval('DOC.scheda.settimanale=[{giorno:"Giorno 6",esercizio:"Squat con bilanciere",serie:3,rip:5,peso:80},{giorno:"Giorno 7",esercizio:"Military press in piedi",serie:3,rip:8,peso:40}];' +
        'DOC.scheda.riscaldamento.settimanale=[{giorno:"Giorno 1",esercizio:"Cyclette",min:5},{giorno:"Giorno 2",esercizio:"Cyclette",min:5},{giorno:"Giorno 7",esercizio:"Ellittica",min:8}]; renderAllenamento();');
      ok(d.getElementById('giorni-avviso') !== null && /6, 7/.test(d.getElementById('giorni-avviso').textContent) && /riscaldamento dei giorni 1, 2/.test(d.getElementById('giorni-avviso').textContent),
         'giorni 6–7 con un riscaldamento rimasto dei giorni 1–2: l\'avviso compare e dice che quel riscaldamento si toglie');
      d.getElementById('btn-rinumera').click(); await settle(20);
      { const r = JSON.parse(w.eval('JSON.stringify({g:DOC.scheda.settimanale.map(function(r){return r.giorno;}), w:DOC.scheda.riscaldamento.settimanale})'));
        ok(r.g.join(',') === 'Giorno 1,Giorno 2' && r.w.length === 1 && r.w[0].giorno === 'Giorno 2' && r.w[0].esercizio === 'Ellittica',
           'Rinumera da 1: 6 e 7 diventano 1 e 2; resta solo il riscaldamento del vecchio giorno 7, che ora è il 2'); }
      w.eval('(function(o){ DOC.scheda.settimanale=o.s; DOC.scheda.rpe=o.r; DOC.scheda.riscaldamento=o.w; renderAllenamento(); })(' + salva + ')'); }
    ok(!/fill-rule="evenodd"/.test(w.eval('radarChart([{label:"A",value:3},{label:"B",value:9}])')),
       'radarChart: senza opts.rif nessuna fascia, il radar di Progressi resta com\'è');
    /* ── ragnatela = DISTRIBUZIONE, non quantità (Marco 2026-09-29: «forma e proporzione») ── */
    { const q = JSON.parse(w.eval('JSON.stringify(distribuzione(bilanciamentoSerie().per))'));
      const somma = Object.values(q).reduce((a, b) => a + b, 0);
      ok(Math.abs(somma - 100) < 1e-9, 'distribuzione: le quote dei gruppi dei pesi fanno 100%');
      ok(!('Cardio' in q), 'distribuzione: il Cardio non entra (cambierebbe la quota di tutti gli altri)');
      const per = '{"Gambe":20,"Pettorali":9,"Schiena":22,"Spalle":18,"Braccia":22,"Core":3}';
      const doppio = '{"Gambe":40,"Pettorali":18,"Schiena":44,"Spalle":36,"Braccia":44,"Core":6}';
      ok(w.eval('radarChart(vociDistribuzione(' + per + '))') === w.eval('radarChart(vociDistribuzione(' + doppio + '))'),
         'distribuzione: stessa distribuzione con volume DOPPIO → identico disegno (conta la forma, non il totale)');
      ok(w.eval('JSON.stringify(distribuzione({}))') === '{"Gambe":0,"Pettorali":0,"Schiena":0,"Spalle":0,"Braccia":0,"Core":0}',
         'distribuzione: senza lavoro tutto a zero (niente divisioni per zero)');
      /* scheda sbilanciata come quella di Marco: poche gambe → etichetta rossa sulle Gambe */
      const marco = '{"Gambe":19.5,"Pettorali":19,"Schiena":28.5,"Spalle":33.5,"Braccia":40,"Core":10}';
      const svg = w.eval('radarChart(vociDistribuzione(' + marco + ',null,{fasce:RIF_QUOTA}))');
      ok(/class="lbl lbl-fuori"[^>]*>Gambe 13%</.test(svg), 'distribuzione: gambe al 13% (fascia storica 19–33) → etichetta «Gambe 13%» in rosso');
      ok(/>Schiena 19%</.test(svg) && !/lbl-fuori[^>]*>Schiena/.test(svg), 'distribuzione: schiena al 19%, dentro fascia → etichetta normale'); }
    ok(/>Gambe \d+%</.test(hb), 'Bilanciamento: la ragnatela etichetta ogni gruppo con la sua quota in %');
    w.eval('closeModal()'); }
  /* ── riferimenti della ragnatela (2026-11-13): esperienza × tipo, fonti, dirette/indirette ── */
  { const GR6 = ['Gambe', 'Pettorali', 'Schiena', 'Spalle', 'Braccia', 'Core'];
    const J = s => JSON.parse(w.eval('JSON.stringify(' + s + ')'));
    w.eval('delete DOC.dati_utente.rifDistr; delete DOC.dati_utente.esperienza; delete DOC.scheda.tipoAllenamento;');
    const nR = J('{sch:RIF_DISTR.voci.filter(function(v){return v.raccolta==="schede"}).length, stu:RIF_DISTR.voci.filter(function(v){return v.raccolta==="studi"}).length}');
    ok(nR.sch > 60 && nR.stu > 0, 'Riferimenti: due raccolte che non si mescolano (schede ' + nR.sch + ', protocolli di studio ' + nR.stu + ')');
    ok(w.eval('RIF_DISTR.voci.every(function(v){ return v.id && v.fonte && v.D.length===6 && v.I.length===6 && v.eD.length===6 && v.eI.length===6; })'),
       'Riferimenti: ogni voce ha id, fonte e serie dirette e indirette per i 6 gruppi, nei due conteggi');
    ok(w.eval('RIF_DISTR.fonti.every(function(f){ return !!f.licenza; }) && RIF_DISTR.voci.every(function(v){ return RIF_DISTR.fonti.some(function(f){ return f.id===v.fonte; }); })'),
       'Riferimenti: ogni fonte dichiara la licenza e ogni voce rimanda a una fonte registrata');
    ok(w.eval('RIF_DISTR.raccolte.studi.record_corpus') === 359 && w.eval('RIF_DISTR.raccolte.studi.esclusi["nessun elenco di esercizi (solo numero, serie per esercizio e test di forza)"]') === 250,
       'Riferimenti: dei 359 record del corpus si dice quanti non reggono la distribuzione e perché (250 senza elenco esercizi)');
    const rc0 = J('rifCalcola()');
    ok(rc0.stato === 'solido' && rc0.n >= 61 && rc0.o.raccolta === 'schede' && rc0.esp === '' && rc0.tipo === '',
       'Riferimento predefinito: schede equilibrate, tutte le esperienze e tutti i tipi (' + rc0.n + ' schede, ' + rc0.fonti.length + ' fonti)');
    const RQ = J('RIF_QUOTA');
    /* 14/11/2026: con Liftosaur e il riconoscimento dei nomi migliorato le schede sono 216 (109
       equilibrate) e la fascia predefinita si allarga fino a 4 punti (Gambe 16–37 invece di 19–33) */
    ok(GR6.every(g => Math.abs(rc0.fasce[g].min - RQ[g].min) <= 4 && Math.abs(rc0.fasce[g].max - RQ[g].max) <= 4),
       'Riferimento predefinito: fasce entro 4 punti da quelle storiche (RIF_QUOTA) · ' + GR6.map(g => g + ' ' + rc0.fasce[g].min + '–' + rc0.fasce[g].max).join(', '));
    /* l'esperienza viene dall'anagrafica, il tipo dal Training Set */
    w.eval('DOC.dati_utente.esperienza="principiante"; DOC.scheda.tipoAllenamento="ipertrofia";');
    const rc1 = J('rifCalcola()');
    ok(rc1.esp === 'principiante' && rc1.tipo === 'ipertrofia' && rc1.voci.every(v => v.esperienza === 'principiante' && v.tipi.includes('ipertrofia')),
       'Riferimento: esperienza dall\'anagrafica, tipo dal Training Set, e solo voci di quel profilo (' + rc1.n + ')');
    ok(rc1.n < rc0.n && rc1.fonti.length >= 1, 'Riferimento: filtrando, le voci calano e le fonti restano contate');
    /* il tipo viaggia col suo Training Set */
    w.eval('ensureSets(); var _b=DOC.scheda.setAttivo; creaTrainingSet("ProvaForza","__vuota__");');
    ok(!w.eval('DOC.scheda.tipoAllenamento'), 'Training Set nuovo e vuoto: senza tipo di allenamento');
    w.eval('DOC.scheda.tipoAllenamento="forza"; switchTrainingSet(_b);');
    ok(w.eval('DOC.scheda.tipoAllenamento') === 'ipertrofia' && w.eval('DOC.scheda.setsSalvati.ProvaForza.tipoAllenamento') === 'forza',
       'Training Set: ognuno tiene il suo tipo di allenamento (Base ipertrofia, ProvaForza forza)');
    ok(w.eval('tipoScheda("ProvaForza")') === 'forza' && J('rifCalcola(null,{set:"ProvaForza"})').tipo === 'forza',
       'Riferimento: in Progressi, filtrando un Training Set, vale il tipo di quel set');
    w.eval('delete DOC.scheda.setsSalvati.ProvaForza; DOC.scheda.setsOrdine=DOC.scheda.setsOrdine.filter(function(n){return n!=="ProvaForza";}); renderAllenamento();');
    /* dati insufficienti: niente fascia, e lo si scrive (nessuna scheda pubblicata di resistenza muscolare) */
    const POCO = '{raccolta:"schede", esperienza:"", tipo:"resistenza"}';
    const rcPoco = J('rifCalcola(' + POCO + ')');
    ok(rcPoco.stato === 'insufficiente' && rcPoco.fasce === null, 'Riferimento: con meno di 5 voci i dati sono INSUFFICIENTI e la fascia non c\'è');
    const per = '{"Gambe":20,"Pettorali":9,"Schiena":22,"Spalle":18,"Braccia":22,"Core":3}';
    ok(!/fill-rule="evenodd"/.test(w.eval('radarChart(vociDistribuzione(' + per + ',null,rifCalcola(' + POCO + ')))')),
       'Ragnatela: con dati insufficienti non disegna nessuna fascia');
    ok(/Dati insufficienti/.test(w.eval('rifDidascalia(rifCalcola(' + POCO + '))')),
       'Didascalia: dice «Dati insufficienti» con voci e fonti contate');
    /* fonti aggiunte il 14/11/2026: Liftosaur (schede) e studi ad accesso aperto fuori dal corpus */
    const lif = J('RIF_DISTR.voci.filter(function(v){ return v.fonte==="liftosaur"; })');
    ok(lif.length >= 30 && lif.every(v => v.raccolta === 'schede' && /^https:\/\/www\.liftosaur\.com\/programs\//.test(v.url) && v.stato && v.origine_esperienza),
       'Riferimenti: i programmi Liftosaur sono schede, ognuna con indirizzo, stato e origine del livello (' + lif.length + ')');
    ok(/AGPL/.test(w.eval('RIF_DISTR.fonti.find(function(f){ return f.id==="liftosaur"; }).licenza')),
       'Riferimenti: la fonte Liftosaur dichiara la licenza del repository');
    const agg = J('RIF_DISTR.voci.filter(function(v){ return v.raccolta==="studi" && !(v.record_ids||[]).length; })');
    /* 15/11/2026: due articoli del J Sports Sci Med (2016, 2018) non hanno DOI: vale l'indirizzo PMC */
    ok(agg.length >= 10 && agg.every(v => v.url && v.stato === 'trascrizione TMS da verificare' &&
         (J('RIF_DISTR.fonti.find(function(f){ return f.id==="' + v.fonte + '"; })').doi || /pmc\.ncbi\.nlm\.nih\.gov\/articles\/PMC\d+/.test(v.url))),
       'Riferimenti: gli studi aggiunti fuori dal corpus hanno DOI (o indirizzo PMC), indirizzo e stato «da verificare» (' + agg.length + ')');
    /* 15/11/2026: schede trascritte dal web da agenti di ricerca e riviste una per una */
    const web = J('RIF_DISTR.voci.filter(function(v){ return v.id.indexOf("web:")===0; })');
    ok(web.length >= 40 && web.every(v => v.raccolta === 'schede' && /^https?:\/\//.test(v.url) && /rivista da Claude|aggiunta da Claude/.test(v.stato) &&
         J('RIF_DISTR.fonti.find(function(f){ return f.id==="' + v.fonte + '"; })').licenza),
       'Riferimenti: le schede trovate sul web hanno indirizzo, stato della revisione e fonte con licenza (' + web.length + ')');
    ok(J('RIF_DISTR.voci.filter(function(v){ return v.raccolta==="schede" && v.tipi.indexOf("powerlifting")>=0; }).length') >= 15 &&
       J('RIF_DISTR.voci.filter(function(v){ return v.raccolta==="schede" && v.sesso==="F"; }).length') >= 25,
       'Riferimenti: con le schede dal web il powerlifting e le schede per donne hanno abbastanza voci');
    /* schede generate da Fable (Marco, 15/11/2026): solo come ripiego dove le voci reali sono meno di 5,
       con l'interruttore acceso (spento di serie) e sempre con l'avvertimento */
    const fab = J('RIF_DISTR.voci.filter(function(v){ return v.generata; })');
    ok(fab.length >= 150 && fab.every(v => v.fonte === 'fable' && v.raccolta === 'schede' && /^Fable · /.test(v.titolo) && /non è una scheda reale/.test(v.stato)) &&
       /NON sono schede reali/.test(w.eval('RIF_DISTR.fonti.find(function(f){ return f.id==="fable"; }).licenza')),
       'Fable: le schede generate sono marcate (generata, fonte «fable», titolo «Fable ·», stato e licenza lo dicono) (' + fab.length + ')');
    ok(w.eval('rifImpost({}).fable') === false && !J('rifCalcola()').fable && !J('rifCalcola(' + POCO + ')').fable,
       'Fable: spento di serie, anche dove i dati reali mancano');
    ok(w.eval('rifVociContesto(rifImpost({fable:true})).every(function(v){ return !v.generata; })'),
       'Fable: le voci reali (tabella, conteggi) non contano mai le schede generate');
    ok(w.eval('rifVociFable(rifImpost({fable:true})).every(function(v){ return v.equilibrata; })') &&
       w.eval('rifVociFable(rifImpost({fable:true, soloEquilibrate:false})).some(function(v){ return !v.equilibrata; })'),
       'Fable: anche le schede generate passano dal filtro «solo equilibrate» (Marco, 15/11/2026)');
    const POCOF = '{raccolta:"schede", esperienza:"", tipo:"resistenza", fable:true}';
    const rcF = J('rifCalcola(' + POCOF + ')');
    ok(rcF.fable && rcF.nReali < 5 && rcF.n >= 5 && rcF.voci.every(v => v.generata) && GR6.every(g => rcF.fasce[g].generata && rcF.fasce[g].indicativa),
       'Fable: acceso, dove le voci reali sono meno di 5 la fascia viene SOLO dalle schede generate, tratteggiata (' + rcF.nReali + ' reali, ' + rcF.n + ' Fable)');
    ok(/Fascia ipotizzata da Fable: schede generate, non reali/.test(w.eval('rifDidascalia(rifCalcola(' + POCOF + '))')) &&
       /var\(--violet\)/.test(w.eval('radarChart(vociDistribuzione(' + per + ',null,rifCalcola(' + POCOF + ')))')),
       'Fable: la didascalia avverte che le schede sono generate e la fascia della ragnatela è viola');
    const rcPieno = J('rifCalcola({raccolta:"schede", esperienza:"", tipo:"ipertrofia", fable:true})');
    ok(!rcPieno.fable && rcPieno.n >= 5 && rcPieno.voci.every(v => !v.generata) && !/Fable/.test(w.eval('rifDidascalia(rifCalcola({raccolta:"schede", esperienza:"", tipo:"ipertrofia", fable:true}))')),
       'Fable: acceso, dove le voci reali bastano non entra e non si mescola (' + rcPieno.n + ' reali)');
    ok(J('rifCalcola({raccolta:"studi", esperienza:"", tipo:"potenza", fable:true})').voci.every(v => !v.generata),
       'Fable: nei protocolli di studio non entra mai');
    /* riquadro: interruttore, caselle «+F», salvato nel profilo solo se acceso */
    w.eval('rifDistrModal("tab")');
    const chk = w.document.querySelector('#rif-corpo [data-k="fable"]');
    ok(chk && !chk.checked && !w.document.querySelector('#rif-corpo .rif-f'), 'Fable: nel riquadro c\'è l\'interruttore, spento, e nessuna casella coperta da Fable');
    chk.checked = true; chk.onchange();
    ok(w.document.querySelectorAll('#rif-corpo .rif-cella.is-fable .rif-f').length >= 3 && /coperta da schede generate da Fable/.test(w.document.querySelector('#rif-corpo .rif-leg').textContent),
       'Fable: acceso, le caselle con meno di 5 voci reali mostrano «+F» e la legenda lo spiega');
    w.document.querySelector('#rif-corpo .rif-cella[data-e=""][data-x="resistenza"]').onclick();
    ok(/Schede generate da Fable, non reali/.test(w.document.querySelector('#rif-corpo .rif-fable-box').textContent) &&
       w.document.querySelectorAll('#rif-corpo .rif-voci .pill.rif-fable').length >= 5,
       'Fable: scelta una casella coperta da Fable, il riepilogo avverte e ogni voce porta «generata da Fable»');
    w.document.getElementById('rif-ok').onclick();
    ok(w.eval('DOC.dati_utente.rifDistr && DOC.dati_utente.rifDistr.fable===true'), 'Fable: l\'interruttore si salva nel profilo');
    w.eval('delete DOC.dati_utente.rifDistr; closeModal();');
    ok(w.eval('RIF_DISTR.voci.every(function(v){ return !!v.stato; })'), 'Riferimenti: ogni voce dice come è stata letta (stato)');
    const rcAv = J('rifCalcola({raccolta:"studi", esperienza:"avanzato", tipo:""})');
    ok(rcAv.n >= w.eval('RIF_MIN_VOCI') && rcAv.fasce !== null, 'Riferimento: i protocolli di studio su avanzati reggono una fascia (' + rcAv.n + ' protocolli)');
    /* i protocolli presi da articoli aperti non sono «record del corpus»: si contano a parte */
    const rcSt = J('rifCalcola({raccolta:"studi", esperienza:"", tipo:""})');
    const recCorpus = w.eval('RIF_DISTR.voci.filter(function(v){ return v.raccolta==="studi"; }).reduce(function(a,v){ return a+(v.record_ids||[]).length; },0)');
    ok(rcSt.record === recCorpus && rcSt.aggiunti === agg.length && rcSt.n === rcSt.aggiunti + w.eval('RIF_DISTR.voci.filter(function(v){ return v.raccolta==="studi" && (v.record_ids||[]).length; }).length'),
       'Riferimento: negli studi si contano a parte i record del corpus (' + rcSt.record + ') e i protocolli da articoli aperti (' + rcSt.aggiunti + ')');
    const didSt = w.eval('rifDidascalia(rifCalcola({raccolta:"studi", esperienza:"", tipo:""}))');
    ok(didSt.includes(rcSt.record + ' record del corpus + ' + rcSt.aggiunti + ' da articoli ad accesso aperto'),
       'Didascalia: dice da dove vengono i protocolli (record del corpus + articoli ad accesso aperto)');
    ok(!/record del corpus/.test(w.eval('rifDidascalia(rifCalcola({raccolta:"studi", esperienza:"avanzato", tipo:"potenza"}))')),
       'Didascalia: senza protocolli del corpus non parla di record del corpus');
    ok(w.eval('EN["da articoli ad accesso aperto"]') === 'from open-access articles', 'EN: «da articoli ad accesso aperto» è tradotto');
    /* pochi dati: fascia tratteggiata */
    const indic = w.eval('(function(){ var E=["","principiante","intermedio","avanzato"], T=["","forza","ipertrofia","generale","resistenza"]; for(var i=0;i<E.length;i++) for(var j=0;j<T.length;j++){ var s={esperienza:E[i],tipo:T[j]}; var r=rifCalcola(s); if(r.stato==="indicativo") return JSON.stringify(s); } return ""; })()');
    if (indic) ok(/stroke-dasharray/.test(w.eval('radarChart(vociDistribuzione(' + per + ',null,rifCalcola(' + indic + ')))')),
       'Ragnatela: con 5-9 voci la fascia è tratteggiata (indicativa)');
    /* pesi delle serie: espliciti, modificabili, e il riferimento si ricalcola con gli stessi */
    const panca = 'Panca piana con bilanciere - presa media';
    w.eval('DOC.dati_utente.rifDistr={indiretta:0.25};');
    ok(J('quoteGruppi(' + JSON.stringify(panca) + ')').Spalle === 0.25, 'Pesi: la serie indiretta vale quanto scritto nel profilo (0,25)');
    const rcP = J('rifCalcola()');
    ok(GR6.some(g => rcP.fasce[g].max !== J('rifCalcola({tipo:"ipertrofia",esperienza:"principiante"})').fasce[g].max),
       'Pesi: cambiando il peso delle indirette cambiano anche le fasce del riferimento (stesso conteggio)');
    ok(/provvisori/.test(w.eval('rifDidascalia(rifCalcola())')), 'Didascalia: con pesi non predefiniti li mostra, marcati come provvisori');
    w.eval('DOC.dati_utente.rifDistr={metodo:"esterna"};');
    ok(w.eval('JSON.stringify(quoteGruppi(' + JSON.stringify(panca) + '))') === '{"Pettorali":1,"Spalle":1,"Braccia":1}',
       'Mappa esterna: la panca è diretta su petto, spalle e braccia (1,0 a tutti i motori primi)');
    ok(w.eval('(function(){ var M=RIF_DISTR.mappa_esterna.esercizi; var n=(DOC.esercizi||[]).map(function(e){return e.nome;}).find(function(x){ return !M[x] && (esLookup(x).muscoli_primari||[]).length; }); return !n || JSON.stringify(gruppiDI(n,"esterna"))===JSON.stringify(gruppiDI(n,"tms")); })()'),
       'Mappa esterna: un esercizio senza aggancio si conta col catalogo TMS');
    ok(w.eval('Object.values(RIF_DISTR.mappa_esterna.esercizi).every(function(m){ return m.st && m.e; })'), 'Mappa esterna: ogni aggancio porta id esterno e stato di convalida');
    w.eval('delete DOC.dati_utente.rifDistr;');
    ok(w.eval('JSON.stringify(quoteGruppi(' + JSON.stringify(panca) + '))') === '{"Pettorali":1,"Spalle":0.5,"Braccia":0.5}', 'Pesi: tolte le scelte, si torna a 1,0 / 0,5 col catalogo TMS');
    /* dirette e indirette distinte nell'elenco */
    w.eval('DOC.scheda.settimanale=[{giorno:"Lunedì",esercizio:"Squat con bilanciere",serie:4,rip:5,peso:100},{giorno:"Lunedì",esercizio:' + JSON.stringify(panca) + ',serie:3,rip:8,peso:70}]; renderAllenamento();');
    const bilDI = J('bilanciamentoSerie()');
    ok(bilDI.D.Pettorali === 3 && bilDI.I.Spalle === 3 && bilDI.per.Spalle === 1.5, 'Bilanciamento: serie dirette e indirette tenute a parte (Spalle: 3 indirette → 1,5)');
    ok(/bil-ind/.test(w.eval('bilRigheHTML(bilanciamentoSerie().per,bilanciamentoSerie())')) && /dirette/.test(d.getElementById('pesi-side').textContent),
       'Serie per gruppo: barra divisa fra dirette e indirette, con la legenda dei pesi');
    /* selettore del tipo nella barra Pesi */
    const ta = d.getElementById('tipo-allen');
    ok(ta && ta.value === 'ipertrofia', 'Pesi: il selettore «Tipo di allenamento» mostra il tipo del Training Set attivo');
    ta.value = 'forza'; ta.dispatchEvent(new w.Event('change'));
    ok(w.eval('DOC.scheda.tipoAllenamento') === 'forza', 'Pesi: cambiare il tipo lo salva nel Training Set');
    /* riquadro ⚙ Riferimento */
    d.querySelector('#pesi-side [data-rif-apri]').click();
    ok(d.querySelectorAll('#modal .rif-cella[data-e]').length === 4 * 7, 'Riferimento: tabella esperienza × tipo con il numero di voci in ogni casella');
    ok(/Come la scheda/.test(d.getElementById('modal').textContent) && /Come il profilo/.test(d.getElementById('modal').textContent),
       'Riferimento: esperienza «come il profilo», tipo «come la scheda»');
    d.querySelector('#modal .rif-cella[data-e="intermedio"][data-x="ipertrofia"]').click();
    ok(/Il confronto si regge su|Dati insufficienti/.test(d.getElementById('modal').textContent), 'Riferimento: il riquadro dice su quante voci e fonti si regge la scelta');
    d.getElementById('rif-ok').click();
    ok(w.eval('JSON.stringify(DOC.dati_utente.rifDistr)') === '{"esperienza":"intermedio","tipo":"ipertrofia"}', 'Riferimento: «Applica» salva nel profilo solo ciò che differisce dal predefinito');
    d.querySelector('#pesi-side [data-rif-apri]').click(); d.getElementById('rif-def').click(); d.getElementById('rif-ok').click();
    ok(w.eval('DOC.dati_utente.rifDistr') === undefined, 'Riferimento: «Ripristina predefiniti» toglie le scelte dal profilo');
    /* esperienza nell'anagrafica, il tipo no */
    w.eval('var _nomi=[DOC.dati_utente.nome, (profili.find(function(p){return p.slug===activeProfile;})||{}).nome]; anagraficaModal()');
    ok(d.getElementById('m-esperienza') !== null && d.getElementById('m-tipoall') === null, 'Anagrafica: c\'è l\'esperienza di allenamento, il tipo no (sta nel Training Set)');
    d.getElementById('m-esperienza').value = 'avanzato'; d.getElementById('m-ok').click();
    ok(w.eval('DOC.dati_utente.esperienza') === 'avanzato', 'Anagrafica: l\'esperienza si salva nel profilo');
    /* il salvataggio dell'anagrafica riscrive anche il nome: lo si rimette com'era per le prove che seguono */
    w.eval('if(_nomi[0]===undefined) delete DOC.dati_utente.nome; else DOC.dati_utente.nome=_nomi[0]; var _p=profili.find(function(p){return p.slug===activeProfile;}); if(_p) _p.nome=_nomi[1];');
    ok(w.eval('EN["Riferimento della distribuzione"]') === 'Distribution reference' && w.eval('EN["Tipo di allenamento"]') === 'Training type', 'EN: i testi nuovi del riferimento sono tradotti');
    w.eval('delete DOC.dati_utente.esperienza; delete DOC.scheda.tipoAllenamento; delete DOC.dati_utente.rifDistr; closeModal(); showTab("allenamento");'); }
  /* ── «?» sui grafici (2026-11-13): ogni grafico ha la sua nota metodologica ── */
  { const voci = JSON.parse(w.eval('JSON.stringify(Object.keys(SPIEG))'));
    ok(voci.length >= 30, 'Note dei grafici: una nota per ogni grafico (' + voci.length + ')');
    ok(w.eval('Object.keys(SPIEG).filter(function(k){ return !(k in SPIEG_BR); }).every(function(k){ var v=SPIEG[k]; return v.t && v.a && v.dove && v.s.length>=5 && v.b.length>=1 && v.s.some(function(x){ return /spf/.test(x[1]); }); })'),
       'Note dei grafici: ognuna ha titolo, sommario, almeno 5 sezioni, una formula e la bibliografia');
    /* spiegazioni dei valori del bracciale e del suggerimento della dieta (28/11/2026): niente formule, ma le stesse parti */
    ok(w.eval('Object.keys(SPIEG_BR).length')===21 && w.eval('Object.keys(SPIEG_BR).every(function(k){ var v=SPIEG_BR[k], e=SPIEG_BR_EN[k]; return v.t && v.a && v.dove && v.s.length>=4 && e && e.t && e.s.length===v.s.length && e.b.length===v.b.length && (v.b.length>=1 || k==="br-pelle"); })'),
       'Spiegazioni del bracciale: 21 voci (battito, riposo, HRV, SpO2, pelle, respirazione, stress, passi, sonno, calorie, dieta, bisogno di sonno, pisolini, possibile malattia, consumo dal peso, tendenza del peso, andature di corsa, leghe dei record, leghe della corsa, leghe del vogatore, serie di costanza) con almeno 4 parti, le fonti e la versione inglese'); 
    const copertura = {};
    ['allenamento', 'storico', 'progressi', 'corpo', 'cardio', 'alimentazione', 'analisi'].forEach(tab => {
      w.eval('showTab("' + tab + '")');
      const pan = d.getElementById('panel-' + tab); if (!pan) return;
      const box = [...pan.querySelectorAll('.chart-box, .lat')].filter(b => b.querySelector('svg, .lat-barra, .bil-riga, .lat-giorni') && !b.closest('.rep-doc'));
      const senza = box.filter(b => !b.querySelector('.spieg-btn'));
      copertura[tab] = box.length + '/' + senza.length;
      ok(senza.length === 0, 'Note dei grafici: in «' + tab + '» ogni grafico ha il suo «?» (' + box.length + ' grafici)' + (senza.length ? ' — senza: ' + senza.map(b => (b.querySelector('h4') || b).textContent.slice(0, 30)).join(' | ') : ''));
    });
    const ids = [...d.querySelectorAll('[data-spieg]')].map(b => b.dataset.spieg);
    w.eval('showTab("progressi")');
    const tutti = [...d.querySelectorAll('[data-spieg]')].map(b => b.dataset.spieg).concat(ids);
    ok(tutti.length > 0 && tutti.every(id => voci.includes(id)), 'Note dei grafici: ogni «?» punta a una nota che esiste');
    d.querySelector('#panel-progressi [data-spieg="acwr"]').click();
    const md = d.getElementById('modal');
    ok(md.querySelector('.spieg-doc') && /ACWR/.test(md.querySelector('h3').textContent) && md.querySelectorAll('.spieg-doc section').length >= 6,
       'Note dei grafici: il «?» dell\'ACWR apre la sua nota, divisa in sezioni con la bibliografia');
    d.getElementById('spieg-ok').click();
    ok(w.eval('document.getElementById("modal-bk").classList.contains("hidden")'), 'Note dei grafici: «Chiudi» chiude la nota');
    w.eval('showTab("allenamento"); bilanciamentoModal();');
    d.querySelector('#modal .bil-radar [data-spieg]').click(); d.getElementById('spieg-ok').click();
    ok(/Bilanciamento|Balance/.test(d.getElementById('modal').textContent), 'Note dei grafici: dal ⚖ Bilanciamento la nota riporta al Bilanciamento');
    w.eval('closeModal()');
    ok(w.eval('typeof SPIEG_EN==="object" && Object.keys(SPIEG_EN).every(function(k){ return SPIEG[k] && SPIEG_EN[k].s.length===SPIEG[k].s.length && SPIEG_EN[k].b.length===SPIEG[k].b.length; })'),
       'Note dei grafici: la versione inglese ha le stesse voci e la stessa struttura'); }
  /* ── Alimentazione (2026-11-13): ricette personali e suggerimenti di alimenti ── */
  { const J = s => JSON.parse(w.eval('JSON.stringify(' + s + ')'));
    const avena = 'Fiocchi di avena', banana = 'Banana, cruda';
    ok(w.eval('!!FOODBYNAME[' + JSON.stringify(avena) + '] && !!FOODBYNAME[' + JSON.stringify(banana) + ']'), 'Ricette: gli ingredienti di prova esistono nella banca dati');
    w.eval('var _alimPrima=JSON.stringify(DOC.alimentazione), _ricPrima=JSON.stringify(DOC.ricette||[]); DOC.ricette=[{id:"r1",nome:"Porridge di prova",porzioni:2,pesoFinale:"",ingredienti:[{alimento:' + JSON.stringify(avena) + ',grammi:80},{alimento:' + JSON.stringify(banana) + ',grammi:120}]}];');
    const atteso = J('(function(){ var a=FOODBYNAME[' + JSON.stringify(avena) + '].per100, b=FOODBYNAME[' + JSON.stringify(banana) + '].per100; return {kcal:(a.kcal*0.8+b.kcal*1.2)/200*100, prot:(a.proteine*0.8+b.proteine*1.2)/200*100}; })()');
    const fo = J('foodLookup("Porridge di prova")');
    ok(fo && fo.tipo === 'M' && Math.abs(fo.per100.kcal - atteso.kcal) < 1e-9 && Math.abs(fo.per100.proteine - atteso.prot) < 1e-9,
       'Ricette: i valori per 100 g sono la somma degli ingredienti divisa per il peso (' + Math.round(fo.per100.kcal) + ' kcal/100 g)');
    ok(Math.abs(w.eval('foodVal("Porridge di prova",200,"kcal")') - atteso.kcal * 2) < 1e-9, 'Ricette: nel piano la ricetta si conta come un alimento (200 g = ricetta intera)');
    w.eval('DOC.ricette[0].pesoFinale=100');
    ok(Math.abs(J('foodLookup("Porridge di prova")').per100.kcal - atteso.kcal * 2) < 1e-9, 'Ricette: col peso finale da cotto (100 g su 200 crudi) i valori per 100 g raddoppiano');
    w.eval('DOC.ricette[0].pesoFinale=""; DOC.ricette[0].ingredienti.push({alimento:"Ingrediente inventato",grammi:50});');
    ok(Math.abs(J('ricettaTotali(DOC.ricette[0])').kcal - atteso.kcal * 2) < 1e-9, 'Ricette: un ingrediente fuori banca dati non aggiunge valori (e non rompe la somma)');
    w.eval('DOC.ricette[0].ingredienti.pop()');
    /* rinomina: il piano e i preferiti seguono il nome */
    w.eval('DOC.alimentazione.bulk=[{pasto:"Colazione",alimento:"Porridge di prova",grammi:150}]; DOC.alimentazione.fav=["Porridge di prova"]; DOC.dati_utente.faseAlim="bulk";');
    w.eval('apriRicetta("Porridge di prova")');
    ok(d.getElementById('ric-nome') && d.querySelectorAll('#modal [data-ring]').length === 2 && /Totale ricetta|Whole recipe/.test(d.getElementById('modal').textContent),
       'Ricette: l\'editor mostra ingredienti e totale della ricetta');
    d.getElementById('ric-nome').value = 'Porridge rinominato'; d.getElementById('ric-ok').click();
    ok(w.eval('DOC.alimentazione.bulk[0].alimento') === 'Porridge rinominato' && w.eval('DOC.alimentazione.fav[0]') === 'Porridge rinominato',
       'Ricette: rinominando, le righe del piano e i preferiti seguono il nuovo nome');
    w.eval('apriRicetta("Porridge rinominato")'); d.getElementById('ric-nome').value = avena;
    let msg = ''; w.alert = x => { msg = String(x); }; d.getElementById('ric-ok').click();
    ok(/banca dati|database/.test(msg) && w.eval('DOC.ricette[0].nome') === 'Porridge rinominato', 'Ricette: non si può dare a una ricetta il nome di un alimento della banca dati');
    w.eval('closeModal()');
    /* selettore: la categoria «Le mie ricette» c'è nel piano, non fra gli ingredienti */
    w.eval('openFoodPicker("bulk",0)');
    ok(d.querySelector('#modal [data-fptipo="M"]') !== null, 'Selettore: c\'è la categoria «👨‍🍳 Le mie ricette»');
    w.eval('apriSelettoreAlimenti({senzaMie:true, scegli:function(){}, chiudi:closeModal})');
    ok(d.querySelector('#modal [data-fptipo="M"]') === null && !/Porridge rinominato/.test(d.getElementById('modal').textContent),
       'Selettore degli ingredienti: niente ricette personali (niente ricette dentro ricette)');
    w.eval('closeModal()');
    /* periodi: fotografia anche della ricetta */
    /* senza altri periodi: il periodo dimostrativo in corso arriva fino a oggi e si sovrapporrebbe */
    const perPrima = w.eval('JSON.stringify(DOC.alimentazione.periodi)'); w.eval('DOC.alimentazione.periodi=[]');
    w.eval('registraPeriodo()'); d.getElementById('per-fase').value = 'bulk'; d.getElementById('per-ok').click();
    await new Promise(r => setTimeout(r, 30));
    const kPer = w.eval('kcalPiano(DOC.alimentazione.periodi[DOC.alimentazione.periodi.length-1].righe, DOC.alimentazione.periodi[DOC.alimentazione.periodi.length-1].ricette)');
    w.eval('DOC.ricette[0].ingredienti[0].grammi=300');
    ok(w.eval('(DOC.alimentazione.periodi[DOC.alimentazione.periodi.length-1].ricette||[]).length') === 1 &&
       Math.abs(w.eval('kcalPiano(DOC.alimentazione.periodi[DOC.alimentazione.periodi.length-1].righe, DOC.alimentazione.periodi[DOC.alimentazione.periodi.length-1].ricette)') - kPer) < 1e-9,
       'Periodi: conservano la ricetta di allora, cambiarla dopo non cambia le kcal del periodo');
    w.eval('closeModal(); DOC.alimentazione.periodi=' + perPrima);
    /* suggerimenti */
    const sf = J('suggerimenti("ferro",{ordine:"g"}).map(function(x){ return {n:x.f.nome,c:x.f.categoria||"",v:x.v}; })');
    ok(sf.length === 20 && sf.every((x, i) => i === 0 || sf[i - 1].v >= x.v), 'Suggerimenti: i 20 alimenti più ricchi, in ordine decrescente');
    ok(!sf.some(x => /Erbe aromatiche|Ingredienti e aiuti|Spezie|Diversi/.test(x.c) || /rosmarino|timo|alghe|nori/i.test(x.n)),
       'Suggerimenti: niente spezie, erbe o alghe secche (si mangiano in quantità minime)');
    ok(J('suggerimenti("vitC",{ordine:"kcal"}).every(function(x){ return x.f.per100.kcal>=20; })'), 'Suggerimenti: «per 100 kcal» ignora gli alimenti quasi senza calorie');
    w.eval('DOC.alimentazione.bulk=[{pasto:"Colazione",alimento:' + JSON.stringify(banana) + ',grammi:100}]; showTab("alimentazione");');
    const sugg = [...d.querySelectorAll('#alim-side [data-sugg]')].map(b => b.dataset.sugg);
    ok(sugg.length > 0 && !sugg.includes('kcal') && !sugg.includes('sodio') && !sugg.includes('grassi'), 'Suggerimenti: il 💡 compare solo sugli obiettivi sotto il riferimento, non sui limiti né sull\'energia');
    d.querySelector('#alim-side [data-sugg]').click();
    ok(/Alimenti ricchi di|Foods rich in/.test(d.getElementById('modal').textContent) && d.querySelectorAll('#modal [data-sadd]').length > 0, 'Suggerimenti: il 💡 apre l\'elenco con il pulsante per aggiungerli al pasto');
    const nPrima = w.eval('DOC.alimentazione.bulk.length'); d.querySelector('#modal [data-sadd]').click();
    ok(w.eval('DOC.alimentazione.bulk.length') === nPrima + 1 && w.eval('DOC.alimentazione.bulk[DOC.alimentazione.bulk.length-1].grammi') === 100, 'Suggerimenti: «＋» aggiunge 100 g dell\'alimento al pasto scelto');
    w.eval('DOC.alimentazione=JSON.parse(_alimPrima); DOC.ricette=JSON.parse(_ricPrima); closeModal(); showTab("allenamento");'); }
  /* ── ricerca esercizi: i preferiti che corrispondono vanno in cima ── */
  { w.eval('(DOC.esercizi||[]).forEach(function(e){ e.fav=false; }); var t2=esLookup("Trazioni presa supina (chin-up)"); if(t2) t2.fav=true;');
    w.eval('pickExercise("", function(){}, null); document.getElementById("exp-q").value="trazioni"; document.getElementById("exp-q").oninput();');
    const primo = d.querySelector('#exp-list .exp-it');
    ok(d.querySelector('#exp-list .exp-grp') !== null && /Preferiti|Favourites|Favorites/.test(d.querySelector('#exp-list .exp-grp').textContent),
       'Ricerca: i preferiti corrispondenti aprono l\'elenco');
    ok(primo && primo.dataset.nome === 'Trazioni presa supina (chin-up)',
       'Ricerca: il preferito è il PRIMO risultato (Invio sceglie quello che usi davvero)');
    w.eval('closeModal(); (DOC.esercizi||[]).forEach(function(e){ e.fav=false; });') }
  /* ＋ Esercizio con scelta del giorno */
  { const nPrima = w.eval('DOC.scheda.settimanale.length'); w.eval('aggiungiEsercizioModal()');
    ok(d.getElementById('m-day') !== null, 'Pesi: ＋ Esercizio apre la scelta del giorno');
    const opz = [...d.querySelectorAll('#m-day option')].map(o => o.value), nuovo = opz[opz.length - 1];
    ok(/^Giorno \d+$/.test(nuovo) && /nuovo|new/.test(d.querySelector('#m-day option:last-child').textContent), 'Pesi: fra i giorni c\'è il successivo, segnato «nuovo» (' + nuovo + ')');
    w.eval('document.getElementById("m-day").value=' + JSON.stringify(nuovo) + ';'); d.getElementById('m-ok').click();
    ok(w.eval('DOC.scheda.settimanale.length') === nPrima + 1 && w.eval('DOC.scheda.settimanale.some(r=>r.giorno===' + JSON.stringify(nuovo) + '&&!r.esercizio)'), 'Pesi: l\'esercizio viene aggiunto nel giorno scelto (' + nuovo + ')'); }
  /* ── giorni numerati (2026-11-14): «Giorno 1, 2, 3» al posto dei nomi della settimana ── */
  { w.eval('var _schPrima=JSON.stringify(DOC.scheda); DOC.scheda={settimanale:[{giorno:"Mercoledì",esercizio:"Panca piana con bilanciere - presa media",serie:3,rip:8,peso:70},{giorno:"Lunedì",esercizio:"Squat con bilanciere",serie:4,rip:5,peso:100},{giorno:"Venerdì",esercizio:"Squat con bilanciere",serie:3,rip:5,peso:90}], mensile:[], riscaldamento:{settimanale:[{giorno:"Venerdì",esercizio:"Cyclette",min:10}]}, rpe:{settimanale:{"Lunedì":{rpe:7,min:60}}}, setAttivo:"Base", setsSalvati:{Casa:{settimanale:[{giorno:"Martedì",esercizio:"Squat con bilanciere",serie:3,rip:5,peso:60}],mensile:[]}}, setsOrdine:["Base","Casa"]};');
    ok(w.eval('migrateGiorniScheda()') === true, 'Giorni numerati: la scheda coi nomi della settimana viene rinumerata');
    ok(w.eval('JSON.stringify(DOC.scheda.settimanale.map(r=>r.giorno))') === '["Giorno 2","Giorno 1","Giorno 3"]', 'Giorni numerati: Lunedì → Giorno 1, Mercoledì → 2, Venerdì → 3 (nell\'ordine della settimana)');
    ok(w.eval('DOC.scheda.riscaldamento.settimanale[0].giorno') === 'Giorno 3' && w.eval('!!DOC.scheda.rpe.settimanale["Giorno 1"] && !DOC.scheda.rpe.settimanale["Lunedì"]'),
       'Giorni numerati: riscaldamenti e RPE del giorno seguono la stessa numerazione');
    ok(w.eval('DOC.scheda.setsSalvati.Casa.settimanale[0].giorno') === 'Giorno 1', 'Giorni numerati: anche i Training Set salvati');
    ok(w.eval('migrateGiorniScheda()') === false, 'Giorni numerati: la migrazione è idempotente');
    ok(w.eval('rowSeduta(sedutaMap(DOC.scheda.settimanale),DOC.scheda.settimanale[2])') === 2, 'Giorni numerati: lo squat del Giorno 3 è la 2ª seduta (S2), dopo quella del Giorno 1');
    w.eval('renderAllenamento()');
    ok([...d.querySelectorAll('#panel-allenamento tr.day-sep')].some(x=>/Giorno 1/.test(x.textContent)) && ![...d.querySelectorAll('#panel-allenamento tr.day-sep')].some(x=>/Luned|Mercoled|Venerd/.test(x.textContent)), 'Giorni numerati: nella scheda si legge «Giorno 1», non più i nomi della settimana');
    w.eval('addDay()'); ok(d.getElementById('m-day').value === 'Giorno 4', 'Aggiungi giorno: propone il successivo (Giorno 4)');
    w.eval('document.getElementById("m-day").value="Giorno 4"; closeModal();');
    w.eval('inserisciGiorno(DOC.scheda.settimanale,{giorno:"Giorno 2",esercizio:"",serie:1,rip:1,peso:0}); inserisciGiorno(DOC.scheda.settimanale,{giorno:"Giorno 9",esercizio:"",serie:1,rip:1,peso:0});');
    ok(w.eval('DOC.scheda.settimanale[DOC.scheda.settimanale.length-1].giorno') === 'Giorno 9', 'Giorni numerati: un giorno nuovo va al suo posto nella sequenza');
    ok(Math.abs(w.eval('fosterWeek({"Giorno 1":420,"Giorno 2":560,"Giorno 3":300}).monotony') - w.eval('fosterWeek({"Lunedì":420,"Mercoledì":560,"Venerdì":300}).monotony')) < 1e-12 &&
       Math.abs(w.eval('fosterWeek({"Giorno 1":420,"Giorno 2":560,"Giorno 3":300}).monotony') - 0.8227) < 1e-3,
       'Monotonia: coi giorni numerati è la stessa (i giorni senza seduta valgono 0 su 7)');
    w.eval('DOC.scheda=JSON.parse(_schPrima); renderAllenamento();'); }
  /* Training Set — loadout della scheda Pesi (crea/cambia/rinomina/elimina), piano attivo canonico */
  w.eval('schedaMode="settimanale"; DOC.scheda.settimanale=[{giorno:"Lunedì",esercizio:"Panca",serie:3,rip:8,peso:60}]; DOC.scheda.mensile=[]; delete DOC.scheda.setAttivo; delete DOC.scheda.setsSalvati; delete DOC.scheda.setsOrdine; ensureSets();');
  ok(w.eval('DOC.scheda.setAttivo') === 'Base' && w.eval('JSON.stringify(DOC.scheda.setsOrdine)') === '["Base"]', 'Training Set: migrazione idempotente → set «Base» attivo, ordine ["Base"]');
  w.eval('creaTrainingSet("Casa","Base")');
  ok(w.eval('DOC.scheda.setAttivo') === 'Casa' && w.eval('DOC.scheda.setsOrdine.indexOf("Casa")>=0') && w.eval('!!DOC.scheda.setsSalvati["Base"]') === true, 'Training Set: crea «Casa» copiando «Base» (Casa attivo, Base tra i salvati)');
  ok(w.eval('DOC.scheda.settimanale.length') === 1 && w.eval('DOC.scheda.settimanale[0].esercizio') === 'Panca', 'Training Set: la copia riporta gli esercizi dell\'origine');
  w.eval('DOC.scheda.settimanale[0].peso=50; DOC.scheda.settimanale.push({giorno:"Lunedì",esercizio:"Piegamenti",serie:3,rip:15,peso:0});');
  w.eval('switchTrainingSet("Base")');
  ok(w.eval('DOC.scheda.setAttivo') === 'Base' && w.eval('DOC.scheda.settimanale.length') === 1 && w.eval('DOC.scheda.settimanale[0].peso') === 60, 'Training Set: cambiare set carica il piano giusto (Base = Panca 60)');
  ok(w.eval('DOC.scheda.setsSalvati["Casa"].settimanale.length') === 2 && w.eval('DOC.scheda.setsSalvati["Casa"].settimanale[0].peso') === 50, 'Training Set: al cambio l\'altro set viene salvato (Casa = 2 esercizi, peso 50)');
  ok(w.eval('!!DOC.scheda.setsSalvati["Base"]') === false, 'Training Set: il set attivo non resta duplicato tra i salvati');
  w.eval('window.__ct=chiediTesto; chiediTesto=function(tit,val,cb){ cb("Palestra"); };');
  w.eval('rinominaTrainingSet()');
  w.eval('chiediTesto=window.__ct;');
  ok(w.eval('DOC.scheda.setAttivo') === 'Palestra' && w.eval('DOC.scheda.setsOrdine.indexOf("Base")<0') && w.eval('DOC.scheda.setsOrdine.indexOf("Palestra")>=0'), 'Training Set: rinomina il set attivo (Base → Palestra)');
  w.eval('window.__oc3=window.confirm; window.confirm=function(){return true;};');
  await w.eval('eliminaTrainingSet()');
  w.eval('window.confirm=window.__oc3;');
  ok(w.eval('DOC.scheda.setAttivo') === 'Casa' && w.eval('DOC.scheda.setsOrdine.indexOf("Palestra")<0'), 'Training Set: elimina il set attivo → ne attiva un altro (Casa)');
  ok(w.eval('DOC.scheda.settimanale.length') === 2 && w.eval('DOC.scheda.settimanale[0].peso') === 50, 'Training Set: dopo l\'eliminazione la scheda attiva è quella di Casa (2 esercizi, peso 50)');
  w.eval('creaTrainingSet("Vuota","__vuota__")');
  ok(w.eval('DOC.scheda.setAttivo') === 'Vuota' && w.eval('DOC.scheda.settimanale.length') === 0, 'Training Set: «Scheda vuota» crea un set senza esercizi');
  ok(w.eval('DOC.scheda.setsOrdine.length') === 2 && w.eval('!!DOC.scheda.setsSalvati["Casa"]') === true, 'Training Set: due set totali (Casa salvato, Vuota attivo)');
  /* la barra Pesi mostra il menù Training Set (in stile app) con le AZIONI dentro il riquadro (niente bottoni separati) */
  w.eval('showTab("allenamento")');
  ok(d.getElementById('training-set') !== null && d.getElementById('training-set').tagName === 'BUTTON' && d.getElementById('ts-new') === null && d.getElementById('ts-del') === null, 'Training Set: solo il menù nella barra (niente bottoni separati)');
  ok(d.getElementById('training-set').value === 'Vuota' && d.querySelector('#training-set .tnd__val').textContent === 'Vuota', 'Training Set: il menù mostra il set attivo (Vuota)');
  d.getElementById('training-set').click();
  { const voci = [...d.querySelectorAll('#tnd-pop .tnd-lista [data-tnd-v]')].map(b => b.dataset.tndV), az = [...d.querySelectorAll('#tnd-pop .tnd-azioni [data-tnd-v]')].map(b => b.dataset.tndV);
    ok(voci.join('|') === 'Casa|Vuota' && d.querySelector('#tnd-pop .tnd-voce.is-sel').dataset.tndV === 'Vuota', 'Training Set: al clic il riquadro elenca i set, con la spunta su quello attivo');
    ok(['__new__', '__cerca__', '__rename__', '__delete__'].every(v => az.includes(v)) && !voci.some(v => v.startsWith('__')), 'Training Set: le azioni (Nuovo, Gestisci i gruppi, Rinomina, Elimina) stanno in fondo, separate dai set'); }
  /* scegliere «Nuovo…» dal menù apre il modale e chiude il riquadro */
  d.querySelector('#tnd-pop [data-tnd-v="__new__"]').click();
  ok(d.getElementById('ts-nome') !== null && d.getElementById('tnd-pop') === null && w.eval('DOC.scheda.setAttivo') === 'Vuota', 'Training Set: «Nuovo…» apre il modale e chiude il menù');
  w.eval('closeModal();');
  /* scegliere un set dal menù lo attiva */
  d.getElementById('training-set').click(); d.querySelector('#tnd-pop [data-tnd-v="Casa"]').click();
  ok(w.eval('DOC.scheda.setAttivo') === 'Casa', 'Training Set: scegliere un set dal menù lo attiva');
  /* Riscaldamento — vista alternativa per Training Set (giorni dalla scheda), fuori dai calcoli */
  w.eval('pesiView="scheda"; showTab("allenamento");');
  ok(d.getElementById('btn-warm') !== null && /btn--ember/.test(d.getElementById('btn-warm').className), 'Riscaldamento: pulsante 🔥 arancione (btn--ember) accanto ai selettori');
  /* ── 2026-08-19 — ESERCIZI A CORPO LIBERO (trazioni, dip) ────────────────────
     Il carico vero è peso del corpo + zavorra: prima una trazione pulita (peso 0)
     valeva TL zero, cioè "non allenamento". Solo per i movimenti a pieno carico
     corporeo: cavo, macchina e assistite con elastico restano fuori. */
  { const pc = w.eval('pesoCorpoScheda(0)');
    ok(pc > 0, 'corpo libero: l\'app conosce il peso corporeo attuale (' + pc + ' kg)');
    ok(w.eval('isCorpoLibero("Trazioni alla sbarra (pull-up)")') === true && w.eval('isCorpoLibero("Dip alle parallele")') === true,
       'corpo libero: trazioni alla sbarra e dip alle parallele riconosciute');
    ok(w.eval('isCorpoLibero("Pull-up corda al cavo basso")') === false && w.eval('isCorpoLibero("Dip alla macchina")') === false && w.eval('isCorpoLibero("Trazioni Assistite con Elastico")') === false,
       'corpo libero: cavo, macchina e assistite con elastico ESCLUSE (lì il peso non si somma)');
    /* cernita 2026-09-07: dentro solo chi solleva il 100% del proprio peso */
    ok(w.eval('isCorpoLibero("Trazione dietro il collo presa larga")') === true && w.eval('isCorpoLibero("Trazione con maniglia a V")') === true
       && w.eval('isCorpoLibero("Rocky pull-up / pulldown")') === true && w.eval('isCorpoLibero("Gorilla chin/crunch")') === true
       && w.eval('isCorpoLibero("Salita alla corda")') === true,
       'corpo libero: dentro le altre trazioni da appeso e la salita alla corda (100% del peso)');
    ok(w.eval('isCorpoLibero("Dip alla panca")') === false && w.eval('isCorpoLibero("Bench dip con peso")') === false
       && w.eval('isCorpoLibero("Piegamenti sulle braccia")') === false && w.eval('isCorpoLibero("Squat a corpo libero")') === false
       && w.eval('isCorpoLibero("Rematore a corpo libero alla sbarra")') === false && w.eval('isCorpoLibero("Tricipiti al corpo libero alla sbarra")') === false,
       'corpo libero: FUORI chi carica solo una frazione del peso (panca, piegamenti, squat, rematore)');
    ok(w.eval('isCorpoLibero("Pike da appeso")') === false && w.eval('isCorpoLibero("Wind sprint (alla sbarra)")') === false,
       'corpo libero: FUORI pike e wind sprint (nessuna quota assegnata)');
    /* quote PARZIALI (2026-09-14): i leg raise sollevano le sole gambe — massa delle due
       gambe secondo de Leva 1996 (M 0,40 / F 0,42), a ginocchia piegate 0,25 per la leva */
    w.eval('DOC.dati_utente=DOC.dati_utente||{}; DOC.dati_utente.sesso="M";');
    ok(w.eval('quotaCorpo("Trazioni alla sbarra (pull-up)")') === 1 && w.eval('quotaCorpo("Panca piana con bilanciere - presa media")') === 0,
       'quotaCorpo: 1 per le trazioni, 0 per un bilanciere');
    ok(w.eval('quotaCorpo("Leg raise da appeso")') === 0.40 && w.eval('quotaCorpo("Sollevamento ginocchia/anche alle parallele")') === 0.40,
       'quotaCorpo: leg raise a gambe TESE = 0,40 (uomo) — anche il «sollevamento ginocchia» alle parallele, che per istruzioni è a gambe distese');
    ok(w.eval('quotaCorpo("Leg pull-in")') === 0.25 && w.eval('quotaCorpo("Sollevamento delle anche a ginocchia piegate")') === 0.25,
       'quotaCorpo: a ginocchia PIEGATE = 0,25 (stessa massa, leva ridotta)');
    w.eval('DOC.dati_utente.sesso="F";');
    ok(w.eval('quotaCorpo("Leg raise da appeso")') === 0.42 && w.eval('quotaCorpo("Leg pull-in")') === 0.25,
       'quotaCorpo: donna → gambe tese 0,42 (de Leva), ginocchia piegate invariate');
    w.eval('DOC.dati_utente.sesso="M";');
    ok(w.eval('isCorpoLibero("Leg raise da appeso")') === true && w.eval('isCorpoLibero("Leg raise da appeso -N2")') === true,
       'corpo libero: i leg raise ora contano (anche col suffisso di seduta)');
    { const rLeg = { esercizio:'Leg raise da appeso', serie:3, rip:10, peso:0, rir:'' };
      ok(Math.abs(w.eval('caricoEff(' + JSON.stringify(rLeg) + ')') - pc * 0.40) < 0.01,
         'leg raise: carico effettivo = 40% del corpo (' + Math.round(pc * 0.4) + ' kg su ' + pc + ')');
      const rLegZ = { esercizio:'Leg raise da appeso', serie:3, rip:10, peso:5, rir:'' };
      ok(Math.abs(w.eval('caricoEff(' + JSON.stringify(rLegZ) + ')') - (pc * 0.40 + 5)) < 0.01, 'leg raise: la zavorra alle caviglie si somma alla quota');
      ok(w.eval('rmMostrato(' + JSON.stringify(rLegZ) + ')') < w.eval('sRM(' + JSON.stringify(rLegZ) + ')'),
         'leg raise: il 1RM mostrato toglie solo la quota di corpo, non tutto il peso');
      ok(w.eval('sTL(' + JSON.stringify(rLeg) + ')') > 0 && w.eval('sTL(' + JSON.stringify(rLeg) + ')') < w.eval('sTL(' + JSON.stringify({ esercizio:'Trazioni alla sbarra (pull-up)', serie:3, rip:10, peso:0, rir:'' }) + ')'),
         'leg raise: produce TL, ma meno di una trazione a pari serie e ripetizioni'); }
    /* ogni nome delle quote parziali deve esistere nel catalogo, come per l'elenco al 100% */
    ok(w.eval('Object.keys(CORPO_LIBERO_PARZIALE).filter(function(n){ return !esLookup(n); }).length') === 0,
       'quote parziali: tutti i ' + w.eval('Object.keys(CORPO_LIBERO_PARZIALE).length') + ' nomi esistono nel catalogo');
    /* la pillola nella scheda dice quanto corpo entra davvero e in che proporzione */
    const schedaPre = w.eval('JSON.stringify(DOC.scheda.settimanale)');
    w.eval('DOC.scheda.settimanale=[{giorno:"Lunedì",esercizio:"Leg raise da appeso",serie:3,rip:10,peso:0}]; renderAllenamento();');
    { const pill = [...d.querySelectorAll('#panel-allenamento .pill')].map(e => e.textContent).find(x => x.includes('kg') && x.includes('40%'));
      ok(!!pill && pill.includes('+' + Math.round(pc * 0.4)), 'leg raise: la pillola mostra «+' + Math.round(pc * 0.4) + ' kg (40%)», non il corpo intero'); }
    w.eval('DOC.scheda.settimanale=' + schedaPre + '; renderAllenamento();');   /* la scheda torna com’era: i test dopo ci contano */
    /* ── kg MOSTRATI per il corpo libero: sempre la zavorra, mai il totale (2026-09-29) ──
       Prima la card dei Record e il grafico di progressione davano il totale (corpo +
       zavorra), mentre la colonna 1RM dava la zavorra: due numeri diversi per la stessa cosa. */
    { const T = 'Trazioni alla sbarra (pull-up)', pre = w.eval('DOC.storico.length');
      w.eval('DOC.storico.push({scheda:209801,esercizio:' + JSON.stringify(T) + ',serie:3,rip:6,peso:12,set:""},' +
             '{scheda:209802,esercizio:' + JSON.stringify(T) + ',serie:3,rip:9,peso:12,set:""},' +
             '{scheda:209803,esercizio:' + JSON.stringify(T) + ',serie:3,rip:15,peso:10,set:""});');
      const rec = JSON.parse(w.eval('JSON.stringify(realMax(' + JSON.stringify(T) + '))'));
      ok(rec.peso === 12, 'record trazioni: la card mostra la ZAVORRA massima (12), non il totale (' + Math.round(12 + pc) + ')');
      ok(rec.rip === 9, 'record trazioni: a parità di zavorra vince chi ha fatto più ripetizioni (12 kg ×9 batte 12 kg ×6)');
      const pl = JSON.parse(w.eval('JSON.stringify(prList().find(function(p){return p.nome===' + JSON.stringify(T) + ';}))'));
      ok(pl && pl.peso === 12, 'record trazioni: anche l\'elenco record del Report usa la zavorra');
      const pg = JSON.parse(w.eval('JSON.stringify(exProgression(' + JSON.stringify(T) + ').find(function(p){return p.scheda===209802;}))'));
      ok(pg.peso === 12 && pg.rm < 12 + pc, 'progressione trazioni: «Peso max» e «1RM» sono entrambi in zavorra, coerenti nello stesso grafico');
      /* solo a corpo libero (zavorra 0) è comunque un record, non «nessun dato» */
      w.eval('DOC.storico=DOC.storico.filter(function(r){return r.esercizio!==' + JSON.stringify(T) + ';});');
      w.eval('DOC.storico.push({scheda:209804,esercizio:' + JSON.stringify(T) + ',serie:3,rip:11,peso:0,set:""});');
      const solo = JSON.parse(w.eval('JSON.stringify(realMax(' + JSON.stringify(T) + '))'));
      ok(solo && solo.peso === 0 && solo.rip === 11, 'record trazioni: con sole serie a corpo libero il record è «0 kg ×11», non vuoto');
      /* i bilancieri non cambiano: lì peso scritto e carico coincidono */
      ok(w.eval('pesoMostrato({esercizio:"Squat con bilanciere",peso:120})') === w.eval('caricoEff({esercizio:"Squat con bilanciere",peso:120})'),
         'record bilanciere: kg mostrati = carico, invariati');
      w.eval('DOC.storico.length=' + pre + ';'); }
    /* ogni nome dell'elenco deve esistere davvero nel catalogo: un refuso lo renderebbe muto */
    ok(w.eval('CORPO_LIBERO.filter(function(n){ return !esLookup(n); }).length') === 0,
       'corpo libero: tutti i ' + w.eval('CORPO_LIBERO.length') + ' nomi dell\'elenco esistono nel catalogo');
    ok(w.eval('isCorpoLibero("Panca piana con bilanciere - presa media")') === false, 'corpo libero: i bilancieri restano come prima');
    /* la variante di seduta (-N2) non deve far perdere il riconoscimento */
    ok(w.eval('isCorpoLibero("Trazioni alla sbarra (pull-up) -N2")') === true, 'corpo libero: riconosciuto anche con il suffisso di seduta');
    /* carico effettivo: zavorra + corpo */
    const rTraz = { esercizio:'Trazioni alla sbarra (pull-up)', serie:3, rip:6, peso:10, rir:'' };
    ok(Math.abs(w.eval('caricoEff(' + JSON.stringify(rTraz) + ')') - (pc + 10)) < 0.01, 'corpo libero: carico effettivo = zavorra + corpo (10 + ' + pc + ')');
    const rCorpo = { esercizio:'Trazioni alla sbarra (pull-up)', serie:3, rip:8, peso:0, rir:'' };
    ok(Math.abs(w.eval('caricoEff(' + JSON.stringify(rCorpo) + ')') - pc) < 0.01, 'corpo libero: con zavorra 0 il carico è il peso del corpo');
    ok(w.eval('sTL(' + JSON.stringify(rCorpo) + ')') > 0, 'corpo libero: una serie a corpo libero ora produce TL (prima era zero)');
    /* 1RM espresso come ZAVORRA massima (richiesta Marco 2026-09-07): si stima il
       massimale del sistema completo e si toglie il corpo. %1RM resta invece sul carico
       totale, altrimenti la fascia di allenamento risulterebbe sbagliata. */
    { const rTz = '{esercizio:"Trazioni alla sbarra (pull-up)",serie:3,rip:6,peso:10,rir:""}';
      const rmTot = w.eval('sRM(' + rTz + ')'), rmVis = w.eval('rmMostrato(' + rTz + ')');
      /* il CALCOLO resta sul carico reale; la sottrazione è solo ciò che si legge */
      ok(Math.abs(rmTot - w.eval('rm1(' + (pc + 10) + ', 6)')) < 0.01, 'corpo libero/1RM: il calcolo resta sul carico reale (' + rmTot.toFixed(1) + ' kg)');
      ok(Math.abs(rmVis - (rmTot - pc)) < 0.01, 'corpo libero/1RM: nella cella si MOSTRA la zavorra (' + rmVis.toFixed(1) + ' invece di ' + rmTot.toFixed(1) + ')');
      ok(rmVis >= 10, 'corpo libero/1RM: la zavorra mostrata non è mai inferiore a quella già sollevata');
      ok(w.eval('rmMostrato({esercizio:"Trazioni alla sbarra (pull-up)",serie:3,rip:1,peso:0,rir:""})') >= 0,
         'corpo libero/1RM: a corpo libero puro non diventa negativo');
      /* la fascia non deve cambiare: dipende dalle ripetizioni, non dal come esprimiamo il carico */
      const pctTraz = w.eval('sPct({esercizio:"Trazioni alla sbarra (pull-up)",serie:3,rip:6,peso:10,rir:""})');
      const pctPanca = w.eval('sPct({esercizio:"Panca piana con bilanciere - presa media",serie:3,rip:6,peso:70,rir:""})');
      ok(Math.abs(pctTraz - pctPanca) < 0.01, 'corpo libero/%1RM: resta sul carico totale — stessa intensità di una serie equivalente coi pesi');
      ok(w.eval('fascia(' + pctTraz + ')[0]') === w.eval('fascia(' + pctPanca + ')[0]'), 'corpo libero: la fascia di allenamento non viene falsata (' + w.eval('fascia(' + pctTraz + ')[0]') + ')');
      /* gli altri esercizi non cambiano di una virgola */
      ok(Math.abs(w.eval('rmMostrato({esercizio:"Panca piana con bilanciere - presa media",serie:3,rip:6,peso:70,rir:""})') - w.eval('rm1(70,6)')) < 0.01,
         'corpo libero/1RM: per bilancieri e manubri non si sottrae nulla, resta come sempre'); }
    /* un esercizio col bilanciere non cambia di una virgola */
    const rPanca = { esercizio:'Panca piana con bilanciere - presa media', serie:3, rip:8, peso:70, rir:'' };
    ok(w.eval('caricoEff(' + JSON.stringify(rPanca) + ')') === 70, 'corpo libero: gli altri esercizi restano col peso digitato');
    /* peso corporeo DELL'EPOCA per le righe storiche, non quello di oggi */
    { const io = w.eval('JSON.parse(JSON.stringify((DOC.storico_io||[]).map(function(x){return {scheda:+x.scheda,peso:+x.peso};})))');
      if (io.length > 1) {
        const vecchia = io[0];
        ok(Math.abs(w.eval('pesoCorpoScheda(' + vecchia.scheda + ')') - vecchia.peso) < 0.01,
           'corpo libero: per una riga vecchia si usa il peso di ALLORA (' + vecchia.peso + ' kg alla scheda ' + vecchia.scheda + ')');
        ok(w.eval('pesoCorpoScheda(999999)') === w.eval('pesoCorpoScheda(' + io[io.length-1].scheda + ')'),
           'corpo libero: per una scheda successiva all\'ultima misura si usa l\'ultima nota'); } }
    /* il salvataggio nello Storico conserva la ZAVORRA digitata, non il totale */
    ok(w.eval('(function(){var r={esercizio:"Trazioni alla sbarra (pull-up)",serie:3,rip:6,peso:10};return (+r.peso||0);})()') === 10,
       'corpo libero: nello Storico si salva la zavorra digitata (il corpo si somma al volo, mai salvato)');
    /* nella scheda si DEVE vedere che il corpo viene sommato: «Peso 0» con un TL alto,
       senza spiegazione, sembrerebbe un errore dell'app */
    w.eval('showTab("allenamento"); schedaRows()[0].esercizio="Trazioni alla sbarra (pull-up)"; schedaRows()[0].peso=0; renderAllenamento();');
    { /* la prima riga della tabella è il separatore del giorno: serve quella con i campi */
      const riga = [...d.querySelectorAll('#panel-allenamento tbody tr')].find(tr => tr.querySelector('[data-f="peso"]'));
      const pill = riga.querySelector('.pill');
      ok(pill !== null && pill.querySelector('use[href="#i-corpo"]') && new RegExp(String(Math.round(pc))).test(pill.textContent),
         'corpo libero: la riga mostra quanto corpo viene sommato (' + (pill ? pill.textContent.trim() : '—') + ')');
      const inPeso = riga.querySelector('[data-f="peso"]');
      ok(/zavorra/i.test(inPeso.getAttribute('title') || ''), 'corpo libero: il campo Peso spiega che lì va solo la zavorra');
      /* e il TL della riga non è più zero pur avendo Peso 0 */
      ok(w.eval('sTL(schedaRows()[0])') > 0, 'corpo libero: in scheda una riga a corpo libero produce TL'); }
    w.eval('renderAllenamento();'); }
  ok(/Riscaldamento/.test(d.getElementById('btn-warm').textContent), 'Riscaldamento: in vista scheda il pulsante dice «Riscaldamento»');
  d.getElementById('btn-warm').click();
  ok(w.eval('pesiView') === 'riscaldamento' && /Scheda/.test(d.getElementById('btn-warm').textContent), 'Riscaldamento: il pulsante apre la vista e diventa «Scheda» (per tornare)');
  ok(d.querySelector('#panel-allenamento [data-waddday="Lunedì"]') !== null, 'Riscaldamento: il giorno «Lunedì» è ripreso dalla scheda');
  const tlPrima = w.eval('schedaRows().reduce(function(a,r){return a+sTL(r);},0)');
  d.querySelector('#panel-allenamento [data-waddday="Lunedì"]').click();
  ok(w.eval('riscaldaRows().length') === 1 && w.eval('riscaldaRows()[0].giorno') === 'Lunedì', 'Riscaldamento: ＋ aggiunge una riga di riscaldamento nel giorno');
  { const sIn = d.querySelector('#panel-allenamento tr[data-wi="0"] [data-wf="serie"]'); sIn.value = '1'; sIn.oninput(); }
  /* divisione per categoria del database: stretching vs allenamento */
  ok(w.eval('isStretching({categoria:"stretching"})') === true && w.eval('isStretching({categoria:"forza"})') === false, 'filtro: isStretching riconosce la categoria del database');
  /* il selettore del riscaldamento mostra stretching + cardio di base, MAI esercizi coi pesi */
  d.querySelector('#panel-allenamento .warm-pick').click();
  ok(d.getElementById('exp-q') !== null, 'Riscaldamento: la cella esercizio apre il selettore esercizi');
  { const names = [...d.querySelectorAll('.exp-it')].map(x=>x.dataset.nome);
    const cat = n => w.eval('(function(){var e=esLookup(' + JSON.stringify(n) + ');return e?String(e.categoria||"").toLowerCase():"";})()');
    const soloAmmessi = names.length>0 && w.eval('('+JSON.stringify(names)+').every(function(n){var e=esLookup(n);var c=String((e&&e.categoria)||"").toLowerCase();return c==="stretching"||c==="cardio";})');
    ok(names.length>40 && soloAmmessi, 'Riscaldamento: il selettore mostra solo stretching + cardio, nessun esercizio coi pesi ('+names.length+' voci)');
    ok(names.some(n=>cat(n)==='cardio') && names.some(n=>cat(n)==='stretching'), 'Riscaldamento: nel selettore ci sono sia stretching sia cardio (tapis roulant, cyclette…)'); }
  w.eval('closeModal();');
  /* cardio nel riscaldamento: solo minuti, niente serie/ripetizioni */
  w.eval('riscaldaRows()[0].esercizio="Cyclette"; riscaldaRows()[0].serie=0; riscaldaRows()[0].rip=0; riscaldaRows()[0].min=10; persist("scheda"); renderRiscaldamento(ensureSets());');
  { const tr = d.querySelector('#panel-allenamento tr[data-wi="0"]');
    ok(tr.querySelector('[data-wf="min"]') !== null && +tr.querySelector('[data-wf="min"]').value === 10, 'Riscaldamento cardio: campo Min compilato (10)');
    ok(tr.querySelector('[data-wf="serie"]') === null && tr.querySelector('[data-wf="rip"]') === null, 'Riscaldamento cardio: serie e ripetizioni non si compilano (solo tempo)');
    ok(tr.querySelector('[data-vid]') !== null, 'Riscaldamento: bottone ▶ video sulla riga (come nella scheda)'); }
  w.eval('riscaldaRows()[0].esercizio=""; riscaldaRows()[0].serie=1; riscaldaRows()[0].rip=10; riscaldaRows()[0].min=0; persist("scheda"); renderRiscaldamento(ensureSets());');
  w.eval('riscaldaRows()[0].esercizio="Stretch test"; persist("scheda");');  /* simula la scelta dal picker */
  ok(w.eval('riscaldaRows()[0].esercizio') === 'Stretch test' && w.eval('riscaldaRows()[0].serie') === 1, 'Riscaldamento: esercizio (dal selettore) + serie salvati');
  ok(w.eval('schedaRows().reduce(function(a,r){return a+sTL(r);},0)') === tlPrima && w.eval('schedaRows().length') === 2, 'Riscaldamento: NON conta nel TL né tocca la scheda Pesi');
  /* v1.1.6: il cardio del riscaldamento conta SOLO nel radar Volume/Equilibrio (scelta di Marco) */
  { const code = 202699;
    w.eval('DOC.storico_risc=[{scheda:' + code + ',giorno:"Lunedì",esercizio:"Cyclette",min:20,set:"Base"},{scheda:' + code + ',giorno:"Mercoledì",esercizio:"Ellittica",min:10,set:"Base"}];');
    ok(w.eval('riscEquivSets(' + code + ')') === 3, 'Radar/riscaldamento: 30 min di cardio → 3 serie equivalenti (min÷10)');
    ok(w.eval('riscEquivSets(' + code + ',"Casa")') === 0 && w.eval('riscEquivSets(' + code + ',"Base")') === 3, 'Radar/riscaldamento: rispetta il filtro Training Set');
    ok(w.eval('riscEquivSets(202600)') === 0, 'Radar/riscaldamento: nessun contributo per settimane senza riscaldamento cardio');
    /* la garanzia che conta: NON entra nelle metriche di carico */
    const tlPre = w.eval('JSON.stringify(schedeAggr().map(function(a){return [a.scheda,Math.round(a.tl)];}))');
    const rpePre = w.eval('JSON.stringify(rpeByWeek())');
    w.eval('DOC.storico_risc.push({scheda:' + code + ',giorno:"Venerdì",esercizio:"Vogatore",min:60,set:"Base"});');
    ok(w.eval('JSON.stringify(schedeAggr().map(function(a){return [a.scheda,Math.round(a.tl)];}))') === tlPre, 'Radar/riscaldamento: aggiungerne NON cambia il TL (metriche di carico intatte)');
    ok(w.eval('JSON.stringify(rpeByWeek())') === rpePre, 'Radar/riscaldamento: NON entra nel carico interno sRPE/monotonia');
    /* persistenza: viaggia nel profilo e nel backup */
    ok(w.eval('Object.keys(docProfileData()).indexOf("storico_risc")>=0'), 'Radar/riscaldamento: storico_risc incluso nei dati del profilo (persistenza)');
    w.eval('DOC.storico_risc=[];');
  }
  /* ── Progressi: stesso conteggio del ⚖ Bilanciamento (unificato) ── */
  { const code = 202698;
    const pre = w.eval('DOC.storico.length');
    w.eval('DOC.storico.push({scheda:' + code + ',giorno:"Lunedì",esercizio:"Panca piana con bilanciere - presa media",macro:"Pettorali",serie:4,rip:6,peso:80,set:"Base"});');
    const a = JSON.parse(w.eval('JSON.stringify(schedeAggr().filter(function(x){return x.scheda===' + code + ';})[0].sets)'));
    ok(a['Pettorali'] === 4 && a['Spalle'] === 2 && a['Braccia'] === 2,
       'Progressi: le serie salvate si spalmano come nel Bilanciamento (panca → Spalle e Braccia a metà)');
    const tlPre = w.eval('schedeAggr().filter(function(x){return x.scheda===' + code + ';})[0].tl');
    ok(typeof tlPre === 'number' && tlPre > 0, 'Progressi: il TL resta il suo (il nuovo conteggio tocca solo le serie)');
    w.eval('showTab("progressi")');
    const hp = d.getElementById('panel-progressi').innerHTML;
    ok(/fill-rule="evenodd"/.test(hp), 'Progressi: il radar mostra la fascia di riferimento come il Bilanciamento');
    { const box = [...d.querySelectorAll('#panel-progressi .chart-box')].find(b => /Equilibrio · distribuzione/.test(b.textContent));
      ok(!!box && box.querySelectorAll('svg text.lbl').length === 6 && !/Cardio/.test(box.querySelector('svg').textContent),
         'Progressi: la ragnatela «Equilibrio · distribuzione» ha i 6 gruppi dei pesi, senza Cardio');
      const barre = [...d.querySelectorAll('#panel-progressi .chart-box')].find(b => /Serie per gruppo/.test(b.textContent));
      ok(!!barre && /Cardio/.test(barre.textContent), 'Progressi: il Cardio resta visibile nelle barre «Serie per gruppo» (quantità)'); }
    ok(!/>10<\/text>/.test(hp) || !/>20<\/text>/.test(hp),
       'Progressi: via le vecchie soglie fisse 10/20 dal grafico a barre (ogni gruppo ha la sua zona)');
    w.eval('DOC.storico.length=' + pre + '; showTab("allenamento");');
  }
  w.eval('creaTrainingSet("Vuota2","__vuota__");');
  ok(w.eval('riscaldaRows().length') === 0, 'Riscaldamento: un nuovo set (vuoto) parte senza riscaldamenti');
  w.eval('switchTrainingSet("Casa");');
  ok(w.eval('riscaldaRows().length') === 1 && w.eval('riscaldaRows()[0].esercizio') === 'Stretch test', 'Riscaldamento: appartiene al Training Set (tornando a «Casa» è ancora lì)');
  w.eval('pesiView="riscaldamento"; renderAllenamento();');
  d.querySelector('#panel-allenamento [data-wdel="0"]').click();
  ok(w.eval('riscaldaRows().length') === 0, 'Riscaldamento: ✕ elimina la riga');
  w.eval('pesiView="scheda"; showTab("allenamento");');
  /* il selettore della scheda Pesi ESCLUDE lo stretching (solo esercizi di allenamento) */
  d.querySelector('#panel-allenamento .ex-pick').click();
  { const names = [...d.querySelectorAll('.exp-it')].map(x=>x.dataset.nome);
    const nessunoStretch = names.length>0 && w.eval('('+JSON.stringify(names)+').every(function(n){var e=esLookup(n);return e&&String(e.categoria||"").toLowerCase()!=="stretching";})');
    ok(nessunoStretch, 'Scheda Pesi: il selettore esercizi ESCLUDE lo stretching ('+names.length+' voci)'); }
  w.eval('closeModal();');
  ok(w.eval('schedaCode(isoWeek(new Date("2026-06-11T12:00:00")).anno, isoWeek(new Date("2026-06-11T12:00:00")).sett)') === 202624, 'conversione data -> settimana ISO (11/06/2026 = 202624)');
  /* FOTO dal telefono collegato: dal data-URI al file binario in foto/ + metadati in DOC.foto */
  { const nFotoPre = w.eval('(DOC.foto||[]).length');
    const imgUri = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT,'docs','img','logo.png')).toString('base64');
    const nSalvate = await w.eval('importaFotoRientro(' + JSON.stringify([{tag:'fronte',data:'2026-08-17',img:imgUri},{tag:'retro',data:'2026-08-17',img:imgUri}]) + ')');
    ok(nSalvate === 2 && w.eval('(DOC.foto||[]).length') === nFotoPre + 2, 'foto dal telefono: le due immagini vengono salvate (metadati in DOC.foto)');
    { const ff = w.eval('DOC.foto[DOC.foto.length-2]');
      ok(ff.tag === 'fronte' && ff.data === '2026-08-17' && /^f\d+-[a-z0-9]+\.png$/.test(ff.file), 'foto dal telefono: tag, data e nome file nel formato del tab Corpo (' + ff.file + ')');
      ok(w.eval('(function(){var n=DOC.foto[DOC.foto.length-2].file; return !!(dirHandle||window.tmsFS);})()'), 'foto dal telefono: scritte tramite lo stesso canale binario delle altre foto'); }
    /* l'ordinamento delle viste riconosce i tag veri (fronte/lato/retro) */
    ok(w.eval('fotoViewOrder("fronte")') === 0 && w.eval('fotoViewOrder("lato")') === 1 && w.eval('fotoViewOrder("retro")') === 2, 'foto: ordine viste fronte→lato→retro');
    ok(w.eval('fotoViewOrder("anteriore")') === 0 && w.eval('fotoViewOrder("posteriore")') === 2, 'foto: riconosciuti anche i sinonimi lunghi (anteriore/posteriore)');
    w.eval('DOC.foto.length=' + nFotoPre + ';');   /* ripulisce: i test foto successivi partono dallo stato del template */
  }
  /* v1.0.67: guida senza link ai PDF locali, footer senza motto, backup col nome del profilo */
  w.eval('showTab("guida")');
  w.eval('guidaMode = "completa"; renderGuida()');
  const guida = d.getElementById('panel-guida').innerHTML;
  ok(!guida.includes('Documentazione/') && guida.includes('doi.org'), 'Guida §12 (completa): niente link locali, restano DOI/Scholar');
  /* la guida spiega il telefono collegato (rapida e completa) */
  ok(guida.includes('gc-scambio') && guida.includes('Una scheda sola, due schermi') && guida.includes('TMS Scheda') && !guida.includes('Crea il file per il coach'), 'Guida completa: sezione 10 Scheda ↔ cliente (app TMS Scheda)');
  ok(guida.includes('14 · Licenza'), 'Guida completa: sezioni rinumerate (Licenza = 14)');
  ok(!/class="sec[^"]*"[^>]*>▌/.test(guida), 'Guida: nessun glifo ▌ nelle intestazioni (la barra è quella del CSS, non doppia)');
  w.eval('guidaMode = "rapida"; renderGuida()');
  const rapida = d.getElementById('panel-guida').innerHTML;
  ok(rapida.includes('Telefono collegato') && !rapida.includes('📲 Esporta scheda') && !rapida.includes('Importa rientro'), 'Guida rapida: passo del telefono collegato, niente più file');
  ok(!d.body.innerHTML.includes('Tarnished'), 'nessuna istanza di «Rise, Tarnished»');
  w.eval('window.__nomeBk=null; window.__ocBk=HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){ window.__nomeBk=this.download; };');
  { const pb = w.eval('backupScarica()'); await settle(30);
    ok(/Backup di tutto il TMS/.test(d.getElementById('modal').textContent) && d.getElementById('pk-pw-on'), 'Backup: chiede se proteggerlo con una password');
    d.getElementById('pk-ok').click(); await pb; }
  w.eval('HTMLAnchorElement.prototype.click=window.__ocBk;');
  const nomeBk = w.eval('window.__nomeBk');
  ok(typeof nomeBk === 'string' && /^TMS-backup-\d{4}-\d\d-\d\d\.tmsb$/.test(nomeBk), 'Backup: un file .tmsb con la data (' + nomeBk + ')');
  /* ── Semaforo clienti: triage integrato in ogni riga profilo, SOLA LETTURA ── */
  w.eval('profOpen = null; showTab("profilo")');
  ok(d.getElementById('cr-led-template') !== null && d.getElementById('cr-led-wander') !== null, 'semaforo: pallino in ogni riga profilo (niente box separato che duplica)');
  ok(d.getElementById('cruscotto-box') === null, 'semaforo: nessuna sezione cruscotto separata (unificata nella lista profili)');
  ok(d.querySelector('#cr-sum-template') !== null, 'semaforo: la riga del profilo porta la sintesi sotto il nome');
  /* soglie del semaforo (funzione pura, deterministica) */
  ok(w.eval('cruscottoLivello({hasData:true, acwr:1.7, stale:1})') === 'danger', 'semaforo: ACWR > 1.5 → 🔴');
  ok(w.eval('cruscottoLivello({hasData:true, acwr:1.0, stale:3})') === 'danger', 'semaforo: scheda ferma ≥3 settimane → 🔴');
  ok(w.eval('cruscottoLivello({hasData:true, acwr:1.4, stale:0, monoHigh:true})') === 'danger', 'semaforo: monotonia alta + ACWR>1.3 → 🔴');
  ok(w.eval('cruscottoLivello({hasData:true, acwr:1.4, stale:0})') === 'warn', 'semaforo: ACWR 1.3–1.5 → 🟡');
  ok(w.eval('cruscottoLivello({hasData:true, acwr:1.0, stale:2})') === 'warn', 'semaforo: ferma 2 settimane → 🟡');
  ok(w.eval('cruscottoLivello({hasData:true, acwr:1.0, stale:0, monoHigh:true})') === 'warn', 'semaforo: monotonia alta → 🟡');
  ok(w.eval('cruscottoLivello({hasData:true, acwr:1.0, stale:1})') === 'ok', 'semaforo: tutto in zona → 🟢');
  ok(w.eval('cruscottoLivello({hasData:false})') === 'none', 'semaforo: nessun dato → ⚪');
  /* settimaneFa e PR (su DOC sintetico, ripristinando lo stato) */
  const codeCur = w.eval('(function(){var w=isoWeek(new Date());return schedaCode(w.anno,w.sett);})()');
  ok(w.eval('settimaneFa(' + codeCur + ')') === 0 && w.eval('settimaneFa(0)') === null, 'settimaneFa: settimana corrente → 0, nessuna registrazione → null');
  ok(w.eval('(function(){var s=DOC.storico; DOC.storico=[{esercizio:"X",peso:100,scheda:202601},{esercizio:"X",peso:110,scheda:202602}]; var r=prUltimaSettimana(); DOC.storico=s; return r.length===1 && r[0].nome==="X" && r[0].peso===110;})()') === true, 'PR: peso che batte le settimane precedenti rilevato');
  ok(w.eval('(function(){var s=DOC.storico; DOC.storico=[{esercizio:"X",peso:100,scheda:202601}]; var r=prUltimaSettimana(); DOC.storico=s; return r.length===0;})()') === true, 'PR: primo carico in assoluto non conta come PR recente');
  /* dati del cruscotto: un triage per profilo, calcoli reali, NESSUNA scrittura, DOC intatto */
  const apActive = w.eval('activeProfile'), stLen = w.eval('DOC.storico.length'), fcPrima = fsmem._files.size;
  const crum = await w.eval('cruscottoDati()');
  ok(Array.isArray(crum) && crum.length === 2, 'cruscotto: un triage per ogni profilo (2)');
  ok(crum.every(t => ['danger', 'warn', 'ok', 'none'].includes(t.level)), 'cruscotto: ogni cliente ha un livello semaforo valido');
  const tT = crum.find(t => t.slug === 'template');
  ok(tT && typeof tT.acwr === 'number' && tT.acwr > 0, 'cruscotto: ACWR calcolato per il template (' + (tT ? tT.acwr.toFixed(2) : '—') + ')');
  ok(tT && tT.hasRpe === true && typeof tT.mono === 'number', 'cruscotto: monotonia calcolata (il template ha gli RPE attivi)');
  ok(w.eval('activeProfile') === apActive && w.eval('DOC.storico.length') === stLen, 'cruscotto: profilo attivo e DOC intatti dopo il calcolo (sola lettura)');
  ok(fsmem._files.size === fcPrima, 'cruscotto: nessun file scritto (read-only)');
  /* render: il pallino e la sintesi vengono dipinti nella riga di ogni profilo */
  await w.eval('aggiornaSemafori(true)');
  await settle(60);
  ok(d.getElementById('cr-led-template').textContent === '●' && d.getElementById('cr-led-template').style.color !== '', 'semaforo: pallino dipinto (col suo colore) sulla riga del template');
  ok(d.getElementById('cr-sum-template').innerHTML.includes('ACWR'), 'semaforo: sintesi (ACWR · aggiornamento · monotonia) sotto il nome');
  ok(d.getElementById('cr-led-template').title.length > 10 && d.getElementById('cr-led-template').title !== 'Stato in calcolo…', 'semaforo: il significato del pallino sta nel suo suggerimento');
  /* ── Foto progressi: template demo → player «tutti» a gruppi + confronto a calendario ── */
  w.eval('switchProfile("template")'); await settle(300);
  w.eval('showTab("corpo")');
  ok(w.eval('(DOC.foto||[]).length') === 45, 'foto: template con le foto demo caricate (45: 15 date × 3 viste)');
  ok(w.eval('fotoDates().length') === 15, 'foto: 15 date distinte (fotoDates), una al mese');
  ok(w.eval('fotoTag="", fotoSteps().length') === 15 && w.eval('fotoSteps()[0].foto.length') === 3, 'foto: vista «tutti» = un passo per data con 3 viste affiancate');
  ok(w.eval('fotoTag="anteriore", fotoSteps().length') === 15 && w.eval('fotoSteps()[0].foto.length') === 1, 'foto: vista specifica = una foto per passo');
  ok(w.eval('fotoSnapDate("2026-03-15")') === '2026-03-02', 'foto: il calendario aggancia alla sessione foto più vicina');
  w.eval('fotoTag=""; fotoMode="confronto"; renderFotoSezione();'); await settle(40);
  ok(d.getElementById('foto-cmp-a') && d.getElementById('foto-cmp-a').type === 'date', 'foto: confronto con selettore a calendario (input date)');
  ok(d.getElementById('foto-cmp-imgs-a') !== null && d.getElementById('foto-cmp-imgs-b') !== null, 'foto: confronto con contenitori viste affiancate (prima/dopo)');
  w.eval('fotoTag=""; fotoMode="riproduzione"; renderFotoSezione();');
  /* ── Foto progressi (tab Corpo): scrittura binaria locale + metadati in corpo.json ── */
  w.eval('switchProfile("wander")'); await settle(300);
  w.eval('showTab("corpo")');
  ok(d.getElementById('foto-box') !== null, 'foto: sezione 📸 Foto progressi nel tab Corpo');
  const nFotoPrima = w.eval('(DOC.foto||[]).length');
  await w.eval('(async()=>{ const file=new File([new Uint8Array([255,216,255,224])],"test.jpg",{type:"image/jpeg"}); await salvaFoto(file,"2026-03-01","fronte"); })()');
  await settle(500);  /* attende la scrittura binaria + il persist debounced di corpo.json */
  ok(w.eval('(DOC.foto||[]).length') === nFotoPrima + 1, 'foto: metadato aggiunto a DOC.foto');
  const fmeta = w.eval('DOC.foto[DOC.foto.length-1]');
  ok(fmeta && fmeta.data === '2026-03-01' && fmeta.tag === 'fronte' && /^f\d+/.test(fmeta.file), 'foto: data/tag/nome file registrati');
  const fbytes = fsmem._files.get('TMS_Dati/wander/foto/' + fmeta.file);
  ok(fbytes && fbytes.constructor && fbytes.constructor.name === 'Uint8Array' && fbytes.length === 4 && fbytes[0] === 255 && fbytes[1] === 216, 'foto: file BINARIO in TMS_Dati/wander/foto/ (4 byte JPEG verificati)');
  let corpoJson = null; try { corpoJson = JSON.parse(fsmem._files.get('TMS_Dati/wander/corpo.json')); } catch(e){}
  ok(corpoJson && Array.isArray(corpoJson.foto) && corpoJson.foto.some(x => x.file === fmeta.file), 'foto: metadati persistiti in corpo.json');
  const snapFoto = await w.eval(SNAP_BK);
  ok(Array.isArray(snapFoto.profiles['wander'].foto) && snapFoto.profiles['wander'].foto.length >= 1, 'foto: metadati nel backup');
  /* il backup .tmsb porta le immagini come file, byte per byte */
  { const bkF = await leggiTmsb(w, (await w.eval('backupCostruisci(null).then(function(r){ return r.bytes; })')));
    ok((bkF.file.wander || []).includes('foto/' + fmeta.file) && bkF.man.conta.foto >= 1, 'backup: l\'immagine entra nel .tmsb come file (foto/' + fmeta.file + ')'); }
  /* i VECCHI backup .json «completi» avevano le immagini come data-URI: il ripristino le riscrive ancora */
  { const ff = { [fmeta.file]: 'data:image/jpeg;base64,' + Buffer.from(fbytes).toString('base64') };
    /* il ripristino rimette il file al suo posto: lo cancello dal disco e lo riscrivo */
    const via = 'TMS_Dati/wander/foto/' + fmeta.file;
    fsmem._files.delete(via);
    ok(!fsmem._files.has(via), 'prova: immagine rimossa dal disco');
    ok(await w.eval('fotoScriviDataUri(profileDir,' + JSON.stringify(fmeta.file) + ',' + JSON.stringify(ff[fmeta.file]) + ')') === true,
       'ripristino: l\'immagine viene riscritta nella cartella foto/');
    const tornati = fsmem._files.get(via);
    ok(tornati && tornati.length === fbytes.length && tornati[0] === 255 && tornati[1] === 216,
       'ripristino: i byte tornano IDENTICI all\'originale (andata e ritorno base64 senza perdite)'); }
  /* modalità Confronto: due viste con immagini caricate dal disco */
  w.eval('fotoMode="confronto"; renderFotoSezione();'); await settle(80);
  ok(d.getElementById('foto-cmp-a') !== null && d.getElementById('foto-cmp-b') !== null, 'foto: modalità Confronto con selettori prima/dopo');
  w.eval('fotoMode="riproduzione"; renderFotoSezione();'); await settle(40);
  ok(d.getElementById('foto-pl-range') !== null && d.getElementById('foto-pl-play') !== null, 'foto: modalità Riproduzione con cursore e play');
  /* ── Report: sezione foto prima/dopo con embedding base64 (PDF + digitale) ── */
  w.eval('showTab("report")');
  ok(d.querySelector('#panel-report [data-rep="foto"]') !== null, 'report: casella sezione «Foto progressi» nei toggle');
  ok(d.getElementById('rep-foto-a') !== null && d.getElementById('rep-foto-b') !== null, 'report: selettori foto prima/dopo presenti');
  w.eval('DOC.dati_utente.report.foto=true; DOC.dati_utente.report.fotoPrima=DOC.foto[0].file; DOC.dati_utente.report.fotoDopo=DOC.foto[DOC.foto.length-1].file;');
  await w.eval('ensureReportFoto()');
  w.eval('renderReport()');
  const repFotoHtml = d.querySelector('#panel-report .rep-doc').innerHTML;
  ok(repFotoHtml.includes('Foto progressi — prima / dopo'), 'report: sezione foto presente quando attiva');
  ok(repFotoHtml.includes('data:image/'), 'report: foto incorporata come data URI (entra in PDF e report digitale)');
  w.eval('DOC.dati_utente.report.foto=false; renderReport();');
  dom.window.close();
}

console.log('--- T1c: video predefiniti/personali (toggle, override, scrittura binaria) ---');
{
  const idb = makeIDB(null);
  const fsmem = makeTmsFS();
  await fsmem.mkdir('database'); await fsmem.mkdir('database/video');
  fsmem._files.set('database/video/demo.mp4', 'PREDEFINITO');
  fsmem._files.set('database/video/altro.mp4', 'PREDEFINITO2');
  const { dom, errors } = await load({ idb, tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window;
  ok(errors.length === 0, 'nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  w.eval('localStorage.setItem("tms-video-pers","0")');
  ok(await w.eval('videoSorgente("demo.mp4").then(s=>s.fonte)') === 'predefinito', 'toggle OFF -> video predefinito');
  ok(await w.eval('videoSorgente("demo.mp4").then(s=>s.fh.getFile()).then(f=>f.type)') === 'video/mp4', 'File dal ponte con MIME video/mp4 (fix riproduzione, v1.0.67)');
  ok((await w.eval('embedVideoFiles(["demo.mp4"]).then(m=>m["demo.mp4"]||"")')).startsWith('data:video/mp4;base64,'), 'data-URI dei video incorporati con MIME corretto');
  let wrErr = null;
  try { await w.eval('(async()=>{ const fh=await videoCustomHandle("demo.mp4",true); const wr=await fh.createWritable(); await wr.write(new Uint8Array([77,80,52,0,255,128,1])); await wr.close(); })()'); } catch(e){ wrErr = e.message; }
  ok(!wrErr, 'caricamento video personale via ponte senza eccezioni' + (wrErr ? ' -> ' + wrErr : ''));
  const scritto = fsmem._files.get('TMS_Dati/video/demo.mp4');
  ok(scritto && scritto.constructor && scritto.constructor.name === 'Uint8Array' && scritto.length === 7 && scritto[0] === 77 && scritto[4] === 255, 'scrittura BINARIA intatta in TMS_Dati/video/ (7 byte verificati)');
  w.eval('localStorage.setItem("tms-video-pers","1")');
  ok(await w.eval('videoSorgente("demo.mp4").then(s=>s.fonte)') === 'personale', 'toggle ON + personale presente -> video personale');
  ok(await w.eval('videoSorgente("altro.mp4").then(s=>s.fonte)') === 'predefinito', 'toggle ON ma personale assente -> fallback al predefinito');
  let rmErr = null;
  try { await w.eval('(async()=>{ const vd=await videoCustomDir(false); await vd.removeEntry("demo.mp4"); })()'); } catch(e){ rmErr = e.message; }
  ok(!rmErr && !fsmem._files.has('TMS_Dati/video/demo.mp4'), 'rimozione del personale (il predefinito resta)');
  ok(await w.eval('videoSorgente("demo.mp4").then(s=>s.fonte)') === 'predefinito', 'dopo la rimozione si torna al predefinito');
  w.eval('localStorage.setItem("tms-video-pers","0")');
  dom.window.close();
}

console.log('--- T2: desktop, nessun handle salvato ---');
{
  const idb = makeIDB(null);
  const fsmem = makeTmsFS();
  const { dom, errors } = await load({ idb, tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document;
  ok(errors.length === 0, 'nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  ok(d.getElementById('overlay').classList.contains('hidden'), 'auto-connessione senza gate');
  ok(w.eval('dirHandle && dirHandle._local === true'), 'connesso con lo shim dati locali');
  ok(fsmem._files.has('TMS_Dati/profili.json'), 'dati scritti via ponte');
  dom.window.close();
}

console.log('--- T3: browser con FSA + handle stantio -> gate riconnetti ---');
{
  const stale = makeStaleHandle();
  const idb = makeIDB(stale.handle);
  const { dom, errors } = await load({ idb, fsa: true });
  await settle();
  const d = dom.window.document;
  ok(errors.length === 0, 'nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  ok(!d.getElementById('overlay').classList.contains('hidden'), 'gate mostrato');
  ok(/Ricollega/i.test(d.getElementById('ov-title').textContent), 'titolo "Ricollega la cartella"');
  ok(stale.calls.query === 1 && stale.calls.request === 1, 'flusso permessi browser invariato (query+request)');
  dom.window.close();
}

console.log('--- T4: browser con FSA, nessun handle -> gate connetti ---');
{
  const idb = makeIDB(null);
  const { dom, errors } = await load({ idb, fsa: true });
  await settle();
  const d = dom.window.document;
  ok(errors.length === 0, 'nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  ok(!d.getElementById('overlay').classList.contains('hidden'), 'gate mostrato');
  ok(/Connetti la cartella/i.test(d.getElementById('ov-title').textContent), 'titolo "Connetti la cartella"');
  ok(d.getElementById('conn').style.display !== 'none' && d.getElementById('conn-txt').textContent === 'non connesso', 'indicatore visibile con "non connesso" quando serve');
  dom.window.close();
}

console.log('--- T5: browser senza FSA e senza ponte -> gate non supportato ---');
{
  const { dom, errors } = await load({});
  await settle();
  const d = dom.window.document;
  ok(errors.length === 0, 'nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  ok(/non supportato/i.test(d.getElementById('ov-title').textContent), 'titolo "Browser non supportato"');
  dom.window.close();
}

console.log('--- T6: bilingue IT/EN (interruttore lingua, traduzione markup statico) ---');
{
  /* default IT: il markup statico resta italiano */
  const { dom: domIt, errors: errIt } = await load({ idb: makeIDB(null), tmsFS: makeTmsFS(), fsa: true });
  await settle();
  const wIt = domIt.window, dIt = wIt.document;
  ok(errIt.length === 0, 'IT: nessun errore runtime' + (errIt.length ? ' -> ' + errIt.join(' | ') : ''));
  ok(wIt.eval("t('Ho capito')") === 'Ho capito', 'IT: t() restituisce la stringa italiana invariata');
  ok(dIt.querySelector('[data-tab="allenamento"] [data-i18n]').textContent === 'Pesi', 'IT: tab «Pesi» in italiano');
  ok(dIt.getElementById('btn-lang').textContent === 'EN', 'IT: il pulsante lingua propone «EN»');
  domIt.window.close();

  /* lingua EN salvata: il markup statico è tradotto in inglese */
  const { dom: domEn, errors: errEn } = await load({ idb: makeIDB(null), tmsFS: makeTmsFS(), fsa: true, lang: 'en' });
  await settle();
  const wEn = domEn.window, dEn = wEn.document;
  ok(errEn.length === 0, 'EN: nessun errore runtime' + (errEn.length ? ' -> ' + errEn.join(' | ') : ''));
  ok(wEn.eval("LANG") === 'en', 'EN: lingua letta da localStorage');
  ok(wEn.eval("t('Ho capito')") === 'Got it', 'EN: t() traduce dal dizionario');
  ok(wEn.eval("t('stringa non tradotta xyz')") === 'stringa non tradotta xyz', 'EN: fallback all\'italiano se manca la voce');
  ok(dEn.querySelector('[data-tab="allenamento"] [data-i18n]').textContent === 'Weights', 'EN: tab «Pesi» → «Weights»');
  ok(dEn.querySelector('[data-tab="alimentazione"] [data-i18n]').textContent === 'Nutrition', 'EN: tab «Alimentazione» → «Nutrition»');
  ok(dEn.getElementById('disc-ok').textContent === 'Got it', 'EN: disclaimer «Ho capito» → «Got it»');
  ok(wEn.eval("renderProfilo(); document.getElementById('lnk-storico').textContent").includes('History') , 'EN: riga del profilo «Storico» → «History»');
  ok(dEn.getElementById('btn-impost').title === 'Settings, guide and reports', 'EN: suggerimento di ⚙ tradotto');
  ok(/select the <strong>TMS<\/strong> folder/i.test(dEn.getElementById('overlay-sub').innerHTML), 'EN: overlay-sub (data-i18n-html) tradotto');
  ok(dEn.getElementById('btn-lang').textContent === 'IT', 'EN: il pulsante lingua propone «IT»');
  ok(wEn.eval("renderProfilo(); document.getElementById('prof-new').textContent") === '＋ New profile', 'EN: tab Profilo «＋ Nuovo profilo» → «＋ New profile»');
  ok(wEn.eval("renderProfilo(); (document.querySelector('#panel-profilo .sec')||{}).textContent||''").includes('Backup (all profiles together)'), 'EN: tab Profilo sezione Backup tradotta');
  ok(wEn.eval("renderAllenamento(); document.getElementById('btn-save-sched').textContent") === 'Save to History', 'EN: tab Pesi «Salva nello Storico» tradotto');
  ok(wEn.eval("exName('Squat con bilanciere')") === 'Barbell Squat', 'EN: nome esercizio dall\'inglese originale (ESEN per nome)');
  ok(wEn.eval("exName('Panca piana con bilanciere - presa media')") === 'Barbell Bench Press - Medium Grip', 'EN: nome esercizio composto tradotto');
  await settle(400);   /* lascia finire il semaforo del tab Profilo (asincrono) prima di chiudere la finestra */
  domEn.window.close();
}

console.log('--- T7: revisione 2026-11 — protezione dei dati ---');
{
  /* ricette CONDIVISE (2026-11-13): file proprio accanto al catalogo esercizi, migrazione
     delle ricette nate nei profili, rinomina seguita dagli altri profili, scarico in chiusura */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  const ing = g => [{ alimento: 'Fiocchi di avena', grammi: g }, { alimento: 'Banana, cruda', grammi: 100 }];
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'anna', nome: 'Anna', creato: '2026-01-01' }, { slug: 'bruno', nome: 'Bruno', creato: '2026-01-02' }], active: 'anna' }));
  for (const sl of ['anna', 'bruno']) {
    await fsmem.writeFile('TMS_Dati/' + sl + '/scheda.json', J({ settimanale: [], mensile: [] }));
    await fsmem.writeFile('TMS_Dati/' + sl + '/storico.json', '[]');
    await fsmem.writeFile('TMS_Dati/' + sl + '/corpo.json', J({ dati_utente: {}, storico_io: [] }));
    await fsmem.writeFile('TMS_Dati/' + sl + '/alimentazione.json', J({ bulk: [{ pasto: 'Colazione', alimento: 'Porridge', grammi: 200 }], mant: [], cut: [],
      ricette: [{ nome: 'Porridge', porzioni: 1, ingredienti: ing(sl === 'anna' ? 80 : 50) }] }));
  }
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem); await settle(500);
  const w = dom.window, d = w.document; w.alert = () => {}; w.confirm = () => true;
  const ricFile = () => { try { return JSON.parse(fsmem._files.get('TMS_Dati/ricette.json')); } catch (e) { return null; } };
  ok(errors.length === 0 && !w.eval('scrittureBloccate'), 'ricette condivise: avvio senza errori');
  ok(w.eval('DOC.ricette.length') === 1 && (ricFile() || []).length === 1 && ricFile()[0].nome === 'Porridge',
     'ricette condivise: la ricetta nata nel profilo passa nel catalogo comune (TMS_Dati/ricette.json)');
  ok(!('ricette' in JSON.parse(fsmem._files.get('TMS_Dati/anna/alimentazione.json'))), 'ricette condivise: il file del profilo non la tiene più');
  await w.eval('switchProfile("bruno")'); await settle(500);
  ok(w.eval('DOC.ricette.length') === 2 && w.eval('DOC.ricette.some(r=>r.nome==="Porridge (bruno)")') && w.eval('DOC.alimentazione.bulk[0].alimento') === 'Porridge (bruno)',
     'ricette condivise: stesso nome con ingredienti diversi → «Porridge (bruno)», e il piano di Bruno segue');
  ok((ricFile() || []).length === 2, 'ricette condivise: il catalogo comune su disco ha le due ricette');
  w.eval('apriRicetta("Porridge")'); d.getElementById('ric-nome').value = 'Porridge classico'; d.getElementById('ric-ok').click(); await settle(500);
  ok(JSON.stringify(w.eval('DOC.ricette.find(r=>r.nome==="Porridge classico").alias')) === '["Porridge"]' && w.eval('!!foodLookup("Porridge")'),
     'ricette condivise: rinominata ricorda il vecchio nome, e chi usa ancora quello la ritrova');
  await w.eval('switchProfile("anna")'); await settle(600);
  ok(w.eval('DOC.alimentazione.bulk[0].alimento') === 'Porridge classico' && JSON.parse(fsmem._files.get('TMS_Dati/anna/alimentazione.json')).bulk[0].alimento === 'Porridge classico',
     'ricette condivise: aprendo Anna, il suo piano passa al nome nuovo (anche su disco)');
  ok(w.eval('foodVal("Porridge classico",180,"kcal")') > 0, 'ricette condivise: nel piano di Anna la ricetta conta le sue kcal');
  const snap = JSON.parse(await w.eval(SNAP_BK_JSON));
  ok(Array.isArray(snap.ricette) && snap.ricette.length === 2, 'ricette condivise: il backup le comprende');
  w.eval('DOC.ricette.push({nome:"Chiusura",ingredienti:[{alimento:"Banana, cruda",grammi:100}]}); persist("ricette");');
  ok(w.eval('scaricaSubito()') >= 1 && (ricFile() || []).some(r => r.nome === 'Chiusura'), 'ricette condivise: alla chiusura la modifica in attesa parte subito');
  w.eval('annulla()'); await settle(500);
  ok(!w.eval('DOC.ricette.some(r=>r.nome==="Chiusura")'), 'ricette condivise: Ctrl+Z annulla anche le ricette');
  dom.window.close();
}
{
  /* ricette.json che c'è ma non si legge: non si riscrive vuoto, si bloccano le scritture */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'anna', nome: 'Anna', creato: '2026-01-01' }], active: 'anna' }));
  for (const f of ['scheda', 'storico', 'corpo', 'alimentazione']) await fsmem.writeFile('TMS_Dati/anna/' + f + '.json', J(f === 'scheda' ? { settimanale: [], mensile: [] } : f === 'storico' ? [] : f === 'corpo' ? { dati_utente: {} } : { bulk: [], mant: [], cut: [] }));
  await fsmem.writeFile('TMS_Dati/ricette.json', '[{"nome":"Porridge","ingre');
  const { dom } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem); await settle(400);
  const w = dom.window; w.alert = () => {}; w.confirm = () => true;
  ok(!!w.eval('scrittureBloccate') && /ricette\.json/.test(w.eval('scrittureBloccate.file')), 'ricette.json illeggibile → salvataggio sospeso, col nome del file');
  ok(fsmem._files.get('TMS_Dati/ricette.json') === '[{"nome":"Porridge","ingre', 'ricette.json illeggibile: il file resta intatto');
  dom.window.close();
}
{
  /* profilo esistente su disco con lo STORICO illeggibile: l'app non deve riscriverlo */
  const fsmem = makeTmsFS();
  const J = o => JSON.stringify(o);
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list:[{slug:'anna',nome:'Anna',creato:'2026-01-01'},{slug:'bruno',nome:'Bruno',creato:'2026-01-02'}], active:'anna' }));
  await fsmem.writeFile('TMS_Dati/anna/scheda.json', J({ settimanale:[{giorno:'Lunedì',esercizio:'Squat con bilanciere',serie:3,rip:5,peso:100}], mensile:[] }));
  await fsmem.writeFile('TMS_Dati/anna/storico.json', '[{"scheda":202640,"esercizio":"Squat con bil');   /* troncato */
  await fsmem.writeFile('TMS_Dati/anna/corpo.json', J({ dati_utente:{sesso:'F'}, storico_io:[] }));
  await fsmem.writeFile('TMS_Dati/anna/alimentazione.json', J({ bulk:[], mant:[], cut:[] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem); await settle(400);
  const w = dom.window, d = w.document;
  w.alert = () => {}; w.confirm = () => true;
  ok(errors.length === 0, 'storico rotto: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  ok(!!w.eval('scrittureBloccate') && /storico\.json/.test(w.eval('scrittureBloccate.file')), 'storico illeggibile → salvataggio sospeso, col nome del file');
  ok(fsmem._files.get('TMS_Dati/anna/storico.json').startsWith('[{"scheda":202640,"esercizio":"Squat con bil') && fsmem._files.get('TMS_Dati/anna/storico.json').length < 60, 'il file rotto NON viene riscritto all\'avvio');
  ok(d.getElementById('conn').className.includes('is-err'), 'indicatore di connessione in errore (visibile)');
  ok(!d.getElementById('modal-bk').classList.contains('hidden') && d.getElementById('modal').textContent.includes('storico.json'), 'modale che spiega quale file non si legge');
  w.eval('closeModal(); DOC.storico.push({scheda:202641,esercizio:"X",serie:1,rip:1,peso:1}); persist("storico"); persist("*");');
  await settle(700);
  ok(fsmem._files.get('TMS_Dati/anna/storico.json').length < 60, 'col blocco attivo persist() non scrive (lo storico rotto resta intatto)');
  ok(w.eval('scaricaSubito()') === 0, 'col blocco attivo nemmeno lo scarico in chiusura scrive');
  dom.window.close();
}
{
  /* cambio profilo verso un profilo con un file rotto: si resta dove si è */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list:[{slug:'anna',nome:'Anna',creato:'2026-01-01'},{slug:'bruno',nome:'Bruno',creato:'2026-01-02'}], active:'anna' }));
  for (const f of ['scheda','storico','corpo','alimentazione']) await fsmem.writeFile('TMS_Dati/anna/'+f+'.json', J(f==='scheda'?{settimanale:[],mensile:[]}:f==='storico'?[{scheda:202640,esercizio:'Squat con bilanciere',seduta:1,macro:'Gambe',serie:3,rip:5,peso:100}]:f==='corpo'?{dati_utente:{}}:{bulk:[],mant:[],cut:[]}));
  await fsmem.writeFile('TMS_Dati/bruno/scheda.json', J({ settimanale:[], mensile:[] }));
  await fsmem.writeFile('TMS_Dati/bruno/storico.json', '');                    /* file vuoto = illeggibile, non «assente» */
  await fsmem.writeFile('TMS_Dati/bruno/corpo.json', J({ dati_utente:{}, storico_io:[{scheda:202640,peso:80}] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem); await settle(300);
  const w = dom.window, d = w.document; w.alert = () => {}; w.confirm = () => true;
  ok(w.eval('activeProfile') === 'anna' && !w.eval('scrittureBloccate') && w.eval('DOC.storico.length') === 1, 'profilo sano: caricato regolarmente');
  await w.eval('switchProfile("bruno")'); await settle(300);
  ok(w.eval('activeProfile') === 'anna' && w.eval('DOC.storico.length') === 1, 'cambio verso un profilo con file rotto: si resta sul profilo attuale');
  ok(fsmem._files.get('TMS_Dati/bruno/storico.json') === '' && JSON.parse(fsmem._files.get('TMS_Dati/bruno/corpo.json')).storico_io.length === 1, 'i file del profilo rotto non vengono toccati');
  ok(d.getElementById('modal').textContent.includes('bruno/storico.json'), 'avviso col file che non si legge');
  w.eval('closeModal()');

  /* salvataggio in attesa + cambio profilo: i dati del vecchio non finiscono nel nuovo */
  await fsmem.writeFile('TMS_Dati/bruno/storico.json', '[]');
  w.eval('DOC.scheda.settimanale.push({giorno:"Lunedì",esercizio:"Squat con bilanciere",serie:9,rip:9,peso:99}); persist("scheda");');
  await w.eval('switchProfile("bruno")'); await settle(700);
  ok(w.eval('activeProfile') === 'bruno', 'cambio profilo riuscito dopo aver sistemato il file');
  ok(JSON.parse(fsmem._files.get('TMS_Dati/anna/scheda.json')).settimanale.length === 1, 'la modifica in attesa è stata scritta nel profilo GIUSTO prima del cambio');
  ok(JSON.parse(fsmem._files.get('TMS_Dati/bruno/scheda.json')).settimanale.length === 0, 'la scheda del profilo di arrivo non riceve i dati del precedente');

  /* eliminare un profilo: la cartella va nel cestino interno, un omonimo nasce vuoto */
  await w.eval('deleteProfile("anna")'); await settle(400);
  ok(!fsmem._files.has('TMS_Dati/anna/storico.json'), 'profilo eliminato: la sua cartella non resta al suo posto');
  ok([...fsmem._files.keys()].some(k => /^TMS_Dati\/_eliminati\/anna-[^/]+\/storico\.json$/.test(k)), 'profilo eliminato: i dati passano in TMS_Dati/_eliminati/ (recuperabili)');
  await w.eval('createProfile("Anna")'); await settle(500);
  ok(w.eval('activeProfile') === 'anna' && w.eval('DOC.storico.length') === 0, 'profilo nuovo con lo stesso nome: parte VUOTO, non eredita i dati dell\'eliminato');
  /* eliminare il profilo ATTIVO: il cambio profilo non deve riscrivere la cartella appena tolta */
  w.eval('DOC.storico.push({scheda:202650,esercizio:"Squat con bilanciere",seduta:1,macro:"Gambe",serie:1,rip:1,peso:77}); persist("storico");'); await settle(500);
  await w.eval('deleteProfile("anna")'); await settle(500);
  ok(w.eval('activeProfile') === 'bruno' && !w.eval('profili.some(p=>p.slug==="anna")'), 'elimina il profilo ATTIVO: si passa a un altro profilo');
  ok(![...fsmem._files.keys()].some(k => k.startsWith('TMS_Dati/anna/')), 'elimina il profilo ATTIVO: la sua cartella non viene riscritta dal cambio profilo');
  ok([...fsmem._files.keys()].filter(k => /^TMS_Dati\/_eliminati\/anna-[^/]+\/storico\.json$/.test(k)).some(k => fsmem._files.get(k).includes('77')), 'elimina il profilo ATTIVO: i suoi ultimi dati sono nel cestino');
  await w.eval('createProfile("Anna")'); await settle(500);
  ok(w.eval('activeProfile') === 'anna' && w.eval('DOC.storico.length') === 0, 'profilo attivo eliminato e ricreato: parte vuoto');

  /* scarico immediato alla chiusura */
  w.eval('DOC.scheda.settimanale.push({giorno:"Martedì",esercizio:"Squat con bilanciere",note:"ULTIMO TASTO",serie:1,rip:1,peso:1}); persist("scheda");');
  ok(w.eval('scaricaSubito()') >= 1 && fsmem._files.get('TMS_Dati/anna/scheda.json').includes('ULTIMO TASTO'), 'chiusura: la modifica in attesa parte subito, senza aspettare i 350 ms');
  ok(w.eval('pendingSaves.size') === 0, 'chiusura: coda dei salvataggi svuotata');

  /* copia di sicurezza prima del ripristino */
  const snap = await w.eval(SNAP_BK_JSON);   /* stessa forma dei vecchi backup .json: il ripristino li legge ancora */
  w.eval('DOC.storico.push({scheda:202644,esercizio:"Squat con bilanciere",seduta:1,macro:"Gambe",serie:1,rip:1,peso:150}); persist("storico");'); await settle(500);
  w.eval('window.__snap=' + JSON.stringify(snap) + ';');
  await w.eval('restoreData({text:async()=>window.__snap})'); await settle(400);
  let ind = null; try { ind = JSON.parse(fsmem._files.get('TMS_Dati/backup_automatici/indice.json')); } catch (e) {}
  ok(ind && Array.isArray(ind.sicurezza) && ind.sicurezza.length === 1 && fsmem._files.has('TMS_Dati/backup_automatici/' + ind.sicurezza[0].file), 'ripristino: prima viene salvata una copia di sicurezza dello stato attuale');
  { const cs = (await leggiTmsb(w, fsmem._files.get('TMS_Dati/backup_automatici/' + ind.sicurezza[0].file))).snap;
    ok(/\.tmsb$/.test(ind.sicurezza[0].file) && cs.profiles.anna.storico.some(r => +r.peso === 150), 'la copia di sicurezza (.tmsb) contiene i dati di PRIMA del ripristino'); }
  ok(w.eval('DOC.storico.length') === 0, 'ripristino applicato (lo storico torna quello del backup)');
  ok((await w.eval('listaCopieDiSicurezza()')).length === 1, 'la copia di sicurezza compare fra quelle ripristinabili');
  ok(errors.length === 0, 'nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T8: revisione 2026-11 — calcoli e scheda ---');
{
  /* scenario autosufficiente (gira anche in CI, senza TMS_Dati): catalogo minimo + un profilo */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  const ES = (nome, macro, prim, sec) => ({ nome, macro, gruppo: macro, tipo: 'Multi-articolare', fattore: 1, muscoli_primari: prim, muscoli_secondari: sec, target: prim.concat(sec).join(', ') });
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'wander', nome: 'Wander', creato: '2026-01-01' }], active: 'wander' }));
  await fsmem.writeFile('TMS_Dati/esercizi.json', J([
    ES('Squat con bilanciere', 'Gambe', ['quadricipiti'], ['glutei']),
    ES('Trazioni alla sbarra (pull-up)', 'Schiena', ['gran dorsale'], ['bicipiti']),
    ES('Panca piana con bilanciere - presa media', 'Pettorali', ['pettorali'], ['tricipiti', 'spalle'])]));
  await fsmem.writeFile('TMS_Dati/wander/scheda.json', J({ settimanale: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', note: '', serie: 3, rip: 5, peso: 100, rest: '2:00' }], mensile: [], setAttivo: 'Base',
    setsSalvati: { Casa: { settimanale: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', note: '', serie: 3, rip: 10, peso: 40 }], mensile: [], riscaldamento: {} } }, setsOrdine: ['Base', 'Casa'] }));
  await fsmem.writeFile('TMS_Dati/wander/storico.json', J([202640, 202641].map(s => ({ scheda: s, esercizio: 'Squat con bilanciere', seduta: 1, test: false, macro: 'Gambe', serie: 3, rip: 5, peso: 100, rest: '2:00', rir: null, set: 'Base' }))));
  await fsmem.writeFile('TMS_Dati/wander/corpo.json', J({ dati_utente: { sesso: 'M', nascita: '1990-01-01', peso: 70, altezza: 175 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/wander/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document; w.alert = () => {}; w.confirm = () => true;

  /* note della scheda Pesi */
  w.eval('showTab("allenamento")');
  { const ta = d.querySelector('#panel-allenamento textarea.note-area'); const i = +ta.closest('tr').dataset.i;
    ta.value = 'gomiti stretti'; ta.dispatchEvent(new w.Event('input', { bubbles: true }));
    ok(w.eval('schedaRows()[' + i + '].note') === 'gomiti stretti', 'scheda Pesi: la nota digitata arriva ai dati (la textarea non era ascoltata)');
    await settle(600);
    ok(fsmem._files.get('TMS_Dati/wander/scheda.json').includes('gomiti stretti'), 'scheda Pesi: la nota finisce su disco'); }
  { w.eval('renderAllenamento(); renderAllenamento(); renderAllenamento(); window.__n=0; var _p=document.getElementById("panel-allenamento"); var _o=_p.oninput; _p.oninput=function(e){ window.__n++; return _o&&_o(e); };');
    const ta = d.querySelector('#panel-allenamento textarea.note-area'); ta.dispatchEvent(new w.Event('input', { bubbles: true }));
    ok(w.eval('window.__n') === 1, 'scheda Pesi: un solo ascoltatore sul pannello anche dopo più ridisegni'); }

  /* settimana precedente con anni ISO da 53 settimane */
  ok(w.eval('weekPrev(202701)') === 202653, 'weekPrev: prima della 2027-01 c\'è la 2026-53 (anno ISO da 53 settimane)');
  ok(w.eval('weekPrev(202601)') === 202552 && w.eval('weekPrev(202610)') === 202609, 'weekPrev: cambio d\'anno normale e settimana qualsiasi');

  /* ACWR su settimane di calendario */
  const ag = a => 'caricoCronico(' + JSON.stringify(a.map(([s, tl]) => ({ scheda: s, tl }))) + ')';
  { const c = w.eval(ag([[202601,100],[202602,100],[202603,100],[202604,100]]));
    ok(Math.abs(c[3].acwr - 1) < 1e-9 && Math.abs(c[0].acwr - 1) < 1e-9, 'ACWR: settimane consecutive a carico costante = 1 (anche la prima)'); }
  { const c = w.eval(ag([[202601,100],[202602,100],[202603,100],[202604,100],[202608,100]]));
    ok(c[4].acwr > 3.9, 'ACWR: dopo tre settimane di stop il rientro a pieno carico risulta alto (prima: 1,00)'); }
  { const c = w.eval(ag([[202601,100],[202603,100],[202605,100],[202607,100]]));
    ok(Math.abs(c[3].acwr - 1) < 1e-9, 'ACWR: chi salva ogni due settimane non ha «buchi» (ritmo diverso, conteggio sulle registrazioni)'); }
  { const c = w.eval('caricoCronico(' + JSON.stringify([[202601,100],[202602,100],[202606,100]].map(([s, tl]) => ({ scheda: s, tl }))) + ', false)');
    ok(Math.abs(c[2].acwr - 1) < 1e-9, 'ACWR: vista filtrata per Training Set → sulle ultime registrazioni'); }
  ok(w.eval('settimaneFra(202652,202701)') === 2 && w.eval('settimaneFra(202653,202701)') === 1, 'settimaneFra: attraversa il cambio d\'anno con la settimana 53');

  /* «ultima volta» per esercizio */
  w.eval('DOC.storico.push({scheda:209901,esercizio:"Esercizio Raro",seduta:1,macro:"Gambe",serie:3,rip:8,peso:50},{scheda:209902,esercizio:"Altro",seduta:1,macro:"Gambe",serie:3,rip:8,peso:50});');
  ok(w.eval('lastBlockPesi("Esercizio Raro",1).length') === 1 && w.eval('lastBlockSets("Esercizio Raro",1).length') === 1, 'Δ TL / pallino: confronto con l\'ultima settimana in cui l\'esercizio è stato fatto, non con l\'ultima salvata');

  /* eliminare una settimana toglie anche RPE e riscaldamento salvati con lei */
  w.eval('DOC.storico_rpe=(DOC.storico_rpe||[]).concat([{scheda:209902,giorno:"Lunedì",rpe:7,min:60}]); DOC.storico_risc=(DOC.storico_risc||[]).concat([{scheda:209902,giorno:"Lunedì",esercizio:"Cyclette",min:10}]); eliminaScheda(209902);');
  d.getElementById('cc-si').click();
  ok(w.eval('DOC.storico.filter(r=>+r.scheda===209902).length') === 0 && w.eval('DOC.storico_rpe.filter(r=>+r.scheda===209902).length') === 0 && w.eval('DOC.storico_risc.filter(r=>+r.scheda===209902).length') === 0, 'elimina settimana: via anche il suo carico interno (RPE) e il cardio del riscaldamento');
  w.eval('DOC.storico=DOC.storico.filter(r=>+r.scheda<209900);');

  /* rinomina di un esercizio: i dati lo seguono */
  { const nome = w.eval('DOC.storico.find(r=>esLookup(r.esercizio)).esercizio'); const n0 = w.eval('DOC.storico.filter(r=>r.esercizio===' + JSON.stringify(nome) + ').length');
    w.eval('showTab("esercizi"); exEdit(' + JSON.stringify(nome) + ')');
    d.getElementById('ex-nome').value = 'Nome Nuovo di Prova'; d.getElementById('ex-ok').click();
    ok(n0 > 0 && w.eval('DOC.storico.filter(r=>r.esercizio==="Nome Nuovo di Prova").length') === n0 && w.eval('DOC.storico.filter(r=>r.esercizio===' + JSON.stringify(nome) + ').length') === 0, 'rinomina esercizio: lo storico passa al nome nuovo (' + n0 + ' righe)');
    ok(w.eval('esLookup(' + JSON.stringify(nome) + ').nome') === 'Nome Nuovo di Prova' && w.eval('nomeAttuale(' + JSON.stringify(nome) + ')') === 'Nome Nuovo di Prova', 'rinomina esercizio: il vecchio nome resta riconosciuto (alias)');
    ok(w.eval('elenchiScheda().every(el=>el.every(r=>r.esercizio!==' + JSON.stringify(nome) + '))'), 'rinomina esercizio: aggiornate anche le schede e i Training Set salvati');
    await settle(600);
    ok(fsmem._files.get('TMS_Dati/wander/storico.json').includes('Nome Nuovo di Prova') && JSON.parse(fsmem._files.get('TMS_Dati/esercizi.json')).some(e => e.nome === 'Nome Nuovo di Prova' && (e.alias || []).includes(nome)), 'rinomina esercizio: storico e catalogo (con alias) scritti su disco'); }
  { w.eval('exEdit("Trazioni alla sbarra (pull-up)")'); d.getElementById('ex-nome').value = 'Pull-up'; d.getElementById('ex-ok').click();
    ok(w.eval('quotaCorpo("Pull-up")') === 1 && w.eval('isCorpoLibero("Pull-up")') === true, 'rinomina di un esercizio a corpo libero: resta a corpo libero');
    ok(w.eval('nomeAttuale(MAINLIFTS[4].nome)') === 'Pull-up', 'rinomina di un fondamentale: la card dei record lo segue'); }

  /* misure: una per settimana, massa grassa in percento */
  w.eval('showTab("corpo")');
  { const inp = d.querySelector('#panel-corpo [data-u="massa_grassa"]'); inp.value = '14.5'; inp.dispatchEvent(new w.Event('input', { bubbles: true }));
    ok(Math.abs(w.eval('DOC.dati_utente.massa_grassa') - 0.145) < 1e-9, 'Corpo: massa grassa scritta in percento (14.5) salvata come frazione (0,145)'); }
  { const n0 = w.eval('DOC.storico_io.length');
    w.eval('saveIoModal()'); d.getElementById('m-anno').value = '2031'; d.getElementById('m-sett').value = '7'; d.getElementById('m-ok').click(); await settle(30);
    w.eval('DOC.dati_utente.peso=71.2; saveIoModal()'); d.getElementById('m-anno').value = '2031'; d.getElementById('m-sett').value = '7'; d.getElementById('m-ok').click(); await settle(30);
    ok(w.eval('DOC.storico_io.length') === n0 + 1 && w.eval('DOC.storico_io.filter(r=>+r.scheda===203107)[0].peso') === 71.2, 'Corpo: salvare due volte la stessa settimana sostituisce la misura (non la duplica)');
    w.eval('saveIoModal()'); d.getElementById('m-sett').value = '0'; d.getElementById('m-ok').click(); await settle(30);
    ok(w.eval('DOC.storico_io.length') === n0 + 1, 'Corpo: settimana non valida rifiutata');
    w.eval('closeModal()'); }

  /* TRIMP: il picco della seduta non è la FC max dell'atleta */
  { const s = 'var u=DOC.dati_utente; u.fcMax=190; u.fcRiposo=60; u.sesso="M";';
    const a = w.eval('(function(){' + s + ' return trimpCardio({durata:60,fcMedia:140,fcPicco:150}); })()');
    const b = w.eval('(function(){' + s + ' return trimpCardio({durata:60,fcMedia:140,fcMax:150}); })()');
    const c = w.eval('(function(){' + s + ' return trimpCardio({durata:60,fcMedia:140}); })()');
    ok(a === c && b > a, 'TRIMP: il picco della seduta (150) non sostituisce la FC max del profilo (190)');
    ok(w.eval('(function(){' + s + ' return fcMaxPerSeduta({fcPicco:197}); })()') === 197, 'TRIMP: un picco oltre la FC max nota la alza (la massima vera è almeno quella)');
    ok(w.eval('(function(){ DOC.cardio=[{data:"2026-01-01",tipo:"Corsa",durata:30,fcMedia:150,fcMax:171,note:"importata da file"},{data:"2026-01-02",tipo:"Corsa",durata:30,fcMedia:150,fcMax:185,note:"mia"}]; var ch=migrateCardio(); return ch && DOC.cardio[0].fcPicco===171 && DOC.cardio[0].fcMax==="" && DOC.cardio[1].fcMax===185 && !migrateCardio(); })()'), 'cardio importato in passato: il picco esce dal campo FC max (una volta sola), le sedute scritte a mano no');
    w.eval('DOC.cardio=[]; DOC.dati_utente.fcMax=""; DOC.dati_utente.fcRiposo="";'); }

  /* grafici: valore al passaggio del mouse */
  { const svg = w.eval('lineChart([{name:"TL",color:"red",data:[{x:"a",y:1200},{x:"b",y:1500}]}],{labels:["01/01/26","08/01/26"],fmt:nfk})');
    const dg = JSON.parse(new w.DOMParser().parseFromString(svg, 'text/html').querySelector('svg').getAttribute('data-g'));
    ok(dg.l[1] === '08/01/26' && dg.s[0].n === 'TL' && dg.s[0].v[1] === '1,5k' && dg.x.length === 2 && dg.s[0].y.every(v => typeof v === 'number'),
       'grafico a linee: ogni settimana porta data e valore per il riquadro al passaggio del mouse'); }
  ok(w.eval('showTab("storico"); document.querySelector("#panel-storico .day-sep").textContent').match(/\d{2}\/\d{2}\/\d{2}/) !== null, 'Storico: la settimana è indicata anche come data');
  /* ridisegno senza perdere il punto di scrittura */
  { const s = d.getElementById('st-es'); s.focus(); s.value = 'sq'; s.setSelectionRange(2, 2); s.dispatchEvent(new w.Event('input', { bubbles: true }));
    const s2 = d.getElementById('st-es');
    ok(s2 !== s && d.activeElement === s2 && s2.selectionStart === 2 && s2.value === 'sq', 'Storico: cercando, il cursore resta dove si stava scrivendo (prima tornava all\'inizio: «squat» → «tauqs»)');
    w.eval('stFilt.esercizio=""; renderStorico(); showTab("corpo")'); }
  { const p = d.querySelector('#panel-corpo [data-u="peso"]'); p.focus(); p.value = '70.5'; p.dispatchEvent(new w.Event('input', { bubbles: true }));
    await settle(800);
    const a = d.activeElement;
    ok(a && a !== p && a.dataset && a.dataset.u === 'peso' && a.type === 'number' && a.value === '70.5', 'Corpo: dopo il ridisegno automatico la casella in cui si scriveva ha ancora il fuoco'); }
  { const w0 = w.eval('(function(){ var x=isoWeek(new Date()); return schedaCode(x.anno,x.sett); })()'), ok0 = w.eval('statusBanner([{scheda:' + w0 + '}], "Storico allenamento")'), ko0 = w.eval('statusBanner([{scheda:202001}], "Storico allenamento")').replace(/<[^>]+>/g, '');
    ok(ok0 === '' && /da aggiornare|to update/.test(ko0) && /\d{6} · \d{2}\/\d{2}\/\d{2}/.test(ko0), 'avviso dello storico: solo quando manca una settimana (rosso, con la data); in regola non compare nulla'); }
  ok(errors.length === 0, 'nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T9: dati incorporati dimostrativi, correzione di una riga, Brzycki ---');
{
  /* l'artefatto non porta più i dati personali dell'autore */
  const html = fs.readFileSync(ARTEFATTO, 'utf8');
  const iSeed = html.indexOf('/*__SEED_JSON__*/'), seedTxt = html.slice(iSeed, html.indexOf('\n', iSeed));
  ok(iSeed > 0 && !/2000-11-18/.test(seedTxt) && !/"nome":"Wander"/.test(seedTxt) && !/H 80 - S 50/.test(seedTxt), 'dati incorporati: nessuna traccia dei dati personali (nascita, nome, note di setup)');
  ok(/"nome":"Atleta","cognome":"Template"/.test(seedTxt), 'dati incorporati: sono quelli del profilo dimostrativo «Atleta Template»');

  /* primo avvio su una cartella vuota → profilo dimostrativo */
  const fsmem = makeTmsFS();
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document; w.alert = () => {}; w.confirm = () => true;
  ok(w.eval('activeProfile') === 'template' && w.eval('profNome()') === 'Atleta Template', 'primo avvio: il profilo creato è «Atleta Template» (non più «Wander»)');
  ok(fsmem._files.has('TMS_Dati/template/storico.json') && ![...fsmem._files.keys()].some(k => /wander/i.test(k)), 'primo avvio: dati scritti in TMS_Dati/template/, nessuna cartella «wander»');
  ok(w.eval('DOC.dati_utente.nome') === 'Atleta' && w.eval('DOC.storico.length') > 100 && w.eval('cardioList().length') > 0, 'primo avvio: storico, anagrafica e cardio dimostrativi caricati');
  /* 18/11/2026: profilo dimostrativo più ricco — Training Set col loro tipo, esperienza, periodo in corso, pesate */
  { const ts = JSON.parse(w.eval('JSON.stringify((function(){ var s=ensureSets(); return {att:s.setAttivo, tipo:s.tipoAllenamento, ord:s.setsOrdine, tipi:Object.keys(s.setsSalvati).map(function(n){ return s.setsSalvati[n].tipoAllenamento; })}; })())'));
    ok(ts.ord.length === 5 && ts.att === 'Ipertrofia B' && ts.tipo === 'ipertrofia' && ts.tipi.length === 4 && ts.tipi.every(x => ['forza','ipertrofia','powerlifting','generale'].includes(x)),
       'primo avvio: cinque Training Set dimostrativi, ognuno col suo tipo di allenamento');
    ok(w.eval('DOC.dati_utente.esperienza') === 'intermedio' && w.eval('new Set(DOC.storico.map(function(r){ return r.set; })).size') === 5,
       'primo avvio: esperienza nell\'anagrafica e ogni settimana dello Storico col suo Training Set');
    ok(w.eval('DOC.alimentazione.periodi.length') >= 5 && w.eval('DOC.alimentazione.periodi.filter(periodoInCorso).length') === 1 && w.eval('["bulk","mant","cut"].every(function(f){ return DOC.alimentazione[f].length >= 12; })'),
       'primo avvio: tre piani alimentari completi e periodi registrati, uno in corso');
    ok(w.eval('(DOC.pesate||[]).length') > 30 && w.eval('DOC.storico_io.filter(rigaIoDaPesate).length') >= 4 && w.eval('DOC.storico_risc.length') > 0,
       'primo avvio: pesate della bilancia (con le loro medie nello Storico misure) e minuti di riscaldamento');
    ok(w.eval('DOC.storico.filter(function(r){ return r.test; }).length') >= 6, 'primo avvio: qualche test del massimale nello Storico');
    w.eval('showTab("corpo")');
    ok(/Pesate della bilancia/.test(d.getElementById('panel-corpo').textContent), 'primo avvio: nel tab Corpo c\'è il riquadro delle pesate');
    await settle(600);
    ok(/"pesate":\s*\[\s*\{/.test(fsmem._files.get('TMS_Dati/template/corpo.json') || ''), 'primo avvio: le pesate dimostrative finiscono in corpo.json'); }
  /* 18/11/2026: una foto scelta per il report che manca dal disco faceva ridisegnare il report senza fine */
  { const salva = w.eval('JSON.stringify({f:DOC.foto, r:DOC.dati_utente.report})');
    w.eval('DOC.foto=[{file:"manca-prima.jpg",data:"2026-01-05",tag:"fronte"},{file:"manca-dopo.jpg",data:"2026-06-01",tag:"fronte"}];' +
      'DOC.dati_utente.report=Object.assign({},DOC.dati_utente.report,{foto:true,fotoPrima:"manca-prima.jpg",fotoDopo:"manca-dopo.jpg"});' +
      'window.__nRep=0; window.__rr=renderReport; renderReport=function(){ window.__nRep++; return window.__rr.apply(this,arguments); }; showTab("report");');
    await settle(400);
    const n = w.eval('window.__nRep');
    ok(n <= 3 && /foto non trovata/.test(d.getElementById('panel-report').textContent), 'report: una foto assente dal disco dice «foto non trovata» e non fa ridisegnare il report all\'infinito (' + n + ' disegni)');
    w.eval('renderReport=window.__rr; (function(o){ DOC.foto=o.f; DOC.dati_utente.report=o.r; })(' + salva + '); showTab("profilo");'); }
  /* 18/11/2026: «Progressione esercizi» cercava i fondamentali coi nomi vecchi e restava sempre «senza dati» */
  { ok(w.eval('fondamentaliReport().join("|")') === 'Panca piana con bilanciere - presa media|Squat con bilanciere|Stacco da terra con bilanciere|Military press in piedi|Trazioni alla sbarra (pull-up)',
       'report: i fondamentali della «Progressione esercizi» si trovano coi nomi del catalogo di oggi');
    w.eval('showTab("report")');
    const li = [...d.querySelectorAll('#panel-report .rep-li__nome')].find(e => /Progressione esercizi/.test(e.textContent));
    ok(/Progressione di forza \(1RM stimato\)/.test(d.getElementById('panel-report').textContent) && li && !/senza dati/.test(li.textContent),
       'report: il blocco «Progressione esercizi» ha il suo grafico (non più «senza dati»)');
    const sto = w.eval('JSON.stringify(DOC.storico)');
    w.eval('DOC.storico=[{scheda:202401,esercizio:"Squat bilanciere",seduta:1,test:false,macro:"Gambe",serie:3,rip:5,peso:100},{scheda:202402,esercizio:"Squat bilanciere",seduta:1,test:false,macro:"Gambe",serie:3,rip:5,peso:102.5}]');
    ok(w.eval('fondamentaliReport().join("|")') === 'Squat bilanciere', 'report: uno Storico vecchio coi nomi di una volta trova ancora i suoi fondamentali');
    w.eval('DOC.storico=' + sto + '; showTab("profilo");'); }

  /* correzione di una riga dello Storico */
  w.eval('showTab("storico")');
  const n0 = w.eval('DOC.storico.length');
  const btn = d.querySelector('#panel-storico [data-edrow]'); const i = +btn.dataset.edrow;
  ok(d.querySelectorAll('#panel-storico [data-edrow]').length === n0, 'Storico: ogni riga ha la sua matita ✎');
  const prima = JSON.parse(w.eval('JSON.stringify(DOC.storico[' + i + '])'));
  btn.click();
  ok(+d.getElementById('rs-peso').value === +prima.peso && +d.getElementById('rs-rip').value === +prima.rip && d.getElementById('modal').textContent.includes(String(prima.scheda)), 'correzione: il riquadro si apre coi valori della riga e la sua settimana');
  d.getElementById('rs-peso').value = '-5'; d.getElementById('rs-ok').click();
  ok(w.eval('DOC.storico[' + i + '].peso') === prima.peso && !d.getElementById('rs-err').hidden, 'correzione: un valore negativo viene rifiutato (riga invariata)');
  d.getElementById('rs-peso').value = '123.5'; d.getElementById('rs-rip').value = '4'; d.getElementById('rs-rir').value = ''; d.getElementById('rs-test').checked = true;
  d.getElementById('rs-ok').click();
  { const r = JSON.parse(w.eval('JSON.stringify(DOC.storico[' + i + '])'));
    ok(r.peso === 123.5 && r.rip === 4 && r.rir === null && r.test === true && r.esercizio === prima.esercizio && r.scheda === prima.scheda && w.eval('DOC.storico.length') === n0, 'correzione: cambiano solo serie/rip/peso/RIR/★ di QUELLA riga');
    ok(!('rm1' in r) && !('tl' in r), 'correzione: nessun valore calcolato viene salvato nella riga'); }
  await settle(600);
  ok(JSON.parse(fsmem._files.get('TMS_Dati/template/storico.json'))[i].peso === 123.5, 'correzione: scritta su disco');
  /* eliminare una riga sola; se era l'ultima della settimana se ne va anche il suo carico interno */
  w.eval('DOC.storico.push({scheda:209950,esercizio:' + JSON.stringify(prima.esercizio) + ',seduta:1,test:false,macro:"Gambe",serie:1,rip:1,peso:1}); DOC.storico_rpe.push({scheda:209950,giorno:"Lunedì",rpe:5,min:30}); renderStorico();');
  const iNuova = w.eval('DOC.storico.length-1');
  d.querySelector('#panel-storico [data-edrow="' + iNuova + '"]').click();
  d.getElementById('rs-del').click();
  ok(w.eval('DOC.storico.length') === n0 + 1, 'elimina riga: finché non confermi non viene tolto nulla');
  d.getElementById('cc-si').click();
  ok(w.eval('DOC.storico.length') === n0 && w.eval('DOC.storico.filter(r=>+r.scheda===209950).length') === 0, 'elimina riga: tolta solo quella');
  ok(w.eval('DOC.storico_rpe.filter(r=>+r.scheda===209950).length') === 0, 'elimina riga: se era l\'ultima della settimana se ne va anche l\'RPE di quella settimana');
  { const rpePrima = w.eval('DOC.storico_rpe.length'); const cod = w.eval('DOC.storico[0].scheda');
    d.querySelector('#panel-storico [data-edrow="0"]').click(); d.getElementById('rs-del').click(); d.getElementById('cc-si').click();
    ok(w.eval('DOC.storico.filter(r=>+r.scheda===' + cod + ').length') > 0 && w.eval('DOC.storico_rpe.length') === rpePrima, 'elimina riga: se la settimana ha altre righe il suo RPE resta'); }

  /* Brzycki: fino a 10 ripetizioni, poi Epley (coincidono a 10) */
  const rm = (f, p, r) => w.eval('(function(){ var u=DOC.dati_utente, o=u.e1rm; u.e1rm=' + JSON.stringify(f) + '; var v=rm1(' + p + ',' + r + '); u.e1rm=o; return v; })()');
  ok(Math.abs(rm('brzycki', 100, 5) - 112.5) < 1e-9 && Math.abs(rm('brzycki', 100, 8) - 100 * 36 / 29) < 1e-9, 'Brzycki: invariata sulle basse ripetizioni (100×5 → 112,5)');
  ok(Math.abs(rm('brzycki', 100, 10) - rm('epley', 100, 10)) < 1e-9 && Math.abs(rm('brzycki', 100, 11) - rm('epley', 100, 11)) < 1e-9, 'Brzycki: a 10 ripetizioni coincide con Epley e da lì la segue (nessun gradino)');
  ok(rm('brzycki', 100, 30) === 200 && rm('brzycki', 100, 36) < 230, 'Brzycki: a 30 ripetizioni stima 200, non più 514 (a 36 non esplode)');
  ok(rm('media', 100, 30) < 185, 'Media delle 3: non più trascinata in alto da Brzycki sulle alte ripetizioni');
  ok(errors.length === 0, 'nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}
{
  /* cartella di una versione molto vecchia: file «piatti» nella radice = dati veri di qualcuno */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  await fsmem.writeFile('TMS_Dati/scheda.json', J({ settimanale: [], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/storico.json', J([{ scheda: 202501, esercizio: 'Squat con bilanciere', seduta: 1, macro: 'Gambe', serie: 3, rip: 5, peso: 90 }]));
  await fsmem.writeFile('TMS_Dati/corpo.json', J({ dati_utente: { nome: 'Luca', sesso: 'M' }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem); await settle(300);
  const w = dom.window;
  ok(w.eval('activeProfile') === 'luca' && w.eval('profNome()') === 'Luca' && w.eval('DOC.storico.length') === 1 && w.eval('DOC.storico[0].peso') === 90, 'file piatti di una versione vecchia: diventano un profilo col nome della loro anagrafica, coi LORO dati');
  ok(fsmem._files.has('TMS_Dati/luca/storico.json') && !fsmem._files.has('TMS_Dati/storico.json'), 'file piatti: spostati nella cartella del profilo');
  ok(errors.length === 0, 'nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T10: avvisi e conferme in stile app, pannelli laterali ---');
{
  const src = fs.readdirSync(path.join(ROOT, 'src', 'app')).filter(f => f.endsWith('.js') && !/^(13a-guida|00-i18n|04-modal)/.test(f))
    .map(f => fs.readFileSync(path.join(ROOT, 'src', 'app', f), 'utf8')).join('\n');
  ok(!/(?<![\w.])(alert|confirm)\(/.test(src), 'nel sorgente non restano alert() o confirm() di sistema');

  const fsmem = makeTmsFS();
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true, dialoghiVeri: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document;
  let nativi = 0; w.alert = () => { nativi++; }; w.confirm = () => { nativi++; return true; };
  const bk = () => d.getElementById('dlg-bk'), aperto = () => !bk().classList.contains('hidden');

  /* conferma: Promise, fuoco su Annulla, Esc annulla */
  w.eval('window.__r1="?"; conferma("Riga uno\\nRiga <b>due</b>").then(function(v){ window.__r1=v; });'); await settle(30);
  ok(aperto() && d.getElementById('dlg').innerHTML.includes('Riga uno<br>Riga &lt;b&gt;due&lt;/b&gt;'), 'conferma: riquadro dell\'app, testo protetto e a capo rispettati');
  ok(d.activeElement === d.getElementById('dlg-no'), 'conferma: il fuoco parte da Annulla (un Invio distratto non conferma)');
  d.getElementById('dlg-si').click(); await settle(10);
  ok(w.eval('window.__r1') === true && !aperto(), 'conferma: «Conferma» risolve true e chiude');
  w.eval('window.__r2="?"; conferma("x").then(function(v){ window.__r2=v; });'); await settle(30);
  bk().dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await settle(10);
  ok(w.eval('window.__r2') === false && !aperto(), 'conferma: Esc annulla');

  /* due avvisi ravvicinati si mettono in fila; il riquadro sotto resta com'è */
  w.eval('modal("<h3>Riquadro sotto</h3><input id=\\"sotto\\" value=\\"abc\\">"); avviso("primo"); avviso("secondo");'); await settle(30);
  ok(aperto() && d.getElementById('dlg').textContent.includes('primo') && !d.getElementById('dlg').textContent.includes('secondo'), 'avvisi: uno alla volta, in fila');
  ok(!d.getElementById('modal-bk').classList.contains('hidden') && d.getElementById('sotto').value === 'abc', 'avviso sopra un riquadro aperto: quello sotto resta intatto');
  d.getElementById('dlg-ok').click(); await settle(30);
  ok(aperto() && d.getElementById('dlg').textContent.includes('secondo'), 'avvisi: chiuso il primo compare il secondo');
  d.getElementById('dlg-ok').click(); await settle(10);
  ok(!aperto() && d.getElementById('sotto') !== null, 'avvisi: chiusi tutti, il riquadro sotto è ancora lì');
  w.eval('closeModal()');
  /* nessuna finestra scorre di lato (Marco, 06/12/2026): se il contenuto è più largo, la finestra si allarga (jsdom non
     impagina: le misure si fingono) e torna com'era alla finestra dopo */
  { w.eval('modal("<h3>Larga</h3>"); document.getElementById("modal").style.maxWidth="430px"');
    const m = d.getElementById('modal'), misura = (k, v) => Object.defineProperty(m, k, { configurable: true, get: () => v });
    misura('clientWidth', 400); misura('scrollWidth', 470); m.getBoundingClientRect = () => ({ width: 430, left: 0, right: 430, top: 0, bottom: 300, height: 300 });
    w.eval('modalAllarga()');
    ok(m.style.maxWidth === '504px' && m.style.width === '96%' && m.dataset.allargata === '430px', 'finestre: un contenuto più largo allarga la finestra quanto basta (430 + 70 + 4), invece di farla scorrere di lato');
    misura('scrollWidth', 400); w.eval('modal("<h3>Normale</h3>")');
    ok(m.style.maxWidth === '430px' && m.style.width === '' && m.dataset.allargata === undefined, 'finestre: la finestra dopo riparte dalla sua larghezza');
    delete m.clientWidth; delete m.scrollWidth; delete m.getBoundingClientRect; w.eval('closeModal()'); }

  /* un flusso vero: eliminare un Training Set chiede conferma con il riquadro dell'app */
  w.eval('showTab("allenamento"); creaTrainingSet("Di prova","__vuota__");');
  const nSet = w.eval('DOC.scheda.setsOrdine.length');
  w.eval('eliminaTrainingSet()'); await settle(30);
  ok(aperto() && d.getElementById('dlg').textContent.includes('Di prova'), 'elimina Training Set: la conferma è il riquadro dell\'app');
  d.getElementById('dlg-no').click(); await settle(20);
  ok(w.eval('DOC.scheda.setsOrdine.length') === nSet && w.eval('DOC.scheda.setAttivo') === 'Di prova', 'elimina Training Set: Annulla non elimina nulla');
  w.eval('eliminaTrainingSet()'); await settle(30); d.getElementById('dlg-si').click(); await settle(30);
  ok(w.eval('DOC.scheda.setsOrdine.length') === nSet - 1 && w.eval('DOC.scheda.setAttivo') !== 'Di prova', 'elimina Training Set: confermando viene eliminato');
  ok(nativi === 0, 'nessuna finestra di sistema è stata aperta');

  /* pannelli laterali */
  w.eval('renderAllenamento()');
  { const side = d.getElementById('pesi-side'); const prima = side.textContent;
    ok(side !== null && side.closest('.pag') !== null && side.querySelectorAll('.lat').length >= 3 && side.querySelectorAll('.bil-riga').length === 6, 'Pesi: pannello laterale accanto alla scheda, con le serie dei sei gruppi');
    const inp = d.querySelector('#panel-allenamento tr[data-i] input[data-f="serie"]'); inp.value = String((+inp.value || 0) + 7); inp.dispatchEvent(new w.Event('input', { bubbles: true }));
    ok(d.getElementById('pesi-side').textContent !== prima, 'Pesi: il pannello laterale si aggiorna mentre si digita');
    ok(d.activeElement === inp || d.contains(inp), 'Pesi: aggiornando il pannello la casella in cui si scrive non viene ricreata'); }
  w.eval('showTab("alimentazione")');
  { const side = d.getElementById('alim-side');
    ok(side !== null && /kcal/.test(side.textContent) && side.querySelectorAll('.lat').length === 6 && side.querySelector('.lat.ds-box') && side.querySelector('.lat#alim-qualita'), 'Alimentazione: pannello laterale con energia, suggerimento per la fase, macronutrienti, pasti, riferimenti e qualità del piano'); }
  /* ── VISTA COMPATTA dei grafici (Marco, 16/11/2026): sezioni per argomento, griglia fitta ── */
  w.eval('showTab("progressi")');
  { const pp = d.getElementById('panel-progressi');
    /* la griglia che segue il titolo di sezione */
    const grigliaDi = (pan, tit) => { const sec = [...pan.querySelectorAll('.graf-pagina > .sec')].find(x => x.textContent.trim().startsWith(tit));
      let el = sec && sec.nextElementSibling; while (el && !el.classList.contains('chart-grid') && !el.classList.contains('sec')) el = el.nextElementSibling;
      return el && el.classList.contains('chart-grid') ? el : null; };
    const griglie = pp.querySelectorAll('.chart-grid--compatta');
    ok(griglie.length >= 3 && griglie[0].children.length === 4 && !pp.querySelector('.chart-grid--fluida'),
       'Progressi: i grafici di ogni sezione stanno in una griglia compatta che si adatta alla larghezza (' + griglie.length + ' sezioni)');
    const titoli = [...pp.querySelectorAll('.graf-pagina > .sec')].map(x => x.textContent.trim());
    const pos = ['Segnali', 'Carico e volume', 'Forza e record', 'Equilibrio e distribuzione'].map(x => titoli.findIndex(y => y.startsWith(x)));
    ok(pos.every((v, i) => v >= 0 && (i === 0 || v > pos[i - 1])), 'Progressi: sezioni per argomento, in ordine (' + titoli.join(' · ') + ')');
    const carico = grigliaDi(pp, 'Carico e volume');
    ok(carico && /TL totale/.test(carico.textContent) && /ACWR/.test(carico.textContent) && /Tonnellaggio/.test(carico.textContent) && /Variazione TL/.test(carico.textContent),
       'Progressi: «Carico e volume» raccoglie TL, ACWR, tonnellaggio e variazione del TL');
    const forza = grigliaDi(pp, 'Forza e record');
    ok(forza && forza.classList.contains('chart-grid--forza') && forza.children.length === 3 && forza.children[0].classList.contains('prog-reale') &&
       forza.children[1].classList.contains('rec-box') && forza.children[2].classList.contains('graf-prog-ex') &&
       forza.querySelectorAll('.rec-box .pr-card').length === w.eval('MAINLIFTS.length') && forza.querySelector('.graf-prog-ex #prog-ex'),
       'Progressi: «Forza e record» ha il Progresso reale grande, le card dei record e sotto la progressione per esercizio (con la sua scelta)');
    { const css = [...d.querySelectorAll('style')].map(s => s.textContent).join('\n');
      ok(/\.chart-grid--forza\{grid-template-columns:minmax\(0,3fr\) minmax\(0,2fr\); grid-template-areas:"reale rec" "reale prog"\}/.test(css) &&
         /@container \(max-width:979px\)\{\s*\.chart-grid\.chart-grid--compatta\.chart-grid--forza\{grid-template-columns:minmax\(0,1fr\); grid-template-areas:"reale" "rec" "prog"\}/.test(css),
         'Progressi: Progresso reale a sinistra su due righe, record e progressione a destra; su pagina stretta tutto in colonna'); }
    { const pr = forza && forza.querySelector('.prog-reale');
      const nums = pr ? [...pr.querySelectorAll('.pr-nums > .pr-num')] : [];
      ok(nums.length === 3 && nums.map(n => n.querySelector('.pr-num__et').textContent).join('|') === 'TL totale (grezzo)|TL a parità di esercizi|Forza a parità di esercizi' &&
         nums.every(n => /^[+−]?[\d.,]+ %$/.test(n.querySelector('.pr-num__val').textContent)) && nums[2].classList.contains('pr-num--forza'),
         'Progresso reale: sopra il grafico i tre numeri in percentuale, la forza evidenziata (' + nums.map(n => n.querySelector('.pr-num__val').textContent).join(' · ') + ')');
      ok(pr && pr.querySelector('[data-spieg="progresso-reale"]') && pr.querySelector('.graf-v--largo svg') && pr.querySelector('.graf-v--stretto svg') &&
         pr.querySelector('.graf-v--largo svg').querySelectorAll('path.ln').length === 3 && /viewBox="0 0 900 340"/.test(pr.querySelector('.graf-v--largo').innerHTML),
         'Progresso reale: riquadro grande (900×340, e la versione stretta) con tre linee e il suo «?»');
      ok(pr && /settimane confrontate/.test(pr.querySelector('.pr-nota').textContent) && /fuori misura/.test(pr.querySelector('.pr-nota').textContent),
         'Progresso reale: sotto il grafico quante settimane sono confrontate, i cambi scheda saltati e i confronti esclusi'); }
    ok(carico && /Variazione TL/.test(carico.textContent) && carico.children.length === 4,
       'Progresso reale: il grafico «Δ Variazione TL %» resta dov\'era, in «Carico e volume»');
    ok(forza && forza.querySelector('.graf-v--largo svg') && forza.querySelector('.graf-v--stretto svg'),
       'Progressi: la progressione per esercizio ha la versione larga e quella per la colonna unica');
    /* un clic sulla card di un record porta quell'esercizio nel grafico della progressione (Marco, 16/11/2026) */
    { const card = [...pp.querySelectorAll('.rec-box [data-rec-ex]')].find(c => c.dataset.recEx !== w.eval('progEx'));
      ok(!!card && card.getAttribute('role') === 'button' && card.getAttribute('tabindex') === '0', 'Progressi: le card dei record con dati sono cliccabili (anche da tastiera)');
      const nome = card.dataset.recEx;
      card.click();
      const sel = d.getElementById('prog-ex'), ora = d.querySelector('#panel-progressi .rec-box .pr-card.is-sel');
      ok(w.eval('progEx') === nome && sel.value === nome && ora && ora.dataset.recEx === nome && d.querySelectorAll('#panel-progressi .rec-box .pr-card.is-sel').length === 1,
         'Progressi: cliccando la card di un record il grafico accanto passa a quell\'esercizio e la card resta evidenziata (' + nome + ')');
      const altra = [...d.querySelectorAll('#panel-progressi .rec-box [data-rec-ex]')].find(c => c.dataset.recEx !== nome);
      if (altra) { const n2 = altra.dataset.recEx; altra.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        ok(w.eval('progEx') === n2 && d.activeElement && d.activeElement.dataset.recEx === n2, 'Progressi: anche con Invio dalla tastiera, e il fuoco resta sulla card'); }
      /* il menu dell'esercizio continua a funzionare e aggiorna la card evidenziata */
      const s2 = d.getElementById('prog-ex'); s2.value = nome; s2.dispatchEvent(new w.Event('change'));
      ok(d.querySelector('#panel-progressi .rec-box .pr-card.is-sel').dataset.recEx === nome, 'Progressi: scegliendo dal menu, la card evidenziata segue'); }
    const equi = grigliaDi(pp, 'Equilibrio e distribuzione');
    const radarBox = equi && equi.querySelector('.chart-box--radar');
    ok(equi && equi.children.length === 4 && radarBox && /Equilibrio · distribuzione/.test(radarBox.textContent) && radarBox.querySelector('.rif-nota') && radarBox.querySelector('[data-rif-apri]') && radarBox.querySelector('[data-spieg="distribuzione"]'),
       'Progressi: in «Equilibrio e distribuzione» la ragnatela tiene la didascalia del riferimento, «⚙ Riferimento» e il «?»');
    ok(/Serie per gruppo/.test(equi.textContent) && /Distribuzione intensità/.test(equi.textContent) && /Andamento TL per gruppo/.test(equi.textContent),
       'Progressi: in «Equilibrio e distribuzione» anche serie per gruppo, intensità e TL per gruppo');
    ok([...pp.querySelectorAll('.chart-grid--compatta svg:not(.ic):not(.coppa)')].every(x => /--graf-fs/.test(x.getAttribute('style') || '')),
       'Progressi: tutti i grafici della griglia sono disegnati per la vista compatta (le coppe delle leghe sono icone)');
    /* schede Fable nella ragnatela dei Progressi: fascia viola e avvertimento sempre presenti */
    w.eval('DOC.dati_utente.rifDistr={raccolta:"schede", esperienza:"", tipo:"resistenza", fable:true}; renderProgressi();');
    { const rb = d.querySelector('#panel-progressi .chart-box--radar');
      ok(rb && rb.querySelector('.rif-nota.is-fable') && /Fascia ipotizzata da Fable/.test(rb.textContent) && /var\(--violet\)/.test(rb.querySelector('svg').innerHTML),
         'Progressi: con le schede Fable la ragnatela compatta resta viola e con l\'avvertimento sotto'); }
    w.eval('delete DOC.dati_utente.rifDistr; renderProgressi();');
  }
  /* ── PROGRESSO REALE a parità di esercizi (Marco, 16/11/2026): indici a catena ── */
  { const IP = (rows, sf) => JSON.parse(w.eval('(function(){ var s=DOC.storico; DOC.storico=' + JSON.stringify(rows) + '; try{ return JSON.stringify(indiceProgresso(' + JSON.stringify(sf || '__tutti__') + ')); } finally { DOC.storico=s; } })()'));
    const R = (sch, es, serie, rip, peso, extra) => Object.assign({ scheda: sch, esercizio: es, macro: 'Altro', serie: serie, rip: rip, peso: peso }, extra || {});
    const sett = (sch, pA, pB, pC) => [R(sch, 'Es A', 3, 5, pA), R(sch, 'Es B', 3, 8, pB), R(sch, 'Es C', 3, 10, pC)];
    const vicino = (a, b, tol) => Math.abs(a - b) < (tol || 1e-9);
    ok(IP(sett(202601, 100, 60, 40)) === null, 'Progresso reale: con una sola settimana non c\'è nulla da confrontare');
    /* il passo è la media GEOMETRICA dei rapporti del 1RM, pesata sul TL medio dell'esercizio */
    const w1 = sett(202601, 100, 60, 40), w2 = sett(202602, 105, 62, 40);
    const atteso = w.eval('(function(){ function m(rows){ var o={}; rows.forEach(function(r){ var x=o[r.esercizio]=o[r.esercizio]||{tl:0,rm:0}; x.tl+=sTL(r); x.rm=Math.max(x.rm,sRM(r)); }); return o; } var a=m(' + JSON.stringify(w1) + '), b=m(' + JSON.stringify(w2) + '); var sp=0, sl=0; Object.keys(b).forEach(function(e){ var p=(a[e].tl+b[e].tl)/2; sp+=p; sl+=p*Math.log(b[e].rm/a[e].rm); }); return 100*Math.exp(sl/sp); })()');
    const base = IP(w1.concat(w2));
    ok(base && base.forza[0] === 100 && vicino(base.forza[1], atteso) && base.salti.length === 0 && base.confrontate === 1,
       'Progresso reale: indice di forza = media geometrica dei rapporti del 1RM pesata sul TL (' + base.forza[1].toFixed(3) + ')');
    /* un esercizio nuovo non sposta gli indici, il TL totale sì */
    const nuovo = IP(w1.concat(w2, [R(202602, 'Es D', 4, 10, 80)]));
    ok(vicino(nuovo.forza[1], base.forza[1]) && vicino(nuovo.tl[1], base.tl[1]) && nuovo.tot[1] > base.tot[1] + 20,
       'Progresso reale: un esercizio aggiunto fa saltare il TL totale (' + nuovo.tot[1].toFixed(0) + ') ma non gli indici a parità di esercizi');
    /* più serie sullo stesso esercizio: il TL per serie e la forza non cambiano */
    const serie = IP(w1.concat([R(202602, 'Es A', 3, 5, 100), R(202602, 'Es B', 5, 8, 60), R(202602, 'Es C', 3, 10, 40)]));
    ok(serie.forza[1] === 100 && vicino(serie.tl[1], 100) && serie.tot[1] > 110,
       'Progresso reale: aggiungere serie sale nel TL totale (' + serie.tot[1].toFixed(0) + '), non negli indici (si conta il TL per serie)');
    /* esercizio fuori misura (×3 in una settimana: altra macchina o errore): in quel passo non conta */
    const q1 = w1.concat([R(202601, 'Es D', 3, 12, 30)]);
    const fuori = IP(q1.concat([R(202602, 'Es A', 3, 5, 105), R(202602, 'Es B', 3, 8, 62), R(202602, 'Es C', 3, 10, 120), R(202602, 'Es D', 3, 12, 30)]));
    const senzaC = IP(q1.concat([R(202602, 'Es A', 3, 5, 105), R(202602, 'Es B', 3, 8, 62), R(202602, 'Es D', 3, 12, 30)]));
    ok(vicino(fuori.forza[1], senzaC.forza[1]) && fuori.forza[1] > 100 && senzaC.salti.length === 0 && fuori.esclusiForza === 1 && fuori.esclusiTL === 1 && senzaC.esclusiForza === 0,
       'Progresso reale: un esercizio che cambia oltre ×1,2 in una settimana è escluso da quel passo');
    ok(IP(w1.concat(sett(202602, 119, 60, 40))).esclusiForza === 0 && IP(w1.concat(sett(202602, 121, 60, 40))).esclusiForza === 1,
       'Progresso reale: la soglia è ×1,2 sul massimale stimato');
    /* cambio scheda: meno di 3 esercizi in comune → il passo si salta e l'indice riparte da lì */
    const w3 = [R(202603, 'Es A', 3, 5, 107), R(202603, 'Es E', 4, 8, 90), R(202603, 'Es F', 4, 8, 70), R(202603, 'Es G', 4, 10, 50)];
    const w4 = [R(202604, 'Es A', 3, 5, 110), R(202604, 'Es E', 4, 8, 92), R(202604, 'Es F', 4, 8, 70), R(202604, 'Es G', 4, 10, 50)];
    const cambio = IP(w1.concat(w2, w3, w4));
    ok(cambio.salti.join() === '2' && cambio.forza[2] === cambio.forza[1] && cambio.tl[2] === cambio.tl[1] && cambio.forza[3] > cambio.forza[2] && cambio.confrontate === 2,
       'Progresso reale: al cambio scheda il passo si salta e l\'indice riparte da lì');
    /* in comune 3 esercizi ma meno di metà del TL: è comunque un cambio scheda */
    const w3b = sett(202603, 105, 62, 40).concat([R(202603, 'Es H', 6, 8, 200), R(202603, 'Es I', 6, 8, 200)]);
    ok(IP(w1.concat(w2, w3b)).salti.join() === '2', 'Progresso reale: in comune meno di metà del TL = cambio scheda, anche con 3 esercizi uguali');
    /* le righe di test del massimale non contano */
    const conTest = IP(w1.concat(w2, [R(202602, 'Es A', 1, 1, 150, { test: true })]));
    ok(vicino(conTest.forza[1], base.forza[1]) && vicino(conTest.tot[1], base.tot[1]), 'Progresso reale: le righe di test del massimale (★) non contano');
    /* le pause contano: il calo dopo uno stop resta nell'indice */
    const pausa = IP(w1.concat(sett(202607, 92, 56, 38)));
    ok(pausa.salti.length === 0 && pausa.forza[1] < 100 && pausa.tl[1] < 100, 'Progresso reale: la settimana dopo una pausa si confronta lo stesso e il calo resta (' + pausa.forza[1].toFixed(1) + ')');
    /* % al mese: 1 % a settimana per 8 settimane = 1,01^(30,44/7) − 1 */
    const otto = []; for (let i = 0; i < 8; i++) otto.push(...sett(202601 + i, 100 * Math.pow(1.01, i), 60 * Math.pow(1.01, i), 40 * Math.pow(1.01, i)));
    const m8 = IP(otto), atteso8 = (Math.pow(1.01, 30.44 / 7) - 1) * 100;
    ok(vicino(m8.mese.forza, atteso8, 1e-6) && m8.mese.tutto === true && vicino(m8.var.forza, (Math.pow(1.01, 7) - 1) * 100, 1e-6),
       'Progresso reale: +1 % a settimana = ' + m8.mese.forza.toFixed(2) + ' % al mese, e +' + m8.var.forza.toFixed(1) + ' % in 8 settimane');
    ok(IP(w1.concat(w2)).mese.forza === null, 'Progresso reale: con due sole settimane non si calcola la % al mese');
    /* segue il filtro del Training Set */
    const set = IP(sett(202601, 100, 60, 40).map(r => Object.assign(r, { set: 'X' })).concat(sett(202602, 130, 60, 40).map(r => Object.assign(r, { set: 'Y' })), sett(202603, 105, 62, 40).map(r => Object.assign(r, { set: 'X' }))), 'X');
    ok(set && set.sett.join() === '202601,202603' && vicino(set.forza[1], atteso), 'Progresso reale: col filtro del Training Set conta solo quel set');
    ok(w.eval('pctSegno(-1.54,1)') === '−1,5 %' && w.eval('pctSegno(64.2)') === '+64 %' && w.eval('pctSegno(0)') === '0 %' && w.eval('pctSegno(null)') === '—',
       'Progresso reale: percentuali col segno e il meno tipografico');
    /* nel riquadro: cerchietto sui cambi scheda, nota, e nulla viene salvato */
    w.eval('var _st=DOC.storico, _ps=DOC.dati_utente.progSet; DOC.dati_utente.progSet="__tutti__"; DOC.storico=' + JSON.stringify(w1.concat(w2, w3, w4)) + '; showTab("progressi");');
    { const pr = d.querySelector('#panel-progressi .prog-reale');
      ok(pr && pr.querySelectorAll('.graf-v--largo .pt-segno').length === 1 && /1 cambio scheda saltato \(12\/01\/26\)/.test(pr.querySelector('.pr-nota').textContent) &&
         /cambio scheda: l'indice riparte da qui/.test(pr.querySelector('.graf-v--largo').innerHTML),
         'Progresso reale: il cambio scheda saltato ha il cerchietto vuoto e la data nella nota'); }
    w.eval('DOC.storico=' + JSON.stringify(w1) + '; renderProgressi();');
    ok(/Servono almeno due settimane salvate/.test(d.querySelector('#panel-progressi .prog-reale').textContent) && d.querySelector('#panel-progressi .rec-box'),
       'Progresso reale: con una settimana sola il riquadro lo dice e il resto della pagina c\'è');
    /* lo Storico finto qui sopra ha fatto ricordare serie record più leggere (tms-leghe-viste): rimesso quello vero, le
       righe dei fondamentali mostrerebbero la coppa nascosta, quindi si riparte senza segno */
    w.eval('DOC.storico=_st; if(_ps===undefined) delete DOC.dati_utente.progSet; else DOC.dati_utente.progSet=_ps; localStorage.removeItem("tms-leghe-viste");');
    const primaSt = w.eval('JSON.stringify(DOC.storico)'), primaU = w.eval('JSON.stringify(DOC.dati_utente)');
    w.eval('renderProgressi()');
    ok(w.eval('JSON.stringify(DOC.storico)') === primaSt && w.eval('JSON.stringify(DOC.dati_utente)') === primaU,
       'Progresso reale: calcolato al volo, nello Storico e nel profilo non si salva nulla');
    ok(w.eval('EN["Progresso reale · a parità di esercizi"]') === 'Real progress · like-for-like exercises' && w.eval('EN["Mostra la progressione di questo esercizio nel grafico qui sotto"]') &&
       w.eval('SPIEG_EN["progresso-reale"].s.length===SPIEG["progresso-reale"].s.length') && /qui sotto/.test(d.querySelector('#panel-progressi [data-rec-ex]').getAttribute('title')),
       'Progresso reale: testi, spiegazione e card dei record tradotti in inglese');
    /* le opzioni nuove del grafico a linee non cambiano i grafici di sempre */
    const sempl = w.eval('lineChart([{name:"A",color:"red",data:[{x:"a",y:1},{x:"b",y:2}]}])');
    const conOpz = w.eval('lineChart([{name:"A",color:"red",dash:"2 3",spess:3,punti:false,data:[{x:"a",y:90},{x:"b",y:110,segno:true,nota:"n"}]}],{rif:100,senzaLeg:true})');
    ok(!/stroke-dasharray|pt-segno|rif-base|stroke-width:/.test(sempl) && /r="2.6"/.test(sempl) &&
       /stroke-dasharray="2 3"/.test(conOpz) && /pt-segno/.test(conOpz) && /rif-base/.test(conOpz) && /stroke-width:3/.test(conOpz) && !/r="2.6"/.test(conOpz) && /&quot;e&quot;:\[&quot;&quot;,&quot;n&quot;\]/.test(conOpz) && !/· n/.test(conOpz),
       'grafici: tratteggio, spessore, cerchietti e linea di base solo se chiesti'); }
  /* ── GRAFICI A LINEE INTERATTIVI (Marco, 16/11/2026): valori puntuali col mouse, animazioni ── */
  { const parse = html => new w.DOMParser().parseFromString('<div>' + html + '</div>', 'text/html').querySelector('svg');
    const src = 'lineChart([{name:"TL",color:"red",data:[{x:"a",y:1000},{x:"b",y:1500},{x:"c",y:null},{x:"d",y:1800}]},{name:"Media <4>",color:"blue",data:[{x:"a",y:900},{x:"b",y:1100},{x:"c",y:1200},{x:"d",y:1400}]}],{labels:["01/01/26","08/01/26","15/01/26","22/01/26"],fmt:nfk})';
    const sv = parse(w.eval(src)), sv2 = parse(w.eval(src));
    ok(sv.classList.contains('graf-lin') && sv.querySelectorAll('.g-hover .g-punto').length === 2 && sv.querySelector('.g-hover .g-guida') &&
       sv.querySelector('.g-serie[clip-path]') && sv.querySelector('clipPath rect.g-clip') && !sv.querySelector('.pt-hit, circle title'),
       'grafici a linee: linea guida e un punto per linea pronti per il mouse, linee dentro un ritaglio per l\'entrata, niente più suggerimenti sui singoli punti');
    ok(sv.getAttribute('data-firma') === sv2.getAttribute('data-firma') && sv.querySelector('clipPath').id !== sv2.querySelector('clipPath').id,
       'grafici a linee: stesso grafico, stessa firma (per non rifare l\'animazione) ma ritaglio con nome suo');
    const g = JSON.parse(sv.getAttribute('data-g')), G = JSON.stringify(g);
    ok(w.eval('grafIndice(' + G + ',' + (g.x[1] + 3) + ')') === 1 && w.eval('grafIndice(' + G + ',' + (g.x[0] - 50) + ')') === 0 && w.eval('grafIndice(' + G + ',' + (g.x[3] + 99) + ')') === 3,
       'grafici a linee: col mouse si prende la settimana più vicina, anche fuori dalle linee');
    const tip = w.eval('grafTipHtml(' + G + ',2)');
    ok(/15\/01\/26/.test(tip) && !/>TL</.test(tip) && /Media &lt;4&gt;/.test(tip) && /1,2k/.test(tip),
       'grafici a linee: il riquadro dice data e valori, salta la linea senza dato in quella settimana e non legge i nomi come codice');
    /* la nota di un punto (es. il cambio scheda) sta su una riga sua, non attaccata al valore: lo
       allungava fino a schiacciare il nome e le scritte si accavallavano (Marco, 16/11/2026) */
    { const gn = JSON.parse(parse(w.eval('lineChart([{name:"Forza a parità di esercizi",color:"red",data:[{x:"a",y:100},{x:"b",y:150,nota:"○ cambio scheda: l\'indice riparte da qui"}]}],{labels:["01/01/26","08/01/26"]})')).getAttribute('data-g'));
      const th = w.eval('grafTipHtml(' + JSON.stringify(gn) + ',1)');
      const css = [...d.querySelectorAll('style')].map(s => s.textContent).join('\n');
      ok(gn.s[0].v[1] === '150' && /<b>150<\/b>/.test(th) && /graf-tip__e">○ cambio scheda/.test(th) &&
         /\.graf-tip__r\{display:grid; grid-template-columns:9px minmax\(6em,1fr\) auto;/.test(css) && /\.graf-tip\{[^}]*width:max-content; min-width:150px; max-width:min\(340px, calc\(100vw - 16px\)\)/.test(css),
         'grafici a linee: la nota del cambio scheda va su una riga sua e nome e valore hanno ognuno la sua colonna (niente scritte accavallate)'); }
    /* passaggio del mouse vero, sul primo grafico dei Progressi (jsdom non ha la geometria: la si finge 1:1) */
    w.eval('showTab("progressi")');
    const svgP = d.querySelector('#panel-progressi svg.graf-lin');
    svgP.getScreenCTM = () => ({ a: 1, d: 1, e: 0, f: 0 });
    const gp = JSON.parse(svgP.getAttribute('data-g')), ix = gp.x.length - 1;
    svgP.dispatchEvent(new w.MouseEvent('pointermove', { bubbles: true, clientX: gp.x[ix] - 2, clientY: (gp.t + gp.b) / 2 }));
    const tipEl = d.querySelector('.graf-tip');
    ok(svgP.classList.contains('g-on') && tipEl && tipEl.classList.contains('is-on') && tipEl.textContent.includes(gp.l[ix]) &&
       svgP.querySelector('.g-guida').style.transform === 'translate(' + gp.x[ix] + 'px,0)' && tipEl.querySelectorAll('.graf-tip__r').length === gp.s.filter(s => s.y[ix] != null).length,
       'grafici a linee: col mouse sopra compaiono la linea guida sulla settimana e il riquadro con data e valori di ogni linea (' + gp.l[ix] + ')');
    d.getElementById('panel-progressi').dispatchEvent(new w.MouseEvent('pointermove', { bubbles: true, clientX: 2, clientY: 2 }));
    ok(!svgP.classList.contains('g-on') && !tipEl.classList.contains('is-on'), 'grafici a linee: uscendo dal grafico guida e riquadro spariscono');
    /* entrata animata: si finge che i grafici compaiano a schermo (IntersectionObserver) */
    w.eval('window.__io=null; window.IntersectionObserver=function(cb){ this.cb=cb; this.obs=[]; window.__io=this; }; window.IntersectionObserver.prototype.observe=function(e){ this.obs.push(e); }; window.IntersectionObserver.prototype.unobserve=function(e){ this.obs=this.obs.filter(function(x){ return x!==e; }); }; grafIO=null; GRAF_VISTI.clear(); renderProgressi();');
    await settle(40);
    const att = [...d.querySelectorAll('#panel-progressi svg.graf-lin')];
    ok(att.length >= 5 && att.every(s => s.classList.contains('g-attesa')), 'entrata: i grafici nuovi aspettano di comparire a schermo (' + att.length + ')');
    w.eval('window.__io.cb(window.__io.obs.slice().map(function(t){ return {isIntersecting:true, target:t}; }))');
    ok(att.every(s => s.classList.contains('g-entra') && !s.classList.contains('g-attesa')), 'entrata: quando compaiono, le linee si disegnano da sinistra a destra');
    w.eval('renderProgressi()'); await settle(40);
    ok([...d.querySelectorAll('#panel-progressi svg.graf-lin')].every(s => !s.classList.contains('g-attesa') && !s.classList.contains('g-entra')),
       'entrata: ridisegnato con gli stessi dati (un clic, il ritorno sul tab) non si rianima');
    const altro = w.eval('exerciseList(progSetGet()).find(function(e){ return e!==progEx; })');
    if (altro) { const s = d.getElementById('prog-ex'); s.value = altro; s.dispatchEvent(new w.Event('change')); await settle(40);
      ok(d.querySelector('#panel-progressi .graf-prog-ex svg.graf-lin').classList.contains('g-attesa') && !d.querySelector('#panel-progressi .prog-reale svg.graf-lin').classList.contains('g-attesa'),
         'entrata: cambiando esercizio si anima solo il grafico che ha dati nuovi'); }
    w.eval('showTab("report")'); await settle(60);
    const rep = [...d.querySelectorAll('#panel-report svg.graf-lin')];
    ok(rep.length > 0 && rep.every(s => !s.classList.contains('g-attesa') && !s.classList.contains('g-entra')), 'entrata: nel Report (e quindi nel PDF) i grafici restano interi, senza animazione (' + rep.length + ')');
    w.eval('delete window.IntersectionObserver; grafIO=null; showTab("progressi");');
    { const css = [...d.querySelectorAll('style')].map(s => s.textContent).join('\n');
      ok(/@media print\{\s*svg\.graf-lin \.g-clip\{animation:none !important; transform:none !important\}\s*svg\.graf-lin \.g-hover, \.graf-tip\{display:none !important\}/.test(css) &&
         /@media \(prefers-reduced-motion:reduce\)\{\s*svg\.graf-lin \.g-clip\{animation:none !important; transform:none !important\}/.test(css),
         'grafici a linee: in stampa e con «riduci movimento» il grafico è sempre intero e senza riquadri'); } }
  /* ── FILTRI «PERIODO» E «ALIMENTAZIONE» dei Progressi, con lo stacco (Marco, 16/11/2026) ── */
  { const J = s => JSON.parse(w.eval('JSON.stringify(' + s + ')'));
    const dg = sel => { const e = d.querySelector(sel); return e ? JSON.parse(e.getAttribute('data-g')) : null; };
    const boxDi = tit => [...d.querySelectorAll('#panel-progressi .chart-box')].find(b => (b.querySelector('h4') || {}).textContent && b.querySelector('h4').textContent.indexOf(tit) >= 0);
    /* 12 settimane di fila (dal 29/12/2025): Bulk 4 settimane, Cut 4, di nuovo Bulk 4 */
    const righe = []; for (let i = 0; i < 12; i++) ['Es A', 'Es B', 'Es C'].forEach((e, k) => righe.push({ scheda: 202601 + i, esercizio: e, macro: 'Altro', serie: 3, rip: 8, peso: Math.round((60 + k * 20) * (1 + 0.02 * i) * 10) / 10 }));
    w.eval('var _fSt=DOC.storico, _fAl=JSON.stringify(DOC.alimentazione), _fU=JSON.stringify(DOC.dati_utente), _fOggi=dataOggi;' +
      'DOC.storico=' + JSON.stringify(righe) + ';' +
      'DOC.alimentazione.periodi=[{id:"b1",fase:"bulk",dal:"2025-12-29",al:"2026-01-25",righe:[]},{id:"c1",fase:"cut",dal:"2026-01-26",al:"2026-02-22",righe:[]},{id:"b2",fase:"bulk",dal:"2026-02-23",al:"2026-03-22",righe:[]}];' +
      'DOC.dati_utente.progSet="__tutti__"; delete DOC.dati_utente.progPer; delete DOC.dati_utente.progPerDa; delete DOC.dati_utente.progPerA; delete DOC.dati_utente.progAlim;' +
      'dataOggi=function(){ return "2026-03-22"; }; showTab("progressi");');
    ok(w.eval('progFiltro()') === null && !d.querySelector('#panel-progressi .g-stacco') && d.getElementById('prog-per') && d.getElementById('prog-alim'),
       'Filtri: senza scelta nessun filtro e nessuno stacco; in cima ci sono i menu Periodo e Alimentazione');
    ok(d.getElementById('prog-per').options.length === 6 && [...d.getElementById('prog-alim').querySelectorAll('optgroup')].map(g => g.children.length).join() === '2,3',
       'Filtri: periodo (tutto, 4 settimane, 3 e 6 mesi, anno, da… a…) e alimentazione per fase (Bulk, Cut) o singolo periodo (3)');
    /* tutti i Bulk: due blocchi separati dal Cut */
    { const s = d.getElementById('prog-alim'); s.value = 'bulk'; s.dispatchEvent(new w.Event('change')); }
    ok(w.eval('DOC.dati_utente.progAlim') === 'bulk' && w.eval('progFiltro().passa(202603) && !progFiltro().passa(202606) && progFiltro().passa(202610)'),
       'Filtri: «Bulk» si ricorda nel profilo e tiene le settimane dei due Bulk, non quelle del Cut');
    { const tl = boxDi('TL totale + media mobile'), st = tl && tl.querySelectorAll('.g-stacco');
      const g = dg('#panel-progressi .chart-grid--compatta .chart-box svg.graf-lin');
      const path = tl && tl.querySelector('path.ln').getAttribute('d');
      ok(st && st.length === 1 && /Cut/.test(st[0].textContent) && /4 sett\./.test(st[0].textContent) && st[0].querySelectorAll('line[stroke-dasharray]').length === 2 &&
         g.l.length === 8 && (path.match(/M/g) || []).length === 2,
         'Filtri: fra i due Bulk uno stacco fra due linee tratteggiate con scritto «Cut · 4 sett.», la linea si interrompe e riprende'); }
    { const dl = dg('#panel-progressi .chart-grid--compatta .chart-box:nth-child(4) svg.graf-lin');
      ok(dl && dl.s[0].y[4] === null && dl.s[0].y[3] !== null && dl.s[0].y[5] !== null, 'Filtri: alla ripresa la Δ TL % non si confronta con la settimana prima dello stacco'); }
    { const atteso = w.eval('nf(caricoCronico(schedeAggr("__tutti__"),true)[8].acwr,2)'), ac = dg('#panel-progressi .chart-grid--compatta .chart-box:nth-child(2) svg.graf-lin');
      ok(ac && ac.s[0].v[4] === atteso, 'Filtri: l\'ACWR della ripresa resta quello calcolato su tutta la storia (' + atteso + ')'); }
    { const ip = J('indiceProgresso("__tutti__",progFiltro())');
      ok(ip.sett.length === 8 && ip.stacchi.length === 1 && ip.stacchi[0].i === 4 && ip.forza[4] === ip.forza[3] && ip.confrontate === 6 && ip.salti.length === 0 &&
         d.querySelector('#panel-progressi .prog-reale .graf-v--largo .g-stacco'),
         'Filtri: il Progresso reale riparte dal livello raggiunto dopo lo stacco, senza contarlo come cambio scheda'); }
    ok(d.querySelector('#panel-progressi .graf-prog-ex .graf-v--largo .g-stacco') !== null, 'Filtri: anche la progressione per esercizio mostra lo stacco');
    ok(/situazione attuale/.test(d.getElementById('panel-progressi').textContent) && /su tutto il percorso/.test(d.querySelector('#panel-progressi .rec-box h4').textContent) &&
       /ultima settimana scelta: 16\/03\/26/.test(d.getElementById('panel-progressi').textContent),
       'Filtri: Segnali e Record restano su tutto il percorso (e lo dicono), l\'«ultima settimana» è l\'ultima scelta');
    /* un solo periodo: il Cut, quattro settimane di fila, nessuno stacco */
    w.eval('DOC.dati_utente.progAlim="p:c1"; renderProgressi();');
    ok(J('schedeAggr("__tutti__").filter(function(a){ return progFiltro().passa(a.scheda); }).map(function(a){ return a.scheda; })').join() === '202605,202606,202607,202608' && !d.querySelector('#panel-progressi .g-stacco'),
       'Filtri: un solo periodo (il Cut) mostra le sue quattro settimane, senza stacchi');
    /* periodo fra due date: le settimane che toccano l'intervallo */
    w.eval('delete DOC.dati_utente.progAlim; DOC.dati_utente.progPer="date"; DOC.dati_utente.progPerDa="2026-02-01"; DOC.dati_utente.progPerA="2026-02-28"; renderProgressi();');
    ok(J('schedeAggr("__tutti__").filter(function(a){ return progFiltro().passa(a.scheda); }).map(function(a){ return a.scheda; })').join() === '202605,202606,202607,202608,202609' &&
       d.getElementById('prog-per-da') && d.getElementById('prog-per-da').value === '2026-02-01' && !d.querySelector('#panel-progressi .g-stacco'),
       'Filtri: «Da… a…» tiene le settimane che toccano le due date (01/02–28/02/26), con le due caselle delle date');
    /* ultime 4 settimane da oggi (22/03/26), e insieme a «Bulk» */
    w.eval('DOC.dati_utente.progPer="4s"; renderProgressi();');
    ok(J('schedeAggr("__tutti__").filter(function(a){ return progFiltro().passa(a.scheda); }).map(function(a){ return a.scheda; })').join() === '202609,202610,202611,202612',
       'Filtri: «Ultime 4 settimane» conta da oggi');
    w.eval('DOC.dati_utente.progAlim="p:c1"; renderProgressi();');
    ok(/Nessuna settimana salvata nel periodo o nella fase alimentare scelti/.test(d.getElementById('panel-progressi').textContent) && d.getElementById('prog-per') && d.getElementById('prog-alim'),
       'Filtri: se la scelta non trova settimane lo si dice, e i menu restano per cambiarla');
    w.eval('DOC.dati_utente.progAlim="p:sparito"; DOC.dati_utente.progPer="boh";');
    ok(w.eval('progAlimGet()') === 'tutte' && w.eval('progPerGet()') === 'tutto', 'Filtri: un periodo eliminato o una scelta sconosciuta tornano a «tutto»');
    ok(w.eval('cardioProgressBlock({passa:function(){ return false; }})') === '', 'Filtri: il blocco Cardio segue il filtro (nessuna seduta scelta, niente blocco)');
    { const svg = new w.DOMParser().parseFromString('<div>' + w.eval('lineChart([{name:"A",color:"red",data:[1,2,3,4].map(function(v,i){ return {x:"s"+i,y:v}; })}],{w:400,h:200,stacchi:[{i:2,testo:"Cut",sotto:"3 sett."}]})') + '</div>', 'text/html').querySelector('svg');
      const x = JSON.parse(svg.getAttribute('data-g')).x;
      ok(x[2] - x[1] > 2 * (x[1] - x[0]) && svg.querySelectorAll('.g-stacco').length === 1, 'grafici a linee: lo stacco allarga lo spazio fra i due blocchi'); }
    w.eval('DOC.storico=_fSt; DOC.alimentazione=JSON.parse(_fAl); DOC.dati_utente=JSON.parse(_fU); dataOggi=_fOggi; renderProgressi();'); }
  w.eval('showTab("analisi")');
  { const pa = d.getElementById('panel-analisi');
    if (w.eval('((DOC.alimentazione||{}).periodi||[]).length') > 0) {
      const titoli = [...pa.querySelectorAll('.graf-pagina > .sec')].map(x => x.textContent.trim());
      ok(titoli.join('|') === 'Quadro nel tempo|Dieta e peso|Carico e correlazioni', 'Analisi: tre sezioni per argomento (' + titoli.join(' · ') + ')');
      const tl = pa.querySelector('.chart-box--largo');
      ok(tl && /Timeline/.test(tl.textContent) && tl.querySelector('.graf-v--largo svg') && tl.querySelector('.graf-v--stretto svg') && tl.querySelector('[data-spieg="timeline"]'),
         'Analisi: la Timeline prende tutta la riga, in versione larga e stretta, col suo «?»');
      { const gt = JSON.parse(tl.querySelector('.graf-v--largo svg.graf-lin').getAttribute('data-g'));
        ok(gt.s.length >= 1 && gt.s.some(s => s.n === 'Training Load') && Array.isArray(gt.e) && gt.e.some(x => /Bulk|Mantenimento|Cut/.test(x)),
           'Analisi: anche la Timeline dà col mouse carico, peso e il periodo alimentare di quella settimana'); }
      ok(pa.querySelectorAll('.chart-grid--compatta > .chart-box').length === 5 && pa.querySelector('.pag__side') && /Periodi/.test(pa.querySelector('.pag__side').textContent),
         'Analisi: i cinque grafici sulla griglia compatta, il pannello dei periodi resta di lato');
    } else ok(false, 'Analisi: servono i periodi del profilo dimostrativo per provare la vista compatta');
  }
  /* i grafici senza le misure compatte restano quelli di prima (Report, Corpo, Cardio) */
  ok(!/--graf-fs/.test(w.eval('lineChart([{name:"A",color:"red",data:[{x:"a",y:1},{x:"b",y:2}]},{name:"B",color:"blue",data:[{x:"a",y:2},{x:"b",y:3}]}])')) &&
     w.eval('lineChart([{name:"A",color:"red",data:[{x:"a",y:1},{x:"b",y:2}]},{name:"B",color:"blue",data:[{x:"a",y:2},{x:"b",y:3}]}])').includes('display:flex;gap:14px;flex-wrap:wrap;font-size:11px;margin-top:6px') &&
     /viewBox="0 0 560 240"/.test(w.eval('timelineChart(serieSettimanali())')) && !/--graf-fs/.test(w.eval('timelineChart(serieSettimanali())')),
     'grafici: senza opts.fs misure, scritte e legenda restano quelle di sempre (il Report li usa così)');
  /* etichette delle date: nella vista compatta non si accavallano e non escono dal disegno */
  { const W = 380, FS = 11;
    const svg = w.eval('(function(){ var L=[]; for(var i=0;i<27;i++){ var x=new Date(2025,10,3+7*i); L.push(("0"+x.getDate()).slice(-2)+"/"+("0"+(x.getMonth()+1)).slice(-2)+"/"+String(x.getFullYear()).slice(2)); } return lineChart([{name:"TL",color:"red",data:L.map(function(l,i){ return {x:l,y:100+i}; })}],{labels:L,w:' + W + ',h:170,fs:' + FS + '}); })()');
    const et = [...svg.matchAll(/<text class="lbl" x="([\d.]+)" y="162" text-anchor="(\w+)">([^<]+)<\/text>/g)].map(m => { const lw = m[3].length * FS * 0.6, x = +m[1];
      return m[2] === 'end' ? [x - lw, x] : [x - lw / 2, x + lw / 2]; });
    ok(et.length >= 3 && et.length <= 6 && et.every((r, i) => r[0] >= 0 && r[1] <= W && (i === 0 || r[0] > et[i - 1][1])),
       'grafici compatti: le date sull\'asse si diradano, non si accavallano e l\'ultima resta dentro il disegno (' + et.length + ' etichette)'); }
  { const svg = w.eval('barChart(["Gambe","Pettorali","Schiena","Spalle","Braccia","Core","Cardio"].map(function(g,i){ return {x:g,y:10+i}; }),{w:380,h:215,fs:11})');
    const ys = [...svg.matchAll(/<text class="lbl" x="[\d.]+" y="([\d.]+)" text-anchor="middle">(Gambe|Pettorali|Schiena|Spalle|Braccia|Core|Cardio)<\/text>/g)].map(m => +m[1]);
    ok(ys.length === 7 && ys[0] !== ys[1] && ys[0] === ys[2] && ys[1] === ys[3], 'grafici compatti: i nomi lunghi sotto le barre strette si sfalsano su due righe invece di accavallarsi'); }
  { const svg = w.eval('lineChart([{name:"M",color:"red",data:[1.38,1.53,1.41,1.5,1.45].map(function(v,i){ return {x:"s"+i,y:v}; })}])');
    const tacche = [...svg.matchAll(/text-anchor="end">([^<]+)<\/text>/g)].map(m => m[1]);
    ok(tacche.length === 5 && new Set(tacche).size === 5, 'grafici: la scala verticale non ripete lo stesso numero (Monotonia: ' + tacche.join(' ') + ')'); }
  /* il Report non usa la vista compatta: i suoi grafici restano alle loro misure */
  w.eval('showTab("report")'); await settle(30);
  { const svgR = [...d.querySelectorAll('#rep-sorgente svg')];
    ok(svgR.length > 0 && svgR.every(x => !/--graf-fs/.test(x.getAttribute('style') || '')), 'Report: i grafici restano quelli di prima, senza le misure compatte (' + svgR.length + ' grafici)'); }
  /* ── ⚙ Impostazioni e stili della notte (Marco, 16/11/2026) ── */
  { const bi = d.getElementById('btn-impost');
    ok(bi && bi.closest('.topbar') && bi.parentElement.querySelector('#btn-theme'), 'Impostazioni: l\'ingranaggio ⚙ sta nella barra in alto, accanto a 🌙/☀');
    w.eval('temaSalva("giorno")');
    bi.click();
    let m = d.getElementById('modal');
    ok(m.querySelectorAll('[data-imp-notte] .imp-ant').length === 3 && m.querySelectorAll('[data-imp-tema]').length === 2 && /Stile della modalità notte/.test(m.textContent),
       'Impostazioni: tema giorno/notte e i tre stili della notte, ognuno con la sua anteprima');
    m.querySelector('[data-imp-notte="grafite"]').click();
    const h = d.documentElement;
    ok(h.getAttribute('data-theme') === 'notte' && h.getAttribute('data-notte') === 'grafite' && w.localStorage.getItem('tms-notte') === 'grafite' && w.localStorage.getItem('tms-theme') === 'notte',
       'Impostazioni: scelto «Grafite» si passa subito alla notte con quello stile, e la scelta si ricorda');
    m = d.getElementById('modal');
    ok(m.querySelector('[data-imp-notte="grafite"].is-on') && m.querySelector('[data-imp-tema="notte"].is-on'), 'Impostazioni: lo stile e il tema scelti risultano selezionati');
    ok(!d.getElementById('imp-ok') && m.querySelector('[data-modal-x]'), 'Impostazioni: niente pulsante «Chiudi», al suo posto la ✕ in alto a destra');
    m.querySelector('[data-modal-x]').click();
    ok(w.eval('document.getElementById("modal-bk").classList.contains("hidden")'), 'Impostazioni: la ✕ chiude la finestra');
    d.getElementById('btn-impost').click();
    d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    ok(w.eval('document.getElementById("modal-bk").classList.contains("hidden")'), 'Impostazioni: anche Esc la chiude');
    /* barra della finestra (app per PC su Windows): i pulsanti di Windows seguono il colore della barra */
    { const colori = []; w.tmsFinestra = { barra: true, colori: (c, s) => colori.push(c + ' ' + s) };
      const prima = [w.eval('temaGet()'), w.eval('notteGet()')];
      w.eval('applicaTema("notte","blu")'); w.eval('applicaTema("notte","calda")'); w.eval('applicaTema("giorno")');
      ok(colori.join('|') === '#0b1016 #e0d5c1|#100e0b #e0d5c1|#1d1004 #fdfaf5', 'barra della finestra: i pulsanti di Windows prendono il colore della barra in ogni tema (' + colori.join(', ') + ')');
      w.eval('barraProgresso(0.42)');
      ok(/42%/.test((d.getElementById('upd-progresso') || {}).textContent || '') && !d.getElementById('upd-progresso').hidden, 'barra della finestra: la percentuale dell\'aggiornamento compare nella barra');
      w.eval('barraProgresso(-1)');
      ok(d.getElementById('upd-progresso').hidden === true, 'barra della finestra: a download finito la percentuale sparisce');
      delete w.tmsFinestra; w.eval('applicaTema(' + JSON.stringify(prima[0]) + ',' + JSON.stringify(prima[1]) + ')'); }
    d.getElementById('btn-theme').click();
    ok(h.getAttribute('data-theme') === 'giorno' && w.localStorage.getItem('tms-theme') === 'giorno' && w.localStorage.getItem('tms-notte') === 'grafite',
       'Impostazioni: 🌙/☀ torna al giorno e lo stile della notte resta quello scelto');
    d.getElementById('btn-theme').click();
    ok(h.getAttribute('data-theme') === 'notte' && h.getAttribute('data-notte') === 'grafite', 'Impostazioni: ripassando alla notte torna lo stile scelto');
    w.localStorage.setItem('tms-notte', 'boh'); w.localStorage.setItem('tms-theme', 'erdtree');
    ok(w.eval('notteGet()') === 'calda' && w.eval('temaGet()') === 'giorno', 'Impostazioni: valori sconosciuti o vecchi ricadono su giorno e «Notte calda»');
    const css = [...d.querySelectorAll('style')].map(x => x.textContent).join('');
    ok(/\[data-theme="notte"\]\[data-notte="grafite"\]\{/.test(css) && /\[data-theme="notte"\]\[data-notte="blu"\]\{/.test(css) && /\[data-theme="notte"\] \.ex-pick\{/.test(css),
       'Tema notte: ci sono le palette Grafite e Blu notte e la nuova casella dell\'esercizio');
    ok(/\.rep-pagine \.pg\{[^}]*--c-rosso:#991b1b[^}]*--n-testa:/.test(css), 'Tema notte: i fogli del Report restano carta, anche coi colori dei grafici e le intestazioni delle tabelle');
    w.eval('temaSalva("giorno","calda")');
  }
  /* colori dei gruppi e delle fasce nei grafici: passano dalle variabili del tema */
  w.eval('showTab("progressi")');
  { const hp = d.getElementById('panel-progressi').innerHTML;
    ok(/var\(--c-rosso\)/.test(hp) && /var\(--c-viola\)/.test(hp) && !/#991b1b|#7a3ea8/.test(hp), 'Progressi: i colori dei gruppi e delle fasce vengono dal tema (di notte si schiariscono)'); }
  /* due colonne a scorrimento indipendente in tutte le pagine che le hanno */
  for (const tab of ['allenamento', 'cardio', 'storico', 'corpo', 'alimentazione', 'esercizi', 'profilo']) {
    w.eval('showTab(' + JSON.stringify(tab) + ')');
    const p = d.querySelector('#panel-' + tab + ' .pag');
    ok(p !== null && p.querySelector('.pag__main') !== null && p.querySelector('.pag__side') !== null && p.querySelector('.pag__side').children.length > 0, 'due colonne: ' + tab + ' ha colonna principale e pannello laterale');
  }
  w.innerWidth = 1920; w.innerHeight = 1040; w.eval('showTab("allenamento")');
  ok(d.querySelector('#panel-allenamento .pag').style.height !== '', 'schermo largo: la coppia di colonne riceve un\'altezza (ogni colonna scorre per conto suo)');
  { d.querySelector('#panel-allenamento .pag__main').scrollTop = 137; d.querySelector('#panel-allenamento .pag__side').scrollTop = 41;
    w.eval('schedaRows().push({giorno:"Lunedì",esercizio:"",note:"",serie:3,rip:10,peso:0,rest:"1:30"}); renderAllenamento();');
    ok(d.querySelector('#panel-allenamento .pag__main').scrollTop === 137 && d.querySelector('#panel-allenamento .pag__side').scrollTop === 41, 'ridisegnando la pagina le due colonne restano dov\'erano (non tornano in cima)');
    w.eval('schedaRows().pop(); renderAllenamento();'); }
  w.innerWidth = 1100; w.eval('adattaPag()');
  ok(d.querySelector('#panel-allenamento .pag').style.height === '', 'schermo stretto: nessuna altezza forzata, il pannello sta sotto e scorre la pagina');
  const css = fs.readFileSync(ARTEFATTO, 'utf8');
  ok(/html\{scrollbar-width:none\}/.test(css) && /\.pag__main::-webkit-scrollbar, \.pag__side::-webkit-scrollbar, \.pag__terza::-webkit-scrollbar\{display:none\}/.test(css), 'la barra di scorrimento non viene mostrata, né sulla pagina né sulle colonne');
  ok(/\.pag\.pag--tre\{grid-template-columns:minmax\(0,1fr\) [^}]+\) [^}]+\)\}/.test(css) && (w.eval('showTab("alimentazione")'), d.querySelector('#panel-alimentazione .pag--tre > .pag__terza .tbl-wrap')) !== null,
    'Alimentazione su tre colonne: piano, sintesi, indice nutrienti OMS/FAO');
  /* scheda dell'esercizio nel catalogo */
  w.eval('DOC.esercizi.push({nome:"Esercizio di prova",macro:"Gambe",gruppo:"Gambe",tipo:"Multi-articolare",fattore:1,muscoli_primari:["quadricipiti"],muscoli_secondari:["glutei"],istruzioni:["Primo passo.","Secondo passo."]}); rebuildEs(); DOC.storico.push({scheda:202640,esercizio:"Esercizio di prova",seduta:1,macro:"Gambe",serie:3,rip:5,peso:80},{scheda:202641,esercizio:"Esercizio di prova",seduta:1,macro:"Gambe",serie:3,rip:5,peso:85}); exFilt="prova"; showTab("esercizi");');
  { const tr = d.querySelector('#panel-esercizi tr[data-exrow="Esercizio di prova"]'); tr.click();
    const s = d.getElementById('ex-side').textContent;
    ok(tr.classList.contains('is-sel') && s.includes('Esercizio di prova') && s.includes('Primo passo.') && s.includes('85') && d.querySelectorAll('#ex-side .mchip').length === 2 && d.querySelector('#ex-side svg') !== null, 'catalogo: cliccando una riga il pannello mostra muscoli, istruzioni, ultima volta, record e progressione');
    d.querySelector('#ex-side [data-exmod]').click();
    ok(d.getElementById('ex-nome') !== null && d.getElementById('ex-nome').value === 'Esercizio di prova', 'catalogo: dal pannello si apre la modifica dell\'esercizio');
    w.eval('closeModal(); exFilt=""; exSel=""; DOC.storico=DOC.storico.filter(function(r){return r.esercizio!=="Esercizio di prova";}); DOC.esercizi=DOC.esercizi.filter(function(e){return e.nome!=="Esercizio di prova";}); rebuildEs();'); }
  ok(errors.length === 0, 'nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  await settle(300);
  dom.window.close();
}

console.log('--- T11: pesate della bilancia (dal telefono collegato) ---');
{
  /* 2026-11-15: la bilancia parla con l'app del telefono; le pesate arrivano da sole e la
     media di ogni settimana va da sola nello Storico misure (una domanda solo se c'è già una
     misura scritta a mano). Settimane ISO 2026: 45 = 2–8 nov, 46 = 9–15 nov, 47 = 16–22 nov. */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'anna', nome: 'Anna', creato: '2026-01-01' }], active: 'anna' }));
  await fsmem.writeFile('TMS_Dati/anna/scheda.json', J({ settimanale: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 100 }], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/anna/storico.json', '[]');
  await fsmem.writeFile('TMS_Dati/anna/corpo.json', J({ dati_utente: { nome: 'Anna', sesso: 'F', altezza: 170, nascita: '1990-05-01', livello_attivita: 1.5, peso: 66, massa_grassa: 0.25 },
    storico_io: [{ scheda: 202645, eta: 36, livello: 1.5, peso: 66.5, metabolismo: 2100, bmi: 23, massa_grassa: 0.26, massa_magra: 49.2, massa_muscolare: 45, massa_ossea: 2.4, metab_basale: 1400, grasso_viscerale: 5 }] }));
  await fsmem.writeFile('TMS_Dati/anna/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem); await settle(400);
  const w = dom.window, d = w.document;
  let domande = [], risposte = [];
  w.alert = () => {}; w.confirm = m => { domande.push(String(m)); return risposte.length ? risposte.shift() : true; };
  const corpoDisco = () => JSON.parse(fsmem._files.get('TMS_Dati/anna/corpo.json'));
  /* la riga con anche i valori CALCOLATI (attaccati in memoria, non enumerabili: regola dei dati grezzi) */
  const riga = c => w.eval('(function(r){ if(!r) return "null"; var o={}; ["scheda","pesate","n_pesate","peso","massa_grassa","acqua","metab_basale","bmi","metabolismo","massa_magra","massa_muscolare","massa_ossea","grasso_viscerale","livello"].forEach(function(k){ if(r[k]!==undefined) o[k]=r[k]; }); return JSON.stringify(o); })((DOC.storico_io||[]).find(function(r){return +r.scheda===' + c + ';}))');
  const R = c => JSON.parse(riga(c));
  const importa = async obj => { await w.eval('importaPesate(' + J(obj.pesate || []) + ')'); await settle(150); };
  const P = (data, ora, peso, x) => Object.assign({ id: data + 'T' + ora + '|' + peso, data: data, ora: ora, peso: peso }, x || {});
  const comp = (g, ac, mu, bmr) => ({ grasso: g, acqua: ac, muscolo: mu, ossa: 2.5, proteine: 17, visc: 5, bmr: bmr, imp: [500, 480, 300, 310, 20, 450, 430, 280, 290, 18] });
  ok(errors.length === 0 && !w.eval('scrittureBloccate'), 'pesate: avvio senza errori');

  /* pulizia e scelta della pesata del giorno */
  ok(w.eval('pulisciPesata({data:"2026-13-40",peso:70})') === null && w.eval('pulisciPesata({data:"2026-11-09",peso:"abc"})') === null && w.eval('pulisciPesata({data:"2026-11-09",peso:5})') === null,
     'pesate: data o peso non validi → scartata');
  { const p = JSON.parse(w.eval('JSON.stringify(pulisciPesata({data:"2026-11-09",ora:"7:5",peso:70.123,grasso:99,acqua:55,imp:[1,2,"x"]}))'));
    ok(p.peso === 70.12 && p.ora === '' && !('grasso' in p) && p.acqua === 55 && !('imp' in p) && /^2026-11-09T00:00\|70/.test(p.id),
       'pesate: valori fuori intervallo o malformati tolti, la pesata resta (id ricostruito se manca)'); }
  ok(w.eval('pesateContate([{id:"a",data:"2026-11-09",ora:"07:00",peso:70},{id:"b",data:"2026-11-09",ora:"07:01",peso:70.2,grasso:20},{id:"c",data:"2026-11-09",ora:"19:00",peso:71,grasso:21},{id:"d",data:"2026-11-10",ora:"08:00",peso:69}]).map(function(p){return p.id;}).join()') === 'b,d',
     'pesate: una al giorno, la prima completa (la prima, se nessuna ha la composizione)');

  /* la scheda per il telefono porta altezza, sesso ed età */
  { const c = JSON.parse(w.eval('JSON.stringify(costruisciSchedaJSON({}).corpo)'));
    ok(c.altezza === 170 && c.sesso === 'F' && c.eta === w.eval('etaOf(DOC.dati_utente)') && c.eta > 30 && Object.keys(c).join() === 'altezza,sesso,eta,fcMax,fcRiposo,peso,massa_grassa,fase,esperienza,metab_basale,livello_attivita,peso_obiettivo,pesi,sonno_bisogno,andature,corsa,voga' && c.andature === null && (c.corsa === null || (Array.isArray(c.corsa.test) && Array.isArray(c.corsa.sedute))) && (c.voga === null || (Array.isArray(c.voga.test) && Array.isArray(c.voga.sedute))) &&
       Array.isArray(c.pesi) && c.pesi.every(p => Array.isArray(p) && p.length === 2) &&
       c.metab_basale === (+w.eval('DOC.dati_utente.metab_basale')||0) && c.livello_attivita === (+w.eval('DOC.dati_utente.livello_attivita')||0) && ['','bulk','mant','cut'].includes(c.fase) && c.fcMax === (+w.eval('DOC.dati_utente.fcMax')||0) &&
       c.peso === (+w.eval('DOC.dati_utente.peso')||0) && c.massa_grassa === (+w.eval('DOC.dati_utente.massa_grassa')||0),
       'scheda per il telefono: porta altezza, sesso ed età per la bilancia, FC max e FC a riposo per le zone della fascia cardio, peso e massa grassa per la stima delle calorie, fase, esperienza, metabolismo basale e livello di attività per il suggerimento della dieta, peso obiettivo e punti della tendenza del peso (E23), bisogno di sonno (C17), la prova delle andature solo se accese (C20), gare e corse scritte per le leghe della corsa e prove e sedute del vogatore (G34), e nient\'altro del corpo'); }

  /* pesate arrivate dal telefono */
  const pesate1 = [
    P('2026-11-09', '07:00', 65.0, comp(24, 52, 46, 1400)),
    P('2026-11-09', '19:00', 66.0, comp(26, 50, 46, 1390)),
    P('2026-11-11', '07:10', 64.6, comp(23.6, 52.4, 46.2, 1404)),
    P('2026-11-16', '07:05', 64.8, comp(23.8, 52.2, 46.1, 1402)),
    P('2026-11-05', '07:00', 65.5, comp(25, 51, 45.5, 1395)),
    { id: 'rotta', data: '2026-11-10', peso: 'abc' }];
  const rientroPesate = { tipo: 'tms-rientro', versione: 1, profilo: { slug: 'anna', nome: 'Anna' }, righe: [], sedute: [], pesate: pesate1 };
  const schedaPrima = w.eval('JSON.stringify(DOC.scheda)');
  domande = []; risposte = [false];   /* «Tienili»: la settimana 45 scritta a mano resta com'è */
  await importa(rientroPesate);
  ok(domande.length === 1 && /scritti a mano/.test(domande[0]) && /02\/11\/26/.test(domande[0]), 'pesate: UNA domanda, solo per la settimana con la misura scritta a mano');
  ok(w.eval('DOC.pesate.length') === 5 && w.eval('DOC.scheda && JSON.stringify(DOC.scheda)') === schedaPrima, 'pesate: 5 salvate (1 illeggibile saltata), scheda Pesi intatta');
  { const r = R(202646);
    ok(r && r.n_pesate === 2 && r.peso === 64.8 && r.massa_grassa === 0.238 && r.acqua === 52.2 && r.metab_basale === 1402,
       'settimana 46: media di 2 pesate (la seconda del lunedì non conta) → peso 64,8, grasso 23,8 %, acqua 52,2 %');
    ok(Math.abs(r.bmi - 64.8 / (1.7 * 1.7)) < 0.01 && r.metabolismo === 1402 * 1.5 && Math.abs(r.massa_magra - 64.8 * (1 - 0.238)) < 0.01 && r.massa_muscolare === 46.1,
       'settimana 46: BMI dall\'altezza del profilo, fabbisogno = basale × livello, massa magra = peso − grasso'); }
  ok(R(202647) && R(202647).n_pesate === 1 && R(202647).peso === 64.8, 'settimana 47 (ancora in corso): riga con la sola pesata arrivata');
  ok(R(202645).peso === 66.5 && !R(202645).n_pesate, 'settimana 45 scritta a mano: «Tienili» la lascia com\'era');
  ok(w.eval('DOC.dati_utente.peso') === 64.8 && w.eval('DOC.dati_utente.massa_grassa') === 0.238 && w.eval('DOC.dati_utente.acqua') === 52.2 && w.eval('DOC.dati_utente.metab_basale') === 1402,
     'campi del tab Corpo all\'ultima pesata (16/11)');
  await settle(500);
  { const c = corpoDisco();
    const r46 = c.storico_io.find(r => r.scheda === 202646) || {};
    ok(Array.isArray(c.pesate) && c.pesate.length === 5 && r46.pesate === 1 && !('peso' in r46) && !('n_pesate' in r46) && !('bmi' in r46) && Array.isArray(c.pesate_scartate) &&
       !c.storico_io.some(r => 'bmi' in r || 'massa_magra' in r || 'metabolismo' in r || 'eta' in r),
       'corpo.json su disco: le pesate; nello Storico la settimana della bilancia è solo {scheda, pesate:1} e nessuna riga tiene BMI, massa magra, fabbisogno o età (si calcolano)'); }

  /* le stesse pesate di nuovo: niente doppioni, nessuna domanda */
  const ioPrima = w.eval('JSON.stringify(DOC.storico_io)');
  domande = [];
  await importa(rientroPesate);
  ok(w.eval('DOC.pesate.length') === 5 && w.eval('JSON.stringify(DOC.storico_io)') === ioPrima && domande.length === 0,
     'stesse pesate due volte: quelle già arrivate non si doppiano e lo Storico non cambia');
  { const r = JSON.parse(await w.eval('(async function(){ return JSON.stringify(await importaPesate(' + J(pesate1) + ')); })()'));
    ok(r.nuove === 0 && r.gia === 5 && r.nonValide === 1, 'riepilogo: 0 nuove, 5 già arrivate, 1 illeggibile'); }

  /* pesata nuova nella settimana 45, risposta «Sostituisci» */
  domande = []; risposte = [true];
  await importa({ tipo: 'tms-rientro', versione: 1, profilo: { slug: 'anna', nome: 'Anna' }, righe: [], pesate: pesate1.concat([P('2026-11-06', '07:02', 65.1, comp(24.6, 51.4, 45.7, 1398))]) });
  ok(domande.length === 1 && R(202645).n_pesate === 2 && R(202645).peso === 65.3, 'settimana 45: «Sostituisci» mette la media delle pesate (2) al posto della misura a mano');
  ok(w.eval('DOC.pesate.length') === 6 && w.eval('DOC.dati_utente.peso') === 64.8, 'una pesata vecchia non cambia i campi del tab Corpo (restano all\'ultima)');

  /* riquadro nel tab Corpo e colonne dello Storico misure */
  w.eval('showTab("corpo")');
  { const box = d.getElementById('pesate-box');
    ok(box && box.querySelectorAll('[data-delpes]').length === 6 && box.querySelectorAll('tr.pesata-fuori').length === 1 && /Settimana del/.test(box.textContent),
       'tab Corpo: riquadro «Pesate della bilancia» per settimana, la seconda pesata del giorno in grigio'); }
  w.eval('showTab("storicocorpo")');
  { const p = d.getElementById('panel-storicocorpo');
    ok(/N\. pesate/.test(p.textContent) && /Acqua %/.test(p.textContent) && [...p.querySelectorAll('td.num')].some(td => td.textContent.trim() === '2'), 'Storico misure: colonne Acqua % e N. pesate'); }

  /* togliere una pesata: la media si ricalcola e la pesata non torna; Ctrl+Z la rimette */
  await settle(1300);   /* passo di annullamento separato dall'import */
  w.eval('showTab("corpo")');
  const id11 = '2026-11-11T07:10|64.6';
  domande = []; risposte = [true];
  d.querySelector('#pesate-box [data-delpes="' + id11 + '"]').click(); await settle(80);
  ok(w.eval('DOC.pesate.length') === 5 && w.eval('DOC.pesate_scartate.indexOf(' + J(id11) + ')') >= 0 && R(202646).n_pesate === 1 && R(202646).peso === 65,
     'tolta una pesata: la settimana 46 si ricalcola (resta il lunedì)');
  await importa(rientroPesate);
  ok(w.eval('DOC.pesate.length') === 5 && R(202646).n_pesate === 1, 'la pesata tolta non torna se arriva di nuovo dal telefono');
  await settle(1300);
  w.eval('annulla()'); await settle(100);
  ok(w.eval('DOC.pesate.length') === 6 && w.eval('DOC.pesate_scartate.indexOf(' + J(id11) + ')') < 0 && R(202646).n_pesate === 2, 'Ctrl+Z rimette la pesata tolta e la media di prima');

  /* una settimana di sole pesate tolte del tutto: la riga dello Storico sparisce */
  w.eval('DOC.pesate=DOC.pesate.filter(function(p){return settimanaPesata(p)!==202647;}); ricalcolaSettimanaPesate(202647);');
  ok(R(202647) === null, 'settimana senza più pesate: la sua riga (fatta dalle pesate) esce dallo Storico');
  ok(w.eval('(function(){ var n=DOC.storico_io.length; DOC.storico_io.push({scheda:203001,peso:70}); ricalcolaSettimanaPesate(203001); var ok=DOC.storico_io.length===n+1; DOC.storico_io.pop(); return ok; })()'),
     'una misura scritta a mano non viene mai tolta dal ricalcolo');

  /* una pesata nuova della settimana in corso */
  domande = []; risposte = [];
  await importa({ pesate: [P('2026-11-17', '07:00', 64.5, comp(23.5, 52.5, 46.2, 1405))] });
  ok(R(202647) && R(202647).n_pesate === 1 && R(202647).peso === 64.5 && domande.length === 0, 'pesata nuova: la media della settimana va da sola nello Storico misure, senza domande');
  const nPes = w.eval('DOC.pesate.length');
  await importa({ pesate: [] });
  ok(w.eval('DOC.pesate.length') === nPes, 'nessuna pesata: niente cambia');

  /* backup e file: le pesate non si perdono */
  ok(w.eval('corpoFile({pesate:[1],pesate_scartate:["x"]}).pesate.length') === 1 && w.eval('corpoFile(corpoDaFile(null)).pesate.length') === 0, 'corpoFile/corpoDaFile: le pesate passano, file assente = elenchi vuoti');
  { const snap = JSON.parse(await w.eval(SNAP_BK_JSON));
    ok(snap.profiles.anna && snap.profiles.anna.pesate.length === nPes && Array.isArray(snap.profiles.anna.pesate_scartate), 'backup: comprende le pesate del profilo'); }
  w.eval('DOC.pesate.push({id:"chiusura",data:"2026-11-19",ora:"07:00",peso:64}); persist("corpo");');
  ok(w.eval('scaricaSubito()') >= 1 && JSON.parse(fsmem._files.get('TMS_Dati/anna/corpo.json')).pesate.some(p => p.id === 'chiusura'), 'chiusura dell\'app: le pesate in attesa partono subito');
  ok(errors.length === 0, 'pesate: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  await settle(300);
  dom.window.close();
}

console.log('--- T12: bilancia nell\'app del telefono (PWA + trasporto finto) ---');
{
  /* Messaggi COSTRUITI qui (valori inventati, nel formato della famiglia FitDays/iComon a 8
     elettrodi): 72,40 kg e 10 impedenze; a 180 cm la formula WLA25 deve dare 15,8 % di grasso e,
     per una donna di 31 anni, età metabolica 28 — gli stessi numeri attesi da openScale. */
  const PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const fr = (seq, len, b2, tipo, dati) => { const b = new Array(20).fill(0); b[0] = seq; b[1] = len; b[2] = b2;
    let i = 3; if (tipo != null) b[i++] = tipo; dati.forEach(x => { b[i++] = x & 255; });
    let s = 0; for (let k = 3; k <= 18; k++) s += b[k]; b[19] = s & 0x1F; return b; };
  const u16 = v => [(v >> 8) & 255, v & 255], u24 = v => [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  const IMP = [24.0, 340.0, 350.0, 280.0, 285.0, 19.0, 300.0, 310.0, 250.0, 255.0];
  const decimi = a => a.flatMap(x => u16(Math.round(x * 10)));
  const A1 = fr(0x00, 0x0a, 0, 0xA1, [0x33, 0x31, 0x02, 0x23, 0x00, 0x19, 0x01, 0x0a, 0x19]);
  const A2 = (seq, stato, g) => fr(seq, 0x07, 0, 0xA2, [stato, 0x19].concat(u24(g)));
  const P1 = fr(0x05, 0x1a, 0, 0xA3, [0x19].concat(u24(72400), [0], decimi(IMP.slice(0, 5))));
  const P2 = fr(0x05, 0x1a, 1, null, decimi(IMP.slice(5)));
  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.1.24', modificabile: false, rpe: true,
    profilo: { slug: 'prova', nome: 'Cliente Prova' }, esportata: '2026-11-16', corpo: { altezza: 180, sesso: 'F', eta: 31 },
    righe: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 80, rest: '2:00', rir: null, test: false, note: '', video: '' }],
    riscaldamento: [], ultima: {}, video: {}, dieta: null };
  /* senza trasporto Bluetooth (app vecchia, browser) la voce Bilancia non c'è */
  { const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
      beforeParse(win){ win.localStorage.setItem('tms-scheda-lang','it'); win.localStorage.setItem('tms-scheda-corrente', JSON.stringify(scheda)); win.scrollTo = () => {}; } });
    await settle(300);
    ok(sub.window.document.getElementById('menu').hidden === false && sub.window.document.getElementById('vai-bil').hidden === true, 'telefono: senza Bluetooth (fuori dall\'APK) la voce «⚖ Bilancia» non compare');
    sub.window.close(); }
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang','it'); win.localStorage.setItem('tms-scheda-corrente', JSON.stringify(scheda)); win.scrollTo = () => {};
      const B = win.__ble = { scritti: [], collegati: [], staccati: 0, cercato: 0 };
      win.tmsBLE = { prepara: async () => ({ ok: true }),
        cerca: async (filtro, trovato) => { B.cercato++; B.filtro = filtro; B.trovato = trovato; },
        fermaRicerca: async () => {}, collega: async (id, cb) => { B.collegati.push(id); B.cb = cb; },
        scrivi: async (id, c, b) => { B.scritti.push([c, b.slice()]); }, stacca: async () => { B.staccati++; } }; } });
  await settle(300);
  const sw = sub.window, sd = sw.document, B = sw.__ble;
  const dati = (c, b) => B.cb.onDati(c, b.slice());
  ok(sd.getElementById('vai-bil').hidden === false, 'telefono: nell\'APK (Bluetooth disponibile) il menu ha «⚖ Bilancia»');
  /* formula e arrotondamenti come la libreria originale */
  ok(Math.abs(sw.eval('r1(26.35)') - 26.4) < 1e-5 && Math.abs(sw.eval('r1(1.95)') - 1.9) < 1e-5 && Math.abs(sw.eval('r1(70.4)') - 70.4) < 1e-5,
     'WLA25: arrotondamento al decimo come la libreria (26,35 → 26,4; 1,95 → 1,9 per la virgola mobile a 32 bit)');
  { const w = JSON.parse(sw.eval('JSON.stringify(wla25(180,72.4,' + JSON.stringify(IMP) + '))'));
    ok(Math.abs(w.grasso - 15.8) < 1e-5 && w.visc >= 1 && w.visc <= 20 && w.bmr > 1500 && w.bmr < 1800,
       'WLA25: 180 cm, 72,4 kg e le 10 impedenze di prova → grasso 15,8 % (come openScale)');
    ok(sw.eval('etaMetabolica(31,"F",15.8)') === 28 && sw.eval('etaMetabolica(31,"M",15.8)') === 29, 'età metabolica: donna 31 anni al 15,8 % → 28; uomo → 29');
    ok(sw.eval('wla25(180,72.4,[0,0,0,0,0,0,0,0,0,0])') === null && sw.eval('wla25(0,72.4,' + JSON.stringify(IMP) + ')') === null, 'WLA25: impedenze non valide (maniglie non tenute) o altezza mancante → niente composizione'); }
  ok(sw.eval('bilChkOk(' + JSON.stringify(P1) + ')') === true && sw.eval('bilChkOk(' + JSON.stringify(P1.slice(0, 19).concat([(P1[19] + 1) & 0x1F])) + ')') === false,
     'messaggi: controllo di somma (5 bit bassi della somma dei byte 3–18)');
  ok(JSON.stringify(sw.eval('JSON.stringify(bilImpedenze(' + JSON.stringify(P1) + ',' + JSON.stringify(P2) + '))')) === JSON.stringify(JSON.stringify(IMP)),
     'messaggi: le 10 impedenze dalle due parti del risultato, in decimi di ohm');

  /* pagina Bilancia: ricerca, collegamento, peso in diretta, risultato */
  sd.getElementById('vai-bil').click(); await settle(50);
  ok(sd.getElementById('bil').hidden === false && /Cliente Prova/.test(sd.getElementById('bil-chi').textContent) && /180 cm/.test(sd.getElementById('bil-chi').textContent),
     'pagina Bilancia: dice per chi è la pesata (nome, altezza, età)');
  ok(B.cercato === 1 && B.filtro({ id: 'X', nome: 'HEALTHKEEP' }) === true && B.filtro({ id: 'Y', nome: 'Mi Band 7' }) === false,
     'ricerca: la prima volta riconosce la bilancia dal nome, non altri dispositivi');
  B.trovato({ id: 'AA:BB:CC:DD:EE:FF', nome: 'HEALTHKEEP' }); await settle(30);
  ok(B.collegati[0] === 'AA:BB:CC:DD:EE:FF' && sw.localStorage.getItem('tms-bilancia-id') === 'AA:BB:CC:DD:EE:FF', 'collegamento: la bilancia trovata viene ricordata');
  ok(sw.eval('bilIdNoto()') === 'AA:BB:CC:DD:EE:FF', 'ricerca successiva: per indirizzo (la bilancia ricordata)');
  dati('ffb3', A1); await settle(10);
  { const a = B.scritti[0] || ['', []];
    ok(a[0] === 'ffb1' && a[1][3] === 0xB0 && a[1][4] === 0x00 && a[1][1] === 0x03 && sw.eval('bilChkOk(' + JSON.stringify(a[1]) + ')'), 'messaggio informativo A1: confermato con B0 (sul canale di scrittura FFB1)'); }
  dati('ffb3', P1); dati('ffb3', P2); await settle(30);
  ok(sw.eval('PESATE.length') === 0, 'un risultato arrivato prima del peso in diretta (ripetuto al collegamento) NON diventa una pesata');
  dati('ffb2', A2(1, 1, 35000)); dati('ffb2', A2(2, 1, 72400)); await settle(10);
  ok(/72,4/.test(sd.getElementById('bil-peso').textContent) && /Peso in misura/.test(sd.getElementById('bil-stato').textContent), 'peso in diretta: 72,4 kg mentre si misura');
  dati('ffb2', A2(3, 3, 72400)); await settle(10);
  ok(/maniglie/.test(sd.getElementById('bil-stato').textContent), 'peso fermo: chiede di tenere le maniglie mentre misura la composizione');
  dati('ffb2', fr(4, 0x07, 0, 0xA2, [1, 0x19].concat(u24(99000))).map((x, i) => i === 19 ? (x + 3) & 0x1F : x)); await settle(10);
  ok(/72,4/.test(sd.getElementById('bil-peso').textContent), 'un messaggio col controllo di somma sbagliato viene ignorato');
  dati('ffb3', P1); dati('ffb3', P2); await settle(60);
  { const salvata = JSON.parse(sw.eval('JSON.stringify(PESATE[0]||null)'));
    ok(salvata && salvata.peso === 72.4 && JSON.stringify(salvata.imp) === JSON.stringify(IMP) && salvata.altezza > 100 && salvata.eta > 10 && !('grasso' in salvata) && !('bmr' in salvata) && !('bmi' in salvata),
       'regola dei dati grezzi: della pesata si salvano peso, impedenze e il contesto (altezza, età, sesso), la composizione no');
    const p = JSON.parse(sw.eval('(function(p){ return JSON.stringify(Object.assign({}, p, {grasso:p.grasso, eta_met:p.eta_met, muscolo:p.muscolo, acqua:p.acqua, bmr:p.bmr, ossa:p.ossa, proteine:p.proteine, bmi:p.bmi})); })(PESATE[0])'));
    ok(p && p.peso === 72.4 && p.grasso === 15.8 && p.eta_met === 28 && JSON.stringify(p.imp) === JSON.stringify(IMP) && /^\d{4}-\d{2}-\d{2}$/.test(p.data) && /^\d{2}:\d{2}:\d{2}$/.test(p.ora) && p.id === p.data + 'T' + p.ora + '|72.4',
       'risultato: pesata salvata con peso, composizione (grasso 15,8 %, età metabolica 28), impedenze grezze, data e ora');
    ok(p && p.muscolo > 40 && p.acqua > 40 && p.bmr > 1000 && p.ossa > 2 && p.proteine > 10 && p.bmi > 20, 'risultato: anche muscolo, acqua, metabolismo, ossa, proteine e BMI'); }
  { const ack = B.scritti.find(x => x[1][3] === 0xB0 && x[1][4] === 0x05);
    ok(!!ack && ack[1][0] === 1, 'risultato confermato alla bilancia (B0 col suo numero di messaggio, il nostro contatore va avanti)'); }
  ok(/Pesata salvata/.test(sd.getElementById('bil-stato').textContent) && sd.querySelectorAll('#bil-lista .bil-row').length === 1 && /15,8/.test(sd.getElementById('bil-ris').textContent),
     'pagina: «Pesata salvata», ultima pesata coi valori e l\'elenco');
  dati('ffb3', P1); dati('ffb3', P2); dati('ffb2', A2(5, 3, 72400)); await settle(40);
  ok(sw.eval('PESATE.length') === 1 && /Pesata salvata/.test(sd.getElementById('bil-stato').textContent), 'la bilancia che ripete il risultato non crea doppioni (e il messaggio resta)');
  ok(JSON.parse(sw.localStorage.getItem('tms-pesate-prova') || '[]').length === 1, 'pesata salvata sul telefono, nella memoria del profilo');
  ok(/1 pesata questa settimana/.test(sd.getElementById('meta-bil').textContent), 'menu: «1 pesata questa settimana»');
  /* il file per il coach porta le pesate; «Manda solo le pesate» = rientro senza esercizi */
  const soloPes = { pesate: JSON.parse(sw.eval('JSON.stringify(PESATE)')) };
  ok(soloPes.pesate.length === 1 && !sd.getElementById('bil-invia'), 'pesata salvata sul telefono, niente più «📤 Manda solo le pesate» (vanno da sole al PC collegato)');
  /* composizione recuperata: scheda senza altezza → solo peso e misure grezze; poi arriva la scheda giusta */
  { const r = JSON.parse(sw.eval('(function(){ var c=SCHEDA.corpo; SCHEDA.corpo=null; var p=pesComponi({peso:72.4, imp:' + JSON.stringify(IMP) + '}); var a=JSON.stringify(p); SCHEDA.corpo=c; pesComponi(p); return JSON.stringify([JSON.parse(a), p]); })()'));
    ok(!('grasso' in r[0]) && r[1].grasso === undefined && sw.eval('(function(){ var p={peso:72.4, imp:' + JSON.stringify(IMP) + '}; pesComponi(p); return p.grasso; })()') === 15.8,
       'senza altezza ed età si tiene la pesata grezza; con la scheda giusta la composizione si calcola (in memoria)'); }
  /* togliere una pesata: conferma sulla riga, niente finestre di sistema */
  sd.querySelector('#bil-lista [data-pesx]').click(); await settle(10);
  ok(sd.querySelector('#bil-lista [data-pesok]') !== null && sw.eval('PESATE.length') === 1, '🗑: chiede conferma sulla riga');
  sd.querySelector('#bil-lista [data-pesno]').click(); await settle(10);
  ok(sd.querySelector('#bil-lista [data-pesok]') === null && sw.eval('PESATE.length') === 1, '🗑 → «No»: la pesata resta');
  /* uscendo dalla pagina il Bluetooth si ferma */
  sd.getElementById('barra-ind').click(); await settle(30);
  ok(sd.getElementById('menu').hidden === false && B.staccati >= 1 && sw.eval('BIL.attivo') === false, 'uscendo dalla pagina Bilancia il collegamento si chiude');
  sw.close();

  /* andata e ritorno: le pesate del telefono entrano nel TMS sul PC (media nello Storico misure) */
  { const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
    await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'prova', nome: 'Cliente Prova', creato: '2026-01-01' }], active: 'prova' }));
    await fsmem.writeFile('TMS_Dati/prova/scheda.json', J({ settimanale: [], mensile: [] }));
    await fsmem.writeFile('TMS_Dati/prova/storico.json', '[]');
    await fsmem.writeFile('TMS_Dati/prova/corpo.json', J({ dati_utente: { nome: 'Cliente Prova', sesso: 'F', altezza: 180, livello_attivita: 1.4 }, storico_io: [] }));
    await fsmem.writeFile('TMS_Dati/prova/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
    const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
    await settleConnect(dom, fsmem); await settle(300);
    const w = dom.window; w.alert = () => {}; w.confirm = () => true;
    await w.eval('importaPesate(' + J(soloPes.pesate) + ')'); await settle(150);
    const p0 = soloPes.pesate[0], code = w.eval('settimanaPesata(' + J(p0) + ')');
    const riga = JSON.parse(w.eval('(function(r){ if(!r) return "null"; var o={}; ["scheda","pesate","n_pesate","peso","massa_grassa","acqua","metab_basale","bmi","metabolismo","massa_magra","massa_muscolare","massa_ossea","grasso_viscerale","livello"].forEach(function(k){ if(r[k]!==undefined) o[k]=r[k]; }); return JSON.stringify(o); })(DOC.storico_io.find(function(r){return +r.scheda===' + code + ';}))'));
    const bmrPC = w.eval('DOC.pesate[0].bmr');
    ok(riga && riga.pesate === 1 && riga.n_pesate === 1 && riga.peso === 72.4 && riga.massa_grassa === 0.158 && bmrPC > 1000 && riga.metab_basale === bmrPC && Math.abs(riga.metabolismo - bmrPC * 1.4) < 1e-6,
       'andata e ritorno: dalla pesata grezza del telefono il PC ricalcola la composizione (grasso 15,8 % come il telefono) e la media della settimana nello Storico misure');
    ok(w.eval('DOC.pesate[0].imp.length') === 10 && errors.length === 0, 'andata e ritorno: le impedenze grezze arrivano intatte, nessun errore');
    dom.window.close(); }
}

console.log('--- T12b: fascia cardio nell\'app del telefono (PWA + fascia finta, profilo Bluetooth Heart Rate 0x180D) ---');
{
  /* misure 0x2A37 COSTRUITE qui secondo la specifica Bluetooth SIG (flags, battito u8/u16, energia, RR in 1/1024 s) */
  const PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const J = o => JSON.stringify(o);
  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.1.41', modificabile: false, rpe: true,
    profilo: { slug: 'prova', nome: 'Cliente Prova' }, esportata: '2026-11-26', corpo: { altezza: 180, sesso: 'M', eta: 40, fcMax: 0, fcRiposo: 55 },
    righe: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 80, rest: '2:00', rir: null, test: false, note: '', video: '' }],
    riscaldamento: [], ultima: {}, video: {}, dieta: null };
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang','it'); win.localStorage.setItem('tms-scheda-corrente', JSON.stringify(scheda)); win.scrollTo = () => {};
      const B = win.__ble = { collegati: [], staccati: [], cercato: 0, rifiuta: false };
      win.tmsBLE = { prepara: async () => ({ ok: true }),
        cerca: async (filtro, trovato) => { B.cercato++; B.filtro = filtro; B.trovato = trovato; },
        fermaRicerca: async () => {},
        collega: async (id, cb, opz) => { B.collegati.push([id, opz]);
          if (B.rifiuta) { const e = new Error('Insufficient authentication'); e.motivo = 'notifiche'; throw e; }
          if (opz && opz.servizio === '180d') B.cb = cb; else B.cbBil = cb; },
        scrivi: async () => {}, stacca: async id => { B.staccati.push(id); } }; } });
  await settle(300);
  const sw = sub.window, sd = sub.window.document, B = sw.__ble;
  const dec = b => JSON.parse(sw.eval('JSON.stringify(fcDecodifica(' + J(b) + '))'));
  /* decodifica della misura */
  { const a = dec([0x00, 72]), b = dec([0x01, 0x9A, 0x00]), c = dec([0x16, 80, 0x00, 0x04, 0x00, 0x03]), e = dec([0x19, 0x64, 0x00, 0x10, 0x00, 0x00, 0x04]);
    ok(a.bpm === 72 && a.contatto === null && a.rr.length === 0 && a.energia === null, 'fascia: battito su 1 byte, senza contatto né RR');
    ok(b.bpm === 154, 'fascia: battito su 2 byte (flag bit0), little-endian');
    ok(c.bpm === 80 && c.contatto === true && J(c.rr) === '[1000,750]', 'fascia: contatto rilevato e due intervalli RR (1024 → 1000 ms, 768 → 750 ms)');
    ok(e.bpm === 100 && e.energia === 16 && J(e.rr) === '[1000]', 'fascia: battito u16 + energia spesa + RR: i campi si leggono nell\'ordine giusto');
    ok(dec([0x04, 0]).contatto === false && dec([]) === null && dec([0x01, 5]) === null, 'fascia: contatto assente (supportato ma non rilevato); misure troppo corte scartate'); }
  ok(!sd.getElementById('vai-fc') && /Allenamento/.test(sd.getElementById('vai-scheda').textContent), 'menu: una voce sola, «Allenamento» (palestra e cardio stanno dentro)');
  ok(J(JSON.parse(sw.eval('JSON.stringify(fcMaxScheda())'))) === J({ v: 180, da: 'eta' }), 'zone: senza FC max nel Profilo si stima dall\'età (208 − 0,7 × 40 = 180), come il TMS');
  /* Allenamento: Palestra (i giorni) o Cardio (gli sport) */
  sd.getElementById('vai-scheda').click(); await settle(20);
  ok(sd.getElementById('home-fasi').querySelectorAll('[data-hf]').length === 2 && sd.getElementById('home-p').hidden === false && sd.getElementById('home-c').hidden === true &&
     sd.getElementById('barra-titolo').textContent === 'Allenamento', 'Allenamento: si apre su «Palestra» (i giorni), con la linguetta «Cardio»');
  sd.querySelector('#home-fasi [data-hf="c"]').click(); await settle(10);
  ok(sd.getElementById('home-c').hidden === false && sd.getElementById('home-p').hidden === true && sd.querySelectorAll('#home-sport [data-fcvai]').length === 10 && sd.querySelector('#home-sport .day-card') !== null &&
     /All’aperto · Tapis roulant · Pista · Trail/.test(sd.querySelector('#home-sport [data-fcvai="Corsa"]').textContent) && /Cyclette/.test(sd.querySelector('#home-sport [data-fcvai="Bici"]').textContent),
     'Cardio: le discipline (10), con le stesse schede dei giorni e sotto le loro sottocategorie');
  /* pagina Cardio: senza fascia ricordata non cerca da sola, rimanda alle Impostazioni */
  sd.querySelector('#home-sport [data-fcvai="Corsa"]').click(); await settle(50);
  ok(sd.getElementById('fc').hidden === false && sd.getElementById('barra-titolo').textContent === 'Cardio' && /Cliente Prova/.test(sd.getElementById('fc-chi').textContent) && /180 bpm/.test(sd.getElementById('fc-chi').textContent),
     'pagina Cardio: di chi è il battito e la FC max usata per le zone');
  ok(B.cercato === 0 && /Nessuna fascia collegata/.test(sd.getElementById('fc-conn').textContent) && sd.getElementById('fc-collega') !== null, 'senza fascia: «Nessuna fascia collegata» e «Collega la fascia»');
  ok(sd.querySelectorAll('#fc-var [data-fcvar]').length === 4 && /All’aperto/.test(sd.querySelector('#fc-var .on').textContent) && !/Nuoto|Cyclette/.test(sd.getElementById('fc-card').textContent) &&
     sd.getElementById('sed-zona').hidden === false && sd.getElementById('fc-avvia') !== null && /Corsa · All’aperto/.test(sd.getElementById('sed-zona').textContent) &&
     sd.querySelectorAll('#fc-fasi [data-ff]').length === 2 && sd.getElementById('fc-gps').textContent.indexOf('Percorso') >= 0,
     'aperta una disciplina si sceglie solo fra le SUE sottocategorie; «Avvia» nella fascia scura in alto come in Palestra; linguette «Attività | Le tue sedute»; all’aperto c’è il riquadro del percorso');
  /* la fascia si sceglie nelle Impostazioni */
  sd.getElementById('fc-collega').click(); await settle(50);
  ok(sd.getElementById('col').hidden === false && sd.getElementById('fc-imp').hidden === false && B.cercato === 1, '«Collega la fascia» porta alle Impostazioni e cerca');
  ok(B.filtro({ id: 'A', nome: 'Polar H10 1234', servizi: [] }) && B.filtro({ id: 'B', nome: '', servizi: ['180d'] }) &&
     B.filtro({ id: 'C', nome: 'Amazfit Helio Strap', servizi: [] }) && !B.filtro({ id: 'D', nome: 'Mi Band 7', servizi: ['fee0'] }),
     'ricerca: fasce col servizio 0x180D o col nome di una fascia nota (anche l\'Helio Strap), non altri dispositivi');
  B.trovato({ id: 'AA:BB:CC:00:00:01', nome: 'Polar H10 1234', servizi: ['180d'] }); await settle(20);
  ok(sd.querySelectorAll('#fc-trovati [data-fcd]').length === 1 && /Polar H10/.test(sd.getElementById('fc-trovati').textContent) && sd.getElementById('col').contains(sd.getElementById('fc-trovati')),
     'Impostazioni: la fascia trovata compare nell\'elenco da toccare');
  sd.querySelector('#fc-trovati [data-fcd]').click(); await settle(30);
  ok(B.collegati.length === 1 && B.collegati[0][0] === 'AA:BB:CC:00:00:01' && J(B.collegati[0][1]) === J({ servizio: '180d', notifiche: ['2a37'] }),
     'collegamento: servizio 0x180D, notifiche della misura 0x2A37 (trasporto generico)');
  ok(sw.localStorage.getItem('tms-fascia-id') === 'AA:BB:CC:00:00:01' && /aspetto il battito/.test(sd.getElementById('fc-stato').textContent), 'collegamento: la fascia viene ricordata, si aspetta il battito');
  sd.getElementById('barra-ind').click(); await settle(30); sw.eval('fcApri()'); await settle(30);
  ok(sd.getElementById('fc').hidden === false && B.collegati.length === 1 && !sd.getElementById('fc-collega'), 'tornando alla pagina Cardio la fascia resta collegata');
  /* battito e zone */
  B.cb.onDati('2a37', [0x16, 140, 0x00, 0x04]); await settle(10);
  ok(/^140/.test(sd.getElementById('fc-bpm').textContent) && sd.getElementById('fc-bpm').classList.contains('z3') && /Zona 3/.test(sd.getElementById('fc-zona').textContent) && /78 %/.test(sd.getElementById('fc-zona').textContent),
     'battito in diretta: 140 bpm = 78 % della FC max → zona 3 (moderata)');
  ok(sd.querySelectorAll('#fc-zone i.on').length === 1 && sd.querySelector('#fc-zone i.on').classList.contains('z3'), 'zone: la barra delle 5 zone accende la terza');
  ok(/140/.test((sd.getElementById('sed-fc') || {}).textContent || '') && sd.getElementById('fc-chip').hidden === true, 'fascia scura in alto: il battito, come nella seduta coi pesi');
  B.cb.onDati('2a37', [0x04, 0]); await settle(10);
  ok(/contatto con la pelle/.test(sd.getElementById('fc-conn').textContent) && sd.getElementById('fc-bpm').textContent === '—', 'contatto assente: lo dice e non mostra un battito finto');
  sw.eval('FC.contatto=null; FC.ultimoBuono=Date.now()-20000; FC.dalCollegamento=Date.now()-20000; fcTic();');
  ok(/il battito non arriva/.test(sd.getElementById('fc-stato').textContent) && /Heart Rate Push/.test(sd.getElementById('fc-sotto').textContent),
     'battito che non arriva (15 s): lo dice in parole chiare e rimanda a «Heart Rate Push» o alla chiave del bracciale');
  B.cb.onDati('2a37', [0x00, 0]); await settle(10);
  ok(sw.eval('FC.bpm') === null && sd.getElementById('fc-bpm').textContent === '—' && /il battito non arriva/.test(sd.getElementById('fc-stato').textContent),
     'un battito 0 (bracciale che non condivide) non conta come battito: resta «il battito non arriva»');
  B.cb.onDati('2a37', [0x00, 130]); await settle(10);
  ok(/Collegata a «Polar H10 1234»/.test(sd.getElementById('fc-conn').textContent) && /^130/.test(sd.getElementById('fc-bpm').textContent), 'il battito torna: «Collegata», 130 bpm');
  sd.getElementById('barra-ind').click(); await settle(20);
  ok(sd.getElementById('home').hidden === false && sd.getElementById('home-c').hidden === false && sd.getElementById('fc-chip').hidden === false, 'indietro dalla pagina Cardio: si torna ad Allenamento, sulla linguetta Cardio (battito nella barra)');
  sd.querySelector('#home-sport [data-fcvai="Nuoto"]').click(); await settle(20);
  ok(sd.getElementById('fc').hidden === false && sd.querySelectorAll('#fc-var [data-fcvar]').length === 2 && /Piscina/.test(sd.querySelector('#fc-var .on').textContent) && /Acque libere/.test(sd.getElementById('fc-var').textContent),
     'la disciplina toccata in Allenamento è quella della pagina Cardio, con solo le sue sottocategorie (Nuoto: Piscina, Acque libere)');
  /* registrazione: disciplina → sottocategoria → «Avvia» → campioni → «Fine» → solo la fatica → «Salva la seduta» */
  sd.getElementById('barra-ind').click(); await settle(20); sd.querySelector('#home-sport [data-fcvai="Bici"]').click(); await settle(20);
  [...sd.querySelectorAll('#fc-var [data-fcvar]')].find(b => /Cyclette/.test(b.textContent)).click(); await settle(10);
  ok(/Cyclette/.test(sd.querySelector('#fc-var .on').textContent) && J(JSON.parse(sw.localStorage.getItem('tms-fc-var'))) === J({ Bici: 3 }) && !sd.getElementById('fc-gps').textContent,
     'sottocategoria scelta: «Cyclette» (se la ricorda per la volta dopo); al chiuso niente percorso');
  sd.getElementById('fc-avvia').click(); await settle(20);
  ok(sw.eval('FC.reg.tipo') === 'Cyclette' && sw.eval('FC.reg.disc') === 'Bici' && sw.eval('FC.reg.variante') === 'Cyclette' && sw.eval('FC.reg.gps') === null &&
     sd.getElementById('fc-fine') !== null && /Bici · Cyclette · in corso/.test(sd.getElementById('sed-zona').textContent) && /registrazione in corso/.test(sd.getElementById('fc-card').textContent),
     'Avvia: parte con la disciplina e la sottocategoria (al PC va lo sport del TMS «Cyclette»); tempo e «Fine» nella fascia in alto');
  ok(JSON.parse(sw.localStorage.getItem('tms-fc-bozza-prova') || '{}').reg, 'registrazione: la bozza si salva subito sul telefono (un\'app chiusa non la perde)');
  sw.eval('FC.reg.inizio=Date.now()-125000; for(var k=0;k<25;k++) fcCampione(FC.reg.inizio+k*5000+1000, 120+k);');
  sd.getElementById('fc-fine').click(); await settle(20);
  { const c = JSON.parse(sw.eval('JSON.stringify(FC.chiudi)'));
    ok(c && c.durataSec >= 125 && c.durataSec < 130 && c.fcMedia === 132 && c.fcPicco === 144 && c.fc.length === 25 && c.passo === 5 && c.dispositivo === 'Polar H10 1234' && c.tipo === 'Cyclette' && c.disc === 'Bici',
       'Fine: durata, FC media (132), picco (144), traccia ogni 5 secondi, disciplina e sottocategoria'); }
  ok(sd.querySelectorAll('#sed-zona [data-fcrpe]').length === 10 && sd.getElementById('fc-salva') !== null && /Fatica \(RPE\)/.test(sd.getElementById('sed-zona').textContent) && /da salvare/.test(sd.getElementById('fc-card').textContent),
     'Fine: come la seduta coi pesi, nella fascia in alto la durata e la fatica (RPE 1–10), poi «Salva la seduta»');
  ok(sd.getElementById('fc-km') !== null && /Distanza dal display/.test(sd.getElementById('sed-zona').textContent) && !/km o metri/.test(sd.getElementById('sed-zona').textContent) && /Durata 2:0\d/.test(sd.getElementById('sed-zona').textContent.replace(/\s+/g, ' ')),
     'Fine al chiuso (cyclette, senza GPS): la durata al secondo e il campo facoltativo «Distanza dal display» in km');
  sd.querySelector('#sed-zona [data-fcrpe="6"]').click(); await settle(10);
  sd.getElementById('fc-salva').click(); await settle(30);
  { const s = JSON.parse(sw.eval('(function(s){ return JSON.stringify({tipo:s.tipo, disc:s.disc, variante:s.variante, durata:s.durata, rpe:s.rpe, fcMedia:s.fcMedia, fcPicco:s.fcPicco, fc:s.fc, fcPasso:s.fcPasso, id:s.id, data:s.data, ora:s.ora, distanza:s.distanza, quota:s.quota, tempoMov:s.tempoMov, parziali:s.parziali, percorso:s.percorso, grezzo:s.grezzo, inizio:s.inizio}); })(SEDUTE_FC[0])'));
    const salvata = JSON.parse(sw.localStorage.getItem('tms-fc-sedute-prova') || '[]')[0] || {}, gr = JSON.parse(sw.localStorage.getItem('tms-fc-g-prova|' + s.id) || 'null');
    ok(salvata.grezzo === 1 && salvata.inizio > 0 && !('fcMedia' in salvata) && !('fcPicco' in salvata) && !('fc' in salvata) && gr && typeof gr.hr === 'string' && gr.hr.length > 100 &&
       salvata.durataSec >= 125 && salvata.durataSec < 130 && salvata.durata === 2 && !('distanzaScritta' in salvata),
       'Salva (regola dei dati grezzi): nella memoria del telefono il battito al secondo nella sua voce, nessuna FC media, picco o traccia calcolata; i minuti e i secondi del cronometro, niente distanza se non scritta');
    ok(s && s.tipo === 'Cyclette' && s.disc === 'Bici' && s.variante === 'Cyclette' && s.durata === 2 && s.rpe === 6 && s.fcMedia === 132 && s.fcPicco === 144 && s.fc.length === 25 && s.fcPasso === 5 && s.id === s.data + 'T' + s.ora + '|fc' && s.distanza === undefined,
       'Salva: la seduta resta sul telefono (sport, disciplina, sottocategoria, minuti, RPE, FC media e picco, traccia; al chiuso niente distanza)'); }
  ok(JSON.parse(sw.localStorage.getItem('tms-fc-sedute-prova') || '[]').length === 1 && sw.localStorage.getItem('tms-fc-bozza-prova') === null && sd.querySelectorAll('#fc-lista .bil-row').length === 1,
     'Salva: memoria del profilo, bozza tolta, la seduta nell\'elenco («Le tue sedute»)');
  ok(/1 seduta questa settimana/.test(sd.querySelector('#home-sport [data-fcvai="Bici"]').textContent), 'Allenamento › Cardio: sotto la disciplina le sedute della settimana');
  /* annulla registrazione: avviata per sbaglio, con conferma, niente salvato */
  sd.getElementById('fc-avvia').click(); await settle(10);
  sd.getElementById('fc-annulla-s').click(); await settle(10);
  ok(/Non si salva niente/.test(sd.getElementById('sed-zona').textContent) && sd.getElementById('fc-annulla-si') !== null && !sd.getElementById('fc-fine'), '«annulla registrazione» chiede conferma');
  sd.getElementById('fc-annulla-no').click(); await settle(10);
  ok(sw.eval('!!FC.reg') && sd.getElementById('fc-fine') !== null, '«No»: la registrazione continua');
  sd.getElementById('fc-annulla-s').click(); await settle(10); sd.getElementById('fc-annulla-si').click(); await settle(20);
  ok(sw.eval('FC.reg') === null && sw.eval('FC.chiudi') === null && sw.eval('SEDUTE_FC.length') === 1 && sw.localStorage.getItem('tms-fc-bozza-prova') === null && sd.getElementById('fc-avvia') !== null,
     'registrazione annullata: niente seduta, bozza tolta, si torna ad «Avvia»');
  /* butta via (dopo la «Fine») */
  sd.getElementById('fc-avvia').click(); await settle(10); sd.getElementById('fc-fine').click(); await settle(10);
  sd.getElementById('fc-scarta').click(); await settle(10);
  ok(sd.getElementById('fc-scarta-si') !== null && sw.eval('!!FC.chiudi'), 'Butta via: chiede conferma nella fascia in alto');
  sd.getElementById('fc-scarta-si').click(); await settle(20);
  ok(sw.eval('FC.chiudi') === null && sw.eval('SEDUTE_FC.length') === 1 && sd.getElementById('fc-avvia') !== null, 'Butta via: la registrazione sparisce, le sedute salvate restano');
  /* registrazione interrotta (app chiusa a metà): alla riapertura diventa una seduta da chiudere */
  sw.localStorage.setItem('tms-fc-bozza-prova', J({ reg: { inizio: Date.parse('2026-11-25T18:00:00'), ultimo: Date.parse('2026-11-25T18:01:00'), picco: 110, secchi: { 0: [200, 2], 1: [110, 1] }, tipo: 'Nuoto' }, nome: 'Polar' }));
  await sw.eval('fcCarica()'); await settle(20);
  { const c = JSON.parse(sw.eval('JSON.stringify(FC.chiudi)'));
    ok(c && c.data === '2026-11-25' && c.durataSec === 60 && c.fcMedia === 105 && c.fcPicco === 110 && c.tipo === 'Nuoto' && /finita/.test(sd.getElementById('sed-zona').textContent) && /^Nuoto/.test(sd.querySelector('#fc-card .ex-nm').textContent),
       'registrazione interrotta: alla riapertura si chiude come una seduta finita (niente battito perso, lo sport resta, anche di una versione di prima)'); }
  await sw.eval('fcScartaSeduta()');
  /* fuori dalla pagina resta collegata; in secondo piano si stacca e poi si ricollega */
  sd.getElementById('barra-ind').click(); await settle(30);
  ok(sd.getElementById('home').hidden === false && B.staccati.length === 0 && sd.getElementById('fc-chip').hidden === false, 'uscendo dalla pagina la fascia resta collegata (battito nella barra)');
  sd.getElementById('barra-ind').click(); await settle(20);
  /* la bilancia usa lo stesso trasporto con i suoi parametri, e la fascia non si stacca */
  sd.getElementById('vai-bil').click(); await settle(30);
  B.trovato({ id: '80:F4:16:00:00:01', nome: 'HEALTHKEEP' }); await settle(30);
  { const ul = B.collegati[B.collegati.length - 1];
    ok(ul[0] === '80:F4:16:00:00:01' && J(ul[1]) === J({ servizio: 'ffb0', notifiche: ['ffb2', 'ffb3'] }) && B.staccati.indexOf('AA:BB:CC:00:00:01') < 0,
       'bilancia: stesso trasporto coi parametri suoi (FFB0, FFB2, FFB3); la fascia resta collegata'); }
  sd.getElementById('barra-ind').click(); await settle(30);
  sw.eval('fcVisibilita(true)');
  ok(B.staccati.indexOf('AA:BB:CC:00:00:01') >= 0 && sw.eval('FC.riprendi') === true && sd.getElementById('fc-chip').hidden === true, 'app in secondo piano (senza registrare): la fascia si stacca');
  const prima = B.cercato; sw.eval('fcVisibilita(false)'); await settle(30);
  ok(B.cercato === prima + 1 && B.filtro({ id: 'AA:BB:CC:00:00:01', nome: '' }) && !B.filtro({ id: 'X', nome: 'Polar H9', servizi: ['180d'] }), 'app di nuovo davanti: la cerca per indirizzo e si ricollega');
  B.trovato({ id: 'AA:BB:CC:00:00:01', nome: '' }); await settle(30);
  ok(sw.eval('FC.id') === 'AA:BB:CC:00:00:01', 'ricollegata da sola alla fascia ricordata');
  /* aprendo la pagina Cardio la fascia ricordata si ricollega da sola */
  sw.eval('fcScollega()'); const prima2 = B.cercato;
  sw.eval('fcApri()'); await settle(40);
  ok(B.cercato === prima2 + 1, 'pagina Cardio: la fascia ricordata si cerca da sola');
  /* una fascia (o un bracciale) che rifiuta le notifiche senza abbinamento */
  sw.eval('fcScollega()'); B.rifiuta = true;
  sw.eval('colApri(); fcAvvia();'); await settle(40);
  B.trovato({ id: 'AA:BB:CC:00:00:01', nome: '' }); await settle(40);
  ok(/non lascia leggere il battito/.test(sd.getElementById('fc-stato').textContent) && /Heart Rate Push/.test(sd.getElementById('fc-stato').textContent) && sd.getElementById('fc-riprova').hidden === false,
     'fascia che rifiuta le notifiche: lo dice (Heart Rate Push, chiave del bracciale) e offre «Riprova»');
  /* niente doppioni: con una registrazione cardio in corso (anche senza fascia) il giorno della scheda non avvia la seduta coi pesi */
  sw.eval('fcRegistra()'); await settle(10);
  ok(sw.eval('!!FC.reg'), 'la registrazione cardio parte anche senza fascia (registra il tempo)');
  sw.eval('navEntra(); mostra("home");'); await settle(10);
  ok(sd.getElementById('sed-zona').hidden === false && /in corso/.test(sd.getElementById('sed-zona').textContent) && sd.getElementById('sed-torna'),
     'registrazione cardio in corso: fuori dalla sua pagina i dettagli restano in alto, col tasto «Torna all' + B + 'allenamento»');
  { let msg = ''; sw.alert = m => { msg = String(m); };
    sd.querySelector('[data-go="0"]').click(); await settle(30);
    ok(sw.eval('SED.s') === null && /allenamento in corso/.test(msg) && sd.getElementById('fc').hidden === false,
       'registrazione cardio in corso: un giorno dei pesi NON si apre (un allenamento alla volta), l' + B + 'avviso lo dice e si torna alla registrazione'); }
  await sw.eval('fcAnnullaReg()');
  /* GPS DELLE ATTIVITÀ ALL'APERTO (1.9.0): il servizio Android finto passa le posizioni di una corsa (3,3 km in linea, 30 m di
     salita misurata col barometro, un punto impreciso e un salto impossibile); la pagina fa distanza, dislivello, parziali, percorso */
  { const punti = [], avvii = [];
    sw.tmsSeduta = { avvia: async o => { avvii.push(o); }, ferma: async () => {}, pip: async () => ({}), campioni: async () => ({ campioni: [] }), batteria: async () => ({ esclusa: true }),
      permessoPosizione: async () => ({ concesso: true, acceso: true, barometro: true }),
      posizioni: async o => ({ punti: punti.filter(p => p[0] > o.da), concesso: true, acceso: true, barometro: true, gps: true }) };
    sw.eval('navEntra(); mostra("home");'); await settle(10); sd.querySelector('#home-fasi [data-hf="c"]').click(); await settle(10);
    sd.querySelector('#home-sport [data-fcvai="Corsa"]').click(); await settle(20);
    sd.getElementById('fc-avvia').click(); await settle(40);
    ok(sw.eval('!!(FC.reg && FC.reg.gps)') && avvii.length && avvii[avvii.length - 1].gps === true && /Distanza/.test(sd.getElementById('fc-card').textContent) && /Passo/.test(sd.getElementById('fc-card').textContent),
       'Corsa all’aperto: chiede il permesso della posizione, il servizio Android parte col GPS; la scheda mostra distanza, passo, dislivello, tempo in movimento');
    const t0 = sw.eval('FC.reg.inizio'), pr = h => 1013.25 * Math.pow(1 - h / 44330, 5.255);
    for (let i = 0; i < 1100; i++) { const h = Math.min(30, i * 0.05); punti.push([t0 + 1000 * (i + 1), 43.4 + i * 3 / 111195, 11.88, 300 + h + (i % 7), i < 5 ? 60 : 5, 3, pr(h)]); }
    punti.splice(700, 0, [t0 + 700500, 43.5, 11.88, 300, 5, 3, pr(30)]);          /* un salto di 7 km in mezzo secondo */
    await sw.eval('gpsLeggi()'); sw.eval('fcAggiornaGps(); gpsDisegna();');
    const tr = JSON.parse(sw.eval('JSON.stringify({d:FC.reg.gps.dist, s:FC.reg.gps.salita, m:FC.reg.gps.mov, km:FC.reg.gps.km.length, baro:FC.reg.gps.baro, n:FC.reg.gps.pts.length})'));
    ok(tr.d > 3200 && tr.d < 3320 && tr.s >= 26 && tr.s <= 31 && tr.m > 1050 && tr.m <= 1100 && tr.km === 3 && tr.baro === true,
       'GPS: distanza ' + Math.round(tr.d) + ' m (punti imprecisi e salto scartati), salita ' + Math.round(tr.s) + ' m col barometro (la quota del GPS che balla non conta), ' + Math.round(tr.m) + ' s in movimento, 3 parziali');
    ok(/3,2\d km/.test(sd.getElementById('fc-d').textContent) && /\/km/.test(sd.getElementById('fc-v').textContent) && sd.querySelector('#fc-mappa svg path.fc-strada') && sd.querySelectorAll('#fc-km .bil-row').length === 3 && /barometro/.test(sd.getElementById('fc-gps-st').textContent),
       'scheda e percorso aggiornati: km, passo al km, la strada disegnata, i parziali, «GPS ok · barometro»');
    /* la MAPPA sotto il percorso: tessere di OpenStreetMap nella proiezione delle tessere, attribuzione, niente ricarica a vista uguale */
    { const im = [...sd.querySelectorAll('#fc-mappa svg .fc-tess image')];
      ok(im.length >= 4 && im.every(x => /^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/.test(x.getAttribute('href'))) && /collaboratori di OpenStreetMap/.test(sd.getElementById('fc-mappa').textContent),
         'mappa: tessere di OpenStreetMap sotto il percorso (' + im.length + ') con l’attribuzione «© collaboratori di OpenStreetMap»');
      ok(sw.eval('Math.floor(mapX(-0.1278,10)/256)') === 511 && sw.eval('Math.floor(mapY(51.5074,10)/256)') === 340 && sw.eval('Math.floor(mapY(43.4633,13)/256)') === 2995,
         'mappa: la proiezione delle tessere è quella giusta (Londra a zoom 10 = tessera 511/340)');
      ok(sw.eval('(function(){ var a=document.querySelector("#fc-mappa svg"); gpsDisegna(); return document.querySelector("#fc-mappa svg")===a; })()') === true,
         'mappa: con la stessa vista le tessere non si ricaricano (si ridisegna solo il percorso)');
      const pts = JSON.parse(sw.eval('JSON.stringify(FC.reg.gps.pts.map(function(p){ return [p[1],p[2]]; }))')), v = JSON.parse(sw.eval('JSON.stringify(mapVista(' + J(pts) + ', 320, 200, 16))'));
      const dentro = pts.every(p => { const x = sw.eval('mapX(' + p[1] + ',' + v.z + ')') - v.ox, y = sw.eval('mapY(' + p[0] + ',' + v.z + ')') - v.oy; return x >= 0 && x <= 320 && y >= 0 && y <= 200; });
      ok(dentro && v.z >= 12 && v.z <= 17, 'mappa: lo zoom (' + v.z + ') fa stare tutto il percorso nel riquadro'); }
    sd.getElementById('fc-fine').click(); await settle(30);
    sd.getElementById('fc-salva').click(); await settle(30);
    const s = JSON.parse(sw.eval('(function(s){ return JSON.stringify({tipo:s.tipo, disc:s.disc, variante:s.variante, durata:s.durata, rpe:s.rpe, fcMedia:s.fcMedia, fcPicco:s.fcPicco, fc:s.fc, fcPasso:s.fcPasso, id:s.id, data:s.data, ora:s.ora, distanza:s.distanza, quota:s.quota, tempoMov:s.tempoMov, parziali:s.parziali, percorso:s.percorso, grezzo:s.grezzo, inizio:s.inizio}); })(SEDUTE_FC[SEDUTE_FC.length-1])'));
    ok(s.tipo === 'Corsa' && s.variante === 'All’aperto' && s.distanza > 3.2 && s.distanza < 3.32 && s.quota >= 26 && s.quota <= 31 && s.tempoMov > 1050 && s.parziali.length === 3 &&
       s.percorso.length > 1 && s.percorso.length <= 400 && s.percorso.every(p => p.length === 3),
       'Salva: la seduta mostra distanza, dislivello, tempo in movimento, parziali e il percorso, calcolati dai punti GPS grezzi');
    { const salvate = JSON.parse(sw.localStorage.getItem('tms-fc-sedute-prova') || '[]'), x = salvate[salvate.length - 1] || {}, gr = JSON.parse(sw.localStorage.getItem('tms-fc-g-prova|' + s.id) || 'null');
      ok(!('distanza' in x) && !('percorso' in x) && !('parziali' in x) && x.grezzo === 1 && gr && Array.isArray(gr.fix) && gr.fix.length >= 40 && gr.fix.every(f => f.length === 7),
         'Salva (regola dei dati grezzi): in memoria TUTTI i punti GPS come sono arrivati (' + (gr ? gr.fix.length : 0) + ', anche gli scartati), nessuna distanza o percorso calcolato');
      globalThis.__corsa = { s: s, gr: gr }; }
    /* riaprendo l'app i valori si rifanno dal grezzo, uguali */
    sw.eval('SEDUTE_FC=[]'); await sw.eval('fcCarica()');
    const r = JSON.parse(sw.eval('(function(s){ return JSON.stringify({tipo:s.tipo, disc:s.disc, variante:s.variante, durata:s.durata, rpe:s.rpe, fcMedia:s.fcMedia, fcPicco:s.fcPicco, fc:s.fc, fcPasso:s.fcPasso, id:s.id, data:s.data, ora:s.ora, distanza:s.distanza, quota:s.quota, tempoMov:s.tempoMov, parziali:s.parziali, percorso:s.percorso, grezzo:s.grezzo, inizio:s.inizio}); })(SEDUTE_FC[SEDUTE_FC.length-1])'));
    ok(r.distanza === s.distanza && r.quota === s.quota && r.tempoMov === s.tempoMov && J(r.parziali) === J(s.parziali) && J(r.percorso) === J(s.percorso),
       'riaprendo l\'app distanza, dislivello, parziali e percorso si ricalcolano dal grezzo e sono gli stessi');
    ok(sw.eval('JSON.stringify(gpsSemplifica([[0,43,11,0],[1,43.0001,11,0],[2,43.0002,11,0],[3,43.0003,11.00002,0]], 2).map(function(p){return p[0];}))') === '[0,3]',
       'Douglas-Peucker: una retta resta coi due estremi');
    sw.tmsSeduta = undefined; }
  ok(['Cardio', 'Avvia', 'annulla registrazione', 'Fatica (RPE)', 'Sì, butta via', 'Zona 3', 'Collegata, ma il battito non arriva.', 'All’aperto', 'Cyclette', 'Percorso', 'Dislivello +'].every(k => sw.eval('TT.en[' + J(k) + ']')), 'cardio EN: i testi nuovi hanno la traduzione');
  sw.close();
}

console.log('--- T12c: seduta in corso nell\'app del telefono (parte aprendo il giorno, zona del battito, fine seduta) e battito della seduta sul PC ---');
{
  const PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const J = o => JSON.stringify(o);
  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.1.41', modificabile: false, rpe: true,
    profilo: { slug: 'prova', nome: 'Cliente Prova' }, esportata: '2026-11-26', corpo: { altezza: 180, sesso: 'M', eta: 40, fcMax: 0, fcRiposo: 55 },
    righe: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 80, rest: '2:00', rir: null, test: false, note: '', video: '' },
      { giorno: 'Mercoledì', esercizio: 'Panca piana con bilanciere', serie: 3, rip: 8, peso: 60, rest: '2:00', rir: null, test: false, note: '', video: '' }],
    riscaldamento: [], ultima: {}, video: {}, dieta: null };
  /* senza Bluetooth (fuori dall'APK) la seduta parte comunque, senza il riquadro del battito */
  { const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
      beforeParse(win){ win.localStorage.setItem('tms-scheda-lang','it'); win.localStorage.setItem('tms-scheda-corrente', JSON.stringify(scheda)); win.scrollTo = () => {}; } });
    await settle(300);
    const w0 = sub.window, d0 = w0.document;
    d0.getElementById('vai-scheda').click(); await settle(20); d0.querySelector('[data-go="0"]').click(); await settle(30);
    ok(w0.eval('SED.s') === null && /Inizio la seduta di oggi/.test(d0.getElementById('sed-zona').textContent), 'aprire un giorno chiede se iniziare la seduta (non parte da sola)');
    d0.getElementById('sed-inizia').click(); await settle(20);
    ok(w0.eval('!!SED.s') && d0.getElementById('sed-zona').hidden === false && !d0.getElementById('sed-fc') && /0:0\d/.test(d0.getElementById('sed-t').textContent) && d0.getElementById('sed-fine') !== null,
       'seduta: senza fascia (né Bluetooth) parte lo stesso, con il tempo e «Fine seduta»');
    sub.window.close(); }
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang','it'); win.localStorage.setItem('tms-scheda-corrente', JSON.stringify(scheda)); win.scrollTo = () => {};
      const B = win.__ble = { collegati: [], staccati: [], cercato: 0 };
      win.tmsBLE = { prepara: async () => ({ ok: true }), cerca: async (filtro, trovato) => { B.cercato++; B.filtro = filtro; B.trovato = trovato; },
        fermaRicerca: async () => {}, collega: async (id, cb, opz) => { B.collegati.push([id, opz]); B.cb = cb; }, scrivi: async () => {}, stacca: async id => { B.staccati.push(id); } }; } });
  await settle(300);
  const sw = sub.window, sd = sub.window.document, B = sw.__ble;
  ok(sd.getElementById('sed-zona').hidden === true, 'zona della seduta: al menu non c\'è');
  sd.getElementById('vai-scheda').click(); await settle(20);
  ok(sd.getElementById('sed-zona').hidden === true && sw.eval('SED.s') === null, 'nella lista dei giorni la seduta non parte ancora');
  sd.querySelector('[data-go="0"]').click(); await settle(30);
  ok(sw.eval('SED.s') === null && sd.getElementById('sed-inizia') !== null && sd.getElementById('sed-guardo') !== null, 'aprire il giorno chiede «Inizio la seduta di oggi?» con «Inizia» e «Solo guardare»');
  sd.getElementById('sed-guardo').click(); await settle(20);
  ok(sw.eval('SED.s') === null && /solo da guardare/.test(sd.getElementById('sed-zona').textContent) && sd.getElementById('sed-nuova') !== null && /Inizia la seduta/.test(sd.getElementById('sed-nuova').textContent),
     '«Solo guardare»: la scheda si consulta senza seduta, con «Inizia la seduta» nella zona in alto');
  sd.getElementById('barra-ind').click(); await settle(20); sd.querySelector('[data-go="0"]').click(); await settle(30);
  ok(sw.eval('SED.s') === null && !sd.getElementById('sed-inizia') && sd.getElementById('sed-nuova') !== null, 'rientrando nello stesso giorno (oggi) non lo richiede');
  sd.getElementById('sed-nuova').click(); await settle(20);
  const inizio = sw.eval('SED.s.inizio');
  ok(sw.eval('SED.s.giorno') === 'Lunedì' && sd.getElementById('sed-zona').hidden === false && sw.document.body.classList.contains('con-seduta'),
     'aprire il giorno avvia la seduta: la zona compare nella barra in alto');
  ok(JSON.parse(sw.localStorage.getItem('tms-seduta-prova') || '{}').inizio === inizio, 'l\'inizio della seduta è salvato sul telefono (resiste a un\'app chiusa)');
  ok(sd.getElementById('sed-fc').classList.contains('sed-no') && /nessuna fascia/.test(sd.getElementById('sed-fc').textContent) && /Collega/.test(sd.getElementById('sed-fc').textContent),
     'senza fascia collegata: «nessuna fascia» con il tasto per collegarla');
  ok(sd.getElementById('fc-chip').hidden === true, 'con la zona della seduta il battito piccolo della barra non si ripete');
  sd.getElementById('barra-ind').click(); await settle(30);
  ok(sd.getElementById('home').hidden === false && sd.getElementById('sed-zona').hidden === false && sd.getElementById('sed-torna') && /Seduta · Lunedì/.test(sd.getElementById('sed-zona').textContent) && sw.eval('SED.s.inizio') === inizio,
     'tornando ai giorni la seduta resta aperta e i suoi dettagli restano in alto (battito, tempo, «Torna all' + B + 'allenamento»)');
  sd.querySelector('[data-go="0"]').click(); await settle(30);
  ok(sw.eval('SED.s.inizio') === inizio, 'rientrando nel giorno la seduta NON riparte');
  sd.getElementById('barra-ind').click(); await settle(20);
  { let msg = ''; const alPrima = sw.alert; sw.alert = m => { msg = String(m); };
    sd.querySelector('[data-go="1"]').click(); await settle(30);
    ok(sw.eval('SED.s.giorno') === 'Lunedì' && /allenamento in corso/.test(msg) && sd.getElementById('day-0').hidden === false && sd.getElementById('day-1').hidden === true,
       'un altro giorno NON si apre finché la seduta è aperta (un allenamento alla volta): avviso e si torna a Lunedì');
    sw.alert = alPrima; }
  sd.getElementById('barra-ind').click(); await settle(20); sd.querySelector('[data-go="0"]').click(); await settle(30);
  /* la fascia: un tocco su «nessuna fascia» la cerca; collegata, il battito va da solo nella seduta */
  sd.getElementById('sed-fc').click(); await settle(30);
  ok(sd.getElementById('col').hidden === false && sd.getElementById('fc-imp').hidden === false && B.cercato === 1, 'la prima volta il tasto porta alle Impostazioni, dove si sceglie la fascia');
  B.trovato({ id: 'AA:BB:CC:00:00:01', nome: 'Polar H10 1234', servizi: ['180d'] }); await settle(20);
  sd.querySelector('#fc-trovati [data-fcd]').click(); await settle(30);
  sw.eval('fcApri()'); await settle(20);
  ok(/seduta coi pesi aperta/.test(sd.getElementById('sed-zona').textContent) && !sd.getElementById('fc-avvia'), 'pagina Cardio: con una seduta coi pesi aperta niente «Avvia» a parte, e la fascia in alto lo dice (niente doppioni)');
  sw.eval('fcRegistra()'); ok(sw.eval('FC.reg') === null, 'una registrazione cardio non parte mentre è aperta una seduta coi pesi');
  sd.getElementById('barra-ind').click(); await settle(20); sd.querySelector('[data-go="0"]').click(); await settle(30);
  B.cb.onDati('2a37', [0x00, 130]); await settle(10);
  ok(/130/.test(sd.getElementById('sed-fc').textContent) && /Zona 3/.test(sd.getElementById('sed-fc').textContent), 'zona della seduta: battito grande colorato per zona');
  sw.eval('SED.s.inizio=Date.now()-3600000; SED.s.secchi={}; SED.s.picco=0; for(var k=0;k<11;k++) sedCampione(SED.s.inizio+k*5000+1000, 120+k);');
  /* fine seduta: durata da sola, fatica da scegliere */
  sd.getElementById('sed-fine').click(); await settle(10);
  ok(/60 min/.test(sd.getElementById('sed-zona').textContent) && sd.querySelectorAll('[data-sedrpe]').length === 10, '«Fine seduta»: durata già compilata (60 min), fatica RPE da scegliere');
  sd.querySelector('[data-sedrpe="7"]').click(); await settle(10);
  sd.getElementById('sed-ok').click(); await settle(40);
  ok(sd.getElementById('min-0').value === '60' && sd.getElementById('rpe-0').value === '7' && sw.eval('SED.s') === null && sw.localStorage.getItem('tms-seduta-prova') === null,
     'seduta chiusa: durata e fatica nei campi di fine giornata (vanno al PC come sempre), seduta tolta dal telefono');
  { const f = JSON.parse(sw.eval('(function(s){ return s? JSON.stringify({giorno:s.giorno, fcMedia:s.fcMedia, fcPicco:s.fcPicco, fc:s.fc, fcPasso:s.fcPasso, dispositivo:s.dispositivo, durataSec:s.durataSec, hr:s.hr, inizio:s.inizio}) : "null"; })(SEDUTE_PESI_FC[0])'));
    ok(f && f.giorno === 'Lunedì' && f.fcMedia === 125 && f.fcPicco === 130 && f.fc.length === 11 && f.fcPasso === 5 && f.dispositivo === 'Polar H10 1234' && f.durataSec >= 3600,
       'battito della seduta: media, picco, traccia e dispositivo, legati al giorno');
    const salvata = JSON.parse(sw.eval('JSON.stringify(SEDUTE_PESI_FC[0])'));
    ok(typeof salvata.hr === 'string' && salvata.inizio > 0 && !('fcMedia' in salvata) && !('fcPicco' in salvata) && !('fc' in salvata),
       'regola dei dati grezzi: si salva il battito al secondo, FC media, picco e traccia si calcolano'); }
  ok(/seduta chiusa/.test(sd.getElementById('sed-zona').textContent) && sd.getElementById('sed-nuova') !== null && sd.getElementById('stato-0').innerHTML !== '', 'dopo la chiusura: «seduta chiusa» (e il giorno risulta completato)');
  sd.getElementById('barra-ind').click(); await settle(20); sd.querySelector('[data-go="0"]').click(); await settle(30);
  ok(sw.eval('SED.s') === null, 'un giorno già chiuso in settimana non fa ripartire la seduta da solo');
  /* seduta dimenticata aperta: dopo 3 ore senza attività si chiede di chiuderla fino all'ultima attività */
  sd.getElementById('barra-ind').click(); await settle(20); sd.querySelector('[data-go="1"]').click(); await settle(30);
  sd.getElementById('sed-inizia').click(); await settle(20);
  ok(sw.eval('SED.s.giorno') === 'Mercoledì', 'seduta del mercoledì aperta');
  sw.eval('SED.s.inizio=Date.now()-5*3600000; SED.s.ultima=Date.now()-4*3600000; sedSalva(true);');
  sd.getElementById('barra-ind').click(); await settle(20); sd.getElementById('barra-ind').click(); await settle(20);
  sw.eval('sedControlla()'); await settle(10);
  /* 02/12/2026 (pallini delle notifiche, regola R1): al menu niente riga doppia, il pallino blu su «Allenamento» e la fascia in alto */
  { const pt = sd.querySelector('#vai-scheda .macro-name [data-notif]');
    ok(sd.getElementById('menu').hidden === false && sd.getElementById('sed-avviso').textContent === '' && pt && pt.classList.contains('blu') &&
       /aperta da molte ore/.test(pt.getAttribute('aria-label')) && sd.getElementById('sed-torna') !== null,
       'seduta dimenticata: al menu il pallino blu su «Allenamento» e «Torna all\'allenamento» in alto (niente riga doppia)'); }
  sd.getElementById('sed-torna').click(); await settle(30);
  ok(sd.getElementById('day-1').hidden === false && /aperta da molte ore/.test(sd.getElementById('sed-zona').textContent) && /60 min/.test(sd.getElementById('sed-zona').textContent) && sw.eval('SED.s.inizio') < Date.now() - 4.5 * 3600000,
     'seduta dimenticata: nel giorno chiede di chiuderla con la durata fino all\'ultima attività (60 min), senza ripartire');
  sd.getElementById('sed-dim-chiudi').click(); await settle(10);
  sd.getElementById('sed-ok').click(); await settle(40);
  ok(sd.getElementById('min-1').value === '60' && sw.eval('SED.s') === null, 'seduta dimenticata chiusa con 60 minuti');
  /* l'app chiusa a metà: alla riapertura la seduta c'è ancora */
  sw.localStorage.setItem('tms-seduta-prova', J({ giorno: 'Mercoledì', settimana: 0, inizio: Date.now() - 600000, ultima: Date.now() - 60000, picco: 0, secchi: {} }));
  await sw.eval('sedCarica()');
  ok(sw.eval('SED.s && SED.s.giorno') === 'Mercoledì' && sw.eval('SED.dimenticata') === false, 'riaprendo l\'app la seduta aperta si ritrova (e non è «dimenticata» dopo 10 minuti)');
  /* annullare una seduta avviata per sbaglio: con conferma, senza salvare niente */
  sw.eval('navIndietro(); mostra("home");'); await settle(20); sd.querySelector('[data-go="1"]').click(); await settle(30);
  const nFc = sw.eval('SEDUTE_PESI_FC.length'), min1 = sd.getElementById('min-1').value;
  ok(sd.getElementById('sed-annulla-s') !== null && sd.getElementById('sed-fine') !== null && !sd.getElementById('sed-inizia'), 'seduta aperta: «annulla seduta» accanto al tempo, distinto da «Fine seduta»; rientrando niente domanda');
  sd.getElementById('sed-annulla-s').click(); await settle(10);
  ok(/Non si salva niente/.test(sd.getElementById('sed-zona').textContent) && sd.getElementById('sed-annulla-si') !== null && !sd.getElementById('sed-fine'), '«annulla seduta» chiede conferma');
  sd.getElementById('sed-annulla-no').click(); await settle(10);
  ok(sw.eval('!!SED.s') && sd.getElementById('sed-fine') !== null, '«No, continua»: la seduta resta aperta');
  sw.eval('sedCampione(SED.s.inizio+1000, 120); sedCampione(SED.s.inizio+6000, 125);');
  sd.getElementById('sed-annulla-s').click(); await settle(10); sd.getElementById('sed-annulla-si').click(); await settle(30);
  ok(sw.eval('SED.s') === null && sw.localStorage.getItem('tms-seduta-prova') === null && sw.eval('SEDUTE_PESI_FC.length') === nFc && sd.getElementById('min-1').value === min1 && sd.getElementById('rpe-1').value === '',
     'seduta annullata: niente durata, niente fatica, niente battito al PC; la traccia è buttata');
  ok(sd.getElementById('sed-nuova') !== null && !sd.getElementById('sed-inizia'), 'dopo l\'annullamento la scheda resta da guardare, con «Inizia la seduta» se serve');
  /* Impostazioni: collegamento e promemoria (nell'APK), lingua e QR; in alto solo il battito */
  ok(!sd.getElementById('barra').querySelector('#lang-btn') && !sd.getElementById('barra').querySelector('#qr-btn'), 'barra in alto: niente più lingua e QR (resta solo il battito)');
  sw.eval('navIndietro(); mostra("menu");'); await settle(20);
  ok(sd.getElementById('vai-col').hidden === false && /Impostazioni/.test(sd.getElementById('vai-col').textContent) && /lingua e QR/.test(sd.getElementById('meta-col').textContent),
     'menu: la voce «Impostazioni» c\'è sempre (fuori dall\'APK: lingua e QR)');
  sd.getElementById('vai-col').click(); await settle(20);
  ok(sd.getElementById('col').hidden === false && sd.getElementById('barra-titolo').textContent === 'Impostazioni' && sd.getElementById('col').contains(sd.getElementById('lang-btn')) &&
     sd.getElementById('lang-btn').textContent === 'English' && sd.getElementById('col-box').hidden === true, 'Impostazioni: lingua e QR; il collegamento compare solo nell\'APK');
  sd.getElementById('qr-btn').click(); await settle(10);
  ok(sd.getElementById('qrov').style.display === 'flex', 'Impostazioni: il QR apre il pannello di sempre');
  sw.close();

  /* sul PC: battito della seduta nella scheda della settimana, poi con «Salva nello Storico» nello Storico; mai nel carico né nel Cardio */
  { const fsmem = makeTmsFS();
    await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'prova', nome: 'Cliente Prova', creato: '2026-01-01' }], active: 'prova' }));
    await fsmem.writeFile('TMS_Dati/prova/scheda.json', J({ settimanale: [{ giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 80, rest: '2:00' }], mensile: [], rpe: { settimanale: { 'Giorno 1': { rpe: 7, min: 60 } } } }));
    await fsmem.writeFile('TMS_Dati/prova/storico.json', '[]');
    await fsmem.writeFile('TMS_Dati/prova/corpo.json', J({ dati_utente: { nome: 'Cliente Prova', sesso: 'M', altezza: 180, nascita: '1986-01-01', useRpe: true }, storico_io: [] }));
    await fsmem.writeFile('TMS_Dati/prova/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
    const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
    await settleConnect(dom, fsmem); await settle(300);
    const w = dom.window, d = w.document; w.alert = () => {}; w.confirm = () => true;
    const fc = []; for (let k = 0; k < 11; k++) fc.push(120 + k);
    const S = { id: 'p|2026-11-23T17:00:00.000Z', giorno: 'Giorno 1', settimana: 1, data: '2026-11-23', ora: '18:00:00', durataSec: 3600, fcMedia: 125, fcPicco: 130, fc: fc, fcPasso: 5, dispositivo: 'Polar H10' };
    ok(w.eval('sedutaFcUnisci(DOC, [' + J(S) + '], {settimana:1}, new Set())') === 1 && w.eval('DOC.scheda.fcSedute["Giorno 1"].fcMedia') === 125, 'PC: il battito della seduta della settimana in corso va nella scheda (quel giorno)');
    ok(w.eval('sedutaFcUnisci(DOC, [' + J(S) + '], {settimana:1}, new Set())') === 0 && w.eval('sedutaFcUnisci(DOC, [' + J(Object.assign({}, S, { id: 'altro' })) + '], {settimana:1}, new Set(["altro"]))') === 0,
       'PC: lo stesso battito non si doppia; uno già ricevuto (e tolto) non torna');
    ok(w.eval('pulisciSedutaFc({id:"x", giorno:"", data:"2026-11-23", durataSec:600, fcMedia:120})') === null && w.eval('pulisciSedutaFc({id:"x", giorno:"Lunedì", data:"2026-11-23", durataSec:600})') === null,
       'PC: battito di seduta senza giorno o senza FC media scartato');
    w.eval('showTab("allenamento")'); await settle(20);
    ok(d.querySelector('#panel-allenamento [data-fcsp="Giorno 1"]') !== null && /125 · picco 130/.test(d.getElementById('panel-allenamento').textContent), 'tab Pesi: FC media e picco accanto a RPE e minuti del giorno, col pulsante del grafico');
    d.querySelector('#panel-allenamento [data-fcsp="Giorno 1"]').click(); await settle(20);
    ok(d.querySelector('#modal svg') !== null && /non entra nel carico/.test(d.getElementById('modal').textContent), 'grafico del battito della seduta (e la nota: fuori dal carico)');
    w.eval('closeModal()');
    const tlPrima = w.eval('JSON.stringify(rpeByWeek())');
    /* «Salva nello Storico» vero */
    w.eval('saveSchedaModal()'); await settle(20);
    d.getElementById('m-anno').value = '2026'; d.getElementById('m-sett').value = '48'; d.getElementById('m-sett').dispatchEvent(new w.Event('input', { bubbles: true }));
    d.getElementById('m-ok').click(); await settle(600);
    { const f = JSON.parse(w.eval('JSON.stringify(DOC.storico_fc||[])'));
      ok(f.length === 1 && f[0].scheda === 202648 && f[0].giorno === 'Giorno 1' && f[0].fcMedia === 125 && f[0].fc.length === 11 && J(w.eval('JSON.stringify(DOC.scheda.fcSedute)')) === J('{}'),
         'Salva nello Storico: il battito resta con quella seduta, nello Storico della settimana 202648'); }
    ok(/202648/.test(fsmem._files.get('TMS_Dati/prova/corpo.json') || '') && /storico_fc/.test(fsmem._files.get('TMS_Dati/prova/corpo.json') || ''), 'salvato su disco (corpo.json, storico_fc)');
    ok(w.eval('DOC.cardio.length') === 0 && w.eval('(DOC.storico_rpe||[]).length') === 1 && w.eval('DOC.storico_rpe[0].rpe') === 7, 'nessuna voce nel tab Cardio; il carico interno della seduta resta RPE × minuti');
    ok(w.eval('JSON.stringify(rpeByWeek())') !== '' && tlPrima !== null && !/fcMedia/.test(w.eval('JSON.stringify(rpeByWeek())')), 'il battito non entra nei calcoli del carico');
    w.eval('showTab("storico")'); await settle(20);
    ok(d.querySelector('#panel-storico [data-fcst="0"]') !== null && /125 · picco 130/.test(d.getElementById('panel-storico').textContent), 'Storico: sulla riga della settimana FC media e picco della seduta, col pulsante del grafico');
    d.querySelector('#panel-storico [data-fcst="0"]').click(); await settle(20);
    ok(d.querySelector('#modal svg') !== null, 'Storico: il grafico del battito della seduta');
    w.eval('closeModal()');
    /* arrivato DOPO il salvataggio della sua settimana: va sulla settimana salvata */
    ok(w.eval('sedutaFcUnisci(DOC, [' + J(Object.assign({}, S, { id: 'p|tardi', giorno: 'Giovedì', settimana: 1 })) + '], {settimana:2, ultimaSalvata:{codice:202648}}, new Set())') === 1 &&
       w.eval('DOC.storico_fc.some(function(x){ return x.id==="p|tardi" && x.scheda===202648 && x.giorno==="Giovedì"; })'), 'battito arrivato dopo «Salva nello Storico»: va nella settimana salvata');
    w.eval('togliCaricoInterno(202648)');
    ok(w.eval('DOC.storico_fc.length') === 0, 'eliminando la settimana dallo Storico se ne va anche il battito delle sue sedute');
    ok(errors.length === 0, 'battito delle sedute sul PC: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
    dom.window.close(); }
}

console.log('--- T12d: bracciale Zepp OS con la chiave (canale cifrato; bracciale finto con la crittografia di Node) ---');
{
  /* Il bracciale finto parla il protocollo descritto in Doc/bracciale/PROPOSTA.md (fase 1b) e cifra con Node
     (crypto.createECDH('sect163r2'), aes-128-ecb, zlib.crc32): così la crittografia scritta da zero nella pagina si
     confronta con una indipendente. Le chiavi sono FINTE. */
  const nc = require('crypto'), zlib = require('zlib');
  const PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const J = o => JSON.stringify(o);
  const H = c => '0000' + c + '-0000-3512-2118-0009af100700', IN = H('0016'), OUT = H('0017'), DATI = H('0005');
  const KF = Array.from(Buffer.from('00112233445566778899aabbccddeeff', 'hex')), KX = 'ffeeddccbbaa99887766554433221100';
  const rev = b => Array.from(b).reverse();
  const u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255], r32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
  const crc = b => zlib.crc32(Buffer.from(b)) >>> 0;
  const ecb = (k, d, dec) => { const c = (dec ? nc.createDecipheriv : nc.createCipheriv)('aes-128-ecb', Buffer.from(k), null); c.setAutoPadding(false); return Array.from(Buffer.concat([c.update(Buffer.from(d)), c.final()])); };
  const STORICO = Array.from(nc.randomBytes(70));
  /* ora del primo record come la manda il bracciale: anno u16, mese, giorno, ore, minuti, secondi (UTC+1), fuso in quarti d'ora */
  const oraZ = ms => { const d = new Date(ms + 4 * 900000), y = d.getUTCFullYear(); return [y & 255, y >> 8, d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), 4]; };
  /* l'elenco degli endpoint e i tipi dello storico che l'Helio Strap vero dichiara (unstrap, firmware 3.20.0.1; * = cifrato) */
  const EP_STRAP = '0000 0081* 0015 0047 0029 0017* 0028 0043 000a* 0030* 000d 0048 0016 0022 0049 0032 0036* 001d 0031 0018* 0082 0025 004b 000c* 004d* 0019* 000f 001a*'.split(' ');
  const TIPI_STRAP = [1, 2, 5, 6, 7, 8, 11, 13, 17, 18, 19, 30, 37, 38, 39, 44, 46, 48, 56, 57, 58, 59, 61, 63, 64, 66, 70, 72, 73, 74, 76, 78, 85, 87, 88];
  const tipiUnici = st => [...new Set(st.map(s => s.tipo))];
  function finto(o){
    const F = { o: o, cb: null, sid: 0x40, arr: null, kSess: null, tx: 0, ricevuti: [], acks: [], starts: [], dati: STORICO, tipo: 0, primi: {} };
    F.cifrati = EP_STRAP.filter(x => /\*$/.test(x)).map(x => parseInt(x, 16)).concat(o.cifraBatteria ? [0x29] : []);
    F.cif = ep => !!F.kSess && F.cifrati.indexOf(ep) >= 0;
    F.notifica = (car, b) => setTimeout(() => { if (F.cb) F.cb.onDati(car, b.slice()); }, 1);
    F.pezzi = (ep, payload, cifra, sidFisso) => {
      const sid = sidFisso != null ? sidFisso : (F.sid = (F.sid + 1) & 255); let corpo = payload;
      if (cifra) { const base = payload.concat(u32(F.tx)); F.tx++; const p = base.concat(u32(crc(base))); while (p.length % 16) p.push(0); corpo = ecb(F.kSess.map(x => x ^ sid), p); }
      const out = []; let i = 0, pos = 0;
      while (true) { const primo = i === 0, sp = 20 - (primo ? 11 : 5), parte = corpo.slice(pos, pos + sp); pos += parte.length; const ult = pos >= corpo.length;
        const fl = (primo ? 1 : 0) | (ult ? 2 : 0) | (ult ? 4 : 0) | (cifra ? 8 : 0);
        out.push(primo ? [3, fl, 0, sid, 0].concat(u32(payload.length), [ep & 255, ep >> 8], parte) : [3, fl, 0, sid, i].concat(parte)); i++; if (ult) break; }
      return out; };
    F.manda = (ep, payload, cifra) => F.pezzi(ep, payload, cifra).forEach(p => F.notifica(OUT, p));
    F.scrivi = (car, b) => {
      if (car === OUT) { F.acks.push(b.slice()); return; }
      if (car !== IN) return;
      if (b.length === 1 && b[0] === 1) { if (!o.sordo) F.notifica(IN, [0x02, 0x02, 0x01]); return; }
      if (b[0] !== 3) return;
      const fl = b[1];
      if (fl & 1) { F.arr = { sid: b[3], tot: r32(b, 5), ep: b[9] | (b[10] << 8), cif: !!(fl & 8), d: b.slice(11), fl: fl }; if (F.primi[F.arr.ep] == null) F.primi[F.arr.ep] = fl; }
      else F.arr.d = F.arr.d.concat(b.slice(5));
      if (!(fl & 2)) return;
      const m = F.arr; F.arr = null; m.flUltimo = fl; let p = m.d.slice(0, m.tot);
      if (m.cif) { const pl = ecb(F.kSess.map(x => x ^ m.sid), m.d, true), base = pl.slice(0, m.tot + 4);
        if (crc(base) !== r32(pl, m.tot + 4)) { F.ricevuti.push({ ep: m.ep, rotto: true }); return; } p = pl.slice(0, m.tot); }
      /* un endpoint che vuole la cifratura, mandato in chiaro dopo l'autenticazione: il bracciale lo rifiuta (conferma con stato 9) */
      if (F.cif(m.ep) && !m.cif) { F.ricevuti.push({ ep: m.ep, inChiaro: true }); F.notifica(IN, [0x04, 0x00, m.sid, 0x09, 0x00]); return; }
      F.ricevuti.push({ ep: m.ep, p: p, cif: m.cif, conferma: !!(m.flUltimo & 4) }); F.gestisci(m.ep, p); };
    F.gestisci = (ep, p) => {
      if (ep === 0) { const lista = [].concat(...EP_STRAP.map(x => { const v = parseInt(x, 16); return [v & 255, v >> 8, F.cifrati.indexOf(v) >= 0 ? 1 : 0]; }));
        F.manda(0, [0x04, EP_STRAP.length & 255, EP_STRAP.length >> 8].concat(lista), false); return; }
      if (ep === 0x82 && p[0] === 0x00) { F.manda(0x82, [0x10, 0x00, 0x01, 0x01, 0x05, 0x00, 0x01], false); return; }
      if (ep === 0x82 && p[0] === 0x04) {
        if (o.muto) return;
        const e = nc.createECDH('sect163r2'); e.generateKeys(); F.rand = Array.from(nc.randomBytes(16));
        const pp = p.slice(4, 52), telPub = Buffer.from([4].concat(rev(pp.slice(0, 21)), rev(pp.slice(24, 45))));
        const sc = rev(e.computeSecret(telPub)).concat([0, 0, 0]);
        F.kSess = sc.slice(8, 24).map((x, i) => x ^ o.chiave[i]); F.tx = r32(sc, 4);
        const dp = e.getPublicKey(null, 'uncompressed');
        F.manda(0x82, [0x10, 0x04, 0x01].concat(F.rand, rev(dp.slice(1, 22)), [0, 0, 0], rev(dp.slice(22, 43)), [0, 0, 0]), false); return; }
      if (ep === 0x82 && p[0] === 0x05) {
        const giusta = J(ecb(o.chiave, F.rand)) === J(p.slice(1, 17)) && J(ecb(F.kSess, F.rand)) === J(p.slice(17, 33));
        F.kSess = (giusta && !o.statoProva) ? F.kSess : null;
        F.manda(0x82, o.forma06 ? [0x06, giusta ? 0x01 : 0x26] : [0x10, 0x05, o.stato81 ? 0x81 : o.statoProva ? o.statoProva : (giusta ? 0x01 : 0x26)], false); return; }
      if (ep === 0x29 && p[0] === 0x03) { F.manda(0x29, [0x04, 0x00, o.batteria], F.cif(0x29)); return; }
      /* GDSP: tipi offerti («00» → 10 00 01 versione flag numero u16 + {tipo, flag}) */
      if (ep === 0x4b && p[0] === 0x00) { const T = o.offerti || TIPI_STRAP; F.manda(0x4b, [0x10, 0x00, 0x01, 0x03, 0x00, T.length & 255, T.length >> 8].concat(...T.map(t => [t, 0])), F.cif(0x4b)); return; }
      if (ep === 0x4b && p[0] === 0x01) {
        /* START: tipo, data locale e fuso in quarti d'ora; la risposta porta dimensione e ora del primo record */
        const tipo = p[1], da = Date.UTC(p[2] | (p[3] << 8), p[4] - 1, p[5], p[6], p[7], p[8]) - (p[9] > 127 ? p[9] - 256 : p[9]) * 900000;
        F.starts.push({ tipo: tipo, da: da }); F.tipo = tipo;
        if (o.rifiuta && o.rifiuta.indexOf(tipo) >= 0) { F.manda(0x4b, [0x10, 0x01, 0x02], F.cif(0x4b)); return; }
        let inizio = Date.UTC(2026, 10, 20); F.dati = STORICO;
        if (o.storico) { const s = o.storico(tipo, da); F.dati = s.dati; inizio = s.inizio || da; }
        F.manda(0x4b, [0x10, 0x01, 0x01].concat(u32(F.dati.length), oraZ(inizio)), F.cif(0x4b)); return; }
      if (ep === 0x4b && p[0] === 0x02) { const D = F.dati; for (let k = 0; k * 19 < D.length; k++) F.notifica(DATI, [k].concat(D.slice(k * 19, k * 19 + 19)));
        setTimeout(() => F.manda(0x4b, [0x10, 0x02, 0x01].concat(u32((crc(D) ^ (o.crcRotto === F.tipo ? 1 : 0)) >>> 0)), F.cif(0x4b)), 20); return; }
      /* ACK «03 codice» → «10 03 01» */
      if (ep === 0x4b && p[0] === 0x03) { F.manda(0x4b, [0x10, 0x03, 0x01], F.cif(0x4b)); return; }
      /* passi in diretta (0x0016): «03» → «04 01» + record (flags 0x0c: passi, metri, kcal); «05 01/00» accende e spegne gli aggiornamenti «07» */
      if (ep === 0x16 && p[0] === 0x03) { F.manda(0x16, [0x04, 0x01, 0x0c].concat(u32(o.passiLive || 5000), u32(3500), u32(210)), F.cif(0x16)); return; }
      if (ep === 0x16 && p[0] === 0x05) { F.passiOn = p[1]; F.manda(0x16, [0x06, 0x01, p[1]], F.cif(0x16));
        if (p[1] === 1) setTimeout(() => { if (F.passiOn) F.manda(0x16, [0x07, 0x0c].concat(u32((o.passiLive || 5000) + 12), u32(3510), u32(211)), F.cif(0x16)); }, 30); return; }
    };
    return F; }
  /* la pagina, con un trasporto Bluetooth finto che porta al bracciale finto */
  const apri = async o => {
    const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
      beforeParse(win){ conCrypto(win); win.localStorage.setItem('tms-scheda-lang', 'it'); win.scrollTo = () => {};
        const F = win.__F = finto(o); const B = win.__B = { collegati: [], staccati: [], letti: [], tipiScrittura: [] };
        win.tmsBLE = { prepara: async () => ({ ok: true }),
          cerca: async (filtro, trovato) => { const d = { id: 'C8:0F:10:00:00:09', nome: 'Amazfit Helio Strap 1A2B', servizi: ['fee0'] }; if (o.visibile !== false && filtro(d)) setTimeout(() => trovato(d), 5); },
          fermaRicerca: async () => {}, collega: async (id, cb, opz) => { B.collegati.push([id, opz]); F.cb = cb; },
          scrivi: async (id, c, b, serv, senzaRisposta) => { B.tipiScrittura.push(!!senzaRisposta); F.scrivi(c, b); }, leggi: async (id, s, c) => { B.letti.push([s, c]); return Array.from(Buffer.from(o.firmware || '3.25.0.3')); },
          stacca: async id => { B.staccati.push(id); F.cb = null; } }; } });
    await settle(200);
    sub.window.eval('ZP_ATTESA.cerca=300; ZP_ATTESA.risposta=1500; ZP_ATTESA.versione=400; ZP_ATTESA.info=300; ZP_ATTESA.dati=1500;');
    return { sw: sub.window, sd: sub.window.document, F: sub.window.__F, B: sub.window.__B, chiudi: () => sub.window.close() };
  };
  const prova = async a => { a.sd.getElementById('zp-prova').click(); for (let k = 0; k < 60 && a.sw.eval('ZP.inCorso'); k++) await settle(50); };
  /* crittografia della pagina contro Node */
  { const a = await apri({ chiave: KF, batteria: 77 });
    const { sw } = a;
    const priv = sw.eval('JSON.stringify(zpPrivata())'), pv = JSON.parse(priv), pub = JSON.parse(sw.eval('JSON.stringify(zpPubblica(' + priv + '))'));
    const e = nc.createECDH('sect163r2'); e.setPrivateKey(Buffer.from(rev(pv.slice(0, 21)))); const pn = e.getPublicKey(null, 'uncompressed');
    ok(J(pub.slice(0, 21)) === J(rev(pn.slice(1, 22))) && J(pub.slice(24, 45)) === J(rev(pn.slice(22, 43))), 'bracciale: chiave pubblica sect163r2 calcolata nella pagina = quella di Node');
    const o2 = nc.createECDH('sect163r2'); o2.generateKeys(); const op = o2.getPublicKey(null, 'uncompressed');
    const sc = JSON.parse(sw.eval('JSON.stringify(zpCondiviso(' + priv + ',' + J(rev(op.slice(1, 22)).concat([0, 0, 0], rev(op.slice(22, 43)), [0, 0, 0])) + '))'));
    ok(J(sc.slice(0, 21)) === J(rev(o2.computeSecret(pn))), 'bracciale: segreto condiviso ECDH = quello di Node');
    const k = Array.from(nc.randomBytes(16)), d = Array.from(nc.randomBytes(32));
    ok(J(await sw.eval('zpAesCifra(' + J(k) + ',' + J(d) + ')')) === J(ecb(k, d)) && J(await sw.eval('zpAesDecifra(' + J(k) + ',' + J(ecb(k, d)) + ')')) === J(d), 'bracciale: AES-128-ECB (con WebCrypto) = quello di Node, nei due versi');
    ok(sw.eval('zpCrc32(' + J(d) + ')') === crc(d), 'bracciale: CRC-32 = quello di zlib');
    /* la chiave: formato, salvataggio solo sul telefono, mascherata */
    ok(sw.eval('zpChiavePulita("0x00112233445566778899AABBCCDDEEFF")') === '00112233445566778899aabbccddeeff' && sw.eval('zpChiavePulita(" 0011 2233 4455 6677 8899 aabb ccdd eeff ")') === '00112233445566778899aabbccddeeff' &&
       sw.eval('zpChiavePulita("0x0011")') === null && sw.eval('zpChiavePulita("zz112233445566778899aabbccddeeff")') === null, 'chiave: accetta «0x…» o 32 caratteri esadecimali, rifiuta il resto');
    a.sw.eval('colApri()'); await settle(20);
    ok(a.sd.getElementById('zp-box').hidden === false && /Nessuna chiave/.test(a.sd.getElementById('zp-chiave-stato').textContent), 'Impostazioni › Bracciale: c\'è (nell\'APK), senza chiave');
    a.sd.getElementById('zp-chiave').value = '0x0011'; a.sd.getElementById('zp-salva').click(); await settle(20);
    ok(/32 lettere e numeri/.test(a.sd.getElementById('zp-stato').textContent), 'chiave incompleta: lo dice');
    a.sd.getElementById('zp-chiave').value = '0x00112233445566778899aabbccddeeff'; a.sd.getElementById('zp-salva').click(); await settle(30);
    ok(a.sd.getElementById('zp-chiave').value === '' && /0x•+eeff/.test(a.sd.getElementById('zp-chiave-stato').textContent) && !/00112233/.test(a.sd.getElementById('zp-box').textContent),
       'chiave salvata: il campo si svuota e si vede solo mascherata (ultime 4 cifre)');
    ok(Object.keys(sw.localStorage).filter(x => /^tms-/.test(x)).every(x => !/00112233445566778899aabbccddeeff/.test(sw.localStorage.getItem(x))), 'la chiave non sta in nessun dato «tms-» (quelli che viaggiano o si copiano)');
    /* prova collegamento: chiave giusta */
    await prova(a);
    ok(/Collegato · firmware 3\.25\.0\.3 · batteria 77 %/.test(a.sd.getElementById('zp-stato').textContent) && a.sd.getElementById('zp-sotto').textContent === '',
       'Prova collegamento: canale cifrato aperto, firmware e batteria letti («Collegato · firmware 3.25.0.3 · batteria 77 %»)');
    ok(a.F.ricevuti.some(r => r.ep === 0x29 && !r.cif && r.p && r.p[0] === 3) && a.B.letti.some(x => x[0] === '180a' && x[1] === '2a26') && J(a.B.collegati[0][1].notifiche) === J([IN, OUT, DATI]),
       'la batteria si chiede in chiaro (0x0029 non è fra gli endpoint che il bracciale vuole cifrati), il firmware si legge in chiaro (180A/2A26)');
    /* l'ordine e la forma dei passi che unstrap ha provato sull'Helio Strap vero */
    ok(J(a.F.ricevuti.slice(0, 5).map(r => r.ep === 0x82 ? '82:' + r.p[0] : r.ep.toString(16))) === J(['0', '82:0', '82:4', '82:5', '29']) && (a.F.primi[0] & 4) === 0 && a.F.ricevuti[1].conferma,
       'avvio come Zepp: versione del canale, elenco degli endpoint (senza chiedere conferma), informazioni di autorizzazione (00), scambio delle chiavi (04), prova (05), poi la batteria');
    ok(a.B.tipiScrittura.length > 5 && a.B.tipiScrittura.every(x => x === true), 'tutti i pezzi del canale si scrivono «senza risposta», come Zepp, unstrap e Gadgetbridge (' + a.B.tipiScrittura.length + ' scritture)');
    { const dg = a.sw.localStorage.getItem('bracciale-diag') || '';
      ok(/versione del canale: 02 02 01/.test(dg) && /endpoint: 28, cifrati: 000a 000c 0017 0018 0019 001a 0030 0036 004d 0081/.test(dg) && /autorizzazione: 10 00 01/.test(dg) &&
         /prova della chiave: stato 1 \(autenticato\)/.test(dg) && /batteria: 04 00 4d/.test(dg) && /fatto: collegamento cifrato aperto/.test(dg),
         'diagnosi dell\'ultimo collegamento: versione, endpoint cifrati, autorizzazione, esito della prova della chiave, batteria');
      ok(!/00112233|0011 2233|00 11 22 33 44 55/.test(dg) && !/[0-9a-f]{2}( [0-9a-f]{2}){20}/.test(dg), 'la diagnosi non contiene la chiave né blocchi lunghi di byte (niente chiave di sessione o segreto)');
      ok(a.sd.getElementById('zp-diag').hidden === false && /Prova collegamento/.test(a.sd.getElementById('zp-diag-testo').textContent) && a.sd.getElementById('zp-diag-copia'),
         'Impostazioni › Bracciale: «Dettagli tecnici dell’ultimo collegamento» con «Copia i dettagli»'); }
    ok(a.sd.getElementById('zp-pill').textContent === 'collegato' && a.sd.getElementById('zp-pill').classList.contains('si') && a.sd.querySelectorAll('#col .imp-sez').length === 5 && a.sd.getElementById('imp-sez-pal') &&
       a.sd.querySelectorAll('#imp-lingua button').length === 2 && a.sd.querySelector('#imp-lingua button.on').textContent === 'Italiano', 'Impostazioni in sezioni (con «La mia palestra»): stato «collegato» accanto al Bracciale, lingua come interruttore Italiano | English');
    ok(a.B.staccati.length === 1 && a.sw.localStorage.getItem('tms-bracciale-id') === 'C8:0F:10:00:00:09', 'dopo la prova il bracciale si stacca e si ricorda');
    /* trasferimento dello storico (START / TRANSFER / ACK) */
    await sw.eval('(async()=>{ const S=zpSessione("C8", (c,b)=>window.tmsBLE.scrivi("C8",c,b,ZP_FEE0)); let coda=Promise.resolve();' +
      ' await window.tmsBLE.collega("C8",{onDati:(c,b)=>{ coda=coda.then(()=>zpRicevi(S,c,b)); }},{servizio:ZP_FEE0, notifiche:[ZP_IN,ZP_OUT,ZP_DATI]});' +
      ' await zpAutentica(S, zpChiaveByte("00112233445566778899aabbccddeeff")); window.__st=await zpStorico(S, 72, new Date(2026,10,20,0,0,0)); })()');
    { const st = JSON.parse(sw.eval('JSON.stringify(window.__st)')), start = a.F.ricevuti.filter(r => r.ep === 0x4b);
      ok(st.dimensione === 70 && J(st.dati) === J(STORICO) && start[0].p[0] === 1 && start[0].p[1] === 72 && r32(start[0].p.slice(2).concat([0, 0]), 0) % 65536 === 2026 && start[2].p[0] === 3 && start[2].p[1] === 1,
         'storico: START (tipo, data), TRANSFER, dati controllati col CRC, ACK 03 01'); }
    /* togliere la chiave */
    a.sd.getElementById('zp-togli').click(); await settle(20);
    ok(sw.eval('ZP.chiave') === null && /Nessuna chiave/.test(a.sd.getElementById('zp-chiave-stato').textContent) && !Object.keys(sw.localStorage).some(x => /00112233/.test(sw.localStorage.getItem(x) || '')), 'Togli la chiave: sparisce dal telefono');
    a.chiudi(); }
  /* chiave sbagliata · abbinamento con Zepp · bracciale che non si trova · bracciale muto · firmware nuovo · risposta «06 01» */
  const conChiave = async (o, h) => { const a = await apri(o); a.sw.eval('colApri()'); a.sd.getElementById('zp-chiave').value = h || '00112233445566778899aabbccddeeff'; a.sd.getElementById('zp-salva').click(); await settle(30); await prova(a); return a; };
  { const a = await conChiave({ chiave: KF, batteria: 50 }, KX);
    ok(/Chiave sbagliata/.test(a.sd.getElementById('zp-stato').textContent) && a.B.staccati.length === 1, 'chiave sbagliata (0x26): «Chiave sbagliata…» e il bracciale si stacca'); a.chiudi(); }
  { const a = await conChiave({ chiave: KF, batteria: 50, stato81: true });
    ok(/abbinamento con Zepp/.test(a.sd.getElementById('zp-stato').textContent), 'stato 0x81: serve l\'abbinamento con Zepp'); a.chiudi(); }
  { const a = await conChiave({ chiave: KF, batteria: 50, visibile: false });
    ok(/Non trovo il bracciale/.test(a.sd.getElementById('zp-stato').textContent) && /Zepp/.test(a.sd.getElementById('zp-stato').textContent), 'bracciale non trovato: lo dice e ricorda di chiudere Zepp'); a.chiudi(); }
  { const a = await conChiave({ chiave: KF, batteria: 50, muto: true });
    ok(/non risponde al collegamento cifrato/.test(a.sd.getElementById('zp-stato').textContent) && /scambio delle chiavi: nessuna risposta/.test(a.sw.localStorage.getItem('bracciale-diag') || ''),
       'bracciale che non risponde all\'autenticazione (Zepp aperto?): lo dice, e la diagnosi dice a quale passo'); a.chiudi(); }
  { const a = await conChiave({ chiave: KF, batteria: 50, sordo: true });
    ok(/collegato ma non risponde all’app/.test(a.sd.getElementById('zp-stato').textContent) && /versione del canale: nessuna risposta/.test(a.sw.localStorage.getItem('bracciale-diag') || '') &&
       !a.F.ricevuti.some(r => r.ep === 0x82), 'bracciale che non risponde neanche alla versione del canale: si ferma lì, con un messaggio diverso (all\'app non arriva niente)'); a.chiudi(); }
  { const a = await conChiave({ chiave: KF, batteria: 50, statoProva: 0x07 });
    ok(/abbinato di nuovo/.test(a.sd.getElementById('zp-stato').textContent) && /stato 7 \(nessuna chiave sul bracciale\)/.test(a.sw.localStorage.getItem('bracciale-diag') || ''),
       'stato 0x07 (il bracciale non ha più la chiave): chiede di abbinarlo di nuovo in Zepp e di incollare la chiave nuova'); a.chiudi(); }
  { const a = await conChiave({ chiave: KF, batteria: 58, cifraBatteria: true });
    ok(/Collegato · firmware 3\.25\.0\.3 · batteria 58 %/.test(a.sd.getElementById('zp-stato').textContent) && a.F.ricevuti.some(r => r.ep === 0x29 && r.cif) && !a.F.ricevuti.some(r => r.inChiaro),
       'se il bracciale segna un endpoint come cifrato (qui la batteria), la pagina lo cifra: segue l\'elenco del bracciale'); a.chiudi(); }
  { const a = await conChiave({ chiave: KF, batteria: 64, firmware: '3.30.0.1', forma06: true });
    ok(/Collegato · firmware 3\.30\.0\.1 · batteria 64 %/.test(a.sd.getElementById('zp-stato').textContent) && /non è ancora fra quelli provati/.test(a.sd.getElementById('zp-sotto').textContent),
       'firmware non ancora provato: avvisa senza bloccare (e la risposta «06 01» all\'autenticazione vale come «10 05 01»)'); a.chiudi(); }
  { const a = await apri({ chiave: KF, batteria: 50 }); a.sw.eval('colApri()'); await prova(a);
    ok(/Prima incolla la chiave/.test(a.sd.getElementById('zp-stato').textContent) && a.B.collegati.length === 0, 'senza chiave la prova non parte'); a.chiudi(); }
  /* pezzi persi o fuori ordine, CRC errato */
  { const a = await apri({ chiave: KF, batteria: 50 }), { sw, F } = a;
    sw.eval('window.__w=[]; window.__S=zpSessione("X", async (c,b)=>{ window.__w.push([c,b]); }); window.__S.kSess=' + J(KF) + ';');
    F.kSess = KF.slice(); F.tx = 5;
    const lungo = Array.from(nc.randomBytes(40));
    const pz = F.pezzi(0x29, lungo, true, 0x51);
    for (const p of [pz[0], pz[2], pz[1]].concat(pz.slice(3))) await sw.eval('zpRicevi(window.__S, ' + J(OUT) + ', ' + J(p) + ')');
    ok(sw.eval('window.__S.log.length') === 0 && sw.eval('window.__w.some(function(x){ return x[1][0]===4 && x[1][3]===3; })'), 'pezzo fuori ordine: messaggio scartato e conferma «pezzo perso» (stato 03) al bracciale');
    sw.eval('window.__w=[];');
    const pz2 = F.pezzi(0x29, lungo, true, 0x52); pz2.splice(1, 1);
    for (const p of pz2) await sw.eval('zpRicevi(window.__S, ' + J(OUT) + ', ' + J(p) + ')');
    ok(sw.eval('window.__S.log.length') === 0 && sw.eval('window.__w.some(function(x){ return x[1][3]===3; })'), 'pezzo perso: messaggio scartato e segnalato');
    sw.eval('window.__w=[];');
    const pz3 = F.pezzi(0x29, lungo, true, 0x53); pz3[1][7] ^= 0x55;
    for (const p of pz3) await sw.eval('zpRicevi(window.__S, ' + J(OUT) + ', ' + J(p) + ')');
    ok(sw.eval('window.__S.log.length') === 0 && sw.eval('window.__w.some(function(x){ return x[1][3]===10; })'), 'CRC errato (dati alterati): messaggio scartato e segnalato (stato 0x0A)');
    const pz4 = F.pezzi(0x29, lungo, true, 0x54);
    for (const p of pz4) await sw.eval('zpRicevi(window.__S, ' + J(OUT) + ', ' + J(p) + ')');
    ok(sw.eval('window.__S.log.length') === 1 && sw.eval('window.__S.log[0].ep') === 0x29 && sw.eval('window.__S.log[0].n') === 40, 'e un messaggio integro, dopo, arriva giusto');
    a.chiudi(); }
  /* SONNO E DATI DEL GIORNO (27/11/2026): un bracciale finto con record veri per ogni tipo, nei layout dello studio
     (Doc/bracciale/PROPOSTA.md). Tutto «ieri» (Y = mezzanotte locale di ieri), così niente cade nel futuro. */
  { const oggi = new Date(); oggi.setHours(0, 0, 0, 0);
    const Y = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate() - 1).getTime(), ora = (h, m) => Y + h * 3600000 + (m || 0) * 60000;
    const z = n => String(n).padStart(2, '0'), ymd = ms => { const d = new Date(ms); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
    const loc = ms => { const d = new Date(ms); return ymd(ms) + 'T' + z(d.getHours()) + ':' + z(d.getMinutes()); };
    const ts = ms => u32(Math.floor(ms / 1000)), i16 = v => [v & 255, (v >> 8) & 255];
    /* notte: minuti dalla mezzanotte del giorno prima (ora = mezzanotte + (raw − 1440) min), fine della fase compresa */
    const notte = new Array(594).fill(0);
    ts(ora(6, 52)).forEach((b, i) => { notte[i] = b; }); ts(Y - 3600000).forEach((b, i) => { notte[4 + i] = b; });
    notte[22] = 82; notte[23] = 1; i16(900).concat(i16(940)).forEach((b, i) => { notte[24 + i] = b; });   /* sonnellino di l'altroieri 15:00–15:40 */
    const fasi = [[1398, 1409, 7], [1410, 1449, 4], [1450, 1494, 5], [1495, 1530, 8], [1531, 1851, 4]];
    notte[84] = fasi.length; fasi.forEach((f, k) => { i16(f[0]).concat(i16(f[1]), [f[2]]).forEach((b, i) => { notte[86 + k * 5 + i] = b; }); });
    const minuto = v => [0, 0, v & 255, 0, 0, 0, 0, 0], vuoto = [255, 255, 255, 255, 255, 255, 255, 255], pelle = c => [0, 0, c & 255, (c >> 8) & 255, 0, 0, 0, 0];
    const REC = {
      72: [notte],
      73: [ts(ora(2)).concat([4, 45]), ts(ora(4)).concat([4, 51])],
      78: [ts(ora(5)).concat([4], u32(6230))],
      37: [ts(ora(10)).concat([97 | 0x80], new Array(60).fill(0)), ts(ora(11)).concat([95], new Array(60).fill(0))],
      38: [ts(ora(1)).concat([94, 0]), ts(ora(3)).concat([96, 0])],
      18: [ts(ora(12)).concat([40])],
      56: [ts(ora(3)).concat([4, 14, 0, 0]), ts(ora(5)).concat([4, 16, 0, 0])],
      58: [ts(ora(7, 30)).concat([4, 54])],
      86: [ts(ora(7, 30)).concat([4, 55, 0, 0])] };
    const MIN = { 19: { inizio: ora(8), m: [[20], [30], [255], [40], [50]] }, 46: { inizio: ora(2), m: [pelle(3360), pelle(3380), pelle(0x7FFF)] },
      1: { inizio: ora(9), m: [minuto(120), vuoto, minuto(80), minuto(0)] } };
    /* il bracciale finto manda i record dall'ora chiesta in poi (non cancella niente: l'ACK 03 01 non toglie i dati) */
    const storico = (tipo, da) => {
      if (MIN[tipo]) { const s = MIN[tipo], k0 = Math.max(0, Math.ceil((da - s.inizio) / 60000)), resto = s.m.slice(k0);
        return { dati: [].concat(...resto), inizio: s.inizio + k0 * 60000 }; }
      const r = (REC[tipo] || []).filter(x => r32(x, 0) * 1000 >= da), d = [].concat(...r);
      return { dati: (tipo === 37 && d.length) ? [2].concat(d) : d, inizio: r.length ? r32(r[0], 0) * 1000 : da }; };
    const sinc = async a => { a.sd.getElementById('zp-sinc').click(); await settle(30); for (let k = 0; k < 120 && a.sw.eval('ZP.inCorso'); k++) await settle(50); };
    const a = await apri({ chiave: KF, batteria: 77, storico: storico }), { sw, sd, F } = a;
    sw.eval('colApri()'); await settle(20);
    ok(!sd.getElementById('zp-box').classList.contains('imp-ok') && sd.getElementById('zp-sinc').hidden && !sd.getElementById('zp-chiave-box').hidden,
       'Impostazioni › Bracciale senza chiave: niente tendina, si vede subito dove incollare la chiave; «Sincronizza» non c\'è');
    ok(!sd.getElementById('col-box').classList.contains('imp-ok') && !sd.getElementById('fc-imp').classList.contains('imp-ok'),
       'Impostazioni: TMS sul PC e fascia non collegati → i comandi per collegarli si vedono subito (nessuna tendina)');
    sd.getElementById('zp-chiave').value = '00112233445566778899aabbccddeeff'; sd.getElementById('zp-salva').click(); await settle(30);
    ok(!sd.getElementById('zp-sinc').hidden && sd.getElementById('zp-chiave-box').hidden, 'chiave salvata: compare «Sincronizza», il campo della chiave si chiude');
    await sinc(a);
    const ZPD = () => JSON.parse(sw.eval('JSON.stringify(ZPD)'));
    let D = ZPD();
    const tipiChiesti = tipiUnici(F.starts), primoStart = t => F.starts.find(s => s.tipo === t);
    ok(J(tipiChiesti) === J([72, 73, 78, 37, 38, 18, 19, 46, 56, 58, 1]) && tipiChiesti.every(t => primoStart(t).da === new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate() - ((t === 72 || t === 19) ? 7 : 2)).getTime()),
       'Sincronizza: chiede gli 11 tipi dello storico che l\'Helio Strap misura (niente 86), la prima volta dagli ultimi 2 giorni (7 per sonno e stress al minuto)');
    ok(F.ricevuti.some(r => r.ep === 0x4b && r.p && r.p[0] === 0 && r.p.length === 1), 'prima chiede al bracciale quali tipi ha («00» sull\'endpoint dello storico)');
    const acks = () => F.ricevuti.filter(r => r.ep === 0x4b && r.p && r.p[0] === 3 && r.p[1] === 1).length, trasf = () => F.ricevuti.filter(r => r.ep === 0x4b && r.p && r.p[0] === 2).length;
    ok(acks() === F.starts.length && F.starts.length === 22 && trasf() === 11 && F.ricevuti.filter(r => r.ep === 0x4b).every(r => !r.cif),
       'ogni tipo si scarica finché il cursore avanza (qui 2 richieste per tipo, la seconda vuota); ogni START si chiude con 03 01; lo storico viaggia in chiaro, come vuole il bracciale');
    const nY = D.notti[ymd(Y)];
    ok(nY && nY.inizio === loc(Y - 42 * 60000) && nY.fine === loc(Y + 412 * 60000) && J(nY.fasi) === J([[0, 12, 'sveglio'], [12, 52, 'leggero'], [52, 97, 'profondo'], [97, 133, 'rem'], [133, 454, 'leggero']]) &&
       nY.punteggio === 82 && J(nY.sonnellini) === J([{ inizio: loc(Y - 540 * 60000), fine: loc(Y - 500 * 60000) }]),
       'sonno (tipo 72): notte ' + (nY ? nY.inizio + ' → ' + nY.fine : '?') + ', fasi in minuti dall\'inizio (fine compresa), punteggio 82, sonnellino');
    ok(D.passi[ymd(Y)] === 200 && J(D.s[19].map(v => v[1])) === J([20, 30, 40, 50]) && J(D.s[46].map(v => v[1])) === J([33.6, 33.8]) && D.s[19][2][0] === ora(8, 3),
       'serie al minuto (1 passi, 19 stress, 46 pelle): ora dal primo record + N minuti, minuti vuoti (0xFF, 0x7FFF) saltati');
    ok(J(D.s[37].map(v => v[1])) === J([97, 95]) && J(D.s[38].map(v => v[1])) === J([94, 96]) && D.s[78][0][1] === 62.3 && J(D.s[73].map(v => v[1])) === J([45, 51]),
       'SpO2 (37 col byte di versione, valore & 0x7F; 38), HRV RMSSD (73) e SDNN in centesimi di ms (78)');
    const ev = () => JSON.parse(sw.eval('JSON.stringify(Object.keys(ZPD.eventi).sort().map(function(k){ return [k, ZPD.eventi[k].tipo, ZPD.eventi[k].dati]; }))'));
    const E1 = ev(), bY = (E1.find(e => e[0] === 'bracciale|' + ymd(Y)) || [])[2] || {}, sY = (E1.find(e => e[0] === 'sonno|' + ymd(Y)) || [])[2] || {};
    ok(J(JSON.parse(sw.eval('JSON.stringify(zpGiornoValori(' + J(ymd(Y)) + '))'))) === J({ data: ymd(Y), passi: 200, fcRiposo: 54, rmssd: 48, sdnn: 62.3, spo2Min: 95, spo2Med: 96, stressMed: 36, stressMax: 50, tempPelle: 33.7, resp: 15 }),
       'i valori del giorno di ieri (per la Salute del telefono): passi, FC a riposo, RMSSD, SDNN, SpO2, stress, pelle (della notte), respirazione');
    ok(bY.data === ymd(Y) && bY.n === 1440 && typeof bY.att === 'string' && typeof bY.str === 'string' && typeof bY.pel === 'string' && bY.att.length === 5760 &&
       J(bY.hrv.map(c => c[1])) === J([45, 51]) && J(bY.spo.map(c => c[1])) === J([97, 95]) && J(bY.rip.map(c => c[1])) === J([54]) && !('passi' in bY) && !('rmssd' in bY) && !('stressMed' in bY),
       'evento tms-bracciale di ieri: i CAMPIONI (al minuto in base64, gli altri con l\'ora), nessuna media calcolata dal telefono (regola dei dati grezzi)');
    ok(sY.id === ymd(Y) && sY.punteggio === 82 && sY.fasi.length === 5 && !('spo2' in sY) && !('resp' in sY) && !('hrv' in sY) && !('_da' in sY) && !('_ts' in sY),
       'evento tms-sonno: solo quello che dice il bracciale (orari, fasi, punteggio, sonnellini); SpO2, respirazione e HRV li calcola il PC');
    ok(E1.length === 3 && E1.some(e => e[0] === 'bracciale|' + ymd(oggi) && e[2].bat === 77), 'e i campioni di oggi con la batteria (3 eventi in tutto)');
    ok(/Ultima sincronizzazione: oggi \d\d:\d\d · 1 notte, 2 giorni/.test(sd.getElementById('zp-sinc-stato').textContent) && /Sincronizzato · batteria 77 %/.test(sd.getElementById('zp-stato').textContent),
       'riquadro: «Sincronizzato · batteria 77 %» e «Ultima sincronizzazione: oggi hh:mm · 1 notte, 2 giorni»');
    ok(sd.getElementById('zp-box').classList.contains('imp-ok') && !sd.getElementById('zp-box').classList.contains('aperta') && sd.getElementById('zp-pill').textContent === 'collegato',
       'tutto verde: i comandi del bracciale stanno nella tendina «Gestisci», chiusa');
    sd.querySelector('#zp-box .imp-apri').click(); await settle(10);
    ok(sd.getElementById('zp-box').classList.contains('aperta'), '«Gestisci» apre la tendina (Sincronizza, Prova collegamento, Togli la chiave)');
    ok(F.ricevuti.some(r => r.ep === 0x29) && a.B.staccati.length === 1, 'chiede la batteria e alla fine stacca il bracciale');
    ok(Object.keys(D.cursori).length === 11 && D.cursori[1] === ora(9, 4) && D.cursori[19] === ora(8, 5) + 1000 && D.cursori[72] === ora(6, 53) && D.cursori[73] === ora(4, 1) && D.cursori[37] === ora(11) + 30000 && D.cursori[58] === ora(7, 30) + 1000,
       'un cursore per tipo con le regole di Zepp: passi inizio + N minuti, stress + N minuti + 1 s, sonno e HRV ultimo record + 1 min, SpO2 + 30 s, gli altri + 1 s');
    /* seconda sincronizzazione: si riparte dai cursori, niente doppioni */
    sw.eval('ZPD.ultima=0'); const s0 = F.starts.length, a0 = acks(), t0 = trasf();
    await sinc(a);
    D = ZPD();
    ok(F.starts.slice(s0).every(s => s.da === D.cursori[s.tipo]) && acks() - a0 === 11 && F.starts.length - s0 === 11 && trasf() - t0 === 0,
       'la volta dopo riparte dai cursori: niente di nuovo, nessun TRANSFER, ma l\'ACK dopo ogni START anche a dimensione 0');
    ok(D.passi[ymd(Y)] === 200 && D.s[73].length === 2 && D.esito.nuovi === 0 && J(ev()) === J(E1), 'nessun doppione: passi sempre 200, stessi campioni, nessun evento nuovo');
    /* lo stesso minuto riscaricato (per esempio un cursore tornato indietro) non raddoppia i passi né i campioni */
    sw.eval('delete ZPD.cursori[1]; delete ZPD.cursori[73]; ZPD.ultima=0;'); await sw.eval('zpdSalva()');
    await sinc(a); D = ZPD();
    ok(D.passi[ymd(Y)] === 200 && D.s[73].length === 2, 'minuti e misure riscaricati due volte: si tengono una volta sola (passi sempre 200)');
    /* i minuti dei passi non ancora scritti (8 × 0xFF) che stanno nel futuro non spostano il cursore */
    { const adesso = Date.now(), m0 = Math.floor(adesso / 60000) * 60000 - 2 * 60000, vuoto8 = new Array(8).fill(255), minuto8 = v => [0, 0, v, 0, 0, 0, 0, 0];
      const r = JSON.parse(sw.eval('JSON.stringify(zpDecodifica(1, ' + J([].concat(minuto8(5), minuto8(7), vuoto8, vuoto8, vuoto8, vuoto8)) + ', ' + m0 + '))'));
      ok(r.voci.length === 2 && r.cursore >= m0 + 3 * 60000 && r.cursore <= m0 + 4 * 60000, 'passi: i minuti vuoti nel futuro in fondo al pezzo non si contano e il cursore si ferma prima (' + (r.cursore - m0) / 60000 + ' min)'); }
    a.chiudi();
    /* un tipo rifiutato e uno col CRC sbagliato si saltano, il resto arriva */
    { const b = await apri({ chiave: KF, batteria: 60, storico: storico, rifiuta: [38], crcRotto: 46 });
      b.sw.eval('colApri()'); await settle(20); b.sd.getElementById('zp-chiave').value = '00112233445566778899aabbccddeeff'; b.sd.getElementById('zp-salva').click(); await settle(30);
      await sinc(b);
      const Db = JSON.parse(b.sw.eval('JSON.stringify(ZPD)'));
      ok(Db.esito.tipi[38] === 'rifiutato' && Db.esito.tipi[46] === 'crc' && !Db.cursori[46] && !Db.cursori[38] && Db.passi[ymd(Y)] === 200 && Db.notti[ymd(Y)] && /Sincronizzato/.test(b.sd.getElementById('zp-stato').textContent),
         'tipo rifiutato (38) o con CRC sbagliato (46): si salta senza spostarne il cursore, gli altri tipi arrivano');
      const codici = b.F.ricevuti.filter(r => r.ep === 0x4b && r.p && r.p[0] === 3).map(r => r.p[1]);
      ok(codici.length === b.F.starts.length && codici.indexOf(2) >= 0 && codici.indexOf(8) >= 0,
         'anche lo START rifiutato e il trasferimento col CRC sbagliato si chiudono, col loro codice (03 02, 03 08): il bracciale non resta bloccato');
      b.chiudi(); }
    /* un bracciale che offre meno tipi: si chiedono solo quelli */
    { const b = await apri({ chiave: KF, batteria: 60, storico: storico, offerti: [1, 72] });
      b.sw.eval('colApri()'); await settle(20); b.sd.getElementById('zp-chiave').value = '00112233445566778899aabbccddeeff'; b.sd.getElementById('zp-salva').click(); await settle(30);
      await sinc(b);
      const Db = JSON.parse(b.sw.eval('JSON.stringify(ZPD)'));
      ok(J(tipiUnici(b.F.starts)) === J([72, 1]) && Db.esito.tipi[73] === 'assente' && Db.notti[ymd(Y)] && Db.passi[ymd(Y)] === 200, 'si chiedono solo i tipi che il bracciale dice di avere');
      b.chiudi(); }
    /* con la fascia in registrazione non si sincronizza */
    { const b = await apri({ chiave: KF, batteria: 60, storico: storico });
      b.sw.eval('colApri()'); await settle(20); b.sd.getElementById('zp-chiave').value = '00112233445566778899aabbccddeeff'; b.sd.getElementById('zp-salva').click(); await settle(30);
      b.sw.eval('FC.reg={}'); await sinc(b);
      ok(b.F.starts.length === 0 && /occupato|seduta|registrazione/i.test(b.sd.getElementById('zp-stato').textContent + ' ' + b.sw.eval('ZP.motivo')), 'durante una registrazione o una seduta «Sincronizza» aspetta');
      b.sw.eval('FC.reg=null'); b.chiudi(); }
    /* SEMPRE COLLEGATO (APK 1.8.1): quando il servizio Android tiene già il bracciale, la pagina gli parla ATTRAVERSO
       il servizio (window.tmsPonte), senza cercarlo né aprire un secondo collegamento; ad app chiusa il servizio apre
       la pagina invisibile (window.TmsServizio), che scarica da sola e dice quando ha finito */
    const hexB = b => Array.from(b).map(x => ('0' + (x & 255).toString(16)).slice(-2)).join(' '), daHex = v => (String(v).match(/[0-9a-f]{2}/gi) || []).map(h => parseInt(h, 16));
    const ST = { collegato: true, id: 'C8:0F:10:00:00:09', nome: 'Amazfit Helio Strap 1A2B', tipo: 'bracciale', attivo: true };
    { const b = await apri({ chiave: KF, batteria: 66, storico: storico }), ops = [], fatte = [];
      b.sw.eval('colApri()'); await settle(20); b.sd.getElementById('zp-chiave').value = '00112233445566778899aabbccddeeff'; b.sd.getElementById('zp-salva').click(); await settle(30);
      let ascolto = null;
      b.sw.tmsPonte = { stato: async () => ST, ascolta: cb => { ascolto = cb; },
        notifiche: async (serv, car, on) => { ops.push(['notifiche', serv, car, on]); b.F.cb = on ? { onDati: (c, x) => ascolto && ascolto(c, x) } : null; },
        scrivi: async (serv, car, x) => { ops.push(['scrivi', car]); b.F.scrivi(car, Array.from(x)); },
        leggi: async (serv, car) => { ops.push(['leggi', serv, car]); return Array.from(Buffer.from('3.25.0.3')); } };
      b.sw.tmsSeduta = { sincFatta: async o => { fatte.push(o); } };
      await b.sw.eval('tmsSincServizio()');
      const Dp = JSON.parse(b.sw.eval('JSON.stringify(ZPD)'));
      ok(fatte.length === 1 && fatte[0].ok === true && fatte[0].batteria === 66 && Dp.notti[ymd(Y)] && Dp.passi[ymd(Y)] === 200 && tipiUnici(b.F.starts).length === 11,
         'evento «sincronizza» del servizio (app viva in secondo piano): scarica attraverso il ponte e risponde sincFatta({ok, batteria})');
      ok(b.B.collegati.length === 0 && b.B.staccati.length === 0 && ops.some(o => o[0] === 'notifiche' && o[3] === true) && ops.some(o => o[0] === 'notifiche' && o[3] === false),
         'col bracciale tenuto dal servizio niente ricerca né secondo collegamento: si aprono e chiudono solo le notifiche sul collegamento del servizio');
      /* una sincronizzazione alla volta fra la pagina dell'app e quella invisibile */
      b.sw.localStorage.setItem('tms-zp-lock', String(Date.now())); const s0 = b.F.starts.length;
      await b.sw.eval('zpSincronizza(true)');
      ok(b.F.starts.length === s0 && /già sincronizzando/.test(b.sd.getElementById('zp-stato').textContent), 'se l\'altra pagina sta già scaricando, «Sincronizza» aspetta e lo dice');
      b.sw.localStorage.removeItem('tms-zp-lock');
      b.chiudi(); }
    /* la pagina invisibile del servizio: niente Capacitor, niente Bluetooth diretto, solo window.TmsServizio */
    { const reg = [], F = finto({ chiave: KF, batteria: 71, storico: storico });
      const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://localhost/index.html',
        beforeParse(win){ conCrypto(win); win.localStorage.setItem('tms-scheda-lang', 'it'); win.scrollTo = () => {};
          win.localStorage.setItem('bracciale-chiave', JSON.stringify('00112233445566778899aabbccddeeff')); win.localStorage.setItem('tms-bracciale-id', ST.id);
          win.TmsServizio = { stato: () => JSON.stringify(ST),
            richiesta: (id, json) => { const o = JSON.parse(json); reg.push(o);
              const esito = (okk, v) => setTimeout(() => win.tmsPonteEsito(id, okk, v || ''), 1);
              if (o.op === 'notifiche') { F.cb = o.on ? { onDati: (c, x) => win.tmsPonteDati(c, hexB(x)) } : null; esito(true); }
              else if (o.op === 'scrivi') { F.scrivi(o.caratteristica, daHex(o.valore)); esito(true); }
              else if (o.op === 'leggi') esito(true, hexB(Buffer.from('3.25.0.3')));
              else esito(false, 'sconosciuta'); },
            fine: j => { reg.fine = j; } }; } });
      for (let k = 0; k < 200 && reg.fine === undefined; k++) await settle(50);
      const sw2 = sub.window, fine = reg.fine ? JSON.parse(reg.fine) : null;
      ok(fine && fine.notti === 1 && tipiUnici(F.starts).length === 11 && !sw2.tmsBLE && reg.some(o => o.op === 'scrivi') && reg.some(o => o.op === 'notifiche' && o.on === false),
         'pagina invisibile del servizio (app chiusa): da sola scarica il bracciale attraverso il servizio e risponde fine({notti, giorni…})');
      ok(sw2.eval('Object.keys(ZPD.eventi).length') === 3 && sw2.eval('Object.keys(ZPD.eventi).every(function(k){ return !ZPD.eventi[k].pc; })'),
         'pagina invisibile: gli eventi per il PC sono pronti (li manda all\'hub col collegamento della pagina, qui senza hub)');
      ok(!/Scarico|Cerco/.test(sw2.localStorage.getItem('tms-zp-lock') || '') && sw2.localStorage.getItem('tms-zp-lock') === null, 'pagina invisibile: alla fine lascia libera la sincronizzazione');
      sw2.close(); }
    /* SALUTE «professionale» (APK 1.9.0): battito adesso, passi con anello e obiettivo (anche in diretta dal bracciale), passi dei 7 giorni,
       recupero a colori col solito, sonno a livelli, «Aggiorna» */
    { const b = await apri({ chiave: KF, batteria: 74, storico: storico, passiLive: 5000 }), { sw, sd } = b;
      b.sw.eval('colApri()'); await settle(20); sd.getElementById('zp-chiave').value = '00112233445566778899aabbccddeeff'; sd.getElementById('zp-salva').click(); await settle(30);
      await sinc(b);
      sw.eval('SEMPRE.st={attivo:true, collegato:true, id:' + J(ST.id) + ', bpm:62, batteria:80}; fcZona=function(x){ return x>0? {n:2, pct:60} : null; };');
      sw.eval('ZPD.passi[dataLoc(new Date())]=4321'); await sw.eval('zpdSalva()');
      await sw.eval('salApri()'); await settle(30);
      const T = id => (sd.getElementById(id) || {}).textContent || '';
      ok(sd.getElementById('sal').hidden === false && /Salute/.test((sd.querySelector('.barra-titolo') || {}).textContent || '') && /62/.test(T('sal-bpm')) && sd.getElementById('sal-bpm').classList.contains('z2') && /Bracciale collegato/.test(T('sal-conn')),
         'Salute: il battito adesso, grande e col colore della zona, e «Bracciale collegato»');
      ok(/4\.321/.test(T('sal-tre')) && /di 8\.000/.test(T('sal-tre')) && /passi oggi · 54 %/.test(T('sal-tre')) && sd.querySelector('#sal-tre .sal-an-v') && /batteria 80 %/.test(T('sal-batt')),
         'Salute: anello dei passi di oggi contro l’obiettivo (4.321 di 8.000, 54 %) e batteria del bracciale');
      sd.getElementById('sal-obi-b').click(); await settle(10);
      ok(sd.querySelectorAll('#sal-obi [data-salobi]').length === 6, 'Obiettivo: si sceglie fra 5.000 e 15.000 passi');
      sd.querySelector('#sal-obi [data-salobi="10000"]').click(); await settle(10);
      ok(sw.localStorage.getItem('tms-passi-obiettivo') === '10000' && /di 10\.000/.test(T('sal-tre')) && /10\.000 passi/.test(T('sal-obi')), 'Obiettivo cambiato a 10.000: lo ricorda e l’anello si aggiorna');
      ok(sd.querySelectorAll('#sal-sett svg rect').length === 7 && sd.querySelector('#sal-sett svg rect.oggi') && sd.querySelector('#sal-sett .sal-obi-l') && /obiettivo raggiunto/.test(T('sal-sett')),
         'Passi, ultimi 7 giorni: sette barre colorate rispetto all’obiettivo (linea tratteggiata), oggi in evidenza');
      const mis = T('sal-misure');
      ok(sd.querySelectorAll('#sal-misure .sal-mis').length === 6 && /HRV.*ieri.*48.*ms/.test(mis) && /SpO2.*96.*buona/.test(mis) && /Stress.*36.*rilassato/.test(mis) &&
         /Temperatura pelle.*33,7.*°C/.test(mis) && /Respirazione.*15/.test(mis) && /serve qualche giorno/.test(mis) &&
         [...sd.querySelectorAll('#sal-misure .sal-mis')].find(x => /SpO2/.test(x.textContent)).classList.contains('st-ok'),
         'Stato: sei riquadri (HRV, battito a riposo, SpO2, pelle, respirazione, stress) col colore dello stato; senza storia «serve qualche giorno»');
      ok(sd.getElementById('sal-misure').parentElement.querySelector('.pick-title span').textContent === 'Stato' && /tocca un valore per ingrandirlo/.test(T('sal-rec-n')) &&
         sd.querySelectorAll('#sal-misure .sal-mis[data-salzoom][role="button"]').length === 6,
         'Salute: il riquadro si chiama «Stato» (non più «Recupero»), dice «tocca un valore per ingrandirlo» e i sei valori sono toccabili (Marco, 02/12/2026)');
      /* con due settimane di storia il colore confronta col solito */
      sw.eval('(function(){ var d=new Date(); d.setHours(12,0,0,0); for(var i=2;i<16;i++){ var t=d.getTime()-i*86400000; (ZPD.s[73]=ZPD.s[73]||[]).push([t, 60+(i%3)]); (ZPD.s[58]=ZPD.s[58]||[]).push([t, 50+(i%2)]); } ZPD.ultima=Date.now(); renderSal(); })()');
      { const r = [...sd.querySelectorAll('#sal-misure .sal-mis')], hrv = r.find(x => /HRV/.test(x.textContent)), rip = r.find(x => /Battito a riposo/.test(x.textContent));
        ok(hrv.classList.contains('st-ko') && /basso/.test(hrv.textContent) && rip.classList.contains('st-mez') && /un po’ alto/.test(rip.textContent) && hrv.querySelector('svg.sal-spark'),
           'Stato col solito: HRV 48 contro un solito di 61 → rosso «basso»; battito a riposo 54 contro 50,5 → ocra «un po’ alto»; la linea dei 14 giorni'); }
      /* toccando un valore: il grafico grande nel pannello, con l'ultima misura, che si aggiorna da solo (pagina 5.14) */
      { const fov = sd.getElementById('fogliov'), Z = () => (sd.getElementById('sal-zoom') || {}).textContent || '';
        sd.querySelector('#sal-misure [data-salzoom="rmssd"]').click(); await settle(20);
        ok(fov.style.display === 'flex' && /^HRV48 msbasso/.test(Z()) && /valore del giorno: ieri/.test(Z()) && /ultima misura del bracciale: \d+ ms · /.test(Z()) &&
           /Ultime 24 ore/.test(Z()) && /Ultimi 14 giorni/.test(Z()) && sd.querySelector('#sal-zoom.st-ko') && sd.querySelector('#sal-zoom .sal-zoom-f') &&
           /il tuo solito 6\d–6\d/.test(Z()) && sd.querySelectorAll('#sal-zoom svg.sal-zoom-g').length >= 1,
           'Stato › HRV toccato: pannello col valore (48 ms, «basso», di ieri), l\'ultima misura del bracciale con l\'ora, i 14 giorni con la fascia del tuo solito');
        sw.eval('ZPD.s[73].push([Date.now()-60000, 71]); ZPD.ultima=Date.now()+1'); await settle(1300);
        ok(/ultima misura del bracciale: 71 ms · /.test(Z()) && /valore del giorno: oggi/.test(Z()) && sd.querySelectorAll('#sal-zoom svg.sal-zoom-g').length === 2,
           'Stato › HRV: arriva una misura nuova dal bracciale e il pannello aperto si aggiorna da solo (71 ms, oggi, grafico delle ultime 24 ore)');
        sw.eval('foglioChiudi()'); sw.eval('ZPD.s[73]=ZPD.s[73].filter(function(v){ return v[1]!==71; }); ZPD.ultima=Date.now()+2; renderSal()');
        sd.querySelector('#sal-misure [data-salzoom="rmssd"] .info-b').click(); await settle(20);
        ok(sd.getElementById('infov').style.display === 'flex' && fov.style.display !== 'flex', 'Stato: la «i» del riquadro apre ancora la nota, non il grafico');
        sw.eval('infoChiudi()');
        const fc0 = sw.eval('JSON.stringify([FC.id, FC.bpm])'); sw.eval('FC.id="prova"; FC.bpm=71');
        sd.querySelector('#sal-misure [data-salzoom="fcRiposo"]').click(); await settle(20);
        ok(/^Battito a riposo54 bpm/.test(Z()) && /battito adesso: 71 bpm/.test((sd.getElementById('sal-zoom-ora') || {}).textContent || '') && sd.querySelector('#sal-zoom-ora .sal-live'),
           'Stato › Battito a riposo: nel pannello anche il battito adesso, in diretta');
        sw.eval('FC.bpm=93'); await settle(1200);
        ok(/battito adesso: 93 bpm/.test((sd.getElementById('sal-zoom-ora') || {}).textContent || ''), 'Stato › Battito a riposo: il battito adesso cambia da solo ogni secondo (71 → 93)');
        sw.eval('foglioChiudi(); var f=' + fc0 + '; FC.id=f[0]; FC.bpm=f[1]'); await settle(1100);
        ok(sw.eval('SAL.zoom') === null && fov.style.display !== 'flex', 'Stato: chiuso il pannello, non si aggiorna più');
        ok(['Stato', 'tocca un valore per ingrandirlo', 'valore del giorno', 'nessun valore negli ultimi giorni', 'ultima misura del bracciale', 'Ultime 24 ore', 'Ultimi 14 giorni',
            'nessuna misura nelle ultime 24 ore', 'il tuo solito', 'battito adesso', 'a riposo'].every(k => typeof sw.eval('TT.en[' + J(k) + ']') === 'string') && sw.eval('TT.en.Stato') === 'Status',
           'Stato in inglese: «Status» e tutte le scritte del pannello hanno la traduzione'); }
      const so = T('sal-sonno');
      ok(/Notte/.test(so) && /23:18 → 06:52/.test(so) && /7 h 22 min/.test(so) && /82/.test(so) && /buono/.test(so) && /48/.test(so) && /Battito a riposo/.test(so) && /54/.test(so) &&
         sd.querySelectorAll('#sal-sonno .sal-ipno rect').length === 5 && sd.querySelector('#sal-sonno .sal-ipno rect.f-profondo') && sd.querySelectorAll('#sal-sonno .sal-fasi-tot>div').length === 4,
         'Salute: ultimo riposo = la notte appena passata (punteggio 82 «buono» nell’anello, 7 h 22 min, fasi a livelli, tempo e % per fase, HRV 48, battito a riposo 54)');
      ok(sd.getElementById('sal-fc-box').hidden && sd.getElementById('sal-st-box').hidden, 'senza battito e stress di oggi i due grafici non compaiono');
      /* passi IN DIRETTA dal bracciale (endpoint 0x0016) con la Salute aperta */
      for (let k = 0; k < 80 && sw.eval('SAL_LIVE.passi') == null; k++) await settle(50);
      await settle(150);
      ok(/5\.012/.test(T('sal-tre')) && /in diretta/.test(T('sal-tre')) && /3,51 km/.test(T('sal-tre')) && /211 kcal/.test(T('sal-tre')) && b.F.passiOn === 1 && b.F.ricevuti.some(r => r.ep === 0x16 && r.p && r.p[0] === 3 && !r.cif),
         'passi in diretta: «03» e poi gli aggiornamenti «07» sull’endpoint 0x0016 (in chiaro), con metri e kcal');
      /* S1: un sonnellino del bracciale va nel riquadro «Pisolini»; l'ultimo riposo resta la notte */
      sw.eval('(function(){ var n=ZPD.notti[' + J(ymd(Y)) + ']; n.sonnellini=[{inizio:' + J(ymd(Y) + 'T14:10') + ', fine:' + J(ymd(Y) + 'T14:40') + '}]; })()'); sw.eval('renderSal()');
      ok(/Notte/.test(T('sal-sonno')) && !/Sonnellino/.test(T('sal-sonno')) && /Ieri/.test(T('sal-pis')) && /14:10 → 14:40/.test(T('sal-pis')) && /30 min/.test(T('sal-pis')) &&
         /dal dispositivo/.test(T('sal-pis')) && /sonno delle 24 ore 7 h 52/.test(T('sal-pis')) && !sd.querySelector('#sal-pis [data-pismod]'),
         'Salute: il sonnellino del bracciale (ieri 14:10 → 14:40) sta nel riquadro «Pisolini», «dal dispositivo» (non si modifica), col sonno delle 24 ore 7 h 22 + 30 min; l\'ultimo riposo resta la notte → ' + T('sal-pis'));
      /* «Aggiorna» = sincronizzazione subito (prima spegne i passi in diretta) */
      const s0 = b.F.starts.length;
      ok(sd.getElementById('sal-aggiorna').hidden === false, 'Salute: con la chiave c\'è «Aggiorna»');
      sd.getElementById('sal-aggiorna').click(); await settle(60); for (let k = 0; k < 160 && (sw.eval('ZP.inCorso') && !sw.eval('SAL_LIVE.on') || b.F.starts.length === s0); k++) await settle(50); await settle(60);
      ok(b.F.starts.length - s0 === 11 && /Ultima sincronizzazione: oggi/.test(T('sal-stato')), '«Aggiorna» fa subito una sincronizzazione col bracciale e dice quando');
      await sw.eval('salLiveFerma()');
      b.chiudi(); }
    { const b = await apri({ chiave: KF, batteria: 74, storico: storico }), { sw, sd } = b;
      sw.eval('SEMPRE.st={attivo:true, collegato:true, id:"AA", bpm:71, batteria:-1}');
      await sw.eval('salApri()'); await settle(30);
      ok(/71/.test(sd.getElementById('sal-bpm').textContent) && /collega il tuo dispositivo/.test(sd.getElementById('sal-sonno').textContent) && sd.getElementById('sal-aggiorna').hidden,
         'Salute senza chiave: il battito c\'è lo stesso, il sonno dice di collegare il dispositivo, niente «Aggiorna»');
      sd.getElementById('sal-chiave').click(); await settle(30);
      ok(sd.getElementById('col').hidden === false && sd.getElementById('disp-box'), '«Vai alle Impostazioni» porta a Impostazioni › Smart band e orologi');
      b.chiudi(); }
  }
}

console.log('--- T12e: seduta in primo piano (servizio Android finto), battiti recuperati a schermo spento, finestra mobile ---');
{
  const PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const J = o => JSON.stringify(o);
  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.1.43', modificabile: false, rpe: true,
    profilo: { slug: 'prova', nome: 'Cliente Prova' }, esportata: '2026-11-27', corpo: { altezza: 180, sesso: 'M', eta: 40, fcMax: 0, fcRiposo: 55 },
    righe: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 80, rest: '2:00', rir: null, test: false, note: '', video: '' }],
    riscaldamento: [], ultima: {}, video: {}, dieta: null };
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang', 'it'); win.localStorage.setItem('tms-scheda-corrente', J(scheda)); win.scrollTo = () => {};
      const N = win.__N = { chiamate: [], campioni: [], esclusa: false, conferme: 0 };
      win.tmsSeduta = { avvia: async o => { N.chiamate.push(['avvia', o]); }, ferma: async () => { N.chiamate.push(['ferma']); },
        campioni: async o => { N.chiamate.push(['campioni', o]); return { campioni: N.campioni.filter(c => c[0] > o.da), attivo: true }; },
        pip: async (a, az) => { N.chiamate.push(['pip', a]); N.azioni = az; return { supportato: true }; },
        batteria: async () => ({ esclusa: N.esclusa }), chiediBatteria: async () => { N.chiamate.push(['chiediBatteria']); } };
      win.tmsConferma = async () => { N.conferme++; return true; }; } });
  await settle(300);
  const sw = sub.window, sd = sw.document, N = sw.__N;
  const ult = nome => N.chiamate.filter(c => c[0] === nome).pop();
  /* seduta coi pesi: «Inizia» avvia il servizio e la finestra mobile */
  sd.getElementById('vai-scheda').click(); await settle(20); sd.querySelector('#days [data-go="0"]').click(); await settle(30);
  ok(!N.chiamate.some(c => c[0] === 'avvia'), 'aprendo il giorno senza «Inizia» il servizio non parte');
  sd.getElementById('sed-inizia').click(); await settle(40);
  { const a = ult('avvia');
    ok(a && a[1].titolo === 'Seduta · Lunedì' && a[1].inizio === sw.eval('SED.s.inizio') && J(ult('pip')) === J(['pip', true]),
       '«Inizia»: parte il servizio in primo piano (titolo e inizio della seduta) e la finestra mobile è pronta'); }
  ok(N.conferme === 1 && N.chiamate.filter(c => c[0] === 'chiediBatteria').length === 1 && !!sw.localStorage.getItem('tms-batteria-chiesta'),
     'la prima volta chiede di non ottimizzare la batteria, spiegandolo');
  /* battiti presi dal servizio mentre la pagina era ferma (schermo spento 10 minuti) */
  sw.eval('SED.s.inizio=Date.now()-605000; NAT.ultimo=SED.s.inizio;');   /* la seduta è iniziata 10 minuti fa */
  const t0 = sw.eval('SED.s.inizio');
  sw.eval('sedCampione(' + (t0 + 1000) + ', 100); sedCampione(' + (t0 + 6000) + ', 102);');   /* la pagina era viva nei primi 10 secondi */
  for (let s = 1; s <= 600; s++) N.campioni.push([t0 + s * 1000, 110 + (s % 20)]);
  sw.eval('fcVisibilita(false)'); await settle(40);
  { const sc = JSON.parse(sw.eval('JSON.stringify(SED.s.secchi)'));
    const chiavi = Object.keys(sc).map(Number).sort((a, b) => a - b);
    ok(sc[0][0] === 100 && sc[0][1] === 1 && sc[1][0] === 102 && sc[1][1] === 1, 'tornando attiva la pagina tiene i suoi campioni dove c\'erano (niente doppioni)');
    ok(chiavi.length === 121 && chiavi.every((k, i) => k === i) && sc[2][2] === 1, 'i battiti del servizio riempiono i 10 minuti a schermo spento: nessun buco nella traccia'); }
  { const prima = N.chiamate.filter(c => c[0] === 'campioni').length; sw.eval('fcVisibilita(false)'); await settle(30);
    const ul = ult('campioni');
    ok(N.chiamate.filter(c => c[0] === 'campioni').length === prima + 1 && ul[1].da === t0 + 600000 && Object.keys(JSON.parse(sw.eval('JSON.stringify(SED.s.secchi)'))).length === 121,
       'al giro dopo chiede solo i battiti nuovi (dopo l\'ultimo preso)'); }
  /* finestra mobile: vista compatta */
  sw.eval('FC.id="AA"; FC.bpm=148;');
  sw.eval('startTimer("Squat con bilanciere", 90)'); await settle(10);
  sw.tmsInPip(true); await settle(10);
  { const v = sd.getElementById('pip-vista'), ids = () => (N.azioni || []).map(x => x.id).join();
    ok(sd.body.classList.contains('in-pip') && v.hidden === false && /148/.test(v.querySelector('.pip-bpm').textContent) && v.querySelector('.pip-bpm.z4') &&
       /Squat con bilanciere/.test(v.querySelector('.pip-cosa').textContent) && /^1:(29|30)$/.test(v.querySelector('.pip-rec b').textContent) && /\d/.test(v.querySelector('.pip-t').textContent),
       'finestra mobile: la scheda (battito col colore della zona, recupero che scende, esercizio attuale, tempo dell\'allenamento)');
    ok(ids() === 'pausa,piu,stop', 'finestra mobile: col recupero in corso i pulsanti sono Pausa, +15 s e Ferma (' + ids() + ')');
    sw.tmsPipAzione('pausa'); await settle(10);
    ok(sw.eval('timerPaused') === true && ids() === 'riprendi,piu,stop' && v.querySelector('.pip-rec.pausa'), 'finestra mobile: «Pausa» ferma il recupero (cifra spenta) e il pulsante diventa «Riprendi»');
    const r0 = sw.eval('timerResta()'); sw.tmsPipAzione('piu'); await settle(10);
    ok(sw.eval('timerResta()') === r0 + 15, 'finestra mobile: «+15 s» allunga il recupero');
    sw.tmsPipAzione('stop'); await settle(10);
    ok(!sd.getElementById('tbar').classList.contains('show') && ids() === 'avvia' && !v.querySelector('.pip-rec'), 'finestra mobile: «Ferma» chiude il recupero; resta «Avvia recupero»');
    sw.tmsPipAzione('avvia'); await settle(10);
    ok(sw.eval('timerResta()') === sw.eval('restSec("2:00")') && sd.getElementById('t-ex').textContent === 'Squat con bilanciere' && ids() === 'pausa,piu,stop',
       'finestra mobile: «Avvia recupero» fa partire il recupero della scheda (2:00) per l\'esercizio attuale'); }
  sw.tmsInPip(false); await settle(20);
  ok(!sd.body.classList.contains('in-pip') && sd.getElementById('pip-vista').hidden === true, 'uscendo dalla finestra mobile la pagina torna normale');
  sw.eval('timerClose(); FC.id=""; FC.bpm=null;');
  /* «Fine seduta»: prima si prendono i battiti del servizio, poi si chiude e il servizio si ferma */
  N.campioni.push([t0 + 601000, 140]);
  sd.getElementById('sed-fine').click(); await settle(10); sd.getElementById('sed-ok').click(); await settle(60);
  { const f = JSON.parse(sw.eval('(function(s){ return s? JSON.stringify({giorno:s.giorno, fcMedia:s.fcMedia, fcPicco:s.fcPicco, fc:s.fc, fcPasso:s.fcPasso, dispositivo:s.dispositivo, durataSec:s.durataSec, hr:s.hr, inizio:s.inizio}) : "null"; })(SEDUTE_PESI_FC[SEDUTE_PESI_FC.length-1])'));
    ok(f && f.fc.length >= 120 && f.fc.slice(0, 120).every(v => v != null) && f.fcPicco === 140, 'la seduta chiusa porta la traccia completa, coi battiti a schermo spento');
    ok(J(N.chiamate.slice(-2)) === J([['ferma'], ['pip', false]]), '«Fine seduta»: il servizio si ferma e niente più finestra mobile'); }
  /* annulla seduta: il servizio si ferma */
  sd.getElementById('barra-ind').click(); await settle(20); sd.getElementById('barra-ind').click(); await settle(20);
  sw.eval('sedInizia("Lunedì")'); await settle(20);
  ok(ult('avvia') && N.conferme === 1, 'seduta nuova: il servizio riparte, la batteria non si richiede più');
  await sw.eval('sedAnnulla()'); await settle(20);
  ok(J(N.chiamate.slice(-2)) === J([['ferma'], ['pip', false]]), '«annulla seduta»: il servizio si ferma');
  /* Cardio: «Avvia registrazione» e «annulla registrazione» */
  sw.eval('FC.disc="Corsa"; fcVarScegli("Corsa", 1); fcApri(); fcRegistra();'); await settle(30);
  ok(ult('avvia')[1].titolo === 'Corsa · Tapis roulant' && ult('avvia')[1].gps === false && J(ult('pip')) === J(['pip', true]), 'Cardio: «Avvia» avvia il servizio (titolo con disciplina e sottocategoria; al chiuso senza GPS)');
  await sw.eval('fcAnnullaReg()'); await settle(20);
  ok(J(N.chiamate.slice(-2)) === J([['ferma'], ['pip', false]]), 'Cardio: «annulla registrazione» ferma il servizio');
  N.campioni.length = 0;
  sw.eval('fcRegistra(); FC.reg.inizio=Date.now()-125000; NAT.ultimo=FC.reg.inizio;'); await settle(20);
  const r0 = sw.eval('FC.reg.inizio');
  for (let s = 1; s <= 120; s++) N.campioni.push([r0 + s * 1000, 130]);
  sd.getElementById('fc-fine').click(); await settle(60);
  { const c = JSON.parse(sw.eval('JSON.stringify(FC.chiudi)'));
    ok(c && c.fcMedia === 130 && c.fc.length >= 24 && c.fc.every(v => v === 130) && J(N.chiamate.slice(-2)) === J([['ferma'], ['pip', false]]),
       'Cardio: a «Fine» la traccia ha i battiti del servizio e il servizio si ferma'); }
  ok(sw.eval('TT.en["Per non perdere il battito con lo schermo spento, durante la seduta Android deve lasciare lavorare l’app. Nella prossima finestra tocca «Consenti». Fuori dalle sedute l’app non lavora in sottofondo."]') !== undefined,
     'la spiegazione della batteria ha la traduzione');
  sw.close();
}

console.log('--- T13: rapporto di composizione corporea (PDF da una pesata) ---');
{
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'prova', nome: 'Cliente Prova', creato: '2026-01-01' }], active: 'prova' }));
  await fsmem.writeFile('TMS_Dati/prova/scheda.json', J({ settimanale: [], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/prova/storico.json', '[]');
  await fsmem.writeFile('TMS_Dati/prova/corpo.json', J({ dati_utente: { nome: 'Cliente Prova', sesso: 'M', altezza: 180, nascita: '1995-03-01', livello_attivita: 1.5 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/prova/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem); await settle(300);
  const w = dom.window, d = w.document; w.alert = () => {}; w.confirm = () => true;
  /* valori inventati */
  const IMP = [24.0, 340.0, 350.0, 280.0, 285.0, 19.0, 300.0, 310.0, 250.0, 255.0];
  const P = (data, ora, peso, x) => Object.assign({ id: data + 'T' + ora + '|' + peso, data: data, ora: ora, peso: peso }, x || {});
  const pes = [P('2026-11-09', '07:00', 72.9, { grasso: 16.2, acqua: 61.4, muscolo: 57.0, ossa: 4.1, proteine: 16.7, visc: 3, bmr: 1690, eta_met: 29, imp: IMP }),
    P('2026-11-16', '07:00', 72.4, { grasso: 15.8, acqua: 61.7, muscolo: 56.8, ossa: 4.1, proteine: 16.8, visc: 3, bmr: 1685, eta_met: 28, imp: IMP }),
    P('2026-11-17', '07:00', 72.2)];
  await w.eval('importaPesate(' + J(pes) + ')'); await settle(100);
  ok(J(w.eval('fasceGrasso("M",26)')) === '[8,20,25]' && J(w.eval('fasceGrasso("F",45)')) === '[23,34,40]' && J(w.eval('fasceGrasso("M",70)')) === '[13,25,30]',
     'fasce del grasso (Gallagher 2000) per sesso ed età');
  { const c = JSON.parse(w.eval('JSON.stringify(compDaPesata(' + J(pes[1]) + ', DOC.dati_utente))'));
    const magra = 72.4 - 72.4 * 0.158, acqua = 0.617 * 72.4;
    ok(Math.abs(c.magra - magra) < 1e-9 && Math.abs(c.scheletrico - (acqua * 0.834 - 2.627)) < 1e-9 && Math.abs(c.sottocutaneo - (15.8 * -0.0002 + 0.72) * 15.8) < 1e-9 && Math.abs(c.fabbisogno - 1685 * 1.5) < 1e-9,
       'valori derivati come FitDays: massa magra, muscolo scheletrico, sottocutaneo; fabbisogno = basale × attività'); }
  { const h = w.eval('htmlRapportoCorpo(DOC.pesate.find(function(p){return p.data==="2026-11-16";}))');
    const box = d.createElement('div'); box.innerHTML = h;
    const on = [...box.querySelectorAll('.comp-griglia div')].map((x, i) => x.classList.contains('on') ? i : -1).filter(i => i >= 0);
    ok(/Cliente Prova/.test(box.textContent) && /15,8/.test(box.textContent) && /72,4/.test(box.textContent) && on.length === 1 && on[0] === 4 && /Equilibrato/.test(box.querySelector('.comp-griglia div.on').textContent),
       'rapporto: anagrafica, valori, tipo di corpo (BMI 22,3 e grasso nella norma → «Equilibrato»)');
    ok(box.querySelectorAll('.comp-imp tbody tr').length === 2 && /−0,5/.test(box.querySelector('.comp-tab').textContent) && box.querySelectorAll('.comp-sett tbody tr').length === 2,
       'rapporto: misure grezze (20 e 100 kHz), differenza dalla pesata prima, medie settimanali dello Storico misure');
    ok(!/punteggio/i.test(box.textContent) && box.querySelectorAll('.comp-linea').length === 2, 'rapporto: andamento di peso e grasso; niente punteggio inventato');
    { const fig = box.querySelector('.comp-figura');
      ok(fig && fig.querySelectorAll('circle[fill="#d4a017"]').length === 8 && fig.querySelectorAll('polyline').length === 8 && /72,4 kg/.test(fig.textContent) && /BMI 22,3/.test(fig.textContent) && /Muscolo scheletrico/.test(fig.textContent),
         'rapporto: figura del corpo con gli 8 elettrodi e otto valori collegati da linee (peso, BMI, grasso, muscolo…)');
      /* impaginazione (18/11/2026): la nota sotto la figura sta fuori dal disegno (nel PDF usciva tagliata),
         la freccetta del valore è sotto il numero, la nota a piè di pagina segue il contenuto */
      ok(!/elettrodi/.test(fig.textContent) && /elettrodi/.test(box.querySelector('.comp-hero .comp-fig-nota').textContent) &&
         [...box.querySelectorAll('.comp-segno')].every(s => s.querySelector('i') && !/▾/.test(s.textContent)) && box.querySelector('.comp-pg > .comp-nota') !== null,
         'rapporto: nota della figura fuori dal disegno, freccetta del valore sotto il numero, nota a piè di pagina in fondo al contenuto');
      /* figura maschile o femminile secondo il sesso del profilo (25/11/2026), la stessa dell'app del telefono */
      const conSesso = s => w.eval('(function(){ var o=DOC.dati_utente.sesso; DOC.dati_utente.sesso=' + JSON.stringify(s) + '; var h=figuraCorpo({peso:70,bmi:22}, "", true); DOC.dati_utente.sesso=o; return h; })()');
      const figM = conSesso('M'), figF = conSesso('F');
      ok(figM !== figF && (figF.match(/<path d="M50 2\.6/g) || []).length === 1 && !/M50 2\.6/.test(figM) && (figM.match(/fill="#d4a017"/g) || []).length === 8 && (figF.match(/fill="#d4a017"/g) || []).length === 8,
         'rapporto: figura maschile o femminile (capelli, spalle, vita, fianchi) secondo il sesso del profilo, sempre con gli 8 elettrodi');
      { const apk = fs.readFileSync(path.join(ROOT, 'app-android', 'web', 'index.html'), 'utf8'), pc = fs.readFileSync(path.join(ROOT, 'src', 'app', '09d-rapporto-corpo.js'), 'utf8');
        const blocco = s => { const t = s.replace(/\r\n/g, '\n'), i = t.indexOf('const SAGOME={'), j = t.indexOf('el:S.el}; }'); return i >= 0 && j > i ? t.slice(i, j) : ''; };
        ok(blocco(pc) !== '' && blocco(pc) === blocco(apk), 'figure del corpo: le sagome (uomo e donna) sono le stesse nel TMS sul PC e nell\'app del telefono'); } } }
  { const h = w.eval('htmlRapportoCorpo(DOC.pesate.find(function(p){return p.data==="2026-11-17";}))');
    ok(/solo il peso/.test(h) && /72,2/.test(h), 'rapporto di una pesata col solo peso: lo dice, senza errori'); }
  /* dal tab Corpo: 📄 sulla riga → anteprima → PDF */
  w.eval('showTab("corpo")');
  ok(d.querySelectorAll('#pesate-box [data-reppes]').length === 4, 'tab Corpo: 📄 su ogni pesata e «Rapporto dell\'ultima»');
  /* 18/11/2026: il tipo di corpo del rapporto anche nel tab Corpo, grande, a destra dei quattro grafici */
  { w.eval('DOC.dati_utente.peso=80; DOC.dati_utente.massa_grassa=0.15; DOC.dati_utente.massa_muscolare=64; renderCorpo();');
    const tc = d.querySelector('#panel-corpo .corpo-graf > .tipo-corpo');
    const on = tc && tc.querySelector('.comp-griglia div.on'), nome = tc && tc.querySelector('.tipo-corpo__nome');
    ok(tc && d.querySelector('#panel-corpo .corpo-graf > .chart-grid--corpo') && tc.querySelector('svg.comp-figura') && on && nome && on.textContent === nome.textContent && /80,0 kg/.test(tc.textContent),
       'tab Corpo: riquadro «Tipo di corpo» accanto ai 4 grafici, con la figura coi valori di oggi e la casella giusta (' + (on ? on.textContent : '—') + ')');
    ok(/style="fill:var\(--ink\)"/.test(tc.querySelector('svg.comp-figura').outerHTML) && tc.querySelector('[data-spieg="tipocorpo"]'),
       'tab Corpo: la figura prende i colori del tema (leggibile anche di notte) e ha il suo «?»'); }
  d.querySelector('#pesate-box [data-reppes="2026-11-16T07:00|72.4"]').click(); await settle(30);
  ok(d.querySelector('#modal .comp-anteprima .comp-pg') !== null && d.getElementById('comp-pdf') !== null, '📄: anteprima del rapporto con «Scarica PDF»');
  w.eval('window.html2canvas=function(){ return Promise.resolve({width:16,height:22,toDataURL:function(){ return "data:image/jpeg;base64,/9j/AAAA"; }}); };' +
    'window.__dl=null; window.__oc=HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){ if(this.download){ window.__dl=this.download; return; } return window.__oc.call(this); };');
  await w.eval('pdfRapportoCorpo("2026-11-16T07:00|72.4")'); await settle(30);
  ok(w.eval('window.__dl') === 'Composizione_Cliente_Prova_2026-11-16.pdf' && d.getElementById('pdf-stage') === null, 'Scarica PDF: file «Composizione_<nome>_<data>.pdf», la pagina di lavoro viene tolta');
  w.eval('HTMLAnchorElement.prototype.click=window.__oc; closeModal();');
  ok(errors.length === 0, 'rapporto: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T14: personal (TMS) ↔ cliente (app del telefono) attraverso l\'hub: scheda collegata cifrata, pesate e foto, codici, promemoria, APK nuovo ---');
{
  const PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const J = o => JSON.stringify(o);
  const H = await makeHub();
  const fsmem = makeTmsFS();
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'prova', nome: 'Cliente Prova', creato: '2026-01-01' }], active: 'prova' }));
  await fsmem.writeFile('TMS_Dati/prova/scheda.json', J({ settimanale: [
    { giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 80, rest: '2:00', rir: 2, note: 'fermo in basso', test: false },
    { giorno: 'Lunedì', esercizio: 'Panca piana con bilanciere', serie: 3, rip: 8, peso: 60, rest: '1:30', rir: 2, note: '', test: false }], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/prova/storico.json', '[]');
  await fsmem.writeFile('TMS_Dati/prova/corpo.json', J({ dati_utente: { nome: 'Cliente Prova', sesso: 'M', altezza: 180, nascita: '1995-03-01', useRpe: true }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/prova/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true, hub: H.URL, fetch: H.fetchSolo });
  await settleConnect(dom, fsmem); await settle(200);
  const w = dom.window, d = w.document, avvisiPC = []; w.alert = x => { avvisiPC.push(String(x)); }; w.confirm = () => true;
  const giroPC = () => w.eval('(async function(){ clearTimeout(_telModT); while(_telGiroIn) await new Promise(function(r){ setTimeout(r,20); }); await telGiro(); })()');
  const righePC = () => JSON.parse(w.eval('JSON.stringify(DOC.scheda.settimanale)'));
  const clic = async (id, ms) => { d.getElementById(id).click(); await settle(ms || 300); };
  /* codici e cifratura */
  { const c = await w.eval('telCifra({a:"Squat 80 kg"}, "K7QM3XRPA9TB4WZCHN5D")');
    ok(!/Squat/.test(c) && JSON.parse(c).tms === 'hub', 'cifratura: nel file non si legge niente (solo busta «hub» + dati cifrati)');
    ok(J(await w.eval('telDecifra(' + J(c) + ', "K7QM3XRPA9TB4WZCHN5D")')) === J({ a: 'Squat 80 kg' }), 'cifratura: si rilegge col codice giusto');
    let rotta = false; try { await w.eval('telDecifra(' + J(c.slice(0, c.length - 12) + '"}') + ', "K7QM3XRPA9TB4WZCHN5D")'); } catch (e) { rotta = true; }
    let altro = false; try { await w.eval('telDecifra(' + J(c) + ', "ZZZZZZZZZZZZZZZZZZZZ")'); } catch (e) { altro = true; }
    ok(rotta && altro, 'cifratura: un file rovinato o il codice di un altro cliente vengono rifiutati (sigillo)');
    ok(/^[A-HJ-NP-Z2-9]{20}$/.test(w.eval('telNuovoCodice()')) && /^[A-HJ-NP-Z2-9]{24}$/.test(w.eval('telNuovoCodice(24)')) && w.eval('telCodiceBello("k7qm3xrpa9tb4wzchn5d")') === 'K7QM-3XRP-A9TB-4WZC-HN5D',
       'codici: 20 segni per il cliente, 24 per il recupero del personal, senza I, O, 0, 1, mostrati a gruppi di quattro');
    const a = JSON.parse(await w.eval('telIdentita("K7QM3XRPA9TB4WZCHN5D").then(function(x){ return JSON.stringify({id:x.id, g:x.gettone}); })'));
    const b = JSON.parse(await w.eval('telIdentita("ZZZZZZZZZZZZZZZZZZZZ").then(function(x){ return JSON.stringify({id:x.id, g:x.gettone}); })'));
    ok(/^[0-9a-f]{16}$/.test(a.id) && /^[A-Za-z0-9_-]{43}$/.test(a.g) && a.id !== b.id && a.g !== b.g && !a.g.includes('K7QM'),
       'dal codice si ricavano id del legame e gettone d\'accesso (diversi per ogni codice, senza ripeterlo)'); }
  /* unione campo per campo (funzioni pure) */
  { const r = JSON.parse(w.eval('JSON.stringify(telUnisci(' +
      'telTimbra([{uid:"a",giorno:"L",esercizio:"X",serie:3,rip:5,peso:80}], {}, {righe:[{uid:"a",giorno:"L",esercizio:"X",serie:3,rip:5,peso:70,rir:null,note:"",rest:"",test:false,pos:0,del:0,t:{giorno:1,esercizio:1,serie:1,rip:1,peso:1,rir:1,note:1,rest:1,test:1,pos:1,del:1}}],sedute:{}}, 100),' +
      '{righe:[{uid:"a",giorno:"L",esercizio:"X",serie:3,rip:8,peso:70,rir:null,note:"",rest:"",test:false,pos:0,del:0,t:{giorno:1,esercizio:1,serie:1,rip:50,peso:1,rir:1,note:1,rest:1,test:1,pos:1,del:1}},' +
      '{uid:"b",giorno:"L",esercizio:"Y",serie:1,rip:1,peso:1,rir:null,note:"",rest:"",test:false,pos:1,del:0,t:{}}],sedute:{}}))'));
    ok(r.righe.length === 2 && r.righe[0].peso === 80 && r.righe[0].rip === 8 && r.righe[1].uid === 'b',
       'unione: campo per campo vince l\'ultima modifica (peso cambiato qui, ripetizioni là: restano tutti e due) e le righe nuove dell\'altro entrano'); }
  /* il vecchio collegamento con la cartella di Drive: settimana e ombra restano, il codice unico sparisce */
  w.eval('localStorage.setItem("tms-telefono", ' + J(J({ codice: 'K7QM3XRPA9TB4WZC', profili: { prova: { settimana: 3, ricevute: ['x1'] } } })) + '); TEL=null;');
  ok(w.eval('telStato().v') === 2 && !w.eval('telStato().codice') && w.eval('telStato().profili.prova.settimana') === 3 && !w.eval('telCollegato(telProf("prova"))'),
     'dal collegamento con Google Drive: il codice unico sparisce, la settimana del profilo resta, va ricollegato');
  w.eval('localStorage.removeItem("tms-telefono"); TEL=null;');
  /* attivazione come personal */
  w.eval('showTab("allenamento")');
  ok(!d.getElementById('tel-riga'), 'tab Pesi: finché il profilo non è collegato, nessuna riga del telefono');
  await w.eval('impostazioniModal()'); await settle(30);
  ok(d.getElementById('imp-hub-indirizzo') && d.getElementById('imp-hub-codice') && d.getElementById('imp-hub-collega') && !d.getElementById('imp-hub-crea') && /lo crea l'app per PC/.test(d.getElementById('imp-tel').textContent) &&
     !d.getElementById('imp-tel-prof') && !/Google Drive|cartella/i.test(d.getElementById('imp-tel').textContent),
     '⚙ Impostazioni: prima si attiva il TMS come personal col SUO hub; nel browser non si crea (lo fa l\'app per PC): ci si collega con indirizzo e codice; niente più cartella');
  /* «Ho già un hub»: senza indirizzo non si va avanti; poi prima le condizioni d'uso (15e-kit.js, 06/12/2026) */
  d.getElementById('imp-hub-codice').value = 'sbagliato'; await clic('imp-hub-collega', 60);
  ok(!d.getElementById('cond-ok') && avvisiPC.some(x => /nome o l'indirizzo del tuo hub/.test(x)), 'ho già un hub: senza il nome dell\'hub lo dice e non va avanti');
  d.getElementById('imp-hub-indirizzo').value = ' Prova-PT '; await clic('imp-hub-collega', 60);
  { const tx = (d.getElementById('modal') || {}).textContent || '';
    ok(d.getElementById('cond-ok') && d.getElementById('cond-accetta') && d.getElementById('cond-accetta').disabled && /il titolare del trattamento sei tu/.test(tx) && /tuo account Cloudflare/.test(tx) && /non vede i dati dei tuoi clienti/.test(tx) && /art\. 28/.test(tx),
       'attiva: prima le condizioni d\'uso (versione 2: l\'hub è sull\'account del personal, titolare dei dati dei suoi clienti; l\'autore non li vede); «Accetto» spento finché non si spunta'); }
  await clic('cond-indietro', 60);
  ok(!w.eval('telPersonal()') && d.getElementById('imp-hub-codice').value === 'sbagliato' && d.getElementById('imp-hub-indirizzo').value === ' Prova-PT ' && H.sql.prepare('SELECT COUNT(*) AS n FROM personal').get().n === 0,
     'attiva: tornando indietro senza accettare non si attiva niente e quello che si è scritto resta nei campi');
  await clic('imp-hub-collega', 60); d.getElementById('cond-ok').click(); await clic('cond-accetta');
  ok(!w.eval('telPersonal()') && avvisiPC.some(x => /invito/.test(x)), 'attivazione: con un codice d\'invito sbagliato non si attiva e lo dice');
  d.getElementById('imp-hub-codice').value = 'invi-topr-ova1'; await clic('imp-hub-collega', 60); d.getElementById('cond-ok').click(); await clic('cond-accetta');
  ok(w.eval('telPersonal() && telPersonal().hub') === 'https://tms-hub.prova-pt.workers.dev' && /tms-hub\.prova-pt\.workers\.dev/.test((d.getElementById('imp-hub-stato') || {}).textContent || '') && !d.getElementById('imp-hub-aggiorna'),
     'attivazione: il TMS si ricorda l\'indirizzo del suo hub (dal nome corto) e lo mostra; nel browser niente «Aggiorna l\'hub»');
  const REC = w.eval('telPersonal() && telPersonal().codice');
  { const c = JSON.parse(w.eval('JSON.stringify((telPersonal()||{}).condizioni||null)'));
    ok(c && c.versione === w.eval('COND_VERSIONE') && /^\d{4}-\d{2}-\d{2}T/.test(c.data) && d.getElementById('imp-tel-cond-stato') && /accettate il/.test(d.getElementById('imp-tel-cond-stato').textContent),
       'attivazione: si salvano il giorno e la versione delle condizioni accettate, e le Impostazioni le mostrano'); }
  ok(/^[A-HJ-NP-Z2-9]{24}$/.test(REC || '') && H.sql.prepare('SELECT COUNT(*) AS n FROM personal').get().n === 1 && H.sql.prepare("SELECT usato FROM inviti WHERE codice='INVITOPROVA1'").get().usato > 0,
     'attivazione: col codice d\'invito il TMS diventa personal sull\'hub (invito consumato)');
  ok(d.getElementById('imp-tel-rec') && d.getElementById('imp-tel-rec').textContent === w.eval('telCodiceBello(' + J(REC) + ')') && /PC nuovo/.test(d.getElementById('imp-tel').textContent),
     'attivazione: compare il codice di recupero, da conservare per passare a un PC nuovo');
  ok(!JSON.stringify(H.sql.prepare('SELECT * FROM personal').all()).includes(REC), 'hub: del personal ha solo un numero e l\'impronta del gettone, mai il codice di recupero');
  /* collega il profilo */
  ok(d.getElementById('imp-tel-prof'), '⚙ Impostazioni: «Collega un telefono» per il profilo attivo');
  await clic('imp-tel-prof', 400);
  const P = JSON.parse(w.eval('JSON.stringify(telProf("prova"))')), LID = P.lid, CODICE = P.codice;
  for (let k = 0; k < 40 && !H.file(LID, 'dal-pc/scheda.json'); k++) await settle(100);
  ok(/^[A-HJ-NP-Z2-9]{20}$/.test(CODICE) && /^[0-9a-f]{16}$/.test(LID) && d.getElementById('imp-tel-codice') && d.getElementById('imp-tel-codice').textContent === w.eval('telCodiceBello(' + J(CODICE) + ')'),
     'collega: il profilo prende il SUO codice (20 segni) da scrivere sul telefono del cliente');
  { const l = H.sql.prepare('SELECT * FROM legami').get();
    ok(l && l.lid === LID && !String(l.etichetta).includes('Cliente Prova') && !String(l.etichetta).includes(CODICE), 'hub: il legame ha l\'etichetta cifrata (né nome né codice in chiaro)'); }
  w.eval('closeModal(); showTab("allenamento")');
  ok(H.file(LID, 'dal-pc/scheda.json') && H.file(LID, 'dal-pc/stato.json') && !/Squat/.test(H.file(LID, 'dal-pc/scheda.json')),
     'collega: la scheda dei Pesi va sull\'hub nel legame del profilo, cifrata');
  { const r = righePC(); ok(r.length === 2 && r[0].uid && r[1].uid && r[0].uid !== r[1].uid, 'collega: ogni riga della scheda Pesi prende un id suo'); }
  ok(d.getElementById('tel-riga') && /collegata/.test(d.getElementById('tel-riga').textContent) && !d.getElementById('tel-manda'), 'tab Pesi: riga «Scheda collegata al telefono», nessun pulsante da premere');
  { const cod = d.getElementById('imp-tel-codice');
    ok(cod && cod.parentElement.classList.contains('imp-codice') && !cod.closest('.gruppo') && cod.parentElement.querySelector('.gruppo #imp-tel-copia'),
       'impostazioni: il codice del telefono sta fuori dal gruppo dei pulsanti (la riga va a capo invece di uscire dalla finestra)'); }
  /* kit di benvenuto del cliente (15e-kit.js, 06/12/2026) */
  { await w.eval('impostazioniModal()'); await settle(30);
    ok(d.getElementById('imp-tel-kit') && d.getElementById('imp-tel-kit').closest('.imp-codice-azioni') && d.getElementById('imp-tel-togli').closest('.imp-codice-azioni') && d.getElementById('imp-tel-copia').closest('.imp-codice'),
       'impostazioni: sotto il codice del cliente «Kit di benvenuto», «Nuovo codice» e «Stacca» su una riga a parte (accanto al codice solo Copia e QR)');
    w.eval('localStorage.removeItem("tms-titolare")');
    await clic('imp-tel-kit', 60);
    const pag = () => [...d.querySelectorAll('#kit-anteprima .kit-pg')];
    const testo = () => (d.getElementById('kit-anteprima') || {}).textContent || '';
    ok(pag().length === 5 && testo().includes(w.eval('telCodiceBello(' + J(CODICE) + ')')) && d.querySelectorAll('#kit-anteprima .qr-svg').length === 2 &&
       /Informativa sul trattamento/.test(testo()) && /Consenso al trattamento/.test(testo()) && /Domande prima di cominciare/.test(testo()) && /La tua storia e i tuoi obiettivi/.test(testo()),
       'kit: cinque fogli (installazione, informativa, consenso, domande, storia e obiettivi) coi due QR e il codice del cliente');
    ok(testo().includes('github.io/TMS/APP/') && w.eval('KIT_APP_URL.toUpperCase()').length <= 61 && w.eval('qrMatrice(KIT_APP_URL.toUpperCase()).length') >= 21 &&
       fs.existsSync(path.join(ROOT, 'docs', 'APP', 'index.html')) && /scheda\/versione\.json/.test(fs.readFileSync(path.join(ROOT, 'docs', 'APP', 'index.html'), 'utf8')),
       'kit: il QR «Scarica l\'app» porta alla pagina fissa del sito docs/APP (in maiuscolo: entra nel QR alfanumerico), che legge l\'ultimo APK da versione.json');
    { const app = fs.readFileSync(path.join(ROOT, 'docs', 'APP', 'index.html'), 'utf8');
      ok(app.includes('href="web/"') && !app.includes('workers.dev') && /'docs', 'APP', 'web'/.test(fs.readFileSync(path.join(ROOT, 'hub', 'prepara-app.cjs'), 'utf8')) &&
         /prepara-app\.cjs/.test(fs.readFileSync(path.join(ROOT, 'tools', 'pubblica.js'), 'utf8')) && !/pubblica-hub\.cjs', \{/.test(fs.readFileSync(path.join(ROOT, 'tools', 'pubblica.js'), 'utf8')),
         'pagina del sito: per l\'iPhone apre la web app sul sito (docs/APP/web/, la prepara la pubblicazione), una sola per tutti gli hub'); }
    ok(/L'hub del tuo personal: prova-pt/.test(testo()) && /scrivi l'hub e il codice/.test(testo()), 'kit: col QR e il codice c\'è anche l\'hub del personal da scrivere');
    ok(/il tuo personal/.test(pag()[1].textContent) && pag()[1].querySelectorAll('.kit-riga').length >= 4, 'kit: senza i dati del personal l\'informativa ha le righe da completare a mano');
    d.getElementById('kit-nome').value = 'Mario Rossi PT'; d.getElementById('kit-email').value = 'mario@example.com'; d.getElementById('kit-nome').dispatchEvent(new w.Event('change')); await settle(30);
    ok(pag()[1].textContent.includes('Mario Rossi PT') && pag()[2].textContent.includes('Mario Rossi PT') && JSON.parse(w.eval('localStorage.getItem("tms-titolare")')).nome === 'Mario Rossi PT' &&
       w.eval('BK_IMPOSTAZIONI.includes("tms-titolare")'), 'kit: i dati del personal (titolare) entrano in informativa e consenso, restano su questo PC e vanno nei backup');
    ok(!/Firma del genitore/.test(pag()[2].textContent) && pag()[2].textContent.includes('Cliente Prova'), 'kit: cliente maggiorenne (nato nel 1995): il consenso porta il suo nome e niente firma del genitore');
    w.eval('DOC.dati_utente.nascita="2012-05-01"'); await clic('kit-indietro', 60); await clic('imp-tel-kit', 60);
    ok(/Firma del genitore/.test(pag()[2].textContent) && /Firma del genitore/.test(pag()[3].textContent), 'kit: cliente minorenne: consenso e domande con la firma del genitore');
    w.eval('DOC.dati_utente.nascita="1995-03-01"');
    d.getElementById('kit-lingua').value = 'en'; d.getElementById('kit-lingua').dispatchEvent(new w.Event('change')); await settle(30);
    ok(/Your welcome kit/.test(testo()) && /Privacy notice/.test(testo()) && /Questions before starting/.test(testo()), 'kit: si può fare anche in inglese');
    d.getElementById('kit-lingua').value = 'it'; d.getElementById('kit-lingua').dispatchEvent(new w.Event('change')); await settle(30);
    w.eval('window.__n=0; window.html2canvas=function(){ window.__n++; return Promise.resolve({width:16,height:22,toDataURL:function(){ return "data:image/jpeg;base64,/9j/AAAA"; }}); };' +
      'window.__dl=null; window.__oc=HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){ if(this.download){ window.__dl=this.download; return; } return window.__oc.call(this); };');
    await clic('kit-pdf', 300);
    ok(w.eval('window.__dl') === 'Kit_benvenuto_Cliente_Prova.pdf' && w.eval('window.__n') === 5, 'kit: «Scarica il PDF» fa un PDF di cinque fogli A4 (Kit_benvenuto_<cliente>.pdf)');
    w.eval('HTMLAnchorElement.prototype.click=window.__oc; delete window.html2canvas;');
    await clic('kit-indietro', 60);
    ok(d.getElementById('imp-tel'), 'kit: «Torna alle Impostazioni»'); }
  /* condizioni d'uso per chi era già personal prima del 06/12/2026 */
  { w.eval('delete telPersonal().condizioni; telSalva()'); await w.eval('impostazioniModal()'); await settle(30);
    ok(/Leggi e accetta/.test(d.getElementById('imp-tel').textContent) && /titolare/.test(d.getElementById('imp-tel-cond-stato').textContent),
       'condizioni: chi era già personal le trova da accettare nelle Impostazioni (non bloccano niente)');
    await clic('imp-tel-cond', 60); d.getElementById('cond-ok').click(); await clic('cond-accetta', 100);
    ok(w.eval('condInRegola()') && /accettate il/.test(d.getElementById('imp-tel-cond-stato').textContent), 'condizioni: accettate dalle Impostazioni, col giorno e la versione'); }
  /* consenso privacy nel profilo e promemoria nel semaforo */
  { w.eval('closeModal(); showTab("profilo")'); await settle(150); await w.eval('aggiornaSemafori(true)'); await settle(100);
    const sum = () => (d.getElementById('cr-sum-prova') || {}).textContent || '';
    ok(/consenso privacy mancante/.test(sum()), 'semaforo: per un cliente collegato senza il giorno del consenso c\'è «consenso privacy mancante»');
    w.eval('anagraficaModal()');
    ok(d.getElementById('m-consenso') && d.getElementById('m-consenso-mio'), 'Modifica parametri: il giorno del consenso privacy, oppure «non serve: è il mio profilo»');
    d.getElementById('m-consenso').value = '2026-12-06'; d.getElementById('m-ok').click(); await settle(600);
    ok(J(JSON.parse(w.eval('JSON.stringify(DOC.dati_utente.consenso)'))) === J({ data: '2026-12-06', versione: w.eval('KIT_VERSIONE') }),
       'consenso: si salvano solo il giorno scritto e la versione del testo firmato (dati scritti)');
    ok(!w.eval('JSON.stringify(costruisciSchedaJSON({}, true))').includes('consenso'), 'consenso: non va al telefono');
    await w.eval('aggiornaSemafori(true)'); await settle(100);
    ok(!/consenso privacy mancante/.test(sum()), 'semaforo: col giorno del consenso il promemoria sparisce');
    w.eval('anagraficaModal()'); d.getElementById('m-consenso-mio').click(); d.getElementById('m-ok').click(); await settle(100);
    ok(J(JSON.parse(w.eval('JSON.stringify(DOC.dati_utente.consenso)'))) === J({ mio: true }), 'consenso: per il profilo del personal «non serve»');
    w.eval('anagraficaModal()'); d.getElementById('m-consenso-mio').click(); d.getElementById('m-consenso').value = '2026-12-06'; d.getElementById('m-ok').click(); await settle(100);
    w.eval('closeModal(); showTab("allenamento")'); }
  /* Profilo › Modifica parametri a gruppi e foglio del consenso (06/12/2026): scaricare quello da firmare, caricare quello
     firmato (nella cartella del profilo, nei backup e nel cliente esportato), aprirlo col programma del PC, toglierlo */
  { const oggi = w.eval('dataOggi()'), FOGLIO = 'consenso_' + oggi + '.pdf', DOCF = 'TMS_Dati/prova/documenti/' + FOGLIO, BYTES = [37, 80, 68, 70, 45, 49, 46, 52, 10, 1, 2, 3];
    const cons = () => JSON.parse(w.eval('JSON.stringify(DOC.dati_utente.consenso||null)'));
    const testoF = k => { const v = fsmem._files.get(k); return v == null ? null : (typeof v === 'string' ? v : Buffer.from(v).toString('utf8')); };
    const uguali = (v, x) => !!v && typeof v !== 'string' && v.length === x.length && x.every((y, i) => v[i] === y);
    w.eval('window.__av=[]; window.__avPrima=avviso; avviso=function(m){ window.__av.push(String(m)); return Promise.resolve(); }; window.__cfPrima=conferma; conferma=function(){ return Promise.resolve(true); };');
    fsmem.apri = async rel => { w.__aperto = rel; return true; };
    w.eval('delete DOC.dati_utente.consenso; anagraficaModal()');
    const h4 = [...d.querySelectorAll('#modal .anag h4')].map(x => x.textContent);
    ok(J(h4) === J(['Anagrafica', 'Pesi e calcoli', 'Cardio · frequenza cardiaca', 'Obiettivi e recupero', 'Palestra', 'Privacy']) &&
       ['m-nome', 'm-sesso', 'm-altezza', 'm-nascita', 'm-esperienza', 'm-e1rm', 'm-userir', 'm-userpe', 'm-fcrip', 'm-fcmax', 'm-andtel', 'm-pesobj', 'm-sonno', 'm-palestra-id', 'm-consenso', 'm-consenso-mio'].every(id => d.getElementById(id)),
       'Modifica parametri: tutte le voci di prima, a gruppi (Anagrafica, Pesi e calcoli, Cardio, Obiettivi e recupero, Palestra, Privacy)');
    ok(/Mario Rossi PT/.test(d.getElementById('m-tit-sint').textContent) && d.getElementById('m-tit-nome').value === 'Mario Rossi PT' && /non ancora caricato/.test(d.getElementById('m-cons-file').textContent) && d.getElementById('m-cons-carica') && !d.getElementById('m-cons-apri'),
       'Privacy: i dati del titolare già scritti, il foglio firmato non ancora caricato');
    d.getElementById('m-tit-tel').value = '333 1234567'; d.getElementById('m-tit-tel').dispatchEvent(new w.Event('change'));
    ok(JSON.parse(w.eval('localStorage.getItem("tms-titolare")')).telefono === '333 1234567' && JSON.parse(w.eval('localStorage.getItem("tms-titolare")')).nome === 'Mario Rossi PT',
       'Privacy: i dati del titolare si cambiano anche da qui e valgono per tutti (stessa impostazione del kit)');
    /* il foglio da firmare: 2 pagine, col nome scritto nella finestra anche prima di «Salva» */
    w.eval('window.__pg=[]; window.html2canvas=function(pg){ window.__pg.push(pg.textContent); return Promise.resolve({width:16,height:22,toDataURL:function(){ return "data:image/jpeg;base64,/9j/AAAA"; }}); };' +
      'window.__dl=null; window.__oc=HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){ if(this.download){ window.__dl=this.download; return; } return window.__oc.call(this); };');
    d.getElementById('m-nome').value = 'Cliente Nuovo';
    await clic('m-cons-scarica', 300);
    { const pg = w.eval('window.__pg');
      ok(w.eval('window.__dl') === 'Consenso_privacy_Cliente_Nuovo.pdf' && pg.length === 2 && /Informativa/.test(pg[0]) && pg[0].includes('Mario Rossi PT') && pg[1].includes('Cliente Nuovo') && !/Firma del genitore/.test(pg[1]),
         'foglio da firmare: «Scarica il PDF» fa informativa e consenso (2 pagine) col nome scritto nella finestra e i dati del titolare'); }
    d.getElementById('m-cons-lingua').value = 'en'; await clic('m-cons-scarica', 300);
    ok(w.eval('window.__dl') === 'Privacy_consent_Cliente_Nuovo.pdf' && /Privacy notice/.test(w.eval('window.__pg')[2]), 'foglio da firmare: anche in inglese');
    w.eval('HTMLAnchorElement.prototype.click=window.__oc; delete window.html2canvas;');
    d.getElementById('m-nome').value = 'Cliente Prova';
    /* un file che non è un PDF né una foto non entra */
    await w.eval('kitConsensoCarica(new File(["MZ"], "programma.exe", {type:"application/x-msdownload"}))');
    ok(w.eval('window.__av').some(m => /PDF o come foto/.test(m)) && ![...fsmem._files.keys()].some(k => k.startsWith('TMS_Dati/prova/documenti/')), 'foglio firmato: si carica solo un PDF o una foto (JPG o PNG)');
    /* caricato dal pulsante: nella cartella del profilo, così com'è; il giorno della firma vuoto diventa oggi */
    { const inp = d.getElementById('m-cons-input');
      Object.defineProperty(inp, 'files', { configurable: true, value: [w.eval('new File([new Uint8Array(' + J(BYTES) + ')], "scansione firmata.pdf", {type:"application/pdf"})')] });
      inp.dispatchEvent(new w.Event('change')); await settle(600); }
    ok(uguali(fsmem._files.get(DOCF), BYTES), 'foglio firmato: salvato così com\'è in documenti/ nella cartella del cliente (consenso_<giorno>.pdf)');
    ok(J(cons()) === J({ data: oggi, versione: w.eval('KIT_VERSIONE'), file: FOGLIO }) && d.getElementById('m-consenso').value === oggi && /caricato il/.test(d.getElementById('m-cons-file').textContent) && d.getElementById('m-cons-apri'),
       'foglio firmato: nel profilo solo il nome del file; il giorno della firma, che era vuoto, diventa oggi (si può correggere)');
    ok((testoF('TMS_Dati/prova/corpo.json') || '').includes(FOGLIO), 'foglio firmato: si salva subito, senza aspettare «Salva»');
    await clic('m-cons-apri', 60);
    ok(w.__aperto === DOCF, 'foglio firmato: «Apri» lo apre col programma del PC (ponte tmsFS.apri, col percorso nella cartella dei dati)');
    d.getElementById('m-consenso').value = '2026-12-05'; d.getElementById('m-ok').click(); await settle(600);
    ok(J(cons()) === J({ data: '2026-12-05', versione: w.eval('KIT_VERSIONE'), file: FOGLIO }) && w.eval('DOC.dati_utente.nome') === 'Cliente Prova',
       'Modifica parametri › Salva: il giorno corretto e il foglio firmato restano insieme');
    ok(!w.eval('JSON.stringify(costruisciSchedaJSON({}, true))').includes('consenso'), 'foglio firmato: non va al telefono');
    w.eval('showTab("profilo"); profOpen="prova"; renderProfilo();'); await settle(150);
    w.__aperto = null; d.querySelector('[data-pcons="prova"]').click(); await settle(60);
    ok(w.__aperto === DOCF, 'scheda del profilo: «apri il foglio» apre quello firmato');
    { const bk = await leggiTmsb(w, await w.eval('backupCostruisci(null).then(function(r){ return r.bytes; })'));
      ok(bk.file.prova.includes('documenti/' + FOGLIO), 'foglio firmato: va nel backup (profili/<cliente>/documenti/)'); }
    { const g = JSON.parse(await w.eval('pacchettoCostruisci("prova", null).then(function(r){ return pacchettoLeggi(r.bytes, function(){ return Promise.resolve(null); }); }).then(function(p){ return JSON.stringify(p.grezzi.map(function(x){ return x.nome; })); })'));
      ok(g.includes('documenti/' + FOGLIO), 'foglio firmato: va anche nel cliente esportato (.tms)'); }
    /* toglierlo */
    w.eval('anagraficaModal()'); await clic('m-cons-togli', 300);
    ok(!fsmem._files.has(DOCF) && J(cons()) === J({ data: '2026-12-05', versione: w.eval('KIT_VERSIONE') }) && d.getElementById('m-cons-carica') && !d.getElementById('m-cons-apri'),
       'foglio firmato: il cestino lo toglie (il giorno della firma resta)');
    w.eval('closeModal(); avviso=window.__avPrima; conferma=window.__cfPrima; showTab("allenamento")'); delete fsmem.apri; }
  /* Impostazioni › Informazioni: la versione dell'app */
  await w.eval('impostazioniModal()');
  ok(d.getElementById('imp-info') && d.getElementById('imp-info').textContent.includes('v' + w.eval('APP_VERSION')), 'impostazioni: fra le informazioni c\'è la versione dell\'app');
  /* copia dei backup fuori dal PC: cartella scelta col selettore (ponte tmsScambio, qui finto in memoria) */
  { const est = new Map(); let cartella = 'C:\\Users\\x\\OneDrive\\TMS backup';
    w.tmsScambio = { cartella: async () => cartella, scegli: async () => cartella, scollega: async () => { cartella = ''; },
      scrivi: async (n, tx) => { est.set(n, tx); }, elenca: async r => estElenca(est, r), leggi: async n => estLeggi(est, n), togli: async n => { est.delete(n); } };
    w.eval('localStorage.removeItem("tms-bk-esterno")');
    ok(await w.eval('bkEstCartella()') === '', 'backup fuori dal PC: una cartella rimasta dal vecchio scambio con Drive non si usa da sola');
    await w.eval('impostazioniModal()');
    ok(d.getElementById('imp-bk') && /nessuna/.test(d.getElementById('imp-bk-cartella').textContent) && d.getElementById('imp-bk-scegli'), 'impostazioni: sezione «Copia dei backup» con «Scegli…»');
    d.getElementById('imp-bk-scegli').click();
    for (let k = 0; k < 40 && !est.size; k++) await settle(50);
    await settle(100);
    const nomi = [...est.keys()].filter(n => !n.includes('/'));
    { const indE = est.has('deposito/indice.json') ? JSON.parse(est.get('deposito/indice.json')) : null, nomeB = [...est.keys()].find(n => /^TMS-backup-.*\.tmsb$/.test(n));
      ok(indE && indE.backup && Array.isArray(indE.backup[nomeB]) && indE.backup[nomeB].every(s => est.has('deposito/' + s + '.json')) &&
         [...est.keys()].filter(n => n.startsWith('deposito/') && n !== 'deposito/indice.json').every(n => /^deposito\/[0-9a-f]{64}\.json$/.test(n)),
         'backup fuori dal PC: i file grandi nella sottocartella «deposito» (uno per impronta) col suo indice'); }
    ok(nomi.length === 1 && /^TMS-backup-\d{4}-\d\d-\d\d\.tmsb$/.test(nomi[0]) && typeof est.get(nomi[0]) !== 'string' && (await leggiTmsb(w, est.get(nomi[0]))).man.formato === 'tms-backup', 'backup fuori dal PC: scelta la cartella, la prima copia (backup completo .tmsb) parte subito');
    ok(/OneDrive/.test(d.getElementById('imp-bk-cartella').textContent) && /Ultima copia/.test(d.getElementById('imp-bk-stato').textContent), 'impostazioni: cartella scelta e ultima copia');
    ok(await w.eval('bkEstCopia()') === false, 'backup fuori dal PC: una a settimana (subito dopo non ne rifà un\'altra)');
    for (const g of ['2024-01-01', '2024-01-08', '2024-01-15', '2024-01-22']) est.set('TMS-backup-' + g + '.json', '{}');   /* anche le copie vecchie in .json contano fra le cinque (di oltre un anno fa: nessuna resta come copia del mese) */
    est.set('TMS-backup-2024-01-29.tmsb', new Uint8Array(4));
    est.set('altro.json', '{}');
    ok(await w.eval('bkEstCopia(true)') === true && [...est.keys()].filter(n => /^TMS-backup-/.test(n)).length === 5 && est.has('altro.json') && !est.has('TMS-backup-2024-01-01.json'),
       'backup fuori dal PC: si tengono le ultime cinque copie, gli altri file della cartella non si toccano');
    w.tmsScambio.scrivi = async () => { throw new Error('disco non trovato'); };
    ok(await w.eval('bkEstCopia(true)') === false && /non è riuscita/.test(w.eval('bkEstTestoStato()')), 'backup fuori dal PC: se la cartella non si raggiunge lo dice, e riprova al prossimo avvio');
    w.eval('closeModal()'); delete w.tmsScambio; w.eval('localStorage.removeItem("tms-bk-esterno")'); }
  /* collegamento col QR (25/11/2026): il codificatore è lo stesso della libreria Python qrcode */
  { const ref = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'qr-riferimento.json'), 'utf8'));
    const diverse = Object.keys(ref).filter(k => { const [tx, m] = k.split('|');
      return w.eval('JSON.stringify(qrMatrice(' + J(tx) + ',' + m + ').map(function(r){ return r.map(function(x){ return x?1:0; }).join(""); }))') !== JSON.stringify(ref[k].righe); });
    ok(Object.keys(ref).length === 48 && diverse.length === 0, 'QR: il codificatore dà le stesse matrici della libreria Python qrcode (versioni 1–6, anche a più blocchi, tutte le 8 maschere)');
    ok(w.eval('qrTestoCodice(' + J(CODICE) + ')') === 'TMS:PROVA-PT/' + w.eval('telCodiceBello(' + J(CODICE) + ')') && w.eval('qrMatrice(qrTestoCodice(' + J(CODICE) + ')).length') === 25 &&
       w.eval('qrTestoCodice(' + J(CODICE) + ', TEL_HUB)') === 'TMS:' + w.eval('telCodiceBello(' + J(CODICE) + ')') &&
       w.eval('qrTestoCodice(' + J(CODICE) + ', "https://hub.palestra-esempio.it")') === 'TMS:HUB.PALESTRA-ESEMPIO.IT/' + w.eval('telCodiceBello(' + J(CODICE) + ')'),
       'QR: il contenuto è «TMS:» + il nome dell\'hub + «/» + il codice a gruppi di 4 (qui versione 2, 25×25); con l\'hub di prima, il QR di prima');
    w.eval('qrMatrice("TMS:"+"' + 'A'.repeat(63) + '"+"/"+telCodiceBello(' + J(CODICE) + '))');
    await w.eval('impostazioniModal()');
    d.getElementById('imp-tel-qr').click();
    ok(d.querySelector('#modal .tel-qr svg.qr-svg') && /Inquadra il QR/.test(d.getElementById('modal').textContent) && /mostralo solo a lui/.test(d.getElementById('modal').textContent) && /l'hub:\s*prova-pt/.test(d.getElementById('modal').textContent),
       'impostazioni: «QR» mostra il codice del cliente come QR, con le istruzioni, l\'hub da scrivere e l\'avvertenza');
    d.getElementById('tel-qr-indietro').click(); await settle(30);
    ok(d.getElementById('imp-tel'), 'impostazioni: dal QR «Indietro» torna alle Impostazioni');
    w.eval('closeModal()'); }

  /* indicatore del collegamento (6/12/2026): prima che il telefono si colleghi, il PC dice che manca il telefono e cosa fare */
  { w.eval('_telVistiQuando=0'); await giroPC();
    const c = JSON.parse(w.eval('JSON.stringify(telCollegamento())'));
    await w.eval('impostazioniModal()'); await settle(30);
    const fr = d.getElementById('imp-tel-frase');
    ok(c.pc === 'on' && c.tel === 'err' && fr && /non si è ancora collegato/.test(fr.textContent) && /Inquadra il QR/.test(fr.textContent) &&
       d.querySelector('#imp-tel-stato .tel-catena .conn.is-on') && d.querySelector('#imp-tel-stato .tel-catena .conn.is-err'),
       'collegamento: il PC raggiunge l\'hub (verde), il telefono non si è ancora collegato (rosso) e la frase dice cosa fare sul telefono');
    w.eval('closeModal()');
    ok(w.eval('(function(){ var v=_telVisti; _telVisti=null; var c=telCollegamento({lid:"x"}); _telVisti=v; return c.tel; })()') === 'attesa',
       'collegamento: con un hub più vecchio (senza «visto») e niente dal telefono, il PC non dà per staccato il telefono: aspetta');
    ok(w.eval('(function(){ var e=_telErr; _telErr="rete"; var c=telCollegamento(), f=telCatenaFrase(); _telErr=e; return c.pc==="err" && /connessione a internet/.test(f.testo) && f.cls==="tel-avviso"; })()'),
       'collegamento: se il PC non raggiunge l\'hub, tratto rosso e la frase dice di controllare la connessione');
    ok(w.eval('(function(){ var p={lid:"x", ultimoTelefono:new Date(Date.now()-9*86400000).toISOString()}, c=telCollegamento(p), f=telCatenaFrase(p); return c.tel==="warn" && /non si fa sentire da 9 giorni/.test(f.testo); })()'),
       'collegamento: un telefono che non si fa sentire da più di 7 giorni è giallo, e la frase dice da quanti giorni'); }

  /* il telefono del cliente */
  H.versioneApk = null;
  const fetchTel = async (u, i) => { if (String(u).startsWith(H.URL)) return H.fetch(u, i); if (!H.versioneApk) throw new Error('offline'); return { ok: true, json: async () => H.versioneApk }; };
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ conCrypto(win); win.localStorage.setItem('tms-scheda-lang', 'it'); win.scrollTo = () => {}; win.confirm = () => true; win.alert = () => {};
      win.localStorage.setItem('tms-col', J({ codice: CODICE, lid: LID, slug: 'prova', nome: 'Cliente Prova' }));
      win.TMS_APK_VERSIONE = '1.2.0'; win.TMS_HUB = H.URL; win.tmsAggiorna = H.agg; win.fetch = fetchTel; } });
  const sw = sub.window, sd = sw.document;
  const giroTel = () => sw.eval('(async function(){ clearTimeout(COL.modT); while(COL.inCorso) await new Promise(function(r){ setTimeout(r,20); }); await colGiro(); })()');
  const scrivi = (id, v) => { const el = sd.getElementById(id); el.value = v; el.dispatchEvent(new sw.Event('input', { bubbles: true })); };
  for (let k = 0; k < 60 && !sw.eval('!!(SCHEDA&&SCHEDA.collegata)'); k++) await settle(100);
  ok(J(await sw.eval('colIdentita(' + J(CODICE) + ').then(function(x){ return [x.lid, x.gettone]; })')) === J(JSON.parse(await w.eval('telIdentita(' + J(CODICE) + ').then(function(x){ return JSON.stringify([x.id, x.gettone]); })'))),
     'telefono e PC ricavano dallo stesso codice lo stesso legame e lo stesso gettone');
  ok(sw.eval('!!(SCHEDA && SCHEDA.collegata)') && sd.getElementById('menu').hidden === false, 'telefono: senza scheda prende da solo quella collegata del PC, dall\'hub');
  ok(sd.getElementById('s-0').value === '3' && sd.getElementById('rir-0').value === '2' && sd.getElementById('n-0').value === 'fermo in basso' && !sd.querySelector('#ex-0 .ex-coach'),
     'telefono: i campi sono la scheda (anche RIR e note), senza «previsto» ripetuto');
  ok(/collegata/.test(sd.getElementById('scheda-info').textContent) && !sd.getElementById('invia') && !sd.getElementById('col-home'),
     'telefono: «Scheda collegata al TMS sul PC», niente file da mandare al coach né spiegazioni sul salvataggio');
  await giroTel();
  ok(H.file(LID, 'dal-telefono/scheda.json') && !/Squat/.test(H.file(LID, 'dal-telefono/scheda.json')), 'telefono: scrive la sua copia della scheda sull\'hub, cifrata');
  { const n0 = H.chiamate; await giroTel();
    ok(H.chiamate - n0 === 1, 'telefono: un giro senza novità è una chiamata sola all\'hub (stato e scheda insieme, il video no)'); }
  /* indicatore del collegamento: col telefono collegato, verde da tutte e due le parti */
  { w.eval('_telVistiQuando=0'); await giroPC();
    const c = JSON.parse(w.eval('JSON.stringify(telCollegamento())'));
    await w.eval('impostazioniModal()'); await settle(30);
    const fr = d.getElementById('imp-tel-frase');
    ok(c.pc === 'on' && c.tel === 'on' && c.daHub && Date.now() - c.ora < 120000 && fr && /collegati all'hub e fra loro/.test(fr.textContent) &&
       d.querySelectorAll('#imp-tel-stato .tel-catena .conn.is-on').length === 3,
       'collegamento: col telefono collegato PC — hub — telefono sono verdi e la frase dice «collegati all\'hub e fra loro» (l\'ultimo contatto lo sa l\'hub)');
    w.eval('closeModal()');
    sw.eval('COL.ioQuando=0'); await giroTel(); await settle(20);
    const tc = JSON.parse(sw.eval('JSON.stringify(colCollegamento())')), ca = sd.getElementById('col-catena');
    ok(tc.tel === 'on' && tc.pc === 'on' && sw.eval('COL.pcHub') === true && sw.eval('Date.now()-COL.pcVisto') < 120000 &&
       /collegati all'hub e fra loro/.test(sd.getElementById('col-stato').textContent) && /ultimo contatto del PC/.test(sd.getElementById('col-stato').textContent) &&
       ca && !ca.hidden && ca.querySelectorAll('.col-nodo.on').length === 3 && ca.querySelectorAll('.col-filo.on').length === 2 && /raggiunge/.test(ca.getAttribute('aria-label')),
       'telefono: catena telefono — hub — PC tutta verde, «collegati all\'hub e fra loro» e l\'ultimo contatto del PC dall\'hub');
    sw.eval('COL.pcVisto=Date.now()-8*86400000; colRender();');
    ok(sw.eval('colCollegamento().pc') === 'warn' && /non si collega da 8 giorni/.test(sd.getElementById('col-stato').textContent) && sd.getElementById('col-stato').classList.contains('warn') &&
       ca.querySelectorAll('.col-nodo.warn').length === 1 && /da controllare/.test(sd.getElementById('meta-col').textContent),
       'telefono: se il PC del personal non si collega da più di 7 giorni il tratto è ocra, lo dice coi giorni e il menu dice «collegamento da controllare»');
    const vecchio = JSON.parse(await sw.eval('(async function(){ var o=colHub; colHub=async function(m,p){ if(p==="/v1/io") return {ok:true, json:async function(){ return {ruolo:"cliente", lid:"x"}; }}; return o.apply(this, arguments); }; COL.ioQuando=0; try{ await colPcVisto({ora:Date.now()-20*86400000}); }finally{ colHub=o; } return JSON.stringify([COL.pcHub, colCollegamento().pc]); })()'));
    ok(vecchio[0] === false && vecchio[1] === 'on', 'telefono: con un hub più vecchio (senza «visto») vale il file di stato del PC e non lo dà per sparito');
    sw.eval('COL.ioQuando=0'); await giroTel(); }
  /* in palestra: 4 serie di squat */
  scrivi('s-0', '4'); await giroTel(); await giroPC();
  { const r = righePC(); ok(r[0].serie === 4 && r[0].note === 'fermo in basso' && r[0].rir === 2 && r[0].rest === '2:00' && r[1].peso === 60,
       'telefono → PC: le 4 serie arrivano da sole nella scheda Pesi; il resto non cambia'); }
  /* dal PC: panca a 62,5 */
  w.eval('DOC.scheda.settimanale[1].peso=62.5;'); await giroPC(); await giroTel(); await settle(50);
  ok(sd.getElementById('p-1').value === '62.5' && sd.getElementById('s-0').value === '4', 'PC → telefono: il peso nuovo della panca compare nel campo, le 4 serie restano');
  /* campi diversi della stessa riga cambiati sui due: restano tutti e due */
  w.eval('DOC.scheda.settimanale[0].rip=6;'); scrivi('p-0', '85');
  await giroPC(); await giroTel(); await giroPC(); await settle(50);
  ok(righePC()[0].rip === 6 && righePC()[0].peso === 85 && sd.getElementById('r-0').value === '6' && sd.getElementById('p-0').value === '85',
     'modifiche a campi diversi (ripetizioni sul PC, peso sul telefono): restano tutte e due, da tutte e due le parti');
  /* lo stesso campo cambiato sui due: vince l'ultima modifica */
  w.eval('DOC.scheda.settimanale[1].rip=10;'); await giroPC(); await settle(15);
  scrivi('r-1', '12'); await giroTel(); await giroPC(); await settle(50);
  ok(righePC()[1].rip === 12 && sd.getElementById('r-1').value === '12', 'stesso campo cambiato sui due: vince l\'ultima modifica (12 ripetizioni dal telefono)');
  /* mentre si scrive nella tabella dei Pesi il PC aspetta, poi unisce senza perdere niente */
  scrivi('r-0', '7'); await giroTel();
  { const inp = d.querySelector('#panel-allenamento input'); inp.focus();
    await giroPC(); const fermo = righePC()[0].rip === 6;
    inp.blur(); await giroPC();
    ok(fermo && righePC()[0].rip === 7, 'PC: con un campo dei Pesi sotto le dita aspetta il giro dopo, e poi la modifica del telefono entra lo stesso'); }
  ok(H.nomi(LID, 'dal-telefono/').filter(n => /scheda/.test(n)).length === 1, 'hub: una sola scheda del telefono, sempre sostituita (niente più «scheda (1).json»)');
  /* esercizio aggiunto sul telefono, panca tolta sul PC */
  { /* un secondo giorno (Mercoledì) dopo il Lunedì: il telefono metterà l'esercizio nuovo del Lunedì in fondo all'elenco */
    w.eval('DOC.scheda.settimanale.push({giorno:"Mercoledì", esercizio:"Hip thrust prova", serie:3, rip:10, peso:40, rest:"1:30", rir:2, note:"", test:false}); persist("scheda");');
    await giroPC(); await giroTel(); await settle(50);
    const nome = sw.eval('(SCHEDA.catalogo||[]).map(function(e){return e.n;}).filter(function(n){return !/Squat con bilanciere|Panca piana con bilanciere/.test(n);})[0]') || 'Rematore con bilanciere';
    sw.eval('navEntra(); mostra("home"); addEsercizio(0);'); await settle(30);
    const rid = sw.eval('WROWS[WROWS.length-1].rid');
    sd.getElementById('ename-' + rid).value = nome; sw.eval('saveEdit(' + rid + ')'); await settle(30);
    await giroTel(); await giroPC();
    ok(righePC().some(r => r.esercizio === nome && r.giorno === righePC()[0].giorno), 'esercizio aggiunto sul telefono: compare nella scheda Pesi del PC');
    const primo = righePC()[0].giorno;
    { const g = righePC().map(r => r.giorno), blocchi = g.filter((x, i) => i === 0 || g[i - 1] !== x);
      ok(blocchi.join('|') === primo + '|Mercoledì' && g.lastIndexOf(primo) < g.indexOf('Mercoledì') && g.filter(x => x === primo).length === 3,
         'esercizio aggiunto sul telefono a un giorno che non è l\'ultimo: sul PC entra in quel giorno, senza creare un secondo giorno con lo stesso nome in fondo'); }
    /* una scheda già spezzata (unita prima della correzione): il PC rimette insieme il giorno da solo */
    w.eval('var _r=DOC.scheda.settimanale; DOC.scheda.settimanale=_r.filter(function(r){ return r.esercizio!==' + J(nome) + '; }).concat(_r.filter(function(r){ return r.esercizio===' + J(nome) + '; }));');
    await giroPC(); await giroTel(); await settle(50);
    { const g = righePC().map(r => r.giorno), blocchi = g.filter((x, i) => i === 0 || g[i - 1] !== x);
      ok(blocchi.join('|') === primo + '|Mercoledì', 'scheda con un giorno spezzato in due blocchi: al giro dopo il PC lo rimette insieme'); }
    w.eval('DOC.scheda.settimanale=DOC.scheda.settimanale.filter(function(r){ return !/Panca|Hip thrust prova/.test(r.esercizio); });');
    await giroPC(); await giroTel(); await settle(50);
    ok(!sw.eval('WROWS.some(function(r){ return /Panca/.test(r.esercizio); })') && sw.eval('WROWS.some(function(r){ return r.esercizio===' + J(nome) + '; })') && righePC().length === 2,
       'esercizio tolto sul PC: sparisce anche dal telefono (e non torna indietro)'); }
  sw.eval('risali(); risali();'); await settle(30);
  /* pesata e foto dal telefono: sull'hub solo finché il PC non le ha salvate */
  sw.eval('PESATE.push({id:"2026-11-17T21:00:00|72.4", data:"2026-11-17", ora:"21:00:00", peso:72.4}); FOTO.fronte={id:"fprova1", img:"data:image/jpeg;base64,/9j/AAAA", data:"2026-11-17"};');
  await sw.eval('colEventi()');
  const ev = H.nomi(LID, 'dal-telefono/eventi/');
  ok(ev.length === 2 && ev.every(k => !/72\.4|AAAA/.test(H.file(LID, k))), 'telefono: una pesata e una foto diventano due file cifrati sull\'hub');
  H.metti(LID, 'dal-telefono/eventi/pesata-rotta.json', '{"tms":"hub","v":1,"iv":"AAAA');
  await giroPC(); await settle(450);
  ok(w.eval('DOC.pesate.length') === 1 && w.eval('DOC.pesate[0].peso') === 72.4 && w.eval('DOC.foto.some(function(f){ return f.id==="fprova1"; })'), 'PC: pesata (Storico misure) e foto (tab Corpo) importate da sole');
  ok(!H.file(LID, ev[0]) && !H.file(LID, ev[1]) && H.file(LID, 'dal-telefono/eventi/pesata-rotta.json'), 'PC: dopo il salvataggio su disco toglie subito pesata e foto dall\'hub; quella illeggibile resta lì');
  ok(await w.eval('importaFotoRientro([{id:"fprova1", tag:"fronte", data:"2026-11-17", img:"data:image/jpeg;base64,/9j/AAAA"}])') === 0, 'PC: la stessa foto arrivata di nuovo non si duplica');
  { const n = w.eval('DOC.foto.length'), file = w.eval('DOC.foto.find(function(f){ return f.id==="fprova1"; }).file');
    ok(await w.eval('importaFotoRientro([{id:"fprova2", sostituisce:"fprova1", tag:"fronte", data:"2026-11-17", img:"data:image/jpeg;base64,/9j/BBBB"}])') === 1 &&
       w.eval('DOC.foto.length') === n && w.eval('DOC.foto.some(function(f){ return f.id==="fprova2" && f.file!==' + J(file) + ' && f.tag==="fronte"; })') && !w.eval('DOC.foto.some(function(f){ return f.id==="fprova1"; })'),
       'PC: una foto ritagliata sul telefono prende il posto di quella già arrivata (non se ne aggiunge una)'); }
  await giroTel();
  ok(sw.eval('PESATE[0].pc===true && FOTO.fronte.pc===true'), 'telefono: pesata e foto segnate «✔ al PC»');
  sw.eval('navEntra(); mostra("bil"); renderBil();');
  ok(/al PC/.test(sd.getElementById('bil-lista').textContent), 'telefono: nell\'elenco delle pesate compare «✔ al PC»');
  sw.eval('risali();');
  /* dieta seguita: segnata sul telefono, arriva sul PC del personal (un file per cambio, tolto appena salvato) */
  sw.eval('dietaSegna("2026-11-20","si"); dietaSegna("2026-11-21","no");'); await sw.eval('colEventi()');
  { const evD = H.nomi(LID, 'dal-telefono/eventi/').filter(k => /dieta-/.test(k));
    ok(evD.length === 2 && evD.every(k => !/"si"|"no"/.test(H.file(LID, k))), 'telefono: ogni giorno della dieta segnato diventa un file cifrato sull\'hub');
    await giroPC(); await settle(450);
    ok(w.eval('DOC.alimentazione.aderenza["2026-11-20"].v') === 'si' && w.eval('DOC.alimentazione.aderenza["2026-11-21"].v') === 'no', 'PC: i giorni della dieta arrivano nel profilo del cliente (alimentazione.json)');
    ok(evD.every(k => !H.file(LID, k)) && /2026-11-21/.test(fsmem._files.get('TMS_Dati/prova/alimentazione.json') || ''), 'PC: salvati su disco, li toglie subito dall\'hub'); }
  await giroTel();
  ok(sw.eval('(function(){ var o=dietaLeggi(); return o.pc["2026-11-20"]===o.mod["2026-11-20"] && o.pc["2026-11-21"]===o.mod["2026-11-21"]; })()'), 'telefono: i giorni della dieta risultano «al PC»');
  /* un cambio sul telefono vince; uno più vecchio arrivato dopo non torna indietro */
  sw.eval('dietaSegna("2026-11-21","si")'); await sw.eval('colEventi()'); await giroPC(); await settle(450);
  ok(w.eval('DOC.alimentazione.aderenza["2026-11-21"].v') === 'si', 'PC: il giorno corretto sul telefono (no → sì) si aggiorna');
  ok(w.eval('telDietaApplica([{id:"x", data:"2026-11-21", valore:"no", ora:"2020-01-01T00:00:00.000Z"}])') === 0 && w.eval('DOC.alimentazione.aderenza["2026-11-21"].v') === 'si', 'PC: un cambio più vecchio arrivato in ritardo non torna indietro');
  sw.eval('dietaSegna("2026-11-20","")'); await sw.eval('colEventi()'); await giroPC(); await settle(450);
  ok(w.eval('DOC.alimentazione.aderenza["2026-11-20"].v') === '', 'PC: un giorno tolto sul telefono resta vuoto anche sul PC');
  /* seduta della fascia cardio (26/11/2026): dal telefono al tab Cardio del PC, cifrata, senza doppioni */
  { const fc = []; for (let k = 0; k < 24; k++) fc.push(k === 10 ? null : 120 + k);
    sw.eval('SEDUTE_FC.push(' + J({ id: '2026-11-22T18:30:00|fc', data: '2026-11-22', ora: '18:30:00', tipo: 'Bici', durata: 2, rpe: 6, fcMedia: 132, fcPicco: 143, fc: fc, fcPasso: 5, dispositivo: 'Polar H10 1234' }) + ')');
    await sw.eval('colEventi()');
    const evC = H.nomi(LID, 'dal-telefono/eventi/').filter(k => /cardio-/.test(k));
    ok(evC.length === 1 && !/Polar|Bici|143/.test(H.file(LID, evC[0])), 'telefono: la seduta della fascia cardio diventa un file cifrato sull\'hub');
    await giroPC(); await settle(450);
    const s = JSON.parse(w.eval('JSON.stringify(DOC.cardio.find(function(x){ return x.id==="2026-11-22T18:30:00|fc"; })||null)'));
    ok(s && s.tipo === 'Bici' && s.durata === 2 && s.rpe === 6 && s.fcMedia === 132 && s.fcPicco === 143 && s.fcMax === '' && s.fc.length === 24 && s.fc[10] === null && s.fcPasso === 5 && /Polar H10/.test(s.note),
       'PC: la seduta entra nel tab Cardio (sport, minuti, RPE, FC media, picco, traccia del battito)');
    ok(w.eval('trimpCardio(DOC.cardio.find(function(x){ return x.id==="2026-11-22T18:30:00|fc"; }))') > 0 && w.eval('srpeCardio(DOC.cardio.find(function(x){ return x.id==="2026-11-22T18:30:00|fc"; }))') === 12,
       'PC: TRIMP calcolato da solo dalla FC media, sRPE = RPE × minuti');
    ok(!H.file(LID, evC[0]) && /2026-11-22T18:30:00\|fc/.test(fsmem._files.get('TMS_Dati/prova/corpo.json') || ''), 'PC: salvata su disco (corpo.json), tolta subito dall\'hub');
    await giroTel();
    ok(sw.eval('SEDUTE_FC[0].pc===true'), 'telefono: la seduta risulta «al PC»');
    ok(w.eval('importaCardioTel([' + J({ id: '2026-11-22T18:30:00|fc', data: '2026-11-22', durata: 2, fcMedia: 132 }) + '])') === 0 && w.eval('DOC.cardio.filter(function(x){ return x.id==="2026-11-22T18:30:00|fc"; }).length') === 1,
       'PC: la stessa seduta arrivata di nuovo non si duplica');
    w.eval('DOC.cardio=DOC.cardio.filter(function(x){ return x.id!=="2026-11-22T18:30:00|fc"; })');
    ok(w.eval('importaCardioTel([' + J({ id: '2026-11-22T18:30:00|fc', data: '2026-11-22', durata: 2 }) + '], new Set(telProf().ricevute))') === 0, 'PC: una seduta tolta a mano dopo l\'arrivo non torna (è fra le ricevute)');
    /* dall'APK 1.10.0 la seduta arriva col GREZZO (battito al secondo, punti GPS): il PC lo tiene in sedute/<id>.json e
       ricalcola lui distanza, dislivello, parziali, percorso, FC media e picco, uguali a quelli del telefono */
    if (globalThis.__corsa) { const C = globalThis.__corsa, idG = '2026-11-21T08:00:00|fc';
      const sG = { id: idG, data: '2026-11-21', ora: '08:00:00', tipo: 'Corsa', durata: 20, rpe: 7, dispositivo: 'Polar H10', disc: 'Corsa', variante: 'All’aperto', inizio: C.s.inizio, grezzo: 1 };
      await sw.eval('(async function(){ var s=' + J(sG) + '; await fcScriviKv(fcGrezzoKey(s.id), ' + J(C.gr) + '); SEDUTE_FC.push(fcAttacca(s, fcDaGrezzo(s, ' + J(C.gr) + '))); await fcSalva(); })()');
      const tel = JSON.parse(sw.eval('(function(s){ return JSON.stringify({d:s.distanza, q:s.quota, m:s.tempoMov, p:s.parziali, r:s.percorso, f:s.fcMedia, k:s.fcPicco}); })(SEDUTE_FC[SEDUTE_FC.length-1])'));
      await sw.eval('colEventi()');
      const evG = H.nomi(LID, 'dal-telefono/eventi/').filter(k => /cardio-2026-11-21/.test(k));
      ok(evG.length === 1, 'telefono: la seduta col grezzo va sull\'hub (cifrata)');
      await giroPC(); await settle(450);
      const fileG = [...fsmem._files.keys()].find(k => /^TMS_Dati\/prova\/sedute\/2026-11-21T08_00_00_fc\.json$/.test(k)), corpoG = JSON.parse(fsmem._files.get('TMS_Dati/prova/corpo.json') || '{}');
      const eG = (corpoG.cardio || []).find(x => x.id === idG) || {};
      ok(fileG && JSON.parse(fsmem._files.get(fileG)).fix.length === C.gr.fix.length && eG.grezzo === 1 && !('distanza' in eG) && !('percorso' in eG) && !('fcMedia' in eG) && !('hr' in eG) && !('fix' in eG),
         'PC: il grezzo in sedute/<id>.json così come è arrivato; in corpo.json la seduta SENZA valori calcolati (regola dei dati grezzi)');
      await w.eval('sgAssicura()');
      const pc = JSON.parse(w.eval('(function(s){ return JSON.stringify({d:s.distanza, q:s.quota, m:s.tempoMov, p:s.parziali, r:s.percorso, f:s.fcMedia, k:s.fcPicco}); })(DOC.cardio.find(function(x){ return x.id===' + J(idG) + '; }))'));
      ok(pc.d === tel.d && pc.q === tel.q && pc.m === tel.m && J(pc.p) === J(tel.p) && J(pc.r) === J(tel.r) && pc.d > 3.2 && (tel.f == null ? (pc.f == null || pc.f === '') : pc.f === tel.f),
         'PC: dal grezzo ricalcola ESATTAMENTE distanza (' + pc.d + ' km), dislivello, tempo in movimento, parziali e percorso del telefono');
      ok(!/"distanza"/.test(w.eval('JSON.stringify(DOC.cardio.find(function(x){ return x.id===' + J(idG) + '; }))')), 'PC: i valori calcolati stanno solo in memoria (JSON.stringify non li vede)');
      w.eval('showTab("cardio")'); await settle(60);
      ok(d.getElementById('panel-cardio').textContent.indexOf(w.eval('nf(' + pc.d + ',1)')) >= 0, 'tab Cardio: la seduta col grezzo mostra la distanza calcolata (' + w.eval('nf(' + pc.d + ',1)') + ' km)'); }
    ok(w.eval('pulisciCardioTel({id:"x", data:"2026-11-22", durata:0})') === null && w.eval('pulisciCardioTel({id:"", data:"2026-11-22", durata:5})') === null &&
       w.eval('pulisciCardioTel({id:"x", data:"2026-11-22", durata:5, fcMedia:400}).fcMedia') === '', 'PC: sedute senza id o durata scartate, battiti impossibili tolti');
    /* il grafico del battito nel modulo della seduta; salvando il modulo la traccia resta */
    const r = w.eval('(function(){ DOC.cardio.push(pulisciCardioTel(' + J({ id: 'g1|fc', data: '2026-11-23', ora: '07:00:00', tipo: 'Corsa', durata: 2, fcMedia: 132, fcPicco: 143, fc: fc, fcPasso: 5 }) + ')); return DOC.cardio.length-1; })()');
    w.eval('showTab("cardio")'); await settle(20);
    ok(d.querySelector('#panel-cardio [data-cfc="' + r + '"]') !== null, 'tab Cardio: accanto alla FC media il pulsante del battito della seduta');
    d.querySelector('#panel-cardio [data-cfc="' + r + '"]').click(); await settle(20);
    ok(d.querySelector('#modal svg') !== null && /Battito della seduta/.test(d.getElementById('modal').textContent), 'modulo della seduta: grafico del battito');
    d.getElementById('c-ok').click(); await settle(20);
    ok(w.eval('DOC.cardio[' + r + '].id') === 'g1|fc' && w.eval('DOC.cardio[' + r + '].fc.length') === 24, 'salvando il modulo restano id e traccia del battito');
    /* GPS (1.9.0): distanza, dislivello, sottocategoria, tempo in movimento, parziali e percorso dal telefono */
    { const perc = []; for (let i = 0; i < 30; i++) perc.push([43.46 + i * 0.001, 11.88 + (i % 5) * 0.0004, 250 + i]);
      const g = JSON.parse(w.eval('JSON.stringify(pulisciCardioTel(' + J({ id: 'g2|fc', data: '2026-11-24', ora: '08:00:00', tipo: 'Bici', variante: 'Strada', durata: 40, distanza: 15.237, quota: 212.4, tempoMov: 2300,
        parziali: [150, 160, 0, 155], percorso: perc.concat([[99, 0, 1], ['x', 1, 1]]) }) + '))'));
      ok(g.distanza === 15.24 && g.quota === 212 && g.variante === 'Strada' && g.tempoMov === 2300 && J(g.parziali) === J([150, 160, 155]) && g.percorso.length === 30 && g.percorso[5][2] === 255,
         'PC: dal telefono distanza (km), dislivello (m), sottocategoria, tempo in movimento, parziali e percorso (punti impossibili scartati)');
      ok(w.eval('pulisciCardioTel({id:"x", data:"2026-11-24", durata:5, distanza:5000, quota:-3}).distanza') === '' && w.eval('pulisciCardioTel({id:"x", data:"2026-11-24", durata:5, distanza:5000, quota:-3}).quota') === '',
         'PC: distanza o dislivello impossibili non entrano');
      const r2 = w.eval('(function(){ DOC.cardio.push(pulisciCardioTel(' + J({ id: 'g2|fc', data: '2026-11-24', ora: '08:00:00', tipo: 'Bici', variante: 'Strada', durata: 40, distanza: 15.2, quota: 212, percorso: perc, parziali: [150, 160] }) + ')); return DOC.cardio.length-1; })()');
      w.eval('renderCardio()'); await settle(20);
      ok(/Strada/.test(d.getElementById('panel-cardio').textContent) && d.querySelectorAll('#panel-cardio [data-cfc="' + r2 + '"]').length >= 1, 'tab Cardio: la sottocategoria accanto allo sport e il pulsante del percorso');
      d.querySelector('#panel-cardio [data-cfc="' + r2 + '"]').click(); await settle(20);
      ok(/Percorso/.test(d.getElementById('modal').textContent) && d.querySelectorAll('#modal svg path').length >= 3 && /1 km/.test(d.getElementById('modal').textContent),
         'modulo della seduta: il percorso disegnato (strada, scala), il profilo della quota e i parziali al km');
      ok(d.querySelectorAll('#modal svg image').length >= 4 && [...d.querySelectorAll('#modal svg image')].every(x => /^https:\/\/tile\.openstreetmap\.org\//.test(x.getAttribute('href'))) && /collaboratori di OpenStreetMap/.test(d.getElementById('modal').textContent),
         'modulo della seduta: il percorso sulla mappa di OpenStreetMap, con l’attribuzione');
      w.eval('closeModal()'); }
    w.eval('showTab("allenamento")'); }
  /* il calendario nel tab Alimentazione del PC */
  w.eval('aderMese="2026-11"; showTab("alimentazione");'); await settle(30);
  { const cal = d.getElementById('ader-cal');
    ok(cal && cal.querySelectorAll('.ader-g.si').length === 1 && cal.querySelectorAll('.ader-g.no').length === 0 && /seguita 1/.test(cal.textContent.replace(/\s+/g, ' ')) && /100 %/.test(cal.textContent),
       'PC: nel tab Alimentazione il calendario «Dieta seguita» del cliente (verde sì, rosso no, % rispettata)'); }
  d.querySelector('#ader-cal [data-aderm="-1"]').click(); await settle(20);
  ok(w.eval('aderMese') === '2026-10' && d.getElementById('ader-cal').querySelectorAll('.ader-g.si').length === 0, 'PC: il calendario va al mese prima');
  w.eval('aderMese=""; showTab("allenamento");');
  /* clienti NON aperti (25/11/2026): il PC controlla anche i loro telefoni e salva nei file del profilo, senza aprirlo */
  { await fsmem.writeFile('TMS_Dati/giulia/scheda.json', J({ settimanale: [], mensile: [] }));
    await fsmem.writeFile('TMS_Dati/giulia/storico.json', '[]');
    const sett = w.eval('settimanaPesata({data:"2026-11-23"})');
    await fsmem.writeFile('TMS_Dati/giulia/corpo.json', J({ dati_utente: { nome: 'Giulia', sesso: 'F', altezza: 165 }, storico_io: [{ scheda: sett, peso: 60 }], pesate: [], foto: [] }));
    await fsmem.writeFile('TMS_Dati/giulia/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
    w.eval('profili.push({slug:"giulia", nome:"Giulia"})');
    const { lid: L2, codice: C2 } = JSON.parse(await w.eval('telCollega("giulia").then(function(p){ return JSON.stringify({lid:p.lid, codice:p.codice}); })'));
    const cifra = ev => w.eval('telCifra(' + J(ev) + ', ' + J(C2) + ')');
    H.metti(L2, 'dal-telefono/eventi/pesata-g1.json', await cifra({ tipo: 'tms-pesata', pesata: { id: '2026-11-23T07:00:00|61.2', data: '2026-11-23', ora: '07:00:00', peso: 61.2 } }));
    H.metti(L2, 'dal-telefono/eventi/foto-g1.json', await cifra({ tipo: 'tms-foto', foto: { id: 'fg1', tag: 'fronte', data: '2026-11-23', img: 'data:image/jpeg;base64,/9j/AAAA' } }));
    H.metti(L2, 'dal-telefono/eventi/dieta-g1.json', await cifra({ tipo: 'tms-dieta', id: 'dieta|2026-11-23|g1', data: '2026-11-23', valore: 'si', ora: '2026-11-23T20:00:00.000Z' }));
    H.metti(L2, 'dal-telefono/eventi/cardio-g1.json', await cifra({ tipo: 'tms-cardio', seduta: { id: '2026-11-23T18:00:00|fc', data: '2026-11-23', ora: '18:00:00', tipo: 'Corsa', durata: 30, rpe: 5, fcMedia: 145, fcPicco: 170, fc: [140, 150], fcPasso: 5 } }));
    /* B6: la palestra del cliente (bilanciere e dischi scritti sul telefono) */
    H.metti(L2, 'dal-telefono/eventi/palestra-g1.json', await cifra({ tipo: 'tms-palestra', id: 'pal-g1', palestra: { bil: 15, dischi: [20, 10, 1.25], man: 2, data: '2026-11-23T09:00:00.000Z' } }));
    const pesatePrima = w.eval('JSON.stringify(DOC.pesate)');
    await w.eval('telGiroAltri()');
    const co = JSON.parse(fsmem._files.get('TMS_Dati/giulia/corpo.json')), al = JSON.parse(fsmem._files.get('TMS_Dati/giulia/alimentazione.json'));
    ok(co.pesate.length === 1 && co.pesate[0].peso === 61.2 && co.foto.some(f => f.id === 'fg1' && fsmem._files.has('TMS_Dati/giulia/foto/' + f.file)) && al.aderenza['2026-11-23'].v === 'si',
       'clienti non aperti: pesata, foto e giorno della dieta salvati nei file di quel profilo, senza aprirlo');
    ok(Array.isArray(co.cardio) && co.cardio.length === 1 && co.cardio[0].fcMedia === 145 && co.cardio[0].fc.length === 2 && w.eval('telProf("giulia").ricevute').indexOf('2026-11-23T18:00:00|fc') >= 0,
       'clienti non aperti: anche la seduta della fascia cardio finisce nel loro corpo.json (tab Cardio)');
    ok(co.storico_io.find(r => r.scheda === sett).peso === 60 && co.dati_utente.peso === 61.2, 'clienti non aperti: i valori scritti a mano nello Storico misure restano, il peso del profilo si aggiorna');
    ok(co.dati_utente.palestra && co.dati_utente.palestra.bil === 15 && co.dati_utente.palestra.dischi.join(',') === '20,10,1.25' && w.eval('telProf("giulia").ricevute').indexOf('pal-g1') >= 0,
       'clienti non aperti: la palestra del cliente (B6) arriva nei parametri del suo profilo e il telefono la vede «al PC»');
    ok(w.eval('JSON.stringify(DOC.pesate)') === pesatePrima && w.eval('activeProfile') === 'prova', 'clienti non aperti: il profilo aperto non cambia');
    /* 01/12/2026: all'avvio un giro su TUTTI i clienti collegati, non uno ogni 90 secondi */
    { const n = await w.eval('(function(){ var _a=telAltriCollegati, _g=telGiroAltri, fatti=[]; telAltriCollegati=function(){ return ["a","b","c"]; };' +
        ' telGiroAltri=async function(){ fatti.push(1); }; return telGiroTutti().then(function(r){ telAltriCollegati=_a; telGiroAltri=_g; return r+":"+fatti.length; }); })()');
      ok(n === '3:3', 'all\'avvio: telGiroTutti passa da tutti i clienti collegati, uno dopo l\'altro'); }
    ok(H.nomi(L2, 'dal-telefono/eventi/').length === 0 && ['2026-11-23T07:00:00|61.2', 'fg1', 'dieta|2026-11-23|g1'].every(id => w.eval('telProf("giulia").ricevute').indexOf(id) >= 0),
       'clienti non aperti: salvati su disco, tolti dall\'hub e segnati fra le ricevute (il telefono li vede «al PC»)');
    /* un file illeggibile non si riscrive mai: l'arrivo resta sull'hub */
    await fsmem.writeFile('TMS_Dati/giulia/alimentazione.json', '{rotto');
    H.metti(L2, 'dal-telefono/eventi/dieta-g2.json', await cifra({ tipo: 'tms-dieta', id: 'dieta|2026-11-24|g2', data: '2026-11-24', valore: 'no', ora: '2026-11-24T20:00:00.000Z' }));
    await w.eval('telGiroAltri()');
    ok(fsmem._files.get('TMS_Dati/giulia/alimentazione.json') === '{rotto' && H.nomi(L2, 'dal-telefono/eventi/').length === 1, 'clienti non aperti: con un file illeggibile non si scrive niente e l\'arrivo resta sull\'hub');
    /* aperto il profilo mentre si salva: niente conferme, al giro dopo arriva senza doppioni */
    await fsmem.writeFile('TMS_Dati/giulia/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
    w.eval('var _w=writeJson; writeJson=async function(a,b,c){ await _w(a,b,c); profiloCambi++; };');
    await w.eval('telGiroAltri()');
    w.eval('writeJson=_w;');
    ok(H.nomi(L2, 'dal-telefono/eventi/').length === 1, 'clienti non aperti: se intanto si cambia profilo non si toglie niente dall\'hub');
    await w.eval('telGiroAltri()');
    ok(H.nomi(L2, 'dal-telefono/eventi/').length === 0 && JSON.parse(fsmem._files.get('TMS_Dati/giulia/alimentazione.json')).aderenza['2026-11-24'].v === 'no', 'clienti non aperti: al giro dopo arriva');
    /* il battito di una seduta coi pesi di un cliente non aperto resta sull'hub finché non si apre il suo profilo */
    H.metti(L2, 'dal-telefono/eventi/sedutafc-g1.json', await cifra({ tipo: 'tms-seduta-fc', seduta: { id: 'p|g1', giorno: 'Giorno 1', settimana: 1, data: '2026-11-24', ora: '18:00:00', durataSec: 3000, fcMedia: 120, fcPicco: 150, fc: [110, 130], fcPasso: 5 } }));
    await w.eval('telGiroAltri()');
    ok(H.nomi(L2, 'dal-telefono/eventi/').length === 1 && w.eval('telProf("giulia").ricevute').indexOf('p|g1') < 0, 'clienti non aperti: il battito di una seduta coi pesi aspetta sull\'hub che si apra il profilo');
    /* sonno e giorno dal bracciale di un cliente non aperto: nel suo corpo.json, senza aprirlo */
    H.metti(L2, 'dal-telefono/eventi/sonno-2026-11-25.json', await cifra({ tipo: 'tms-sonno', id: 'sonno|2026-11-25|ab12', notte: { id: '2026-11-25', inizio: '2026-11-24T23:00', fine: '2026-11-25T07:00', fasi: [[0, 480, 'leggero']], punteggio: 77 } }));
    H.metti(L2, 'dal-telefono/eventi/giorno-2026-11-25.json', await cifra({ tipo: 'tms-giorno', id: 'giorno|2026-11-25|cd34', giorno: { data: '2026-11-25', passi: 6100, rmssd: 52 } }));
    H.metti(L2, 'dal-telefono/eventi/sonno-rotto.json', await cifra({ tipo: 'tms-sonno', id: 'sonno|x|1', notte: { id: 'x', inizio: 'ieri', fine: 'oggi' } }));
    await w.eval('telGiroAltri()');
    { const co2 = JSON.parse(fsmem._files.get('TMS_Dati/giulia/corpo.json'));
      ok(co2.recupero && co2.recupero.notti.length === 1 && co2.recupero.notti[0].punteggio === 77 && co2.recupero.giorni[0].passi === 6100 && w.eval('telProf("giulia").ricevute').indexOf('giorno|2026-11-25|cd34') >= 0 &&
         !H.file(L2, 'dal-telefono/eventi/giorno-2026-11-25.json') && H.file(L2, 'dal-telefono/eventi/sonno-rotto.json'),
         'clienti non aperti: notte e giorno dal bracciale nel loro corpo.json (Recupero); una notte senza orari validi resta sull\'hub'); }
    H.sql.prepare('DELETE FROM file WHERE lid = ? AND percorso = ?').run(L2, 'dal-telefono/eventi/sonno-rotto.json');
    /* la panoramica nelle Impostazioni */
    await w.eval('impostazioniModal()');
    { const righe = [...d.querySelectorAll('#imp-tel .tel-cliente')];
      ok(righe.length === 2 && righe.some(r => /Giulia/.test(r.textContent) && r.querySelector('[data-tel-apri="giulia"]') && /arrivate/.test(r.textContent)) && righe.some(r => r.classList.contains('is-on')),
         'Impostazioni: panoramica dei clienti collegati (ultimo dal telefono, cosa è arrivato, «Apri»)'); }
    w.eval('closeModal()');
    await w.eval('telStacca("giulia")'); w.eval('profili=profili.filter(function(x){ return x.slug!=="giulia"; })'); }
  /* FILE .TMS (26/11/2026): esporta, importa, archivia un cliente; password facoltativa */
  { w.eval('var _cf=conferma, _av=avviso, _pks=pkScarica; window.__avvisi=[]; conferma=function(){ return Promise.resolve(true); }; avviso=function(m){ window.__avvisi.push(String(m)); return Promise.resolve(); }; pkScarica=function(b,n){ window.__pk={b:b, n:n}; };');
    ok(w.eval('(function(){ var v=[{nome:"a.json", dati:new TextEncoder().encode("{\\"x\\":1}")},{nome:"foto/f.jpg", dati:new Uint8Array([1,2,3,250])}]; var r=zipLeggi(zipScrivi(v)); return r.length===2 && r[1].nome==="foto/f.jpg" && r[1].dati[3]===250; })()'),
       'file .tms: l\'archivio ZIP si scrive e si rilegge uguale');
    ok(w.eval('(function(){ var z=zipScrivi([{nome:"a.json", dati:new TextEncoder().encode("ciao ciao")}]); z[38]^=255; try{ zipLeggi(z); return false; }catch(e){ return /rovinato/.test(e.message); } })()'), 'file .tms: un file rovinato si riconosce (controllo CRC)');
    /* un esercizio personalizzato usato dal cliente: deve viaggiare col file */
    w.eval('(function(){ var n=' + J(righePC()[0].esercizio) + '; if(!DOC.esercizi.some(function(e){ return e.nome===n; })) DOC.esercizi.push({nome:n, gruppo:"Gambe", personalizzato:true}); rebuildEs(); })()');
    /* esporta senza password */
    let pe = w.eval('pacchettoEsporta("prova", false)'); await settle(40);
    ok(/Esporta/.test(d.getElementById('modal').textContent) && d.getElementById('pk-pw-on'), 'file .tms: «Esporta» chiede se proteggere con una password');
    d.getElementById('pk-ok').click(); await pe;
    ok(w.eval('__pk.n') === 'Cliente Prova.tms' && w.eval('__pk.b.length') > 200, 'file .tms: esce «Cliente Prova.tms»');
    w.eval('window.__pkChiaro=__pk.b');
    const letto = JSON.parse(await w.eval('pacchettoLeggi(__pkChiaro, function(){ return Promise.resolve(null); }).then(function(p){ return JSON.stringify({f:p.man.formato, s:p.man.profilo.slug, foto:p.foto.length, sch:!!p.dati.scheda, es:p.esercizi.length}); })'));
    ok(letto.f === 'tms-cliente' && letto.s === 'prova' && letto.sch && letto.foto >= 1 && letto.es >= 1,
       'file .tms: dentro ci sono scheda, storico, misure, alimentazione, foto (' + letto.foto + ') ed esercizi usati (' + letto.es + ')');
    ok(!w.eval('new TextDecoder().decode(__pkChiaro)').includes(w.eval('telProf("prova").codice')), 'file .tms: il codice del telefono collegato non viaggia col file');
    /* esporta con password */
    pe = w.eval('pacchettoEsporta("prova", false)'); await settle(40);
    d.getElementById('pk-pw-on').checked = true; d.getElementById('pk-pw-on').dispatchEvent(new w.Event('change'));
    d.getElementById('pk-pw').value = 'segreta1'; d.getElementById('pk-pw2').value = 'segreta2'; d.getElementById('pk-ok').click(); await settle(20);
    ok(w.eval('__avvisi').some(m => /non sono uguali/.test(m)), 'file .tms: le due password devono essere uguali');
    d.getElementById('pk-pw2').value = 'segreta1'; d.getElementById('pk-ok').click(); await pe;
    w.eval('window.__pkCif=__pk.b');
    ok(!w.eval('new TextDecoder().decode(__pkCif)').includes('Cliente Prova') && w.eval('pkJson(zipLeggi(__pkCif),"tms.json").cifrato') === true, 'file .tms: con la password il contenuto è cifrato (nemmeno il nome si legge)');
    ok(await w.eval('pacchettoLeggi(__pkCif, function(){ return Promise.resolve("sbagliata"); }).then(function(){ return "aperto"; }, function(e){ return e.message; })') === 'Password sbagliata.', 'file .tms: con la password sbagliata non si apre');
    ok(await w.eval('pacchettoLeggi(__pkCif, function(){ return Promise.resolve("segreta1"); }).then(function(p){ return p.man.profilo.slug; })') === 'prova', 'file .tms: con la password giusta si apre');
    /* importa: c'è già → «aggiungilo come nuovo» */
    w.eval('window.__esTolto=DOC.esercizi.find(function(e){ return e.nome===' + J(righePC()[0].esercizio) + '; }); DOC.esercizi=DOC.esercizi.filter(function(e){ return e!==__esTolto; }); rebuildEs();');
    let pi = w.eval('pacchettoImporta(__pkChiaro)'); await settle(40);
    ok(d.querySelector('[data-pk-scelta="nuovo"]') && d.querySelector('[data-pk-scelta="sostituisci"]'), 'file .tms: se il cliente c\'è già chiede se aggiungerlo come nuovo o sostituirlo');
    d.querySelector('[data-pk-scelta="nuovo"]').click();
    const nuovo = await pi;
    ok(nuovo === 'prova-2' && w.eval('profili.some(function(p){ return p.slug==="prova-2" && /importato/.test(p.nome); })') && fsmem._files.has('TMS_Dati/prova-2/scheda.json') && fsmem._files.has('TMS_Dati/prova-2/corpo.json')
       && [...fsmem._files.keys()].some(k => k.startsWith('TMS_Dati/prova-2/foto/')), 'file .tms: importato come cliente nuovo, con i suoi file e le foto');
    ok(w.eval('DOC.esercizi.some(function(e){ return e.nome===' + J(righePC()[0].esercizio) + '; })'), 'file .tms: l\'esercizio che mancava nel catalogo torna (si aggiunge solo quello che manca)');
    ok(w.eval('activeProfile') === 'prova', 'file .tms: importare non cambia il profilo aperto');
    /* archivia: esporta e toglie dalla lista */
    pe = w.eval('pacchettoEsporta("prova-2", true)'); await settle(40);
    ok(/Archivia/.test(d.getElementById('modal').textContent), 'file .tms: «Archivia» spiega cosa succede');
    d.getElementById('pk-ok').click(); await pe; await settle(40);
    ok(!w.eval('profili.some(function(p){ return p.slug==="prova-2"; })') && /prova/i.test(w.eval('__pk.n')), 'file .tms: archiviato, il cliente esce dalla lista (la cartella va nel cestino dei profili)');
    /* importa sopra quello che c'è: «sostituisci» */
    pi = w.eval('pacchettoImporta(__pkCif)'); await settle(40);
    d.getElementById('pk-pwi').value = 'segreta1'; d.getElementById('pk-pwi-ok').click(); await settle(400);
    d.querySelector('[data-pk-scelta="sostituisci"]').click();
    ok(await pi === 'prova' && w.eval('activeProfile') === 'prova' && w.eval('DOC.scheda.settimanale.length') === righePC().length && w.eval('__avvisi').some(m => /Cliente importato/.test(m) && /QR/.test(m)),
       'file .tms: sostituisce il cliente (il vecchio va nel cestino) e ricorda di ricollegare il telefono col QR');
    await w.eval('pacchettoImporta(new Uint8Array([1,2,3,4]))');
    ok(w.eval('__avvisi').some(m => /non è un cliente del TMS/.test(m)), 'file .tms: un file qualsiasi viene rifiutato con un messaggio chiaro');
    { const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'electron', 'package.json'), 'utf8')), fa = ((pkg.build || {}).fileAssociations || [])[0] || {};
      const ico = fs.existsSync(path.join(ROOT, 'electron', 'build', 'tms.ico')) ? fs.readFileSync(path.join(ROOT, 'electron', 'build', 'tms.ico')) : null;
      ok(fa.ext === 'tms' && fa.icon === 'tms.ico' && ico && ico.readUInt16LE(2) === 1 && ico.readUInt16LE(4) >= 7, 'file .tms: nell\'installer estensione registrata con la sua icona (tms.ico, ' + (ico ? ico.readUInt16LE(4) : 0) + ' misure)');
      const fb = ((pkg.build || {}).fileAssociations || [])[1] || {}, icb = fs.existsSync(path.join(ROOT, 'electron', 'build', 'tmsb.ico')) ? fs.readFileSync(path.join(ROOT, 'electron', 'build', 'tmsb.ico')) : null;
      ok(fb.ext === 'tmsb' && fb.icon === 'tmsb.ico' && icb && icb.readUInt16LE(2) === 1 && icb.readUInt16LE(4) >= 7 && !icb.equals(ico), 'file .tmsb: estensione registrata con la sua icona, diversa da quella del .tms (tmsb.ico, ' + (icb ? icb.readUInt16LE(4) : 0) + ' misure)'); }
    w.eval('conferma=_cf; avviso=_av; pkScarica=_pks; closeModal();'); }
  /* fine seduta sul telefono, poi «💾 Salva nello Storico» sul PC: la settimana si cristallizza */
  scrivi('rpe-0', '7'); scrivi('min-0', '60'); await giroTel(); await giroPC();
  ok(J(w.eval('JSON.stringify(DOC.scheda.rpe.settimanale)')) === J(J({ [righePC()[0].giorno]: { rpe: 7, min: 60 } })), 'fatica e durata della seduta scritte sul telefono arrivano sul PC');
  /* battito di una seduta coi pesi: dal telefono alla scheda del PC (quel giorno), cifrato; non nel tab Cardio */
  { const g0 = sw.eval('GIORNI[0]'), sett = sw.eval('+((SCHEDA.sync||{}).settimana)||0');
    sw.eval('SEDUTE_PESI_FC.push(' + J({ id: 'p|2026-11-24T17:00:00.000Z', giorno: g0, settimana: sett, data: '2026-11-24', ora: '18:00:00', durataSec: 3600, fcMedia: 118, fcPicco: 151, fc: [110, 120, 130], fcPasso: 5, dispositivo: 'Polar H10' }) + ')');
    await sw.eval('colEventi()');
    const evS = H.nomi(LID, 'dal-telefono/eventi/').filter(k => /sedutafc-/.test(k));
    ok(evS.length === 1 && !/Polar H|"fcPicco"\s*:\s*151/.test(H.file(LID, evS[0])), 'telefono: il battito della seduta coi pesi diventa un file cifrato sull\'hub' + (evS.length === 1 ? '' : ' → ' + J(evS) + ' ' + sw.eval('JSON.stringify(SEDUTE_PESI_FC.map(function(x){ return [x.id, x.ev||null, !!x.pc]; }))')));
    const nCardio = w.eval('DOC.cardio.length');
    await giroPC(); await settle(450);
    ok(w.eval('(DOC.scheda.fcSedute||{})[' + J(g0) + '] && DOC.scheda.fcSedute[' + J(g0) + '].fcMedia') === 118 && w.eval('DOC.cardio.length') === nCardio,
       'PC: il battito arriva nella scheda, legato a quel giorno (non nel tab Cardio)');
    ok(!H.file(LID, evS[0]), 'PC: salvato, il file del battito se ne va dall\'hub');
    await giroTel();
    ok(sw.eval('SEDUTE_PESI_FC[0].pc===true'), 'telefono: il battito della seduta risulta «al PC»'); }
  /* sonno e dati del giorno dal bracciale (27/11/2026): telefono → hub (cifrati) → PC → DOC.recupero → Corpo › Recupero */
  { const z = n => String(n).padStart(2, '0'), ymd = d => d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
    const ieri = new Date(); ieri.setHours(0, 0, 0, 0); ieri.setDate(ieri.getDate() - 1);
    const altro = new Date(ieri.getTime()); altro.setDate(altro.getDate() - 1);
    const Yd = ymd(ieri), Pd = ymd(altro);
    const N = { id: Yd, inizio: Pd + 'T23:18', fine: Yd + 'T06:52', fasi: [[0, 12, 'sveglio'], [12, 52, 'leggero'], [52, 97, 'profondo'], [97, 133, 'rem'], [133, 454, 'leggero']], punteggio: 82,
      _da: new Date(Pd + 'T23:18').getTime(), _a: new Date(Yd + 'T06:52').getTime(), _ts: 1 };
    /* i campioni di ieri: un'ora di camminata (100 passi al minuto, battito 110), mezz'ora a 150 bpm, e dentro la notte HRV,
       SpO2, respirazione, pelle; più battito a riposo, SpO2 e stress del giorno */
    const y0 = new Date(Yd + 'T00:00:00').getTime(), mi = m => y0 + m * 60000;
    const S1 = [], S19 = [], S46 = [];
    for (let k = 0; k < 60; k++) S1.push([mi(9 * 60 + k), 100, 110]);
    for (let k = 0; k < 30; k++) S1.push([mi(18 * 60 + k), 0, 150]);
    for (let k = 0; k < 4; k++) S19.push([mi(10 * 60 + k), 20 + 10 * k]);
    for (let k = 0; k < 3; k++) S46.push([mi(3 * 60 + k), 33.5 + 0.1 * k]);
    await sw.eval('(async function(){ await zpdCarica(); ZPD.notti[' + J(Yd) + ']=' + J(N) + '; ZPD.s[1]=' + J(S1) + '; ZPD.passi[' + J(Yd) + ']=6000;' +
      'ZPD.s[19]=' + J(S19) + '; ZPD.s[46]=' + J(S46) + '; ZPD.s[58]=[[' + (N._a + 3600000) + ',54]]; ZPD.s[73]=[[' + mi(120) + ',45],[' + mi(240) + ',51]];' +
      'ZPD.s[78]=[[' + mi(120) + ',62.3]]; ZPD.s[37]=[[' + mi(200) + ',97],[' + mi(700) + ',95]]; ZPD.s[38]=[[' + mi(100) + ',94],[' + mi(300) + ',96]]; ZPD.s[56]=[[' + mi(150) + ',14],[' + mi(250) + ',16]];' +
      'ZPD.s[18]=[[' + mi(900) + ',60]]; })()');
    ok(sw.eval('zpPreparaEventi()') === 2, 'telefono: dalla notte e dai campioni di ieri nascono due eventi (tms-sonno, tms-bracciale)');
    const telG = JSON.parse(sw.eval('JSON.stringify(zpGiornoValori(' + J(Yd) + '))')), telN = JSON.parse(sw.eval('JSON.stringify(zpNotteValori(ZPD.notti[' + J(Yd) + ']))'));
    await sw.eval('zpdSalva()');   /* come alla fine di una sincronizzazione vera: i dati del bracciale si salvano */
    await sw.eval('colEventi()');
    const evR = H.nomi(LID, 'dal-telefono/eventi/').filter(k => /\/(sonno|bracciale)-/.test(k));
    ok(evR.length === 2 && evR.some(k => k.indexOf('sonno-' + Yd) >= 0) && evR.every(k => !/profondo|leggero|"att"/.test(H.file(LID, k))), 'telefono: sull\'hub un file per la notte e uno per i campioni del giorno, cifrati');
    await giroPC(); await settle(450);
    const mese = Yd.slice(0, 7), fileB = 'TMS_Dati/prova/bracciale/' + mese + '.json';
    const R = JSON.parse(w.eval('JSON.stringify(DOC.recupero)')), nP = R.notti.find(n => n.id === Yd);
    ok(nP && nP.punteggio === 82 && nP.fasi.length === 5 && nP.inizio === Pd + 'T23:18' && !('_da' in nP) && !R.giorni.some(g => g.data === Yd),
       'PC: la notte entra in DOC.recupero; del giorno NESSUNA media salvata in corpo.json');
    const FB = JSON.parse(fsmem._files.get(fileB) || 'null');
    ok(FB && FB.formato === 'tms-bracciale' && FB.giorni[Yd] && FB.giorni[Yd].att === JSON.parse(sw.eval('JSON.stringify(ZPD.eventi[' + J('bracciale|' + Yd) + '].dati)')).att && !/passi|rmssd/.test(JSON.stringify(FB)),
       'PC: i campioni stanno così come sono in bracciale/' + mese + '.json (un file al mese)');
    ok(evR.every(k => !H.file(LID, k)), 'PC: salvati e tolti dall\'hub');
    await w.eval('brCarica(brMesiTra(' + J(Pd.slice(0, 7)) + ',' + J(mese) + '))');
    const pcG = JSON.parse(w.eval('JSON.stringify(brGiornoValori(' + J(Yd) + ', DOC.recupero.notti))')), pcN = JSON.parse(w.eval('JSON.stringify(brNotteValori(DOC.recupero.notti.find(function(n){ return n.id===' + J(Yd) + '; })))'));
    ok(J(pcG) === J(Object.assign({}, telG, { passi: 6000 })) && pcG.rmssd === 48 && pcG.spo2Min === 95 && pcG.stressMax === 60 && pcG.tempPelle === 33.6 && pcG.resp === 15,
       'PC: dai campioni ricalcola ESATTAMENTE i valori che il telefono calcolava prima (passi, FC a riposo, HRV, SpO2, stress, pelle della notte, respirazione): ' + J(pcG));
    ok(pcN && pcN.spo2 === telN.spo2 && pcN.resp === telN.resp && pcN.hrv === telN.hrv, 'PC: SpO2, respirazione e HRV della notte uguali a quelli del telefono');
    if(!w.eval('(DOC.pesate||[]).length')) w.eval('DOC.dati_utente.peso=DOC.dati_utente.peso||80');   /* senza pesate: il peso del profilo */
    const kc = JSON.parse(w.eval('JSON.stringify(kcGiorno(' + J(Yd) + '))'));
    ok(kc && kc.completo && kc.tot === kc.bas + kc.vit + kc.mov + kc.dig && kc.mov > 300 && Math.abs(kc.dig - kc.tot * 0.1) <= 1 && kc.pal > 1.3 && kc.pal < 2.2,
       'PC: le calorie di ieri si calcolano dai campioni (metabolismo ' + (kc && kc.bas) + ' + vita quotidiana ' + (kc && kc.vit) + ' + movimento ' + (kc && kc.mov) + ' + digestione ' + (kc && kc.dig) + ' = ' + (kc && kc.tot) + ', livello ' + (kc && kc.pal.toFixed(2)) + ')');
    /* MET corretti (Marco, 06/12/2026: «ok correggiamo il metabolismo»): MET × il metabolismo a riposo della persona */
    ok(Math.abs(w.eval('kcDaMet(8, {peso:100, rmr:2040})*60') - 680) < 1e-9 && Math.abs(sw.eval('kcDaMet(8, {peso:100, rmr:2040})*60') - 680) < 1e-9 &&
       Math.abs(w.eval('kcDaMet(3, {peso:75, rmr:1902.5})') - 3 * 1902.5 / 1440) < 1e-12 && w.eval('kcDaMet(6, {peso:80, rmr:1800})') === sw.eval('kcDaMet(6, {peso:80, rmr:1800})'),
       'MET corretti (Kozey 2010) su PC e telefono: MET × metabolismo a riposo / 1440 (100 kg col 30 % di grasso, metabolismo 2040: un’ora di corsa 680 kcal, non 840)');
    /* digestione dalla dieta del periodo (28/11/2026, Marco: «sì, dalla dieta») */
    { const cibo = w.eval('FOOD.find(function(f){ return f.per100 && f.per100.proteine>5 && f.per100.zuccheri>5 && f.per100.grassi>1; }).nome');
      w.eval('window.__perPrima=JSON.stringify(DOC.alimentazione.periodi||[]); window.__adPrima=JSON.stringify(DOC.alimentazione.aderenza||{});');
      w.eval('DOC.alimentazione.periodi=[{id:"t", fase:"cut", dal:' + J(Pd) + ', al:"", righe:[{alimento:' + J(cibo) + ', grammi:500}]}]');
      const atteso = w.eval('kcTefMacro(foodVal(' + J(cibo) + ',500,"proteine"), foodVal(' + J(cibo) + ',500,"zuccheri"), foodVal(' + J(cibo) + ',500,"grassi"))');
      const kd = JSON.parse(w.eval('JSON.stringify(kcGiorno(' + J(Yd) + '))'));
      /* lo stesso numero sul telefono: il PC gli manda i periodi coi totali del piano (1.12.0) */
      const dt = JSON.parse(w.eval('JSON.stringify(dietePerTelefono())'));
      sw.eval('window.__dietePrima=SCHEDA.diete; SCHEDA.diete=' + J(dt));
      const tefTel = sw.eval('(kcDietaDi(' + J(Yd) + ')||{}).tef'), tefPC = w.eval('kcDietaDi(' + J(Yd) + ').tef');
      sw.eval('SCHEDA.diete=window.__dietePrima');
      ok(dt.length === 1 && dt[0].dal === Pd && dt[0].al === '' && dt[0].kcal > 0 && Math.abs(tefTel - tefPC) < 0.5 && w.eval('Array.isArray(telExtra(telProf()).dati.diete)'),
         'digestione: il PC manda al telefono i periodi della dieta coi totali del piano e il telefono calcola la stessa digestione (' + Math.round(tefPC) + ' kcal)');
      w.eval('DOC.alimentazione.aderenza=DOC.alimentazione.aderenza||{}; DOC.alimentazione.aderenza[' + J(Yd) + ']={v:"no", t:1}');
      const kn = JSON.parse(w.eval('JSON.stringify(kcGiorno(' + J(Yd) + '))'));
      ok(kd && kd.digDa === 'dieta' && Math.abs(kd.dig - atteso) <= 1 && atteso > 20 && kn.digDa === 'stima' && Math.abs(kn.dig - kn.tot * 0.1) <= 1 && kd.bas === kc.bas && kd.mov === kc.mov,
         'PC: nei giorni del periodo la digestione viene dai macronutrienti del piano (' + Math.round(atteso) + ' kcal); col giorno segnato «dieta non seguita» torna il 10 %');
      w.eval('DOC.alimentazione.periodi=JSON.parse(window.__perPrima); DOC.alimentazione.aderenza=JSON.parse(window.__adPrima)'); }
    await giroTel();
    ok(sw.eval('Object.keys(ZPD.eventi).every(function(k){ return ZPD.eventi[k].pc===true; })'), 'telefono: notte e campioni risultano «al PC»');
    sw.eval('colRender()');
    ok(sd.getElementById('col-box').classList.contains('imp-ok') && !sd.getElementById('col-box').classList.contains('aperta') && sd.querySelector('#col-box .imp-apri'),
       'telefono collegato al PC: in Impostazioni i comandi del collegamento stanno nella tendina «Gestisci», chiusa');
    /* lo stesso giorno arriva di nuovo con un minuto in più e senza i minuti di sera (potati): sul PC si FONDE */
    sw.eval('ZPD.s[1]=ZPD.s[1].filter(function(v){ return v[2]!==150; }).concat([[' + mi(20 * 60) + ',120,120]])');
    ok(sw.eval('zpPreparaEventi()') === 1, 'telefono: cambiati i campioni, un solo evento nuovo (la notte uguale non si rimanda)');
    await sw.eval('zpdSalva()');
    await sw.eval('colEventi()'); await giroPC(); await settle(450);
    w.eval('BR_CACHE.slug=null'); await w.eval('brCarica([' + J(mese) + '])');
    ok(w.eval('brGiornoValori(' + J(Yd) + ', DOC.recupero.notti).passi') === 6120 && w.eval('brMinuti(' + J(Yd) + ').bpm[18*60+5]') === 150 &&
       w.eval('DOC.recupero.notti.filter(function(n){ return n.id===' + J(Yd) + '; }).length') === 1,
       'PC: lo stesso giorno arrivato di nuovo si fonde minuto per minuto (il minuto nuovo entra, quelli che il telefono non ha più restano)');
    /* Corpo › Recupero si riempie da solo */
    w.eval('localStorage.setItem("tms-corpo-vista", JSON.stringify({prova:"recupero"})); showTab("corpo")'); await settle(150);
    await settle(150);
    const rb2 = d.getElementById('recupero-box');
    ok(rb2 && !rb2.hidden && rb2.querySelector('.recu-notte') && /23:18/.test(rb2.textContent) && /06:52/.test(rb2.textContent) && /82/.test(rb2.textContent) && /6\.?120/.test(rb2.textContent),
       'PC: Corpo › Recupero mostra l\'ultima notte (23:18 → 06:52, punteggio 82) e i passi calcolati dai campioni');
    ok(rb2.querySelector('.recu-kcal') && /Calorie bruciate/.test(rb2.textContent) && rb2.querySelectorAll('.recu-kcal svg rect').length > 3 && /Livello di attività misurato/.test(rb2.textContent),
       'PC: nel Recupero il riquadro «Calorie bruciate» (barre per giorno, media, livello di attività misurato, dieta)');
    /* spiegazioni dei valori del bracciale (28/11/2026): un «?» per ogni valore, la nota si apre con le fonti */
    ok(rb2.querySelectorAll('.spieg-btn[data-spieg^="br-"]').length >= 11, 'PC: nel Recupero un «?» per ogni valore del bracciale (riquadri, notte, grafici, calorie): ' + rb2.querySelectorAll('.spieg-btn[data-spieg^="br-"]').length);
    rb2.querySelector('[data-spieg="br-hrv"]').click(); await settle(30);
    ok(/Variabilità del battito/.test((d.getElementById('modal') || {}).textContent || '') && /Shaffer/.test(d.getElementById('modal').textContent), 'PC: il «?» dell\'HRV apre la sua spiegazione, con le fonti');
    w.eval('closeModal()');
    /* suggerimento della dieta: stessa formula sul PC e sul telefono; testi delle spiegazioni uguali nei due */
    { const casi = [{ fase: 'cut', consumo: 2640, peso: 80, grasso: 15, rmr: 1800 }, { fase: 'cut', consumo: 2300, peso: 95, grasso: null }, { fase: 'bulk', consumo: 2640, peso: 80, esperienza: 'intermedio' },
        { fase: 'bulk', consumo: 3100, peso: 72, esperienza: 'avanzato' }, { fase: 'mant', consumo: 2500, peso: 64 }, { fase: 'cut', consumo: 1900, peso: 80, rmr: 1996 }, { fase: 'bulk', consumo: 400, peso: 80 }];
      const pcS = w.eval('JSON.stringify(' + J(casi) + '.map(function(o){ return dsSuggerisci(o); }))'), telS = sw.eval('JSON.stringify(' + J(casi) + '.map(function(o){ return dsSuggerisci(o); }))');
      ok(pcS === telS && JSON.parse(pcS)[0].kcal === 2170 && JSON.parse(pcS)[6] === null,
         'dieta: il suggerimento del PC e quello del telefono danno gli stessi numeri (cut, massa, avanzato, mantenimento, sotto il metabolismo, consumo assurdo)');
      /* cut col modello di Hall (Marco 02/12/2026: «Sì, anche lì»): 80 kg col 15 % di grasso → circa 5.880 kcal per kg perso */
      { const S = JSON.parse(pcS), kk = p => w.eval('consumoKcalKg(12,' + (-0.8 * p) + ')'), at = p => Math.round((2640 - 0.8 * p * kk(p) / 7) / 10) * 10;
        ok(S[0].hall === true && Math.abs(S[0].kcalKg - 5877) < 1 && S[0].kcal === at(0.7) && S[0].min === at(1) && S[0].max === at(0.5) && S[0].min === 1970 && S[0].max === 2300,
           'cut col modello di Hall: 80 kg col 15 % di grasso, consumo 2.640 → ' + S[0].kcal + ' kcal (' + S[0].min + '–' + S[0].max + '), ' + Math.round(S[0].kcalKg) + ' kcal per kg perso');
        ok(S[1].hall === false && S[1].kcalKg === 7700 && S[1].kcal === Math.round((2300 - 95 * 0.007 * 7700 / 7) / 10) * 10 && !('kcalKg' in S[2]) && !('kcalKg' in S[4]),
           'senza la massa grassa il cut usa 7.700 kcal per kg; massa e mantenimento non usano l\'energia per kg'); }
      ok(w.eval('JSON.stringify(SPIEG_BR)') === sw.eval('JSON.stringify(SAL_INFO.it)') && w.eval('JSON.stringify(SPIEG_BR_EN)') === sw.eval('JSON.stringify(SAL_INFO.en)') &&
         w.eval('Object.keys(SPIEG_BR).every(function(k){ return SPIEG[k]===SPIEG_BR[k] && SPIEG_EN[k]===SPIEG_BR_EN[k]; })'),
         'spiegazioni: i testi del telefono sono uguali a quelli del PC (italiano e inglese) e stanno fra le note dei grafici'); }
    /* nell'Alimentazione il riquadro del suggerimento: prima dal fabbisogno del profilo, poi dai giorni interi del bracciale */
    { const prima = w.eval('JSON.stringify({f:DOC.dati_utente.faseAlim, m:DOC.dati_utente.metab_basale, l:DOC.dati_utente.livello_attivita})');
      w.eval('DOC.dati_utente.faseAlim="cut"; DOC.dati_utente.metab_basale=1800; DOC.dati_utente.livello_attivita=1.5; showTab("alimentazione")'); await settle(150);
      let ds = d.querySelector('#alim-side .ds-box');
      ok(ds && /Suggerimento per la fase/.test(ds.textContent) && /Cut/.test(ds.textContent) && /dal fabbisogno del profilo/.test(ds.textContent) && /2\.?700 kcal/.test(ds.textContent) &&
         /Da mangiare/.test(ds.textContent) && ds.querySelector('[data-spieg="dieta-suggerita"]') && /kg a settimana \([\d.]+ kcal per kg(, senza la massa grassa)?\)/.test(ds.textContent),
         'PC: nell\'Alimentazione il suggerimento per la fase (cut) parte dal fabbisogno del profilo (1800 × 1,5 = 2700) finché mancano 4 giorni interi col bracciale');
      const giorni = JSON.parse(sw.eval(`(function(){ const salva=ZPD; ZPD=zpdVuoto(); ZPD.s[1]=[]; const out={}, d=new Date(); d.setHours(12,0,0,0);
        for(let i=2;i<=6;i++){ const x=new Date(d); x.setDate(d.getDate()-i); const g=dataLoc(x), d0=new Date(g+'T00:00:00').getTime();
          for(let k=0;k<1440;k++) ZPD.s[1].push([d0+k*60000, (k>=600 && k<660)? 100 : 0, 0]); out[g]=zpGiornoGrezzo(g); }
        ZPD=salva; return JSON.stringify(out); })()`));
      w.eval('(function(G){ const C=brCache(); Object.keys(G).forEach(function(g){ const m=g.slice(0,7), o={}; o[g]=G[g]; C.mesi[m]=Object.assign({}, C.mesi[m]||{}, brPuliti(o)); }); })(' + J(giorni) + ')');
      const cons = JSON.parse(w.eval('JSON.stringify(dsConsumo())'));
      w.eval('renderAlimentazione()'); await settle(80);
      ds = d.querySelector('#alim-side .ds-box');
      ok(cons && cons.fonte === 'bracciale' && cons.giorni === 5 && ds && /media di 5 giorni interi col bracciale/.test(ds.textContent),
         'PC: con 5 giorni interi del bracciale il consumo di partenza è la loro media (' + (cons && Math.round(cons.kcal)) + ' kcal) e il riquadro lo dice');
      const P0 = JSON.parse(prima);
      w.eval('(function(p){ var u=DOC.dati_utente; [["faseAlim","f"],["metab_basale","m"],["livello_attivita","l"]].forEach(function(c){ if(p[c[1]]===undefined) delete u[c[0]]; else u[c[0]]=p[c[1]]; }); })(' + J(P0) + ')'); }
    w.eval('localStorage.removeItem("tms-corpo-vista"); showTab("allenamento")'); await settle(50); }
  ok(sd.getElementById('ck-0').textContent === '✔', 'telefono: la riga dello squat è spuntata ✔ (toccata questa settimana)');
  w.eval('telSettimanaSalvata(202647)'); await settle(20); await giroPC(); await giroTel(); await settle(50);
  ok(w.eval('telProf().settimana') === 2 && sw.eval('SCHEDA.sync.settimana') === 2, 'Salva nello Storico: la settimana sale a 2 sul PC e sul telefono');
  ok(sd.getElementById('rpe-0').value === '' && sd.getElementById('min-0').value === '' && sd.getElementById('ck-0').textContent === '' && sd.getElementById('s-0').value === '4',
     'telefono: fatica, durata e spunte ripartono da zero; la scheda resta quella (4 serie) ed è ancora collegata');
  ok(/Settimana salvata/.test(sd.getElementById('col-avvisi').textContent), 'telefono: «✔ Settimana salvata nello Storico sul PC»');
  scrivi('s-0', '5'); await giroTel(); await giroPC();
  ok(righePC()[0].serie === 5, 'dopo il salvataggio la scheda resta collegata: la settimana dopo si modifica come prima');
  /* collegamento dal telefono: il codice si scrive come si vuole; sbagliato non collega */
  sw.eval('colStacca(); navEntra(); mostra("col"); colRender();');
  ok(sw.eval('SCHEDA.collegata') === false && sd.getElementById('col').hidden === false && sd.getElementById('col-codice-box').hidden === false && !sd.getElementById('col-cartella'),
     'telefono: «Scollega» lascia la scheda come scheda normale; schermata col solo campo del codice (niente cartella)');
  ok(sd.getElementById('col-hub') && sd.getElementById('col-hub').closest('#col-codice-box') && sd.getElementById('col-codice-box').hidden === false, 'telefono: da scollegato c\'è anche il campo «Hub del tuo personal»');
  sd.getElementById('col-hub').value = 'prova pt'; sd.getElementById('col-codice').value = w.eval('telCodiceBello(' + J(CODICE) + ')'); { let msgH = ''; const alH = sw.alert; sw.alert = m => { msgH = String(m); }; await sw.eval('colCollega()'); sw.alert = alH;
    ok(!sw.eval('colConf().lid') && /nome dell'hub non va bene/.test(msgH), 'telefono: con un nome dell\'hub sbagliato non prova nemmeno, e lo dice'); }
  sd.getElementById('col-hub').value = 'Prova-PT'; sd.getElementById('col-codice').value = 'zzzz-zzzz-zzzz-zzzz-zzzz'; await sw.eval('colCollega()');
  ok(!sw.eval('colConf().lid') && /Codice sconosciuto su questo hub/.test(sd.getElementById('col-stato').textContent) && !sw.eval('COL.hubProva'), 'telefono: con un codice sbagliato l\'hub non lo fa entrare, e lo dice (controllare codice e hub)');
  sd.getElementById('col-codice').value = w.eval('telCodiceBello(' + J(CODICE) + ')').toLowerCase(); await sw.eval('colCollega()');
  ok(sw.eval('colConf().lid') === LID && sw.eval('colConf().slug') === 'prova' && sw.eval('colConf().nome') === 'Cliente Prova' && sw.eval('colConf().hub') === 'https://tms-hub.prova-pt.workers.dev' &&
     sd.getElementById('col-hub').value === '' && /Hub: prova-pt/.test(sd.getElementById('col-stato').textContent),
     'telefono: col codice giusto (anche minuscolo, coi trattini) trova il suo profilo e si collega; l\'hub resta nel collegamento e si vede');
  sw.eval('risali();'); await giroTel(); await settle(50);
  ok(sw.eval('!!SCHEDA.collegata'), 'telefono: ricollegato, con una scheda già sul telefono chiede e riprende quella del PC');
  /* 18/11/2026: «Rinumera da 1» sul PC col telefono collegato → anche il telefono passa ai nomi nuovi e la
     fatica della seduta segue il suo giorno, senza tornare indietro dal telefono */
  { w.eval('DOC.scheda.settimanale.forEach(function(r){ if(r.esercizio) r.giorno="Giorno 6"; }); DOC.scheda.rpe=DOC.scheda.rpe||{}; DOC.scheda.rpe.settimanale={"Giorno 6":{rpe:7,min:50}}; persist("scheda");');
    await giroPC(); await giroTel(); await giroPC(); await settle(50);
    const prima = sw.eval('WROWS.every(function(r){ return r.giorno==="Giorno 6"; })') && sw.eval('colLocale().sedute["Giorno 6"].rpe') === 7;
    w.eval('rinumeraGiorni(); persist("scheda");');
    await giroPC(); await giroTel(); await giroPC(); await giroTel(); await giroPC(); await settle(50);
    const rp = JSON.parse(w.eval('JSON.stringify(DOC.scheda.rpe.settimanale)'));
    ok(prima && righePC().every(r => r.giorno === 'Giorno 1') && sw.eval('WROWS.every(function(r){ return r.giorno==="Giorno 1"; })') &&
       rp['Giorno 1'] && rp['Giorno 1'].rpe === 7 && !rp['Giorno 6'] && sw.eval('colLocale().sedute["Giorno 1"].rpe') === 7,
       'Rinumera da 1 col telefono collegato: anche il telefono passa a «Giorno 1» e la fatica resta sulla seduta giusta, da tutte e due le parti'); }
  /* recupero su un PC nuovo: col solo codice di recupero tornano personal e collegamento del profilo */
  { await giroPC(); await giroTel(); await giroPC();
    const prima = JSON.parse(w.eval('JSON.stringify(telProf("prova"))')), serieHub = righePC()[0].serie;
    /* PC nuovo: impostazioni vuote e dati da un backup più vecchio (3 serie al posto dell'ultima scheda) */
    w.eval('localStorage.removeItem("tms-telefono"); TEL=null; _telId={}; DOC.scheda.settimanale[0].serie=3;');
    ok(!w.eval('telPersonal()') && !w.eval('telProf("prova")'), 'PC nuovo (impostazioni vuote): né personal né collegamenti');
    /* intanto, sul telefono, il cliente cambia il peso dello squat */
    scrivi('p-0', '90'); await giroTel();
    let errRec = ''; try { await w.eval('telRecupera("AAAA-BBBB-CCCC-DDDD-EEEE-FFFF")'); } catch (e) { errRec = String(e.message || e); }
    ok(/sconosciuto/.test(errRec) && !w.eval('telPersonal()'), 'recupero: un codice che l\'hub non conosce non attiva niente');
    const n = await w.eval('telRecupera(' + J(w.eval('telCodiceBello(' + J(REC) + ')')) + ', "https://tms-hub.prova-pt.workers.dev")');
    ok(w.eval('telPersonal().hub') === 'https://tms-hub.prova-pt.workers.dev', 'recupero: il PC nuovo si ricorda anche l\'indirizzo dell\'hub');
    const dopo = JSON.parse(w.eval('JSON.stringify(telProf("prova"))'));
    ok(n === 1 && w.eval('telPersonal().codice') === REC && dopo.codice === prima.codice && dopo.lid === prima.lid,
       'recupero: col codice di recupero tornano il personal e il collegamento del profilo (stesso codice del telefono)');
    ok(dopo.settimana === prima.settimana && prima.settimana === 2 && (prima.ricevute || []).every(x => dopo.ricevute.includes(x)) && dopo.ombra && dopo.riparti === true,
       'recupero: settimana (2) e pesate e foto già ricevute si riprendono dall\'hub, non ripartono da zero');
    await giroPC(); await giroTel(); await giroPC(); await settle(50);
    ok(serieHub === 5 && righePC()[0].serie === 5 && righePC()[0].peso === 90 && sd.getElementById('s-0').value === '5' && sd.getElementById('p-0').value === '90' && !w.eval('telProf("prova").riparti'),
       'recupero con un backup vecchio: la scheda riparte dall\'ultima unita (5 serie, non le 3 del backup) e la modifica fatta intanto sul telefono (90 kg) resta, da tutte e due le parti');
    ok(sw.eval('COL.stato') === 'ok' && sw.eval('SCHEDA.sync.settimana') === 2, 'dopo il recupero il telefono continua a funzionare senza toccarlo, sempre alla settimana 2'); }
  /* chiusura del TMS con una modifica non ancora mandata: ultimo giro con l'hub, poi la finestra si chiude da sola */
  { const chiudiVero = w.close; let chiuso = 0; w.close = () => { chiuso++; };
    w.eval('DOC.scheda.settimanale[0].rip=11; persist("scheda");'); await settle(30);
    const ev = new w.Event('beforeunload', { cancelable: true }); w.dispatchEvent(ev);
    const trattenuta = ev.defaultPrevented && chiuso === 0;
    for (let k = 0; k < 80 && !chiuso; k++) await settle(100);
    await giroTel(); await settle(50);
    ok(trattenuta && chiuso === 1 && sd.getElementById('r-0').value === '11' && !w.eval('_telSporco'),
       'chiusura del TMS con una modifica appena fatta: la finestra aspetta l\'ultimo giro con l\'hub, poi si chiude da sola; il telefono ha la modifica');
    w.eval('_telChiudi=false; _telChiusuraIn=false;');
    const ev2 = new w.Event('beforeunload', { cancelable: true }); w.dispatchEvent(ev2);
    ok(!ev2.defaultPrevented && chiuso === 1, 'chiusura senza niente in sospeso: la finestra si chiude subito');
    w.close = chiudiVero; }
  /* «Nuovo codice»: il telefono vecchio non entra più, il legame vecchio sparisce dall'hub */
  { w.eval('closeModal(); impostazioniModal()'); await settle(30);
    await clic('imp-tel-nuovo', 500);
    const P2 = JSON.parse(w.eval('JSON.stringify(telProf("prova"))'));
    await giroPC(); await giroTel();
    ok(P2.lid !== LID && P2.codice !== CODICE && H.sql.prepare('SELECT COUNT(*) AS n FROM file WHERE lid = ?').get(LID).n === 0 && H.file(P2.lid, 'dal-pc/scheda.json') && P2.settimana === 2,
       'Nuovo codice: nuovo legame con la scheda già sopra, quello vecchio tolto dall\'hub coi suoi file; la settimana resta');
    ok(sw.eval('COL.stato') === 'staccato' && /non vale più/.test(sd.getElementById('col-stato').textContent || sw.eval('COL.errore')), 'Nuovo codice: il telefono col codice vecchio lo dice («il collegamento non vale più»)');
    w.eval('closeModal()'); }
  /* promemoria */
  sw.eval('avvSalvaConf({on:true, ora:"21:00"}); PESATE=[];');
  { const l = JSON.parse(sw.eval('JSON.stringify(avvLista(new Date(2026,10,16,8,0)))'));
    ok(l.length === 28 && l[0].id === 7000 && new Date(l[0].at).getHours() === 21 && /foto/.test(l[0].titolo) && /Pesata/.test(l[0].titolo) && l[0].pagina === 'bil' && !/foto/.test(l[1].titolo),
       'promemoria: ogni sera alle 21 la pesata, il lunedì anche le foto (28 giorni)'); }
  sw.eval('PESATE=[{id:"x", data:"2026-11-16", ora:"07:00:00", peso:72}];');
  { const l = JSON.parse(sw.eval('JSON.stringify(avvLista(new Date(2026,10,16,8,0)))'));
    ok(l[0].pagina === 'foto' && !/Pesata/.test(l[0].titolo), 'promemoria: se ti sei già pesato oggi, stasera resta solo quello delle foto'); }
  { const l = JSON.parse(sw.eval('JSON.stringify(avvLista(new Date(2026,10,17,22,0)))'));
    ok(new Date(l[0].at).getDate() === 18, 'promemoria: passata l\'ora, si parte da domani'); }
  sw.eval('avvSalvaConf({on:false, ora:"21:00"})');
  ok(sw.eval('avvLista(new Date()).length') === 0, 'promemoria: spenti, nessuno');
  /* APK nuovo su GitHub (versione.json del sito) */
  H.versioneApk = { versione: '1.3.0', file: 'TMS-Scheda-1.3.0.apk', sha256: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', url: 'https://github.com/marcomartinellione-create/TMS/releases/download/v1.1.29/TMS-Scheda-1.3.0.apk', pubblicata: '2026-11-18' };
  await sw.eval('colApk(true)');
  ok(H.installati.length === 1 && H.installati[0][0] === H.versioneApk.url && H.installati[0][1] === H.versioneApk.sha256, 'APK nuovo su GitHub: lo propone e lo scarica dalla release (con l\'impronta da controllare)');
  H.versioneApk = { versione: '1.2.0', file: 'TMS-Scheda-1.2.0.apk', sha256: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', url: 'https://github.com/marcomartinellione-create/TMS/releases/download/v1.1.28/TMS-Scheda-1.2.0.apk' };
  await sw.eval('colApk(true)');
  ok(H.installati.length === 1 && sw.eval('COL.apk') === null, 'APK della stessa versione: niente da proporre');
  /* «Stacca» sul PC: l'hub cancella legame e file */
  { const lidOra = w.eval('telProf("prova").lid');
    await w.eval('impostazioniModal()'); await settle(30); await clic('imp-tel-togli', 400);
    ok(!w.eval('telProf("prova")') && H.sql.prepare('SELECT COUNT(*) AS n FROM legami').get().n === 0 && H.sql.prepare('SELECT COUNT(*) AS n FROM file WHERE lid = ?').get(lidOra).n === 0,
       'Stacca: il profilo non è più collegato e sull\'hub non resta niente di quel cliente');
    w.eval('closeModal()'); }
  /* chiusura pulita: niente giri del telefono a finestra chiusa */
  sw.eval('clearInterval(COL.timer); clearTimeout(COL.prestoT); clearTimeout(COL.modT); clearTimeout(COL.avvisoT); clearTimeout(_avvT);');
  for (let k = 0; k < 100 && sw.eval('COL.inCorso'); k++) await settle(30);
  sw.eval('clearTimeout(COL.prestoT); clearTimeout(COL.modT);');
  sub.window.close();
  /* senza APK (pagina nel browser) niente collegamento */
  { const s2 = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html', beforeParse(win){ win.scrollTo = () => {}; win.TMS_HUB = H.URL; } });
    await settle(200);
    ok(s2.window.document.getElementById('col-da-ben').hidden === true, 'fuori dall\'APK: niente «Collega al PC»');
    s2.window.close(); }
  w.eval('clearInterval(_telTimer); clearTimeout(_telModT);');
  ok(errors.length === 0, 'telefono collegato: nessun errore runtime sul PC' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T15: gruppi di Training Set (solo per ordinare, filtrare e cercare: nessun effetto sui calcoli) ---');
{
  /* A · profilo VECCHIO senza gruppi, da file (scenario autosufficiente: gira anche in CI, senza TMS_Dati) */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  /* confronto a chiavi ordinate: conta il contenuto, non l'ordine in cui le chiavi sono scritte */
  const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : (v && typeof v === 'object') ? '{' + Object.keys(v).sort().map(k => J(k) + ':' + canon(v[k])).join(',') + '}' : J(v);
  const ES = (nome, macro, prim, sec) => ({ nome, macro, gruppo: macro, tipo: 'Multi-articolare', fattore: 1, muscoli_primari: prim, muscoli_secondari: sec, target: prim.concat(sec).join(', ') });
  const schedaVecchia = { settimanale: [{ giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', note: '', serie: 3, rip: 5, peso: 100, rest: '2:00' }], mensile: [], riscaldamento: {},
    setAttivo: 'Palestra', tipoAllenamento: 'forza', setsOrdine: ['Palestra', 'Casa'],
    setsSalvati: { Casa: { settimanale: [{ giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', note: '', serie: 3, rip: 10, peso: 40 }], mensile: [], riscaldamento: {}, tipoAllenamento: 'generale' } } };
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'anna', nome: 'Anna', creato: '2026-01-01' }], active: 'anna' }));
  await fsmem.writeFile('TMS_Dati/esercizi.json', J([ES('Squat con bilanciere', 'Gambe', ['quadricipiti'], ['glutei'])]));
  await fsmem.writeFile('TMS_Dati/anna/scheda.json', J(schedaVecchia));
  await fsmem.writeFile('TMS_Dati/anna/storico.json', J([202640, 202641].map(s => ({ scheda: s, esercizio: 'Squat con bilanciere', seduta: 1, test: false, macro: 'Gambe', serie: 3, rip: 5, peso: 100, rest: '2:00', rir: null, set: 'Palestra' }))));
  await fsmem.writeFile('TMS_Dati/anna/corpo.json', J({ dati_utente: { sesso: 'F', nascita: '1990-01-01', peso: 60, altezza: 165 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/anna/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document; w.alert = () => {}; w.confirm = () => true;
  w.eval('showTab("allenamento"); showTab("progressi"); showTab("profilo"); showTab("allenamento"); persist("scheda");'); await settle(500);
  ok(canon(JSON.parse(w.eval('JSON.stringify(DOC.scheda)'))) === canon(schedaVecchia) && canon(JSON.parse(fsmem._files.get('TMS_Dati/anna/scheda.json'))) === canon(schedaVecchia),
     'gruppi/profilo vecchio: si apre identico (in memoria e su disco, nessun campo nuovo)');
  ok(w.eval('tsGruppi().length') === 0 && w.eval('JSON.stringify(tsPerGruppo(ensureSets().setsOrdine))') === J([{ gruppo: '', nomi: ['Palestra', 'Casa'] }]), 'gruppi/profilo vecchio: tutti i set stanno in «Senza gruppo»');
  d.getElementById('training-set').click();
  ok(d.querySelector('#tnd-pop .tnd-chips').hidden === true && d.querySelectorAll('#tnd-pop .tnd-gr').length === 0 && [...d.querySelectorAll('#tnd-pop .tnd-lista [data-tnd-v]')].map(b => b.dataset.tndV).join('|') === 'Palestra|Casa' &&
     d.querySelector('#training-set .tnd__nota') === null, 'gruppi/profilo vecchio: il menù Training Set mostra i set in fila, senza bottoni né intestazioni di gruppo');
  ok(d.querySelector('#tnd-pop .tnd-azioni [data-tnd-v="__cerca__"]') !== null, 'gruppi: «Gestisci i gruppi…» tra le azioni del menù Training Set');
  w.eval('tendinaChiudi(false); showTab("progressi")');
  d.getElementById('prog-set').click();
  ok(d.querySelector('#tnd-pop .tnd-chips').hidden === true && d.querySelectorAll('#tnd-pop .tnd-gr').length === 0 && [...d.querySelectorAll('#tnd-pop .tnd-lista [data-tnd-v]')].map(b => b.dataset.tndV).join('|') === '__tutti__|Casa|Palestra',
     'gruppi/profilo vecchio: nei Progressi «Tutto il percorso» e i set in fila, senza gruppi');
  w.eval('tendinaChiudi(false)');
  /* dati scritti a mano: elenco ripulito, gruppi usati ma non elencati aggiunti, idempotente */
  w.eval('DOC.scheda.setsGruppi=["  A ","A","",null]; DOC.scheda.setsSalvati.Casa.gruppo="  B  "; DOC.scheda.gruppo="   "; ensureSets();');
  ok(w.eval('JSON.stringify(DOC.scheda.setsGruppi)') === '["A","B"]' && w.eval('DOC.scheda.setsSalvati.Casa.gruppo') === 'B' && w.eval('"gruppo" in DOC.scheda') === false && w.eval('JSON.stringify(ensureSets().setsGruppi)') === '["A","B"]',
     'gruppi: elenco ripulito e idempotente (doppioni, nomi vuoti, gruppi usati ma non elencati)');
  w.eval('tsTogliGruppo("A"); tsTogliGruppo("B");');
  ok(canon(JSON.parse(w.eval('JSON.stringify(DOC.scheda)'))) === canon(schedaVecchia), 'gruppi: togliendo l\'ultimo gruppo la scheda torna senza campi dei gruppi');
  /* il filtro è legato al profilo: un altro profilo riparte da «Tutti» */
  w.eval('tsNuovoGruppo("Sala"); tsFiltroSet("pesi","Sala"); window.__ap=activeProfile;');
  ok(w.eval('tsFiltroGet("pesi")') === 'Sala' && w.eval('activeProfile="altro"; var _v=tsFiltroGet("pesi"); activeProfile=window.__ap; _v') === '__tutti__', 'gruppi/filtro: un altro profilo riparte da «Tutti»');
  w.eval('tsTogliGruppo("Sala")');
  ok(errors.length === 0, 'gruppi/profilo vecchio: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}
{
  /* B · profilo dimostrativo incorporato nell'HTML (cinque Training Set): assegnazione, filtro,
     ricerca, rinomina, rimozione, riquadro, nuovo set — e i numeri restano identici */
  const fsmem = makeTmsFS();
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document, avvisi = []; w.alert = x => { avvisi.push(String(x)); }; w.confirm = () => true;
  const E = s => w.eval(s), J2 = o => JSON.stringify(o);
  ok(E('ensureSets().setsOrdine.join("|")') === 'Ipertrofia A|Forza|Powerlifting|Casa · manubri|Ipertrofia B' && E('DOC.scheda.setAttivo') === 'Ipertrofia B' && E('tsGruppi().length') === 0,
     'gruppi: il profilo dimostrativo parte con cinque set e nessun gruppo');
  const progSet0 = E('progSetGet()');
  /* fotografia dei calcoli: 1RM e TL delle righe, settimane aggregate (tutte e per set), riferimenti
     della ragnatela, distribuzione, carico cronico, Progresso reale, record, stalli */
  E('window.__calcoli=function(){ var s=ensureSets(), nomi=s.setsOrdine.slice(), ag=schedeAggr(), last=ag[ag.length-1], o={};' +
    ' o.ag=ag; o.agSet=nomi.map(function(n){ return schedeAggr(n); }); o.rif=rifCalcola(); o.rifSet=nomi.map(function(n){ return rifCalcola(null,{set:n}); });' +
    ' o.voci=vociDistribuzione(last.sets,{D:last.setsD,I:last.setsI},rifCalcola()); o.cron=caricoCronico(ag,true); o.tlUlt=tlUltimaScheda();' +
    ' o.ip=indiceProgresso("__tutti__",null); o.ipSet=nomi.map(function(n){ return indiceProgresso(n,null); }); o.ex=exerciseList("__tutti__",null);' +
    ' o.rec=MAINLIFTS.map(function(L){ return realMax(nomeAttuale(L.nome)); }); o.plat=plateauList();' +
    ' o.righe=schedaRows().map(function(r){ return [sTL(r),sPct(r),rmMostrato(r)]; }); return JSON.stringify(o); };');
  /* e di quello che si legge a video: Pesi, Progressi, Analisi senza le barre dei menù */
  const pannello = id => { const p = d.getElementById(id).cloneNode(true); p.querySelectorAll('.bar').forEach(b => b.remove()); return p.textContent.replace(/\s+/g, ' ').trim(); };
  const vedi = () => { E('showTab("allenamento")'); const a = pannello('panel-allenamento'); E('showTab("progressi")'); const b = pannello('panel-progressi'); E('showTab("analisi")'); const c = pannello('panel-analisi'); return a + '\n§\n' + b + '\n§\n' + c; };
  const calc0 = E('__calcoli()'), vista0 = vedi(), tel0 = E('JSON.stringify(costruisciSchedaJSON({},true))');
  ok(calc0.length > 1000 && vista0.length > 1000, 'gruppi/calcoli: fotografia dei numeri prima dei gruppi');
  /* 1 · creare i gruppi e metterci i set */
  ok(E('tsNuovoGruppo("Palestra")') === 'Palestra' && E('tsNuovoGruppo("  Corpo   libero ")') === 'Corpo libero' && E('tsNuovoGruppo("palestra")') === 'Palestra' && E('tsGruppi().join("|")') === 'Palestra|Corpo libero',
     'gruppi: si creano (spazi ripuliti); un nome già usato, anche con maiuscole diverse, non fa un doppione');
  E('["Ipertrofia A","Forza","Powerlifting","Ipertrofia B"].forEach(function(n){ tsAssegnaGruppo(n,"Palestra"); }); tsAssegnaGruppo("Casa · manubri","Corpo libero"); persist("scheda");');
  ok(E('tsGruppoDi("Forza")') === 'Palestra' && E('tsGruppoDi("Casa · manubri")') === 'Corpo libero' && E('DOC.scheda.gruppo') === 'Palestra' && E('DOC.scheda.setsSalvati.Forza.gruppo') === 'Palestra',
     'gruppi/assegnazione: il gruppo sta dentro ogni set, anche in quello aperto');
  ok(E('tsAssegnaGruppo("Forza","")') === true && E('tsGruppoDi("Forza")') === '' && E('tsAssegnaGruppo("Forza","PALESTRA")') === true && E('tsGruppoDi("Forza")') === 'Palestra' && E('tsAssegnaGruppo("Non esiste","Palestra")') === false,
     'gruppi/assegnazione: «Senza gruppo», gruppo scritto con maiuscole diverse, set inesistente');
  E('switchTrainingSet("Casa · manubri")');
  ok(E('DOC.scheda.gruppo') === 'Corpo libero' && E('DOC.scheda.setsSalvati["Ipertrofia B"].gruppo') === 'Palestra', 'gruppi: il gruppo viaggia col set quando si cambia Training Set');
  E('switchTrainingSet("Ipertrofia B")');
  await settle(500);
  { const sj = JSON.parse(fsmem._files.get('TMS_Dati/template/scheda.json'));
    ok(J2(sj.setsGruppi) === '["Palestra","Corpo libero"]' && sj.gruppo === 'Palestra' && sj.setsSalvati['Casa · manubri'].gruppo === 'Corpo libero', 'gruppi: salvati in scheda.json (elenco e gruppo dentro ogni set)'); }
  /* 2 · i numeri non cambiano: con i gruppi, e col filtro per gruppo acceso */
  ok(E('__calcoli()') === calc0, 'gruppi/calcoli: 1RM, TL, volumi, riferimenti della ragnatela, Progresso reale, record e stalli identici con i gruppi');
  ok(vedi() === vista0, 'gruppi/calcoli: Pesi, Progressi e Analisi mostrano gli stessi numeri con i gruppi');
  E('tsFiltroSet("pesi","Corpo libero"); tsFiltroSet("prog","Corpo libero");');
  ok(E('__calcoli()') === calc0 && vedi() === vista0, 'gruppi/calcoli: anche col filtro per gruppo acceso (Pesi e Progressi) i numeri non cambiano');
  ok(E('JSON.stringify(costruisciSchedaJSON({},true))') === tel0, 'gruppi/telefono: la scheda che va al telefono è identica (il gruppo non ci va)');
  /* 3 · il menù Training Set della barra Pesi (menù a tendina dell'app): gruppi a bottoni, set divisi
     per gruppo con la spunta su quello aperto, ricerca, tastiera, chiusura, azioni */
  const voci = () => [...d.querySelectorAll('#tnd-pop .tnd-lista [data-tnd-v]')].map(b => b.dataset.tndV).join('|');
  const grTit = () => [...d.querySelectorAll('#tnd-pop .tnd-gr__nome')].map(x => x.textContent).join('|');
  E('showTab("allenamento")');
  ok(d.getElementById('training-set').tagName === 'BUTTON' && d.querySelector('#training-set .tnd__val').textContent === 'Ipertrofia B' && d.querySelector('#training-set .tnd__nota').textContent === 'Palestra' && d.getElementById('ts-gruppo') === null,
     'menù Training Set: un pulsante col set aperto e il suo gruppo (niente menù Gruppo a parte)');
  d.getElementById('training-set').click();
  { const pop = d.getElementById('tnd-pop'), chips = [...pop.querySelectorAll('[data-tnd-gr]')];
    ok(pop !== null && d.getElementById('training-set').getAttribute('aria-expanded') === 'true', 'menù Training Set: al clic si apre il riquadro dell\'app');
    ok(chips.map(b => b.dataset.tndGr).join('|') === '__tutti__|Palestra|Corpo libero' && pop.querySelector('[data-tnd-gr].is-on').dataset.tndGr === 'Corpo libero' && chips[1].textContent === 'Palestra4',
       'menù Training Set: in cima i bottoni dei gruppi col numero di set (Senza gruppo, vuoto, non c\'è), acceso quello filtrato');
    ok(voci() === 'Casa · manubri' && grTit() === 'Corpo libero', 'menù Training Set: col filtro «Corpo libero» solo i suoi set, sotto il nome del gruppo');
    pop.querySelector('[data-tnd-gr="__tutti__"]').click(); }
  ok(E('tsFiltroGet("pesi")') === '__tutti__' && voci() === 'Ipertrofia A|Forza|Powerlifting|Ipertrofia B|Casa · manubri' && grTit() === 'Palestra|Corpo libero',
     'menù Training Set: con «Tutti» tornano tutti e cinque i set, divisi per gruppo');
  ok(d.querySelector('#tnd-pop .tnd-voce.is-sel').dataset.tndV === 'Ipertrofia B' && d.querySelector('#tnd-pop [data-tnd-v="Forza"] .tnd-info').textContent === 'Forza',
     'menù Training Set: spunta sul set aperto e tipo di allenamento accanto a ogni set');
  ok([...d.querySelectorAll('#tnd-pop .tnd-azioni [data-tnd-v]')].map(b => b.dataset.tndV).join('|') === '__new__|__cerca__|__rename__|__delete__' && d.querySelector('#tnd-pop [data-tnd-v="__delete__"]').classList.contains('tnd-az--pericolo'),
     'menù Training Set: in fondo le azioni, Elimina in rosso');
  { const ce = d.querySelector('#tnd-pop .tnd-cerca input');
    ok(d.activeElement === ce, 'menù Training Set: aperto, si può scrivere subito nella ricerca');
    ce.value = 'iper'; ce.dispatchEvent(new w.Event('input'));
    ok(voci() === 'Ipertrofia A|Ipertrofia B', 'menù Training Set: la ricerca restringe l\'elenco, in tutti i gruppi');
    d.querySelector('#tnd-pop [data-tnd-gr="Corpo libero"]').click();
    ok(voci() === '' && /Nessun Training Set con questo nome/.test(d.getElementById('tnd-pop').textContent) && d.activeElement === ce, 'menù Training Set: dentro un gruppo cerca solo lì (e la casella resta pronta)');
    ce.value = 'MANUBRI'; ce.dispatchEvent(new w.Event('input'));
    ok(voci() === 'Casa · manubri', 'menù Training Set: senza badare alle maiuscole');
    ce.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }
  ok(E('DOC.scheda.setAttivo') === 'Casa · manubri' && d.getElementById('tnd-pop') === null, 'menù Training Set: Invio apre il set trovato e chiude il riquadro');
  E('switchTrainingSet("Ipertrofia B"); tsFiltroSet("pesi","__tutti__"); renderAllenamento();');
  d.getElementById('training-set').click();
  { const k = key => d.querySelector('#tnd-pop .tnd-cerca input').dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true }));
    k('ArrowDown'); k('ArrowDown');
    ok(d.querySelector('#tnd-pop .is-att') !== null && d.querySelector('#tnd-pop .is-att').dataset.tndV === 'Forza', 'menù Training Set: le frecce scorrono le voci');
    k('Escape');
    ok(d.getElementById('tnd-pop') === null && d.activeElement === d.getElementById('training-set') && E('DOC.scheda.setAttivo') === 'Ipertrofia B', 'menù Training Set: Esc chiude senza cambiare e torna sul pulsante'); }
  d.getElementById('training-set').click();
  d.body.dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true }));
  ok(d.getElementById('tnd-pop') === null, 'menù Training Set: un clic fuori lo chiude');
  d.getElementById('training-set').click(); d.getElementById('training-set').click();
  ok(d.getElementById('tnd-pop') === null && d.getElementById('training-set').getAttribute('aria-expanded') === 'false', 'menù Training Set: un secondo clic sul pulsante lo chiude');
  d.getElementById('training-set').click(); E('renderAllenamento()');
  ok(d.getElementById('tnd-pop') === null, 'menù Training Set: se la barra si ridisegna il riquadro non resta appeso');
  d.getElementById('training-set').click(); d.querySelector('#tnd-pop [data-tnd-v="__cerca__"]').click();
  ok(d.getElementById('tsm-lista') !== null && d.getElementById('tnd-pop') === null, 'menù Training Set: «Gestisci i gruppi…» apre il riquadro dei gruppi');
  E('closeModal()');
  ok(typeof E('EN[document.getElementById("training-set").title]') === 'string' && E('EN["Cerca un Training Set…"]') === 'Search a Training Set…' && E('EN["Senza gruppo"]') === 'No group',
     'EN: i testi del menù Training Set hanno la traduzione');
  ok(E('JSON.stringify(tsPerGruppo(ensureSets().setsOrdine,{cerca:"iper"}))') === J2([{ gruppo: 'Palestra', nomi: ['Ipertrofia A', 'Ipertrofia B'] }]), 'gruppi/ricerca: «iper» trova i set in tutti i gruppi');
  ok(E('tsPerGruppo(ensureSets().setsOrdine,{cerca:"iper",filtro:"Corpo libero"}).length') === 0 && E('tsPerGruppo(ensureSets().setsOrdine,{cerca:"MANUBRI",filtro:"Corpo libero"})[0].nomi.join()') === 'Casa · manubri',
     'gruppi/ricerca: dentro un gruppo cerca solo lì, senza badare alle maiuscole');
  ok(E('tsPerGruppo(ensureSets().setsOrdine,{cerca:"IPERTRÒFIA  b"})[0].nomi.join()') === 'Ipertrofia B', 'gruppi/ricerca: più parole, accenti e spazi doppi');
  ok(E('tsPerGruppo(ensureSets().setsOrdine,{filtro:"__senza__"}).length') === 0, 'gruppi/filtro «Senza gruppo»: vuoto quando ogni set ha il suo gruppo');
  /* 4 · Progressi: «Dati da analizzare» è lo stesso menù; i gruppi restringono l'elenco, i dati analizzati no */
  E('tsFiltroSet("prog","Corpo libero"); progSetSet("Forza"); showTab("progressi");');
  ok(d.getElementById('prog-set').tagName === 'BUTTON' && d.getElementById('prog-set').value === 'Forza' && d.querySelector('#prog-set .tnd__val').textContent === 'Forza' && d.getElementById('prog-gruppo') === null,
     'Progressi: «Dati da analizzare» è il menù dell\'app, col set scelto');
  d.getElementById('prog-set').click();
  { const pop = d.getElementById('tnd-pop');
    ok(voci() === '__tutti__|Casa · manubri' && pop.querySelector('[data-tnd-gr].is-on').dataset.tndGr === 'Corpo libero', 'Progressi: col gruppo «Corpo libero» l\'elenco mostra «Tutto il percorso» e i suoi set');
    const agPrima = E('JSON.stringify(schedeAggr(progSetGet()))');
    pop.querySelector('[data-tnd-gr="Palestra"]').click();
    ok(E('progSetGet()') === 'Forza' && E('JSON.stringify(schedeAggr(progSetGet()))') === agPrima && d.getElementById('tnd-pop') === pop, 'Progressi: cambiare gruppo non cambia i dati analizzati (e il menù resta aperto)');
    ok(/^\d+ sett\.$/.test(pop.querySelector('[data-tnd-v="Forza"] .tnd-info').textContent) && pop.querySelector('.tnd-voce.is-sel').dataset.tndV === 'Forza', 'Progressi: spunta sul set scelto e le sue settimane salvate accanto');
    pop.querySelector('[data-tnd-gr="__tutti__"]').click();
    ok(grTit() === 'Palestra|Corpo libero' && E('tsFiltroGet("prog")') === '__tutti__', 'Progressi: con «Tutti» i set sono divisi per gruppo');
    pop.querySelector('[data-tnd-v="Casa · manubri"]').click(); }
  ok(E('progSetGet()') === 'Casa · manubri' && d.getElementById('prog-set').value === 'Casa · manubri' && d.getElementById('tnd-pop') === null, 'Progressi: scegliere un set dal menù cambia i dati da analizzare');
  E('progSetSet(' + J2(progSet0) + ')');
  /* 5 · rinomina */
  E('tsFiltroSet("pesi","Palestra")');
  ok(E('tsRinominaGruppo("Palestra","Sala pesi")') === true && E('tsGruppi().join("|")') === 'Sala pesi|Corpo libero' && E('tsGruppoDi("Forza")') === 'Sala pesi' && E('DOC.scheda.gruppo') === 'Sala pesi',
     'gruppi/rinomina: i set seguono il gruppo');
  ok(E('tsFiltroGet("pesi")') === 'Sala pesi', 'gruppi/rinomina: il filtro acceso segue il nome nuovo');
  ok(E('tsRinominaGruppo("Sala pesi","corpo LIBERO")') === false && E('tsRinominaGruppo("Sala pesi","  ")') === false && E('tsGruppi().join("|")') === 'Sala pesi|Corpo libero',
     'gruppi/rinomina: un nome già usato da un altro gruppo (o vuoto) è rifiutato');
  ok(E('tsRinominaGruppo("Corpo libero","Corpo Libero")') === true && E('tsGruppoDi("Casa · manubri")') === 'Corpo Libero', 'gruppi/rinomina: si può cambiare anche solo una maiuscola');
  /* 6 · togli */
  E('tsFiltroSet("pesi","Corpo Libero")');
  ok(E('tsTogliGruppo("Corpo Libero")') === true && E('tsGruppi().join("|")') === 'Sala pesi' && E('tsGruppoDi("Casa · manubri")') === '' && E('ensureSets().setsOrdine.length') === 5,
     'gruppi/togli: il gruppo sparisce, i suoi set restano e passano a «Senza gruppo»');
  ok(E('"gruppo" in DOC.scheda.setsSalvati["Casa · manubri"]') === false && E('tsFiltroGet("pesi")') === '__tutti__', 'gruppi/togli: nessun gruppo rimasto appeso al set; il filtro torna a «Tutti»');
  ok(E('JSON.stringify(tsPerGruppo(ensureSets().setsOrdine,{filtro:"__senza__"}))') === J2([{ gruppo: '', nomi: ['Casa · manubri'] }]), 'gruppi/filtro «Senza gruppo»: mostra i set senza gruppo');
  ok(E('__calcoli()') === calc0, 'gruppi/calcoli: identici anche dopo rinomine e rimozioni');
  /* 7 · il riquadro «Training Set e gruppi» */
  E('showTab("allenamento")');
  d.getElementById('training-set').click(); d.querySelector('#tnd-pop [data-tnd-v="__cerca__"]').click();
  ok(d.getElementById('tsm-lista') !== null && d.getElementById('training-set').value === 'Ipertrofia B', '«Gestisci i gruppi…» apre il riquadro; il set aperto non cambia');
  ok([...d.querySelectorAll('#tsm-lista .tsm-gr__tit b')].map(b => b.textContent).join('|') === 'Sala pesi|Senza gruppo' && d.querySelectorAll('#tsm-lista .tsm-riga').length === 5 &&
     d.querySelector('#tsm-lista .tsm-riga.is-att [data-tsm-apri]').dataset.tsmApri === 'Ipertrofia B', 'riquadro gruppi: un blocco per gruppo, cinque set, quello aperto segnato');
  { const ce = d.getElementById('tsm-cerca'); ce.value = 'casa'; ce.oninput();
    ok([...d.querySelectorAll('#tsm-lista .tsm-nome')].map(b => b.textContent).join('|') === 'Casa · manubri', 'riquadro gruppi: la ricerca restringe l\'elenco');
    ce.value = 'zzz'; ce.oninput();
    ok(d.querySelectorAll('#tsm-lista .tsm-riga').length === 0 && /Nessun Training Set con questo nome/.test(d.getElementById('tsm-lista').textContent), 'riquadro gruppi: ricerca senza risultati');
    ce.value = ''; ce.oninput(); }
  d.getElementById('tsm-nuovo').click(); d.getElementById('tsm-in').value = 'Corpo libero'; d.querySelector('#tsm-lista [data-tsm-ok]').click();
  ok(E('tsGruppi().join("|")') === 'Sala pesi|Corpo libero' && /Nessun Training Set in questo gruppo/.test(d.getElementById('tsm-lista').textContent), 'riquadro gruppi: «Nuovo gruppo» crea il gruppo, anche vuoto');
  { const sel = d.querySelector('#tsm-lista [data-tsm-set="Casa · manubri"]'); sel.value = 'Corpo libero'; sel.onchange(); }
  ok(E('tsGruppoDi("Casa · manubri")') === 'Corpo libero', 'riquadro gruppi: il menù della riga mette il set in un gruppo');
  { const sel = d.querySelector('#tsm-lista [data-tsm-set="Casa · manubri"]'); sel.value = '__nuovo__'; sel.onchange(); }
  d.getElementById('tsm-in').value = 'Casa'; d.querySelector('#tsm-lista [data-tsm-ok]').click();
  ok(E('tsGruppoDi("Casa · manubri")') === 'Casa' && E('tsGruppi().join("|")') === 'Sala pesi|Corpo libero|Casa', 'riquadro gruppi: «Nuovo gruppo…» nella riga crea il gruppo e ci mette il set');
  d.querySelector('#tsm-lista [data-tsm-rin="Casa"]').click(); d.getElementById('tsm-in').value = 'corpo libero'; d.querySelector('#tsm-lista [data-tsm-ok]').click();
  ok(E('tsGruppi().join("|")') === 'Sala pesi|Corpo libero|Casa' && d.getElementById('tsm-in') !== null && avvisi.includes('Esiste già un gruppo con questo nome.'), 'riquadro gruppi: rinomina con un nome già usato → avviso, niente cambia');
  d.getElementById('tsm-in').value = 'A casa'; d.querySelector('#tsm-lista [data-tsm-ok]').click();
  ok(E('tsGruppi().join("|")') === 'Sala pesi|Corpo libero|A casa' && E('tsGruppoDi("Casa · manubri")') === 'A casa', 'riquadro gruppi: «Rinomina» nella riga del gruppo');
  w.confirm = () => false; await d.querySelector('#tsm-lista [data-tsm-togli="A casa"]').onclick(); w.confirm = () => true;
  ok(E('tsGruppi().join("|")') === 'Sala pesi|Corpo libero|A casa', 'riquadro gruppi: annullando la conferma il gruppo resta');
  await d.querySelector('#tsm-lista [data-tsm-togli="Corpo libero"]').onclick();
  ok(E('tsGruppi().join("|")') === 'Sala pesi|A casa', 'riquadro gruppi: «Togli il gruppo» dopo la conferma');
  d.querySelector('#tsm-lista [data-tsm-apri="Forza"]').click();
  ok(E('DOC.scheda.setAttivo') === 'Forza' && d.getElementById('modal-bk').classList.contains('hidden'), 'riquadro gruppi: un clic sul nome apre il set e chiude il riquadro');
  E('switchTrainingSet("Ipertrofia B")');
  /* 8 · nuovo Training Set col suo gruppo */
  E('tsFiltroSet("pesi","A casa"); nuovoTrainingSetModal();');
  ok(d.getElementById('ts-gr').value === 'A casa', 'nuovo Training Set: propone il gruppo filtrato nella barra');
  d.getElementById('ts-nome').value = 'Elastici'; d.getElementById('ts-src').value = '__vuota__'; d.getElementById('ts-src').onchange();
  d.getElementById('ts-gr').value = '__nuovo__'; d.getElementById('ts-gr').onchange();
  ok(d.getElementById('ts-gr-nuovo').hidden === false, 'nuovo Training Set: «Nuovo gruppo…» apre la casella del nome');
  d.getElementById('ts-gr-nuovo').value = 'Senza attrezzi'; d.getElementById('ts-ok').click();
  ok(E('DOC.scheda.setAttivo') === 'Elastici' && E('DOC.scheda.gruppo') === 'Senza attrezzi' && E('tsGruppi().join("|")') === 'Sala pesi|A casa|Senza attrezzi', 'nuovo Training Set: creato nel gruppo nuovo');
  E('tsFiltroSet("pesi","__tutti__"); nuovoTrainingSetModal();');
  d.getElementById('ts-nome').value = 'Forza 2'; d.getElementById('ts-src').value = 'Forza'; d.getElementById('ts-src').onchange();
  ok(d.getElementById('ts-gr').value === 'Sala pesi', 'nuovo Training Set: copiando un set propone il suo gruppo');
  d.getElementById('ts-ok').click();
  ok(E('DOC.scheda.setAttivo') === 'Forza 2' && E('DOC.scheda.gruppo') === 'Sala pesi' && E('DOC.scheda.setsSalvati.Elastici.gruppo') === 'Senza attrezzi', 'nuovo Training Set: la copia entra nel gruppo dell\'originale');
  E('creaTrainingSet("Vuoto","__vuota__")');
  ok(E('"gruppo" in DOC.scheda') === false, 'nuovo Training Set: senza indicazioni, una scheda vuota nasce «Senza gruppo»');
  /* 9 · riepilogo del profilo */
  E('showTab("profilo")');
  ok(/Sala pesi: Ipertrofia A, Forza, Powerlifting, Ipertrofia B, Forza 2/.test(d.getElementById('panel-profilo').textContent) && /Senza gruppo: Vuoto/.test(d.getElementById('panel-profilo').textContent),
     'riepilogo del profilo: i Training Set divisi per gruppo');
  await settle(400);   /* i semafori del tab Profilo si calcolano dopo: la finestra si chiude quando hanno finito */
  ok(errors.length === 0, 'gruppi: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T16: backup completo (.tmsb), ripristino di tutto o di un cliente, esercizi personalizzati nel .tms, profili fuori elenco ---');
{
  /* scenario autosufficiente (gira anche in CI): due clienti, una foto, un video personale, un esercizio creato e uno cambiato */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  const testo = k => { const v = fsmem._files.get(k); return v == null ? null : (typeof v === 'string' ? v : Buffer.from(v).toString('utf8')); };
  const uguali = (v, a) => !!v && typeof v !== 'string' && v.length === a.length && a.every((x, i) => v[i] === x);
  const ES = (nome, macro, prim) => ({ nome, macro, gruppo: macro, tipo: 'Multi-articolare', fattore: 1, muscoli_primari: prim, muscoli_secondari: [], target: prim.join(', ') });
  const SQUAT = ES('Squat con bilanciere', 'Gambe', ['quadricipiti']), PANCA = ES('Panca piana con bilanciere', 'Pettorali', ['pettorali']);
  const MIO = Object.assign(ES('Affondi con elastico', 'Gambe', ['glutei']), { video: 'video/affondi-elastico.mp4' });   /* creato a mano */
  const PANCA_MIA = Object.assign({}, PANCA, { muscoli_secondari: ['tricipiti'] });   /* c'è nell'installazione, ma è stato cambiato */
  const FOTO = [255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 250, 251], VIDEO = Array.from({ length: 300 }, (x, i) => (i * 7) & 255);
  const riga = (giorno, esercizio) => ({ giorno, esercizio, note: '', serie: 3, rip: 8, peso: 40 });
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'anna', nome: 'Anna', creato: '2026-01-01' }, { slug: 'bruno', nome: 'Bruno', creato: '2026-01-02' }], active: 'anna' }));
  await fsmem.writeFile('TMS_Dati/esercizi.json', J([SQUAT, PANCA_MIA, MIO]));
  await fsmem.writeFile('TMS_Dati/ricette.json', J([{ nome: 'Porridge', ingredienti: [] }]));
  await fsmem.writeFile('TMS_Dati/taccuino.json', J({ note: [{ testo: 'nota del taccuino' }], github: { aggiornato: '', issues: [] } }));
  await fsmem.writeFile('TMS_Dati/anna/scheda.json', J({ settimanale: [riga('Lunedì', 'Squat con bilanciere'), riga('Lunedì', 'Affondi con elastico'), riga('Giovedì', 'Panca piana con bilanciere')], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/anna/storico.json', J([{ scheda: 202640, esercizio: 'Squat con bilanciere', seduta: 1, macro: 'Gambe', serie: 3, rip: 8, peso: 40 }]));
  await fsmem.writeFile('TMS_Dati/anna/storico.backup.json', '[{"vecchio":true}]');   /* copia lasciata da una migrazione: anche questa va nel backup */
  await fsmem.writeFile('TMS_Dati/anna/appunti-coach.txt', 'un file che il TMS non conosce');   /* anche un file sconosciuto si salva, non si perde */
  await fsmem.writeFile('TMS_Dati/anna/corpo.json', J({ dati_utente: { nome: 'Anna', sesso: 'F', altezza: 165, peso: 60 }, storico_io: [], foto: [{ id: 'f1', file: 'f1.jpg', data: '2026-03-01', tag: 'fronte' }] }));
  await fsmem.writeFile('TMS_Dati/anna/alimentazione.json', J({ bulk: [], mant: [{ alimento: 'Porridge', grammi: 100 }], cut: [] }));
  await fsmem.writeFile('TMS_Dati/anna/foto/f1.jpg', new Uint8Array(FOTO));
  await fsmem.writeFile('TMS_Dati/bruno/scheda.json', J({ settimanale: [riga('Martedì', 'Squat con bilanciere')], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/bruno/storico.json', J([{ scheda: 202641, esercizio: 'Squat con bilanciere', seduta: 1, macro: 'Gambe', serie: 5, rip: 5, peso: 90 }]));
  await fsmem.writeFile('TMS_Dati/bruno/corpo.json', J({ dati_utente: { nome: 'Bruno', sesso: 'M', altezza: 180, peso: 82 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/bruno/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  await fsmem.writeFile('TMS_Dati/video/affondi-elastico.mp4', new Uint8Array(VIDEO));
  /* una cartella di profilo che l'elenco non conosce più, e una cartella qualsiasi */
  await fsmem.writeFile('TMS_Dati/bruno/documenti/consenso_2026-12-02.jpg', new Uint8Array([255, 216, 255, 1, 2]));
  await fsmem.writeFile('TMS_Dati/vecchio/scheda.json', J({ settimanale: [], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/vecchio/corpo.json', J({ dati_utente: { nome: 'Vecchio Cliente' } }));
  await fsmem.writeFile('TMS_Dati/appunti/leggimi.txt', 'non è un profilo');
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document; w.alert = () => {}; w.confirm = () => true;
  w.eval('window.__refEs=REF.esercizi; REF.esercizi=' + J([SQUAT, PANCA]) + ';');   /* il catalogo dell'installazione, fisso per la prova */
  w.eval('var _cf=conferma, _av=avviso, _pks=pkScarica; window.__avvisi=[]; conferma=function(){ return Promise.resolve(true); }; avviso=function(m){ window.__avvisi.push(String(m)); return Promise.resolve(); }; pkScarica=function(b,n){ window.__pk={b:b, n:n}; };');
  w.eval('localStorage.setItem("tms-theme","notte"); localStorage.setItem("tms-video-pers","1");');

  /* A · il backup completo: tutto quello che c'è nella cartella dei dati, così com'è */
  await w.eval('backupCostruisci(null).then(function(r){ window.__bk1=r.bytes; return true; })');
  const bk1 = await leggiTmsb(w, w.eval('window.__bk1'));
  ok(bk1.man.formato === 'tms-backup' && bk1.man.conta.profili === 2 && bk1.man.conta.foto === 1 && bk1.man.conta.video === 1 && bk1.man.conta.orfani === 1,
     'backup completo: 2 profili, 1 foto, 1 video personale, 1 profilo fuori elenco');
  ok(['scheda.json', 'storico.json', 'corpo.json', 'alimentazione.json', 'storico.backup.json', 'appunti-coach.txt', 'foto/f1.jpg'].every(f => bk1.file.anna.includes(f)) && bk1.file.bruno.includes('storico.json'),
     'backup completo: ogni file di ogni profilo (anche le copie delle migrazioni e i file sconosciuti) e le foto');
  ok(['profili.json', 'esercizi.json', 'ricette.json', 'taccuino.json'].every(f => bk1.libreria.includes(f)) && bk1.video.includes('affondi-elastico.mp4:300'),
     'backup completo: elenco dei profili, catalogo, ricette, taccuino e video personali');
  ok(bk1.orfani.includes('vecchio') && bk1.orfani.includes('appunti') && !bk1.orfani.includes('backup_automatici') && !bk1.orfani.includes('video'),
     'backup completo: anche le cartelle rimaste fuori dall\'elenco (si conta come profilo solo quella con i file di un profilo)');
  ok(bk1.impostazioni['tms-theme'] === 'notte' && bk1.impostazioni['tms-video-pers'] === '1' && bk1.telefono === null, 'backup completo: le impostazioni; senza password niente collegamenti dei telefoni');
  ok(bk1.snap.profiles.anna.storico.length === 1 && bk1.snap.profiles.bruno.storico[0].peso === 90 && bk1.snap.profiles.anna.foto.length === 1, 'backup completo: si rilegge (dà anche la fotografia dei dati, come i vecchi backup)');
  ok(await w.eval('(function(){ var z=new Uint8Array(__bk1); var v=zipLeggi(z); var i=v.find(function(x){ return x.nome==="profili/anna/foto/f1.jpg"; }); var p=i.dati.byteOffset; z[p]^=255; return backupLeggi(z, function(){ return Promise.resolve(null); }).then(function(){ return "letto"; }, function(e){ return /non è un backup/.test(e.message) ? "rifiutato" : e.message; }); })()') === 'rifiutato',
     'backup completo: un byte rovinato (anche in una foto) si riconosce e il file viene rifiutato');
  /* con la password: tutto cifrato, e dentro anche i collegamenti dei telefoni */
  w.eval('window.__telPrima=localStorage.getItem(TEL_KEY); localStorage.setItem(TEL_KEY, ' + J(J({ v: 2, profili: {}, prova: 'collegamenti-di-prova' })) + ');');
  await w.eval('backupCostruisci("segreta1").then(function(r){ window.__bkCif=r.bytes; return true; })');
  w.eval('if(window.__telPrima==null) localStorage.removeItem(TEL_KEY); else localStorage.setItem(TEL_KEY, window.__telPrima); TEL=null;');
  ok(!w.eval('new TextDecoder().decode(__bkCif)').includes('Anna') && w.eval('pkJson(zipLeggi(__bkCif),"tms.json").cifrato') === true && w.eval('pkJson(zipLeggi(__bkCif),"tms.json").formato') === 'tms-backup',
     'backup con password: tutto cifrato (nemmeno i nomi dei clienti si leggono)');
  ok(await w.eval('backupLeggi(__bkCif, function(){ return Promise.resolve("sbagliata"); }).then(function(){ return "aperto"; }, function(e){ return e.message; })') === 'Password sbagliata.', 'backup con password: con quella sbagliata non si apre');
  { const bc = await leggiTmsb(w, w.eval('__bkCif'), 'segreta1');
    ok(bc && /collegamenti-di-prova/.test(bc.telefono || '') && bc.man.telefono === true && bc.man.conta.foto === 1, 'backup con password: dentro ci sono anche i collegamenti dei telefoni'); }
  /* il backup automatico all'avvio è lo stesso backup completo, e si riapre dalla lista */
  { const auto = (await w.eval('listaBackupAutomatici()'))[0];
    ok(auto && /\.tmsb$/.test(auto.file || auto.nome || ''), 'backup automatico: è il backup completo .tmsb');
    w.eval('ripristinaBackupAutomatico(' + J(auto.file || auto.nome) + ')'); await settle(150);
    ok(/Ripristina tutto/.test(d.getElementById('modal').textContent) && /Riprendi solo un cliente/.test(d.getElementById('modal').textContent) && /Bruno/.test(d.getElementById('modal').textContent),
       'backup automatico: si riapre col riepilogo e le due scelte (tutto o un cliente)');
    w.eval('closeModal()'); }

  /* B · riprendere un solo cliente: gli altri profili non si toccano */
  await w.eval('deleteProfile("bruno",{confermato:true})'); await settle(200);
  ok(!w.eval('profili.some(function(p){ return p.slug==="bruno"; })') && !fsmem._files.has('TMS_Dati/bruno/storico.json'), 'prova: Bruno tolto (va nel cestino dei profili)');
  { const pd = w.eval('pacchettoDaFile({nome:"TMS-backup-2026-11-26.tmsb", dati:__bk1})'); await settle(80);   /* doppio clic su un .tmsb (app per PC) */
    ok(d.querySelector('[data-pk-scelta="tutto"]') && d.querySelector('[data-pk-scelta="cliente"]') && /Bruno/.test(d.getElementById('modal').textContent),
       'doppio clic su un .tmsb: si apre il backup con le due scelte, non l\'import di un cliente');
    w.eval('closeModal()'); await pd; await settle(20);
    ok(!w.eval('profili.some(function(p){ return p.slug==="bruno"; })'), 'doppio clic su un .tmsb: chiuso con ✕ non cambia nulla'); }
  { const pr = w.eval('backupApri(__bk1)'); await settle(80);
    const m = d.getElementById('modal').textContent;
    ok(/Anna/.test(m) && /Bruno/.test(m) && /Video personali/.test(m) && /Profili fuori elenco/.test(m) && d.querySelector('[data-pk-scelta="tutto"]') && d.querySelector('[data-pk-scelta="cliente"]'),
       'aprire un backup: riepilogo (profili, foto, video, fuori elenco) e le due scelte');
    d.querySelector('[data-pk-scelta="cliente"]').click(); await settle(40);
    ok(/Quale cliente/.test(d.getElementById('modal').textContent) && d.querySelector('[data-pk-scelta="anna"]') && d.querySelector('[data-pk-scelta="bruno"]'), 'Riprendi solo un cliente: chiede quale');
    d.querySelector('[data-pk-scelta="bruno"]').click();
    ok(await pr === 'bruno' && w.eval('profili.some(function(p){ return p.slug==="bruno"; })') && /90/.test(testo('TMS_Dati/bruno/storico.json') || '') && w.eval('activeProfile') === 'anna' && w.eval('profili.length') === 2,
       'Riprendi solo un cliente: Bruno torna coi suoi dati, Anna resta com\'era e aperta');
    ok(bk1.file.bruno.includes('documenti/consenso_2026-12-02.jpg') && uguali(fsmem._files.get('TMS_Dati/bruno/documenti/consenso_2026-12-02.jpg'), [255, 216, 255, 1, 2]),
       'Riprendi solo un cliente: tornano anche le sottocartelle del profilo (il foglio del consenso firmato, i dati del bracciale…)'); }

  /* C · il .tms porta gli esercizi personalizzati del cliente coi loro video */
  await w.eval('pacchettoCostruisci("anna", null).then(function(r){ window.__tmsA=r; return true; })');
  { const pk = JSON.parse(await w.eval('pacchettoLeggi(__tmsA.bytes, function(){ return Promise.resolve(null); }).then(function(p){ return JSON.stringify({pers:p.man.personalizzati, es:p.esercizi.map(function(e){ return e.nome; }), video:p.video.map(function(v){ return v.nome+":"+v.dati.length; })}); })'));
    ok(w.eval('__tmsA.nPers') === 2 && pk.pers.includes('Affondi con elastico') && pk.pers.includes('Panca piana con bilanciere') && !pk.es.includes('Squat con bilanciere'),
       'file .tms: dentro gli esercizi personalizzati del cliente (creati o cambiati), non quelli dell\'installazione');
    ok(pk.video.length === 1 && pk.video[0] === 'affondi-elastico.mp4:300', 'file .tms: col video personale dell\'esercizio'); }
  /* un altro PC: non ha l'esercizio creato né il video, e ha la panca dell'installazione com'era */
  w.eval('DOC.esercizi=DOC.esercizi.filter(function(e){ return e.nome!=="Affondi con elastico"; }).map(function(e){ return e.nome==="Panca piana con bilanciere" ? ' + J(PANCA) + ' : e; }); rebuildEs();');
  fsmem._files.delete('TMS_Dati/video/affondi-elastico.mp4');
  { const pi = w.eval('pacchettoImporta(__tmsA.bytes)'); await settle(60);
    d.querySelector('[data-pk-scelta="nuovo"]').click(); await settle(120);
    const m = d.getElementById('modal').textContent;
    ok(/stesso nome ma diversi/.test(m) && /Panca piana con bilanciere/.test(m) && !/Affondi con elastico/.test(m) && d.querySelector('[data-pk-scelta="miei"]') && d.querySelector('[data-pk-scelta="file"]'),
       'file .tms: per un esercizio con lo stesso nome ma diverso chiede quale tenere (quello che manca si aggiunge e basta)');
    d.querySelector('[data-pk-scelta="file"]').click();
    ok(await pi === 'anna-2', 'file .tms: importato come cliente nuovo');
    const es = JSON.parse(testo('TMS_Dati/esercizi.json') || '[]'), panca = es.find(e => e.nome === 'Panca piana con bilanciere'), aff = es.find(e => e.nome === 'Affondi con elastico');
    ok(aff && aff.video === 'video/affondi-elastico.mp4' && panca && J(panca.muscoli_secondari) === J(['tricipiti']), 'file .tms: «Usa quelli del file» — esercizio aggiunto e quello diverso aggiornato, nel catalogo su disco');
    ok(uguali(fsmem._files.get('TMS_Dati/video/affondi-elastico.mp4'), VIDEO), 'file .tms: il video personale arriva identico, byte per byte');
    ok(w.eval('__avvisi').some(m2 => /esercizio aggiunto/.test(m2) && /esercizio aggiornato/.test(m2) && /video/.test(m2)), 'file .tms: l\'avviso dice cosa è arrivato nel catalogo'); }
  /* «Tieni i miei»: il catalogo non cambia e un mio video non si sovrascrive */
  w.eval('DOC.esercizi=DOC.esercizi.map(function(e){ return e.nome==="Panca piana con bilanciere" ? ' + J(PANCA) + ' : e; }); rebuildEs();');
  await fsmem.writeFile('TMS_Dati/video/affondi-elastico.mp4', new Uint8Array([9, 9, 9]));
  { const pi = w.eval('pacchettoImporta(__tmsA.bytes)'); await settle(60);
    d.querySelector('[data-pk-scelta="nuovo"]').click(); await settle(120);
    d.querySelector('[data-pk-scelta="miei"]').click();
    ok(await pi === 'anna-3' && J(w.eval('DOC.esercizi.find(function(e){ return e.nome==="Panca piana con bilanciere"; }).muscoli_secondari')) === '[]' && uguali(fsmem._files.get('TMS_Dati/video/affondi-elastico.mp4'), [9, 9, 9]),
       'file .tms: «Tieni i miei» — il catalogo resta il mio e il mio video non si sovrascrive'); }

  /* D · profili fuori elenco: cartelle con i dati di un profilo che l'elenco non conosce */
  ok(J(await w.eval('profiliFuoriElenco()')) === J([{ slug: 'vecchio', nome: 'Vecchio Cliente' }]), 'profili fuori elenco: trovato «vecchio» col nome del cliente (una cartella qualsiasi no)');
  w.eval('profOpen=null; showTab("profilo")'); await settle(200);
  ok(/Vecchio Cliente/.test(d.getElementById('prof-orfani').textContent) && d.getElementById('orf-rimetti') && d.getElementById('orf-cestina'), 'tab Profilo: avviso dei profili fuori elenco con «Rimettili in elenco» e «Mettili nel cestino»');
  d.getElementById('orf-rimetti').click(); await settle(250);
  ok(w.eval('profili.some(function(p){ return p.slug==="vecchio" && p.nome==="Vecchio Cliente"; })') && /vecchio/.test(testo('TMS_Dati/profili.json')) && d.getElementById('prof-orfani').textContent.trim() === '',
     'profili fuori elenco: «Rimettili in elenco» li riporta nella lista (anche su disco) e l\'avviso sparisce');
  await fsmem.writeFile('TMS_Dati/perso/storico.json', '[]');
  w.eval('renderProfilo()'); await settle(200);
  d.getElementById('orf-cestina').click(); await settle(250);
  ok(![...fsmem._files.keys()].some(k => k.startsWith('TMS_Dati/perso/')) && [...fsmem._files.keys()].some(k => /^TMS_Dati\/_eliminati\/perso-[^/]+\/storico\.json$/.test(k)),
     'profili fuori elenco: «Mettili nel cestino» sposta la cartella nel cestino dei profili');
  /* una cartella che sta SOLO nei dati dell'installazione (seme, sola lettura): non si segnala e non va nel backup */
  await fsmem.writeFile('TMS_Dati/template/scheda.json', J({ settimanale: [], mensile: [] }));
  { const el = fsmem.elenca; fsmem.elenca = async p => (await el(p)).map(x => p === 'TMS_Dati' && x.nome === 'template' ? Object.assign({}, x, { seme: true }) : x);
    const fuori = J(await w.eval('profiliFuoriElenco().then(function(l){ return l.map(function(o){ return o.slug; }); })'));
    const bkS = await leggiTmsb(w, await w.eval('backupCostruisci(null).then(function(r){ return r.bytes; })'));
    fsmem.elenca = el;
    ok(!/template/.test(fuori) && !bkS.orfani.includes('template'), 'profili fuori elenco: una cartella che sta solo nei dati dell\'installazione non si segnala e non entra nel backup (lì non si scrive)');
    ok(/template/.test(J(await w.eval('profiliFuoriElenco().then(function(l){ return l.map(function(o){ return o.slug; }); })'))), 'prova: la stessa cartella, scritta dall\'utente, si segnala'); }
  fsmem._files.delete('TMS_Dati/template/scheda.json');

  /* E · promemoria: nessuna copia dei backup fuori dal PC */
  ok(w.eval('copiaFuoriRiquadro()') === '', 'promemoria della copia fuori dal PC: senza la funzione (browser) non compare');
  { const est = new Map(); let cartella = '';
    w.tmsScambio = { cartella: async () => cartella, scegli: async () => { cartella = 'D:\\Backup TMS'; return cartella; }, scollega: async () => { cartella = ''; },
      scrivi: async (n, tx) => { est.set(n, tx); }, elenca: async r => estElenca(est, r), leggi: async n => estLeggi(est, n), togli: async n => { est.delete(n); } };
    w.eval('localStorage.removeItem("tms-bk-esterno"); renderProfilo();'); await settle(100);
    ok(d.getElementById('prof-copia-fuori') && /Nessuna copia dei backup fuori da questo PC/.test(d.getElementById('prof-copia-fuori').textContent), 'promemoria: nel tab Profilo una riga discreta se non c\'è una cartella per la copia');
    d.getElementById('prof-copia-scegli').click();
    for (let k = 0; k < 40 && !est.size; k++) await settle(50);
    await settle(150);
    ok([...est.keys()].some(n => /^TMS-backup-\d{4}-\d\d-\d\d\.tmsb$/.test(n)) && !d.getElementById('prof-copia-fuori'), 'promemoria: scelta la cartella parte la prima copia e la riga sparisce');
    delete w.tmsScambio; w.eval('localStorage.removeItem("tms-bk-esterno")'); }

  /* B · ripristinare tutto: i profili di adesso vanno nel cestino, prima resta una copia di sicurezza */
  w.eval('localStorage.setItem("tms-theme","giorno"); localStorage.setItem("tms-video-pers","0");');
  w.eval('DOC.storico.push({scheda:202650,esercizio:"Squat con bilanciere",seduta:1,macro:"Gambe",serie:1,rip:1,peso:150}); persist("storico");'); await settle(500);
  { const pt = w.eval('backupApri(__bk1)'); await settle(80);
    d.querySelector('[data-pk-scelta="tutto"]').click();
    ok(await pt === true, 'Ripristina tutto: fatto');
    await settle(200); }
  ok(J(w.eval('profili.map(function(p){ return p.slug; })')) === J(['anna', 'bruno']) && w.eval('activeProfile') === 'anna' && w.eval('DOC.storico.length') === 1 && !w.eval('DOC.storico.some(function(r){ return +r.peso===150; })'),
     'Ripristina tutto: tornano i profili e i dati del backup');
  ok(['anna-2', 'anna-3'].every(s => !fsmem._files.has('TMS_Dati/' + s + '/scheda.json') && [...fsmem._files.keys()].some(k => k.startsWith('TMS_Dati/_eliminati/' + s + '-'))),
     'Ripristina tutto: i profili di adesso sono nel cestino dei profili (recuperabili)');
  ok(uguali(fsmem._files.get('TMS_Dati/anna/foto/f1.jpg'), FOTO) && testo('TMS_Dati/anna/appunti-coach.txt') === 'un file che il TMS non conosce' && uguali(fsmem._files.get('TMS_Dati/video/affondi-elastico.mp4'), VIDEO),
     'Ripristina tutto: foto, video e ogni altro file tornano identici, byte per byte');
  ok(testo('TMS_Dati/vecchio/scheda.json') !== null && testo('TMS_Dati/appunti/leggimi.txt') === 'non è un profilo', 'Ripristina tutto: anche le cartelle fuori elenco tornano com\'erano');
  ok(w.eval('localStorage.getItem("tms-theme")') === 'notte' && w.eval('localStorage.getItem("tms-video-pers")') === '1' && w.eval('temaGet()') === 'notte', 'Ripristina tutto: tornano le impostazioni (tema notte, video personali)');
  ok(w.eval('DOC.esercizi.length') === 3 && J(w.eval('DOC.esercizi.find(function(e){ return e.nome==="Panca piana con bilanciere"; }).muscoli_secondari')) === J(['tricipiti']) && w.eval('DOC.ricette.length') === 1 && w.eval('TACC.note.length') === 1,
     'Ripristina tutto: tornano catalogo, ricette e taccuino');
  { const cs = await w.eval('listaCopieDiSicurezza()'), f = cs[0] && (cs[0].file || cs[0].nome);
    const sic = f ? await leggiTmsb(w, fsmem._files.get('TMS_Dati/backup_automatici/' + f)) : null;
    ok(sic && /\.tmsb$/.test(f) && sic.snap.profili.some(p => p.slug === 'anna-2') && sic.snap.profiles.anna.storico.some(r => +r.peso === 150), 'Ripristina tutto: prima c\'è la copia di sicurezza completa dello stato di prima'); }
  ok(w.eval('__avvisi').some(m => /Backup ripristinato/.test(m) && /2 profili/.test(m)), 'Ripristina tutto: l\'avviso riassume cosa è tornato');
  ok(await w.eval('backupApri(new Uint8Array([80,75,3,4,1,2,3]))') === false && w.eval('__avvisi').some(m => /non è un backup del TMS/.test(m)), 'un file qualsiasi viene rifiutato con un messaggio chiaro');

  /* F · quali copie si tengono: le ultime 5 settimanali più la prima di ogni mese per 12 mesi (backup_automatici/ e cartella fuori dal PC) */
  w.eval('var _bka=bkAdesso; window.__ora="2026-11-26T09:00:00Z"; bkAdesso=function(){ return new Date(window.__ora); };');
  const ora = iso => w.eval('window.__ora=' + J(iso));
  /* 14 mesi di copie (da settembre 2025), febbraio e giugno senza copie, le più vecchie ancora in .json */
  const GIORNI = ['2025-09-03', '2025-09-24', '2025-10-01', '2025-11-05', '2025-12-03', '2025-12-10', '2026-01-07', '2026-01-14', '2026-03-04', '2026-03-11', '2026-03-25',
    '2026-04-01', '2026-05-06', '2026-05-27', '2026-07-01', '2026-08-05', '2026-08-12', '2026-09-02', '2026-10-07', '2026-10-14', '2026-10-21', '2026-10-28',
    '2026-11-04', '2026-11-11', '2026-11-18', '2026-11-25'];
  const nomeEst = g => 'TMS-backup-' + g + (g < '2026-03-01' ? '.json' : '.tmsb');
  const MENSILI_NOV = ['2025-12-03', '2026-01-07', '2026-03-04', '2026-04-01', '2026-05-06', '2026-07-01', '2026-08-05', '2026-09-02', '2026-10-07'];
  { const elenco = GIORNI.map(nomeEst).concat(['TMS-backup-senza-data.tmsb']).reverse();   /* l'ordine dato non conta */
    const r = JSON.parse(w.eval('JSON.stringify(bkDaTenere(' + J(elenco) + ', "2026-11-26"))'));
    const attese = MENSILI_NOV.concat(['2026-10-28', '2026-11-04', '2026-11-11', '2026-11-18', '2026-11-25']).map(nomeEst).concat(['TMS-backup-senza-data.tmsb']);
    ok(J(r.tieni.slice().sort()) === J(attese.slice().sort()), 'bkDaTenere: le ultime 5 più la prima copia di ogni mese degli ultimi 12 (14 mesi di copie, febbraio e giugno senza, i vecchi .json contano)');
    ok(J(r.mensili.slice().sort()) === J(MENSILI_NOV.map(nomeEst).sort()), 'bkDaTenere: «mensili» sono quelle tenute solo come copia del mese (quella di novembre è già fra le ultime 5)');
    ok(!r.tieni.some(n => /2025-(09|10|11)-/.test(n)) && r.tieni.includes('TMS-backup-senza-data.tmsb') && J(r.tieni) === J(elenco.filter(n => r.tieni.includes(n))),
       'bkDaTenere: niente oltre i 12 mesi; ciò che non ha una data si tiene; torna le voci nell\'ordine dato');
    const conDate = JSON.parse(w.eval('JSON.stringify(bkDaTenere(' + J(GIORNI) + ', new Date("2026-11-26T09:00:00Z")))'));
    ok(conDate.tieni.length === 14 && conDate.tieni.includes('2025-12-03') && !conDate.tieni.includes('2025-12-10') && !conDate.tieni.includes('2026-10-21'), 'bkDaTenere: funziona anche con le sole date (e oggi come Date)');
    ok(w.eval('bkDaTenere(["2026-11-04","2026-11-11"], "2026-11-26").tieni.length') === 2 && w.eval('bkDaTenere([], "2026-11-26").tieni.length') === 0, 'bkDaTenere: con poche copie le tiene tutte'); }
  /* la rotazione vera in backup_automatici/ (l'indice ha anche un vecchio .json e le copie di sicurezza, che non si toccano) */
  { const AB = 'TMS_Dati/backup_automatici/';
    const nomeAuto = g => g === '2026-01-07' ? 'TMS-auto-2026-01-07.json' : 'TMS-auto-' + g + '.tmsb';
    const prima = GIORNI.filter(g => g !== '2026-11-25');
    for (const g of prima) await fsmem.writeFile(AB + nomeAuto(g), new Uint8Array([1, 2, 3]));
    const ind = JSON.parse(testo(AB + 'indice.json'));
    ind.list = prima.map(g => ({ file: nomeAuto(g), data: g }));
    const sicPrima = J(ind.sicurezza || []);
    await fsmem.writeFile(AB + 'indice.json', J(ind));
    ok(await w.eval('backupAutomaticoSeServe()') === true, 'backup automatico: dopo 8 giorni ne fa uno nuovo');
    const dopo = JSON.parse(testo(AB + 'indice.json')), file = dopo.list.map(x => x.file);
    const attesi = MENSILI_NOV.concat(['2026-10-28', '2026-11-04', '2026-11-11', '2026-11-18']).map(nomeAuto).concat(['TMS-auto-2026-11-26.tmsb']);
    ok(J(file) === J(attesi), 'backup automatico: restano le ultime 5 e la prima di ogni mese per 12 mesi (anche il vecchio .json), nell\'ordine');
    ok(attesi.every(f => fsmem._files.has(AB + f)) && prima.map(nomeAuto).filter(f => !attesi.includes(f)).every(f => !fsmem._files.has(AB + f)) && J(dopo.sicurezza || []) === sicPrima,
       'backup automatico: le altre copie sono tolte dal disco; le copie di sicurezza non cambiano');
    w.eval('profBkAperto=true; renderProfilo()'); await settle(200);
    { const men = [...d.querySelectorAll('#prof-autobk-lista [data-mensile]')];
      ok(men.length === 9 && men.every(p => /mensile/.test(p.textContent)) && /2025-12-03/.test(men[men.length - 1].textContent) && !/mensile/.test(d.querySelector('#prof-autobk-lista .pill').textContent),
         'tab Profilo: nei backup automatici le copie del mese hanno l\'etichetta «mensile» (le settimanali no)'); }
    w.eval('profBkAperto=false');
    ora('2026-12-03T09:00:00Z');
    ok(await w.eval('backupAutomaticoSeServe()') === true, 'backup automatico: la settimana dopo, un altro');
    const dic = JSON.parse(testo(AB + 'indice.json')).list.map(x => x.file);
    ok(dic.length === 13 && !dic.includes('TMS-auto-2025-12-03.tmsb') && !dic.includes('TMS-auto-2026-10-28.tmsb') && dic.includes('TMS-auto-2026-10-07.tmsb') && dic.includes('TMS-auto-2026-12-03.tmsb'),
       'backup automatico: passato un mese, esce la copia di 13 mesi fa e la settimanale che non è più fra le ultime 5');
    /* ── A DEPOSITO (27/11/2026): i file grandi una volta sola, ripristino dal deposito, pulizia ── */
    const DEP = AB + 'deposito/', blob = () => [...fsmem._files.keys()].filter(k => k.startsWith(DEP) && /\.bin$/.test(k));
    const slugB = w.eval('activeProfile'), foto = new Uint8Array(100000); for (let i = 0; i < foto.length; i++) foto[i] = (i * 7919) & 255;
    await fsmem.writeFile('TMS_Dati/' + slugB + '/foto/prova-deposito.jpg', foto);
    ora('2026-12-10T09:00:00Z');
    ok(await w.eval('backupAutomaticoSeServe()') === true, 'deposito: backup della settimana con una foto nuova');
    const n1 = blob().length, f10 = AB + 'TMS-auto-2026-12-10.tmsb', bk10 = await leggiTmsb(w, fsmem._files.get(f10));
    /* la foto torna intera dal deposito: backupLeggi la rimette fra i file del profilo, con le sue dimensioni */
    w.__bk10 = fsmem._files.get(AB + 'TMS-auto-2026-12-10.tmsb');
    const fotoBk = JSON.parse(await w.eval('backupLeggi(window.__bk10, function(){ return Promise.resolve(null); }).then(function(b){ var f=(b.file[' + JSON.stringify(slugB) + ']||[]).find(function(x){ return x.nome==="foto/prova-deposito.jpg"; }); return JSON.stringify(f? {dati:{length:f.dati.length}, uguale:f.dati[12345]===((12345*7919)&255)} : null); })'));
    w.__f10 = fsmem._files.get(f10);
    const inl = JSON.parse(w.eval('(function(){ var v=zipLeggi(window.__f10); return JSON.stringify({nomi:v.map(function(x){ return x.nome; }), dep:JSON.parse(new TextDecoder().decode(v.find(function(x){ return x.nome==="deposito.json"; }).dati))}); })()'));
    const nomeFoto = 'profili/' + slugB + '/foto/prova-deposito.jpg';
    ok(n1 > 0 && bk10.man.deposito === true && bk10.man.versione === 2 && fotoBk && fotoBk.dati.length === 100000 && fotoBk.uguale && !inl.nomi.includes(nomeFoto) && inl.dep.some(x => x.nome === nomeFoto && x.dim === 100000),
       "deposito: il backup (.tmsb) è piccolo e porta l'elenco; la foto (100 KB) sta nel deposito e torna intera col ripristino");
    ora('2026-12-17T09:00:00Z');
    ok(await w.eval('backupAutomaticoSeServe()') === true && blob().length === n1, 'deposito: la settimana dopo, senza file cambiati, nel deposito non si aggiunge niente (spazio ≈ quello dei dati)');
    { const ia = JSON.parse(testo(AB + 'indice.json')), ind = JSON.parse(testo(DEP + 'indice.json')), tenuti = ia.list.map(x => x.file).concat((ia.sicurezza || []).map(x => x.file));
      ok(ind.backup['TMS-auto-2026-12-17.tmsb'].length > 0 && Object.keys(ind.backup).every(n => tenuti.includes(n)), "deposito: l'indice dice le impronte di ogni backup tenuto (solo di quelli)"); }
    /* un file del deposito che nessun backup usa più si cancella; uno usato resta */
    await fsmem.writeFile(DEP + '0'.repeat(64) + '.bin', new Uint8Array(40000));
    ora('2026-12-24T09:00:00Z');
    ok(await w.eval('backupAutomaticoSeServe()') === true && !fsmem._files.has(DEP + '0'.repeat(64) + '.bin') && blob().length === n1, 'deposito: tolti i backup vecchi, le impronte che nessuno usa più se ne vanno');
    /* senza l' indice, con file già nel deposito: non si cancella niente (meglio spazio che un backup monco) */
    fsmem._files.delete(DEP + 'indice.json');
    await fsmem.writeFile(DEP + '1'.repeat(64) + '.bin', new Uint8Array(40000));
    ora('2026-12-31T09:00:00Z');
    ok(await w.eval('backupAutomaticoSeServe()') === true && fsmem._files.has(DEP + '1'.repeat(64) + '.bin') && JSON.parse(testo(DEP + 'indice.json')).incompleto === true,
       "deposito: sparito l'indice, il TMS non cancella più niente dal deposito");
    /* un file del deposito che manca: il backup non si ripristina a metà */
    { const via = blob().find(k => !/^(0|1){64}/.test(k.slice(DEP.length))), copia = fsmem._files.get(via); fsmem._files.delete(via);
      let err = ''; try { await leggiTmsb(w, fsmem._files.get(AB + 'TMS-auto-2026-12-31.tmsb')); } catch (e) { err = String(e && e.message || e); }
      ok(/ne mancano/.test(err), 'deposito: se manca un file del deposito il ripristino si ferma e lo dice'); fsmem._files.set(via, copia); }
    fsmem._files.delete('TMS_Dati/' + slugB + '/foto/prova-deposito.jpg'); }
  /* ZIP64: oltre 65.535 file l'archivio passa al formato ZIP64 e si rilegge; sotto resta quello classico */
  { const tanti = Array.from({ length: 70000 }, (_, i) => ({ nome: 'f/' + i + '.txt', dati: [i & 255] }));
    w.__z = tanti; const r = JSON.parse(w.eval('(function(){ var v=window.__z.map(function(x){ return {nome:x.nome, dati:new Uint8Array(x.dati)}; }); var b=zipScrivi(v), l=zipLeggi(b);' +
      ' var dv=new DataView(b.buffer); var z64=false; for(var i=b.length-22-20; i<b.length-22; i++){ if(dv.getUint32(i,true)===0x07064b50){ z64=true; break; } }' +
      ' var piccolo=zipScrivi([{nome:"a.txt", dati:new Uint8Array([1])}]), dvp=new DataView(piccolo.buffer); return JSON.stringify({n:l.length, ultimo:l[l.length-1].nome, d:l[69999].dati[0], z64:z64, classico:dvp.getUint32(0,true)===0x04034b50 && zipLeggi(piccolo).length===1 && piccolo.length<200}); })()'));
    delete w.__z;
    ok(r.n === 70000 && r.ultimo === 'f/69999.txt' && r.d === (69999 & 255) && r.z64 && r.classico, 'ZIP64: 70.000 file si scrivono e si rileggono (record zip64); un archivio piccolo resta nel formato classico'); }
  /* la stessa regola nella cartella fuori dal PC (finta), e l'avviso se la copia non riesce da più di 14 giorni */
  { const est = new Map(); let cartella = 'E:\\Chiavetta TMS';
    w.tmsScambio = { cartella: async () => cartella, scegli: async () => cartella, scollega: async () => { cartella = ''; },
      scrivi: async (n, tx) => { est.set(n, tx); }, elenca: async r => estElenca(est, r), leggi: async n => estLeggi(est, n), togli: async n => { est.delete(n); } };
    for (const g of GIORNI.filter(g => g !== '2026-11-25')) est.set(nomeEst(g), '{}');
    est.set('altro.json', '{}'); est.set('Foto vacanze.tmsb', '{}');
    ora('2026-11-26T09:00:00Z');
    w.eval('localStorage.setItem("tms-bk-esterno", ' + J(J({ scelta: true, ultima: '2026-11-18T10:00:00.000Z', file: 'TMS-backup-2026-11-18.tmsb' })) + ')');
    ok(await w.eval('bkEstCopia()') === true, 'copia fuori dal PC: dopo 8 giorni ne fa una nuova');
    const attese = MENSILI_NOV.concat(['2026-10-28', '2026-11-04', '2026-11-11', '2026-11-18']).map(nomeEst).concat(['TMS-backup-2026-11-26.tmsb']);
    ok(J([...est.keys()].filter(n => /^TMS-backup-/.test(n)).sort()) === J(attese.sort()) && est.has('altro.json') && est.has('Foto vacanze.tmsb'),
       'copia fuori dal PC: restano le ultime 5 e la prima di ogni mese per 12 mesi (i vecchi .json contano); gli altri file non si toccano');
    ok(w.eval('localStorage.getItem("tms-bk-esterno")').includes('"ultima":"2026-11-26T09:00:00.000Z"'), 'copia fuori dal PC: lo stato segna la data dell\'ultima copia riuscita');
    /* la cartella non si raggiunge: per 14 giorni nessun avviso, poi una riga nel tab Profilo */
    w.tmsScambio.scrivi = async () => { throw new Error('disco non trovato'); };
    ora('2026-12-09T09:00:00Z');
    ok(await w.eval('bkEstCopia()') === false && w.eval('copiaFuoriRiquadro()') === '', 'avviso: dopo 13 giorni senza copie riuscite, ancora niente');
    ora('2026-12-11T09:00:00Z');
    ok(await w.eval('bkEstCopia()') === false, 'prova: la copia non riesce');
    w.eval('renderProfilo()'); await settle(100);
    { const r = d.getElementById('prof-copia-ko');
      ok(r && r.classList.contains('callout') && /non riesce dal/.test(r.textContent) && /26 novembre 2026/.test(r.textContent) && /disco non trovato/.test(r.textContent) && !d.getElementById('prof-copia-fuori'),
         'avviso: dopo 15 giorni il tab Profilo dice da quando la copia non riesce, con la data e il motivo');
      ok(d.getElementById('prof-copia-ora') && /Copia adesso/.test(d.getElementById('prof-copia-ora').textContent) && d.getElementById('prof-copia-scegli') && /Scegli un’altra cartella/.test(d.getElementById('prof-copia-scegli').textContent),
         'avviso: coi pulsanti «Copia adesso» e «Scegli un\'altra cartella…»'); }
    d.getElementById('prof-copia-ora').click();
    for (let k = 0; k < 40 && !w.eval('__avvisi').some(m => /La copia non è riuscita/.test(m)); k++) await settle(50);
    ok(w.eval('__avvisi').some(m => /La copia non è riuscita\. disco non trovato/.test(m)) && d.getElementById('prof-copia-ko'), '«Copia adesso» che non riesce: lo dice, e la riga resta');
    w.tmsScambio.scrivi = async (n, tx) => { est.set(n, tx); };
    d.getElementById('prof-copia-ora').click();
    for (let k = 0; k < 40 && !est.has('TMS-backup-2026-12-11.tmsb'); k++) await settle(50);
    await settle(150);
    ok(est.has('TMS-backup-2026-12-11.tmsb') && !d.getElementById('prof-copia-ko') && w.eval('copiaFuoriRiquadro()') === '', 'avviso: dopo una copia riuscita la riga sparisce');
    /* mai riuscita: si conta dal giorno in cui è stata scelta la cartella */
    w.eval('localStorage.setItem("tms-bk-esterno", ' + J(J({ scelta: true, sceltaIl: '2026-11-25T09:00:00.000Z' })) + ')');
    ora('2026-12-08T09:00:00Z');
    ok(w.eval('copiaFuoriRiquadro()') === '', 'avviso: cartella scelta da poco e nessuna copia ancora, niente riga');
    ora('2026-12-11T09:00:00Z');
    ok(/ancora riuscita/.test(w.eval('copiaFuoriRiquadro()')) && /25 novembre 2026/.test(w.eval('copiaFuoriRiquadro()')), 'avviso: nessuna copia riuscita in 15 giorni dalla scelta della cartella, la riga lo dice');
    /* una cartella scelta prima che si segnasse il giorno: si comincia a contare adesso */
    w.eval('localStorage.setItem("tms-bk-esterno", ' + J(J({ scelta: true })) + ')');
    cartella = '';
    ok(await w.eval('bkEstCopia()') === false && /"sceltaIl":"2026-12-11T09:00:00.000Z"/.test(w.eval('localStorage.getItem("tms-bk-esterno")')) && /non trova più la cartella/.test(w.eval('localStorage.getItem("tms-bk-esterno")')),
       'copia fuori dal PC: senza il giorno della scelta si comincia a contare adesso; se la cartella non si trova lo segna come motivo');
    ora('2026-12-27T09:00:00Z');
    ok(/non trova più la cartella/.test(w.eval('copiaFuoriRiquadro()')), 'avviso: il motivo «non trova più la cartella» compare nella riga');
    delete w.tmsScambio; w.eval('localStorage.removeItem("tms-bk-esterno"); bkAdesso=_bka; renderProfilo();'); await settle(100); }
  w.eval('REF.esercizi=window.__refEs; conferma=_cf; avviso=_av; pkScarica=_pks; closeModal();');
  await settle(600);   /* i semafori e l'avviso dei profili fuori elenco si aggiornano dopo */
  ok(errors.length === 0, 'backup completo: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T17: Corpo › Recupero (sonno e dati del giorno dal bracciale), coi dati finti ---');
{
  /* 26/11/2026, bozza da far approvare a Marco: DOC.recupero = {notti, giorni} in corpo.json, valori derivati
     (ore dormite, medie, «il suo solito», scarti) MAI salvati. I dati finti vengono da tools/recupero-finto.js
     (seme fisso: sempre lo stesso cliente). Le settimane ISO 2026: 47 = 16–22 nov, 48 = 23–29 nov. */
  const { generaRecuperoFinto } = require(path.join(ROOT, 'tools', 'recupero-finto.js'));
  const J = o => JSON.stringify(o);
  const finti = generaRecuperoFinto({ giorni: 42, seme: 7, fine: '2026-11-25' });

  /* il generatore: ripetibile e nei limiti chiesti */
  { const ancora = generaRecuperoFinto({ giorni: 42, seme: 7, fine: '2026-11-25' }), altro = generaRecuperoFinto({ giorni: 42, seme: 8, fine: '2026-11-25' });
    ok(J(ancora) === J(finti) && J(altro) !== J(finti) && finti.notti.length === 42 && finti.giorni.length === 42 && finti.giorni[41].data === '2026-11-25',
       'dati finti: stesso seme = stessi dati, 42 notti e 42 giorni fino al giorno chiesto');
    const G = k => finti.giorni.map(g => g[k]), tra = (v, a, b) => v.every(x => x >= a && x <= b);
    const media = v => v.reduce((a, b) => a + b, 0) / v.length, tp = G('tempPelle'), mT = media(tp);
    ok(tra(G('rmssd'), 35, 75) && tra(G('fcRiposo'), 48, 60) && tra(G('spo2Med'), 93, 99) && tra(G('stressMed'), 15, 65) && tra(G('passi'), 3000, 15000) && tp.every(x => Math.abs(x - mT) <= 0.65),
       'dati finti: RMSSD 35–75, FC a riposo 48–60, SpO2 93–99, stress 15–65, passi 3.000–15.000, pelle entro ±0,6 °C');
    const ore = finti.notti.map(n => (new Date(n.fine) - new Date(n.inizio)) / 3600000), tot = { profondo: 0, leggero: 0, rem: 0, sveglio: 0 };
    finti.notti.forEach(n => n.fasi.forEach(f => { tot[f[2]] += f[1] - f[0]; }));
    const somma = Object.values(tot).reduce((a, b) => a + b, 0), q = k => tot[k] / somma;
    ok(ore.every(h => h >= 5.5 - 1e-9 && h <= 8.5 + 1e-9) && q('profondo') > 0.12 && q('profondo') < 0.25 && q('rem') > 0.15 && q('rem') < 0.28 && q('sveglio') < 0.1,
       'dati finti: 5,5–8,5 ore a letto, fasi in proporzioni plausibili (profondo ' + Math.round(100 * q('profondo')) + '%, REM ' + Math.round(100 * q('rem')) + '%, sveglio ' + Math.round(100 * q('sveglio')) + '%)');
    const calo = finti.giorni.slice(31, 35).map(g => g.rmssd), resto = finti.giorni.slice(0, 31).map(g => g.rmssd);
    ok(media(calo) < media(resto) - 8 && finti.notti.some(n => n.punteggio < 65) && finti.notti.some(n => n.sonnellini),
       'dati finti: c\'è il calo di qualche giorno (RMSSD ' + Math.round(media(calo)) + ' contro ' + Math.round(media(resto)) + '), qualche notte storta e qualche sonnellino'); }

  /* un profilo di prima, senza `recupero` in corpo.json */
  const fsmem = makeTmsFS();
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'rita', nome: 'Rita', creato: '2026-01-01' }], active: 'rita' }));
  await fsmem.writeFile('TMS_Dati/rita/scheda.json', J({ settimanale: [], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/rita/storico.json', '[]');
  await fsmem.writeFile('TMS_Dati/rita/corpo.json', J({ dati_utente: { nome: 'Rita', sesso: 'F', altezza: 168, nascita: '1992-03-01', peso: 61, massa_grassa: 0.24 },
    storico_io: [{ scheda: 202647, eta: 34, livello: 1.5, peso: 61.4, metabolismo: 2000, bmi: 21.8, massa_grassa: 0.245, massa_magra: 46.4, massa_muscolare: 43, massa_ossea: 2.3, metab_basale: 1330, grasso_viscerale: 4 }] }));
  await fsmem.writeFile('TMS_Dati/rita/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem); await settle(400);
  const w = dom.window, d = w.document, E = s => w.eval(s);
  const corpoDisco = () => JSON.parse(fsmem._files.get('TMS_Dati/rita/corpo.json'));
  const box = () => d.getElementById('recupero-box');
  ok(errors.length === 0 && !E('scrittureBloccate'), 'recupero: avvio senza errori');

  /* migrazione */
  ok(E('JSON.stringify(DOC.recupero)') === '{"notti":[],"giorni":[]}', 'migrazione: un corpo.json senza «recupero» dà {notti:[], giorni:[]}');
  { const strano = { notti: 'x', giorni: [1, null, [2], { data: '2026-11-20', passi: 5000 }], altro: 'resta' };
    const n1 = E('JSON.stringify(recuperoNorm(' + J(strano) + '))'), n2 = E('JSON.stringify(recuperoNorm(recuperoNorm(' + J(strano) + ')))');
    ok(n1 === '{"notti":[],"giorni":[{"data":"2026-11-20","passi":5000}],"altro":"resta"}' && n1 === n2 &&
       E('JSON.stringify(recuperoNorm(null))') === '{"notti":[],"giorni":[]}' && E('JSON.stringify(recuperoNorm([1]))') === '{"notti":[],"giorni":[]}',
       'migrazione: forma sbagliata sistemata senza perdere le voci buone né le altre chiavi, e rifarla non cambia nulla (idempotente)'); }
  w.eval('persist("corpo")'); await settle(700);
  ok(J(corpoDisco().recupero) === '{"notti":[],"giorni":[]}' && corpoDisco().storico_io.length === 1, 'migrazione: al primo salvataggio corpo.json ha «recupero» vuoto, il resto com\'era');

  /* «Misure | Recupero» in cima alla colonna di destra: si parte da Misure */
  w.eval('localStorage.removeItem("tms-corpo-vista"); showTab("corpo")'); await settle(200);
  const lato = () => d.querySelector('#panel-corpo .pag__side'), graf = () => d.querySelector('#panel-corpo .corpo-graf');
  const bottone = v => d.querySelector('#panel-corpo [data-corpo-vista="' + v + '"]');
  ok(lato().firstElementChild.classList.contains('corpo-vista') && lato().querySelector('.corpo-vista > .gruppo > .btn.btn--sm[data-corpo-vista="misure"] + .btn.btn--sm[data-corpo-vista="recupero"]') &&
     bottone('misure').classList.contains('is-on') && !bottone('recupero').classList.contains('is-on') && !graf().hidden && box().hidden && lato().getAttribute('data-titolo') === 'Composizione e andamento',
     'interruttore «Misure | Recupero» in cima alla colonna di destra (blocco .gruppo dell\'app); si parte da Misure, col titolo di sempre');
  bottone('recupero').click(); await settle(50);
  ok(graf().hidden && !box().hidden && bottone('recupero').classList.contains('is-on') && bottone('recupero').getAttribute('aria-pressed') === 'true' && !bottone('misure').classList.contains('is-on') &&
     lato().getAttribute('data-titolo') === 'Sonno e recupero' && E('localStorage.getItem("tms-corpo-vista")') === '{"rita":"recupero"}',
     'clic su Recupero: si vede il recupero, il titolo della colonna diventa «Sonno e recupero», la scelta si ricorda per questo profilo');
  w.eval('renderCorpo()'); await settle(50);
  ok(graf().hidden && !box().hidden && bottone('recupero').classList.contains('is-on'), 'ridisegnando il tab la scelta resta');
  w.eval('activeProfile="altro"; renderCorpo()'); await settle(50);
  ok(!graf().hidden && box().hidden && E('corpoVista()') === 'misure', 'un altro profilo ha la sua scelta (Misure, finché non sceglie altro)');
  w.eval('activeProfile="rita"; renderCorpo()'); await settle(50);
  ok(!box().hidden && E('corpoVista()') === 'recupero', 'tornando al profilo la sua scelta c\'è ancora');
  w.eval('localStorage.setItem("tms-corpo-vista","[rotto"); renderCorpo()'); await settle(50);
  ok(!graf().hidden && E('corpoVista()') === 'misure', 'preferenza illeggibile: si torna a Misure senza errori');
  w.eval('localStorage.setItem("tms-corpo-vista",\'{"rita":"recupero"}\'); renderCorpo()'); await settle(50);

  /* stato vuoto: una riga, nessun riquadro */
  ok(box() && box().querySelector('.recu-vuoto') && !box().querySelector('.recu-cards, svg:not(.ic), table') && /bracciale collegato/.test(box().textContent) && box().textContent.trim().length < 140,
     'stato vuoto: una riga sola, niente riquadri né grafici');

  /* pulizia di quello che arriva */
  ok(E('pulisciNotte({id:"2026-11-20",inizio:"2026-11-19T23:00",fine:"2026-11-19T22:00",fasi:[]})') === null && E('pulisciNotte({inizio:"ieri",fine:"2026-11-20T07:00"})') === null &&
     E('pulisciGiorno({data:"2026-13-40",passi:5})') === null && E('pulisciGiorno("x")') === null,
     'pulizia: notte con orari impossibili o giorno senza data valida → scartati');
  { const n = JSON.parse(E('JSON.stringify(pulisciNotte({inizio:"2026-11-19T23:00",fine:"2026-11-20T07:00",fasi:[[0,30,"leggero"],[30,20,"rem"],[40,90,"sonnambulo"],[90,9999,"rem"],[30,90,"profondo"]],punteggio:140,spo2:96,sonnellini:[{inizio:"2026-11-20T14:00",fine:"2026-11-20T14:30"},{inizio:"x"}],media:7,dormito:480}))'));
    const g = JSON.parse(E('JSON.stringify(pulisciGiorno({data:"2026-11-20",passi:8000,fcRiposo:300,rmssd:"52",tempPelle:33.6,solito:50,scarto:2}))'));
    ok(n.id === '2026-11-20' && J(n.fasi) === '[[0,30,"leggero"],[30,90,"profondo"]]' && !('punteggio' in n) && n.spo2 === 96 && n.sonnellini.length === 1 && !('media' in n) && !('dormito' in n) &&
       J(g) === '{"data":"2026-11-20","passi":8000,"rmssd":52,"tempPelle":33.6}',
       'pulizia: fasi impossibili, valori fuori intervallo e campi sconosciuti (anche quelli «calcolati») tolti; id = giorno del risveglio'); }

  /* arrivano 42 notti e 42 giorni */
  { const r = JSON.parse(E('JSON.stringify(recuperoUnisci(DOC,' + J(finti) + '))'));
    ok(r.notti === 42 && r.giorni === 42 && r.nonValidi === 0 && E('DOC.recupero.notti.length') === 42 && E('DOC.recupero.giorni.length') === 42, 'unione: 42 notti e 42 giorni entrano'); }
  { const nuova = Object.assign({}, finti.notti[41], { punteggio: 55 }), giorno = Object.assign({}, finti.giorni[41], { passi: 12345 });
    const r = JSON.parse(E('JSON.stringify(recuperoUnisci(DOC,{notti:[' + J(nuova) + ',{id:"rotta"}],giorni:[' + J(giorno) + ']}))'));
    ok(r.notti === 1 && r.giorni === 1 && r.nonValidi === 1 && E('DOC.recupero.notti.length') === 42 && E('DOC.recupero.notti[41].punteggio') === 55 && E('DOC.recupero.giorni[41].passi') === 12345,
       'unione: la stessa notte o lo stesso giorno arrivati di nuovo prendono il posto dei vecchi (niente doppioni); quelli rotti si contano e si scartano');
    E('recuperoUnisci(DOC,' + J({ notti: [finti.notti[41]], giorni: [finti.giorni[41]] }) + ')'); }

  /* calcoli al volo */
  { const ult = finti.notti[41], min = { profondo: 0, leggero: 0, rem: 0, sveglio: 0 }; ult.fasi.forEach(f => { min[f[2]] += f[1] - f[0]; });
    ok(E('notteDormito(DOC.recupero.notti[41])') === min.profondo + min.leggero + min.rem && J(JSON.parse(E('JSON.stringify(notteMinuti(DOC.recupero.notti[41]))'))) === J(min),
       'calcoli: minuti per fase e tempo dormito (profondo + leggero + REM) dalla notte');
    /* il solito del 25/11: i 30 giorni prima (25/10–24/11), media ± deviazione standard campionaria */
    const prima = finti.giorni.filter(g => g.data >= '2026-10-26' && g.data <= '2026-11-24').map(g => g.rmssd);
    const m = prima.reduce((a, b) => a + b, 0) / prima.length, ds = Math.sqrt(prima.reduce((a, b) => a + (b - m) ** 2, 0) / (prima.length - 1));
    const sol = JSON.parse(E('JSON.stringify(recSolito(recMappa(DOC.recupero),"rmssd","2026-11-25"))'));
    ok(prima.length === 30 && sol.n === 30 && Math.abs(sol.media - m) < 1e-9 && Math.abs(sol.ds - ds) < 1e-9 && Math.abs(sol.lo - (m - 1.5 * ds)) < 1e-9 && Math.abs(sol.hi - (m + 1.5 * ds)) < 1e-9,
       'calcoli: «il suo solito» = media ± 1,5 deviazioni standard dei 30 giorni prima, quel giorno escluso (' + m.toFixed(1) + ' ± ' + (1.5 * ds).toFixed(1) + ' ms)');
    ok(E('recSolito(recMappa({notti:[],giorni:' + J(finti.giorni.slice(0, 6)) + '}),"rmssd","' + finti.giorni[6].data + '")') === null && E('recSolito(recMappa({notti:[],giorni:' + J(finti.giorni.slice(0, 7)) + '}),"rmssd","' + finti.giorni[7].data + '")') !== null,
       'calcoli: con meno di 7 giorni il solito non si dice (con 7 sì)'); }

  /* la sezione coi dati */
  w.eval('recuperoPer=30; showTab("corpo")'); await settle(300);
  { const b = box(), tess = [...b.querySelectorAll('.recu-cards .card')];
    ok(tess.length === 7 && ['HRV (RMSSD)', 'FC a riposo', 'SpO2 notturna', 'Temperatura pelle', 'Respirazione', 'Stress medio', 'Passi'].every((k, i) => tess[i].querySelector('.card__k').textContent.replace(/\?$/, '') === k && tess[i].querySelector('.card__k .spieg-btn')),
       'sezione: sette riquadri dell\'ultimo giorno (HRV, FC a riposo, SpO2, pelle, respirazione, stress, passi)');
    const g = finti.giorni[41];
    ok(tess[0].querySelector('.card__v').textContent.startsWith(String(g.rmssd)) && tess[6].querySelector('.card__v').textContent === w.eval('nf(' + g.passi + ',0)') && /solito/.test(tess[0].querySelector('.card__sub').textContent),
       'sezione: i riquadri mostrano i valori del bracciale dell\'ultimo giorno, con lo scarto dal suo solito');
    ok(!/prontezza|readiness/i.test(b.textContent), 'sezione: nessun punteggio di «prontezza» inventato');
    const notte = b.querySelector('.recu-notte');
    ok(notte && notte.querySelector('svg.recu-ipno') && notte.querySelectorAll('svg.recu-ipno rect[fill^="var(--c-"], svg.recu-ipno rect[fill="var(--danger-b)"]').length === finti.notti[41].fasi.length &&
       notte.textContent.includes(finti.notti[41].inizio.slice(11, 16)) && notte.textContent.includes(finti.notti[41].fine.slice(11, 16)) && notte.textContent.includes(String(finti.notti[41].punteggio)),
       'sezione: ultima notte con orari, punteggio e l\'ipnogramma (un blocco per ogni tratto delle fasi)');
    ok(b.querySelectorAll('svg.recu-barre g.recu-barra').length === 30 && b.querySelectorAll('svg.graf-lin').length === 2 && b.querySelectorAll('svg.graf-lin rect[fill="rgba(47,125,79,.12)"]').length === 2,
       'sezione: 30 giorni → 30 barre del sonno per fase; HRV e FC a riposo con lineChart e la fascia del suo solito');
    const righe = [...b.querySelectorAll('table.recu-sett tbody tr')];
    ok(righe.length === 6 && /23\/11\/26/.test(righe[0].cells[0].textContent) && righe[0].cells[1].textContent === '3' && /16\/11\/26/.test(righe[1].cells[0].textContent) && righe[1].cells[8].textContent === '61,4' && righe[0].cells[8].textContent === '—',
       'sezione: media della settimana (le ultime 6, la più recente in cima) affiancata alle misure del Corpo di quella settimana');
    const sel = d.getElementById('recu-per'); sel.value = '7'; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await settle(100);
    ok(E('recuperoPer') === 7 && box().querySelectorAll('svg.recu-barre g.recu-barra').length === 7 && [...box().querySelectorAll('svg.recu-barre text.lbl')].filter(x => x.getAttribute('text-anchor') === 'middle' && / h/.test(x.textContent)).length === 7,
       'sezione: «Ultimi 7 giorni» → 7 barre, con le ore dormite scritte sopra');
    /* a 7 giorni la fascia del solito si vede intera: sta dentro il disegno (lineChart: P.t 10, fondo a 150−24) */
    const fasce = [...box().querySelectorAll('svg.graf-lin rect[fill="rgba(47,125,79,.12)"]')];
    ok(fasce.length === 2 && fasce.every(r => +r.getAttribute('y') >= 10 + 2 && +r.getAttribute('y') + +r.getAttribute('height') <= 126 - 2),
       'sezione: a 7 giorni la fascia del suo solito sta tutta nel grafico, con un margine (la scala arriva ai suoi bordi)');
    w.eval('recuperoPer=30'); }

  /* lineChart: l'opzione nuova opts.scala non cambia nessun altro grafico */
  { const casi = '(function(){ var S=function(n,k){ var a=[]; for(var i=0;i<n;i++) a.push({x:"w"+i, y:(i%5===3? null : Math.round((50+10*Math.sin(i*k)+i*0.7)*100)/100)}); return a; };' +
      ' var casi=[lineChart([{name:"Peso",color:"var(--orange-b)",data:S(30,0.7)}],{h:130}),' +
      ' lineChart([{name:"A",color:"red",data:S(12,1.1)},{name:"B",color:"blue",data:S(12,0.4),dash:"4 3",spess:1.5,punti:false}],{h:200,band:[48,55],rif:52}),' +
      ' lineChart([{name:"C",color:"green",data:S(20,0.9)}],{fs:11,labels:S(20,1).map(function(p){return p.x;}),stacchi:[{i:8,testo:"Cut",sotto:"13 sett."}]}),' +
      ' lineChart([{name:"D",color:"violet",data:[{x:"a",y:5},{x:"b",y:5}]}],{fmt:function(v){return v.toFixed(2);}}),' +
      ' lineChart([{name:"E",color:"gold",data:[]}],{})];' +
      ' return casi.join("\\n").replace(/gclip\\d+/g,"gclip#"); })()';
    const impronta = require('crypto').createHash('md5').update(w.eval(casi)).digest('hex');
    ok(impronta === '62e16cf218e98b2a09434940861c6811', 'lineChart: senza «scala» i grafici sono identici a prima (impronta di cinque grafici di prova: ' + impronta + ')');
    const N = s => s.replace(/gclip\d+/g, 'gclip#');
    const base = '[{name:"A",color:"red",data:[{x:"a",y:50},{x:"b",y:58},{x:"c",y:54}]}]';
    ok(N(E('lineChart(' + base + ',{})')) === N(E('lineChart(' + base + ',{scala:[52,56]})')) && N(E('lineChart(' + base + ',{})')) === N(E('lineChart(' + base + ',{scala:[null,""]})')),
       'lineChart: una «scala» dentro i dati, o vuota, non cambia nulla (allarga soltanto)');
    const lbl = s => [...new w.DOMParser().parseFromString(s, 'text/html').querySelectorAll('text.lbl[text-anchor="end"]')].map(x => +x.textContent.replace(',', '.'));
    const conScala = lbl(E('lineChart(' + base + ',{scala:[40,70]})'));
    ok(Math.min(...conScala) <= 40 && Math.max(...conScala) >= 70 && Math.min(...lbl(E('lineChart(' + base + ',{})'))) > 45,
       'lineChart: con «scala» [40, 70] l\'asse verticale arriva almeno da 40 a 70'); }

  /* MAI valori derivati su disco */
  w.eval('persist("corpo")'); await settle(700);
  { const rec = corpoDisco().recupero, testo = J(rec);
    const chiaviN = new Set(['id', 'inizio', 'fine', 'fasi', 'punteggio', 'sonnellini', 'spo2', 'resp', 'hrv']);
    const chiaviG = new Set(['data', 'passi', 'fcRiposo', 'rmssd', 'sdnn', 'spo2Min', 'spo2Med', 'stressMed', 'stressMax', 'tempPelle', 'resp', 'pai', 'batteria']);
    ok(J(Object.keys(rec).sort()) === '["giorni","notti"]' && rec.notti.length === 42 && rec.giorni.length === 42 &&
       rec.notti.every(n => Object.keys(n).every(k => chiaviN.has(k))) && rec.giorni.every(g => Object.keys(g).every(k => chiaviG.has(k))) &&
       !/"(media|solito|ds|lo|hi|dormito|scarto|minuti|settimana)"/.test(testo),
       'su disco solo quello che dà il bracciale: niente medie, fasce, scarti, ore dormite'); }

  /* voci rovinate in un file (la migrazione le lascia com'erano): il tab si disegna lo stesso, senza di loro */
  w.eval('DOC.recupero.notti.push({id:"2026-11-26",fasi:[null,[1]]},{id:"2026-11-27",inizio:"2026-11-26T23:00",fine:"2026-11-27T07:00",fasi:[null,"x",[0,60,"profondo"]]}); DOC.recupero.giorni.push({data:"rotto"},{passi:3}); renderCorpo()');
  ok(errors.length === 0 && box().querySelectorAll('.recu-cards .card').length === 7 && /27\/11/.test(box().querySelector('.recu-testa').textContent) &&
     box().querySelectorAll('svg.recu-ipno rect[fill="var(--c-viola)"]').length === 1,
     'voci rovinate in corpo.json: il tab si disegna, si mostrano solo quelle che passano i controlli');
  w.eval('DOC.recupero.notti.splice(42); DOC.recupero.giorni.splice(42)');

  /* traduzioni EN e guide */
  { const sorg = ['09e-recupero.js', '09-corpo.js'].map(f => fs.readFileSync(path.join(ROOT, 'src', 'app', f), 'utf8')).join('\n');
    const chiavi = new Set(['Sonno e recupero']);
    for (const m of sorg.matchAll(/\bt\('((?:[^'\\]|\\.)*)'\)/g)) chiavi.add(m[1].replace(/\\'/g, '\''));
    for (const m of fs.readFileSync(path.join(ROOT, 'src', 'app', '09e-recupero.js'), 'utf8').matchAll(/nome:'([^']+)'/g)) chiavi.add(m[1]);
    const senza = [...chiavi].filter(k => typeof w.eval('EN[' + J(k) + ']') !== 'string');
    ok(senza.length === 0 && E('EN["Recupero"]') === 'Recovery' && E('EN["Sonno e recupero"]') === 'Sleep and recovery',
       'EN: tutte le scritte del tab Corpo e del Recupero hanno la traduzione (' + chiavi.size + ')' + (senza.length ? ' -> mancano: ' + senza.join(' | ') : '')); }
  { const it = E('guidaRapida()') + E('guidaCompleta()'), en = E('guidaRapidaEN()') + E('guidaCompletaEN()'), ai = E('guidaAITesto()');
    ok(/Misure \| Recupero/.test(it) && /1,5 deviazioni standard/.test(it) && /Measurements \| Recovery/.test(en) && /1\.5 standard deviations/.test(en) &&
       /\*\*Recupero\*\*/.test(ai) && /DOC\.recupero/.test(ai) && /1,5 deviazioni standard/.test(ai) && /recupero dal bracciale/.test(ai),
       'guide IT/EN e guida per AI descrivono il Recupero (interruttore, fascia ± 1,5, dati in corpo.json)'); }
  /* ── DATI CORPOREI DALLA BILANCIA (27/11/2026): pulsanti nel riquadro, campi bloccati con una pesata recente ── */
  { w.eval('localStorage.removeItem("tms-corpo-vista"); DOC.pesate=[]; corpoSblocco=""; showTab("corpo")'); await settle(150);
    const P = () => d.getElementById('panel-corpo'), main = () => P().querySelector('.pag__main');
    const spenti = () => [...P().querySelectorAll('[data-u]')].filter(i => i.disabled).map(i => i.dataset.u).join(',');
    const BIL = 'peso,massa_grassa,massa_muscolare,massa_ossea,metab_basale,grasso_viscerale,acqua';
    ok(main().querySelector('.corpo-form + .bar.corpo-azioni #btn-save-io') && main().querySelector('.corpo-azioni #btn-undo-io') &&
       !P().querySelector(':scope > .bar #btn-save-io') && spenti() === '' && !d.getElementById('btn-sblocca-io') && !P().querySelector('.corpo-bil'),
       'Corpo: «Salva misure» e «Annulla ultimo» stanno nel riquadro «Dati corporei», sotto i campi; senza bilancia tutto si scrive a mano');
    const oggi = new Date(), gg = x => { const t = new Date(oggi); t.setDate(t.getDate() - x); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
    w.eval('DOC.pesate=[{id:"vecchia",data:"' + gg(75) + '",ora:"07:00",peso:60}]; renderCorpo()'); await settle(50);
    ok(spenti() === '' && !d.getElementById('btn-sblocca-io'), 'una bilancia ferma da più di due mesi non blocca i campi');
    w.eval('DOC.pesate.push({id:"recente",data:"' + gg(2) + '",ora:"07:12:30",peso:60.6,grasso:23.5,muscolo:43.4,acqua:52}); renderCorpo()'); await settle(50);
    ok(spenti() === BIL && !P().querySelector('[data-u="livello_attivita"]').disabled && d.getElementById('btn-save-io').disabled && d.getElementById('btn-undo-io').disabled &&
       P().querySelector('.pag__main > .sec #btn-sblocca-io') && /dalla bilancia/.test(P().querySelector('.corpo-bil').textContent) && /07:12/.test(P().querySelector('.corpo-bil').textContent),
       'con una pesata recente i campi della bilancia sono bloccati (il livello di attività no), «Salva misure» e «Annulla ultimo» spenti, nota con l\'ultima pesata');
    d.getElementById('btn-sblocca-io').click(); await settle(80);
    ok(spenti() === '' && !d.getElementById('btn-save-io').disabled && d.getElementById('btn-blocca-io') && /prossima pesata/.test(P().querySelector('.corpo-bil').textContent),
       '«Modifica a mano» apre i campi e riaccende i pulsanti');
    { const p = P().querySelector('[data-u="peso"]'); p.value = '59'; p.dispatchEvent(new w.Event('input', { bubbles: true })); }
    ok(E('DOC.dati_utente.peso') === 59, 'aperti a mano, i campi si scrivono come sempre');
    w.eval('activeProfile="altro"; renderCorpo()'); await settle(50);
    ok(spenti() === BIL, 'l\'apertura a mano vale solo per quel profilo');
    w.eval('activeProfile="rita"; renderCorpo()'); await settle(50);
    d.getElementById('btn-blocca-io').click(); await settle(80);
    ok(spenti() === BIL && E('DOC.dati_utente.peso') === 60.6 && E('DOC.dati_utente.massa_grassa') === 0.235 && E('DOC.dati_utente.massa_muscolare') === 43.4,
       '«Usa i dati della bilancia» richiude i campi e rimette i valori dell\'ultima pesata');
    w.eval('LANG="en"; renderCorpo()'); await settle(50);
    ok(/Edit by hand/.test(P().textContent) && /come from the scale/.test(P().querySelector('.corpo-bil').textContent), 'in inglese: «Edit by hand» e la nota tradotta');
    w.eval('LANG="it"; DOC.pesate=[]; corpoSblocco=""; renderCorpo()'); await settle(50); }
  /* tema notte e riapertura */
  w.eval('document.documentElement.setAttribute("data-theme","notte"); renderCorpo(); document.documentElement.removeAttribute("data-theme")');
  ok(errors.length === 0, 'recupero: nessun errore runtime (anche col tema notte)' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
  { const di = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true }); await settleConnect(di.dom, fsmem); await settle(300);
    ok(di.dom.window.eval('DOC.recupero.notti.length') === 42 && di.dom.window.eval('DOC.recupero.giorni[41].data') === '2026-11-25' && di.errors.length === 0,
       'riaprendo l\'app il recupero si rilegge da corpo.json');
    di.dom.window.close(); }
}

console.log('--- T17b: E23 · tendenza del peso, ritmo e data prevista (PC e telefono, stessi calcoli) ---');
{
  /* 02/12/2026, E23 dell'elenco di Marco (fatta in autonomia, valori da confermare). Scenario autosufficiente (gira anche in CI):
     le date sono relative a oggi. Si salva solo il peso obiettivo; tendenza, ritmo e data si ricalcolano. */
  const J = o => JSON.stringify(o), PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const fa = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return ymd(d); };
  /* 90 giorni di pesate (una al giorno, fino a ieri) che scendono di 0,4 kg a settimana: la tendenza ha lo stesso ritmo */
  const PES = []; for (let i = 90; i >= 1; i--) PES.push({ id: fa(i) + 'T07:00:00|x', data: fa(i), ora: '07:00:00', peso: +(82 - (90 - i) * 0.4 / 7).toFixed(2) });
  const fsmem = makeTmsFS();
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'pino', nome: 'Pino', creato: '2026-01-01' }], active: 'pino' }));
  await fsmem.writeFile('TMS_Dati/pino/scheda.json', J({ settimanale: [], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/pino/storico.json', '[]');
  await fsmem.writeFile('TMS_Dati/pino/corpo.json', J({ dati_utente: { nome: 'Pino', sesso: 'M', altezza: 180, nascita: '1990-05-01', peso: 78, livello_attivita: 1.5, peso_obiettivo: 75 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/pino/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document, E = s => w.eval(s); w.alert = () => {}; w.confirm = () => true;
  /* la tendenza: 10 % al giorno, 1 − 0,9^g fra pesate distanti g giorni; lo stesso giorno conta il primo */
  { const a = JSON.parse(E('JSON.stringify(pesoTendenza([{data:"2026-01-01",peso:80},{data:"2026-01-02",peso:81},{data:"2026-01-02",peso:90},{data:"2026-01-09",peso:81}]))'));
    ok(a.length === 3 && Math.abs(a[1].t - 80.1) < 1e-9 && Math.abs(a[2].t - (80.1 + (1 - Math.pow(0.9, 7)) * 0.9)) < 1e-9,
       'tendenza: 80 → 81 il giorno dopo = 80,1 (10 %); una settimana dopo il 52 % della strada; il secondo peso dello stesso giorno non conta'); }
  /* gli stati del ritmo e della data */
  { const R = (punti, ob, oggi) => JSON.parse(E('JSON.stringify(pesoRitmo(pesoTendenza(' + J(punti) + '),' + J(ob) + ',' + J(oggi) + '))'));
    const P = (n, f) => Array.from({ length: n }, (_, i) => ({ data: '2026-03-' + String(i + 1).padStart(2, '0'), peso: f(i) }));
    ok(R(P(3, () => 80), 0, '2026-03-05').manca === 'punti' && R(P(20, () => 80), 0, '2026-05-30').manca === 'vecchia',
       'ritmo: con meno di 14 giorni di pesate «servono pesate in almeno 2 settimane»; ultima pesata di più di 28 giorni fa: niente ritmo');
    const fermo = R(P(20, () => 80), 70, '2026-03-20');
    ok(Math.abs(fermo.settimana) < 1e-9 && fermo.stato === 'fermo' && R(P(20, () => 80), 80.2, '2026-03-20').stato === 'raggiunto',
       'peso fermo: ritmo 0, «col peso stabile nessuna data»; a 0,2 kg dall\'obiettivo: «raggiunto»');
    ok(R(P(28, i => 80 + i * 0.05), 75, '2026-03-28').stato === 'lontano' && R(P(28, i => 80 - i * 0.02), 60, '2026-03-28').stato === 'oltre',
       'tendenza che sale con l\'obiettivo sotto: «va dall\'altra parte»; 20 kg a meno di 0,1 kg a settimana: «più di un anno»'); }
  /* i punti del PC: pesate (una al giorno) + misure a mano nelle settimane senza pesate, il giovedì */
  { const r = JSON.parse(E('(function(){ var T={pesate:[{id:"a",data:"2026-11-24",ora:"08:00",peso:80},{id:"b",data:"2026-11-24",ora:"07:00",peso:81}], storico_io:[{scheda:202648,peso:79},{scheda:202647,peso:82},{scheda:202646,pesate:1}]}; return JSON.stringify(pesoPunti(T)); })()'));
    ok(r.length === 2 && r[0].data === '2026-11-19' && r[0].peso === 82 && r[0].mano === true && r[1].data === '2026-11-24' && r[1].peso === 81,
       'punti: la prima pesata del giorno; la misura a mano conta solo nelle settimane senza pesate, al giovedì (19/11 per la settimana del 16/11)'); }
  /* le pesate arrivano come dal telefono: Corpo › Misure, grafico Peso con la tendenza e la riga */
  await E('pesateUnisci(DOC,' + J(PES) + ',function(){ return Promise.resolve(true); })'); E('persist("corpo"); showTab("corpo")'); await settle(200);
  const ritmo = JSON.parse(E('JSON.stringify(pesoTendenzaCorpo().ritmo)'));
  ok(Math.abs(ritmo.settimana + 0.4) < 0.01 && ritmo.stato === 'data' && ritmo.ultima === fa(1), 'ritmo dalle pesate: −0,40 kg a settimana; obiettivo 75 kg in direzione giusta → una data');
  const riga = d.querySelector('#panel-corpo .peso-tend'), testoRiga = riga ? riga.textContent.replace(/\?\s*$/, '').trim() : '';
  ok(/^tendenza −0,4 kg a settimana · obiettivo 75 kg verso il \d\d\/\d\d(\/\d\d)?$/.test(testoRiga) && E('pesoRigaTendenza(pesoTendenzaCorpo().ritmo)') === testoRiga,
     'Corpo › Misure: sotto il grafico Peso «tendenza −0,4 kg a settimana · obiettivo 75 kg verso il …» → ' + testoRiga);
  { const g = [...d.querySelectorAll('#panel-corpo .chart-box svg.graf-lin')].map(s => s.getAttribute('data-g')).find(x => /Tendenza/.test(x || ''));
    ok(!!g && JSON.parse(g).s.length === 2, 'grafico Peso: la linea della tendenza accanto a quella del peso');
    const b = riga && riga.querySelector('[data-spieg="peso-tendenza"]'); if (b) b.click(); await settle(30);
    ok(!!b && /Tendenza del peso, ritmo e data prevista/.test(d.getElementById('modal').textContent) && /Walker/.test(d.getElementById('modal').textContent), 'la riga ha il suo «?» con la nota (metodo, esempio, fonti)');
    E('closeModal()'); }
  /* il peso obiettivo: Profilo › Modifica parametri; è il solo dato che si salva */
  E('anagraficaModal()'); await settle(30);
  ok(d.getElementById('m-pesobj').value === '75', 'Modifica parametri: il campo «Peso obiettivo (kg)» col valore del profilo');
  d.getElementById('m-pesobj').value = '74.5'; d.getElementById('m-ok').click(); await settle(500);
  { const co = JSON.parse(await fsmem.readFile('TMS_Dati/pino/corpo.json'));
    ok(co.dati_utente.peso_obiettivo === 74.5 && !/"t":|tendenza|settimana"/.test(J(co)), 'salvato il peso obiettivo (74,5) e nient\'altro: tendenza e ritmo non finiscono in corpo.json'); }
  E('anagraficaModal()'); await settle(30); d.getElementById('m-pesobj').value = ''; d.getElementById('m-ok').click(); await settle(500);
  ok(E('DOC.dati_utente.peso_obiettivo') === undefined && E('pesoRigaTendenza(pesoTendenzaCorpo().ritmo)') === 'tendenza −0,4 kg a settimana', 'obiettivo vuoto: tolto, la riga dice solo la tendenza');
  E('DOC.dati_utente.peso_obiettivo=75');
  /* al telefono: obiettivo e gli stessi punti degli ultimi 120 giorni */
  const corpoTel = JSON.parse(E('JSON.stringify(costruisciSchedaJSON({}, false).corpo)'));
  ok(corpoTel.peso_obiettivo === 75 && corpoTel.pesi.length === 90 && corpoTel.pesi[89][0] === fa(1) && corpoTel.pesi[0][1] === 82, 'scheda per il telefono: peso obiettivo e i punti [data, kg] che usa il PC');
  const rigaPC = E('pesoRigaTendenza(pesoTendenzaCorpo().ritmo)');
  /* EN */
  ok(E('LANG="en"; var x=pesoRigaTendenza(pesoTendenzaCorpo().ritmo); LANG="it"; x').startsWith('trend −0,4 kg a week · target 75 kg around '), 'EN: «trend −0,4 kg a week · target 75 kg around …»');
  ok(errors.length === 0, 'E23 sul PC: nessun errore' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();

  /* il telefono: stessi calcoli sugli stessi punti (gli ultimi 10 giorni anche fra le sue pesate, una tolta sul PC e una nuova) */
  const mie = PES.slice(-10).map(p => Object.assign({}, p)); mie.push({ id: 'tolta', data: fa(5), ora: '06:00:00', peso: 70 });
  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.1.51', modificabile: false, rpe: false, profilo: { slug: 'pino', nome: 'Pino' }, esportata: fa(0),
    corpo: Object.assign({ altezza: 180, sesso: 'M', eta: 36 }, corpoTel), riscaldamento: [], ultima: {}, video: {}, dieta: null,
    righe: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 80, rest: '2:00', rir: null, test: false, note: '', video: '' }] };
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang', 'it'); win.localStorage.setItem('tms-scheda-corrente', J(scheda)); win.localStorage.setItem('tms-pesate-pino', J(mie)); win.scrollTo = () => {};
      win.tmsBLE = { prepara: async () => ({ ok: true }), cerca: async () => {}, fermaRicerca: async () => {}, collega: async () => {}, scrivi: async () => {}, stacca: async () => {} }; } });
  await settle(300);
  const sw = sub.window, sd = sw.document;
  ok(Math.abs(JSON.parse(sw.eval('JSON.stringify(pesTendenza([{data:"2026-01-01",peso:80},{data:"2026-01-02",peso:81},{data:"2026-01-02",peso:90},{data:"2026-01-09",peso:81}]))'))[2].t - (80.1 + (1 - Math.pow(0.9, 7)) * 0.9)) < 1e-9,
     'telefono: la tendenza con la stessa formula del PC');
  ok(sw.eval('pesPuntiTendenza().length') === 90 && sw.eval('pesPuntiTendenza().some(function(p){ return p.peso===70; })') === false,
     'telefono: usa i punti del PC; una sua pesata più vecchia dell\'ultimo giorno del PC e che il PC non ha (tolta lì) non conta');
  ok(sw.eval('pesRigaTendenza(pesRitmo(pesTendenza(pesPuntiTendenza()), SCHEDA.corpo.peso_obiettivo, dataLoc(new Date())))') === rigaPC, 'telefono: la stessa riga del PC → ' + rigaPC);
  sd.getElementById('vai-bil').click(); await settle(80);
  const and = sd.getElementById('bil-and'), rt = and && and.querySelector('.bil-tend-riga');
  ok(!!and.querySelector('svg .bil-tend') && !!rt && rt.textContent.trim().startsWith(rigaPC), 'Bilancia › Andamento del peso: la linea tratteggiata della tendenza e sotto la stessa riga del PC');
  rt.querySelector('[data-info="peso-tendenza"]').click(); await settle(20);
  ok(sd.getElementById('infov').style.display === 'flex' && /Tendenza del peso, ritmo e data prevista/.test(sd.getElementById('info-corpo').textContent), 'telefono: la «i» apre la stessa nota del PC');
  sw.eval('PESATE.push({id:"oggi", data:dataLoc(new Date()), ora:"07:00:00", peso:76}); renderAndamento()');
  ok(sw.eval('pesPuntiTendenza().length') === 91, 'telefono: una pesata nuova, dopo l\'ultimo giorno del PC, entra subito nella tendenza');
  sub.window.close();
}

console.log('--- T17c: C17 · bisogno e debito di sonno (PC e telefono, stessi calcoli) ---');
{
  /* 02/12/2026, C17 dell'elenco di Marco (fatta in autonomia, valori da confermare): bisogno per età (centro della fascia NSF) o
     scritto dal coach; debito = somma di (bisogno − dormito) delle notti dei 7 giorni fino all'ultima. Si salva solo il bisogno scritto. */
  const { generaRecuperoFinto } = require(path.join(ROOT, 'tools', 'recupero-finto.js'));
  const J = o => JSON.stringify(o), PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const finti = generaRecuperoFinto({ giorni: 21, seme: 11, fine: '2026-11-25' });
  const fsmem = makeTmsFS();
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'sara', nome: 'Sara', creato: '2026-01-01' }], active: 'sara' }));
  await fsmem.writeFile('TMS_Dati/sara/scheda.json', J({ settimanale: [], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/sara/storico.json', '[]');
  await fsmem.writeFile('TMS_Dati/sara/corpo.json', J({ dati_utente: { nome: 'Sara', sesso: 'F', altezza: 165, nascita: '1955-03-01', peso: 60 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/sara/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document, E = s => w.eval(s); w.alert = () => {}; w.confirm = () => true;
  const B = (eta, s) => JSON.parse(E('JSON.stringify(sonnoBisogno(' + J(eta) + ',' + J(s) + '))'));
  ok(B(30, '').ore === 8 && B(30, '').fonte === 'eta' && B(70, '').ore === 7.5 && B(16, '').ore === 9 && B(10, '').ore === 10 && B(0, '').ore === 8 && B(0, '').fonte === 'adulti' &&
     B(30, 6.5).ore === 6.5 && B(30, 6.5).fonte === 'coach' && B(30, 20).ore === 8,
     'bisogno: 8 h da 18 a 64 anni, 7 h 30 dai 65, 9 h da 14 a 17, 10 h sotto i 14; senza età quello degli adulti; quello scritto dal coach (4–12 h) vale sopra tutti');
  /* l'esempio della nota: 6 h 30, 7, 7 h 15, 8 h 30, 6 h 45, 7 h 30, 7 h con bisogno 8 h → 5 h 30; una notte di 8 giorni prima non conta */
  { const N = [[18, 600], [19, 390], [20, 420], [21, 435], [22, 510], [23, 405], [24, 450], [25, 420]].map(x => ({ id: '2026-11-' + x[0], min: x[1] }));
    const r = JSON.parse(E('JSON.stringify(sonnoDebito(' + J(N) + ',8))'));
    ok(r.min === 330 && r.notti === 7 && r.fine === '2026-11-25' && E('sonnoRiga(sonnoBisogno(30,""), sonnoDebito(' + J(N) + ',8))') === 'bisogno 8 h (per l’età) · debito degli ultimi 7 giorni 5 h 30',
       'debito: l\'esempio della nota = 5 h 30 sulle 7 notti fino all\'ultima (quella di 8 giorni prima non conta)');
    ok(E('sonnoRiga(sonnoBisogno(30,""), sonnoDebito(' + J(N.slice(-5).map(n => ({ id: n.id, min: 600 }))) + ',8))') === 'bisogno 8 h (per l’età) · nessun debito negli ultimi 7 giorni (5 notti)',
       'debito: le notti lunghe ripagano (mai sotto zero) e la riga dice quante notti ha contato'); }
  /* Corpo › Recupero */
  E('recuperoUnisci(DOC,' + J(finti) + '); corpoVistaImposta("recupero"); recuperoPer=30; showTab("corpo")'); await settle(300);
  const atteso = (() => { const nt = finti.notti.filter(n => n.id >= '2026-11-19'); let s = 0; nt.forEach(n => { s += 7.5 * 60 - n.fasi.filter(f => f[2] !== 'sveglio').reduce((a, f) => a + f[1] - f[0], 0) - (n.sonnellini || []).reduce((a, z) => a + (new Date(z.fine) - new Date(z.inizio)) / 60000, 0); });   /* S1: coi sonnellini del giorno */ return Math.max(0, Math.round(s)); })();
  const riga = d.querySelector('#recupero-box .recu-notte .recu-bisogno'), testo = riga ? riga.textContent.replace(/\?\s*$/, '').trim() : '';
  ok(testo === E('sonnoProfilo(recuperoNorm(DOC.recupero).notti).riga') && testo.startsWith('bisogno 7 h 30 (per l’età) · ') && (atteso ? testo.includes(E('sonnoDurata(' + atteso + ')')) : /nessun debito/.test(testo)),
     'Recupero › Ultima notte: «bisogno 7 h 30 (per l’età)» (71 anni) e il debito dei 7 giorni → ' + testo);
  ok(!!d.querySelector('#recupero-box svg.recu-barre line.recu-bisogno-l') && /bisogno 7 h 30/.test(d.querySelector('#recupero-box svg.recu-barre').parentNode.querySelector('h4').textContent),
     'Sonno per fase: la linea del bisogno nel grafico e nel titolo');
  riga.querySelector('[data-spieg="br-sonno-bisogno"]').click(); await settle(30);
  ok(/Bisogno e debito di sonno/.test(d.getElementById('modal').textContent) && /Van Dongen/.test(d.getElementById('modal').textContent), 'la riga ha il suo «?» con la nota e le fonti');
  E('closeModal()');
  /* il bisogno personale: Profilo › Modifica parametri, l'unico dato che si salva; va al telefono */
  E('anagraficaModal()'); await settle(30);
  ok(d.getElementById('m-sonno').value === '' && d.getElementById('m-sonno').getAttribute('placeholder') === '7.5', 'Modifica parametri: «Bisogno di sonno (ore)» vuoto, col valore per l\'età come suggerimento');
  d.getElementById('m-sonno').value = '8.5'; d.getElementById('m-ok').click(); await settle(500);
  { const co = JSON.parse(await fsmem.readFile('TMS_Dati/sara/corpo.json'));
    ok(co.dati_utente.sonno_bisogno === 8.5 && !/debito|dormito/.test(J(co)) && E('costruisciSchedaJSON({}, false).corpo.sonno_bisogno') === 8.5,
       'salvato solo il bisogno scritto (8,5 h), che va al telefono con la scheda; debito e dormito non si salvano'); }
  E('showTab("corpo")'); await settle(200);
  const rigaCoach = d.querySelector('#recupero-box .recu-bisogno').textContent.replace(/\?\s*$/, '').trim();
  ok(rigaCoach.startsWith('bisogno 8 h 30 (scritto dal coach) · '), 'col bisogno del coach la riga lo dice → ' + rigaCoach);
  ok(E('LANG="en"; var x=sonnoProfilo(recuperoNorm(DOC.recupero).notti).riga; LANG="it"; x').startsWith('need 8 h 30 (written by the coach) · '), 'EN: «need 8 h 30 (written by the coach) · …»');
  ok(errors.length === 0, 'C17 sul PC: nessun errore' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
  /* il telefono: con le stesse notti e lo stesso bisogno, la stessa riga in Salute › Ultimo riposo */
  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.1.51', modificabile: false, rpe: false, profilo: { slug: 'sara', nome: 'Sara' }, esportata: '2026-11-25',
    corpo: { altezza: 165, sesso: 'F', eta: 71, sonno_bisogno: 8.5 }, riscaldamento: [], ultima: {}, video: {}, dieta: null,
    righe: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 40, rest: '2:00', rir: null, test: false, note: '', video: '' }] };
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang', 'it'); win.localStorage.setItem('tms-scheda-corrente', J(scheda)); win.scrollTo = () => {}; } });
  await settle(300);
  const sw = sub.window;
  sw.eval('ZPD=zpdVuoto(); ' + J(finti.notti) + '.forEach(function(n){ ZPD.notti[n.id]=n; })');
  ok(sw.eval('sonRigaTel()') === rigaCoach, 'telefono: la stessa riga del PC (stessi calcoli) → ' + sw.eval('sonRigaTel()'));
  ok(/bisogno 8 h 30/.test(sw.eval('salHtmlBisogno()')) && /data-info="br-sonno-bisogno"/.test(sw.eval('salHtmlBisogno()')) && sw.eval('"br-sonno-bisogno" in SAL_INFO.it'),
     'telefono: la riga in Ultimo riposo con la «i» della stessa nota');
  sw.eval('SCHEDA.corpo.sonno_bisogno=0');
  ok(sw.eval('sonRigaTel()').startsWith('bisogno 7 h 30 (per l’età)'), 'telefono: senza bisogno del coach quello per l\'età (dall\'età della scheda)');
  sub.window.close();
}

console.log('--- T17c2: S1 · pisolini (telefono: scritti, conti, pallini, invio; PC: arrivo, debito, Recupero, calorie; HRV della settimana dalla notte) ---');
{
  /* 06/12/2026, S1 (decisioni di Marco in Doc/coordinamento/PISOLINI.md): pisolini scritti sul telefono, regola del pisolino da solo
     (fra le 9 e le 20, sotto le 3 ore) per ogni fonte, pisolini per intero nel debito, pallino giallo prima di allenarsi, HRV della
     settimana dalla notte. Date relative a oggi. */
  const J = o => JSON.stringify(o), PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const z2 = n => String(n).padStart(2, '0'), ymd = d => d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate());
  const fa = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return ymd(d); };
  const OGGI = fa(0), IERI = fa(1);
  /* sei notti vere da 7 h (HRV della notte 50 ms, RMSSD del giorno 80), un sonnellino del bracciale e una «notte» che è un pisolino */
  const notte = i => ({ id: fa(i), inizio: fa(i + 1) + 'T23:00', fine: fa(i) + 'T06:00', fasi: [[0, 420, 'leggero']], hrv: 50 });
  const NOTTI = [7, 6, 5, 4, 3, 2].map(notte);
  NOTTI.find(n => n.id === fa(3)).sonnellini = [{ inizio: fa(3) + 'T15:00', fine: fa(3) + 'T15:40' }];
  const PISN = { id: IERI, inizio: IERI + 'T14:00', fine: IERI + 'T15:00', fasi: [[0, 60, 'leggero']] };
  const GIORNI = [7, 6, 5, 4, 3, 2].map(i => ({ data: fa(i), rmssd: 80, fcRiposo: 55 })).concat([{ data: IERI, passi: 5000 }]);   /* ieri: niente RMSSD */
  const CASI = [PISN, NOTTI[0], { inizio: OGGI + 'T08:30', fine: OGGI + 'T09:30' }, { inizio: OGGI + 'T12:00', fine: OGGI + 'T15:00' }, { inizio: OGGI + 'T12:00', fine: OGGI + 'T14:59' },
    { inizio: OGGI + 'T19:00', fine: OGGI + 'T20:30' }, { inizio: OGGI + 'T09:00', fine: OGGI + 'T20:00' }];
  const RISP = [true, false, false, false, true, false, false];
  const ATTESA = 'bisogno 8 h (per l’età) · debito degli ultimi 7 giorni 4 h 40 (6 notti), pisolini compresi (1 h 20)';

  /* ── il telefono ── */
  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.1.51', modificabile: false, rpe: false, profilo: { slug: 'pia', nome: 'Pia' }, esportata: OGGI,
    corpo: { altezza: 170, sesso: 'F', eta: 36 }, riscaldamento: [], ultima: {}, video: {}, dieta: null,
    righe: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 40, rest: '2:00', rir: null, test: false, note: '', video: '' }] };
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang', 'it'); win.localStorage.setItem('tms-scheda-corrente', J(scheda)); win.scrollTo = () => {}; } });
  await settle(300);
  const sw = sub.window, sd = sw.document, Tp = id => ((sd.getElementById(id) || {}).textContent || '').replace(/\s+/g, ' ').trim();
  const terrori = []; sw.addEventListener('error', e => terrori.push(String(e.message)));
  sw.eval('ZPD=zpdVuoto(); ' + J(NOTTI.concat([PISN])) + '.forEach(function(n){ n._da=new Date(n.inizio).getTime(); n._a=new Date(n.fine).getTime(); ZPD.notti[n.id]=n; })');
  ok(J(CASI.map(c => sw.eval('sonEPisolino(' + J(c) + ')'))) === J(RISP),
     'telefono, regola del pisolino da solo: fra le 9 e le 20, lo stesso giorno, sotto le 3 ore (14–15 sì; la notte, 8:30–9:30, 3 h, 19–20:30, 9–20 no; 2 h 59 sì)');
  ok(sw.eval('salUltimoRiposo().notte.id') === fa(2) && J(sw.eval('sonNottiVere().map(function(n){ return n.id; }).sort()')) === J(NOTTI.map(n => n.id).sort()),
     'telefono: la «notte» di ieri 14–15 è un pisolino, non l\'ultima notte (che resta quella di ' + fa(2) + ')');
  /* il riquadro: il pisolino del dispositivo di ieri, «＋ Pisolino», il modulo */
  /* senza un dispositivo che registra il sonno niente riquadro né «＋ Pisolino» (Marco, 06/12/2026) */
  sw.eval('ZP.chiave=null; SAL.pis=null; salRenderPis(true)');
  ok(sd.getElementById('sal-pis').closest('.box').hidden && !sd.getElementById('sal-pis-nuovo') && sw.eval('pisSensore()') === false,
     'senza un dispositivo che registra il sonno: niente riquadro dei pisolini né «＋ Pisolino»');
  sw.eval('var __sf=salFonte; salFonte=function(){ return "hc"; }');
  const hcSi = sw.eval('pisSensore()'); sw.eval('var __n=ZPD.notti; ZPD.notti={}'); const hcNo = sw.eval('pisSensore()'); sw.eval('ZPD.notti=__n; salFonte=__sf');
  ok(hcSi === true && hcNo === false, 'Health Connect: i pisolini si scrivono solo se arriva il sonno (almeno una notte)');
  sw.eval('ZP.chiave=new Uint8Array(16)');   /* il bracciale con la chiave */
  sw.eval('SAL.pis=null; salRenderPis(true)');
  ok(!sd.getElementById('sal-pis').closest('.box').hidden, 'col bracciale il riquadro dei pisolini c’è');
  ok(/Ieri/.test(Tp('sal-pis')) && /14:00 → 15:00/.test(Tp('sal-pis')) && /dal dispositivo/.test(Tp('sal-pis')) && !!sd.getElementById('sal-pis-nuovo') && !/sonno delle 24 ore/.test(Tp('sal-pis')),
     'Salute › Pisolini: il pisolino del dispositivo di ieri (senza la notte di ieri niente «sonno delle 24 ore») e il tasto «＋ Pisolino» → ' + Tp('sal-pis'));
  sd.getElementById('sal-pis-nuovo').click();
  ok(!!sd.getElementById('sal-pis-mod') && /^\d\d:\d\d$/.test(sd.getElementById('sal-pis-da').value) && /^\d\d:\d\d$/.test(sd.getElementById('sal-pis-a').value) && !sd.getElementById('sal-pis-via') &&
     sd.querySelector('#sal-pis [data-pisd="' + OGGI + '"]').classList.contains('on'),
     'il modulo: Oggi scelto, «Dalle» e «Alle» già compilati (mezz\'ora fa → adesso), niente «Togli» per un pisolino nuovo');
  sd.querySelector('#sal-pis [data-pisd="' + IERI + '"]').click();
  sd.getElementById('sal-pis-da').value = '16:00'; sd.getElementById('sal-pis-a').value = '16:20'; sd.getElementById('sal-pis-ok').click(); await settle(5);
  { const o = JSON.parse(sw.eval('JSON.stringify(pisLeggi())'));
    ok(J(o.giorni[IERI]) === J([{ inizio: IERI + 'T16:00', fine: IERI + 'T16:20' }]) && !!o.mod[IERI] && !o.ev[IERI] && !sd.getElementById('sal-pis-mod') && /16:00 → 16:20/.test(Tp('sal-pis')),
       'salvato: solo inizio e fine (dato scritto), il giorno segnato da mandare al PC; il modulo si chiude e il pisolino è in elenco');
    ok(!/"min"|durata|dormito/.test(sw.localStorage.getItem('tms-pisolini-pia') || ''), 'nella memoria del telefono niente durate né totali (regola dei dati grezzi)'); }
  /* modifica, sovrapposizione, togli */
  sd.querySelector('#sal-pis [data-pismod]').click();
  ok(sd.getElementById('sal-pis-da').value === '16:00' && sd.getElementById('sal-pis-a').value === '16:20' && !!sd.getElementById('sal-pis-via'), 'la matita riapre il pisolino scritto, con «Togli il pisolino»');
  sd.getElementById('sal-pis-a').value = '16:25'; sd.getElementById('sal-pis-ok').click(); await settle(5);
  ok(J(JSON.parse(sw.eval('JSON.stringify(pisLeggi().giorni)'))[IERI]) === J([{ inizio: IERI + 'T16:00', fine: IERI + 'T16:25' }]), 'modificato: 16:00 → 16:25 al posto del vecchio (niente doppioni)');
  sd.getElementById('sal-pis-nuovo').click(); sd.querySelector('#sal-pis [data-pisd="' + IERI + '"]').click();
  sd.getElementById('sal-pis-da').value = '16:10'; sd.getElementById('sal-pis-a').value = '16:40'; sd.getElementById('sal-pis-ok').click(); await settle(5);
  ok(/Si sovrappone a un altro pisolino scritto/.test(Tp('sal-pis')) && !!sd.getElementById('sal-pis-mod') && sw.eval('pisLeggi().giorni[' + J(IERI) + '].length') === 1,
     'un pisolino sopra un altro scritto non si salva: il modulo resta aperto col motivo');
  const PC = (d, da, a, altri, adesso) => sw.eval('pisControlla(' + J(d) + ',' + J(da) + ',' + J(a) + ',' + J(altri || []) + ',' + (adesso || 'Date.now()') + ')');
  ok(PC(IERI, '15:00', '14:00') === 'La fine deve venire dopo l’inizio.' && PC(IERI, '15:00', '15:03') === 'Un pisolino dura da 5 minuti a 3 ore.' && PC(IERI, '12:00', '15:20') === 'Un pisolino dura da 5 minuti a 3 ore.' &&
     PC(OGGI, '23:00', '23:30', [], new Date(OGGI + 'T22:00:00').getTime()) === 'Non può finire più tardi di adesso.' && PC(IERI, '', '15:00') === 'Scrivi l’ora d’inizio e quella di fine.' &&
     PC(IERI, '12:00', '15:00') === null && PC(IERI, '13:00', '13:05') === null,
     'i controlli: fine dopo l\'inizio, da 5 minuti a 3 ore, non nel futuro, orari scritti');
  sw.eval('SAL.pis=null; salRenderPis(true)');
  sd.querySelector('#sal-pis [data-pismod]').click(); sw.confirm = () => false; sd.getElementById('sal-pis-via').click(); await settle(5);
  ok(sw.eval('pisLeggi().giorni[' + J(IERI) + '].length') === 1, '«Togli il pisolino» chiede conferma: con «annulla» resta');
  sw.confirm = () => true; sd.getElementById('sal-pis-via').click(); await settle(5);
  { const o = JSON.parse(sw.eval('JSON.stringify(pisLeggi())'));
    ok(!(IERI in o.giorni) && !!o.mod[IERI] && !sd.getElementById('sal-pis-mod') && !/16:00 → 16:25/.test(Tp('sal-pis')), 'confermato: tolto; il giorno resta segnato, così al PC arriva la lista vuota'); }
  /* gli stessi conti del PC: scritti del 2° e 3° giorno fa (quello del 3° si sovrappone al sonnellino del bracciale) */
  sw.eval('pisSalvaGiorno(' + J(fa(2)) + ', [{inizio:' + J(fa(2) + 'T13:30') + ', fine:' + J(fa(2) + 'T14:00') + '}]); pisSalvaGiorno(' + J(fa(3)) + ', [{inizio:' + J(fa(3) + 'T15:10') + ', fine:' + J(fa(3) + 'T15:50') + '}])');
  const Gt = JSON.parse(sw.eval('JSON.stringify(pisGiorniTel())'));
  ok(Gt[fa(3)].min === 50 && Gt[fa(3)].lista.length === 1 && Gt[fa(3)].lista[0].scritto && Gt[fa(3)].lista[0].inizio === fa(3) + 'T15:10' && Gt[fa(2)].min === 30 && Gt[IERI].min === 60 && !Gt[IERI].lista[0].scritto,
     'pisolini del giorno: scritto e sonnellino del bracciale sovrapposti → in elenco quello scritto, nei minuti l\'unione (15:00–15:50 = 50); la «notte» di ieri conta 60 minuti');
  const rigaTel = sw.eval('sonRigaTel()');
  ok(rigaTel === ATTESA, 'telefono, debito: 6 notti da 7 h col bisogno di 8 h (6 h), meno i pisolini dei giorni con la notte (30 + 50 min); il pisolino di ieri senza la notte non conta → ' + rigaTel);
  /* pallini: il giallo del sonno guarda notte + pisolini del giorno; quello dopo un pisolino lungo sulle voci dell'allenamento */
  sw.eval('window.tmsBLE=window.tmsBLE||{}; ZPD.notti[' + J(OGGI) + ']={id:' + J(OGGI) + ', inizio:' + J(IERI + 'T23:00') + ', fine:' + J(OGGI + 'T06:00') + ', fasi:[[0,420,"leggero"]]}');
  const pallini = ora => JSON.parse(sw.eval('JSON.stringify(notifSegnali(new Date(' + J(ora) + '), true).filter(function(s){ return s.colore==="giallo"; }).map(function(s){ return [s.dove, s.chiave]; }))'));
  ok(pallini(OGGI + 'T09:00:00').some(s => s[0] === 'sal' && s[1] === 'sonno|' + OGGI), 'pallino giallo del sonno: la notte di oggi (7 h) è sotto il bisogno (8 h)');
  sw.eval('pisSalvaGiorno(' + J(OGGI) + ', [{inizio:' + J(OGGI + 'T13:00') + ', fine:' + J(OGGI + 'T13:45') + '}, {inizio:' + J(OGGI + 'T17:00') + ', fine:' + J(OGGI + 'T17:20') + '}])');
  const p1 = pallini(OGGI + 'T13:50:00'), p2 = pallini(OGGI + 'T14:20:00'), p3 = pallini(OGGI + 'T17:25:00');
  ok(!p1.some(s => s[0] === 'sal') && p1.some(s => s[0] === 'scheda' && s[1] === 'pisolino|' + OGGI + 'T13:45') && !p2.some(s => s[0] === 'scheda') && !p3.some(s => s[0] === 'scheda'),
     'con 45 + 20 min di pisolini oggi notte + pisolini arrivano al bisogno (niente giallo del sonno); il giallo «aspetta prima di allenarti» c\'è 5 minuti dopo il pisolino di 45 minuti, non dopo 35 minuti né dopo quello di 20');
  sw.eval('ZP.chiave=null'); const p4 = pallini(OGGI + 'T13:50:00'); sw.eval('ZP.chiave=new Uint8Array(16)');
  ok(!p4.some(s => s[0] === 'scheda' && /^pisolino\|/.test(s[1])), 'senza un dispositivo del sonno niente pallino del pisolino');
  ok(sw.eval('TT.en["Da sapere: dopo un pisolino lungo aspetta mezz’ora prima di allenarti"]') === 'Good to know: after a long nap wait half an hour before training', 'il motivo del pallino ha la traduzione');
  sw.eval('pisSalvaGiorno(' + J(OGGI) + ', []); delete ZPD.notti[' + J(OGGI) + ']');
  /* HRV della settimana dalla notte; la pelle solo nella notte vera */
  sw.eval('(function(){ var s73=[], s46=[]; ' + J(NOTTI) + '.forEach(function(n){ var a=new Date(n.inizio).getTime(); s73.push([a+3*3600000, 50]); s73.push([new Date(n.id+"T12:00:00").getTime(), 110]); });' +
    ' s73.push([new Date(' + J(IERI + 'T14:30:00') + ').getTime(), 90]); s46.push([new Date(' + J(IERI + 'T14:30:00') + ').getTime(), 34]); ZPD.s[73]=s73; ZPD.s[46]=s46; SAL.h7=null; })()');
  ok(sw.eval('hrvNotteTel(' + J(fa(3)) + ')') === 50 && sw.eval('hrvNotteTel(' + J(IERI) + ')') === 90 && sw.eval('zpGiornoValori(' + J(fa(3)) + ').rmssd') === 80 &&
     sw.eval('zpGiornoValori(' + J(IERI) + ').tempPelle') === undefined,
     'telefono: l\'HRV per la media di 7 giorni è quella della notte (50; la media del giorno sarebbe 80); senza notte vera la media del giorno; nella «notte» che è un pisolino niente pelle');
  { const H = JSON.parse(sw.eval('JSON.stringify(hrvSettimana(hrv7Val(), hrv7Piu, ' + J(fa(2)) + '))'));
    ok(H && Math.abs(H.ms - 50) < 1e-9 && H.n === 6, 'telefono, C13: la media di 7 giorni dalle notti = 50 ms'); }
  ok(['Pisolini', 'Pisolino', 'Ieri', 'sonno delle 24 ore', 'dal dispositivo', 'Nessun pisolino oggi o ieri.', 'Nuovo pisolino', 'Modifica il pisolino', 'Dalle', 'Alle', 'Togli il pisolino',
      'Vuoi togliere questo pisolino?', 'pisolini compresi', 'Si sovrappone a un altro pisolino scritto.', 'Pisolino finito da poco: prima di allenarti aspetta almeno mezz’ora.'].every(k => typeof sw.eval('TT.en[' + J(k) + ']') === 'string') &&
     sw.eval('"br-pisolini" in SAL_INFO.it && "br-pisolini" in SAL_INFO.en') && !!sd.querySelector('#sal-pis-tit[data-i18n] + [data-info="br-pisolini"]'),
     'telefono EN: le scritte dei pisolini hanno la traduzione; il riquadro ha la «i» della nota br-pisolini');
  /* verso il PC: un file per giorno cambiato, la lista intera (vuota per ieri) con l'ora del cambio */
  sw.eval('window.__ev=[]; colScrivi=async function(n, c){ window.__ev.push([n, c]); }; colCifra=async function(x){ return x; }');
  await sw.eval('colEventi()'); await settle(5);
  const EV = JSON.parse(sw.eval('JSON.stringify(window.__ev.filter(function(x){ return x[1] && x[1].tipo==="tms-pisolini"; }))'));
  const evDi = d => (EV.find(x => x[1].data === d) || [])[1];
  ok(EV.length === 4 && J(evDi(IERI).pisolini) === '[]' && J(evDi(fa(2)).pisolini) === J([{ inizio: fa(2) + 'T13:30', fine: fa(2) + 'T14:00' }]) &&
     EV.every(x => /^dal-telefono\/eventi\/pisolini-/.test(x[0]) && /^pisolini\|\d{4}-\d\d-\d\d\|/.test(x[1].id) && x[1].ora && !('min' in x[1])) &&
     sw.eval('!!pisLeggi().ev[' + J(fa(2)) + ']'),
     'verso il PC: «tms-pisolini» per ognuno dei 4 giorni cambiati (ieri con la lista vuota, oggi anche), solo inizio e fine, con l\'ora del cambio; segnati come partiti');
  await sw.eval('colRicevute({ricevute:' + J(EV.map(x => x[1].id)) + '})');
  ok(sw.eval('(function(){ var o=pisLeggi(); return Object.keys(o.mod).every(function(d){ return o.pc[d]===o.mod[d]; }); })()'), 'il PC conferma: i giorni risultano arrivati');
  ok(terrori.length === 0, 'telefono, pisolini: nessun errore' + (terrori.length ? ' -> ' + terrori.join(' | ') : ''));
  sub.window.close();

  /* ── il PC ── */
  const fsmem = makeTmsFS();
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'pia', nome: 'Pia' }, { slug: 'ugo', nome: 'Ugo' }].map(x => Object.assign(x, { creato: '2026-01-01' })), active: 'pia' }));
  for (const s of ['pia', 'ugo']) {
    await fsmem.writeFile('TMS_Dati/' + s + '/scheda.json', J({ settimanale: [], mensile: [] }));
    await fsmem.writeFile('TMS_Dati/' + s + '/storico.json', '[]');
    await fsmem.writeFile('TMS_Dati/' + s + '/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
    await fsmem.writeFile('TMS_Dati/' + s + '/corpo.json', J({ dati_utente: { nome: s, sesso: 'F', altezza: 170, nascita: '1990-01-01', peso: 60 }, storico_io: [], recupero: { notti: NOTTI.concat([PISN]), giorni: GIORNI } })); }
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document, E = s => w.eval(s); w.alert = () => {}; w.confirm = () => true;
  ok(J(CASI.map(c => E('notteEPisolino(' + J(c) + ')'))) === J(RISP), 'PC: la stessa regola del pisolino da solo del telefono');
  { const a = JSON.parse(E('JSON.stringify(pisoliniGiorni(' + J(NOTTI.concat([PISN])) + ', ' + J([{ inizio: fa(3) + 'T15:10', fine: fa(3) + 'T15:50' }]) + '))'));
    const pulito = G => J(Object.keys(G).sort().map(k => [k, G[k].min, G[k].lista.map(x => [x.inizio, x.fine, x.min, x.scritto])]));
    ok(a[fa(3)].min === 50 && a[fa(3)].lista.length === 1 && a[IERI].min === 60 && pulito(a) === pulito({ [fa(3)]: Gt[fa(3)], [IERI]: Gt[IERI] }),
       'PC: pisoliniGiorni dà gli stessi pisolini e minuti del telefono'); }
  /* gli eventi del telefono arrivano (percorso vero di telLeggiEventi, con la cifratura e l'hub finti) */
  E('telDecifra=async function(t){ return JSON.parse(t); }; telConfermaEventi=async function(){}');
  const lista = EV.map((x, i) => ({ nome: x[0].replace(/^dal-telefono\//, ''), testo: J(x[1]), ora: Date.now() + i }));
  const r = await w.eval('telLeggiEventi(activeProfile, {codice:"x", ricevute:[]}, ' + J(lista) + ')'); await settle(500);
  { const co = JSON.parse(await fsmem.readFile('TMS_Dati/pia/corpo.json')), P = co.recupero.pisolini || {};
    ok(r && r.recupero === 4 && J(P[fa(2)].l) === J([{ inizio: fa(2) + 'T13:30', fine: fa(2) + 'T14:00' }]) && J(P[IERI].l) === '[]' && P[fa(3)].t === evDi(fa(3)).ora &&
       co.recupero.notti.length === 7 && !/"min"|dormito|debito/.test(J(co.recupero.pisolini)),
       'PC: arrivati e salvati in corpo.json (recupero.pisolini, un giorno per data con l\'ora del cambio; ieri vuoto); le notti restano come sono arrivate'); }
  { const vecchio = { data: fa(2), pisolini: [], ora: '2000-01-01T00:00:00.000Z' };
    ok(E('pisoliniUnisci(DOC, [' + J(vecchio) + '])') === 0 && E('DOC.recupero.pisolini[' + J(fa(2)) + '].l.length') === 1,
       'PC: un cambio più vecchio arrivato dopo non torna indietro'); }
  ok(E('sonnoProfilo(recuperoNorm(DOC.recupero).notti.map(pulisciNotte).filter(Boolean)).riga') === ATTESA && E('sonnoProfilo(recuperoNorm(DOC.recupero).notti.map(pulisciNotte).filter(Boolean)).riga') === rigaTel,
     'PC: la stessa riga del debito del telefono, coi pisolini → ' + E('sonnoProfilo(recuperoNorm(DOC.recupero).notti.map(pulisciNotte).filter(Boolean)).riga'));
  ok(E('LANG="en"; var x=sonnoProfilo(recuperoNorm(DOC.recupero).notti.map(pulisciNotte).filter(Boolean)).riga; LANG="it"; x').endsWith(', naps included (1 h 20)'), 'EN: «…, naps included (1 h 20)»');
  /* Corpo › Recupero */
  E('corpoVistaImposta("recupero"); recuperoPer=30; showTab("corpo")'); await settle(300);
  { const box = d.getElementById('recupero-box'), pn = box.querySelector('.recu-notte .recu-pisolini'), txt = pn ? pn.textContent.replace(/\s+/g, ' ') : '';
    ok(/13:30–14:00 \(30 min, scritto sul telefono\)/.test(txt) && /sonno delle 24 ore 7 h 30/.test(txt) && !!pn.querySelector('[data-spieg="br-pisolini"]') &&
       box.querySelector('.recu-notte h4').textContent.indexOf(E('giornoPesata(' + J(fa(2)) + ')')) >= 0,
       'Recupero › Ultima notte: è quella di ' + fa(2) + ' (non la «notte» di ieri 14–15); sotto i pisolini del giorno e il sonno delle 24 ore (7 h + 30 min), col «?» → ' + txt);
    const barre = box.querySelector('svg.recu-barre'), arancio = barre ? barre.querySelectorAll('rect[fill="var(--c-arancio)"]').length : 0;
    ok(arancio === 3 && /Pisolini/.test(barre.parentNode.querySelector('.lat-leg').textContent) && [...barre.querySelectorAll('g.recu-barra title')].some(t => /Pisolini 1 h/.test(t.textContent)),
       'Sonno per fase: i pisolini in arancio in cima alle barre (3 giorni, anche ieri che non ha la notte), in legenda e nel suggerimento');
    const ths = [...box.querySelectorAll('table.recu-sett thead tr:last-child th')].map(t => t.textContent), celle = [...box.querySelectorAll('table.recu-sett tbody tr')].map(tr => tr.children[2].textContent);
    const somma = celle.reduce((a, c) => { const m = /^(\d+) · /.exec(c); return a + (m ? +m[1] : 0); }, 0);
    ok(ths[1] === 'Pisolini' && somma === 3, 'Media della settimana: la colonna «Pisolini» (quanti e quanto in tutto) → ' + celle.join(' | '));
    const t7 = (box.querySelector('.recu-hrv7') || {}).textContent || '';
    const MV = JSON.parse(E('(function(){ var R0=recuperoNorm(DOC.recupero), M=recMappa({notti:R0.notti.map(pulisciNotte).filter(Boolean), giorni:R0.giorni.map(pulisciGiorno).filter(Boolean)});' +
      ' return JSON.stringify([recValore(M[' + J(fa(2)) + '],"rmssd"), recHrvNotte(M[' + J(fa(2)) + ']), M[' + J(IERI) + '].n]); })()'));
    ok(/^media 7 giorni 50 ms/.test(t7) && J(MV) === '[80,50,null]',
       'C13 sul PC: la media di 7 giorni dall\'HRV della notte (50 ms; la media del giorno è 80); la «notte» di ieri non è la notte del giorno → ' + t7 + ' · ' + J(MV));
    pn.querySelector('[data-spieg="br-pisolini"]').click(); await settle(30);
    ok(/Pisolini/.test(d.getElementById('modal').textContent) && /Walsh/.test(d.getElementById('modal').textContent) && /Romyn/.test(d.getElementById('modal').textContent), 'la nota «Pisolini» con le fonti');
    E('closeModal()'); }
  ok(E('recHrvNotte({g:{rmssd:70}, n:null})') === 70 && E('recHrvNotte({g:{rmssd:70}, n:{hrv:44}})') === 44 && E('recHrvNotte(null)') === null, 'recHrvNotte: la notte, se no la media del giorno');
  /* calorie: i pisolini scritti sono sonno (il giorno di ' + fa(2) + ': 00:00–06:00 della notte + 13:30–14:00) */
  ok(E('(function(){ var d0=new Date(' + J(fa(2) + 'T00:00:00') + ').getTime(), m=kcSonno(d0, 1440), s=0; for(var i=0;i<m.length;i++) s+=m[i]; return s; })()') === 390,
     'calorie: nel giorno ' + fa(2) + ' dormiti 360 minuti di notte + 30 di pisolino scritto');
  /* un profilo non aperto: i pisolini arrivano nel suo corpo.json */
  { const co = { dati_utente: {}, recupero: { notti: [], giorni: [] } };
    ok(w.pisoliniUnisci(co, [{ data: fa(2), pisolini: [{ inizio: fa(2) + 'T13:30', fine: fa(2) + 'T14:00' }, { inizio: fa(2) + 'T13:30', fine: 'x' }, { inizio: fa(3) + 'T10:00', fine: fa(3) + 'T10:30' }], ora: '2026-01-01T00:00:00.000Z' }]) === 1 &&
       J(co.recupero.pisolini[fa(2)].l) === J([{ inizio: fa(2) + 'T13:30', fine: fa(2) + 'T14:00' }]),
       'pisoliniUnisci su un profilo qualsiasi: gli orari rovinati e i pisolini di un altro giorno si scartano'); }
  ok(E('t("Pisolini del giorno")') === 'Pisolini del giorno' && E('LANG="en"; var x=[t("Pisolini"), t("sonno delle 24 ore"), t("scritto sul telefono")].join("|"); LANG="it"; x') === 'Naps|24-hour sleep|entered on the phone', 'PC EN: le scritte dei pisolini');
  ok(errors.length === 0, 'S1 sul PC: nessun errore' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T17c3: iPhone · web app collegata, Salute di Apple coi Comandi rapidi, pesata a mano ---');
{
  /* 06/12/2026 (Doc/coordinamento/IPHONE.md): la web app sull'hub si collega come l'APK; il comando «TMS Salute» passa i dati di
     Salute alla pagina con gli appunti; la pagina li unisce come quelli di Health Connect; peso e grasso della bilancia nelle pesate */
  const J = o => JSON.stringify(o), PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const z2 = n => String(n).padStart(2, '0');
  const loc = ms => { const d = new Date(ms); return d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate()) + 'T' + z2(d.getHours()) + ':' + z2(d.getMinutes()) + ':00'; };
  const ymd = ms => loc(ms).slice(0, 10);
  const oggi0 = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })(), H = 3600000, M = 60000;
  const ieri0 = oggi0 - 24 * H, prima0 = oggi0 - 48 * H;
  /* una notte con le fasi in inglese (fino a stamattina) e una in italiano (fino a ieri mattina), come le scrive l'Apple Watch */
  const fase = (da, a, v) => 'sonno;' + new Date(da).toISOString() + ';' + new Date(a).toISOString() + ';' + v + ';;Apple Watch di Pia';
  /* notti finite ieri e l'altro ieri, campioni del giorno di ieri: la prova vale a ogni ora */
  const N1 = ieri0 - 1 * H, N2 = prima0 - 1 * H, G = ieri0;   /* 23:00 della sera prima */
  const TESTO = ['TMS-SALUTE 1',
    fase(N1 - 15 * M, N1 + 7 * H, 'In Bed'), fase(N1, N1 + 2 * H, 'Core'), fase(N1 + 2 * H, N1 + 3 * H, 'Deep'), fase(N1 + 3 * H, N1 + 3 * H + 10 * M, 'Awake'),
    fase(N1 + 3 * H + 10 * M, N1 + 5 * H, 'REM'), fase(N1 + 5 * H, N1 + 7 * H, 'Core'),
    fase(N2, N2 + 3 * H, 'Principale'), fase(N2 + 3 * H, N2 + 4 * H, 'Profondo'), fase(N2 + 4 * H, N2 + 6 * H + 30 * M, 'REM'), fase(N2 + 6 * H + 30 * M, N2 + 6 * H + 40 * M, 'Sveglio'),
    'fc;' + new Date(G + 9 * H).toISOString() + ';' + new Date(G + 9 * H).toISOString() + ';72;count/min;Apple Watch di Pia',
    'fc;' + new Date(G + 9 * H + 5 * M).toISOString() + ';;118,5;conteggio/min;Apple Watch di Pia',
    'rip;' + new Date(G + 8 * H).toISOString() + ';;54;count/min;Apple Watch di Pia',
    'passi;' + new Date(G + 9 * H).toISOString() + ';' + new Date(G + 9 * H + 10 * M).toISOString() + ';1.200;count;Apple Watch di Pia',
    'passi;' + new Date(G + 10 * H).toISOString() + ';' + new Date(G + 10 * H + 10 * M).toISOString() + ';900;count;Apple Watch di Pia',
    'passi;' + new Date(G + 9 * H).toISOString() + ';' + new Date(G + 9 * H + 10 * M).toISOString() + ';1100;count;iPhone di Pia',
    'spo2;' + new Date(N1 + 2 * H).toISOString() + ';;0.96;%;Apple Watch di Pia',
    'spo2;' + new Date(N1 + 4 * H).toISOString() + ';;97 %;%;Apple Watch di Pia',
    'resp;' + new Date(N1 + 4 * H).toISOString() + ';;14,5;count/min;Apple Watch di Pia',
    'peso;' + new Date(G + 7 * H).toISOString() + ';;72,4;kg;Bilancia',
    'grasso;' + new Date(G + 7 * H + 30000).toISOString() + ';;0.181;%;Bilancia',
    'peso;' + new Date(prima0 + 7 * H).toISOString() + ';;160;lb;Bilancia',
    'hrv;' + new Date(G + 8 * H).toISOString() + ';;45;ms;Apple Watch di Pia',
    'fc;6 dic 2026, 09:00;;70;count/min;Apple Watch di Pia'].join('\n');

  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.1.51', modificabile: false, rpe: false, profilo: { slug: 'pia', nome: 'Pia' }, esportata: ymd(oggi0),
    corpo: { altezza: 170, sesso: 'F', eta: 36 }, riscaldamento: [], ultima: {}, video: {}, dieta: null,
    righe: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 40, rest: '2:00', rir: null, test: false, note: '', video: '' }] };
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang', 'it'); win.localStorage.setItem('tms-scheda-corrente', J(scheda)); win.scrollTo = () => {}; } });
  await settle(300);
  const sw = sub.window, sd = sw.document, Tp = id => ((sd.getElementById(id) || {}).textContent || '').replace(/\s+/g, ' ').trim();
  const terrori = []; sw.addEventListener('error', e => terrori.push(String(e.message)));

  /* fuori dall'iPhone niente di tutto questo; il collegamento solo nell'APK o nella web app */
  ok(sw.eval('apPuo()') === false && sw.eval('salFonte()') === '' && sd.getElementById('ap-box').hidden && sw.eval('impDisponibile("sens")') === false,
     'fuori dall’iPhone: niente Salute di Apple (riquadro nascosto, nessuna fonte del sonno)');
  const puoCol = sw.eval('!!(colHubUrl() && typeof fetch==="function" && window.crypto && crypto.subtle)');
  ok(sw.eval('colPuo()') === false && sw.eval('window.TMS_WEB_VERSIONE="1.19.0"; colPuo()') === puoCol,
     'il collegamento all’hub: nella pagina pura no, nella web app (TMS_WEB_VERSIONE, scritto da hub/prepara-app.cjs) come nell’APK');
  sw.eval('delete window.TMS_WEB_VERSIONE');   /* il resto senza hub: niente rete nella prova */

  /* il testo del comando */
  const L = JSON.parse(sw.eval('JSON.stringify(apLeggiTesto(' + J(TESTO) + '))'));
  const s1 = L.r.sonno.find(x => x[0] === N1), s2 = L.r.sonno.find(x => x[0] === N2);
  ok(L && L.r.sonno.length === 2 && s1 && s1[1] === N1 + 7 * H && J(s1[2].map(f => f[2])) === '[4,5,1,6,4]' && s2 && J(s2[2].map(f => f[2])) === '[4,5,6,1]' && s2[3] === 'Apple Watch di Pia',
     'Salute di Apple: le fasi una per riga diventano due notti (fasi in inglese e in italiano; «a letto» non è sonno)');
  ok(L.r.fc.length === 2 && L.r.fc[1][1] === 118.5 && L.r.passi.length === 3 && L.r.passi[0][2] === 1200 && L.r.spo2.length === 2 && L.r.spo2[0][1] === 96 && L.r.spo2[1][1] === 97 &&
     L.r.resp[0][1] === 14.5 && L.r.rip[0][1] === 54,
     'Salute di Apple: battito, passi («1.200»), SpO2 (0,96 e «97 %»), respirazione e battito a riposo letti anche con la virgola');
  ok(sw.eval('apNum("1.200", true)===1200 && apNum("1,200", true)===1200 && apNum("1 200", true)===1200 && apNum("72,4")===72.4 && apNum("72.4")===72.4 && apNum("1.234,5")===1234.5 && apNum("1,234.5")===1234.5 && apNum("97 %")===97 && apNum("1,5", true)===1.5') &&
     sw.eval('apData("2026-12-06T09:00:00+0100")===Date.parse("2026-12-06T09:00:00+01:00") && isNaN(apData("6 dic 2026, 09:00")) && isNaN(apData("2026-12-06"))'),
     'Salute di Apple: numeri con la virgola o col punto (migliaia solo nei passi), date solo ISO con l’ora');
  ok(L.pesate.length === 2 && L.pesate.some(p => p.peso === 72.4 && p.grasso === 18.1 && p.data === ymd(G)) && L.pesate.some(p => Math.abs(p.peso - 72.57) < 0.01 && p.grasso === undefined),
     'Salute di Apple: le pesate col grasso della stessa misura (0,181 → 18,1 %), le libbre in kg');
  ok(L.scartate === 2 && sw.eval('apLeggiTesto("ciao")') === null,
     'Salute di Apple: scartate l’HRV (è SDNN, non RMSSD) e la riga con la data non ISO; senza «TMS-SALUTE» non è il comando');

  /* sull'iPhone */
  sw.eval('apIos=function(){ return true; }; dispRender(); salAggiornaMenu(); bilAggiornaMenu()');
  ok(sw.eval('apPuo()') && sw.eval('salFonte()') === 'apple' && !sd.getElementById('ap-box').hidden && sw.eval('impDisponibile("sens")') && sw.eval('impMeta("sens")') === 'Salute di Apple' &&
     !sd.getElementById('vai-sal').hidden && !sd.getElementById('vai-bil').hidden && /Non ancora letto/.test(Tp('ap-stato')) && !sd.getElementById('ap-senza-link').hidden,
     'iPhone: Salute di Apple è la fonte; riquadro in Impostazioni, Salute e pesate nel menu, «Non ancora letto»');
  ok(sw.eval('pisSensore()') === false, 'iPhone: senza notti arrivate niente pisolini (nessun dispositivo che registra il sonno)');
  ok(Math.abs(sw.eval('apDa(' + oggi0 + ')') - (oggi0 - 7 * 24 * H)) < 1, 'la prima volta si leggono 7 giorni');

  /* il ritorno dal comando: tasto per incollare; poi l'importazione */
  sw.eval('localStorage.setItem("tms-apple-attesa", JSON.stringify({da:' + (prima0 - 24 * H) + ', t:Date.now()})); AP.pronto=true; apRender()');
  ok(!!sd.querySelector('#ap-incolla-box [data-ap="incolla"]') && !!sd.querySelector('#sal-ap [data-ap="incolla"]') && /Tocca «Incolla i dati di Salute»/.test(Tp('ap-stato')),
     'tornati dal comando: «Incolla i dati di Salute» in Impostazioni e in Salute');
  await sw.eval('apImporta("ciao")');
  ok(sw.eval('AP.stato') === 'errore' && /non ci sono i dati del comando/.test(Tp('ap-stato')) && !!sd.querySelector('#ap-incolla-box [data-ap="testo"]'),
     'appunti sbagliati: lo dice e apre la casella per incollare a mano');
  sd.querySelector('#ap-incolla-box [data-ap="testo"]').value = TESTO;
  sd.querySelector('#ap-incolla-box [data-ap="usa"]').click();
  for (let k = 0; k < 40 && sw.eval('AP.stato') !== 'ok'; k++) await settle(25);
  const Z = JSON.parse(sw.eval('JSON.stringify({fonte:ZPD.fonte, notti:ZPD.notti, s1:ZPD.s[1], s58:ZPD.s[58], s37:ZPD.s[37], s38:ZPD.s[38], s56:ZPD.s[56], s73:ZPD.s[73], passi:ZPD.passi, ev:Object.keys(ZPD.eventi||{})})'));
  const nOggi = Z.notti[ymd(ieri0)], nIeri = Z.notti[ymd(prima0)];
  ok(sw.eval('AP.stato') === 'ok' && Z.fonte === 'apple' && nOggi && J(nOggi.fasi.map(f => f[2])) === J(['leggero', 'profondo', 'sveglio', 'rem', 'leggero']) && nOggi.fasi[1][0] === 120 &&
     nIeri && nIeri.fasi.length === 4 && sw.eval('localStorage.getItem("tms-apple-attesa")') === null,
     'importati: le due notti con le fasi (leggero, profondo, sveglio, REM) e l’attesa chiusa');
  const m9 = Z.s1.find(x => x[0] === G + 9 * H), m10 = Z.s1.find(x => x[0] === G + 10 * H);
  ok(m9 && m9[2] === 72 && m9[1] === 120 && m10 && m10[1] === 90 && Z.s58.some(x => x[1] === 54) && Z.s37.length === 2 && Z.s38.length === 2 && Z.s56.some(x => x[1] === 14.5) && !Z.s73.length,
     'importati: battito e passi al minuto (una fonte sola per i passi: l’orologio, non anche l’iPhone), battito a riposo, SpO2 anche della notte, respirazione; HRV no');
  ok(Z.ev.some(k => /^sonno\|/.test(k)) && Z.ev.some(k => /^bracciale\|/.test(k)), 'importati: pronti gli eventi per il PC, come per Health Connect (sonno e campioni del giorno)');
  const P1 = JSON.parse(sw.eval('JSON.stringify(PESATE)'));
  ok(P1.length === 2 && P1.some(p => /^ap\|/.test(p.id) && p.peso === 72.4 && p.grasso === 18.1) && /2 pesate/.test(Tp('ap-stato')) && /2 notti/.test(Tp('ap-stato')),
     'importate le 2 pesate di Salute; la riga dice cosa è arrivato');
  await sw.eval('apImporta(' + J(TESTO) + ')');
  ok(sw.eval('PESATE.length') === 2 && Object.keys(JSON.parse(sw.eval('JSON.stringify(ZPD.notti)'))).length === 2, 'rifatto lo stesso aggiornamento: niente doppioni');
  ok(sw.eval('pisSensore()') === true && Math.abs(sw.eval('apDa(' + oggi0 + ')') - (oggi0 - 3 * 24 * H)) < 1 && /Ultimo aggiornamento/.test(Tp('ap-stato')) === false,
     'con le notti di Salute: pisolini possibili; i prossimi aggiornamenti leggono 3 giorni');

  /* la pesata a mano */
  sw.eval('renderBil()');
  ok(sd.querySelector('#bil .bil-live').hidden && !!sd.getElementById('bil-mano-apri'), 'senza bilancia collegata: niente riquadro della bilancia, c’è «Pesata a mano»');
  sd.getElementById('bil-mano-apri').click();
  sd.getElementById('bil-mano-kg').value = '5'; sd.getElementById('bil-mano-salva').click(); await settle(20);
  ok(/fra 20 e 300 kg/.test(Tp('bil-mano')) && sw.eval('PESATE.length') === 2, 'pesata a mano: un peso impossibile non si salva');
  sd.getElementById('bil-mano-kg').value = '71,3'; sd.getElementById('bil-mano-salva').click(); await settle(30);
  const pm = JSON.parse(sw.eval('JSON.stringify(PESATE.find(function(p){ return /^m\\|/.test(p.id); }) || null)'));
  ok(pm && pm.peso === 71.3 && pm.data === ymd(Date.now()) && /^\d\d:\d\d:\d\d$/.test(pm.ora) && !('imp' in pm) && !sd.getElementById('bil-mano-kg'),
     'pesata a mano: salvato solo il peso, con data e ora; va al PC come le altre (tms-pesata)');
  ok(['Salute di Apple', 'Aggiorna da Salute', 'Incolla i dati di Salute', 'Letto da Salute', 'Pesata a mano', 'Peso (kg)', 'Salva la pesata', 'pesate', 'Usa questi dati',
      'Il link del comando «TMS Salute» te lo dà il tuo personal: aprilo una volta e tocca «Aggiungi comando».', 'Senza bilancia collegata scrivi il peso: va al tuo personal come le altre pesate.'].every(k => typeof sw.eval('TT.en[' + J(k) + ']') === 'string'),
     'iPhone: i testi nuovi hanno la traduzione inglese');
  ok(terrori.length === 0, 'iPhone: nessun errore' + (terrori.length ? ' -> ' + terrori.join(' | ') : ''));
  sub.window.close();
}

console.log('--- T17d: C14 · avviso di possibile malattia (Recupero, semaforo del Profilo, telefono) ---');
{
  /* 02/12/2026, C14 dell'elenco di Marco (fatta in autonomia, valori da confermare): battito a riposo, pelle e respirazione sopra
     il solito e HRV sotto, sull'ultimo giorno o su quello prima; mai una diagnosi; niente si salva. Date relative a oggi. */
  const J = o => JSON.stringify(o), PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const fa = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return ymd(d); };
  /* 40 giorni normali (piccole oscillazioni fisse), poi ieri battito e pelle alti, oggi respirazione alta e HRV bassa */
  const onda = [0, 1, -1, 0.5, -0.5, 1, 0, -1];
  const giorni = (malato, senzaPelle) => { const g = []; for (let i = 40; i >= 0; i--) { const o = onda[i % onda.length];
    const x = { data: fa(i), fcRiposo: 54 + o, tempPelle: +(33.6 + o * 0.1).toFixed(2), resp: +(14.5 + o * 0.3).toFixed(1), rmssd: 55 + Math.round(o * 3), passi: 8000 };   /* RMSSD intero, come lo arrotondano PC e telefono dai campioni */
    if (malato && i === 1) { x.fcRiposo = 61; x.tempPelle = 34.4; }
    if (malato && i === 0) { x.resp = 17.2; x.rmssd = 38; }
    if (senzaPelle) delete x.tempPelle;
    g.push(x); } return g; };
  /* una notte per giorno (23:00 → 07:00): la temperatura della pelle conta solo nel sonno (02/12/2026) */
  const NOTTI = []; for (let i = 40; i >= 0; i--) NOTTI.push({ id: fa(i), inizio: fa(i + 1) + 'T23:00', fine: fa(i) + 'T07:00', fasi: [[0, 480, 'leggero']] });
  const fsmem = makeTmsFS();
  const corpo = (gg) => J({ dati_utente: { nome: 'x', sesso: 'M', altezza: 178, nascita: '1990-01-01' }, storico_io: [], recupero: { notti: NOTTI, giorni: gg } });
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'leo', nome: 'Leo', creato: '2026-01-01' }, { slug: 'ugo', nome: 'Ugo', creato: '2026-01-01' }], active: 'leo' }));
  for (const s of ['leo', 'ugo']) {
    await fsmem.writeFile('TMS_Dati/' + s + '/scheda.json', J({ settimanale: [], mensile: [] }));
    await fsmem.writeFile('TMS_Dati/' + s + '/storico.json', '[]');
    await fsmem.writeFile('TMS_Dati/' + s + '/alimentazione.json', J({ bulk: [], mant: [], cut: [] })); }
  await fsmem.writeFile('TMS_Dati/leo/corpo.json', corpo(giorni(true)));
  await fsmem.writeFile('TMS_Dati/ugo/corpo.json', corpo(giorni(true)));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document, E = s => w.eval(s); w.alert = () => {}; w.confirm = () => true;
  const R = JSON.parse(E('JSON.stringify(malattiaDOC())'));
  ok(R && R.acceso && R.recente && R.segnali.length === 4 && R.segnali.every(x => !x.dentro) && R.mancano.length === 0 && R.giorni[1] === fa(0) &&
     R.segnali.find(x => x.k === 'fcRiposo').giorno === fa(1) && R.segnali.find(x => x.k === 'rmssd').scarto < 0,
     'segnale: battito e pelle sopra ieri, respirazione sopra e HRV sotto oggi → tutti e quattro in due giorni di fila: «possibile»');
  E('corpoVistaImposta("recupero"); showTab("corpo")'); await settle(300);
  { const av = d.getElementById('malattia-avviso'), box = d.getElementById('recupero-box');
    ok(!!av && box.firstElementChild && box.querySelector('.recu-testa').nextElementSibling === av && /Possibile inizio di malattia/.test(av.textContent) &&
       /battito a riposo \+7 bpm sul suo solito/.test(av.textContent) && /HRV −\d+ ms sul suo solito/.test(av.textContent) && /Non è una diagnosi/.test(av.textContent),
       'Recupero: l\'avviso in cima (sopra le tessere) con le ragioni e «non è una diagnosi» → ' + (av ? av.textContent.replace(/\s+/g, ' ').trim().slice(0, 160) : '—'));
    av.querySelector('[data-spieg="br-malattia"]').click(); await settle(30);
    ok(/Avviso di possibile malattia/.test(d.getElementById('modal').textContent) && /Mishra/.test(d.getElementById('modal').textContent), 'l\'avviso ha il suo «?» con la nota e le fonti');
    E('closeModal()'); }
  /* C13 (02/12/2026, Marco: «c13 va bene»): l'HRV della settimana. Atteso calcolato qui, a parte, dagli stessi giorni */
  const hv = giorni(true).map(g => g.rmssd), lnS = hv.slice(-7).map(Math.log), lnB = hv.slice(-37, -7).map(Math.log);
  const mm = a => a.reduce((x, y) => x + y, 0) / a.length, dsc = a => { const m = mm(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / (a.length - 1)); };
  const H7 = { ms: Math.exp(mm(lnS)), cv: 100 * dsc(lnS) / mm(lnS), lo: Math.exp(mm(lnB) - 0.5 * dsc(lnB)), hi: Math.exp(mm(lnB) + 0.5 * dsc(lnB)) };
  H7.stato = mm(lnS) < mm(lnB) - 0.5 * dsc(lnB) ? 'sotto' : mm(lnS) > mm(lnB) + 0.5 * dsc(lnB) ? 'sopra' : 'nel';
  const H7pc = JSON.parse(E('(function(){ var R0=recuperoNorm(DOC.recupero), M=recMappa({notti:R0.notti.map(pulisciNotte).filter(Boolean), giorni:R0.giorni.map(pulisciGiorno).filter(Boolean)}), u=Object.keys(M).sort().pop();' +
    ' return JSON.stringify(hrvSettimana(function(d){ return recValore(M[d],"rmssd"); }, recPiuGiorni, u)); })()'));
  ok(H7pc && H7pc.n === 7 && Math.abs(H7pc.ms - H7.ms) < 1e-9 && Math.abs(H7pc.cv - H7.cv) < 1e-9 && Math.abs(H7pc.sol.lo - H7.lo) < 1e-9 && Math.abs(H7pc.sol.hi - H7.hi) < 1e-9 && H7pc.sol.n === 30 && H7pc.stato === H7.stato && H7.stato === 'sotto',
     'C13: media di 7 giorni = media dei logaritmi riportata in ms, variabilità = CV dei logaritmi, solito = media ± 0,5 DS dei 30 giorni prima della settimana (HRV 38 di oggi → sotto) → ' + JSON.stringify(H7pc));
  ok(E('hrvSettimana(function(d){ return (d==="2026-01-10"||d==="2026-01-08")? 50 : null; }, recPiuGiorni, "2026-01-10")') === null &&
     (h => h && h.n === 7 && Math.abs(h.ms - 50) < 1e-9 && Math.abs(h.cv) < 1e-9 && h.sol === null && h.stato === null)(JSON.parse(E('JSON.stringify(hrvSettimana(function(d){ return d>="2026-01-04" && d<="2026-01-10"? 50 : null; }, recPiuGiorni, "2026-01-10"))'))) &&
     /almeno 3 notti/.test(E('hrv7Riga(null)')),
     'C13: con meno di 3 notti nei 7 giorni non si dice; senza 14 giorni prima niente solito (né stato)');
  { const t7 = (d.querySelector('#recupero-box .recu-hrv7') || {}).textContent || '', nf1 = x => x.toFixed(1).replace('.', ',');
    const at = 'media 7 giorni ' + Math.round(H7.ms) + ' ms, sotto il suo solito (' + Math.round(H7.lo) + '–' + Math.round(H7.hi) + ') · variabilità ' + nf1(H7.cv) + ' %';
    ok(t7 === at && d.querySelector('#recupero-box .recu-hrv7 .recu-fuori'), 'Recupero, tessera HRV: la riga «' + at + '» (fuori dal solito in arancio) → ' + t7);
    const box = [...d.querySelectorAll('#recupero-box .chart-box')].find(b => /HRV \(RMSSD\)/.test(b.querySelector('h4').textContent));
    ok(box && /━ media 7 giorni/.test(box.textContent) && box.querySelectorAll('path.ln').length === 3,
       'Recupero, grafico dell\'HRV: la linea della media di 7 giorni insieme a RMSSD e al suo solito');
    ok(/L’HRV si legge anche come media di 7 giorni/.test((d.querySelector('#recupero-box > .lat-nota:last-child') || {}).textContent || ''), 'Recupero: la nota in fondo spiega la media di 7 giorni');
    d.querySelector('#recupero-box .recu-cards [data-spieg="br-hrv"]').click(); }
  { await settle(20);
    const m = d.getElementById('modal').textContent;
    ok(/Media di 7 giorni/.test(m) && /Variabilità/.test(m) && /mezza deviazione standard/.test(m) && /ancora un’ipotesi/.test(m), 'la nota dell\'HRV spiega media di 7 giorni e variabilità, con le fonti'); E('closeModal()'); }
  ok(/<b>media di 7 giorni<\/b>/.test(E('guidaCompleta()')) && /<b>7-day average<\/b>/.test(E('guidaCompletaEN()')) && /MEDIA DI 7 GIORNI/.test(E('guidaAITesto()')) &&
     /foto dei progressi che mancano nella settimana/.test(E('guidaCompleta()')) && /progress photos missing for the week/.test(E('guidaCompletaEN()')),
     'guide IT/EN e guida per AI: la media di 7 giorni dell\'HRV (C13) e il pallino blu delle foto della settimana');
  /* tre su quattro non bastano; senza la pelle si usano gli altri tre e lo dice; dati vecchi: niente avviso */
  { const prova = gg => JSON.parse(E('(function(){ var M=recMappa({notti:' + J(NOTTI.filter(n => gg.some(g => g.data === n.id))) + '.map(pulisciNotte),giorni:' + J(gg) + '.map(pulisciGiorno).filter(Boolean)}), dd=Object.keys(M).sort(); return JSON.stringify(malattiaSegnale(M, dd[dd.length-1], recYmd(new Date()))); })()'));
    const tre = giorni(true); tre[tre.length - 1].rmssd = 55;
    const r3 = prova(tre), rp = prova(giorni(true, true)), rv = prova(giorni(true).slice(0, -4)), rs = prova(giorni(false));
    ok(r3.acceso === false && rs.acceso === false, 'HRV nel solito (tre segnali su quattro) o giorni normali: nessun avviso');
    ok(rp.acceso === true && J(rp.mancano) === '["tempPelle"]' && rp.segnali.length === 3 && /Senza temperatura della pelle/.test(E('malattiaMancano(' + J(rp) + ')')),
       'senza la temperatura della pelle: il segnale usa battito, respirazione e HRV e lo dice («Senza temperatura della pelle…»)');
    ok(rv.recente === false && E('malattiaAvviso(' + J(rv) + ')') === '', 'ultimo dato di 4 giorni fa: niente avviso'); }
  /* la pelle conta SOLO nel sonno (02/12/2026, Marco: «sì per la correzione della T° corporea»): campioni finti di ottobre */
  { const n = 1440, pel = v => { const b = Buffer.alloc(n * 2); for (let k = 0; k < n; k++) b.writeInt16LE(0x7FFF, 2 * k); Object.keys(v).forEach(m => b.writeInt16LE(Math.round(v[m] * 100), 2 * m)); return b.toString('base64'); };
    const A = '2026-10-10', B = '2026-10-11', C = '2026-10-12', D = '2026-10-13', F = '2026-10-14';
    const nB = { id: B, inizio: A + 'T23:00', fine: B + 'T07:00', fasi: [[0, 480, 'leggero']] }, nF = { id: F, inizio: D + 'T23:00', fine: F + 'T07:00', fasi: [[0, 480, 'leggero']] };
    E('brCacheMetti("2026-10",' + J({ giorni: { [A]: { data: A, n, pel: pel({ 840: 31.0 }) }, [B]: { data: B, n, pel: pel({ 120: 35.6, 240: 35.8, 840: 31.0 }) }, [C]: { data: C, n, pel: pel({ 840: 32.0 }) } } }) + ')');
    const gA = JSON.parse(E('JSON.stringify(brGiornoValori("' + A + '",' + J([nB]) + '))')), gB = JSON.parse(E('JSON.stringify(brGiornoValori("' + B + '",' + J([nB]) + '))'));
    ok(gA && !('tempPelle' in gA) && gB.tempPelle === 35.7,
       'pelle solo nel sonno: un giorno senza notte non ce l\'ha (la media del giorno farebbe 31,0 °C); con la notte è la media della sua finestra (35,6 e 35,8 → 35,7, il 31,0 del pomeriggio non conta)');
    const V = JSON.parse(E('(function(){ var M=recMappa({notti:' + J([nB, nF]) + '.map(pulisciNotte), giorni:' + J([{ data: C, tempPelle: 32.14 }, { data: D, tempPelle: 32.5 }, { data: F, tempPelle: 35.8 }]) + '.map(pulisciGiorno)}), o={};' +
      ' ' + J([A, B, C, D, F]) + '.forEach(function(d){ o[d]=recValore(M[d],"tempPelle"); }); return JSON.stringify(o); })()'));
    ok(V[A] === null && V[B] === 35.7 && V[C] === null && V[D] === null && V[F] === 35.8,
       'giorni vecchi: il 32,14 salvato da un telefono di prima in un giorno coi campioni non entra (vale il ricalcolo dai campioni, e senza notte niente pelle), nemmeno una media vecchia senza la notte; con la notte resta → ' + J(V));
    E('brCache().mesi={}'); }
  /* il semaforo del Profilo: la ragione nel testo (anche per il cliente non aperto, dai suoi file), il colore non cambia */
  E('showTab("profilo")'); await settle(100); await E('aggiornaSemafori(true)'); await settle(100);
  { const sl = d.getElementById('cr-sum-leo'), su = d.getElementById('cr-sum-ugo'), led = d.getElementById('cr-led-ugo');
    ok(sl && /possibile malattia/.test(sl.textContent) && su && /possibile malattia/.test(su.textContent) && /possibile malattia \(battito a riposo/.test(led.title) && E('cruscottoCache.find(function(x){return x.slug==="ugo";}).level') === 'none',
       'Profilo: «possibile malattia» nel testo del semaforo del cliente aperto e di quello non aperto, le ragioni al passaggio del mouse; il colore resta quello di prima'); }
  ok(!/acceso|malattia/.test(fsmem._files.get('TMS_Dati/leo/corpo.json')), 'niente si salva');
  ok(E('LANG="en"; var x=malattiaRagioni(malattiaDOC()); LANG="it"; x').startsWith('resting heart rate +7 bpm from their usual'), 'EN: le ragioni in inglese');
  const ragioniPC = E('malattiaRagioni(malattiaDOC())');
  ok(errors.length === 0, 'C14 sul PC: nessun errore' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
  /* il telefono: gli stessi giorni come campioni del bracciale → lo stesso segnale, in cima a Salute e una riga nel menu */
  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.1.51', modificabile: false, rpe: false, profilo: { slug: 'leo', nome: 'Leo' }, esportata: fa(0),
    corpo: { altezza: 178, sesso: 'M', eta: 36 }, riscaldamento: [], ultima: {}, video: {}, dieta: null,
    righe: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 80, rest: '2:00', rir: null, test: false, note: '', video: '' }] };
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang', 'it'); win.localStorage.setItem('tms-scheda-corrente', J(scheda)); win.scrollTo = () => {};
      win.tmsBLE = { prepara: async () => ({ ok: true }), cerca: async () => {}, fermaRicerca: async () => {}, collega: async () => {}, scrivi: async () => {}, stacca: async () => {} }; } });
  await settle(300);
  const sw = sub.window, sd = sub.window.document;
  sw.eval('ZPD=zpdVuoto(); ZPD.ultima=Date.now(); ' + J(giorni(true)) + '.forEach(function(g){ var d0=new Date(g.data+"T00:00:00").getTime();' +
    ' ZPD.s[58]=(ZPD.s[58]||[]).concat([[d0+5*3600000, g.fcRiposo]]); ZPD.s[73]=(ZPD.s[73]||[]).concat([[d0+4*3600000, g.rmssd]]);' +
    ' ZPD.s[46]=(ZPD.s[46]||[]).concat([[d0+3*3600000, g.tempPelle]]); ZPD.s[56]=(ZPD.s[56]||[]).concat([[d0+3*3600000, g.resp]]);' +
    ' ZPD.notti[g.data]={id:g.data, inizio:g.data+"T00:00", fine:g.data+"T07:00", fasi:[[0,420,"leggero"]], _da:d0-3600000, _a:d0+7*3600000}; })');
  const RT = JSON.parse(sw.eval('JSON.stringify(malTel())'));
  ok(RT && RT.acceso && RT.recente && J(RT.segnali.map(x => [x.k, Math.round(x.scarto * 100)])) === J(R.segnali.map(x => [x.k, Math.round(x.scarto * 100)])) && sw.eval('malRagioni(malTel())') === ragioniPC,
     'telefono: dai campioni del bracciale lo stesso segnale del PC, con le stesse ragioni → ' + sw.eval('malRagioni(malTel())') + (RT ? ' | ' + J(RT.segnali.map(x => [x.k, x.scarto])) + ' vs ' + J(R.segnali.map(x => [x.k, x.scarto])) + ' | PC: ' + ragioniPC : ''));
  /* C13 sul telefono: lo stesso calcolo dai campioni, nel pannello grande dell'HRV */
  { const H7t = JSON.parse(sw.eval('JSON.stringify(hrvSettimana(hrv7Val(), hrv7Piu, dataLoc(new Date())))')), z = sw.eval('salHtmlZoom("rmssd")');
    ok(H7t && H7t.n === 7 && Math.abs(H7t.ms - H7.ms) < 1e-9 && Math.abs(H7t.cv - H7.cv) < 1e-9 && Math.abs(H7t.sol.lo - H7.lo) < 1e-9 && H7t.stato === 'sotto',
       'telefono, C13: dai campioni del bracciale la stessa media di 7 giorni, variabilità e solito del PC');
    const at = 'media 7 giorni <b>' + Math.round(H7.ms) + ' ms</b>, sotto il tuo solito (' + Math.round(H7.lo) + '–' + Math.round(H7.hi) + ') · variabilità <b>' + (Math.round(H7.cv * 10) / 10).toString().replace('.', ',') + ' %</b>';
    ok(z.indexOf('id="sal-zoom-h7"') > 0 && z.indexOf(at) > 0 && /class="sal-zoom-m"/.test(z),
       'telefono, Stato › HRV: nel pannello grande la linea viola della media di 7 giorni e la riga «media 7 giorni … · variabilità …»');
    ok(!/sal-zoom-h7|sal-zoom-m"/.test(sw.eval('salHtmlZoom("fcRiposo")')), 'telefono: la media di 7 giorni c\'è solo nell\'HRV');
    ok(['media 7 giorni', 'variabilità', 'sotto il tuo solito', 'la media di 7 giorni con almeno 3 notti', 'il tuo solito dopo 14 giorni'].every(k => typeof sw.eval('TT.en[' + JSON.stringify(k) + ']') === 'string'),
       'telefono EN: le scritte della media di 7 giorni hanno la traduzione'); }
  sw.eval('salAggiornaMenu()'); await settle(5);
  ok(/Possibile inizio di malattia/.test(sd.getElementById('sal-avviso-menu').textContent) && !!sd.querySelector('#sal-avviso-menu [data-salmal]'), 'telefono, menu: una riga nello spazio avvisi che porta a Salute');
  { const pt = sd.querySelector('#vai-sal .macro-name [data-notif]');
    ok(pt && pt.classList.contains('rosso') && /possibile inizio di malattia/i.test(pt.getAttribute('aria-label')), 'telefono, menu: il pallino rosso accanto a «Salute» (pallini delle notifiche, 02/12/2026)'); }
  ok(/Possibile inizio di malattia/.test(sw.eval('salHtmlMalattia()')) && /data-info="br-malattia"/.test(sw.eval('salHtmlMalattia()')) && sw.eval('"br-malattia" in SAL_INFO.it'),
     'telefono, Salute: l\'avviso in cima con le ragioni e la «i» della stessa nota');
  sw.eval('ZPD.s[73]=ZPD.s[73].map(function(v){ return [v[0], 55]; }); ZPD.ultima=Date.now()+1; salAggiornaMenu()'); await settle(5);
  ok(sd.getElementById('sal-avviso-menu').textContent === '' && sw.eval('salHtmlMalattia()') === '' && !sd.querySelector('#vai-sal [data-notif].rosso'), 'telefono: con l\'HRV nel solito l\'avviso e il pallino rosso spariscono (le notti di prova sono di 7 h: il giallo del sonno sotto il bisogno può restare)');
  /* la pelle solo nel sonno anche sul telefono: un giorno senza notte non ce l'ha, con la notte la media della sua finestra */
  { const A = fa(3), B = fa(2), a0 = new Date(A + 'T00:00:00').getTime(), b0 = new Date(B + 'T00:00:00').getTime();
    sw.eval('ZPD=zpdVuoto(); ZPD.notti[' + J(B) + ']={id:' + J(B) + ', inizio:' + J(A + 'T23:00') + ', fine:' + J(B + 'T07:00') + ', fasi:[[0,480,"leggero"]], _da:' + (b0 - 3600000) + ', _a:' + (b0 + 7 * 3600000) + '};' +
      ' ZPD.s[46]=[[' + (a0 + 14 * 3600000) + ',31],[' + (b0 + 2 * 3600000) + ',35.6],[' + (b0 + 4 * 3600000) + ',35.8],[' + (b0 + 14 * 3600000) + ',31]];');
    ok(sw.eval('JSON.stringify(zpGiornoValori(' + J(A) + '))') === 'null' && sw.eval('zpGiornoValori(' + J(B) + ').tempPelle') === 35.7,
       'telefono: pelle solo nel sonno (giorno senza notte: niente; con la notte la media della finestra, 35,7; il 31 del pomeriggio non conta)'); }
  sub.window.close();
}

console.log('--- T17e: E21 · consumo reale dal peso e dalla dieta (PC e telefono, stessi calcoli) ---');
{
  /* 02/12/2026, E21 dell'elenco di Marco (fatta in autonomia, valori da confermare): consumo = kcal del piano nei giorni
     «seguita» − ritmo del peso (E23) ÷ 7 × energia per kg, sui 28 giorni fino all'ultima pesata; serve l'80 % dei giorni segnati.
     Energia per kg dal modello di Hall (2008) con la massa grassa (Marco 02/12: «Sì, applicalo»); senza, 7.700. */
  const J = o => JSON.stringify(o), PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const fa = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return ymd(d); };
  const PES = []; for (let i = 90; i >= 1; i--) PES.push({ id: fa(i) + 'T07:00:00|x', data: fa(i), ora: '07:00:00', peso: +(82 - (90 - i) * 0.4 / 7).toFixed(2) });
  /* segnata «seguita» 25 dei 28 giorni fino all'ultima pesata (ieri), 2 «non seguita», 1 non segnato */
  const ader = {}; for (let i = 1; i <= 28; i++) ader[fa(i)] = { v: (i === 5 || i === 9) ? 'no' : 'si' }; delete ader[fa(12)];
  const righe = [{ pasto: 'Pranzo', alimento: 'Fiocchi di avena', grammi: 500 }];
  const fsmem = makeTmsFS();
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'rino', nome: 'Rino', creato: '2026-01-01' }], active: 'rino' }));
  await fsmem.writeFile('TMS_Dati/rino/scheda.json', J({ settimanale: [], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/rino/storico.json', '[]');
  await fsmem.writeFile('TMS_Dati/rino/corpo.json', J({ dati_utente: { nome: 'Rino', sesso: 'M', altezza: 180, nascita: '1990-05-01', peso: 78, massa_grassa: 0.2, metab_basale: 1750, livello_attivita: 1.5, faseAlim: 'cut' }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/rino/alimentazione.json', J({ bulk: [], mant: [], cut: righe, periodi: [{ fase: 'cut', dal: fa(70), al: '', righe: righe }], aderenza: ader }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document, E = s => w.eval(s); w.alert = () => {}; w.confirm = () => true;
  /* il calcolo puro: l'esempio della nota */
  { const G = n => Array.from({ length: 28 }, (_, i) => ({ data: 'g' + i, kcal: 2200, v: i < n ? 'si' : '' }));
    const r = JSON.parse(E('JSON.stringify(consumoDalPeso(-0.4,' + J(G(25)) + '))'));
    ok(r.kcal === 2640 && r.hall === false && E('consumoRiga(' + J(r) + ')') === 'consumo dal peso: ' + E('nf(2640,0)') + ' kcal (25 giorni segnati su 28; ' + E('nf(7700,0)') + ' kcal per kg, senza la massa grassa)',
       'calcolo senza la massa grassa: piano da 2.200 kcal seguito 25 giorni su 28, peso −0,4 kg a settimana → 2.640 kcal (7.700 kcal per kg, e la riga lo dice)');
    const h = JSON.parse(E('JSON.stringify(consumoDalPeso(-0.4,' + J(G(25)) + ',{peso:80, grasso:20}))'));
    ok(h.hall === true && Math.abs(h.kcalKg - 6491.5) < 1 && h.kcal === 2570 && E('consumoRiga(' + J(h) + ')') === 'consumo dal peso: ' + E('nf(2570,0)') + ' kcal (25 giorni segnati su 28; ' + E('nf(6490,0)') + ' kcal per kg)',
       'esempio della nota: 80 kg col 20 % di grasso, −0,4 kg a settimana → ' + (h.kcalKg && h.kcalKg.toFixed(0)) + ' kcal per kg (Hall 2008) e 2.570 kcal al giorno');
    ok(E('consumoDalPeso(-0.4,' + J(G(25)) + ',{peso:80, grasso:85}).hall') === false && E('consumoDalPeso(-0.4,' + J(G(25)) + ',{peso:80, grasso:null}).kcalKg') === 7700,
       'con un grasso fuori misura o assente niente modello di Hall: 7.700 kcal per kg'); }
  /* il modello di Hall (Int J Obes 2008): grasso 39,5 MJ/kg, massa magra 7,6 MJ/kg, quota di magra dall'equazione di Forbes rivista */
  { const MJ = (F, D) => E('consumoKcalKg(' + F + ',' + D + ')') * 4.184 / 1000;
    ok(Math.abs(E('consumoLambertW(1)') - 0.5671432904) < 1e-9 && Math.abs(E('consumoLambertW(Math.E)') - 1) < 1e-12 && Math.abs(E('consumoLambertW(1e8)') - 15.668996715) < 1e-6 && Math.abs(E('consumoLambertW(1e-6)') - 9.99999e-7) < 1e-12,
       'funzione W di Lambert: W(1) = 0,567143, W(e) = 1, W(10⁸) = 15,669, W(10⁻⁶) ≈ 10⁻⁶');
    ok(Math.abs(MJ(20, -25) - 24.73) < 0.01 && Math.abs(MJ(20, -15) - 26.50) < 0.01,
       'come l\'articolo: 25 kg persi da 20 kg di grasso → ' + MJ(20, -25).toFixed(2) + ' MJ per kg (24,7 nella curva −25 kg della figura 1a); 15 kg → ' + MJ(20, -15).toFixed(2));
    ok(MJ(10, 0) < MJ(20, 0) && MJ(20, 0) < MJ(40, 0) && Math.round(E('consumoKcalKg(10,0)')) === 5554 && Math.round(E('consumoKcalKg(40,0)')) === 7867 &&
       Math.abs(E('consumoKcalKg(20,0.005)') - E('consumoKcalKg(20,0.02)')) < 1,
       'più grasso, più kcal per kg (10 kg → 5.554, 40 kg → 7.867); vicino a un cambio di peso nullo il valore non salta');
    const Gf = E('10.4*consumoLambertW(16/10.4*Math.exp(17.6/10.4))');
    ok(Math.abs(E('consumoKcalKg(16,1.6)') - E('consumoKcalKg(' + Gf + ',-1.6)')) < 1e-6,
       'la corda della curva di Forbes è la stessa nei due versi: partire dall\'ultima pesata e andare indietro dà lo stesso valore');
    ok(E('consumoKcalKg(0,-2)') === null && E('consumoKcalKg(null,-2)') === null && E('consumoKcalKg(20,NaN)') === null, 'senza massa grassa la funzione non dà un valore'); }
  { const G = n => Array.from({ length: 28 }, (_, i) => ({ data: 'g' + i, kcal: 2200, v: i < n ? 'si' : '' }));
    const r2 = JSON.parse(E('JSON.stringify(consumoDalPeso(-0.4,' + J(G(20)) + '))'));
    ok(r2.manca === 'dieta' && E('consumoRiga(' + J(r2) + ')') === 'consumo dal peso: servono 23 giorni su 28 con la dieta segnata «seguita» (finora 20)' &&
       E('consumoRiga(consumoDalPeso(null,[]))') === 'consumo dal peso: servono pesate in almeno 2 settimane, l’ultima negli ultimi 28 giorni',
       'se i dati non bastano la riga dice cosa manca (giorni segnati sotto l\'80 %, oppure il ritmo del peso)'); }
  await E('pesateUnisci(DOC,' + J(PES) + ',function(){ return Promise.resolve(true); })'); E('persist("corpo"); showTab("alimentazione")'); await settle(300);
  const kPiano = E('consumoPianoDi("' + fa(3) + '")'), ritmo = E('pesoTendenzaCorpo().ritmo.settimana');
  const pesoUlt = E('kcCorpoAl(pesoTendenzaCorpo().ritmo.ultima).peso'), kk = E('consumoKcalKg(' + pesoUlt + '*0.2,' + (-ritmo * 4) + ')');
  const atteso = Math.round((kPiano - ritmo / 7 * kk) / 10) * 10;
  const riga = d.querySelector('#panel-alimentazione .ds-peso'), testo = riga ? riga.textContent.replace(/\?\s*$/, '').trim() : '';
  ok(kPiano > 1000 && kk > 6000 && kk < 7000 && testo === 'consumo dal peso: ' + E('nf(' + atteso + ',0)') + ' kcal (25 giorni segnati su 28; ' + E('nf(' + Math.round(kk / 10) * 10 + ',0)') + ' kcal per kg)',
     'Alimentazione › Suggerimento: «consumo dal peso: … kcal (25 giorni segnati su 28; … kcal per kg)», col grasso del profilo (20 % di ' + pesoUlt + ' kg; piano ' + kPiano + ' kcal, ritmo ' + (ritmo && ritmo.toFixed(2)) + ') → ' + testo);
  ok(!!riga.querySelector('[data-spieg="consumo-dal-peso"]') && d.querySelectorAll('#panel-alimentazione [data-ds-base]').length === 2 && d.querySelector('#panel-alimentazione [data-ds-base="stima"]').classList.contains('is-on'),
     'la riga ha il suo «?» e sotto la scelta «stimato / dal peso» (di serie lo stimato)');
  const consumoStimato = d.querySelector('#panel-alimentazione .ds-box .lat-num b').textContent;
  d.querySelector('#panel-alimentazione [data-ds-base="peso"]').click(); await settle(100);
  ok(d.querySelector('#panel-alimentazione .ds-box .lat-num b').textContent === E('nf(' + atteso + ',0)') + ' kcal' && /dal peso e dalla dieta segnata/.test(d.querySelector('#panel-alimentazione .ds-box').textContent) &&
     d.querySelector('#panel-alimentazione [data-ds-base="peso"]').classList.contains('is-on'),
     'scelto «dal peso»: il suggerimento parte da quel consumo (prima ' + consumoStimato + ')');
  { const co = J(JSON.parse(await fsmem.readFile('TMS_Dati/rino/corpo.json'))) + (fsmem._files.get('TMS_Dati/rino/alimentazione.json') || '');
    ok(!/consumo|dsBase|peso"\s*:\s*"peso/.test(co.replace(/"peso":\s*[\d.]+/g, '')), 'niente si salva (né il consumo né la scelta)'); }
  d.querySelector('#panel-alimentazione [data-ds-base="stima"]').click(); await settle(100);
  ok(d.querySelector('#panel-alimentazione .ds-box .lat-num b').textContent === consumoStimato, 'di nuovo «stimato»: torna il consumo di prima');
  ok(/^use from weight: .* kcal \(25 days marked out of 28; .* kcal per kg\)$/.test(E('LANG="en"; var x=consumoRiga(consumoProfilo()); LANG="it"; x')) &&
     /without body fat\)$/.test(E('LANG="en"; var x=consumoRiga(consumoDalPeso(-0.4,' + J(Array.from({ length: 28 }, () => ({ kcal: 2200, v: 'si' }))) + ')); LANG="it"; x')), 'EN: «use from weight: … kcal per kg» e «without body fat»');
  { const it = E('guidaRapida()'), en = E('guidaRapidaEN()'), ai = E('guidaAITesto()'), nIt = E('JSON.stringify(SPIEG_BR["consumo-dal-peso"])'), nEn = E('JSON.stringify(SPIEG_BR_EN["consumo-dal-peso"])');
    ok(/modello di Hall/.test(it) && /Hall's model/.test(en) && /W di Lambert/.test(ai) && /senza la massa grassa/.test(ai) && /Energia per kg/.test(nIt) && /Forbes GB \(1987\)/.test(nIt) && /2\.570 kcal/.test(nIt) &&
       /Energy per kg/.test(nEn) && /2,570 kcal/.test(nEn) && /Br J Nutr/.test(nEn),
       'guide IT/EN, guida per AI e note «?» IT/EN descrivono il modello di Hall (energia per kg, Forbes, esempio da 2.570 kcal)');
    const gc = E('guidaCompleta()'), gce = E('guidaCompletaEN()');
    ok(/lo <b>Stato<\/b> in sei riquadri/.test(gc) && /<b>toccando un valore<\/b> si apre in grande/.test(gc) && /<b>Status<\/b> in six boxes/.test(gce) && /<b>tapping a value<\/b> opens it large/.test(gce) &&
       /TOCCANDO UN VALORE/.test(ai) && !/il <b>Recupero<\/b> in sei riquadri/.test(gc),
       'guide IT/EN e guida per AI: nel telefono lo «Stato» in sei riquadri, toccabili col grafico grande (02/12/2026)'); }
  const corpoTel = JSON.parse(E('JSON.stringify(costruisciSchedaJSON({}, false).corpo)')), dieteTel = JSON.parse(E('JSON.stringify(dietePerTelefono())'));
  const rigaPC = E('consumoRiga(consumoProfilo())'), kkPC = {}, sugPC = JSON.parse(E('JSON.stringify(dsPerProfilo("cut"))'));
  ok(sugPC.hall === true && Math.abs(sugPC.kcalKg - E('consumoKcalKg(kcCorpoAl(recYmd(new Date())).peso*0.2, -kcCorpoAl(recYmd(new Date())).peso*0.007)')) < 1e-9 &&
     /kg a settimana \([\d.]+ kcal per kg\)/.test(d.querySelector('#panel-alimentazione .ds-box').textContent),
     'PC: il cut del suggerimento usa il modello di Hall anche col grasso scritto nel profilo (le pesate qui non hanno il grasso), e lo dice accanto al ritmo');
  [[8, -3], [16, 1.6], [20, -25], [35, 2], [60, -0.004], [120, -10]].forEach(([F, D]) => { kkPC[F + '|' + D] = E('consumoKcalKg(' + F + ',' + D + ')'); });
  ok(dieteTel.length === 1 && dieteTel[0].kcal === kPiano, 'al telefono vanno i periodi degli ultimi 60 giorni coi totali del piano (arrotondati come sul PC)');
  ok(errors.length === 0, 'E21 sul PC: nessun errore' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
  /* il telefono: stessi punti del peso, stessi periodi, i giorni segnati sul telefono → la stessa riga */
  const segni = {}; Object.keys(ader).forEach(k => { segni[k] = ader[k].v; });
  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.1.51', modificabile: false, rpe: false, profilo: { slug: 'rino', nome: 'Rino' }, esportata: fa(0),
    corpo: Object.assign({}, corpoTel, { eta: 36 }), diete: dieteTel, riscaldamento: [], ultima: {}, video: {},
    dieta: { fase: 'cut', label: 'Cut', tot: { kcal: kPiano, proteine: 60, carboidrati: 300, grassi: 30, fibre: 40 }, righe: [{ pasto: 'Pranzo', alimento: 'Fiocchi di avena', grammi: 500, kcal: kPiano }] },
    righe: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 80, rest: '2:00', rir: null, test: false, note: '', video: '' }] };
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang', 'it'); win.localStorage.setItem('tms-scheda-corrente', J(scheda)); win.scrollTo = () => {};
      win.localStorage.setItem('tms-dieta-rino', J({ dal: fa(70), giorni: segni })); } });
  await settle(300);
  const sw = sub.window;
  /* stessi numeri; il telefono scrive le migliaia col punto (salNum), il PC con nf: si confrontano senza */
  const senzaMigliaia = s => String(s).replace(/(\d)\.(\d{3})/g, '$1$2');
  ok(senzaMigliaia(sw.eval('cpRiga(cpTel())')) === senzaMigliaia(rigaPC) && / kcal per kg\)$/.test(rigaPC), 'telefono: la stessa riga del PC, col modello di Hall → ' + sw.eval('cpRiga(cpTel())') + ' | PC: ' + rigaPC);
  ok([[8, -3], [16, 1.6], [20, -25], [35, 2], [60, -0.004], [120, -10]].every(([F, D]) => Math.abs(sw.eval('cpKcalKg(' + F + ',' + D + ')') - kkPC[F + '|' + D]) < 1e-9) && sw.eval('cpKcalKg(0,-1)') === null,
     'telefono: cpKcalKg dà gli stessi numeri di consumoKcalKg del PC');
  ok(/Energia per kg/.test(JSON.stringify(sw.eval('SAL_INFO.it["consumo-dal-peso"]'))) && /Energy per kg/.test(JSON.stringify(sw.eval('SAL_INFO.en["consumo-dal-peso"]'))), 'telefono: la «i» ha la nota nuova (IT e EN)');
  ok(/consumo dal peso/.test(sw.eval('salHtmlDieta()')) && /data-info="consumo-dal-peso"/.test(sw.eval('salHtmlDieta()')) && sw.eval('"consumo-dal-peso" in SAL_INFO.it'),
     'telefono, Salute: la riga nel suggerimento della dieta, con la «i» della stessa nota');
  ok(/kg a settimana \([\d.]+ kcal per kg\)/.test(sw.eval('salHtmlDieta()')) && sw.eval('dsPerTel().hall') === true && sugPC.hall === true &&
     Math.abs(sw.eval('dsPerTel().kcalKg') - sw.eval('cpKcalKg(kcProfilo().peso*0.2, -kcProfilo().peso*0.007)')) < 1e-9,
     'telefono, Salute: nel cut accanto al ritmo le kcal per kg perso (Hall, col grasso del profilo), come il PC');
  sub.window.close();
}

console.log('--- T17f: F27 · tutti i clienti in una vista (Profilo: righe allargate, voci cliccabili, ordine) ---');
{
  /* 02/12/2026, F27 dell'elenco di Marco (fatta in autonomia, valori da confermare). Sola lettura; date relative a oggi. */
  const J = o => JSON.stringify(o);
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const fa = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return ymd(d); };
  const onda = [0, 1, -1, 0.5, -0.5, 1, 0, -1];
  const malato = []; for (let i = 40; i >= 0; i--) { const o = onda[i % onda.length];
    const x = { data: fa(i), fcRiposo: 54 + o, tempPelle: +(33.6 + o * 0.1).toFixed(2), resp: +(14.5 + o * 0.3).toFixed(1), rmssd: 55 + Math.round(o * 3) };
    if (i === 1) { x.fcRiposo = 61; x.tempPelle = 34.4; } if (i === 0) { x.resp = 17.2; x.rmssd = 38; } malato.push(x); }
  const ader = {}; [1, 2, 3, 4].forEach(i => { ader[fa(i)] = { v: 'si' }; }); ader[fa(5)] = { v: 'no' }; ader[fa(9)] = { v: 'no' };
  const fsmem = makeTmsFS();
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'cris', nome: 'Cris', creato: '2026-01-01' }, { slug: 'bea', nome: 'Bea', creato: '2026-01-01' }, { slug: 'ada', nome: 'Ada', creato: '2026-01-01' }], active: 'ada' }));
  for (const s of ['ada', 'bea', 'cris']) { await fsmem.writeFile('TMS_Dati/' + s + '/storico.json', '[]'); await fsmem.writeFile('TMS_Dati/' + s + '/scheda.json', J({ settimanale: [], mensile: [] })); }
  await fsmem.writeFile('TMS_Dati/ada/scheda.json', J({ settimanale: [
    { giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 80, rest: '2:00' },
    { giorno: 'Giorno 1', esercizio: 'Panca piana con bilanciere', serie: 3, rip: 5, peso: 60, rest: '2:00' },
    { giorno: 'Giorno 2', esercizio: 'Stacco da terra', serie: 3, rip: 5, peso: 100, rest: '3:00' }], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/ada/corpo.json', J({ dati_utente: { nome: 'Ada', sesso: 'F', altezza: 165 }, storico_io: [],
    pesate: [{ id: 'p1', data: fa(10), ora: '07:00', peso: 60.4 }, { id: 'p2', data: fa(3), ora: '07:00', peso: 60.1 }] }));
  await fsmem.writeFile('TMS_Dati/ada/alimentazione.json', J({ bulk: [], mant: [], cut: [], aderenza: ader }));
  await fsmem.writeFile('TMS_Dati/bea/corpo.json', J({ dati_utente: { nome: 'Bea', sesso: 'F' }, storico_io: [], recupero: { notti: [], giorni: malato } }));
  await fsmem.writeFile('TMS_Dati/bea/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  await fsmem.writeFile('TMS_Dati/cris/corpo.json', J({ dati_utente: { nome: 'Cris' }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/cris/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document, E = s => w.eval(s); w.alert = () => {}; w.confirm = () => true;
  /* una seduta di questa settimana salvata nello Storico (Giorno 1) */
  E('(function(){ var x=isoWeek(new Date()); DOC.storico.push({scheda:schedaCode(x.anno,x.sett), seduta:"Giorno 1", esercizio:"Squat con bilanciere", serie:3, rip:5, peso:80}); })()');
  E('try{ localStorage.removeItem("tms-prof-ordine"); }catch(e){} showTab("profilo")'); await settle(100); await E('aggiornaSemafori(true)'); await settle(150);
  const ordine = () => [...d.querySelectorAll('#prof-elenco > .prof-item')].map(x => x.dataset.slug).join(',');
  const f = s => (d.getElementById('cr-f27-' + s) || {}).textContent || '';
  ok(ordine() === 'ada,bea,cris' && d.querySelector('[data-prof-ordine="nome"]').classList.contains('is-on'), 'Profilo: di serie ordinati per nome (Ada, Bea, Cris), col tasto «per nome» acceso');
  ok(/sedute 1\/2/.test(f('ada')) && /pesata 3 giorni fa/.test(f('ada')) && /dieta 4\/5/.test(f('ada')),
     'riga di Ada allargata: sedute 1/2 (Storico di questa settimana su 2 giorni di scheda), pesata 3 giorni fa, dieta 4/5 (ultimi 7 giorni) → ' + f('ada'));
  ok(/possibile malattia/.test(d.getElementById('cr-sum-bea').textContent) && !!d.querySelector('#cr-sum-bea .cr-voce[data-f27="recupero"]') && f('cris') === '',
     'Bea (non aperta): «possibile malattia» nel semaforo, cliccabile; Cris senza dati: niente seconda riga');
  /* «per chi seguire prima»: prima chi ha l'avviso di malattia */
  d.querySelector('[data-prof-ordine="priorita"]').click(); await settle(150);
  ok(ordine().startsWith('bea,') && d.querySelector('[data-prof-ordine="priorita"]').classList.contains('is-on') && E('localStorage.getItem("tms-prof-ordine")') === 'priorita',
     '«per chi seguire prima»: Bea (possibile malattia) in cima → ' + ordine());
  d.querySelector('[data-prof-ordine="nome"]').click(); await settle(150);
  ok(ordine() === 'ada,bea,cris', 'di nuovo «per nome»');
  /* le voci si cliccano: attivano il cliente e aprono il tab dove si agisce */
  d.querySelector('#cr-f27-ada .cr-voce[data-f27="misure"]').click(); await settle(300);
  ok(E('curTab') === 'corpo' && E('corpoVista()') === 'misure' && E('activeProfile') === 'ada', '«pesata» → Corpo › Misure');
  E('showTab("profilo")'); await settle(100); await E('aggiornaSemafori(true)'); await settle(150);
  d.querySelector('#cr-f27-ada .cr-voce[data-f27="alimentazione"]').click(); await settle(300);
  ok(E('curTab') === 'alimentazione', '«dieta» → Alimentazione');
  E('showTab("profilo")'); await settle(100); await E('aggiornaSemafori(true)'); await settle(150);
  d.querySelector('#cr-sum-bea .cr-voce[data-f27="recupero"]').click(); await settle(600);
  ok(E('activeProfile') === 'bea' && E('curTab') === 'corpo' && E('corpoVista()') === 'recupero' && !!d.getElementById('malattia-avviso'),
     '«possibile malattia» di Bea → si attiva Bea e si apre Corpo › Recupero con l\'avviso in cima');
  E('showTab("profilo")'); await settle(100); await E('aggiornaSemafori(true)'); await settle(150);
  d.querySelector('#cr-f27-ada .cr-voce[data-f27="allenamento"]').click(); await settle(600);
  ok(E('activeProfile') === 'ada' && E('curTab') === 'allenamento', '«sedute» → si torna ad Ada e si aprono i Pesi');
  ok(E('profOpen') === null, 'cliccare una voce non apre la tendina della riga');
  /* col telefono collegato: le sedute segnate «fatto» e l'ultimo arrivo */
  E('telStato().profili.ada={codice:"C", lid:"L", ultimoTelefono:"2026-12-01T18:03:00.000Z", ombra:{sedute:{"Giorno 1":{fatto:true}, "Giorno 2":{fatto:true}}}}');
  ok(JSON.parse(E('JSON.stringify(f27Dati("ada"))')).sedute.fonte === 'telefono' && /sedute <b>2\/2<\/b>/.test(E('f27Html({slug:"ada", f27:f27Dati("ada")})')) && /telefono <b>/.test(E('f27Html({slug:"ada", f27:f27Dati("ada")})')),
     'col telefono collegato: sedute segnate «fatto» sul telefono (2/2) e «telefono» con l\'ultimo arrivo');
  E('delete telStato().profili.ada');
  ok(!/f27|cr-voce|prof-ordine/.test(J([...fsmem._files.keys()].filter(k => /corpo|scheda|alimentazione/.test(k)).map(k => fsmem._files.get(k)))), 'niente si salva nei file dei clienti');
  ok(E('LANG="en"; var x=f27Html({slug:"ada", f27:f27Dati("ada")}); LANG="it"; x').includes('sessions'), 'EN: le voci in inglese');
  ok(errors.length === 0, 'F27: nessun errore' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T17g: C20 · forma e andature, tempo nelle zone (PC e telefono, stessi calcoli) ---');
{
  /* 02/12/2026, C20 dell'elenco di Marco (fatta in autonomia, valori da confermare). Scenario autosufficiente (gira anche in CI):
     date relative a oggi. Si salvano solo le prove scritte dal coach (data, tipo, metri, secondi) e l'interruttore del telefono. */
  const J = o => JSON.stringify(o), PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const fa = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return ymd(d); };
  /* 40 minuti di battito ogni 5 s con FC max 200: 10 min a 130 (Z2), 25 a 150 (Z3), 5 a 170 (Z4) → TRIMP di Edwards 115 */
  const FC = [].concat(Array(120).fill(130), Array(300).fill(150), Array(60).fill(170));
  const CARDIO = [
    { id: 'c1', data: fa(3), ora: '07:00:00', tipo: 'Corsa', variante: 'Pista', durata: 40, rpe: 6, distanza: 8, quota: '', fcMedia: 150, fcMax: '', fcPicco: 170, note: '', fc: FC, fcPasso: 5, parziali: [300, 290] },
    { data: fa(2), tipo: 'Bici', durata: 30, rpe: 4, distanza: '', quota: '', fcMedia: '', fcMax: '', note: '' },
    { id: 'raw1', data: fa(1), ora: '08:00:00', tipo: 'Corsa', durata: 20, rpe: 7, fcMax: '', note: 'registrata col telefono', disc: 'Corsa', variante: 'All’aperto', grezzo: 1, inizio: Date.now() - 864e5 }];
  const fsmem = makeTmsFS();
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'rino', nome: 'Rino', creato: '2026-01-01' }], active: 'rino' }));
  await fsmem.writeFile('TMS_Dati/rino/scheda.json', J({ settimanale: [], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/rino/storico.json', '[]');
  await fsmem.writeFile('TMS_Dati/rino/corpo.json', J({ dati_utente: { nome: 'Rino', sesso: 'M', altezza: 178, nascita: '1990-05-01', fcMax: 200,
    cardio_test: [{ id: 't1', data: fa(10), tipo: 'gara', m: 10000, sec: 2480 }] }, storico_io: [], cardio: CARDIO }));
  await fsmem.writeFile('TMS_Dati/rino/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true, dialoghiVeri: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document, E = s => w.eval(s);
  /* le formule, contro le tabelle di Daniels (VDOT 50: 10 km 41:21, maratona 3:10:49, soglia 4:15, intervalli 3:55 al km) e Cooper */
  ok(Math.abs(E('cfVdot(10000, 2480)') - 50.0) < 0.05 && Math.abs(E('cfPrevisione(50, 42195)') - (3 * 3600 + 10 * 60 + 49)) < 15 && Math.abs(E('cfPrevisione(50, 5000)') - (19 * 60 + 57)) < 3,
     'VDOT: 10 km in 41:20 → 50,0; previsioni a VDOT 50 come le tabelle di Daniels (maratona 3:10:49, 5 km 19:57, entro pochi secondi)');
  { const a = JSON.parse(E('JSON.stringify(cfAndature(50))'));
    ok(E('cfFmtPasso(' + a.T + ')') === '4:15' && E('cfFmtPasso(' + a.I + ')') === '3:55' && E('cfFmtPasso(' + a.M + ')') === '4:31' && a.E.length === 2 && a.E[0] < a.E[1] && a.R < a.I,
       'andature a VDOT 50: soglia 4:15, intervalli 3:55, maratona 4:31 al km; facile è un intervallo; ripetute più veloci degli intervalli'); }
  ok(Math.abs(E('cfCooper(2800)') - 51.31) < 0.01 && E('cfCooper(900)') === null && Math.abs(E('cfVdot(2800, 720)') - 43.9) < 0.05, 'Cooper: 2800 m → VO2max 51,3; VDOT degli stessi 12 minuti 43,9; fuori campo → niente');
  ok(E('cfLeggiTempo("45:12")') === 2712 && E('cfLeggiTempo("1:31:35")') === 5495 && E('cfLeggiTempo("45")') === 2700 && E('cfLeggiTempo("45.12")') === 2712 &&
     E('cfLeggiTempo("abc")') === null && E('cfLeggiTempo("45:70")') === null, 'tempo scritto: mm:ss, h:mm:ss, minuti, col punto; sbagliato → niente');
  ok(E('cfTestPulito({tipo:"gara", data:"2026-11-01", m:800, sec:150})') === null && E('cfTestPulito({tipo:"gara", data:"2026-11-01", m:10000, sec:60})') === null &&
     E('cfTestPulito({tipo:"x", data:"2026-11-01", m:10000, sec:2480})') === null && E('cfTestPulito({tipo:"cooper", data:"2026-11-01", m:2800, sec:5}).sec') === 720,
     'prove scartate: sotto 1,5 km, tempo impossibile, tipo sconosciuto; nel Cooper il tempo è sempre 12 minuti');
  /* tempo nelle zone */
  { const z = JSON.parse(E('JSON.stringify(cfZoneSeduta(DOC.cardio[0]))'));
    ok(z.trimp === 115 && Math.abs(z.min[1] - 10) < 1e-6 && Math.abs(z.min[2] - 25) < 1e-6 && Math.abs(z.min[3] - 5) < 1e-6 && z.min[0] === 0 && z.min[4] === 0,
       'zone: 10 min in Z2, 25 in Z3, 5 in Z4 (FC max 200) → TRIMP di Edwards 10×2 + 25×3 + 5×4 = 115');
    const W = JSON.parse(E('JSON.stringify(cfZoneSettimane(8))'));
    ok(W.reduce((a, x) => a + x.trimp, 0) === 115 && W.reduce((a, x) => a + x.n, 0) === 1, 'zone per settimana: solo l\'attività col battito conta (quella senza traccia no)'); }
  /* il pannello del Cardio */
  E('showTab("cardio")'); await settle(150);
  const pan = () => d.querySelector('#panel-cardio .pag__side').textContent.replace(/\s+/g, ' ');
  ok(/Forma e andature/.test(pan()) && /VO2max stimato \(VDOT\) ?50,0/.test(pan()) && /Soglia \(T\) ?4:15/.test(pan()) && /gara 10 km in 41:20/.test(pan()) && /Previsioni di gara/.test(pan()) && /Maratona ?3:10:/.test(pan()),
     'Cardio › pannello: «Forma e andature» con VO2max 50,0, le andature (soglia 4:15) e le previsioni nel riquadro che si apre');
  ok(/Nel telefono le andature sono nascoste/.test(pan()), 'pannello: dice che nel telefono le andature sono spente');
  ok(/Tempo nelle zone/.test(pan()) && /115 · 40′/.test(pan()) && /Col battito 1 attività su/.test(pan()) && d.querySelectorAll('#panel-cardio .lat-barra span[title^="Zona"]').length === 3,
     'pannello: «Tempo nelle zone» con TRIMP 115 e 40 minuti, la barra divisa nelle 3 zone toccate');
  { const b = d.querySelector('#panel-cardio [data-spieg="cardio-forma"]'); if (b) b.click(); await settle(30);
    ok(!!b && /VO2max, VDOT, andature e previsioni di gara/.test(d.getElementById('modal').textContent) && /Daniels/.test(d.getElementById('modal').textContent) && /Cooper KH \(1968\)/.test(d.getElementById('modal').textContent),
       '«?» di Forma e andature: la nota con formule e fonti (Daniels, Cooper)');
    const z = d.querySelector('#panel-cardio [data-spieg="cardio-zone"]'); if (z) z.click(); await settle(30);
    ok(!!z && /Edwards/.test(d.getElementById('modal').textContent) && /115/.test(d.getElementById('modal').textContent), '«?» del tempo nelle zone: la nota (Edwards, esempio 115)');
    E('closeModal()'); }
  /* «Test e gare»: si aggiunge un Cooper; si salvano solo data, tipo, metri e secondi */
  d.getElementById('cardio-test').click(); await settle(40);
  ok(/Test e gare/.test(d.getElementById('modal').textContent) && d.querySelectorAll('#modal [data-cftdel]').length === 1 && !!d.getElementById('cft-att'), 'finestra «Test e gare»: la prova scritta e il modulo, con «Da un’attività registrata»');
  { const sa = d.getElementById('cft-att'); sa.value = '0'; sa.onchange(); }
  ok(d.getElementById('cft-km').value === '8' && d.getElementById('cft-tempo').value === '40:00' && d.getElementById('cft-data').value === fa(3), 'da un’attività: data, 8 km e 40:00 nel modulo (da correggere a mano)');
  d.getElementById('cft-tempo').value = 'abc'; d.getElementById('cft-ok').click(); await settle(30);
  ok(!d.getElementById('dlg-bk').classList.contains('hidden') && /h:mm:ss/.test(d.getElementById('dlg').textContent) && E('cfTestList().length') === 1, 'tempo sbagliato: avviso, niente aggiunto');
  d.getElementById('dlg-ok').click(); await settle(20);
  d.getElementById('cft-tipo').value = 'cooper'; d.getElementById('cft-tipo').onchange(); d.getElementById('cft-m').value = '2800'; d.getElementById('cft-data').value = fa(1);
  d.getElementById('cft-ok').click(); await settle(500);
  ok(E('cfTestList().length') === 2 && E('cfTestUsato().tipo') === 'cooper' && d.querySelectorAll('#modal [data-cftdel]').length === 2, 'Cooper aggiunto: è la prova più recente, la finestra si riapre con due prove');
  { const co = JSON.parse(await fsmem.readFile('TMS_Dati/rino/corpo.json')), ct = co.dati_utente.cardio_test;
    ok(ct.length === 2 && ct.every(x => Object.keys(x).every(k => ['id', 'data', 'tipo', 'm', 'sec', 'nota'].includes(k))) && !/vdot|vo2max|andature|trimp/i.test(J(co)),
       'corpo.json: solo le prove scritte (data, tipo, metri, secondi); niente VO2max, VDOT, andature o TRIMP'); }
  ok(/VO2max \(Cooper\) ?51,3/.test(pan()) && /VDOT, base delle andature ?43,9/.test(pan()), 'pannello col Cooper: VO2max di Cooper 51,3 e VDOT 43,9, tutti e due');
  { const b = [...d.querySelectorAll('#modal [data-cftdel]')].find(x => x.dataset.cftdel !== 't1'); b.click(); await settle(30);
    ok(!d.getElementById('dlg-bk').classList.contains('hidden') && /Eliminare la prova/.test(d.getElementById('dlg').textContent), 'eliminare una prova chiede conferma');
    d.getElementById('dlg-si').click(); await settle(400);
    ok(E('cfTestList().length') === 1 && E('cfTestUsato().id') === 't1', 'confermato: resta la gara'); E('closeModal()'); }
  /* l'interruttore del telefono (Profilo › Modifica parametri) e la scheda per il telefono */
  ok(JSON.parse(E('JSON.stringify(costruisciSchedaJSON({}, false).corpo)')).andature === null, 'scheda per il telefono: senza interruttore nessuna prova');
  E('anagraficaModal()'); await settle(30);
  ok(d.getElementById('m-andtel').checked === false, 'Modifica parametri: «Mostra le andature di corsa» spento');
  d.getElementById('m-andtel').checked = true; d.getElementById('m-ok').click(); await settle(500);
  const corpoTel = JSON.parse(E('JSON.stringify(costruisciSchedaJSON({}, false).corpo)'));
  ok(E('DOC.dati_utente.andature_tel') === true && J(corpoTel.andature) === J({ data: fa(10), tipo: 'gara', m: 10000, sec: 2480 }), 'acceso: va al telefono la prova più recente (data, tipo, metri, secondi)');
  /* modificare una seduta del telefono col grezzo: i valori calcolati si vedono ma non si scrivono; i campi del telefono restano */
  { const ir = E('DOC.cardio.findIndex(function(x){ return x.id==="raw1"; })');
    E('sgAttacca(DOC.cardio[' + ir + '], {distanza:4.1, quota:12, fcMedia:140, fcPicco:160, fc:[120,140,160], fcPasso:5})');
    E('cardioModal(' + ir + ')'); await settle(30);
    ok(d.getElementById('c-dist').disabled === true && d.getElementById('c-fc').disabled === true && d.getElementById('c-dist').value === '4.1' && d.getElementById('c-rpe').disabled === false,
       'modulo di una seduta col grezzo: distanza e FC media si vedono ma non si scrivono');
    d.getElementById('c-rpe').value = '8'; d.getElementById('c-ok').click(); await settle(500);
    const co = JSON.parse(await fsmem.readFile('TMS_Dati/rino/corpo.json')), e = co.cardio.find(x => x.id === 'raw1') || {};
    ok(e.grezzo === 1 && e.inizio > 0 && e.variante === 'All’aperto' && e.disc === 'Corsa' && e.rpe === 8 && !('distanza' in e) && !('fcMedia' in e) && !('fc' in e) && !('fcPicco' in e),
       'salvata: RPE nuovo, restano grezzo, inizio, variante e disciplina; niente valori calcolati in corpo.json');
    ok(E('DOC.cardio[' + ir + '].distanza') === 4.1 && E('DOC.cardio[' + ir + '].fc.length') === 3, 'in memoria la seduta ha ancora i valori calcolati (non enumerabili)');
    E('cardioModal(0)'); await settle(30); d.getElementById('c-ok').click(); await settle(300);
    ok(E('DOC.cardio[0].variante') === 'Pista' && J(E('DOC.cardio[0].parziali')) === J([300, 290]) && E('DOC.cardio[0].fc.length') === 480, 'una seduta senza grezzo modificata tiene variante, parziali e traccia del battito'); }
  /* EN */
  ok(/Fitness and paces/.test(E('LANG="en"; var x=cfPannelloForma()+cfPannelloZone(); LANG="it"; x')) && /Threshold/.test(E('LANG="en"; var x=cfPannelloForma(); LANG="it"; x')) && /Time in zones/.test(E('LANG="en"; var x=cfPannelloZone(); LANG="it"; x')),
     'EN: «Fitness and paces», «Threshold», «Time in zones»');
  { const it = E('guidaCompleta()'), en = E('guidaCompletaEN()'), ai = E('guidaAITesto()');
    ok(/<b>Forma e andature<\/b>/.test(it) && /<b>tempo nelle zone<\/b>/.test(it) && /<b>Le tue andature<\/b>/.test(it) && /<b>Fitness and paces<\/b>/.test(en) && /<b>Your running paces<\/b>/.test(en) &&
       /dati_utente\.cardio_test/.test(ai) && /corpo\.andature/.test(ai) && /TRIMP di Edwards/.test(ai) && /si vedono ma non si scrivono/.test(ai),
       'guide IT/EN e guida per AI descrivono Forma e andature, il tempo nelle zone e le andature del telefono (C20, 02/12/2026)'); }
  const andPC = JSON.parse(E('JSON.stringify([35, 50, 62.3].map(function(v){ return cfAndature(v); }))')), vPC = E('cfVdot(10000, 2480)');
  ok(errors.length === 0, 'C20 sul PC: nessun errore' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();

  /* il telefono: le stesse formule; il riquadro solo con la corsa e solo se la prova arriva */
  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.1.51', modificabile: false, rpe: false, profilo: { slug: 'rino', nome: 'Rino' }, esportata: fa(0),
    corpo: Object.assign({ altezza: 178, sesso: 'M', eta: 36 }, corpoTel), riscaldamento: [], ultima: {}, video: {}, dieta: null,
    righe: [{ giorno: 'Lunedì', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 80, rest: '2:00', rir: null, test: false, note: '', video: '' }] };
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang', 'it'); win.localStorage.setItem('tms-scheda-corrente', J(scheda)); win.localStorage.setItem('tms-fc-disc', 'Corsa'); win.scrollTo = () => {};
      win.tmsBLE = { prepara: async () => ({ ok: true }), cerca: async () => {}, fermaRicerca: async () => {}, collega: async () => {}, scrivi: async () => {}, stacca: async () => {} }; } });
  await settle(300);
  const sw = sub.window, sd = sw.document;
  ok(J(JSON.parse(sw.eval('JSON.stringify([35, 50, 62.3].map(function(v){ return andAndature(v); }))'))) === J(andPC) && sw.eval('andProva().vdot') === vPC,
     'telefono: VDOT e andature identici a quelli del PC');
  sw.eval('fcApri()'); await settle(40);
  { const b = sd.getElementById('fc-and'), tx = b ? b.textContent.replace(/\s+/g, ' ') : '';
    ok(/Le tue andature/.test(tx) && /Soglia \(T\)4:15/.test(tx) && /Intervalli \(I\)3:55/.test(tx) && /VO2max stimato 50,0/.test(tx), 'Cardio › Corsa: «Le tue andature» (soglia 4:15, intervalli 3:55) e da quale prova vengono');
    b.querySelector('[data-info="cardio-forma"]').click(); await settle(20);
    ok(sd.getElementById('infov').style.display === 'flex' && /VO2max, VDOT, andature e previsioni di gara/.test(sd.getElementById('info-corpo').textContent), 'telefono: la «i» apre la stessa nota del PC'); sw.eval('infoChiudi()'); }
  sw.eval('FC.disc="Bici"; renderFc()');
  ok(sd.getElementById('fc-and').textContent === '', 'Cardio › Bici: niente andature di corsa');
  sw.eval('FC.disc="Corsa"; SCHEDA.corpo.andature=null; renderFc()');
  ok(sd.getElementById('fc-and').textContent === '', 'telefono: senza la prova (interruttore spento sul PC) niente riquadro');
  ok(['Le tue andature', 'Facile', 'Soglia', 'Intervalli', 'Ripetute', 'Dalla prova del', 'VO2max stimato'].every(k => typeof sw.eval('TT.en[' + J(k) + ']') === 'string'), 'telefono EN: le scritte delle andature hanno la traduzione');
  sub.window.close();
}

console.log('--- T17h: E26 · qualità degli alimenti e del piano (punteggio nutrizionale, NOVA, allergeni) ---');
{
  /* 02/12/2026, E26 dell'elenco di Marco. Scenario autosufficiente (gira anche in CI): si usa solo la banca dati incorporata.
     Niente si salva: lettere, gruppi NOVA e allergeni si ricalcolano dalla banca dati a ogni vista. */
  const J = o => JSON.stringify(o);
  const MELA = 'Mela, cruda', PANE = 'Pane bianco (ad es. baguette, pagnotta…)', OLIO = 'Olio d\'oliva', COLA = 'Bevanda gassata a base di cola zuccherata',
    SALM = 'Salmone selvatico, crudo', COMP = 'Salmone in salsa all\'acetosa, confezionato', RIC = 'Macedonia col pane di prova';
  const fsmem = makeTmsFS();
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'qn', nome: 'Qn', creato: '2026-01-01' }], active: 'qn' }));
  await fsmem.writeFile('TMS_Dati/qn/scheda.json', J({ settimanale: [], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/qn/storico.json', '[]');
  await fsmem.writeFile('TMS_Dati/qn/corpo.json', J({ dati_utente: { nome: 'Qn', sesso: 'F', altezza: 165, nascita: '1992-03-01', faseAlim: 'mant' }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/qn/alimentazione.json', J({ bulk: [], cut: [], mant: [
    { pasto: 'Colazione', alimento: PANE, grammi: 60 }, { pasto: 'Colazione', alimento: RIC, grammi: 200 }, { pasto: 'Pranzo', alimento: SALM, grammi: 150 },
    { pasto: 'Pranzo', alimento: OLIO, grammi: 10 }, { pasto: 'Pranzo', alimento: COMP, grammi: 100 }, { pasto: 'Spuntino', alimento: COLA, grammi: 330 }] }));
  await fsmem.writeFile('TMS_Dati/ricette.json', J([{ nome: RIC, porzioni: 1, ingredienti: [{ alimento: MELA, grammi: 150 }, { alimento: PANE, grammi: 50 }] }]));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true, dialoghiVeri: true });
  await settleConnect(dom, fsmem); await settle(300);
  const w = dom.window, d = w.document, E = s => w.eval(s);
  const P = n => JSON.parse(E('JSON.stringify(qnPunteggio(foodLookup(' + J(n) + ')))'));
  /* lettere note, calcolate a mano sulle tabelle del 2022–2023 */
  { const pane = P(PANE), olio = P(OLIO), acqua = P('Acqua minerale (alimento medio)'), mela = P(MELA), cola = P(COLA), burro = P('Burro da cucina');
    ok(pane.lettera === 'C' && pane.punteggio === 6 && pane.A === 9 && pane.C === 3 && pane.k === 'generale',
       'pane bianco: energia 3 + sale 6 = 9 sfavorevoli, sotto 11 le proteine contano (3) → 6 punti, C');
    ok(olio.lettera === 'B' && olio.punteggio === -1 && olio.k === 'grassi' && olio.A === 4 && olio.C === 5,
       'olio d\'oliva: algoritmo dei grassi (energia dai saturi 3 + saturi sui grassi 1), oliva come frutta 5 → −1, B');
    ok(acqua.lettera === 'A' && acqua.k === 'acqua' && mela.lettera === 'A' && cola.lettera === 'E' && cola.k === 'bevande' && burro.lettera === 'E' && burro.k === 'grassi',
       'acqua A (l\'unica bevanda in A), mela A, cola zuccherata E (algoritmo delle bevande), burro E (algoritmo dei grassi)'); }
  ok(E('qnPunteggio(FOODBYNAME["Birra, lager"]).esc') === 'alcol' && E('qnPunteggio(FOODBYNAME["Birra, analcolica"]).lettera') === 'C' && E('qnLettera(FOODBYNAME["Birra, lager"])') === null,
     'alcolici esclusi (niente lettera); la birra analcolica si calcola come bevanda');
  ok(E('qnPunteggio(FOODBYNAME["Bevanda gassata a base di cola edulcorata"]).lettera') === 'C' && E('qnPunteggio(FOODBYNAME["Bevanda gassata a base di cola edulcorata"]).manca.indexOf("saturi")') >= 0,
     'cola edulcorata: 4 punti per l\'edulcorante; i saturi non riportati contano 0 perché con 0 kcal non ci possono essere grassi');
  /* NOVA */
  ok(E('qnNova(FOODBYNAME[' + J(MELA) + ']).g') === 1 && E('qnNova(FOODBYNAME[' + J(OLIO) + ']).g') === 2 && E('qnNova(FOODBYNAME[' + J(PANE) + ']).g') === 3 && E('qnNova(FOODBYNAME[' + J(COLA) + ']).g') === 4,
     'NOVA: mela 1, olio 2, pane 3, cola 4');
  /* allergeni dal nome, senza i falsi del passato */
  const AL = n => JSON.parse(E('JSON.stringify(qnAllergeni(FOODBYNAME[' + J(n) + ']))'));
  ok(J(AL(PANE).k) === J(['glutine']) && J(AL(SALM).k) === J(['pesce']) && J(AL('Burro da cucina').k) === J(['latte']) && AL('Mandorle').k.indexOf('frutta a guscio') >= 0,
     'allergeni: pane → glutine, salmone → pesce, burro → latte, mandorle → frutta a guscio');
  ok(AL('Bevanda gassata a base di cola edulcorata').k.length === 0 && AL('Albicocca, snocciolata, cruda').k.length === 0 && AL(COMP).incerto === true && AL(SALM).incerto === false,
     'allergeni: «edulcorata» non è un\'orata, «snocciolata» non è frutta a guscio; il piatto composto è «da controllare»');
  /* ricetta personale: frutta, verdura e legumi = media pesata degli ingredienti; NOVA = il gruppo più alto; allergeni = unione */
  { const r = P(RIC), fvl = (r.voci || []).find(x => x[0] === 'frutta, verdura e legumi') || [];
    ok(!!r.lettera && fvl[1] === 75 && fvl[3] === -2 && J(E('JSON.stringify(qnNova(foodLookup(' + J(RIC) + ')))')) === J(J({ g: 3, ricetta: true })) && J(AL_R()) === J(['glutine']),
       'ricetta personale (mela 150 g + pane 50 g): frutta 75 % → 2 punti favorevoli; NOVA 3 dal pane; glutine → ' + J(r)); }
  function AL_R(){ return JSON.parse(E('JSON.stringify(qnAllergeni(foodLookup(' + J(RIC) + ')).k)')); }
  ok(E('qnPunteggio(ricettaAlimento({nome:"x", ingredienti:[{alimento:' + J(MELA) + ', grammi:100},{alimento:' + J(OLIO) + ', grammi:100}]})).voci.filter(function(v){ return v[0]==="frutta, verdura e legumi"; })[0][1]') === 50,
     'nelle ricette l\'olio non conta come frutta (aggiornamento 2022): mela 100 g + olio 100 g → 50 %');
  /* il pannello laterale */
  E('showTab("alimentazione")'); await settle(30);
  { const q = d.querySelector('#alim-side #alim-qualita'), tx = q ? q.textContent.replace(/\s+/g, ' ') : '';
    const Q = JSON.parse(E('JSON.stringify(qnPiano(DOC.alimentazione.mant))')), up = Math.round(Q.nova[4] / Q.kcal * 100);
    const kc = E('DOC.alimentazione.mant.reduce(function(s,r){ return s+foodVal(r.alimento, r.grammi, "kcal"); }, 0)');
    ok(q && /Qualità del piano/.test(tx) && q.querySelectorAll('.lat-barra').length === 2 && new RegExp('ultra-processati ' + up + ' %').test(tx) && Math.abs(Q.kcal - kc) < 1e-6,
       'pannello «Qualità del piano»: due barre dell\'energia (lettere e NOVA), ultra-processati ' + up + ' % delle kcal del piano → ' + tx.slice(0, 160));
    ok(/glutine/.test(tx) && /pesce/.test(tx) && /da controllare: 1 alimento composto/.test(tx) && Math.abs(Object.values(Q.lett).reduce((s, x) => s + x, 0) - Q.kcal) < 1e-6,
       'pannello: allergeni del piano (glutine, pesce) e il piatto composto da controllare; le lettere coprono tutta l\'energia');
    ok(Math.abs(Q.nova[1] + Q.nova[2] + Q.nova[3] + Q.nova[4] + Q.nova[0] - Q.kcal) < 1e-6 && Q.nova[1] > 0, 'NOVA nel piano: la ricetta divide la sua energia fra gli ingredienti (la mela in NOVA 1)');
    q.querySelector('[data-spieg="qualita"]').click(); await settle(30);
    ok(/Qualità: punteggio nutrizionale, NOVA e allergeni/.test(d.getElementById('modal').textContent) && /Regolamento \(UE\) n\. 1169\/2011/.test(d.getElementById('modal').textContent),
       'il «?» apre la nota con metodo e fonti'); E('closeModal()'); }
  /* dettaglio della riga e selettore */
  { const h = E('foodDetail(' + J(OLIO) + ', 10)');
    ok(/class="qn-det"/.test(h) && /qn-B/.test(h) && /favorevoli 5/.test(h) && /NOVA 2/.test(h) && /algoritmo di grassi/.test(h), 'dettaglio della riga: lettera, punti voce per voce, algoritmo, NOVA'); }
  E('openFoodPicker("mant", 0); fpFilter="olio d\'oliva"; renderFoodPicker()'); await settle(20);
  { const r = [...d.querySelectorAll('#modal tr.fp-row')].find(x => x.dataset.nome === OLIO);
    ok(r && r.querySelector('.pill.qn-l.qn-B') && /punteggio nutrizionale B/.test(r.querySelector('.pill.qn-l').getAttribute('title')), 'selettore: la lettera accanto al nome, col punteggio nel suggerimento'); }
  E('fpFilter="cola zuccherata"; renderFoodPicker()'); await settle(20);
  ok(!!d.querySelector('#modal tr.fp-row .pill.qn-n4'), 'selettore: «NOVA 4» sugli ultra-processati'); E('closeModal()');
  /* niente si salva */
  ok(!/qn|NOVA|lettera/.test(fsmem._files.get('TMS_Dati/qn/alimentazione.json') || ''), 'regola dei dati grezzi: nel file del piano nessun punteggio');
  /* inglese: le scritte nuove hanno la traduzione */
  { const K = ['Punteggio nutrizionale', 'punteggio nutrizionale', 'Allergeni possibili', 'Qualità del piano', 'ultra-processati', 'da controllare', 'sfavorevoli', 'favorevoli',
      'nessuno riconosciuto dal nome', 'alimento composto: controlla la ricetta o l’etichetta', 'non noti, contati 0'];
    const man = E('[].concat(QN_ALLERGENI, [1,2,3,4].map(function(k){ return QN_NOVA_NOMI[k]; }), Object.keys(QN_ESCLUSI).map(function(k){ return QN_ESCLUSI[k]; }),'
      + '["energia","energia dai saturi","zuccheri","saturi","saturi sui grassi","sale","edulcoranti","proteine","fibre","frutta, verdura e legumi"]).concat(' + J(K) + ').filter(function(k){ return typeof EN[k]!=="string"; }).join(" | ")');
    ok(man === '' && E('!!(SPIEG.qualita && SPIEG_EN.qualita && SPIEG.qualita.b.length===5)'), 'EN: allergeni, gruppi NOVA, voci, esclusioni e scritte del pannello tradotti; nota in IT ed EN' + (man ? ' → mancano: ' + man : '')); }
  { const it = E('guidaCompleta()'), en = E('guidaCompletaEN()'), ai = E('guidaAITesto()');
    ok(/<b>Qualità\.<\/b>/.test(it) && /<b>Quality\.<\/b>/.test(en) && /11e-qualita\.js/.test(ai) && /NOVA 1-4/.test(ai), 'guide IT/EN e guida per AI descrivono la qualità (E26)'); }
  ok(errors.length === 0, 'E26: nessun errore' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T18: progressione suggerita (A1): regole, finestra «Prossima settimana», applica ---');
{
  /* 30/11/2026, A1 dell'elenco di Marco (Doc/coordinamento/PIANO_MIGLIORIE_UI.md): «Dalla scorsa» apre la finestra
     con le proposte; diventa scheda solo ciò che il personal applica. Scenario autosufficiente (gira anche in CI). */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  const ES = (nome, macro, prim, attr) => ({ nome, macro, gruppo: macro, tipo: 'Multi-articolare', fattore: 1, muscoli_primari: prim, muscoli_secondari: [], target: prim.join(', '), attrezzatura: attr });
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'pia', nome: 'Pia', creato: '2026-01-01' }], active: 'pia' }));
  await fsmem.writeFile('TMS_Dati/esercizi.json', J([ES('Panca piana con bilanciere', 'Petto', ['pettorali'], 'bilanciere'),
    ES('Squat con bilanciere', 'Gambe', ['quadricipiti'], 'bilanciere'), ES('Curl con manubri', 'Braccia', ['bicipiti'], 'manubri'),
    ES('Rematore con bilanciere', 'Schiena', ['dorsali'], 'bilanciere')]));
  await fsmem.writeFile('TMS_Dati/pia/scheda.json', J({ settimanale: [
      { giorno: 'Giorno 1', esercizio: 'Panca piana con bilanciere', note: '', serie: 3, rip: 10, peso: 60, rir: 2, rest: '2:00' },
      { giorno: 'Giorno 1', esercizio: 'Curl con manubri', note: '', serie: 3, rip: 12, peso: 14, rest: '1:00' },
      { giorno: 'Giorno 2', esercizio: 'Squat con bilanciere', note: '', serie: 1, rip: 5, peso: 100, rir: 4, rest: '3:00' },
      { giorno: 'Giorno 2', esercizio: 'Squat con bilanciere', note: '', serie: 2, rip: 5, peso: 90, rir: 3, rest: '3:00' },
      { giorno: 'Giorno 2', esercizio: 'Squat con bilanciere', note: 'test', serie: 1, rip: 1, peso: 130, test: true },
      { giorno: 'Giorno 2', esercizio: 'Rematore con bilanciere', note: '', serie: 3, rip: 8, peso: 70, rir: 2 }],
    mensile: [], riscaldamento: {}, setAttivo: 'Palestra', setsOrdine: ['Palestra'], setsSalvati: {} }));
  await fsmem.writeFile('TMS_Dati/pia/storico.json', J([]));
  await fsmem.writeFile('TMS_Dati/pia/corpo.json', J({ dati_utente: { sesso: 'F', nascita: '1990-01-01', peso: 62, altezza: 168 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/pia/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document; const avvisi = []; w.alert = x => { avvisi.push(String(x)); }; w.confirm = () => true;
  const E = s => w.eval(s), P = (par, ult, n, corpo) => JSON.parse(E('JSON.stringify(progProponi(' + J(par) + ',' + J(ult) + ',' + n + ',' + (corpo || 0) + '))'));
  const D = { regola: 'doppia', min: 8, max: 10, passo: 2.5, rirObi: 2 };

  /* le regole (funzione pura) */
  { let r = P(D, [{ peso: 60, rip: 10, rir: 2 }, { peso: 60, rip: 11, rir: 1 }], 2);
    ok(r.caso === 'su' && r.righe.every(x => x.peso === 62.5 && x.rip === 8) && r.righe[1].rir === 1, 'doppia: tutte le righe a fascia piena → + aumento e si riparte dal minimo (RIR copiato)');
    r = P(D, [{ peso: 60, rip: 10 }, { peso: 60, rip: 9 }], 2);
    ok(r.caso === 'rip' && r.righe[0].peso === 60 && r.righe[0].rip === 10 && r.righe[1].rip === 10, 'doppia: non ancora tutte a 10 → stesso carico, una ripetizione in più (mai oltre la fascia)');
    r = P(D, [{ peso: 60, rip: 9 }, { peso: 60, rip: 5 }], 2);
    ok(r.caso === 'sotto' && r.righe[0].rip === 10 && r.righe[1].rip === 6 && r.righe[1].peso === 60, 'doppia: una serie sotto la fascia (calata per la fatica) cresce di una ripetizione, senza saltare al minimo');
    r = P(Object.assign({}, D, { passo: 0 }), [{ peso: 0, rip: 12 }], 1);
    ok(r.caso === 'piena' && r.righe[0].peso === 0 && r.righe[0].rip === 12, 'doppia senza aumento in kg: a fascia piena resta tutto com\'è');
    r = P({ regola: 'doppia', min: 5, max: 5, passo: 2.5, rirObi: 2 }, [{ peso: 100, rip: 5 }], 1);
    ok(r.caso === 'su' && r.righe[0].peso === 102.5 && r.righe[0].rip === 5, 'doppia con min = max: progressione lineare');
    r = P({ regola: 'rir', min: 5, max: 7, passo: 2.5, rirObi: 2 }, [{ peso: 100, rip: 5, rir: 4 }], 1);
    ok(r.caso === 'rir' && r.righe[0].peso === 105 && r.righe[0].rip === 5 && r.righe[0].rir === 2 && r.dv === 5, 'dal RIR: 100 × 5 a RIR 4, obiettivo 2 (Epley) → 105 kg, come nella nota');
    r = P({ regola: 'rir', min: 5, max: 7, passo: 2.5, rirObi: 0 }, [{ peso: 100, rip: 5, rir: 9 }], 1);
    ok(r.righe[0].peso === 110, 'dal RIR: variazione limitata al 10 %');
    r = P({ regola: 'rir', min: 5, max: 7, passo: 2.5, rirObi: 3 }, [{ peso: 100, rip: 5, rir: 1 }], 1);
    ok(r.righe[0].peso === 95 && r.dv === -5, 'dal RIR: RIR sotto l\'obiettivo → carico più basso');
    r = P({ regola: 'rir', min: 5, max: 7, passo: 2.5, rirObi: 2 }, [{ peso: 100, rip: 5, rir: null }], 1);
    ok(r.caso === 'senza-rir' && r.righe[0].peso === 100, 'dal RIR: senza RIR registrato resta il carico');
    r = P({ regola: 'rir', min: 5, max: 7, passo: 0, rirObi: 2 }, [{ peso: 0, rip: 10, rir: 6 }], 1);
    ok(r.caso === 'rir-rip' && r.righe[0].rip === 12 && r.righe[0].peso === 0, 'dal RIR senza aumento in kg: cambiano le ripetizioni, al massimo ±2');
    r = P({ regola: 'rir', min: 5, max: 7, passo: 2.5, rirObi: 2 }, [{ peso: 0, rip: 8, rir: 4 }], 1, 80);
    ok(r.righe[0].peso === 5, 'dal RIR a corpo libero: il calcolo usa corpo + zavorra e cambia la zavorra');
    r = P(Object.assign({}, D, { regola: 'uguale' }), [{ peso: 60, rip: 9, rir: 1 }], 2);
    ok(r.caso === 'uguale' && r.righe[0].peso === 60 && r.righe[0].rip === 9 && r.righe[0].rir === 1 && r.righe[1] === null, 'come l\'ultima volta: valori copiati; la riga in più resta com\'è');
    ok(P(Object.assign({}, D, { regola: 'tieni' }), [{ peso: 60, rip: 9 }], 1).righe[0] === null && P(D, [], 2).caso === 'nessuno', 'lascia com\'è e nessun dato: nessuna riga cambia');
    ok(E('progPassoDi("Panca piana con bilanciere")') === 2.5 && E('progPassoDi("Curl con manubri")') === 1, 'aumento di serie dall\'attrezzatura (bilanciere 2,5; manubri col set di serie, salto minimo 1 kg)');
    ok(E('JSON.stringify(progParNorm({regola:"x",min:12,max:9,passo:-1},{regola:"doppia",min:8,max:10,passo:2.5,rirObi:2}))') === J({ regola: 'doppia', min: 12, max: 12, passo: 2.5, rirObi: 2, scSerie: 50, scKg: 10 }),
       'parametri sporchi: regola sconosciuta, massimo sotto il minimo e aumento negativo si sistemano'); }

  /* il pulsante si chiama «Progressioni» e il clic apre SOLO la scelta (Marco, 30/11) */
  E('showTab("allenamento")'); await settle(200);
  const M = () => d.getElementById('modal'), blk = k => [...M().querySelectorAll('tbody[data-pr-blk]')].find(x => x.dataset.prBlk === k);
  const scheda0 = E('JSON.stringify(schedaRows())');
  ok(/Progressioni/.test(d.getElementById('btn-prefill').textContent) && !/Dalla scorsa/.test(d.getElementById('panel-allenamento').textContent), 'il pulsante dei Pesi si chiama «Progressioni»');
  d.getElementById('btn-prefill').click(); await settle(80);
  ok(M().querySelector('h3').textContent === 'Progressioni' && M().querySelectorAll('input[name="prog-scelta"]').length === 4 && !M().querySelector('tbody[data-pr-blk]')
     && M().querySelector('input[name="prog-scelta"]:checked').value === 'doppia' && M().querySelector('input[name="prog-scelta"][value="scarico"]'),
     'primo passo: solo la scelta della progressione (senza regole salvate: quattro scelte con la settimana di scarico, doppia di serie), nessun dato');
  /* senza storico: lo dice nella finestra, dopo «Avanti» */
  d.getElementById('prog-avanti').click(); await settle(50);
  ok(/Nello Storico non c’è ancora/.test(M().textContent) && !d.getElementById('modal-bk').classList.contains('hidden') && avvisi.length === 0, 'senza storico: il messaggio resta nella finestra della scelta, niente avvisi sopra');
  d.getElementById('prog-no').click(); await settle(30);

  /* storico: la settimana scorsa (rematore: 6 settimane fa) */
  const cur = E('(function(){var x=isoWeek(new Date());return schedaCode(x.anno,x.sett);})()');
  const prev = E('weekPrev(' + cur + ')'); let vecchia = prev; for (let i = 0; i < 5; i++) vecchia = E('weekPrev(' + vecchia + ')');
  const S = (scheda, esercizio, seduta, serie, rip, peso, rir, test) => ({ scheda, esercizio, seduta, test: !!test, serie, rip, peso, rest: '', rir, set: 'Palestra' });
  E('DOC.storico=' + J([S(prev, 'Panca piana con bilanciere', 1, 3, 10, 60, 2), S(prev, 'Curl con manubri', 1, 3, 12, 14, 1),
    S(prev, 'Squat con bilanciere', 1, 1, 5, 100, 4), S(prev, 'Squat con bilanciere', 1, 2, 5, 90, 3), S(prev, 'Squat con bilanciere', 1, 1, 1, 130, null, true),
    S(vecchia, 'Rematore con bilanciere', 1, 3, 8, 70, 2)]) + '; DOC.scheda.progressione={"Squat con bilanciere":{regola:"rir",min:5,max:5,passo:2.5,rirObi:2}}; renderAllenamento();');
  await settle(80);
  d.getElementById('btn-prefill').click(); await settle(80);
  const pan = 'Panca piana con bilanciere|1', sq = 'Squat con bilanciere|1', rem = 'Rematore con bilanciere|1';
  ok(M().querySelectorAll('input[name="prog-scelta"]').length === 5 && M().querySelector('input[name="prog-scelta"]:checked').value === 'propria' && !M().querySelector('tbody[data-pr-blk]'),
     'con regole salvate la prima scelta è «Ognuno con la sua regola»; ancora nessuna proposta');
  d.getElementById('prog-avanti').click(); await settle(80);
  ok(!d.getElementById('modal-bk').classList.contains('hidden') && M().querySelector('h3').textContent === 'Progressioni · Prossima settimana' && M().querySelectorAll('tbody[data-pr-blk]').length === 4,
     '«Avanti» porta alle proposte, un blocco per esercizio (il test ★ resta fuori)');
  ok(M().querySelectorAll('tr.day-sep').length === 2 && M().querySelector('[data-spieg="progressione-proposta"]'), 'esercizi divisi per giorno, con la nota «?»');
  ok(blk(pan).querySelector('[data-pr-kg="0"]').value === '60' && blk(pan).querySelector('[data-pr-rip="0"]').value === '11' && /una ripetizione in più/.test(blk(pan).textContent),
     'di serie: doppia progressione con la fascia che parte dalle ripetizioni fatte (10–12) → 60 kg × 11, col perché');
  ok(blk(sq).querySelectorAll('[data-pr-kg]').length === 2 && blk(sq).querySelector('[data-pr-kg="0"]').value === '105' && blk(sq).querySelector('[data-pr-kg="1"]').value === '92.5',
     'regola salvata per lo squat (dal RIR): due righe accoppiate per posizione → 105 e 92,5 kg');
  ok(blk(sq).querySelector('[data-pr-reg]').value === 'rir' && blk(sq).querySelector('[data-pr-par="rirObi"]'), 'la regola salvata è già scelta, coi suoi parametri');
  ok(!blk(rem).querySelector('[data-pr-ap]').checked && /settimane fa/.test(blk(rem).textContent), 'dati di 6 settimane fa: non spuntato di serie, con l\'avviso nel perché');
  ok(d.getElementById('prog-ok').textContent === 'Applica (3)', 'il pulsante Applica conta gli esercizi spuntati');
  ok(blk(pan).querySelector('.carico-led') !== null, 'accanto ai kg proposti c\'è il pallino del carico');

  /* parametri: fascia 8–10 → fascia piena, + 2,5 kg */
  { const mn = blk(pan).querySelector('[data-pr-par="min"]'); mn.value = '8'; mn.dispatchEvent(new w.Event('change'));
    const mx = blk(pan).querySelector('[data-pr-par="max"]'); mx.value = '10'; mx.dispatchEvent(new w.Event('change')); await settle(20); }
  ok(blk(pan).querySelector('[data-pr-kg="0"]').value === '62.5' && blk(pan).querySelector('[data-pr-rip="0"]').value === '8' && /\+2,5 kg/.test(blk(pan).textContent),
     'cambiando la fascia la proposta si ricalcola: 62,5 kg × 8');
  /* correzione a mano della seconda riga dello squat */
  { const k = blk(sq).querySelector('[data-pr-kg="1"]'); k.value = '95'; k.dispatchEvent(new w.Event('input')); }
  /* la nota «?» e il ritorno: la correzione resta */
  M().querySelector('[data-spieg="progressione-proposta"]').click(); await settle(30);
  ok(/Progressione suggerita/.test(M().textContent) && /Zourdos/.test(M().textContent) && d.getElementById('spieg-ok'), 'la nota si apre con le fonti');
  d.getElementById('spieg-ok').click(); await settle(30);
  ok(M().querySelector('h3').textContent === 'Progressioni · Prossima settimana' && blk(sq).querySelector('[data-pr-kg="1"]').value === '95' && blk(pan).querySelector('[data-pr-kg="0"]').value === '62.5',
     'tornando dalla nota la finestra riappare con le scelte e le correzioni');
  ok(E('JSON.stringify(schedaRows())') === scheda0, 'fino ad «Applica» la scheda non cambia (scelta, proposte, correzioni, nota)');
  /* curl: «lascia com'è» */
  { const s = blk('Curl con manubri|1').querySelector('[data-pr-reg]'); s.value = 'tieni'; s.dispatchEvent(new w.Event('change')); await settle(20); }
  ok(!blk('Curl con manubri|1').querySelector('[data-pr-ap]').checked && /resta/.test(blk('Curl con manubri|1').textContent) && d.getElementById('prog-ok').textContent === 'Applica (2)',
     '«Lascia com\'è» toglie la spunta e mostra la riga com\'è');
  d.getElementById('prog-ok').click(); await settle(80);
  const R = i => E('JSON.stringify(schedaRows()[' + i + '])'), r0 = JSON.parse(R(0)), r1 = JSON.parse(R(1)), r2 = JSON.parse(R(2)), r3 = JSON.parse(R(3)), r4 = JSON.parse(R(4)), r5 = JSON.parse(R(5));
  ok(d.getElementById('modal-bk').classList.contains('hidden') && r0.peso === 62.5 && r0.rip === 8 && r0.serie === 3, 'Applica: la panca diventa 3 × 8 @ 62,5 (le serie restano quelle della scheda)');
  ok(r2.peso === 105 && r2.rip === 5 && r2.rir === 2 && r3.peso === 95 && r3.rir === 2, 'Applica: lo squat prende 105 e la correzione a mano (95), col RIR obiettivo');
  ok(r1.peso === 14 && r1.rip === 12 && r4.peso === 130 && r4.test === true && r5.peso === 70, 'non toccati: l\'esercizio lasciato com\'è, il test ★ e quello non spuntato');
  ok(E('JSON.stringify(DOC.scheda.progressione["Panca piana con bilanciere"])') === J({ regola: 'doppia', min: 8, max: 10, passo: 2.5, rirObi: 2 })
     && E('DOC.scheda.progressione["Curl con manubri"].regola') === 'tieni' && E('DOC.scheda.progressione["Rematore con bilanciere"]') === undefined,
     'si salvano le scelte del personal per gli esercizi spuntati o lasciati com\'è, non le proposte');
  await settle(500);
  ok(JSON.parse(await fsmem.readFile('TMS_Dati/pia/scheda.json')).progressione['Squat con bilanciere'].regola === 'rir', 'le regole arrivano su scheda.json');
  ok(E('JSON.stringify(tsFoto(DOC.scheda).progressione["Panca piana con bilanciere"])') === J({ regola: 'doppia', min: 8, max: 10, passo: 2.5, rirObi: 2 })
     && E('(function(){var o={}; tsCarica(o,{settimanale:[]}); return o.progressione===undefined;})()'), 'le regole viaggiano col Training Set');
  /* la settimana dopo: si riapre con la regola salvata */
  d.getElementById('btn-prefill').click(); await settle(80); d.getElementById('prog-avanti').click(); await settle(80);
  ok(blk(pan).querySelector('[data-pr-par="min"]').value === '8' && blk(pan).querySelector('[data-pr-par="max"]').value === '10', 'riaprendo, la fascia scelta è ricordata');
  /* una regola per tutti, scelta nel primo passo («Indietro» ci torna) */
  d.getElementById('prog-indietro').click(); await settle(50);
  ok(M().querySelector('h3').textContent === 'Progressioni' && !M().querySelector('tbody[data-pr-blk]'), '«Indietro» torna alla scelta');
  { const r = M().querySelector('input[name="prog-scelta"][value="uguale"]'); r.checked = true; r.dispatchEvent(new w.Event('change')); }
  d.getElementById('prog-avanti').click(); await settle(80);
  ok([...M().querySelectorAll('[data-pr-reg]')].every(s => s.value === 'uguale') && blk(pan).querySelector('[data-pr-kg="0"]').value === '60', 'una regola scelta nel primo passo vale per ogni esercizio');
  d.getElementById('prog-no').click(); await settle(30);
  ok(d.getElementById('modal-bk').classList.contains('hidden') && JSON.parse(R(0)).peso === 62.5, 'Annulla chiude senza cambiare nulla');
  /* in inglese */
  E('LANG="en"'); d.getElementById('btn-prefill').click(); await settle(80);
  ok(M().querySelector('h3').textContent === 'Progressions' && /Each with its own rule/.test(M().textContent) && /Double progression/.test(M().textContent), 'in inglese: «Progressions» e le scelte tradotte');
  d.getElementById('prog-avanti').click(); await settle(80);
  ok(M().querySelector('h3').textContent === 'Progressions · Next week' && /Why/.test(M().textContent) && /Back/.test(d.getElementById('prog-indietro').textContent), 'in inglese: proposte, colonne e «Back» tradotti');
  d.getElementById('prog-no').click(); E('LANG="it"'); await settle(30);
  /* «Colonne»: ogni casella accanto al suo nome, in riga (prima la casella stava sopra il nome) */
  d.getElementById('btn-colonne').click(); await settle(40);
  { const lab = [...M().querySelectorAll('label')].filter(l => l.querySelector('[data-col]'));
    ok(lab.length === 5 && lab.every(l => l.classList.contains('col-scelta') && !l.classList.contains('field') && l.firstElementChild.matches('input[type=checkbox]')),
       '«Colonne»: righe con la casella a sinistra e il nome accanto (senza la classe dei campi in colonna)');
    const ch = M().querySelector('[data-col="note"]'); ch.checked = false; ch.dispatchEvent(new w.Event('change')); await settle(40);
    ok(d.querySelector('#panel-allenamento table').classList.contains('hide-note') && M().querySelector('[data-col="note"]') && !M().querySelector('[data-col="note"]').checked,
       '«Colonne»: togliendo una spunta la tabella sotto cambia subito e la scelta resta aperta');
    M().querySelector('#col-tutte').click(); await settle(40); E('closeModal()'); }
  ok(E('!!(SPIEG["progressione-proposta"] && SPIEG_EN["progressione-proposta"])'), 'la nota c\'è in italiano e in inglese');
  ok(errors.length === 0, 'progressione: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T19: stato del carico e settimana di scarico (A3) ---');
{
  /* 30/11/2026, A3 dell'elenco di Marco (Doc/coordinamento/PIANO_MIGLIORIE_UI.md): riquadro «Stato del carico» nei Pesi,
     regola «Scarico» nella finestra di Progressioni, casella in «Salva nello Storico», scheda che torna com'era.
     Scenario autosufficiente (gira anche in CI). */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  const ES = (nome, macro, prim, attr) => ({ nome, macro, gruppo: macro, tipo: 'Multi-articolare', fattore: 1, muscoli_primari: prim, muscoli_secondari: [], target: prim.join(', '), attrezzatura: attr });
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'leo', nome: 'Leo', creato: '2026-01-01' }], active: 'leo' }));
  await fsmem.writeFile('TMS_Dati/esercizi.json', J([ES('Panca piana con bilanciere', 'Petto', ['pettorali'], 'bilanciere'),
    ES('Squat con bilanciere', 'Gambe', ['quadricipiti'], 'bilanciere'), ES('Curl con manubri', 'Braccia', ['bicipiti'], 'manubri')]));
  const scheda0 = [
    { giorno: 'Giorno 1', esercizio: 'Panca piana con bilanciere', note: '', serie: 4, rip: 8, peso: 80, rir: 2, rest: '2:00' },
    { giorno: 'Giorno 1', esercizio: 'Curl con manubri', note: '', serie: 3, rip: 12, peso: 14, rest: '1:00' },
    { giorno: 'Giorno 2', esercizio: 'Squat con bilanciere', note: '', serie: 1, rip: 5, peso: 100, rest: '3:00' },
    { giorno: 'Giorno 2', esercizio: 'Squat con bilanciere', note: '', serie: 1, rip: 5, peso: 110, rest: '3:00' },
    { giorno: 'Giorno 2', esercizio: 'Squat con bilanciere', note: '', serie: 1, rip: 5, peso: 120, rest: '3:00' }];
  await fsmem.writeFile('TMS_Dati/leo/scheda.json', J({ settimanale: scheda0, mensile: [], riscaldamento: {}, setAttivo: 'Palestra', setsOrdine: ['Palestra'], setsSalvati: {} }));
  await fsmem.writeFile('TMS_Dati/leo/storico.json', J([]));
  await fsmem.writeFile('TMS_Dati/leo/corpo.json', J({ dati_utente: { sesso: 'M', nascita: '1990-01-01', peso: 80, altezza: 180 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/leo/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  /* nelle prove avviso() e conferma() passano da alert e confirm (load): qui si raccolgono i testi */
  const w = dom.window, d = w.document, avvisi = [], conferme = []; w.alert = x => { avvisi.push(String(x)); }; w.confirm = x => { conferme.push(String(x)); return true; };
  const E = s => w.eval(s), M = () => d.getElementById('modal');
  const V = x => JSON.parse(E('JSON.stringify(scaricoVerdetto(' + J(x) + '))'));

  /* il verdetto (funzione pura) */
  ok(V({ acwr: 1.0, mono: null, fila: 3 }).livello === 'no' && V({ acwr: 1.35, fila: 2 }).livello === 'valuta' && V({ acwr: 1.6, fila: 1 }).livello === 'consigliato',
     'verdetto: ACWR in zona → nessuno; 1,3–1,5 → valuta; sopra 1,5 → consigliato');
  ok(V({ acwr: 1.0, mono: 2.4, fila: 7 }).livello === 'consigliato' && V({ acwr: 1.0, mono: null, fila: 6 }).livello === 'valuta' && V({ acwr: 1.0, fila: 5 }).livello === 'no',
     'verdetto: due segnali medi (monotonia sopra 2 e 6+ settimane di fila) → consigliato; uno solo → valuta');
  { const v = V({ acwr: 0.6, fila: 2 }); ok(v.livello === 'no' && v.ragioni.length === 1 && v.ragioni[0].chi === 'acwr-basso', 'verdetto: ACWR sotto 0,8 è una ragione scritta ma non conta'); }

  /* settimane di fila (funzione pura) */
  const cur = E('(function(){var x=isoWeek(new Date());return schedaCode(x.anno,x.sett);})()');
  const sett = [cur]; for (let i = 0; i < 12; i++) sett.unshift(E('weekPrev(' + sett[0] + ')'));   /* 13 settimane fino a questa */
  const F = (codes, seg) => JSON.parse(E('JSON.stringify(scaricoFila(' + J(codes.map(c => ({ scheda: c }))) + ', new Set(' + J(seg || []) + ')))'));
  ok(F(sett.slice(5, 12)).fila === 7 && F(sett.slice(5, 12)).motivo === 'inizio', 'fila: 7 settimane una dopo l\'altra = 7');
  { const f = F(sett.slice(2, 12), [sett[6]]); ok(f.fila === 5 && f.motivo === 'scarico' && f.ultimo === sett[6], 'fila: si conta dall\'ultimo scarico segnato'); }
  { const c = sett.slice(2, 12).filter(x => x !== sett[8]); const f = F(c); ok(f.fila === 3 && f.motivo === 'pausa', 'fila: una settimana senza allenamento interrompe il conto (pausa = riposo)'); }
  ok(F(sett.slice(5, 12), [sett[11]]).fila === 0, 'fila: se l\'ultima settimana è di scarico, zero');
  { const c = [sett[0], sett[2], sett[4], sett[6], sett[8], sett[10]]; ok(F(c).fila === null && F(c, [sett[2]]).fila === 8 && F(c, [sett[2]]).motivo === 'calendario',
      'fila: con un ritmo di registrazione non settimanale si contano le settimane di calendario dall\'ultimo scarico segnato'); }

  /* la regola «Scarico» (funzione pura) */
  const PS = (righe, corpo, passo) => JSON.parse(E('JSON.stringify(progScarico({regola:"scarico",min:8,max:10,passo:' + (passo == null ? 2.5 : passo) + ',rirObi:2,scSerie:50,scKg:10},' + J(righe) + ',' + righe.length + ',' + (corpo || 0) + '))'));
  { const r = PS([{ serie: 4, rip: 8, peso: 80 }]); ok(r.caso === 'scarico' && r.righe[0].serie === 2 && r.righe[0].peso === 72.5 && r.righe[0].rip === 8 && r.serie[1] === 2, 'scarico: 4 × 8 × 80 → 2 × 8 × 72,5 (come nella nota)'); }
  { const r = PS([{ serie: 1, rip: 5, peso: 100 }, { serie: 1, rip: 5, peso: 110 }, { serie: 1, rip: 5, peso: 120 }]);
    ok(r.righe[0].peso === 90 && r.righe[1].peso === 100 && r.righe[2].togli === true, 'scarico: tre righe da una serie → due righe (90 e 100 kg), la terza tolta per la settimana'); }
  ok(PS([{ serie: 3, rip: 12, peso: 14 }], 0, 2).righe[0].peso === 12 && PS([{ serie: 3, rip: 12, peso: 2 }], 0, 2).righe[0].peso === 2, 'scarico coi manubri: 14 → 12 kg; sotto il primo peso non si va');
  ok(PS([{ serie: 4, rip: 8, peso: 5 }], 80).righe[0].peso === 0 && PS([{ serie: 4, rip: 8, peso: 10 }], 0, 0).righe[0].peso === 10, 'scarico a corpo libero: si toglie la zavorra; senza aumento in kg restano i kg');

  /* storico: 7 settimane di fila, l'ultima (la scorsa) più pesante → ACWR 1,39 + 7 di fila → consigliato */
  const ST = (scheda, serie) => ({ scheda, esercizio: 'Panca piana con bilanciere', seduta: 1, test: false, serie, rip: 8, peso: 80, rest: '', rir: 2, set: 'Palestra' });
  E('DOC.storico=' + J(sett.slice(5, 11).map(c => ST(c, 5)).concat([ST(sett[11], 8)])) + '; showTab("allenamento")'); await settle(200);
  const box = () => d.getElementById('pesi-carico');
  ok(box() && box().closest('#pesi-side') && box().parentElement.id === 'pesi-carico-box' && /Stato del carico/.test(box().textContent), 'riquadro «Stato del carico» in cima al pannello laterale dei Pesi');
  ok(/Scarico consigliato/.test(box().textContent) && /1,39/.test(box().textContent) && /7 settimane di fila/.test(box().textContent) && box().querySelector('[data-spieg="stato-carico"]'),
     'il riquadro dice il verdetto con le ragioni (ACWR 1,39, 7 settimane di fila) e ha la nota «?»');
  ok(d.getElementById('scar-avviso') && /Scarico consigliato/.test(d.getElementById('scar-avviso').textContent), 'con «scarico consigliato» c\'è l\'avviso in cima ai Pesi');
  d.getElementById('scar-vai').click(); await settle(20);
  ok(box().classList.contains('lat--evid'), 'l\'avviso porta al riquadro');
  /* scrivendo nella scheda il riquadro resta (si ridisegna solo «Come sta venendo la scheda») */
  { const inp = d.querySelector('#panel-allenamento tr[data-i="0"] input[data-f="rip"]'); inp.value = '9'; inp.dispatchEvent(new w.Event('input', { bubbles: true })); await settle(20);
    ok(box() && /Scarico consigliato/.test(box().textContent), 'mentre si digita il riquadro dello stato del carico resta'); inp.value = '8'; inp.dispatchEvent(new w.Event('input', { bubbles: true })); await settle(400); }
  /* semaforo del Profilo */
  { const tg = JSON.parse(E('JSON.stringify(triageCorrente("leo"))'));
    ok(tg.scarico && /scarico consigliato/.test(E('semaforoTitolo(triageCorrente("leo"))')) && /scarico consigliato/.test(E('semaforoSummaryHTML(triageCorrente("leo"))')),
       'il motivo «scarico consigliato» entra nel semaforo del Profilo'); }
  /* striscia degli avvisi: al massimo due in vista */
  ok(/altri 1/.test(E('strisciaAvvisi(["<p>a</p>","<p>b</p>","<p>c</p>"])')) && !/altri/.test(E('strisciaAvvisi(["<p>a</p>","",null])')), 'striscia: tre avvisi → due in vista e «altri 1»');

  /* «Prepara la settimana di scarico» → la finestra di Progressioni con la regola Scarico per tutti */
  d.getElementById('scar-prepara').click(); await settle(80);
  const blk = k => [...M().querySelectorAll('tbody[data-pr-blk]')].find(x => x.dataset.prBlk === k);
  ok(M().querySelector('h3').textContent === 'Progressioni · Settimana di scarico' && [...M().querySelectorAll('[data-pr-reg]')].every(x => x.value === 'scarico'),
     'il pulsante apre la stessa finestra di Progressioni, con «Scarico» per ogni esercizio (anche senza storico)');
  ok(blk('Panca piana con bilanciere|1').querySelector('[data-pr-kg="0"]').value === '72.5' && /^2 ×/.test(blk('Panca piana con bilanciere|1').querySelector('.prog-prop').textContent.trim())
     && /da 4 a 2 serie/.test(blk('Panca piana con bilanciere|1').textContent) && /senza RIR obiettivo/.test(blk('Panca piana con bilanciere|1').textContent), 'panca: 2 serie a 72,5 kg, col perché (anche senza RIR obiettivo)');
  ok(/tolta per questa settimana/.test(blk('Squat con bilanciere|1').textContent) && blk('Squat con bilanciere|1').querySelector('[data-pr-par="scSerie"]').value === '50',
     'squat: la terza riga si toglie per la settimana; i parametri dello scarico sono nella cella della regola');
  ok(d.getElementById('prog-ok').textContent === 'Applica (3)' && E('JSON.stringify(schedaRows())') === J(scheda0), 'fino ad «Applica» la scheda non cambia');
  d.getElementById('prog-ok').click(); await settle(80);
  { const r = JSON.parse(E('JSON.stringify(schedaRows())'));
    ok(r.length === 4 && r[0].serie === 2 && r[0].peso === 72.5 && r[1].peso === 12 && r[2].peso === 90 && r[3].peso === 100, 'Applica: scheda di scarico (panca 2 × 72,5, curl 12 kg, squat su due righe)');
    ok(r[0].rir === '' && E('costruisciSchedaJSON({},true).righe[0].rir') === null, 'scarico: il RIR obiettivo si toglie (Marco, 01/12: «non ha senso»), anche sul telefono');
    ok(E('DOC.scheda.scarico.modo') === 'settimanale' && E('DOC.scheda.scarico.righe.length') === 5 && E('JSON.stringify((DOC.scheda.progressione||{})["Panca piana con bilanciere"])') === undefined,
       'la scheda di prima è messa da parte; «Scarico» non diventa la regola dell\'esercizio'); }
  ok(d.querySelector('#pesi-carico .scar-attivo') && d.getElementById('scar-togli') && !d.getElementById('scar-prepara') && !d.getElementById('scar-avviso'),
     'scheda di scarico: il riquadro lo dice, «Togli lo scarico» al posto di «Prepara», niente avviso');
  ok(E('costruisciSchedaJSON({},true).scarico') === true && E('telExtra({}).dati.scarico') === true, 'il telefono riceve il segno della settimana di scarico');
  ok(E('JSON.stringify(tsFoto(DOC.scheda).scarico.righe.length)') === '5' && E('(function(){var o={scarico:{righe:[]}}; tsCarica(o,{settimanale:[]}); return o.scarico===undefined;})()'),
     'la scheda messa da parte viaggia col Training Set');
  d.getElementById('btn-prefill').click(); await settle(60);
  ok(!M().querySelector('input[name="prog-scelta"][value="scarico"]'), 'con la scheda di scarico, Progressioni non la propone di nuovo'); E('closeModal()');

  /* «Salva nello Storico»: la casella è già spuntata; salvando la settimana si segna e la scheda torna com'era */
  d.getElementById('btn-save-sched').click(); await settle(60);
  ok(d.getElementById('m-scarico') && d.getElementById('m-scarico').checked, '«Salva nello Storico»: la casella «Settimana di scarico» è spuntata');
  d.getElementById('m-ok').click(); await settle(150);
  ok(E('DOC.storico.filter(function(r){return +r.scheda===' + cur + ';}).length') === 4 && E('DOC.storico.filter(function(r){return +r.scheda===' + cur + ';}).every(function(r){return r.scarico===true;})')
     && E('DOC.storico.filter(function(r){return r.scarico;}).length') === 4, 'le righe della settimana salvata portano il segno «scarico» (solo quelle)');
  ok(E('JSON.stringify(schedaRows())') === J(scheda0) && E('DOC.scheda.scarico') === undefined && E('schedaRows()[0].rir') === 2, 'dopo il salvataggio la scheda torna com\'era prima dello scarico (RIR compreso)');
  ok(avvisi.some(x => /Settimana di scarico finita: la scheda torna com’era prima/.test(x)), 'il messaggio dopo il salvataggio lo dice');
  await settle(500);
  ok(JSON.parse(await fsmem.readFile('TMS_Dati/leo/storico.json')).filter(r => r.scarico).length === 4 && JSON.parse(await fsmem.readFile('TMS_Dati/leo/scheda.json')).scarico === undefined,
     'su disco: il segno nello Storico, la scheda di prima e niente copia');
  { const sc = JSON.parse(E('JSON.stringify(statoCarico())'));
    ok(sc.fila === 0 && sc.ultimo === cur && sc.livello === 'no', 'dopo lo scarico: zero settimane di fila, ultimo scarico questa settimana, nessuno scarico necessario'); }
  /* dopo lo scarico: progressione e pallino ripartono dalla settimana prima */
  ok(E('lastBlockPesi("Panca piana con bilanciere",1)[0]') === 80 && E('lastBlockSets("Panca piana con bilanciere",1).length') === 1, 'il pallino del carico confronta coi kg di prima dello scarico');
  d.getElementById('btn-prefill').click(); await settle(60); d.getElementById('prog-avanti').click(); await settle(80);
  ok(/prima dello scarico/.test(blk('Panca piana con bilanciere|1').textContent) && /8 × 80 kg/.test(blk('Panca piana con bilanciere|1').querySelector('.prog-ult').textContent),
     'Progressioni dopo lo scarico: «ultima volta» è la settimana prima dello scarico'); E('closeModal()');
  /* Progressi: fascia chiara sulle settimane di scarico */
  E('showTab("progressi")'); await settle(200);
  ok(d.querySelectorAll('#panel-progressi rect.g-scarico').length >= 2 && /Fascia chiara: settimana di scarico/.test(d.getElementById('panel-progressi').textContent),
     'Progressi: le settimane di scarico hanno una fascia chiara nei grafici TL e ACWR');
  E('showTab("allenamento")'); await settle(150);

  /* «Togli lo scarico»: la scheda torna subito com'era */
  E('scaricoPrepara()'); await settle(60); d.getElementById('prog-ok').click(); await settle(80);
  ok(E('schedaRows().length') === 4 && E('scaricoAttivo()') === true, 'di nuovo la scheda di scarico');
  d.getElementById('scar-togli').click(); await settle(80);
  ok(conferme.some(x => /Rimetto la scheda com’era prima dello scarico/.test(x)), '«Togli lo scarico» chiede conferma');
  ok(E('JSON.stringify(schedaRows())') === J(scheda0) && E('scaricoAttivo()') === false && d.getElementById('scar-prepara'), '«Togli lo scarico» rimette la scheda di prima');
  /* in inglese e la nota */
  E('LANG="en"; renderAllenamento()'); await settle(60);
  ok(/Load status/.test(box().textContent) && /Prepare the deload week/.test(box().textContent), 'in inglese: «Load status» e i pulsanti tradotti');
  E('LANG="it"; renderAllenamento()'); await settle(40);
  ok(E('!!(SPIEG["stato-carico"] && SPIEG_EN["stato-carico"] && SPIEG["stato-carico"].b.length===5)'), 'la nota «?» c\'è in italiano e in inglese, con le fonti');
  box().querySelector('[data-spieg="stato-carico"]').click(); await settle(30);
  ok(/Rogerson/.test(M().textContent) && /5,6 ± 2,3/.test(M().textContent), 'la nota si apre con metodo e fonti'); E('closeModal()');
  ok(errors.length === 0, 'scarico: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T20: carichi in % del massimale (A4) ---');
{
  /* 30/11/2026, A4 dell'elenco di Marco (Doc/coordinamento/PIANO_MIGLIORIE_UI.md): la cella %1RM si scrive, i kg li
     calcola il TMS dal massimale di riferimento. Scenario autosufficiente (gira anche in CI). */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  const ES = (nome, macro, prim, attr) => ({ nome, macro, gruppo: macro, tipo: 'Multi-articolare', fattore: 1, muscoli_primari: prim, muscoli_secondari: [], target: prim.join(', '), attrezzatura: attr });
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'ada', nome: 'Ada', creato: '2026-01-01' }], active: 'ada' }));
  await fsmem.writeFile('TMS_Dati/esercizi.json', J([ES('Squat con bilanciere', 'Gambe', ['quadricipiti'], 'bilanciere'),
    ES('Trazioni alla sbarra (pull-up)', 'Schiena', ['dorsali'], 'peso corporeo'), ES('Panca piana con bilanciere', 'Petto', ['pettorali'], 'bilanciere')]));
  const scheda0 = [
    { giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', note: '', serie: 4, rip: 5, peso: 100, rest: '3:00' },
    { giorno: 'Giorno 1', esercizio: 'Trazioni alla sbarra (pull-up)', note: '', serie: 3, rip: 8, peso: 10, rest: '2:00' },
    { giorno: 'Giorno 1', esercizio: 'Panca piana con bilanciere', note: '', serie: 3, rip: 8, peso: 70, rest: '2:00' }];
  await fsmem.writeFile('TMS_Dati/ada/scheda.json', J({ settimanale: scheda0, mensile: [], riscaldamento: {}, setAttivo: 'Palestra', setsOrdine: ['Palestra'], setsSalvati: {} }));
  await fsmem.writeFile('TMS_Dati/ada/storico.json', J([]));
  await fsmem.writeFile('TMS_Dati/ada/corpo.json', J({ dati_utente: { sesso: 'M', nascita: '1990-01-01', peso: 80, altezza: 180 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/ada/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document, avvisi = []; w.alert = x => { avvisi.push(String(x)); }; w.confirm = () => true;
  const E = s => w.eval(s), M = () => d.getElementById('modal');
  const cur = E('(function(){var x=isoWeek(new Date());return schedaCode(x.anno,x.sett);})()');
  const prev = E('weekPrev(' + cur + ')'); let vecchia = prev; for (let i = 0; i < 10; i++) vecchia = E('weekPrev(' + vecchia + ')');
  const ST = (scheda, esercizio, serie, rip, peso, test) => ({ scheda, esercizio, seduta: 1, test: !!test, serie, rip, peso, rest: '', rir: null, set: 'Palestra' });
  E('DOC.storico=' + J([ST(prev, 'Squat con bilanciere', 4, 5, 100), ST(prev, 'Trazioni alla sbarra (pull-up)', 3, 8, 10), ST(vecchia, 'Squat con bilanciere', 1, 1, 150, true)]));
  const tondo = (x, p) => Math.round(x / p) * p;
  /* il caricabile più vicino a passi di p, a pari distanza il più leggero (la regola di kgCaricabile) */
  const vicino = (x, p) => { const g = Math.floor(x / p + 1e-9) * p, su = g + p; return (su - x) < (x - g) - 1e-9 ? su : g; };

  /* massimale di riferimento */
  { const mx = JSON.parse(E('JSON.stringify(massimaleRif("Squat con bilanciere"))'));
    ok(mx.fonte === 'stima' && Math.abs(mx.kg - E('rm1(100,5)')) < 1e-9 && mx.scheda === prev, 'massimale: senza test recente, il 1RM stimato delle ultime settimane (il test di 11 settimane fa non conta)'); }
  E('DOC.storico.push(' + J(ST(prev, 'Squat con bilanciere', 1, 1, 130, true)) + ')');
  { const mx = JSON.parse(E('JSON.stringify(massimaleRif("Squat con bilanciere"))'));
    ok(mx.fonte === 'test' && mx.kg === 130, 'massimale: un test ★ recente vince, e una singola vale il peso sollevato (130, non 134,3)'); }
  ok(E('massimaleRif("Panca piana con bilanciere")') === null && E('pctKg("Panca piana con bilanciere",75)') === null, 'senza storico dell\'esercizio non c\'è massimale');
  ok(E('pctKg("Squat con bilanciere",75).kg') === 97.5, 'kg dalla %: 130 × 0,75 = 97,5');
  E('DOC.storico=DOC.storico.filter(function(r){return !(r.test && +r.peso===130);})');
  { const m = E('rm1(100,5)'); ok(E('pctKg("Squat con bilanciere",75).kg') === tondo(m * 0.75, 2.5), 'kg dalla % arrotondati all\'aumento del bilanciere (2,5)'); }
  { const mT = E('rm1(90,8)'), x = JSON.parse(E('JSON.stringify(pctKg("Trazioni alla sbarra (pull-up)",80))'));
    ok(x.corpo === 80 && x.kg === tondo(mT * 0.8 - 80, 2.5), 'trazioni: la % vale sul carico totale e i kg sono la zavorra (meno 80 kg di corpo)');
    ok(E('pctKg("Trazioni alla sbarra (pull-up)",50).kg') === 0, 'trazioni: se la % sta sotto il peso del corpo, zavorra 0'); }

  /* la cella %1RM si clicca e si scrive */
  E('showTab("allenamento")'); await settle(200);
  const cella = i => d.querySelector('#panel-allenamento tr[data-i="' + i + '"] .pct-btn');
  const scrivi = async (i, v) => { cella(i).click(); await settle(20); const inp = d.querySelector('#panel-allenamento tr[data-i="' + i + '"] .pct-in'); inp.value = v;
    inp.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await settle(60); };
  ok(cella(0) && !cella(0).classList.contains('pct-scritta') && d.querySelector('#panel-allenamento thead [data-spieg="carico-percentuale"]'), 'la cella %1RM è un pulsante; la colonna ha la nota «?»');
  cella(0).click(); await settle(20);
  ok(d.querySelector('#panel-allenamento tr[data-i="0"] .pct-in'), 'un clic rende la cella scrivibile');
  d.querySelector('#panel-allenamento tr[data-i="0"] .pct-in').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await settle(40);
  ok(E('schedaRows()[0].pct') === undefined && cella(0), 'Esc lascia tutto com\'era');
  await scrivi(0, '75');
  { const kg = tondo(E('rm1(100,5)') * 0.75, 2.5);
    ok(E('schedaRows()[0].pct') === 75 && E('schedaRows()[0].peso') === kg, 'scritto 75: la % si salva nella riga e i kg li calcola il TMS (' + kg + ')');
    ok(cella(0).classList.contains('pct-scritta') && cella(0).querySelector('b').textContent === '75' && /di .* kg \(stima da 100 kg × 5/.test(cella(0).title)
       && d.querySelector('#panel-allenamento tr[data-i="0"] input[data-f="peso"]').hasAttribute('data-pct-kg'),
       'riga in %: la % in grassetto, al passaggio del mouse da quale massimale vengono i kg, i kg in corsivo'); }
  await settle(500);
  ok(JSON.parse(await fsmem.readFile('TMS_Dati/ada/scheda.json')).settimanale[0].pct === 75, 'su disco: la % scritta dal personal');
  /* scrivendo un numero diverso si ricalcola; uguale non tocca i kg (magari scritti dal telefono) */
  E('schedaRows()[0].peso=95; renderAllenamento()'); await scrivi(0, '75');
  ok(E('schedaRows()[0].peso') === 95 && /in scheda 95 kg/.test(cella(0).title), 'riscrivendo la stessa % i kg in scheda restano, e il passaggio del mouse dice che sono diversi');
  await scrivi(0, '150');
  ok(E('schedaRows()[0].pct') === 75 && avvisi.some(x => /La percentuale va da 1 a 110/.test(x)), '150 % non si accetta');
  /* esercizio senza storico */
  await scrivi(2, '70');
  ok(E('schedaRows()[2].pct') === 70 && E('schedaRows()[2].peso') === 70 && avvisi.some(x => /Manca un massimale/.test(x)), 'senza massimale: la % si scrive, i kg restano e un avviso lo dice');
  await scrivi(2, '');
  ok(E('schedaRows()[2].pct') === undefined, 'cancellando la % la riga torna in kg');
  /* kg scritti a mano: la riga torna in kg */
  await scrivi(1, '80');
  ok(E('schedaRows()[1].pct') === 80 && E('schedaRows()[1].peso') === tondo(E('rm1(90,8)') * 0.8 - 80, 2.5), 'trazioni in %: la zavorra');
  { const inp = d.querySelector('#panel-allenamento tr[data-i="1"] input[data-f="peso"]'); inp.value = '12.5'; inp.dispatchEvent(new w.Event('input', { bubbles: true })); await settle(30);
    ok(E('schedaRows()[1].pct') === undefined && E('schedaRows()[1].peso') === 12.5 && !inp.hasAttribute('data-pct-kg') && !cella(1).classList.contains('pct-scritta'), 'kg scritti a mano: la riga torna in kg'); }

  /* telefono */
  E('schedaRows()[0].uid="r-sq"');
  ok(E('costruisciSchedaJSON({},true).righe[0].pct') === 75 && E('costruisciSchedaJSON({},true).righe[1].pct') === null && E('telExtra({}).dati.pct["r-sq"]') === 75,
     'la % va al telefono (nel file della scheda e, collegata, fra gli extra per riga)');

  /* Progressioni: gli esercizi in % seguono la loro % */
  E('schedaRows()[0].peso=80; DOC.storico.push(' + J(ST(prev, 'Squat con bilanciere', 1, 5, 110)) + '); renderAllenamento()'); await settle(60);
  d.getElementById('btn-prefill').click(); await settle(60); d.getElementById('prog-avanti').click(); await settle(80);
  { const b = [...M().querySelectorAll('tbody[data-pr-blk]')].find(x => x.dataset.prBlk === 'Squat con bilanciere|1'), sel = b.querySelector('[data-pr-reg]');
    const kg = vicino(E('rm1(110,5)') * 0.75, 2.5);   /* 128,33 × 0,75 = 96,25: a metà fra 95 e 97,5 → 95 */
    ok(sel.value === 'pct' && [...sel.options].map(o => o.value).join(',') === 'pct,scarico,tieni', 'Progressioni: esercizio in % con la regola «Dal massimale (%)» (e solo Scarico o Lascia com\'è)');
    ok(+b.querySelector('[data-pr-kg="0"]').value === kg && /\(75 %\)/.test(b.textContent) && /In % del massimale/.test(b.textContent), 'la proposta: i kg dalla % e dal massimale nuovo (' + kg + '), col perché'); }
  d.getElementById('prog-ok').click(); await settle(80);
  ok(E('schedaRows()[0].peso') === vicino(E('rm1(110,5)') * 0.75, 2.5) && E('schedaRows()[0].pct') === 75 && E('(DOC.scheda.progressione||{})["Squat con bilanciere"]') === undefined,
     'Applica: kg aggiornati, la % resta, «Dal massimale» non diventa una regola salvata');
  /* scarico di una riga in %: scende la % con i kg */
  E('scaricoPrepara()'); await settle(60);
  { const b = [...M().querySelectorAll('tbody[data-pr-blk]')].find(x => x.dataset.prBlk === 'Squat con bilanciere|1'); ok(/\(67,5 %\)/.test(b.textContent), 'scarico: la % della riga scende a 67,5'); }
  d.getElementById('prog-ok').click(); await settle(80);
  ok(E('schedaRows()[0].pct') === 67.5 && E('schedaRows()[0].peso') === E('pctKg("Squat con bilanciere",67.5).kg') && E('schedaRows()[0].serie') === 2, 'scarico: % e kg restano coerenti (67,5 % del massimale), serie dimezzate');
  E('scaricoRipristina(); renderAllenamento()'); await settle(40);
  ok(E('schedaRows()[0].pct') === 75, 'tolto lo scarico torna il 75 %');

  /* «Salva nello Storico»: le righe in % ripartono dal massimale aggiornato */
  E('schedaRows()[0].peso=150; renderAllenamento()'); await settle(40);   /* come se il cliente avesse fatto di più */
  d.getElementById('btn-save-sched').click(); await settle(60); d.getElementById('m-ok').click(); await settle(150);
  { const kg = E('pctKg("Squat con bilanciere",75).kg');
    ok(E('DOC.storico.some(function(r){return +r.scheda===' + cur + ' && r.esercizio==="Squat con bilanciere" && +r.peso===150;})') && E('schedaRows()[0].peso') === kg && kg === vicino(E('rm1(150,5)') * 0.75, 2.5)
       && avvisi.some(x => /Righe in % del massimale: 1/.test(x)), 'dopo il salvataggio: nello Storico i kg fatti, in scheda i kg della % sul massimale aggiornato'); }
  /* inglese e nota */
  E('LANG="en"; renderAllenamento()'); await settle(40);
  ok(/Click to write the load as % of the max/.test(cella(2).title), 'in inglese: il suggerimento della cella tradotto');
  E('LANG="it"; renderAllenamento()'); await settle(40);
  ok(E('!!(SPIEG["carico-percentuale"] && SPIEG_EN["carico-percentuale"])'), 'la nota «?» c\'è in italiano e in inglese');
  ok(errors.length === 0, '% del massimale: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T21: la palestra del cliente (B6) ---');
{
  /* 01/12/2026, B6 dell'elenco di Marco (Doc/coordinamento/PIANO_MIGLIORIE_UI.md): bilanciere e dischi arrivano dal
     telefono, il PC li mostra in sola lettura e li usa per arrotondare. Scenario autosufficiente (gira anche in CI). */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  const ES = (nome, macro, prim, attr) => ({ nome, macro, gruppo: macro, tipo: 'Multi-articolare', fattore: 1, muscoli_primari: prim, muscoli_secondari: [], target: prim.join(', '), attrezzatura: attr });
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'eva', nome: 'Eva', creato: '2026-01-01' }], active: 'eva' }));
  await fsmem.writeFile('TMS_Dati/esercizi.json', J([ES('Squat con bilanciere', 'Gambe', ['quadricipiti'], 'bilanciere'), ES('Curl con manubri', 'Braccia', ['bicipiti'], 'manubri'),
    ES('Curl con bilanciere EZ', 'Braccia', ['bicipiti'], 'bilanciere ez')]));
  await fsmem.writeFile('TMS_Dati/eva/scheda.json', J({ settimanale: [
      { giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', note: '', serie: 3, rip: 5, peso: 100, rest: '3:00' },
      { giorno: 'Giorno 1', esercizio: 'Curl con manubri', note: '', serie: 3, rip: 10, peso: 12, rest: '1:00' }],
    mensile: [], riscaldamento: {}, setAttivo: 'Palestra', setsOrdine: ['Palestra'], setsSalvati: {} }));
  await fsmem.writeFile('TMS_Dati/eva/storico.json', J([]));
  await fsmem.writeFile('TMS_Dati/eva/corpo.json', J({ dati_utente: { sesso: 'F', nascita: '1992-01-01', peso: 60, altezza: 168 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/eva/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document; w.alert = () => {}; w.confirm = () => true;
  const E = s => w.eval(s), M = () => d.getElementById('modal');
  /* senza palestra: valori di serie */
  ok(E('progPassoDi("Squat con bilanciere")') === 2.5 && E('progPassoDi("Curl con manubri")') === 1, 'senza la palestra del cliente: bilanciere 2,5 kg; manubri col set di serie (1 kg fino a 10, poi 2)');
  /* vincolo dei kg (Marco, 01/12: «vincolato a scalini e salti minimi rispetto ai dischi disponibili al cliente»):
     senza palestra gli stessi valori di serie del telefono */
  ok(E('kgCaricabile("Squat con bilanciere",72)') === 72.5 && E('kgCaricabile("Squat con bilanciere",15)') === 20 && E('saltoMinimo("Squat con bilanciere")') === 2.5
     && E('kgCaricabile("Curl con manubri",13)') === 12 && E('kgCaricabile("Curl con manubri",13,1)') === 14 && E('kgCaricabile("Curl con manubri",7)') === 7,
     'vincolo di serie: bilanciere da 20 coi dischi fino a 1,25 (72 → 72,5; sotto il bilanciere → 20); manubri col set di serie (13 → 12, in salita 14; 7 c\'è)');
  E('anagraficaModal()'); await settle(30);
  ok(/Valori di serie/.test(d.getElementById('m-palestra').textContent) && /Impostazioni › Palestre/.test(d.getElementById('m-palestra').textContent) && d.getElementById('m-palestra-id'),
     'Profilo › parametri: «Palestra» con i valori di serie, la scelta e dove si scrivono le palestre'); E('closeModal()');
  /* l'evento dal telefono, ripulito */
  ok(E('pulisciPalestra({bil:20, dischi:[1.25,"25",25,-5,80], man:2.5, data:"2026-12-01T10:00:00Z"}).dischi.join(",")') === '25,1.25' && E('pulisciPalestra({bil:99, dischi:[5]})') === null && E('pulisciPalestra({bil:20, dischi:[]})') === null,
     'evento ripulito: dischi validi, unici e in ordine; bilanciere fuori misura o senza dischi = scartato');
  { const u = JSON.parse(E('(function(){ var u={}; palestraUnisci(u, [pulisciPalestra({bil:15, dischi:[20,10,0.5], man:1, data:"2026-12-01T10:00:00Z"}), pulisciPalestra({bil:20, dischi:[25], man:2, data:"2026-11-30T10:00:00Z"})]); return JSON.stringify(u); })()'));
    ok(u.palestra.bil === 15 && u.palestra.dischi.join(',') === '20,10,0.5', 'fra due palestre arrivate vince la più recente'); }
  /* arrivata: la usano gli arrotondamenti */
  E('DOC.dati_utente.palestra=pulisciPalestra({bil:15, dischi:[20,10,5,2.5,0.5], man:1, data:"2026-12-01T10:00:00Z"})');
  ok(E('progPassoDi("Squat con bilanciere")') === 1 && E('progPassoDi("Curl con manubri")') === 1, 'con la palestra: bilanciere ogni 1 kg (dischi da 0,5) e manubri ogni 1 kg');
  ok(E('kgCaricabile("Squat con bilanciere",72.3)') === 72 && E('kgCaricabile("Squat con bilanciere",10)') === 15 && E('kgCaricabile("Curl con manubri",12.4)') === 12 && E('saltoMinimo("Curl con manubri")') === 1,
     'vincolo coi dischi del cliente: 72,3 → 72 (15 + 2 × 28,5), sotto il bilanciere → 15, manubri a multipli di 1');
  ok(E('(function(){ var s=DOC.dati_utente.palestra; DOC.dati_utente.palestra={bil:20,dischi:[20,10],man:0}; var r=[kgCaricabile("Squat con bilanciere",50), kgCaricabile("Squat con bilanciere",55), kgCaricabile("Squat con bilanciere",80)]; DOC.dati_utente.palestra=s; return r.join(","); })()') === '40,60,80',
     'vincolo con soli dischi da 20 e 10: 50 → 40 (a pari distanza il più leggero), 55 → 60, 80 = 20 + 2 × (20 + 10)');
  /* nei Pesi: uscendo dal campo i kg vanno al caricabile più vicino; un valore vecchio non caricabile ha il bordo tratteggiato */
  E('schedaRows()[0].peso=72.3; showTab("allenamento")'); await settle(150);
  { const inp = d.querySelector('#panel-allenamento tr[data-i="0"] input[data-f="peso"]');
    ok(inp.hasAttribute('data-kg-fuori') && /il più vicino è 72 kg/.test(inp.title) && inp.getAttribute('step') === '1', 'Pesi: kg che non si caricano col bordo tratteggiato e il più vicino al passaggio del mouse; le frecce del campo vanno a salti di 1 kg');
    inp.value = '81.7'; inp.dispatchEvent(new w.Event('input', { bubbles: true })); inp.dispatchEvent(new w.Event('change', { bubbles: true })); await settle(30);
    ok(E('schedaRows()[0].peso') === 82 && inp.value === '82' && !inp.hasAttribute('data-kg-fuori'), 'Pesi: scritto 81,7 a mano, uscendo dal campo diventa 82 (caricabile)'); }
  /* Progressioni: l'aumento non scende sotto il salto minimo e le proposte sono caricabili */
  E('DOC.storico=[{scheda:weekPrev((function(){var x=isoWeek(new Date());return schedaCode(x.anno,x.sett);})()),esercizio:"Squat con bilanciere",seduta:1,test:false,serie:3,rip:7,peso:82,rest:"",rir:null,set:"Palestra"}]; renderAllenamento()'); await settle(60);
  d.getElementById('btn-prefill').click(); await settle(60); d.getElementById('prog-avanti').click(); await settle(80);
  { const blk = () => [...M().querySelectorAll('tbody[data-pr-blk]')].find(x => x.dataset.prBlk === 'Squat con bilanciere|1');
    ok(blk().querySelector('[data-pr-par="passo"]').value === '1', 'Progressioni: l\'aumento di serie è il salto minimo dei dischi del cliente (1 kg)');
    const ps = blk().querySelector('[data-pr-par="passo"]'); ps.value = '0.25'; ps.dispatchEvent(new w.Event('change')); await settle(30);
    ok(blk().querySelector('[data-pr-par="passo"]').value === '1', 'Progressioni: un aumento più piccolo del salto minimo torna al minimo');
    const k = blk().querySelector('[data-pr-kg="0"]'); k.value = '83.3'; k.dispatchEvent(new w.Event('input')); k.dispatchEvent(new w.Event('change')); await settle(20);
    ok(blk().querySelector('[data-pr-kg="0"]').value === '83', 'Progressioni: i kg corretti a mano vanno al caricabile più vicino'); }
  E('closeModal()');
  E('anagraficaModal()'); await settle(30);
  { const tx = d.getElementById('m-palestra').textContent;
    ok(/scritta dal cliente sul telefono/.test(tx) && /bilanciere 15 kg/.test(tx) && /EZ 10 kg/.test(tx) && /dischi 20, 10, 5, 2,5, 0,5/.test(tx) && /manubri a set ogni 1 kg/.test(tx) && /dal telefono il 01\/12\/2026/.test(tx) && /Sul PC i kg di bilanciere, EZ e manubri/.test(tx),
       'Profilo › parametri: senza palestra del coach vale quella scritta dal cliente sul telefono (1.13.0), con l\'arrotondamento che ne viene'); }
  ok(/quella scritta dal cliente sul telefono/.test(d.querySelector('#m-palestra-id option[value=""]').textContent), 'la scelta vuota dice che vale quella del telefono');
  d.getElementById('m-ok').click(); await settle(400);
  ok(JSON.parse(await fsmem.readFile('TMS_Dati/eva/corpo.json')).dati_utente.palestra.bil === 15, 'salvando i parametri la palestra resta (in corpo.json)');
  /* bilanciere EZ e manubri modulari (01/12/2026) */
  ok(E('kgCaricabile("Curl con bilanciere EZ",31)') === 31 && E('kgCaricabile("Curl con bilanciere EZ",8)') === 10 && E('saltoMinimo("Curl con bilanciere EZ")') === 1,
     'EZ: bilanciere EZ (10 kg di serie) + coppie dei dischi del cliente');
  E('DOC.dati_utente.palestra=pulisciPalestra({bil:20, ez:8, dischi:[5,2.5,1.25], man:{tipo:"mod", manico:2}, data:"2026-12-01T11:00:00Z"})');
  ok(E('kgCaricabile("Curl con manubri",13.3)') === 14.5 && E('kgCaricabile("Curl con manubri",13.3,-1)') === 12 && E('kgCaricabile("Curl con bilanciere EZ",8)') === 8
     && E('saltoMinimo("Curl con manubri")') === 2.5 && /manubri modulari, manubrio scarico 2 kg/.test(E('palestraTesto(DOC.dati_utente)')),
     'manubri modulari: manubrio scarico + coppie di dischi (13,3 → 14,5, in discesa 12); EZ da 8 kg; la riga del profilo lo dice');
  ok(E('JSON.stringify(pulisciPalestra({bil:20, dischi:[5], man:2}).man)') === J({ tipo: 'set', p1: 2, fino: 50, p2: 2, max: 50 }) && E('pulisciPalestra({bil:20, dischi:[5]}).ez') === 10,
     'palestra della 1.13.0 (passo dei manubri, senza EZ): si legge come set e con l\'EZ di serie');
  E('DOC.dati_utente.palestra=pulisciPalestra({bil:15, dischi:[20,10,5,2.5,0.5], man:1, data:"2026-12-01T10:00:00Z"})');
  /* al telefono: la lista degli esercizi col bilanciere */
  ok(E('JSON.stringify(costruisciSchedaJSON({},true).bilanciere)') === J(['Squat con bilanciere']) && E('JSON.stringify(telExtra({}).dati.bilanciere)') === J(['Squat con bilanciere']),
     'al telefono va la lista degli esercizi col bilanciere (scheda da file e collegata)');
  ok(E('JSON.stringify(costruisciSchedaJSON({},true).attrezzi)') === J({ 'Squat con bilanciere': 'bilanciere', 'Curl con manubri': 'manubri' }) && E('telExtra({}).dati.attrezzi["Curl con manubri"]') === 'manubri',
     'al telefono va anche l\'attrezzo di ogni esercizio con bilanciere, EZ o manubri');
  ok(errors.length === 0, 'palestra: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T22: «Salva nello Storico» propone la settimana giusta (allenamento finito il lunedì dopo) ---');
{
  /* 01/12/2026, Marco: «mi è capitato di sforare e chiudere l'allenamento il lunedì di quella dopo: la scheda è conclusa ma
     l'allenamento mi viene salvato nella scheda successiva». Scenario autosufficiente (gira anche in CI). */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'ivo', nome: 'Ivo', creato: '2026-01-01' }], active: 'ivo' }));
  await fsmem.writeFile('TMS_Dati/esercizi.json', J([{ nome: 'Squat con bilanciere', macro: 'Gambe', gruppo: 'Gambe', tipo: 'Multi-articolare', fattore: 1, muscoli_primari: ['quadricipiti'], muscoli_secondari: [], target: 'quadricipiti', attrezzatura: 'bilanciere' }]));
  await fsmem.writeFile('TMS_Dati/ivo/scheda.json', J({ settimanale: [
      { giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', note: '', serie: 3, rip: 5, peso: 100 },
      { giorno: 'Giorno 2', esercizio: 'Squat con bilanciere', note: '', serie: 3, rip: 5, peso: 100 },
      { giorno: 'Giorno 3', esercizio: 'Squat con bilanciere', note: '', serie: 3, rip: 5, peso: 100 }],
    mensile: [], riscaldamento: {}, setAttivo: 'Palestra', setsOrdine: ['Palestra'], setsSalvati: {} }));
  await fsmem.writeFile('TMS_Dati/ivo/storico.json', J([]));
  await fsmem.writeFile('TMS_Dati/ivo/corpo.json', J({ dati_utente: { sesso: 'M', nascita: '1990-01-01', peso: 80, altezza: 180 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/ivo/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document; w.alert = () => {}; w.confirm = () => true;
  const E = s => w.eval(s), S = (o, u, dt) => JSON.parse(E('JSON.stringify(settimanaDaSalvare(' + o + ',' + u + ',' + J(dt || []) + '))'));
  /* la funzione (pura), con le settimane del 2026: 202647 = 16/11, 202648 = 23/11 (lun) … 29/11, 202649 = 30/11 */
  ok(E('weekNext(202647)') === 202648 && E('weekNext(202653)') === 202701 && E('weekPrev(202701)') === 202653, 'settimana dopo e prima, anche a cavallo d\'anno (il 2026 ha 53 settimane)');
  { const r = S(202649, 202647, ['2026-11-24', '2026-11-26', '2026-11-28', '2026-11-30']);
    ok(r.code === 202648 && r.motivo === 'date' && r.n === 3 && r.tot === 4, 'date dei giorni fatti: tre nella settimana del 23/11 e il lunedì 30/11 → la settimana del 23/11'); }
  ok(S(202649, 202647, ['2026-11-24', '2026-11-30']).code === 202648, 'a parità di giorni, la prima settimana');
  ok(S(202649, 202648, ['2026-11-24', '2026-12-01']).code === 202649, 'le date di settimane già salvate non contano');
  ok(S(202649, 202647, []).code === 202648 && S(202649, 202647, []).motivo === 'mancante', 'senza date: se manca solo la settimana prima di oggi, quella');
  ok(S(202649, 202648, []).code === 202649 && S(202649, 202645, []).code === 202649 && S(202649, 0, []).code === 202649,
     'senza date: in regola, con più settimane di pausa o senza storico → la settimana di oggi');
  /* la finestra: con l'ultima settimana salvata due settimane fa propone quella di mezzo e lo dice */
  const cur = E('(function(){var x=isoWeek(new Date());return schedaCode(x.anno,x.sett);})()'), prev = E('weekPrev(' + cur + ')'), prev2 = E('weekPrev(' + prev + ')');
  E('DOC.storico=[{scheda:' + prev2 + ',esercizio:"Squat con bilanciere",seduta:1,test:false,serie:3,rip:5,peso:95,rest:"",rir:null,set:"Palestra"}]; showTab("allenamento")'); await settle(150);
  d.getElementById('btn-save-sched').click(); await settle(60);
  ok(d.getElementById('m-codeprev').textContent === String(prev) && /Proposta la settimana del/.test(d.getElementById('m-perche').textContent) && /sola non ancora salvata/.test(d.getElementById('m-perche').textContent),
     'finestra: propone la settimana non ancora salvata (' + prev + ') e dice perché');
  E('closeModal()');
  /* con le date del battito delle sedute coi pesi: due giorni nella settimana scorsa, uno in questa */
  const lun = E('(function(){var d=isoWeekMonday(' + Math.floor(cur / 100) + ',' + (cur % 100) + '); return d.toISOString().slice(0,10);})()');
  const giornoPrima = n => E('(function(){var d=new Date("' + lun + 'T12:00:00Z"); d.setUTCDate(d.getUTCDate()-' + n + '); return d.toISOString().slice(0,10);})()');
  E('DOC.storico=[]; DOC.storico.push({scheda:' + prev2 + ',esercizio:"Squat con bilanciere",seduta:1,test:false,serie:3,rip:5,peso:95,rest:"",rir:null,set:"Palestra"}); ' +
    'DOC.scheda.fcSedute={"Giorno 1":{id:"a",giorno:"Giorno 1",data:"' + giornoPrima(5) + '"},"Giorno 2":{id:"b",giorno:"Giorno 2",data:"' + giornoPrima(3) + '"},"Giorno 3":{id:"c",giorno:"Giorno 3",data:"' + lun + '"}}');
  ok(JSON.stringify(JSON.parse(E('JSON.stringify(dateGiorniFatti())')).sort()) === J([giornoPrima(5), giornoPrima(3), lun].sort()), 'le date dei giorni fatti vengono dal battito delle sedute coi pesi');
  d.getElementById('btn-save-sched').click(); await settle(60);
  ok(d.getElementById('m-codeprev').textContent === String(prev) && /2 dei 3 giorni fatti/.test(d.getElementById('m-perche').textContent), 'finestra: due giorni su tre nella settimana scorsa → propone quella, col conto dei giorni');
  d.getElementById('m-ok').click(); await settle(150);
  ok(E('DOC.storico.filter(function(r){return +r.scheda===' + prev + ';}).length') === 3 && E('DOC.storico.filter(function(r){return +r.scheda===' + cur + ';}).length') === 0,
     'salvando senza cambiare nulla l\'allenamento va nella settimana in cui è stato fatto, non in quella dopo');
  /* allenamento tutto in questa settimana: si propone questa, senza righe in più */
  E('DOC.scheda.fcSedute={"Giorno 1":{id:"d",giorno:"Giorno 1",data:"' + lun + '"}}; closeModal()');
  d.getElementById('btn-save-sched').click(); await settle(60);
  ok(d.getElementById('m-codeprev').textContent === String(cur) && !d.getElementById('m-perche'), 'tutto in questa settimana: propone questa e non aggiunge spiegazioni');
  E('closeModal()');
  ok(errors.length === 0, 'settimana proposta: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
}

console.log('--- T23: le palestre del coach (P1) ---');
{
  /* 01/12/2026, Marco: «ogni training set (gruppo) può essere assegnata una palestra con i suoi dischi, bilancieri, set
     manubri e soprattutto macchinari: questo permette di filtrare la lista degli esercizi» e «le palestre vivono all'interno
     dell'app del coach e non del cliente». Scenario autosufficiente (gira anche in CI). */
  const fsmem = makeTmsFS(); const J = o => JSON.stringify(o);
  const ES = (nome, macro, prim, attr) => ({ nome, macro, gruppo: macro, tipo: 'Multi-articolare', fattore: 1, muscoli_primari: prim, muscoli_secondari: [], target: prim.join(', '), attrezzatura: attr });
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'lia', nome: 'Lia', creato: '2026-01-01' }], active: 'lia' }));
  await fsmem.writeFile('TMS_Dati/esercizi.json', J([ES('Squat con bilanciere', 'Gambe', ['quadricipiti'], 'bilanciere'), ES('Curl con manubri', 'Braccia', ['bicipiti'], 'manubri'),
    ES('Lat machine', 'Schiena', ['dorsali'], 'macchina'), ES('Piegamenti', 'Petto', ['pettorali'], 'peso corporeo'), ES('Rematore con banda', 'Schiena', ['dorsali'], 'bande elastiche')]));
  await fsmem.writeFile('TMS_Dati/lia/scheda.json', J({ settimanale: [
      { giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', note: '', serie: 3, rip: 5, peso: 60, rest: '3:00' },
      { giorno: 'Giorno 1', esercizio: 'Curl con manubri', note: '', serie: 3, rip: 10, peso: 12, rest: '1:00' }],
    mensile: [], riscaldamento: {}, setAttivo: 'Forza', setsOrdine: ['Forza'], setsSalvati: {} }));
  await fsmem.writeFile('TMS_Dati/lia/storico.json', J([]));
  await fsmem.writeFile('TMS_Dati/lia/corpo.json', J({ dati_utente: { sesso: 'F', nascita: '1995-01-01', peso: 58, altezza: 165 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/lia/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem);
  const w = dom.window, d = w.document; const avvisi = []; w.alert = m => { avvisi.push(String(m)); }; w.confirm = () => true;
  const E = s => w.eval(s), M = () => d.getElementById('modal');
  ok(E('JSON.stringify(DOC.palestre)') === '[]' && E('palestraAttiva().fonte') === 'serie', 'senza palestre.json: elenco vuoto e valori di serie');
  /* Impostazioni › Palestre: nuova */
  await E('impostazioniModal()'); await settle(30);
  ok(d.getElementById('imp-pal') && /Tutto incluso/.test(d.getElementById('imp-pal').textContent) && M().querySelector('[data-pal-mod="pal-tutto"]') && !M().querySelector('[data-pal-togli="pal-tutto"]'),
     'Impostazioni: sezione «Palestre» con «Tutto incluso» già pronta, che non si toglie');
  d.getElementById('imp-pal-nuova').click(); await settle(20);
  ok(d.getElementById('pal-nome') && M().querySelectorAll('[data-pal-attr]').length === 10 && M().querySelectorAll('[data-pal-attr]:checked').length === 10 && M().querySelectorAll('[data-pal-disco]:checked').length === 7,
     'nuova palestra: tutti gli attrezzi spuntati e i dischi di serie');
  d.getElementById('pal-ok').click(); await settle(20);
  ok(avvisi.some(m => /nome alla palestra/.test(m)) && d.getElementById('pal-nome'), 'senza nome non si salva');
  d.getElementById('pal-nome').value = 'FitClub';
  M().querySelector('[data-pal-attr="cavi"]').checked = false; M().querySelector('[data-pal-attr="bande elastiche"]').checked = false;
  d.getElementById('pal-bil').value = '15';
  d.getElementById('pal-man-tipo').value = 'mod'; d.getElementById('pal-man-tipo').dispatchEvent(new w.Event('change'));
  ok(d.getElementById('pal-man-set').hidden && !d.getElementById('pal-man-mod').hidden, 'manubri modulari: al posto dei numeri del set il manubrio scarico');
  d.getElementById('pal-manico').value = '2.5';
  d.getElementById('pal-ok').click(); await settle(400);
  { const el = JSON.parse(E('JSON.stringify(DOC.palestre)')), f = JSON.parse(await fsmem.readFile('TMS_Dati/palestre.json'));
    ok(el.length === 1 && el[0].nome === 'FitClub' && el[0].bil === 15 && el[0].attrezzi.indexOf('cavi') < 0 && el[0].attrezzi.indexOf('macchina') >= 0 && el[0].man.tipo === 'mod' && el[0].man.manico === 2.5
       && f.length === 1 && f[0].id === el[0].id, 'la palestra si salva nell\'elenco del coach (TMS_Dati/palestre.json)');
    ok(d.getElementById('imp-pal') && /FitClub/.test(d.getElementById('imp-pal').textContent) && /Macchine/.test(d.getElementById('imp-pal').textContent), 'dopo il salvataggio si torna alle Impostazioni, con la palestra nell\'elenco'); }
  /* stesso nome: rifiutato */
  d.getElementById('imp-pal-nuova').click(); await settle(20); d.getElementById('pal-nome').value = 'fitclub'; d.getElementById('pal-ok').click(); await settle(20);
  ok(avvisi.some(m => /Esiste già una palestra/.test(m)) && E('DOC.palestre.length') === 1, 'due palestre non possono avere lo stesso nome');
  d.getElementById('pal-annulla').click(); await settle(30);
  E('closeModal()');
  /* il cliente: Profilo › Modifica anagrafica */
  E('anagraficaModal()'); await settle(30);
  { const sl = d.getElementById('m-palestra-id'), id = E('DOC.palestre[0].id');
    ok([...sl.options].map(o => o.textContent).join('|') === 'Nessuna: valori di serie|Tutto incluso|FitClub', 'Profilo: la palestra si sceglie dall\'elenco del coach');
    sl.value = id; sl.dispatchEvent(new w.Event('change'));
    ok(/bilanciere 15 kg/.test(d.getElementById('m-palestra').textContent) && /Gestisci i gruppi/.test(d.getElementById('m-palestra').textContent), 'scegliendola, sotto si legge cosa c\'è');
    d.getElementById('m-ok').click(); await settle(400);
    ok(JSON.parse(await fsmem.readFile('TMS_Dati/lia/corpo.json')).dati_utente.palestraId === id && E('palestraAttiva().fonte') === 'cliente', 'la palestra del cliente si salva nel suo corpo.json e vale per i suoi set'); }
  ok(E('kgCaricabile("Squat con bilanciere",60)') === 60 && E('kgCaricabile("Squat con bilanciere",14)') === 15 && E('kgCaricabile("Curl con manubri",12.5)') === 12.5 && E('kgCaricabile("Curl con manubri",13.3)') === 12.5,
     'kg caricabili con la palestra del cliente: bilanciere da 15, manubri modulari da 2,5');
  /* un gruppo di Training Set con un\'altra palestra */
  E('DOC.palestre.push(pulisciPalestraCoach({id:"pal-casa", nome:"Casa di Lia", attrezzi:["manubri","bande elastiche"], bil:0, dischi:[5,2.5,1.25], man:{tipo:"set",p1:2,fino:20,p2:2,max:20}})); persist("palestre")');
  E('tsNuovoGruppo("Casa"); tsAssegnaGruppo(DOC.scheda.setAttivo, "Casa"); persist("scheda")');
  E('tsGruppiModal()'); await settle(30);
  { const sl = M().querySelector('[data-tsm-pal="Casa"]');
    ok(sl && sl.value === '' && [...sl.options].map(o => o.textContent).join('|') === 'Palestra del cliente|Tutto incluso|FitClub|Casa di Lia', 'Gestisci i gruppi: ogni gruppo sceglie la sua palestra (vuoto = quella del cliente)');
    sl.value = 'pal-casa'; sl.dispatchEvent(new w.Event('change')); await settle(400); }
  ok(E('DOC.scheda.palestreGruppi.Casa') === 'pal-casa' && E('palestraAttiva().fonte') === 'gruppo' && JSON.parse(await fsmem.readFile('TMS_Dati/lia/scheda.json')).palestreGruppi.Casa === 'pal-casa',
     'la palestra del gruppo si salva in scheda.json e vale per il set aperto');
  ok(E('kgCaricabile("Curl con manubri",13)') === 12 && E('kgCaricabile("Curl con manubri",25)') === 20, 'kg caricabili con la palestra del gruppo (manubri a set da 2 a 20)');
  E('closeModal()');
  /* scelta dell'esercizio: solo quelli che si fanno con gli attrezzi del gruppo, con la spunta per vederli tutti */
  E('showTab("allenamento")'); await settle(150);
  d.querySelector('#panel-allenamento tr[data-i="0"] .ex-pick').click(); await settle(30);
  { const nomi = () => [...M().querySelectorAll('#exp-list .exp-it')].map(x => x.dataset.nome);
    ok(d.getElementById('exp-pal') && d.getElementById('exp-pal').checked && /Casa di Lia/.test(M().querySelector('.exp-pal').textContent), 'scelta dell\'esercizio: spunta «solo gli esercizi che si fanno con gli attrezzi di Casa di Lia»');
    ok(nomi().indexOf('Curl con manubri') >= 0 && nomi().indexOf('Piegamenti') >= 0 && nomi().indexOf('Rematore con banda') >= 0 && nomi().indexOf('Squat con bilanciere') < 0 && nomi().indexOf('Lat machine') < 0,
       'si vedono manubri, bande e corpo libero; non bilanciere e macchine');
    const q = d.getElementById('exp-q'); q.value = 'lat machine'; q.dispatchEvent(new w.Event('input')); await settle(10);
    ok(/togli la spunta/.test(d.getElementById('exp-list').textContent), 'cercando un esercizio che la palestra non permette, lo dice');
    d.getElementById('exp-pal').checked = false; d.getElementById('exp-pal').dispatchEvent(new w.Event('change')); await settle(10);
    ok(nomi().indexOf('Lat machine') >= 0, 'togliendo la spunta si vedono tutti');
    E('closeModal()'); }
  /* al telefono va la palestra che vale */
  ok(E('costruisciSchedaJSON({},true).palestra.nome') === 'Casa di Lia' && E('telExtra({}).dati.palestra.nome') === 'Casa di Lia' && E('JSON.stringify(telExtra({}).dati.palestra.attrezzi)') === J(['manubri', 'bande elastiche']),
     'al telefono va la palestra del set aperto (nome, attrezzi, bilancieri, dischi, manubri)');
  /* rinomina e togli il gruppo: la palestra lo segue */
  E('tsRinominaGruppo("Casa","A casa")');
  ok(E('DOC.scheda.palestreGruppi["A casa"]') === 'pal-casa' && E('DOC.scheda.palestreGruppi.Casa') === undefined, 'rinominando il gruppo la palestra lo segue');
  E('tsTogliGruppo("A casa")');
  ok(E('DOC.scheda.palestreGruppi') === undefined && E('palestraAttiva().fonte') === 'cliente', 'togliendo il gruppo si torna alla palestra del cliente');
  /* il file .tms del cliente porta le sue palestre */
  ok(E('pkPalestreDi({palestreGruppi:{X:"pal-casa"}}, {dati_utente:{palestraId:DOC.palestre[0].id}}, DOC.palestre).length') === 2 && E('pkPalestreDi({}, {dati_utente:{}}, DOC.palestre).length') === 0,
     'esportando un cliente vanno le palestre che usa (la sua e quelle dei gruppi), non le altre');
  /* togli una palestra dalle Impostazioni: chi la usava torna ai valori di serie */
  await E('impostazioniModal()'); await settle(30);
  M().querySelector('[data-pal-togli="' + E('DOC.palestre[0].id') + '"]').click(); await settle(400);
  ok(E('DOC.palestre.length') === 1 && E('palestraAttiva().fonte') === 'serie' && JSON.parse(await fsmem.readFile('TMS_Dati/palestre.json')).length === 1,
     'togliendo la palestra del cliente valgono i valori di serie');
  E('closeModal()');
  /* «Tutto incluso»: tutti gli attrezzi, quindi nella scelta dell'esercizio niente filtro; i suoi kg si cambiano */
  E('DOC.dati_utente.palestraId="pal-tutto"; showTab("allenamento")'); await settle(150);
  ok(E('palestraAttiva().fonte') === 'cliente' && E('palestraAttiva().p.attrezzi.length') === 10 && E('palestraCompleta(palestraDi())'), '«Tutto incluso» si sceglie come le altre e ha tutti gli attrezzi');
  d.querySelector('#panel-allenamento tr[data-i="0"] .ex-pick').click(); await settle(30);
  { const nomi = new Set([...M().querySelectorAll('#exp-list .exp-it')].map(x => x.dataset.nome));
    ok(!d.getElementById('exp-pal') && nomi.has('Lat machine') && nomi.has('Squat con bilanciere') && nomi.has('Rematore con banda'), 'con «Tutto incluso» la scelta dell\'esercizio mostra tutto il catalogo, senza spunta'); }
  E('closeModal()'); await E('impostazioniModal()'); await settle(30);
  M().querySelector('[data-pal-mod="pal-tutto"]').click(); await settle(20);
  ok([...M().querySelectorAll('[data-pal-attr]')].every(x => x.checked && x.disabled), '«Tutto incluso»: gli attrezzi sono tutti spuntati e non si tolgono');
  d.getElementById('pal-bil').value = '15'; d.getElementById('pal-ok').click(); await settle(400);
  { const f = JSON.parse(await fsmem.readFile('TMS_Dati/palestre.json')), tu = f.find(p => p.id === 'pal-tutto');
    ok(tu && tu.bil === 15 && tu.attrezzi.length === 10 && E('palestreElenco()[0].id') === 'pal-tutto' && E('palestreElenco().length') === 2 && E('kgCaricabile("Squat con bilanciere",14)') === 15,
       '«Tutto incluso» modificata: si salva col suo id, resta prima e una sola, e vale per i kg'); }
  E('closeModal()');
  ok(errors.length === 0, 'palestre del coach: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  dom.window.close();
  /* palestre.json che non si legge: come gli altri file condivisi, le scritture si bloccano (non si riscrive vuoto) */
  await fsmem.writeFile('TMS_Dati/palestre.json', '[{rotto');
  const r2 = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(r2.dom, fsmem); await settle(400);
  ok(!!r2.dom.window.eval('scrittureBloccate') && /palestre\.json/.test(r2.dom.window.eval('scrittureBloccate.file')) && fsmem._files.get('TMS_Dati/palestre.json') === '[{rotto',
     'palestre.json illeggibile: scritture bloccate col nome del file, il file resta com\'è');
  r2.dom.window.close();
}

console.log('--- T24: sostituzione dell\'esercizio (B8): alternative del coach sul PC, «⇄ Cambia» sul telefono, Storico e Progressi ---');
{
  /* 02/12/2026, B8 dell'elenco di Marco («lo decide il coach se dare un esercizio sostitutivo o meno»; sul telefono una pill nel
     sommario, decisa da Marco il 02/12). Scenario autosufficiente (gira anche in CI): PC e telefono attraverso l'hub finto. */
  const PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const J = o => JSON.stringify(o);
  const H = await makeHub();
  const fsmem = makeTmsFS();
  const ES = (nome, macro, prim, sec, tipo, attr, extra) => Object.assign({ nome, macro, gruppo: macro, tipo, fattore: 1, muscoli_primari: prim, muscoli_secondari: sec, target: prim.join(', '), attrezzatura: attr, categoria: 'forza' }, extra || {});
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'ugo', nome: 'Ugo', creato: '2026-01-01' }], active: 'ugo' }));
  await fsmem.writeFile('TMS_Dati/esercizi.json', J([
    ES('Panca piana', 'Pettorali', ['pettorali'], ['tricipiti', 'spalle'], 'Multi-articolare', 'bilanciere', { video: 'video/panca.mp4' }),
    ES('Panca con manubri', 'Pettorali', ['pettorali'], ['tricipiti', 'spalle'], 'Multi-articolare', 'manubri', { video: 'video/panca-man.mp4' }),
    ES('Chest press', 'Pettorali', ['pettorali'], ['tricipiti'], 'Multi-articolare', 'macchina'),
    ES('Croci ai cavi', 'Pettorali', ['pettorali'], [], 'Isolamento', 'cavi'),
    ES('Piegamenti', 'Pettorali', ['pettorali'], ['tricipiti'], 'Multi-articolare', 'peso corporeo'),
    ES('Allungamento dei pettorali', 'Pettorali', ['pettorali'], [], 'Stretching', 'peso corporeo', { categoria: 'stretching' }),
    ES('Squat con bilanciere', 'Gambe', ['quadricipiti'], ['glutei'], 'Multi-articolare', 'bilanciere'),
    ES('Pressa', 'Gambe', ['quadricipiti'], ['glutei'], 'Multi-articolare', 'macchina')]));
  await fsmem.writeFile('TMS_Dati/ugo/scheda.json', J({ settimanale: [
      { giorno: 'Giorno 1', esercizio: 'Panca piana', note: '', serie: 1, rip: 8, peso: 80, rir: 2, rest: '2:00' },
      { giorno: 'Giorno 1', esercizio: 'Panca piana', note: '', serie: 1, rip: 6, peso: 85, rir: 1, rest: '2:00' },
      { giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', note: '', serie: 3, rip: 5, peso: 100, rest: '3:00' },
      { giorno: 'Giorno 2', esercizio: 'Panca piana', note: '', serie: 3, rip: 8, peso: 75, rest: '2:00' }],
    mensile: [], riscaldamento: {}, setAttivo: 'Forza', setsOrdine: ['Forza'], setsSalvati: {} }));
  await fsmem.writeFile('TMS_Dati/ugo/storico.json', '[]');
  await fsmem.writeFile('TMS_Dati/ugo/corpo.json', J({ dati_utente: { nome: 'Ugo', sesso: 'M', nascita: '1990-01-01', peso: 80, altezza: 180 }, storico_io: [] }));
  await fsmem.writeFile('TMS_Dati/ugo/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true, hub: H.URL, fetch: H.fetchSolo });
  await settleConnect(dom, fsmem); await settle(200);
  const w = dom.window, d = w.document, avvisiPC = []; w.alert = x => { avvisiPC.push(String(x)); }; w.confirm = () => true;
  const E = s => w.eval(s), M = () => d.getElementById('modal');
  const righePC = () => JSON.parse(E('JSON.stringify(DOC.scheda.settimanale)'));
  const cur = E('(function(){var x=isoWeek(new Date());return schedaCode(x.anno,x.sett);})()'), prev = E('weekPrev(' + cur + ')'), prev2 = E('weekPrev(' + prev + ')');
  const SR = (sc, es, sd, se, ri, pe) => ({ scheda: sc, esercizio: es, seduta: sd, test: false, serie: se, rip: ri, peso: pe, rest: '', rir: null, set: 'Forza' });
  E('DOC.storico=' + J([SR(prev2, 'Panca con manubri', 1, 3, 10, 30), SR(prev, 'Panca piana', 1, 1, 8, 77.5), SR(prev, 'Panca piana', 1, 1, 6, 82.5),
    SR(prev, 'Squat con bilanciere', 1, 3, 5, 97.5), SR(prev, 'Panca piana', 2, 3, 8, 72.5)]) + '; persist("storico")');
  /* le suggerite (funzione pura): stesso muscolo principale, prima stesso tipo e attrezzo della stessa famiglia */
  { const s = JSON.parse(E('JSON.stringify(altSuggerite("Panca piana").map(function(e){return e.nome;}))'));
    ok(s[0] === 'Panca con manubri' && s.indexOf('Chest press') > 0 && s.indexOf('Piegamenti') > 0 && s[s.length - 1] === 'Croci ai cavi',
       'suggerite: stesso muscolo principale; prima lo stesso tipo con l\'attrezzo più simile (manubri), l\'isolamento in fondo (' + s.join(', ') + ')');
    ok(s.indexOf('Allungamento dei pettorali') < 0 && s.indexOf('Squat con bilanciere') < 0 && s.indexOf('Panca piana') < 0, 'suggerite: niente stretching, niente altri muscoli, non l\'esercizio stesso');
    ok(E('altSuggerite("Panca piana", {attrezzi:["bilanciere","manubri"]}).map(function(e){return e.nome;}).join("|")') === 'Panca con manubri|Piegamenti',
       'suggerite con la palestra: solo quelle che si fanno coi suoi attrezzi (e il corpo libero)');
    ok(/Pettorali · Manubri/.test(E('altPerche(esLookup("Panca con manubri"))')), 'ogni suggerita dice perché: muscolo principale e attrezzo'); }
  ok(E('JSON.stringify(altDi({esercizio:"A", alt:["B"," B ","A","",null,"C"]}))') === J(['B', 'C']) && E('sostDi({esercizio:"A", sost:"A"})') === '' && E('rigaFatta({esercizio:"A", sost:"B", peso:3}).esercizio') === 'B',
     'alternative ripulite (uniche, non vuote, non l\'esercizio stesso); la riga fatta prende l\'esercizio scelto dal cliente');
  /* kg e ripetizioni del coach per l'alternativa (02/12/2026): la voce è il nome o {n, kg, rip}; le schede di prima (stringhe) si leggono uguali */
  { const R = 'var R={esercizio:"A", alt:["B", {n:"C", kg:"24", rip:10}, {n:"D", kg:"", rip:0}, {n:" E ", kg:0}, {kg:3}, {n:"C", kg:99}]}; ';
    ok(E(R + 'JSON.stringify(altDi(R))') === J(['B', 'C', 'D', 'E']), 'formato nuovo e vecchio insieme: i nomi delle alternative sono gli stessi (stringhe o {n, kg, rip}; senza nome si salta, doppioni no)');
    ok(E(R + 'JSON.stringify([altVal(R,"B"), altVal(R,"C"), altVal(R,"D"), altVal(R,"E")])') === J([null, { rip: 10, kg: 24 }, null, { kg: 0 }]),
       'valori del coach: puliti (kg da 0 in su, ripetizioni da 1 in su), coi soli campi scritti; vuoti = nessun valore, come prima');
    ok(E(R + 'JSON.stringify(altValori(R))') === J({ C: { rip: 10, kg: 24 }, E: { kg: 0 } }) && E(R + 'JSON.stringify(altCopia(R))') === J(['B', { n: 'C', rip: 10, kg: 24 }, 'D', { n: 'E', kg: 0 }]),
       'valori per il telefono solo dove ci sono; la copia del ＋set tiene nomi e valori');
    ok(E('JSON.stringify([altVoce("X","",""), altVoce("X","22.5",""), altVoce("X",null,"8"), altVoce("X","-3","0")])') === J(['X', { n: 'X', kg: 22.5 }, { n: 'X', rip: 8 }, 'X']) &&
       E('altValTesto({kg:22.5,rip:8})') === '22,5 kg × 8' && E('altValTesto({kg:null,rip:8})') === '× 8',
       'si salva il nome da solo se non ci sono valori (come prima), altrimenti {n, kg, rip} coi soli valori scritti');
    /* l'alternativa completa (Marco, 02/12 sera: «completamente customizzabile come il principale») */
    ok(E('JSON.stringify(altVoce("X", {serie:"3", rip:"10", kg:"24", rir:"1.5", rest:" 1:30 ", note:"  presa   stretta "}))') === J({ n: 'X', serie: 3, rip: 10, kg: 24, rir: 1.5, rest: '1:30', note: 'presa stretta' }) &&
       E('JSON.stringify(altVoce("X", {serie:"0", rip:"", kg:"-1", rir:"11", rest:"abc", note:"  "}))') === J('X') &&
       E('JSON.stringify([altRest("90"), altRest("1m30s"), altRest("2:75"), altRest(""), altRir("2.3"), altSerie("51")])') === J(['90', '1m30s', null, null, 2.5, null]),
       'alternativa completa: serie, ripetizioni, kg, RIR (a mezzi), recupero (come la colonna Rest) e note, puliti; quelli non validi non si salvano');
    ok(E('altValTesto({serie:3, rip:10, kg:24, rir:1.5, rest:"1:30", note:"presa stretta"})') === '3 × 10 × 24 kg · RIR 1,5 · rest 1:30 · presa stretta' &&
       E('altValTesto({serie:3, kg:24})') === '3 serie · 24 kg' && E('altValTesto({rest:"2:00"})') === 'rest 2:00',
       'alternativa completa in una riga: «3 × 10 × 24 kg · RIR 1,5 · rest 1:30 · presa stretta»'); }
  /* Pesi: «⇄» sotto il nome, una volta per esercizio e giorno */
  E('showTab("allenamento")'); await settle(150);
  { const b = [...d.querySelectorAll('#panel-allenamento [data-alt]')].map(x => +x.dataset.alt);
    ok(J(b) === J([0, 2, 3]) && d.querySelector('#panel-allenamento tr[data-i="0"] .ex-sub-row [data-alt]').textContent.trim() === '⇄',
       'Pesi: il pulsantino «⇄» sotto il nome, sulla prima riga di ogni esercizio del giorno (il secondo set della panca no)'); }
  d.querySelector('#panel-allenamento [data-alt="0"]').click(); await settle(30);
  const voce = n => M().querySelector('#alt-list [data-alt-nome="' + n + '"]');
  ok(/Alternative a «Panca piana»/.test(M().querySelector('h3').textContent) && /Suggerite/.test(d.getElementById('alt-list').textContent) &&
     M().querySelector('#alt-list [data-alt-nome]').dataset.altNome === 'Panca con manubri' && /nessuna alternativa/.test(d.getElementById('alt-n').textContent),
     'finestra «⇄»: una sola, con le suggerite in cima (la più simile per prima) e nessuna scelta');
  ok(!voce('Panca piana') && !voce('Allungamento dei pettorali') && voce('Pressa'), 'finestra «⇄»: tutto il catalogo dei pesi sotto, senza l\'esercizio stesso né lo stretching');
  voce('Panca con manubri').click(); await settle(10); voce('Chest press').click(); await settle(10);
  ok(voce('Panca con manubri').classList.contains('sel') && /2 scelte/.test(d.getElementById('alt-n').textContent), 'spuntate due alternative: «2 scelte»');
  /* kg e ripetizioni per ogni alternativa scelta: le scelte stanno in cima, coi campi; la panca del Giorno 1 ha due set, quindi un valore per set */
  const campo = (n, cosa, k) => M().querySelector('#alt-list [data-alt-scelta][data-alt-nome="' + n + '"] [data-alt-set="' + k + '"] [data-alt-c="' + cosa + '"]');
  const PMV = { serie: 2, rip: 10, kg: 24, rir: 1, rest: '1:30', note: 'presa neutra' }, PM = Object.assign({ n: 'Panca con manubri' }, PMV);
  ok(M().querySelector('#alt-list [data-alt-nome]').dataset.altScelta === '1' && campo('Panca con manubri', 'kg', 0) && campo('Panca con manubri', 'rip', 1) && !campo('Panca con manubri', 'kg', 2) &&
     /set 2/.test(M().querySelector('#alt-list [data-alt-scelta][data-alt-nome="Panca con manubri"]').textContent) && /un valore per set/.test(M().textContent) && campo('Panca con manubri', 'kg', 0).value === '',
     'finestra «⇄»: le scelte salgono in cima, ognuna coi campi kg e ripetizioni (vuoti), uno per set del blocco');
  { const kg = campo('Panca con manubri', 'kg', 0); kg.click(); await settle(10);
    ok(voce('Panca con manubri').classList.contains('sel'), 'un clic nel campo dei kg non toglie la scelta');
    kg.value = '23.3'; kg.dispatchEvent(new w.Event('input')); kg.dispatchEvent(new w.Event('change'));
    const rp = campo('Panca con manubri', 'rip', 0); rp.value = '10'; rp.dispatchEvent(new w.Event('input'));
    ok(kg.value === '24', 'i kg dell\'alternativa vanno al caricabile più vicino (manubri di serie: 23,3 → 24), come nei Pesi');
    /* gli altri campi della riga dei Pesi: serie, RIR, recupero e note; i segnaposto sono i valori della riga */
    ok(['serie', 'rip', 'kg', 'rir', 'rest', 'note'].every(c => campo('Panca con manubri', c, 0) && campo('Panca con manubri', c, 1)) &&
       campo('Panca con manubri', 'serie', 0).placeholder === '1' && campo('Panca con manubri', 'rip', 1).placeholder === '6' && campo('Panca con manubri', 'rest', 0).placeholder === '2:00',
       'finestra «⇄»: ogni set dell\'alternativa ha tutti i campi della riga (serie, ripetizioni, kg, RIR, recupero, note), coi valori della riga in grigio');
    [['serie', '2'], ['rir', '1'], ['rest', '1:30'], ['note', 'presa neutra']].forEach(([c, v]) => { const x = campo('Panca con manubri', c, 0); x.value = v; x.dispatchEvent(new w.Event('input')); }); }
  { const q = d.getElementById('alt-q'); q.value = 'croci'; q.dispatchEvent(new w.Event('input')); await settle(10);
    ok([...M().querySelectorAll('#alt-list [data-alt-nome]:not([data-alt-scelta])')].map(x => x.dataset.altNome).join('|') === 'Croci ai cavi', 'la ricerca mostra solo quello che corrisponde (le scelte restano in cima)');
    voce('Croci ai cavi').click(); await settle(10); voce('Croci ai cavi').click(); await settle(10);
    q.value = ''; q.dispatchEvent(new w.Event('input')); await settle(10); }
  ok(campo('Panca con manubri', 'kg', 0).value === '24' && campo('Panca con manubri', 'rip', 0).value === '10' && campo('Panca con manubri', 'note', 0).value === 'presa neutra' && campo('Chest press', 'kg', 0).value === '', 'cercando e ridisegnando, i valori scritti restano');
  d.getElementById('alt-ok').click(); await settle(400);
  { const r = righePC();
    ok(J(r[0].alt) === J([PM, 'Chest press']) && J(r[1].alt) === J(['Panca con manubri', 'Chest press']) && !r[2].alt && !r[3].alt,
       'Salva: le alternative vanno su tutte le righe della panca del Giorno 1, ognuna coi valori del suo set (serie, ripetizioni, kg, RIR, recupero, note; senza valori, il nome da solo come prima); non sulla panca del Giorno 2');
    ok(J(JSON.parse(await fsmem.readFile('TMS_Dati/ugo/scheda.json')).settimanale[0].alt) === J(r[0].alt), 'le alternative coi valori si salvano in scheda.json (dati scritti dal coach)'); }
  ok(d.querySelector('#panel-allenamento [data-alt="0"]').textContent.trim() === '⇄ 2' && /Panca con manubri \(2 × 10 × 24 kg · RIR 1 · rest 1:30 · presa neutra\), Chest press/.test(d.querySelector('#panel-allenamento [data-alt="0"]').title),
     'la cella mostra «⇄ 2» e, al passaggio del mouse, le alternative coi valori');
  /* la palestra del set filtra anche le alternative, con la spunta per vederle tutte */
  E('DOC.palestre=[pulisciPalestraCoach({id:"pal-ugo", nome:"Garage di Ugo", attrezzi:["bilanciere","manubri"]})]; DOC.dati_utente.palestraId="pal-ugo"; renderAllenamento()'); await settle(50);
  d.querySelector('#panel-allenamento [data-alt="0"]').click(); await settle(30);
  ok(d.getElementById('alt-pal') && d.getElementById('alt-pal').checked && /Garage di Ugo/.test(M().querySelector('.exp-pal').textContent) && !voce('Pressa') &&
     /Scelte/.test(d.getElementById('alt-list').textContent) && voce('Chest press') && campo('Panca con manubri', 'kg', 0).value === '24' && campo('Panca con manubri', 'kg', 1).value === '',
     'con la palestra del set: spunta «solo gli esercizi che si fanno con gli attrezzi di…»; quelle già scelte restano in cima, coi valori salvati');
  d.getElementById('alt-pal').checked = false; d.getElementById('alt-pal').dispatchEvent(new w.Event('change')); await settle(10);
  ok(voce('Pressa'), 'togliendo la spunta si vedono tutti'); E('closeModal(); delete DOC.dati_utente.palestraId; DOC.palestre=[]; renderAllenamento()'); await settle(50);
  /* ＋set copia le alternative; cambiando l'esercizio si tolgono */
  E('schedaRows().push({giorno:"Giorno 2", esercizio:"Pressa", serie:3, rip:10, peso:120, rest:"1:30", alt:["Squat con bilanciere"]}); renderAllenamento()'); await settle(50);
  d.querySelector('#panel-allenamento [data-set="4"]').click(); await settle(50);
  ok(J(righePC()[5].alt) === J(['Squat con bilanciere']), '＋set: il set nuovo ha le stesse alternative');
  d.querySelector('#panel-allenamento tr[data-i="5"] .ex-pick').click(); await settle(30);
  M().querySelector('#exp-list .exp-it[data-nome="Squat con bilanciere"]').click(); await settle(50);
  ok(righePC()[5].esercizio === 'Squat con bilanciere' && !righePC()[5].alt && J(righePC()[4].alt) === J(['Squat con bilanciere']), 'cambiando l\'esercizio di una riga le sue alternative si tolgono');
  E('schedaRows().splice(4,2); persist("scheda"); renderAllenamento()'); await settle(400);
  /* al telefono: le alternative per riga negli extra, coi video, «l'ultima volta» e l'attrezzo */
  { const sj = JSON.parse(E('JSON.stringify(costruisciSchedaJSON({},true))'));
    ok(J(sj.righe[0].alt) === J(['Panca con manubri', 'Chest press']) && !('alt' in sj.righe[2]) && sj.ultima['Panca con manubri'].peso === 30 && sj.attrezzi['Panca con manubri'] === 'manubri',
       'scheda per il telefono: le alternative nella riga, e anche loro hanno «l\'ultima volta» e l\'attrezzo');
    ok(J(sj.righe[0].altv) === J({ 'Panca con manubri': PMV }) && !('altv' in sj.righe[1]), 'scheda per il telefono: i nomi restano stringhe, i valori del coach a parte (altv), solo dove ci sono'); }
  /* l'hub del personal lo crea il TMS sull'account Cloudflare del personal (06/12/2026, 15f-hub.js). Qui un Cloudflare finto:
     risponde come l'API vera (success/result/errors) e il suo database è quello dell'hub finto (H.sql) */
  { const K = 'k'.repeat(40), KD = 'd'.repeat(40), cf = { chiamate: [], sotto: '' };
    const risp = r => ({ stato: 200, json: { success: true, errors: [], result: r } }), no = (stato, code, message) => ({ stato, json: { success: false, errors: [{ code, message }], result: null } });
    w.tmsCloud = { chiama: async o => { cf.chiamate.push(o); const p = o.percorso, m = o.metodo || 'GET';
      if (o.token !== K && o.token !== KD) return p === '/user/tokens/verify' ? no(401, 1000, 'Invalid API Token') : no(403, 10000, 'Authentication error');
      if (p === '/user/tokens/verify') return risp({ id: 'tok1', status: 'active' });
      if (p === '/accounts') return risp([{ id: 'acc1', name: 'Prova' }]);
      if (p === '/accounts/acc1') return risp({ id: 'acc1', name: 'Prova' });
      if (o.token === KD && /\/d1\//.test(p)) return no(403, 10000, 'Authentication error');
      if (p === '/accounts/acc1/workers/subdomain') { if (m === 'GET') return cf.sotto ? risp({ subdomain: cf.sotto }) : no(404, 10007, 'This account does not have a workers.dev subdomain');
        cf.sotto = o.json.subdomain; return risp({ subdomain: cf.sotto }); }
      if (p === '/accounts/acc1/d1/database?name=tms-hub') return risp(cf.db ? [{ name: 'tms-hub', uuid: cf.db }] : []);
      if (p === '/accounts/acc1/d1/database' && m === 'POST') { cf.db = 'db-uuid-1'; cf.dbCrea = o.json; return risp({ uuid: cf.db, name: o.json.name }); }
      if (p === '/accounts/acc1/d1/database/db-uuid-1/query' && m === 'POST') { H.sql.prepare(o.json.sql).run(...(o.json.params || [])); cf.query = (cf.query || 0) + 1; return risp([{ results: [], success: true }]); }
      if (p === '/accounts/acc1/workers/scripts/tms-hub' && m === 'PUT') { cf.programma = o; return risp({ id: 'tms-hub' }); }
      if (p === '/accounts/acc1/workers/scripts/tms-hub/schedules' && m === 'PUT') { cf.cron = o.json; return risp({ schedules: o.json }); }
      if (p === '/accounts/acc1/workers/scripts/tms-hub/subdomain' && m === 'POST') return risp({ enabled: true });
      return no(404, 7003, 'Could not route to ' + p); } };
    ok(E('hubIndirizzo("")') === '' && E('hubIndirizzo(" Ugo-Personal ")') === 'https://tms-hub.ugo-personal.workers.dev' && E('hubIndirizzo("https://hub.palestra.it/v1/")') === 'https://hub.palestra.it' && E('hubIndirizzo("ugo personal")') === null &&
       E('hubNomeCorto("https://tms-hub.ugo-personal.workers.dev")') === 'ugo-personal' && E('hubNomeCorto("https://hub.palestra.it")') === 'hub.palestra.it' && E('hubNomePulito("  Ugò Pèrsonal!! ")') === 'ugo-personal',
       'hub del personal: il nome corto vale tms-hub.<nome>.workers.dev, l\'indirizzo intero vale com\'è; il nome proposto è in minuscolo, senza accenti né spazi');
    await E('impostazioniModal()'); await settle(30);
    { const u = new URL(d.getElementById('imp-hub-chiavi').getAttribute('data-hub-url')), tx = d.getElementById('imp-tel').textContent;
      ok(d.getElementById('imp-hub-crea') && d.getElementById('imp-hub-chiave').type === 'password' && d.getElementById('imp-hub-controlla') && d.getElementById('imp-hub-esito') &&
         d.querySelector('#imp-tel [data-hub-url="https://dash.cloudflare.com/sign-up"]') && d.getElementById('imp-hub-indirizzo') &&
         u.origin + u.pathname === 'https://dash.cloudflare.com/profile/api-tokens' && u.searchParams.get('name') === 'TMS' && u.searchParams.get('accountId') === '*' && u.searchParams.get('zoneId') === 'all' &&
         J(JSON.parse(u.searchParams.get('permissionGroupKeys'))) === J([{ key: 'workers_scripts', type: 'edit' }, { key: 'd1', type: 'edit' }, { key: 'account_settings', type: 'read' }]),
         'app per PC: «Crea il tuo hub» in quattro passi; «Crea la chiave su Cloudflare» apre la pagina già compilata (nome TMS, Workers Scripts e D1 in modifica, Account Settings in lettura, tutti gli account)');
      ok(d.querySelector('#imp-tel details.hub-mano [data-hub-url="https://dash.cloudflare.com/profile/api-tokens"]') && /Workers Scripts › Modifica/.test(tx) && /D1 › Modifica/.test(tx) && /Account Settings › Lettura/.test(tx) &&
         /Continua al riepilogo/.test(tx) && /Crea token/.test(tx) && /Continue to summary/.test(tx),
         'app per PC: se la pagina non è compilata, i passi a mano coi nomi di Cloudflare in italiano e in inglese'); }
    let err = ''; try { await E('hubCrea("corta", "x", condNuove())'); } catch (e) { err = String(e.message || e); }
    ok(/non sembra giusta/.test(err) && !cf.chiamate.length, 'crea l\'hub: una chiave che non ha la forma giusta non parte nemmeno');
    err = ''; try { await E('hubCrea("' + 'z'.repeat(40) + '", "x", condNuove())'); } catch (e) { err = String(e.message || e); }
    ok(/non riconosce questa chiave/.test(err) && !E('telPersonal()') && !E('telStato().cf'), 'crea l\'hub: se Cloudflare non riconosce la chiave lo dice, non si attiva e non salva niente');
    { const ck = JSON.parse(await E('hubControllaChiave("' + KD + '").then(function(c){ return JSON.stringify(c); })'));
      ok(ck.account === 'acc1' && J(ck.mancano) === J(['D1 · Edit']), 'chiave: il TMS prova i tre permessi uno per uno e trova quello che manca'); }
    err = ''; try { await E('hubCrea("' + KD + '", "x", condNuove())'); } catch (e) { err = String(e.message || e); }
    ok(/manca un permesso: «D1 · Edit»/.test(err) && /Crea la chiave su Cloudflare/.test(err) && !E('telStato().cf') && !cf.sotto, 'crea l\'hub: con un permesso in meno si ferma subito, dice quale e come rifare la chiave, e non tocca niente');
    { const inp = d.getElementById('imp-hub-chiave'); inp.value = KD; inp.dispatchEvent(new w.Event('input', { bubbles: true }));
      for (let k = 0; k < 40 && !/D1/.test(d.getElementById('imp-hub-esito').textContent); k++) await settle(50);
      ok(/manca un permesso: «D1 · Edit»/.test(d.getElementById('imp-hub-esito').textContent) && d.getElementById('imp-hub-esito').classList.contains('tel-avviso'),
         'Impostazioni: appena incollata, la chiave si controlla da sola e sotto c\'è scritto quale permesso manca');
      let avv = ''; const alPrima = w.alert; w.alert = m => { avv = String(m); };   /* qui avviso() passa da window.alert */
      d.getElementById('imp-hub-crea').click(); await settle(60); w.alert = alPrima;
      ok(!d.getElementById('cond-ok') && /D1 · Edit/.test(avv), 'Impostazioni: con la chiave sbagliata «Crea l\'hub» non apre le condizioni, ripete cosa manca');
      inp.value = K; d.getElementById('imp-hub-controlla').click();
      for (let k = 0; k < 40 && !/va bene/.test(d.getElementById('imp-hub-esito').textContent); k++) await settle(50);
      ok(/La chiave va bene: apre l'account «Prova» e ha i tre permessi/.test(d.getElementById('imp-hub-esito').textContent) && d.getElementById('imp-hub-esito').classList.contains('hub-ok'),
         'Impostazioni: con «Controlla» la chiave giusta dice che va bene, con il nome dell\'account'); }
    d.getElementById('imp-hub-chiave').value = ' ' + K + ' '; d.getElementById('imp-hub-nome').value = 'Ugo Personal!';
    d.getElementById('imp-hub-crea').click(); await settle(60);
    ok(d.getElementById('cond-ok') && /tuo account Cloudflare/.test(M().textContent) && d.getElementById('cond-accetta').textContent.includes('creo l'), 'crea l\'hub: prima le condizioni d\'uso');
    d.getElementById('cond-ok').click(); d.getElementById('cond-accetta').click();
    for (let k = 0; k < 60 && !E('telPersonal()'); k++) await settle(50);
    await settle(60);
    const st = JSON.parse(E('JSON.stringify(telStato())'));
    ok(st.personal && st.personal.hub === 'https://tms-hub.ugo-personal.workers.dev' && st.personal.condizioni && st.personal.condizioni.versione === E('COND_VERSIONE') && !st.hubNuovo &&
       J(st.cf) === J({ token: K, account: 'acc1', db: 'db-uuid-1', sub: 'ugo-personal' }) && d.getElementById('imp-tel-rec'),
       'crea l\'hub: il TMS crea indirizzo, database, tabelle e programma, si attiva da solo e mostra il codice di recupero; chiave e numeri dell\'account restano per gli aggiornamenti');
    ok(cf.sotto === 'ugo-personal' && J(cf.dbCrea) === J({ name: 'tms-hub', jurisdiction: 'eu' }) && cf.query >= 6 && J(cf.cron) === J([{ cron: '17 3 * * *' }]) &&
       cf.programma.metadata.main_module === 'worker.js' && J(cf.programma.metadata.bindings) === J([{ type: 'd1', name: 'DB', database_id: 'db-uuid-1' }]) &&
       cf.programma.moduli.length === 1 && cf.programma.moduli[0].nome === 'worker.js' && cf.programma.moduli[0].testo === fs.readFileSync(path.join(ROOT, 'hub', 'worker.js'), 'utf8').split(String.fromCharCode(13)).join(''),
       'crea l\'hub: sottodominio col nome scelto, database in giurisdizione UE, pulizia notturna e il programma dell\'hub così com\'è in hub/worker.js, col database collegato');
    ok(H.sql.prepare("SELECT COUNT(*) AS n FROM inviti WHERE codice <> 'INVITOPROVA1' AND usato IS NOT NULL").get().n === 1 && !H.sql.prepare("SELECT usato FROM inviti WHERE codice = 'INVITOPROVA1'").get().usato,
       'crea l\'hub: l\'invito lo scrive il TMS nel database appena creato e lo usa subito');
    ok(cf.chiamate.every(o => /^\/(accounts(\/[\w.-]+)*|user\/tokens\/verify)(\?[\w.=&-]*)?$/.test(o.percorso) && !/(^|\/)\.\.?(\/|\?|$)/.test(o.percorso) && ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(o.metodo || 'GET')),
       'crea l\'hub: tutte le chiamate passano i controlli del ponte di electron/main.js (solo /accounts/… e metodi ammessi)');
    ok(E('qrTestoCodice("ABCDEFGHJKLMNPQRSTUV")') === 'TMS:UGO-PERSONAL/ABCD-EFGH-JKLM-NPQR-STUV' &&
       E('(function(){ var p=telStato().personal, h=p.hub; delete p.hub; var r=[hubDelPersonal()===TEL_HUB, qrTestoCodice("ABCDEFGHJKLMNPQRSTUV")]; p.hub=h; return JSON.stringify(r); })()') === J([true, 'TMS:ABCD-EFGH-JKLM-NPQR-STUV']),
       'hub del personal: il QR dei clienti porta il suo nome; chi era personal prima, senza indirizzo, resta sull\'hub di Marco e col QR di prima');
    /* aggiornamento: l'hub risponde con una versione più vecchia → il TMS lo ripubblica da solo con la chiave salvata */
    const fPrima = w.fetch; cf.programma = null; cf.cron = null;
    w.fetch = (u, i) => /\/v1\/salute$/.test(String(u)) ? Promise.resolve(new Response(J({ ok: true, hub: 'tms', versione: 1 }), { status: 200 })) : fPrima(u, i);
    await E('hubControlla()');
    ok(cf.programma && cf.programma.moduli[0].testo.includes('const HUB_VERSIONE = ' + E('HUB_VERSIONE') + ';') && J(cf.cron) === J([{ cron: '17 3 * * *' }]) && E('_hubSalute.versione') === 1,
       'aggiornamento: all\'avvio, con l\'hub più vecchio del TMS, il programma si ripubblica da solo (con la chiave salvata, i dati restano)');
    w.fetch = fPrima; cf.programma = null;
    await E('hubControlla()');
    ok(!cf.programma && E('_hubSalute.versione') === E('HUB_VERSIONE'), 'aggiornamento: con l\'hub già alla versione del TMS (o più nuovo) non si tocca niente');
    cf.sotto = 'altro-nome'; err = ''; try { await E('hubAggiorna()'); } catch (e) { err = String(e.message || e); }
    ok(/altro account Cloudflare/.test(err) && !cf.programma, 'aggiornamento: con la chiave di un altro account non ripubblica niente, e lo dice');
    cf.sotto = 'ugo-personal';
    await E('impostazioniModal()'); await settle(30);
    ok(d.getElementById('imp-hub-aggiorna') && new RegExp('tms-hub\\.ugo-personal\\.workers\\.dev · versione ' + E('HUB_VERSIONE')).test(d.getElementById('imp-hub-stato').textContent), 'Impostazioni: «Il tuo hub» con indirizzo e versione, e «Aggiorna l\'hub»');
    E('closeModal()'); delete w.tmsCloud; }
  /* collegamento attraverso l'hub */
  await E('telCollega("ugo").then(function(){ return telGiro(); })');
  const P = JSON.parse(E('JSON.stringify(telProf("ugo"))')), LID = P.lid, CODICE = P.codice;
  const giroPC = () => E('(async function(){ clearTimeout(_telModT); while(_telGiroIn) await new Promise(function(r){ setTimeout(r,20); }); await telGiro(); })()');
  { const ex = JSON.parse(E('JSON.stringify(telExtra(telProf("ugo")).dati)')), u0 = righePC()[0].uid;
    ok(u0 && J(ex.alt[u0]) === J(['Panca con manubri', 'Chest press']) && Object.keys(ex.alt).length === 2 && ex.videoDi['Panca con manubri'] === 'video/panca-man.mp4' && ex.videoDi['Chest press'] === undefined,
       'scheda collegata: le alternative per uid fra gli extra (solo da leggere) e i loro video');
    ok(Object.values(ex.alt).every(l => l.every(x => typeof x === 'string')) && J(ex.altv) === J({ [u0]: { 'Panca con manubri': PMV } }),
       'scheda collegata: i nomi sempre stringhe (il telefono 1.15.0 li legge come prima), i valori del coach (serie, ripetizioni, kg, RIR, recupero, note) in extra.altv per uid'); }
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ conCrypto(win); win.localStorage.setItem('tms-scheda-lang', 'it'); win.scrollTo = () => {}; win.confirm = () => true; win.alert = () => {};
      win.localStorage.setItem('tms-col', J({ codice: CODICE, lid: LID, slug: 'ugo', nome: 'Ugo' }));
      win.TMS_APK_VERSIONE = '1.15.0'; win.TMS_HUB = H.URL; win.fetch = (u, i) => String(u).startsWith(H.URL) ? H.fetch(u, i) : Promise.reject(new Error('offline')); } });
  const sw = sub.window, sd = sub.window.document;
  const giroTel = () => sw.eval('(async function(){ clearTimeout(COL.modT); while(COL.inCorso) await new Promise(function(r){ setTimeout(r,20); }); await colGiro(); })()');
  const scrivi = (id, v) => { const el = sd.getElementById(id); el.value = v; el.dispatchEvent(new sw.Event('input', { bubbles: true })); };
  for (let k = 0; k < 60 && !sw.eval('!!(SCHEDA&&SCHEDA.collegata)'); k++) await settle(100);
  ok(sw.eval('!!(SCHEDA && SCHEDA.collegata)'), 'telefono: prende la scheda collegata');
  const pill = rid => sd.querySelector('#ex-' + rid + ' .ex-hd [data-cambia]');
  ok(pill(0) && pill(1) && !pill(2) && !pill(3) && /⇄ Cambia/.test(pill(0).textContent) && pill(0).classList.contains('ex-tag'),
     'telefono: «⇄ Cambia» è una pill nel sommario, accanto al nome, solo dove il coach ha dato alternative');
  ok(sd.querySelectorAll('#ex-0 .ex-actions button').length <= 5 && !sd.querySelector('#ex-0 .ex-actions [data-cambia]'), 'telefono: la fila dei pulsanti piccoli resta com\'era (al massimo cinque)');
  sw.eval('mostra("day-0"); mostraFase(0,"e")');
  pill(0).click(); await settle(20);
  const fogliov = () => sd.getElementById('fogliov');
  { const card = [...sd.querySelectorAll('#foglio-alt .day-card')];
    ok(fogliov().style.display === 'flex' && card.length === 3 && /Panca piana/.test(card[0].textContent) && /l’esercizio della scheda/.test(card[0].textContent) && card[0].querySelector('.day-done svg') &&
       /Panca con manubri/.test(card[1].textContent) && /ultima volta: 30 kg × 10/.test(card[1].textContent) && /Chest press/.test(card[2].textContent),
       'pannello generico #fogliov: l\'esercizio della scheda (scelto) e le alternative, con «ultima volta»');
    ok(card[1].querySelector('[data-sost-val]') && card[1].querySelector('[data-sost-val]').textContent === '2 × 10 × 24 kg · RIR 1 · rest 1:30 · presa neutra' && !card[2].querySelector('[data-sost-val]') && !card[0].querySelector('[data-sost-val]'),
       'pannello: accanto all\'alternativa i valori scritti dal coach («2 × 10 × 24 kg · RIR 1 · rest 1:30 · presa neutra»); senza, niente'); }
  sw.eval('risali()');
  ok(fogliov().style.display === 'none' && !sd.getElementById('day-0').hidden, 'tasto Indietro: chiude il pannello e si resta nel giorno');
  pill(0).click(); await settle(20);
  sd.querySelector('#foglio-alt [data-sost="Panca con manubri"]').click(); await settle(50);
  ok(fogliov().style.display === 'none' && sd.querySelector('#ex-0 .ex-nm').textContent === 'Panca con manubri' && /al posto di Panca piana/.test(sd.querySelector('#ex-0 .ex-sum').textContent) &&
     sd.querySelector('#ex-1 .ex-nm').textContent === 'Panca con manubri' && sd.querySelector('#ex-3 .ex-nm').textContent === 'Panca piana',
     'scelta: la riga (e l\'altro set della panca del giorno) mostra l\'esercizio fatto «al posto di Panca piana»; la panca del Giorno 2 no');
  ok(sd.getElementById('p-0').value === '24' && sd.getElementById('r-0').value === '10' && sd.getElementById('rir-0').value === '1' && sd.getElementById('s-0').value === '2' && sd.getElementById('n-0').value === 'presa neutra' &&
     /rest 1:30/.test(sd.querySelector('#ex-0 .ex-sum').textContent) && /1:30/.test(sd.querySelector('#ex-0 [data-rec]').textContent) && /ultima volta: 30 kg × 10/.test(sd.querySelector('#ex-0').textContent),
     'scelta: serie, ripetizioni, kg, RIR, recupero (anche il timer) e note partono da quelli del coach per quel set');
  ok(sd.getElementById('p-1').value === '30' && sd.getElementById('r-1').value === '6' && sd.getElementById('s-1').value === '1' && sd.getElementById('rir-1').value === '' && /rest 2:00/.test(sd.querySelector('#ex-1 .ex-sum').textContent),
     'scelta, set senza valori del coach: il peso riparte dall\'ultima volta dell\'alternativa, serie, ripetizioni e recupero restano quelli della riga, il RIR si svuota');
  /* si torna all'originale: i campi tornano com'erano */
  pill(0).click(); await settle(20);
  ok(sd.querySelector('#foglio-alt [data-sost="Panca con manubri"]').closest('.day-card').querySelector('.day-done svg'), 'nel pannello l\'alternativa scelta ha la spunta');
  sd.querySelector('#foglio-alt [data-sost=""]').click(); await settle(50);
  ok(sd.querySelector('#ex-0 .ex-nm').textContent === 'Panca piana' && sd.getElementById('p-0').value === '80' && sd.getElementById('r-0').value === '8' && sd.getElementById('rir-0').value === '2' && sd.getElementById('p-1').value === '85' &&
     sd.getElementById('s-0').value === '1' && sd.getElementById('n-0').value === '' && /rest 2:00/.test(sd.querySelector('#ex-0 .ex-sum').textContent),
     'tornando all\'esercizio della scheda i campi tornano com\'erano (serie, ripetizioni, RIR, recupero e note)');
  pill(0).click(); await settle(20); sd.querySelector('#foglio-alt [data-sost="Panca con manubri"]').click(); await settle(50);
  scrivi('p-0', '32'); await giroTel(); await giroPC();
  { const r = righePC();
    ok(r[0].sost === 'Panca con manubri' && r[0].peso === 32 && r[0].rip === 10 && r[0].esercizio === 'Panca piana' && J(r[0].piano) === J({ serie: 1, rip: 8, peso: 80, rir: 2, rest: '2:00', note: '' }) && r[1].sost === 'Panca con manubri' && r[1].peso === 30 && r[1].rip === 6 && !r[3].sost,
       'telefono → PC: la sostituzione arriva nella riga (sost) e il PC tiene il piano di prima (anche recupero e note)');
    ok(r[0].serie === 2 && +r[0].rir === 1 && r[0].rest === '1:30' && r[0].note === 'presa neutra' && r[1].rest === '2:00', 'telefono → PC: arrivano anche serie, RIR, recupero e note dell\'alternativa'); }
  E('showTab("allenamento")'); await settle(100);
  ok(/sostituito con Panca con manubri/.test(d.querySelector('#panel-allenamento tr[data-i="0"] .ex-sub-row').textContent) && d.querySelector('#panel-allenamento tr[data-i="0"] .ex-pick').textContent.trim().startsWith('Panca piana'),
     'Pesi: la riga resta la panca della scheda, con la pill «⇄ sostituito con Panca con manubri»');
  ok(Math.abs(E('sTL(rigaFatta(schedaRows()[0]))') - E('sTL({esercizio:"Panca con manubri",serie:2,rip:10,peso:32})')) < 1e-9,'Pesi: i calcoli della riga cambiata sono quelli dell\'esercizio fatto');
  /* compatibilità: un telefono che non conosce `sost` non toglie la sostituzione */
  ok(E('telUnisci(telTimbra([{uid:"a",giorno:"G",esercizio:"X",serie:1,rip:1,peso:1,sost:"Y"}], {}, null, 100), {righe:[{uid:"a",giorno:"G",esercizio:"X",serie:1,rip:1,peso:1,rir:null,note:"",rest:"",test:false,pos:0,del:0,t:{giorno:5,esercizio:5,serie:5,rip:5,peso:5,rir:5,note:5,rest:5,test:5,pos:5,del:5}}],sedute:{}}).righe[0].sost') === 'Y',
     'un telefono più vecchio (senza il campo sost) non toglie la sostituzione dal PC');
  /* Salva nello Storico: si salva l'esercizio fatto con alPosto, poi la scheda torna com'era */
  d.getElementById('btn-save-sched').click(); await settle(60);
  d.getElementById('m-ok').click(); await settle(400);
  { const st = JSON.parse(E('JSON.stringify(DOC.storico.filter(function(r){ return +r.scheda===' + cur + '; }))'));
    const pm = st.filter(r => r.esercizio === 'Panca con manubri');
    ok(st.length === 4 && pm.length === 2 && pm.every(r => r.alPosto === 'Panca piana' && r.seduta === 1) && pm[0].peso === 32 && pm[1].peso === 30 && pm[0].serie === 2 && pm[0].rest === '1:30' &&
       st.filter(r => r.esercizio === 'Panca piana').length === 1 && !st.find(r => r.esercizio === 'Panca piana').alPosto && !st.find(r => r.esercizio === 'Squat con bilanciere').alPosto,
       'Storico: le righe cambiate sono l\'esercizio fatto, con «al posto di» quello della scheda; le altre come sempre');
    ok(st.find(r => r.esercizio === 'Panca piana').seduta === 2, 'Storico: la panca del Giorno 2 resta la seconda seduta della settimana, anche se quella del Giorno 1 è stata cambiata'); }
  { const r = righePC();
    ok(r[0].esercizio === 'Panca piana' && !('sost' in r[0]) && !('piano' in r[0]) && r[0].peso === 80 && r[0].rip === 8 && r[0].rir === 2 && r[1].peso === 85 && r[1].rip === 6 &&
       r[0].serie === 1 && r[0].rest === '2:00' && r[0].note === '' && J(r[0].alt) === J([PM, 'Chest press']),
       'dopo il salvataggio la scheda torna com\'era (esercizio, serie, kg, ripetizioni, RIR, recupero e note del coach); le alternative restano, coi loro valori'); }
  ok(avvisiPC.some(x => /Esercizi cambiati dal cliente: 2 righe salvate con l’esercizio fatto/.test(x)), 'il messaggio del salvataggio dice delle righe cambiate dal cliente');
  ok(E('JSON.stringify(lastBlockPesi("Panca piana",1))') === J([77.5, 82.5]) && E('JSON.stringify(lastBlockPesi("Panca piana",2))') === J([75]) && E('lastPerf("Panca con manubri").peso') === 32,
     'calcoli: l\'esercizio fatto conta per sé; la panca del Giorno 1 riparte dall\'ultima volta in cui è stata fatta davvero, quella del Giorno 2 da questa settimana');
  await giroPC(); await giroTel(); await settle(50);
  ok(sd.querySelector('#ex-0 .ex-nm').textContent === 'Panca piana' && !/al posto di/.test(sd.querySelector('#ex-0 .ex-sum').textContent) && sd.getElementById('p-0').value === '80' && pill(0),
     'PC → telefono: la settimana dopo la riga torna all\'esercizio della scheda, coi kg del coach, e «⇄ Cambia» resta');
  /* Storico e Progressi: la pill «⇄ al posto di …» */
  E('stFilt={esercizio:"",macro:"",scheda:""}; showTab("storico")'); await settle(100);
  { const tr = [...d.querySelectorAll('#panel-storico tbody tr')].filter(x => /Panca con manubri/.test(x.textContent));
    ok(tr.length === 3 && tr.filter(x => x.querySelector('.pill') && /⇄ al posto di Panca piana/.test(x.textContent)).length === 2, 'Storico: le righe fatte al posto di un altro esercizio hanno la pill «⇄ al posto di Panca piana»'); }
  E('stFilt.esercizio="Panca piana"; renderStorico()'); await settle(30);
  ok([...d.querySelectorAll('#panel-storico tbody tr')].filter(x => /⇄ al posto di/.test(x.textContent)).length === 2, 'Storico: cercando «Panca piana» si trovano anche le righe fatte al suo posto');
  E('stFilt={esercizio:"",macro:"",scheda:""}; progEx="Panca con manubri"; showTab("progressi")'); await settle(150);
  { const box = d.querySelector('#panel-progressi .graf-prog-ex');
    ok(box && /⇄ al posto di Panca piana/.test(box.textContent) && /1 settimana in cui il cliente l’ha fatto al posto dell’esercizio della scheda/.test(box.textContent),
       'Progressi: nella progressione dell\'esercizio, la riga «⇄ al posto di Panca piana» con le settimane'); }
  /* traduzioni EN (PC e telefono) e guide */
  { const sorg = fs.readFileSync(path.join(ROOT, 'src', 'app', '06h-sostituzione.js'), 'utf8');
    const chiavi = new Set(['Esercizi cambiati dal cliente:', 'riga salvata con l’esercizio fatto; nella scheda torna quello di prima.', 'righe salvate con l’esercizio fatto; nella scheda torna quello di prima.',
      'settimana in cui il cliente l’ha fatto al posto dell’esercizio della scheda.', 'settimane in cui il cliente l’ha fatto al posto dell’esercizio della scheda.']);
    for (const m of sorg.matchAll(/\bt\('((?:[^'\\]|\\.)*)'\)/g)) chiavi.add(m[1].replace(/\\'/g, '\''));
    const senza = [...chiavi].filter(k => typeof E('EN[' + J(k) + ']') !== 'string');
    ok(chiavi.size > 20 && senza.length === 0, 'EN: tutte le scritte della sostituzione hanno la traduzione (' + chiavi.size + ')' + (senza.length ? ' -> mancano: ' + senza.join(' | ') : ''));
    const tel = ['Cambia', 'Cambia esercizio', 'al posto di', 'l’esercizio della scheda', 'Il coach ti ha lasciato queste alternative: se oggi non puoi fare l’esercizio della scheda, tocca quello che fai al suo posto e scrivi serie, ripetizioni e kg di quello. Puoi tornare all’esercizio della scheda da qui.'];
    const telSenza = tel.filter(k => typeof sw.eval('TT.en[' + J(k) + ']') !== 'string');
    ok(telSenza.length === 0, 'telefono EN: le scritte di «⇄ Cambia» hanno la traduzione' + (telSenza.length ? ' -> mancano: ' + telSenza.join(' | ') : '')); }
  { const it = E('guidaCompleta()'), en = E('guidaCompletaEN()'), ai = E('guidaAITesto()');
    ok(/Alternative per il cliente/.test(it) && /⇄ Cambia l'esercizio/.test(it) && /⇄ al posto di/.test(it) && /Alternatives for the client/.test(en) && /⇄ Swap the exercise/.test(en) && /⇄ instead of/.test(en) &&
       /Sostituzione dell'esercizio \(06h-sostituzione\.js, B8\)/.test(ai) && /alPosto/.test(ai) && /#fogliov/.test(ai),
       'guide IT/EN e guida per AI descrivono la sostituzione (PC, telefono, Storico)');
    ok(/<b>serie, ripetizioni, kg, RIR, recupero e note<\/b>/.test(it) && /un valore per set/.test(it) && /coi valori del personal/.test(it) && /<b>sets, reps, kg, RIR, rest and notes<\/b>/.test(en) && /one value per set/.test(en) &&
       /with the coach's values/.test(en) && /extra\.altv/.test(ai) && /\{n, serie, rip, kg, rir, rest, note\}/.test(ai),
       'guide IT/EN e guida per AI descrivono l\'alternativa completa (tutti i campi della riga, un valore per set, da dove parte il telefono)');
    ok(/<b>pallini colorati<\/b>/.test(it) && /<b>rosso<\/b> importante/.test(it) && /<b>giallo<\/b> da sapere/.test(it) && /<b>coloured dots<\/b>/.test(en) && /<b>blue<\/b> to do/.test(en) &&
       /PALLINI DELLE NOTIFICHE del telefono \(N1\)/.test(ai) && /niente notifiche di Android/.test(ai),
       'guide IT/EN e guida per AI descrivono i pallini delle notifiche del telefono (rosso, blu, giallo; N1, 02/12/2026)'); }
  ok(errors.length === 0, 'sostituzione: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  sub.window.close(); dom.window.close();
}

console.log('--- T25: G34 · leghe dei record (coppe), riquadro dei fondamentali, serie di costanza (PC e telefono) ---');
{
  /* 02-03/12/2026, G34 dell'elenco di Marco: leghe dal modello della popolazione (tools/leghe), coppe, «I miei record» sul telefono,
     serie di costanza a settimane complete. Scenario autosufficiente (gira anche in CI). */
  const J = o => JSON.stringify(o), PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const dl = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  const { execFileSync } = require('child_process');
  let gen = ''; try { gen = execFileSync(process.execPath, [path.join(ROOT, 'tools', 'leghe', 'genera.js'), '--verifica'], { encoding: 'utf8' }); } catch (e) { gen = 'ERR ' + (e.stderr || e.message); }
  ok(/aggiornate/.test(gen), 'leghe: LEGHE_MOD di PC (src/dati/06-leghe.js) e telefono uguali a quelle del generatore (genera.js --verifica)' + (/aggiornate/.test(gen) ? '' : ' -> ' + gen));
  /* i giorni fatti per il Profilo: due settimane complete prima di questa (scheda di 3 giorni) e il lunedì di questa */
  const oggi = new Date(), lun = new Date(oggi); lun.setDate(lun.getDate() - (oggi.getDay() + 6) % 7);
  const giorno = n => { const x = new Date(lun); x.setDate(x.getDate() + n); return dl(x); };
  const FATTI = {};
  [-14, -7].forEach(w => ['Giorno 1', 'Giorno 2', 'Giorno 3'].forEach((g, i) => { const d = giorno(w + i * 2); FATTI['202640|' + g + '|' + d] = { s: 202640, g, d, p: 3, v: 1, t: d + 'T18:00:00.000Z' }; }));
  FATTI['202641|Giorno 1|' + giorno(0)] = { s: 202641, g: 'Giorno 1', d: giorno(0), p: 3, v: 1, t: giorno(0) + 'T18:00:00.000Z' };
  const fsmem = makeTmsFS();
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'lea', nome: 'Lea', creato: '2026-01-01' }], active: 'lea' }));
  await fsmem.writeFile('TMS_Dati/lea/scheda.json', J({ settimanale: [{ giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', note: '', serie: 3, rip: 5, peso: 120, rest: '3:00' }], mensile: [], fatti: FATTI }));
  const ST = [];
  for (let k = 0; k < 5; k++) ST.push({ scheda: 202640 + k, esercizio: 'Squat con bilanciere', seduta: 1, macro: 'Gambe', serie: 3, rip: 5, peso: 100 + 5 * k });
  ST.push({ scheda: 202644, esercizio: 'Trazioni alla sbarra (pull-up)', seduta: 2, macro: 'Dorso', serie: 3, rip: 8, peso: 10 });
  await fsmem.writeFile('TMS_Dati/lea/storico.json', J(ST));
  await fsmem.writeFile('TMS_Dati/lea/corpo.json', J({ dati_utente: { nome: 'Lea', sesso: 'M', nascita: '1990-01-01', peso: 80, altezza: 180 }, storico_io: [{ scheda: 202640, peso: 80 }] }));
  await fsmem.writeFile('TMS_Dati/lea/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem); await settle(200);
  const w = dom.window, d = w.document, E = s => w.eval(s); w.alert = () => {}; w.confirm = () => true;
  /* il modello: l'esempio della nota e i bordi della scala */
  const q140 = E('legaQuota("squat","M",80,140)'), L140 = JSON.parse(E('JSON.stringify(legaDi(legaQuota("squat","M",80,140)))'));
  ok(Math.abs(q140 - 0.8862) < 0.0005 && L140.i === 2 && L140.punti === 385 && Math.abs(E('legaKgPer("squat","M",80,LEGHE_MOD.soglie[3])') - 143.4) < 0.1,
     'leghe: l\'esempio della nota (uomo di 80 kg, squat 140 kg di massimale) = 88,6 %, Argento 385, Oro da 143,4 kg');
  const LD = q => JSON.parse(E('JSON.stringify(legaDi(' + q + '))'));
  ok(LD(0).i === 0 && LD(0).punti === 1 && LD(0.5).i === 1 && LD(0.5).punti === 200 && LD(0.9).i === 3 && LD(0.9).punti === 400 && LD(0.9999).i === 8 && LD(0.9999).punti === 900 && LD(0.999995).punti === 1000,
     'leghe: soglie Legno 0, Bronzo 50 %, Oro 90 %, Olimpico 99,99 %; punteggio 1 / 200 / 400 / 900 alle soglie, 1000 a uno su centomila');
  { let cresce = true, prima = -1; for (let kg = 40; kg <= 300; kg += 5) { const p = LD('legaQuota("squat","M",80,' + kg + ')').punti; if (p < prima) cresce = false; prima = p; }
    ok(cresce && E('legaQuota("squat","F",60,100)') > E('legaQuota("squat","M",80,100)') && E('legaQuota("squat","M",60,140)') > E('legaQuota("squat","M",100,140)'),
       'leghe: il punteggio cresce col massimale; a parità di kg conta di più per una donna e per chi pesa meno'); }
  ok(E('legaAlzata("Squat con bilanciere")') === 'squat' && E('legaAlzata("trazioni alla sbarra (pull-up)")') === 'pull-up' && E('legaAlzata("Curl con manubri")') === null && E('Object.keys(LEGHE_MOD.alz).length') === 14,
     'leghe: le 14 alzate riconosciute dal nome del catalogo (senza badare alle maiuscole); gli altri esercizi senza lega');
  /* le coppe (disegni di Gemini, 03/12/2026): un'immagine per lega, WebP con la trasparenza, tutte della stessa misura */
  const C = i => E('coppaHtml(' + i + ')');
  const webpInfo = u => { const b = Buffer.from(String(u).split(',')[1] || '', 'base64');
    return b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' && b.toString('ascii', 12, 16) === 'VP8X'
      ? { alfa: !!(b[20] & 0x10), w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) } : null; };
  const imgC = JSON.parse(E('JSON.stringify(LEGHE_IMG.coppe)')), imgM = JSON.parse(E('JSON.stringify(LEGHE_IMG.manubrio)'));
  ok(imgC.length === 9 && new Set(imgC).size === 9 && imgC.every(u => { const x = webpInfo(u); return x && x.alfa && x.w === 512 && x.h === 512; }) &&
     imgM.length === 6 && new Set(imgM).size === 6 && imgM.every(u => { const x = webpInfo(u); return x && x.alfa && x.w === 384 && x.h === 384; }),
     'coppe e manubri: 9 coppe (512 px, per la festa a tutto schermo) e 6 manubri (384 px), tutte immagini diverse, WebP con lo sfondo trasparente');
  ok([0, 1, 2, 3, 4, 5, 6, 7, 8].every(i => C(i) === '<img class="coppa l' + i + '" src="' + imgC[i] + '" alt="" draggable="false">') &&
     /^<svg class="coppa vuota"/.test(C(-1)) && /cp-c/.test(C(-1)) && /cp-b/.test(C(-1)) && !/<img/.test(C(-1)),
     'coppe: ogni lega la sua immagine; senza lega la coppa vuota tratteggiata (disegnata, coi colori della tavolozza)');
  ok([[0, 0], [1, 1], [3, 1], [4, 2], [12, 2], [13, 3], [26, 4], [51, 4], [52, 5], [90, 5]].every(([g, k]) => E('serieImg(' + g + ')') === imgM[k]),
     'serie: il manubrio cambia a ogni tappa, in settimane (grigio a 0, poi 1, 4, 13, 26; a 52 quello che brilla)');
  /* serie di costanza (date fisse: l'esempio della nota) */
  const SC = (F, o, S) => JSON.parse(E('JSON.stringify(serieCostanza(' + J(F) + ',' + J(o) + ',' + J(S || null) + '))'));
  const F = {}; ['2026-11-02', '2026-11-09', '2026-11-16'].forEach(m => [0, 2, 4].forEach((n, i) => { const x = new Date(m + 'T12:00:00'); x.setDate(x.getDate() + n); const dd = dl(x); F[m + i] = { s: 1, g: 'G' + (i + 1), d: dd, p: 3, v: 1, t: dd }; }));
  F.ora = { s: 1, g: 'G1', d: '2026-11-23', p: 3, v: 1, t: '2026-11-23' };
  ok(SC(F, '2026-11-24').settimane === 3 && SC(F, '2026-11-24').dal === '2026-11-02', 'serie: tre settimane complete e il lunedì di questa, oggi martedì → 3 settimane dal primo lunedì (l\'esempio della nota)');
  const F2 = J(F); const G = JSON.parse(F2); G['2026-11-091'].v = 0;
  ok(SC(G, '2026-11-24').settimane === 1 && SC(G, '2026-11-24').dal === '2026-11-16', 'serie: un giorno tolto rompe quella settimana, la serie riparte dalla settimana completa dopo (1 settimana)');
  ok(SC(F, '2026-12-03').settimane === 0 && SC({ a: F.ora }, '2026-11-24').settimane === 0 && SC(Object.assign({ fut: { s: 1, g: 'G2', d: '2026-11-25', p: 3, v: 1, t: 'x' } }, F), '2026-11-24').settimane === 3,
     'serie: finita una settimana incompleta si azzera; la settimana in corso non conta finché non è completa; un giorno nel futuro non conta');
  ok(SC(F, '2026-11-24', ['2026-10-19', '2026-10-26']).settimane === 5 && SC(F, '2026-11-24', ['2026-10-19', '2026-10-26']).dal === '2026-10-19' &&
     SC(G, '2026-11-24', ['2026-11-09']).settimane === 1 && SC({}, '2026-12-03', ['2026-11-16', '2026-11-23']).settimane === 2 && SC({}, '2026-12-03', ['2026-11-16', '2026-11-23', '2026-11-30']).settimane === 3 &&
     SC({}, '2026-12-03', ['2026-11-09', '2026-11-23']).settimane === 1 && SC({}, '2026-12-03', ['2026-12-07']).settimane === 0,
     'serie: senza niente segnato sul telefono vale lo Storico (2 settimane salvate prima delle 3 col telefono → 5; solo Storico → 2, con questa già salvata 3); una settimana segnata a metà resta incompleta anche se è nello Storico; un buco azzera');
  ok(E('JSON.stringify(serieStoricoLunedi())') === J(['2026-09-28', '2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26']) && E('serieLunediCodice(202648)') === '2026-11-23' && E('serieLunediCodice(202601)') === '2025-12-29',
     'serie: le settimane dello Storico sono i lunedì dei codici della storia (202640-202644 → dal 28/09 al 26/10)');
  /* Profilo: il riquadro della serie nel profilo aperto */
  E('showTab("profilo")'); await settle(120);
  const sp = d.querySelector('.serie-pc'), attesi = E('serieCostanza(DOC.scheda.fatti, null, serieStoricoLunedi()).settimane');
  ok(attesi === 2 && sp && sp.querySelector('.serie-pc__ico b').textContent === '2' && /2 settimane/.test(sp.textContent) && /prossima tappa 4 settimane/.test(sp.textContent) && /Serie di costanza/.test(sp.textContent) && sp.querySelector('[data-spieg="costanza"]') &&
     sp.querySelector('.serie-pc__ico img.serie-img').getAttribute('src') === imgM[1] && sp.classList.contains('oro'),
     'Profilo: nel profilo aperto la serie di costanza (' + attesi + ' settimane: le due prima di questa) col manubrio della prima tappa e il suo «?»');
  E('DOC.scheda.fatti={}; renderProfilo()'); await settle(60);
  ok(d.querySelector('.serie-pc') && d.querySelector('.serie-pc .serie-pc__ico b').textContent === '0' && /completa tutti i giorni/.test(d.querySelector('.serie-pc').textContent),
     'Profilo: senza giorni segnati ma con uno Storico il riquadro c\'è (qui 0 settimane: lo Storico è di ottobre)');
  E('var _stS=DOC.storico; DOC.storico=[]; renderProfilo()'); await settle(60);
  ok(!d.querySelector('.serie-pc'), 'Profilo: senza giorni segnati né Storico il riquadro non c\'è');
  E('DOC.storico=_stS; DOC.scheda.fatti=' + J(FATTI));
  E('SERIE_VISTE[activeProfile]=1; renderProfilo()'); await settle(60);
  const spSale = d.querySelector('.serie-pc.sale');
  E('renderProfilo()'); await settle(60);
  ok(spSale && /2 settimane/.test(spSale.textContent) && d.querySelector('.serie-pc') && !d.querySelector('.serie-pc.sale'),
     'Profilo: quando la serie sale mentre il profilo è aperto il manubrio fa un «curl», una volta sola');
  /* Progressi: il riquadro dei fondamentali */
  E('showTab("progressi")'); await settle(250);
  const righe = [...d.querySelectorAll('#panel-progressi .rec-box .fond-riga')], riga = re => righe.find(r => re.test(r.querySelector('.pr-ex').textContent));
  const sq = riga(/Squat/), tr = riga(/Trazioni/), pa = riga(/Panca/);
  ok(righe.length === E('MAINLIFTS.length') && /Fondamentali · record e lega/.test(d.querySelector('#panel-progressi .rec-box h4').textContent), 'Progressi: «Fondamentali · record e lega», una riga per ognuna delle 5 alzate');
  ok(sq && sq.querySelector('.coppa.l2') && /Argento/.test(sq.querySelector('.lega-pc.l2').textContent) && /385/.test(sq.querySelector('.lega-pc').textContent) &&
     /140\s*kg/.test(sq.querySelector('.pr-val').textContent) && /1RM da 120 kg ×5/.test(sq.querySelector('.pr-sub').textContent) && /Oro\s*143/.test(sq.querySelector('.fond-pross').textContent) &&
     /più forte di 88 adulti su 100 \(uomini di 80 kg\)/.test(sq.querySelector('.fond-coppa').getAttribute('title')),
     'Progressi: col «1RM stimato» (di serie) Squat 120 kg ×5 → il numero grande è il 1RM 140 kg «da 120 kg ×5», coppa e casella Argento 385, «Oro 143 kg», la percentuale sulla coppa');
  const iTr = E('legaDi(legaQuota("pull-up","M",80,90*(1+8/30))).i');
  ok(tr && /^34\s*kg/.test(tr.querySelector('.pr-val').textContent) && /1RM da 10 kg ×8/.test(tr.querySelector('.pr-sub').textContent) && tr.querySelector('.coppa.l' + iTr) &&
     /Massimale stimato 114,0 kg/.test(tr.querySelector('.lega-pc').getAttribute('title')),
     'Progressi: Trazioni con 10 kg × 8 a 80 kg di corpo → lega dal massimale sul carico vero (114 kg), il numero grande in zavorra (34 kg)');
  ok(pa && pa.querySelector('.coppa.vuota') && /nessun dato/.test(pa.textContent) && !pa.querySelector('.lega-pc'), 'Progressi: un fondamentale senza serie ha la coppa vuota e «nessun dato»');
  ok(sq.dataset.recEx === 'Squat con bilanciere' && /qui sotto/.test(sq.getAttribute('title')), 'Progressi: la riga porta l\'esercizio nel grafico della progressione (come le card di prima)');
  /* record e lega col 1RM stimato o col massimale effettivo (Marco, 03/12/2026: «voglio che i record possano essere calcolati o con 1rm o con il massimale effettivo, massimo peso sollevato. si cambia la visualizzazione con un toggle») */
  { const box = () => d.querySelector('#panel-progressi .rec-box'), rg = re => [...box().querySelectorAll('.fond-riga')].find(r => re.test(r.querySelector('.pr-ex').textContent));
    const bt = m => box().querySelector('h4 .fond-modo [data-rec-modo="' + m + '"]');
    ok(E('recModo()') === 'rm' && bt('rm') && bt('max') && bt('rm').classList.contains('is-on') && bt('rm').getAttribute('aria-pressed') === 'true' && !bt('max').classList.contains('is-on') &&
       /1RM stimato/.test(bt('rm').textContent) && /Massimale effettivo/.test(bt('max').textContent) && box().querySelector('h4 .gruppo.fond-modo[role="group"]'),
       'Progressi: in cima al riquadro dei fondamentali la scelta «1RM stimato | Massimale effettivo», di serie il 1RM');
    const kM = E('activeProfile+"|"+nomeAttuale("Squat con bilanciere")+"|max"'), iM = E('legaRecord("Squat con bilanciere", "Squat con bilanciere", 0, undefined, "max").i'), iTrM = E('legaDi(legaQuota("pull-up","M",80,90)).i');
    bt('max').click(); await settle(150);
    { const s2 = rg(/Squat/), t2 = rg(/Trazioni/);
      ok(E('recModo()') === 'max' && E('localStorage.getItem("tms-rec-modo")') === 'max' && bt('max').classList.contains('is-on') && d.activeElement === bt('max') &&
         /^120\s*kg/.test(s2.querySelector('.pr-val').textContent) && /record ×5 · 1RM 140 kg/.test(s2.querySelector('.pr-sub').textContent) &&
         s2.querySelector('.fond-coppa .coppa.l' + iM) && s2.querySelector('.lega-pc.l' + iM) && /Carico più alto 120,0 kg/.test(s2.querySelector('.lega-pc').getAttribute('title')) &&
         /^10\s*kg/.test(t2.querySelector('.pr-val').textContent) && t2.querySelector('.coppa.l' + iTrM) && !box().querySelector('.fond-riga.nascosta') &&
         E('JSON.stringify(legheViste()[' + J(kM) + '])') === E('JSON.stringify(legaVistaCopia(legaMassimale(nomeAttuale("Squat con bilanciere"), 0, "max").r))'),
         'Progressi: col «Massimale effettivo» il numero grande è il carico più alto (Squat 120 kg ×5, Trazioni 10 kg in zavorra) e la lega viene dal carico vero (Squat ' + E('t(LEGHE_NOMI[' + iM + '])') + '), senza coppa nascosta la prima volta'); }
    ok(E('legaMassimale("Squat con bilanciere", 0, "max").m') === 120 && E('legaMassimale(nomeAttuale("Trazioni alla sbarra (pull-up)"), 0, "max").m') === 90 &&
       E('(function(){ const s=DOC.storico; DOC.storico=[{esercizio:"Squat con bilanciere",scheda:202601,peso:150,rip:0},{esercizio:"Squat con bilanciere",scheda:202602,peso:130,rip:2},{esercizio:"Squat con bilanciere",scheda:202603,peso:130,rip:3}]; const b=legaMassimale("Squat con bilanciere", 0, "max"); DOC.storico=s; return b.r.scheda+"|"+b.m; })()') === '202603|130',
       'Progressi: il massimale effettivo è il carico vero più alto (corpo + zavorra nelle trazioni), senza le serie a 0 ripetizioni e, a pari carico, con più ripetizioni');
    E('(function(){ const V=legheViste(); V[' + J(kM) + ']={s:202601, peso:40, rip:5, rir:null}; legheVisteScrivi(V); renderProgressi(); })()'); await settle(100);
    ok(rg(/Squat/).classList.contains('nascosta') && E('FOND_NASCOSTE[activeProfile+"|"+nomeAttuale("Squat con bilanciere")]') === E('legaRecord("Squat con bilanciere", "Squat con bilanciere", 0, legaVistaBest("Squat con bilanciere", {s:202601, peso:40, rip:5, rir:null}, "max"), "max").i'),
       'Progressi: anche col massimale effettivo, sopra la lega della serie vista (40 kg) → la coppa nascosta (il segno del modo «|max»)');
    rg(/Squat/).click(); await settle(100);
    { const a = rg(/Squat/), ks = [...a.querySelectorAll('.fond-vetrina .fv-k')].map(x => x.textContent);
      ok(a.classList.contains('svela') && ks[0] === 'Carico più alto' && ks[1] === 'Massimale stimato' && /Carico più alto/.test(a.querySelector('.fv-chip-n .lega-pc').getAttribute('title')) &&
         E('JSON.stringify(legheViste()[' + J(kM) + '])') === E('JSON.stringify(legaVistaCopia(legaMassimale(nomeAttuale("Squat con bilanciere"), 0, "max").r))'),
         'Progressi: aperta col massimale effettivo, nei dettagli prima il carico più alto (da cui viene la lega) e il segno «|max» diventa la serie di adesso'); }
    E('FOND_APERTO=""'); bt('rm').click(); await settle(150);
    ok(E('recModo()') === 'rm' && bt('rm').classList.contains('is-on') && /^140\s*kg/.test(rg(/Squat/).querySelector('.pr-val').textContent) && rg(/Squat/).querySelector('.coppa.l2') && !box().querySelector('.fond-riga.nascosta'),
       'Progressi: tornando al 1RM stimato tornano il 1RM e la lega di prima, senza coppa nascosta'); }
  { const iSq = E('legaRecord("Squat con bilanciere").i'), riga = () => [...d.querySelectorAll('#panel-progressi .rec-box .fond-riga')].find(r => /Squat/.test(r.querySelector('.pr-ex').textContent));
    /* la lega nuova da scoprire (Marco, 03/12/2026: «si vede una piccola notifica con la coppa nascosta, all'apertura avvia l'animazione di passaggio di lega») */
    const kS = E('activeProfile+"|"+nomeAttuale("Squat con bilanciere")'), copiaOra = E('JSON.stringify(legaVistaCopia(legaMassimale(nomeAttuale("Squat con bilanciere")).r))'), vista = () => E('JSON.stringify(legheViste()[' + J(kS) + '])');
    const bS = JSON.parse(E('JSON.stringify(legaMassimale(nomeAttuale("Squat con bilanciere")).r)'));
    ok(copiaOra === JSON.stringify({ s: +bS.scheda, peso: +bS.peso, rip: +bS.rip, rir: (bS.rir == null || bS.rir === '') ? null : +bS.rir }) && vista() === copiaOra &&
       !d.querySelector('#panel-progressi .fond-riga.nascosta') && !d.querySelector('#panel-progressi .fond-notif'),
       'Progressi: la prima volta si ricorda la serie record di adesso, copiata com\'è scritta nello Storico (settimana, kg, ripetizioni, RIR), senza notifiche');
    const settS = JSON.parse(E('JSON.stringify([...new Set(DOC.storico.filter(r=>r.esercizio===nomeAttuale("Squat con bilanciere")).map(r=>+r.scheda))].sort((a,b)=>a-b))'));
    const wP = settS.filter(c => { const L = JSON.parse(E('JSON.stringify(legaRecord(nomeAttuale("Squat con bilanciere"), "Squat con bilanciere", ' + c + '))')); return !L.no && L.i < iSq; }).pop();
    const iP = wP ? E('legaRecord(nomeAttuale("Squat con bilanciere"), "Squat con bilanciere", ' + wP + ').i') : -9;
    E('(function(){ const V=legheViste(); V[' + J(kS) + ']=' + (wP || 0) + '; legheVisteScrivi(V); renderProgressi(); })()'); await settle(150);
    { const s3 = riga(), h = d.querySelector('#panel-progressi .rec-box h4');
      ok(wP && s3.classList.contains('nascosta') && s3.querySelector('.fond-coppa .coppa.l' + iSq) && s3.querySelector('.fond-coppa .fv-q') && s3.querySelector('.fond-notifica') && /Nuova lega/.test(s3.querySelector('.fond-d').textContent) &&
         !s3.querySelector('.fond-d .lega-pc.l' + iSq) && !s3.querySelector('.fond-pross') && !s3.querySelector('.fond-c .fond-barra') && !s3.querySelector('.fond-coppa').hasAttribute('title') && /Clicca per scoprirla/.test(s3.getAttribute('title')) &&
         /1 nuova lega/.test(h.textContent) && E('FOND_NASCOSTE[' + J(kS) + ']') === iP,
         'Progressi: il segno di prima (una settimana) vale come la serie migliore fino a lì; la lega salita dopo → la coppa nascosta (la sagoma col «?»), «Nuova lega» al posto della lega e «1 nuova lega» nel titolo del riquadro'); }
    E('renderProgressi()'); await settle(100);
    ok(riga().classList.contains('nascosta'), 'Progressi: la coppa resta nascosta finché non la si apre');
    riga().click(); await settle(100);
    { const a = riga(), v = a.querySelector('.fond-vetrina'), tx = v ? v.textContent.replace(/\s+/g, ' ') : '';
      ok(a.classList.contains('aperta') && a.classList.contains('anima') && a.classList.contains('svela') && !a.classList.contains('nascosta') &&
         a.querySelector('.fv-mistero .coppa.l' + iSq) && a.querySelector('.fv-lampo') && a.querySelector('.fv-volo.fv-rivela .coppa.l' + iSq) &&
         a.querySelector('.fv-chip-v.l' + iP) && a.querySelector('.fv-chip-n .lega-pc.l' + iSq) && tx.indexOf('Nuova lega ✦ ' + E('t(LEGHE_NOMI[' + iP + '])') + ' → ' + E('t(LEGHE_NOMI[' + iSq + '])')) >= 0 &&
         vista() === copiaOra && !d.querySelector('#panel-progressi .fond-notif') && E('Object.keys(FOND_NASCOSTE).length') === 0,
         'Progressi: aprendo la riga parte il passaggio di lega (la coppa nascosta, il lampo, quella nuova, «Nuova lega ✦ ' + E('t(LEGHE_NOMI[' + iP + '])') + ' → ' + E('t(LEGHE_NOMI[' + iSq + '])') + '») e la lega si segna vista'); }
    E('renderProgressi()'); await settle(100);
    ok(riga().classList.contains('aperta') && !riga().classList.contains('svela') && !riga().querySelector('.fv-kicker') && !riga().classList.contains('nascosta'), 'Progressi: ridisegnando, il passaggio di lega non riparte');
    /* una serie corretta nella stessa settimana vale come una settimana nuova (Marco, 03/12/2026: «sto provando con un profilo di prova ma non vedo il trofeo nascosto») */
    { const segna = v => E('(function(){ const V=legheViste(); V[' + J(kS) + ']=' + JSON.stringify(v) + '; legheVisteScrivi(V); renderProgressi(); })()');
      const leggera = { s: +bS.scheda, peso: 40, rip: +bS.rip, rir: null };
      const iL = E('legaRecord(nomeAttuale("Squat con bilanciere"), "Squat con bilanciere", 0, legaVistaBest(nomeAttuale("Squat con bilanciere"), ' + JSON.stringify(leggera) + ')).i');
      segna(leggera); await settle(100);
      ok(iL >= 0 && iL < iSq && riga().classList.contains('nascosta') && E('FOND_NASCOSTE[' + J(kS) + ']') === iL && vista() === JSON.stringify(leggera),
         'Progressi: la serie vista era di 40 kg nella stessa settimana del record di adesso (una serie corretta, nessuna settimana nuova) → la coppa nascosta, e il segno resta finché non la si apre');
      segna({}); await settle(100);
      ok(riga().classList.contains('nascosta') && E('FOND_NASCOSTE[' + J(kS) + ']') === -1, 'Progressi: un fondamentale che l\'ultima volta non aveva serie ({}) → anche la prima lega si scopre con la coppa nascosta');
      riga().click(); await settle(100);
      { const a = riga(), k = a.querySelector('.fv-kicker'), tx = k ? k.textContent.replace(/\s+/g, ' ') : '';
        ok(a.classList.contains('svela') && !a.querySelector('.fv-chip-v') && a.querySelector('.fv-chip-n .lega-pc.l' + iSq) && tx.indexOf('Nuova lega ✦ ' + E('t(LEGHE_NOMI[' + iSq + '])')) >= 0 && tx.indexOf('→') < 0 && vista() === copiaOra,
           'Progressi: la prima lega si scopre senza «prima → nuova» (solo «Nuova lega ✦ ' + E('t(LEGHE_NOMI[' + iSq + '])') + '») e si ricorda la serie di adesso'); }
      segna({ s: +bS.scheda, peso: 400, rip: +bS.rip, rir: null }); await settle(100);
      ok(!riga().classList.contains('nascosta') && vista() === copiaOra, 'Progressi: se la serie vista era più pesante di quella di adesso (corretta al ribasso) niente coppa nascosta e si ricorda quella di adesso');
      segna(0); await settle(100);
      ok(riga().classList.contains('nascosta') && E('FOND_NASCOSTE[' + J(kS) + ']') === -1, 'Progressi: il vecchio segno 0 (profilo vuoto) vale come nessuna serie, non come «tutto lo Storico»');
      E('(function(){ const V=legheViste(); V[' + J(kS) + ']=' + copiaOra + '; legheVisteScrivi(V); FOND_APERTO=""; renderProgressi(); })()'); await settle(100);
      ok(!riga().classList.contains('nascosta') && !d.querySelector('#panel-progressi .fond-notif'), 'Progressi: con la serie di adesso già vista nessuna notifica'); }
    /* l'effetto cresce con la lega (Marco, 03/12/2026: «vorrei che ci fosse una differenziazione per le diverse coppe») */
    { const n = (h, re) => (h.match(re) || []).length, h0 = E('fondCoppaGrande(0, true, null)'), h3 = E('fondCoppaGrande(3, true, null)'), h8 = E('fondCoppaGrande(8, true, null)');
      ok(!/fv-raggi|fv-stella|fx-anello/.test(h0) && n(h3, /fv-stella/g) === 10 && n(h3, /class="fv-raggi/g) === 1 && n(h3, /fx-anello/g) === 1 &&
         n(h8, /class="fv-raggi/g) === 2 && n(h8, /fx-anello/g) === 3 && n(h8, /fv-stella/g) === 20 && n(h8, /fx-scint/g) === 5 && /fv-mistero/.test(E('fondCoppaGrande(5, true, 4)')),
         'Progressi: l\'effetto cresce con la lega (Legno senza raggi né stelline, Oro 10 stelline e un anello, Olimpico doppi raggi, 3 anelli, 20 stelline e le scintille)'); }
    /* la riga aperta (Marco, 03/12/2026: «quando si clicca su un record… espande il trofeo con i dettagli del record ed una piccola animazione») */
    E('FOND_APERTO=""; renderProgressi()'); await settle(100);
    riga().click(); await settle(100);
    { const a = riga(), v = a.querySelector('.fond-vetrina'), tx = v ? v.textContent.replace(/\s+/g, ' ') : '';
      ok(a.classList.contains('aperta') && a.classList.contains('anima') && a.getAttribute('aria-expanded') === 'true' && a.querySelector('.fond-coppa .fv-volo .coppa.l' + iSq) && a.querySelector('.fv-raggi') &&
         a.querySelectorAll('.fv-stelle .fv-stella').length === E('fxLega(' + iSq + ').s') && a.querySelector('.fv-lucido') && a.querySelector('.fond-coppa.lv' + iSq) && /385/.test(a.querySelector('.fond-d .lega-pc').textContent) &&
         /più forte di 88 adulti su 100/.test(tx) && /Massimale stimato\s*140,0 kg\s*da 120 kg × 5 · settimana del/.test(tx) && /Carico più alto\s*120 kg × 5/.test(tx) && /mancano 3,\d kg/.test(tx) && /Oro 143 kg/.test(tx) &&
         a.querySelector('.fv-traccia.l' + iSq + ' > span') && E('progEx') === 'Squat con bilanciere' && d.querySelectorAll('#panel-progressi .fond-riga.aperta').length === 1,
         'Progressi: un clic sulla riga del record la apre: coppa grande nella vetrina coi raggi, riflesso e stelline, la percentuale, massimale e carico più alto, la barra verso l\'Oro (e l\'esercizio va nel grafico)'); }
    E('renderProgressi()'); await settle(100);
    ok(riga().classList.contains('aperta') && !riga().classList.contains('anima') && !riga().querySelector('.fv-stelle') && !riga().querySelector('.fv-lucido') && riga().querySelector('.fv-raggi'),
       'Progressi: ridisegnando, la riga resta aperta ma l\'animazione non riparte');
    riga().dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await settle(100);
    ok(!riga().classList.contains('aperta') && !d.querySelector('#panel-progressi .fond-vetrina') && riga().getAttribute('aria-expanded') === 'false' && d.activeElement === riga(),
       'Progressi: un altro clic (anche con Invio) la chiude e il fuoco resta sulla riga');
    const mm0 = w.matchMedia; w.matchMedia = q => ({ matches: /reduce/.test(q), addListener(){}, removeListener(){} });
    riga().click(); await settle(100);
    ok(riga().classList.contains('aperta') && !riga().classList.contains('anima') && !riga().querySelector('.fv-stelle'), 'Progressi: con «riduci animazioni» la riga si apre ferma');
    w.matchMedia = mm0; E('FOND_APERTO=""; renderProgressi()'); await settle(100); }
  E('DOC.dati_utente.sesso=""; renderProgressi()'); await settle(150);
  { const s2 = [...d.querySelectorAll('#panel-progressi .rec-box .fond-riga')].find(r => /Squat/.test(r.querySelector('.pr-ex').textContent));
    ok(E('legaRecord("Squat con bilanciere").no') === 'sesso' && s2.querySelector('.lega-pc.nd') && /senza lega/.test(s2.textContent) && s2.querySelector('.coppa.vuota'),
       'Progressi: senza il sesso nel profilo niente lega («senza lega», col motivo nel suggerimento)'); }
  E('DOC.dati_utente.sesso="M"; renderProgressi()'); await settle(150);
  d.querySelector('#panel-progressi .rec-box [data-spieg="record-leghe"]').click(); await settle(40);
  ok(/Leghe dei record/.test(d.getElementById('modal').textContent) && d.querySelectorAll('#modal .lega-gal .lg-c img.coppa').length === 9 && /99,99 %/.test(d.querySelector('#modal .lega-gal').textContent) && d.querySelectorAll('#modal .lega-gal .lega-pc.l8').length === 1 && /FitnessVolt/.test(d.getElementById('modal').textContent),
     'Progressi: il «?» apre la nota delle leghe, in fondo le leghe in ordine con la coppa, la percentuale e i punti');
  E('closeModal()');
  /* al telefono: storia (una serie per settimana), peso del corpo, quote, giorni fatti; il PC unisce i gesti del telefono */
  const sj = JSON.parse(E('JSON.stringify(costruisciSchedaJSON({}, true))'));
  ok(sj.storia && sj.storia['Squat con bilanciere'].length === 5 && J(sj.storia['Squat con bilanciere'][4]) === J([202644, 120, 5, null]) && sj.corpoSett['202644'] === 80 &&
     sj.quote['Trazioni alla sbarra (pull-up)'] === 1 && !sj.quote['Squat con bilanciere'] && Object.keys(sj.fatti).length === 7 && sj.e1rm === 'epley' && sj.rirNel1rm === false,
     'al telefono: storia [settimana, kg, rip, RIR], peso del corpo per settimana, quota del corpo delle trazioni, giorni fatti, formula del massimale (solo dati grezzi)');
  { const D = { scheda: { settimanale: [] } };
    const ev = (v, ora) => ({ tipo: 'tms-allenamento', id: 'allen|k|' + ora, chiave: '202649|Giorno 1|2026-12-01', s: 202649, g: 'Giorno 1', d: '2026-12-01', p: 3, v, ora });
    w.__D = D; w.__L = [ev(1, '2026-12-01T10:00:00Z'), ev(0, '2026-12-01T12:00:00Z')];
    const n1 = E('telFattiUnisci(window.__D, window.__L)'); w.__L = [ev(1, '2026-12-01T11:00:00Z')]; const n2 = E('telFattiUnisci(window.__D, window.__L)');
    ok(n1 === 2 && n2 === 0 && D.scheda.fatti['202649|Giorno 1|2026-12-01'].v === 0 && D.scheda.fatti['202649|Giorno 1|2026-12-01'].t === '2026-12-01T12:00:00Z',
       'PC: vince il gesto più recente del telefono (un «fatto» vecchio arrivato dopo non rimette un giorno tolto)');
    w.__E = ev(1, 'x'); const buono = E('pulisciFatto(window.__E)'); w.__E = Object.assign(ev(1, 'x'), { d: 'ieri' }); const cattivo1 = E('pulisciFatto(window.__E)');
    w.__E = Object.assign(ev(1, 'x'), { v: 2 }); const cattivo2 = E('pulisciFatto(window.__E)');
    ok(buono === true && cattivo1 === false && cattivo2 === false, 'PC: un evento dei giorni fatti con data o valore sbagliati si scarta'); }
  /* traduzioni EN delle scritte nuove del PC */
  { const sorg = fs.readFileSync(path.join(ROOT, 'src', 'app', '08b-leghe.js'), 'utf8'), chiavi = new Set(['Legno', 'Bronzo', 'Argento', 'Oro', 'Platino', 'Diamante', 'Campione', 'Titano', 'Olimpico', 'giorno', 'giorni', 'donne', 'uomini']);
    for (const m of sorg.matchAll(/\bt\('((?:[^'\\]|\\.)*)'\)/g)) chiavi.add(m[1].replace(/\\'/g, '\''));
    const senza = [...chiavi].filter(k => typeof E('EN[' + J(k) + ']') !== 'string');
    ok(senza.length === 0, 'EN: le scritte di leghe, fondamentali e serie hanno la traduzione (' + chiavi.size + ')' + (senza.length ? ' -> mancano: ' + senza.join(' | ') : '')); }
  ok(E('SPIEG_EN["record-leghe"].s.length===SPIEG["record-leghe"].s.length && SPIEG_EN["costanza"].s.length===SPIEG["costanza"].s.length'), 'note: record-leghe e costanza in italiano e in inglese con le stesse sezioni');

  /* ── il telefono: stessi calcoli, stesse coppe ── */
  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.16.0', modificabile: true, rpe: false, profilo: { slug: 'lea', nome: 'Lea' }, esportata: dl(oggi),
    corpo: { altezza: 180, sesso: 'M', peso: 80 }, riscaldamento: [], ultima: {}, video: {}, dieta: null,
    righe: [{ giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 125, rest: '3:00', rir: null, test: false, note: '', video: '' },
            { giorno: 'Giorno 2', esercizio: 'Trazioni alla sbarra (pull-up)', serie: 3, rip: 8, peso: 10, rest: '2:00', rir: null, test: false, note: '', video: '' }] };
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang', 'it'); win.localStorage.setItem('tms-scheda-corrente', J(scheda)); win.scrollTo = () => {}; } });
  await settle(300);
  const sw = sub.window, sd = sw.document, T = s => sw.eval(s), telErr = [];
  sw.addEventListener('error', e => telErr.push(String(e.message)));
  sw.__X = { storia: sj.storia, corpoSett: sj.corpoSett, quote: sj.quote, e1rm: 'epley', rirNel1rm: false, fatti: F };
  T('SCHEDA.collegata=true; SCHEDA.extra=window.__X; SCHEDA.sync={settimana:202649}; avvia()'); await settle(80);
  const punti = [['squat', 'M', 80, 140], ['bench-press', 'F', 62, 55], ['deadlift', 'M', 95, 250], ['pull-up', 'M', 72, 100], ['overhead-press', 'F', 58, 40]];
  ok(punti.every(p => T('legaQuota(' + p.map(x => J(x)).join(',') + ')') === E('legaQuota(' + p.map(x => J(x)).join(',') + ')')) &&
     [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8].every(i => T('coppaHtml(' + i + ')') === C(i)) && [0, 1, 4, 13, 26, 52].every(g => T('serieImg(' + g + ')') === E('serieImg(' + g + ')')),
     'telefono: le stesse percentuali del PC, le stesse coppe e gli stessi manubri (coppaHtml e serieImg uguali)');
  ok(T('JSON.stringify(serieStoricoLunedi())') === E('JSON.stringify(serieStoricoLunedi())') && T('serieCostanza("2026-11-24").settimane') === 8 && T('serieCostanza("2026-11-24").dal') === '2026-09-28' &&
     T('serieCostanza("2026-11-24").settimane') === E('serieCostanza(' + J(F) + ', "2026-11-24", serieStoricoLunedi()).settimane') && T('serieCostanza("2026-12-03").settimane') === 0,
     'telefono: la serie di costanza dai giorni mandati dal PC e dalle settimane della storia, con la stessa regola del PC (5 dello Storico + 3 segnate = 8 settimane / azzerata)');
  ok(!sd.getElementById('serie-cost').hidden && sd.getElementById('serie-n').textContent === String(T('serieCostanza().settimane')) && sd.querySelector('#serie-riga [data-info="costanza"]') &&
     sd.getElementById('serie-img').getAttribute('src') === T('serieImg(serieCostanza().settimane)') && sd.querySelector('#serie-riga img.serie-img'),
     'telefono: il manubrio della tappa col numero dei giorni nella card Allenamento e la riga con la «i»');
  T('recApri()'); await settle(60);
  const rr = [...sd.querySelectorAll('#rec-lista .rec-riga')], rsq = rr.find(r => /Squat/.test(r.textContent));
  const fv = sd.querySelector('#rec-body a[href*="fitnessvolt.com/strength-standards"]');
  ok(rr.length === 2 && rsq && rsq.querySelector('.lega-c .coppa.l2') && /Argento/.test(rsq.querySelector('.lega.l2').textContent) && fv && /Powered by FitnessVolt/.test(fv.textContent),
     'telefono: I miei record con coppa e lega (Squat Argento) e l\'attribuzione «Powered by FitnessVolt»');
  T('REC_SEL="Squat con bilanciere"; renderRec()'); await settle(40);
  ok(/385/.test(sd.querySelector('.rec-testa .lega.l2').textContent) && sd.querySelector('.rec-testa .lega-c.grande .coppa.l2') && sd.querySelector('svg.rec-graf') && /Oro da 143 kg/.test(sd.getElementById('rec-body').textContent),
     'telefono: il dettaglio con la coppa grande, Argento 385, l\'andamento e «Oro da 143 kg»');
  ok(sd.querySelector('.rec-testa.rec-vetrina .rv-raggi') && !sd.querySelector('.rec-vetrina.anima') && !sd.querySelector('.rv-stelle') && sd.querySelector('.rv-barra .rv-traccia i'),
     'telefono: aperto senza toccare la riga, la vetrina della coppa è ferma (raggi e barra verso l\'Oro, niente stelline)');
  /* la vetrina del record (Marco, 03/12/2026: «quando si clicca su un record… espande il trofeo con i dettagli del record ed una piccola animazione») */
  T('REC_SEL=""; renderRec()'); await settle(20);
  [...sd.querySelectorAll('#rec-lista .rec-riga')].find(r => /Squat/.test(r.textContent)).click(); await settle(40);
  { const vt = sd.querySelector('.rec-testa.rec-vetrina');
    ok(T('REC_SEL') === 'Squat con bilanciere' && vt && vt.classList.contains('anima') && vt.querySelector('.rv-volo .coppa.l2') && vt.querySelector('.rv-raggi') && vt.querySelector('.rv-lucido') &&
       vt.querySelectorAll('.rv-stelle .fe-stella').length === T('fxLega(2).s') && vt.querySelector('.rv-scena.lv2') && /385/.test(vt.querySelector('.rv-punti').textContent) && /1RM 140 kg/.test(vt.textContent) && sd.querySelector('.rv-barra .rv-traccia i') && T('REC_ANIMA') === null,
       'telefono: toccando la riga del record la coppa si apre nella vetrina coi raggi, il riflesso, le stelline, la lega col punteggio e la barra verso l\'Oro'); }
  { const n = (h, re) => (h.match(re) || []).length, v0 = T('recVetrina({i:0, punti:50}, true)'), v8 = T('recVetrina({i:8, punti:950}, true)'), f8 = T('festaPremio("", "", "", 1000, 8)');
    ok(!/rv-raggi|fe-stella|fx-anello/.test(v0) && n(v8, /class="rv-raggi/g) === 2 && n(v8, /fx-anello/g) === 3 && n(v8, /fe-stella/g) === 20 && /lv5/.test(T('recVetrina({i:5, punti:650}, true)')) &&
       /fe-scena lv8/.test(f8) && n(f8, /class="fe-raggi[ "]/g) === 2 && n(f8, /fx-anello/g) === 3 && /fe-scena lv6/.test(T('festaTappaHtml(26)')),
       'telefono: l\'effetto cresce con la lega anche qui (Legno senza raggi né stelline, Olimpico doppi raggi, 3 anelli e 20 stelline; la festa nel colore della lega, le tappe coi livelli)'); }
  T('renderRec()'); await settle(20);
  ok(sd.querySelector('.rec-vetrina .rv-raggi') && !sd.querySelector('.rec-vetrina.anima') && !sd.querySelector('.rv-stelle'), 'telefono: ridisegnando il dettaglio l\'animazione della vetrina non riparte');
  sw.matchMedia = () => ({ matches: true });
  T('REC_SEL=""; renderRec()'); await settle(20);
  [...sd.querySelectorAll('#rec-lista .rec-riga')].find(r => /Squat/.test(r.textContent)).click(); await settle(40);
  ok(T('REC_SEL') === 'Squat con bilanciere' && sd.querySelector('.rec-vetrina') && !sd.querySelector('.rec-vetrina.anima') && !sd.querySelector('.rv-stelle'), 'telefono: con «riduci animazioni» la vetrina si apre ferma');
  delete sw.matchMedia;
  /* record col 1RM stimato o col massimale effettivo anche qui (Marco, 03/12/2026: «stessa cosa anche per telefono») */
  T('REC_SEL=""; renderRec()'); await settle(20);
  { const bt = m => sd.querySelector('#rec-body .rec-modo [data-rec-modo="' + m + '"]'), rq = () => [...sd.querySelectorAll('#rec-lista .rec-riga')].find(r => /Squat/.test(r.textContent));
    ok(T('recModoTel()') === 'rm' && bt('rm') && bt('max') && bt('rm').classList.contains('on') && bt('rm').getAttribute('aria-pressed') === 'true' && !bt('max').classList.contains('on') &&
       sd.querySelector('#rec-body .rec-modo[role="group"]') && /1RM stimato/.test(bt('rm').textContent) && /Massimale effettivo/.test(bt('max').textContent),
       'telefono: in cima a I miei record la scelta «1RM stimato | Massimale effettivo», di serie il 1RM');
    const iM = T('recLega("Squat con bilanciere", recMigliore(recPunti("Squat con bilanciere", null, "max"), "max"), "max").i');
    bt('max').click(); await settle(30);
    ok(T('recModoTel()') === 'max' && sw.localStorage.getItem('tms-rec-modo') === 'max' && bt('max').classList.contains('on') && sd.activeElement === bt('max') && rq().querySelector('.lega-c .coppa.l' + iM) &&
       iM === E('legaRecord("Squat con bilanciere", "Squat con bilanciere", 0, undefined, "max").i') && /Il carico più alto sollevato/.test(sd.querySelector('#rec-body .sez-nota').textContent) &&
       /120 kg × 5/.test(rq().textContent) && /lega migliore/.test(sd.getElementById('meta-rec').textContent),
       'telefono: col «Massimale effettivo» la coppa viene dal carico più alto (Squat 120 kg × 5, la stessa lega del PC: ' + T('tt(LEGHE_NOMI[' + iM + '])') + ')');
    ok(T('(function(){ var x=[recSerie("Squat con bilanciere", 130, 2, null, 80), recSerie("Squat con bilanciere", 130, 3, null, 80), recSerie("Squat con bilanciere", 125, 8, null, 80)]; var b=recMigliore(x, "max"), c=recMigliore(x, "rm"); return b.kg+"x"+b.rip+"|"+c.kg+"x"+c.rip; })()') === '130x3|125x8',
       'telefono: il massimale effettivo è il carico più alto (a pari carico con più ripetizioni), il 1RM stimato la serie col massimale più alto');
    T('REC_SEL="Squat con bilanciere"; renderRec()'); await settle(30);
    ok(sd.querySelector('.rec-testa .rec-n').textContent === '120 kg' && /× 5 · 1RM 140 kg/.test(sd.querySelector('.rec-testa').textContent) && sd.querySelector('.rec-testa .lega.l' + iM) &&
       /Andamento del carico più alto/.test(sd.getElementById('rec-body').textContent) && sd.querySelector('svg.rec-graf'),
       'telefono: nel dettaglio col massimale effettivo in grande il carico (120 kg), sotto ripetizioni e 1RM, e l\'andamento del carico più alto');
    T('REC_SEL=""; renderRec()'); await settle(20);
    bt('rm').click(); await settle(30);
    ok(T('recModoTel()') === 'rm' && rq().querySelector('.coppa.l2') && /Il massimale stimato più alto/.test(sd.querySelector('#rec-body .sez-nota').textContent), 'telefono: tornando al 1RM stimato torna l\'Argento'); }
  T('infoApri("record-leghe")'); await settle(20);
  ok(sd.querySelectorAll('#info-corpo .lega-gal .lg-c img.coppa').length === 9 && sd.querySelectorAll('#info-corpo .lega-gal .lega.l8').length === 1, 'telefono: anche qui la nota finisce con le leghe in ordine e le coppe');
  T('infoChiudi(); REC_SEL=""; recApri(); apriGiorno(0)'); await settle(40);
  T('(function(){ var p=$("p-0"); p.value="130"; TOCCATI.add("p-0"); aggiornaStato(); })()'); await settle(30);
  ok(!sd.querySelector('.ex-rec[data-rid="0"]').hidden && /Oggi\s*1\s*record/.test(sd.getElementById('recoggi-0').textContent), 'telefono: 130 kg × 5 supera la settimana migliore → «Record» sulla riga e «Oggi 1 record» nella Fine');
  T('(function(){ var c=$("fatto-0"); if(c){ c.checked=true; TOCCATI.add("fatto-0"); } aggiornaStato(); })()'); await settle(30);
  { const reg = JSON.parse(sw.localStorage.getItem('tms-allen-lea') || '{}'), voci = Object.values(reg.e || {});
    ok(voci.length === 1 && voci[0].v === 1 && voci[0].g === 'Giorno 1' && voci[0].s === 202649 && voci[0].p === 2 && voci[0].d === dl(new Date()),
       'telefono: «Giorno completato» finisce nel registro dei giorni fatti (settimana, giorno, data, giorni in programma)'); }
  /* le feste: solo da un gesto del cliente, confrontando il prima e il dopo */
  ok(!sd.getElementById('festa') || sd.getElementById('festa').style.display !== 'block', 'telefono: la spunta messa dal programma (non dal cliente) non fa partire nessuna festa');
  T('$("fatto-0").checked=false; aggiornaStato()'); await settle(20);
  T('(function(){ var c=$("fatto-0"); c.checked=true; c.dispatchEvent(new Event("input",{bubbles:true})); })()'); await settle(30);
  { const fe = sd.getElementById('festa');
    ok(fe && fe.style.display === 'block' && fe.querySelector('.fe-lega.l3') && /Oro/.test(fe.querySelector('.fe-lega').textContent) && /Squat con bilanciere/.test(fe.querySelector('.fe-titolo').textContent) &&
       fe.querySelector('.fe-vecchia img.coppa.l2') && fe.querySelector('.fe-nuova img.coppa.l3') && /più forte di/.test(fe.textContent) && /Prossima lega: Platino/.test(fe.textContent) &&
       fe.querySelector('.fe-continua') && fe.querySelectorAll('.fe-stella').length === Math.max(8, T('fxLega(3).s')) && fe.querySelector('.fe-scena.lv3') && fe.querySelectorAll('.fx-anello').length === T('fxLega(3).a') && !fe.classList.contains('fermo'),
       'telefono: «Giorno completato» con lo squat da Argento a Oro → la festa a tutto schermo: la coppa d\'argento che lascia il posto a quella d\'oro, la lega, il record, la lega dopo');
    fe.querySelector('.fe-continua').click(); await settle(20);
    ok(fe.style.display === 'none' && fe.innerHTML === '', 'telefono: «Continua» chiude la festa'); }
  T('$("fatto-0").checked=false; aggiornaStato()'); await settle(20);
  T('(function(){ var c=$("fatto-0"); c.checked=true; c.dispatchEvent(new Event("input",{bubbles:true})); })()'); await settle(30);
  ok(sd.getElementById('festa').style.display !== 'block', 'telefono: togliendo e rimettendo la spunta la stessa lega non si festeggia due volte');
  T('recApri()'); await settle(40);
  { const r1 = [...sd.querySelectorAll('#rec-lista .rec-riga')].find(r => /Squat/.test(r.textContent));
    ok(r1.classList.contains('sale') && r1.querySelector('.lc-v .coppa.l2') && r1.querySelector('.lc-n .coppa.l3') && r1.querySelector('.lega.l3.lc-pn') && /nuova lega/.test(r1.textContent),
       'telefono: aprendo I miei record la coppa dello squat gira da Argento a Oro, con «nuova lega»');
    T('renderRec()'); await settle(20);
    const r2 = [...sd.querySelectorAll('#rec-lista .rec-riga')].find(r => /Squat/.test(r.textContent));
    ok(!r2.classList.contains('sale') && r2.querySelector('.lega-c .coppa.l3'), 'telefono: la volta dopo la riga è normale, con la coppa d\'oro'); }
  T('mostra("home"); apriGiorno(0)'); await settle(30);
  T('FESTA_MODO=""; $("fatto-0").checked=false; festeControlla(3); $("fatto-0").checked=true; FESTA_MODO="subito"; festeControlla(4); FESTA_MODO=""'); await settle(20);
  { const fe = sd.getElementById('festa');
    ok(fe.style.display === 'block' && /Un mese di fila/.test(fe.textContent) && /Nuova tappa/.test(fe.textContent) && fe.querySelectorAll('.fe-nodo-n').length === 5 &&
       fe.querySelector('.fe-nodo-n.forte').textContent === '4' && /prossima tappa: 13 settimane/.test(fe.textContent) &&
       fe.querySelector('.fe-vecchia img').getAttribute('src') === T('serieImg(3)') && fe.querySelector('.fe-nuova img').getAttribute('src') === T('serieImg(4)') &&
       fe.querySelector('.fe-rullo').textContent === '34',
       'telefono: la serie che arriva a 4 settimane → la festa del manubrio («Un mese di fila», le tappe, il numero da 3 a 4)');
    T('risali()'); await settle(20);
    ok(fe.style.display === 'none', 'telefono: il tasto indietro chiude la festa'); }
  T('FESTA_MODO=""; $("fatto-0").checked=false; festeControlla(4); $("fatto-0").checked=true; FESTA_MODO="subito"; festeControlla(5); FESTA_MODO=""'); await settle(20);
  { const av = sd.getElementById('serie-avviso');
    ok(av && !av.hidden && /5 settimane di fila/.test(av.textContent) && /prossima tappa: 13 settimane/.test(av.textContent) && av.querySelector('img').getAttribute('src') === T('serieImg(5)') &&
       (!sd.getElementById('festa') || sd.getElementById('festa').style.display !== 'block'),
       'telefono: la serie che sale di una settimana (non una tappa) → l\'avviso in basso, senza festa a tutto schermo');
    av.click(); await settle(10);
    ok(av.hidden, 'telefono: un tocco chiude l\'avviso'); }
  sw.matchMedia = () => ({ matches: true });
  T('festaApri({tipo:"tappa", n:13})'); await settle(10);
  ok(sd.getElementById('festa').classList.contains('fermo') && /Tre mesi di fila/.test(sd.getElementById('festa').textContent), 'telefono: con «riduci animazioni» la festa si apre ferma sull\'immagine finale');
  T('festaChiudi()'); delete sw.matchMedia;
  ok(telErr.length === 0, 'telefono G34: nessun errore' + (telErr.length ? ' -> ' + telErr.join(' | ') : ''));
  ok(errors.length === 0, 'G34 sul PC: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  sub.window.close(); dom.window.close();
}

console.log('--- T26: G34 · leghe della corsa e del vogatore (PC e telefono) ---');
{
  /* 05/12/2026, Marco: «applichiamo lo stesso sistema di leghe per la parte di cardio», partendo dalla corsa. Tempo → VDOT
     (Daniels e Gilbert) → quota di adulti dello stesso sesso con un VO2max più basso (FRIEND, LEGHE_MOD.corsa). Autosufficiente. */
  const J = o => JSON.stringify(o), PWA = path.join(ROOT, 'app-android', 'web', 'index.html');
  const fsmem = makeTmsFS();
  await fsmem.writeFile('TMS_Dati/profili.json', J({ list: [{ slug: 'rui', nome: 'Rui', creato: '2026-01-01' }], active: 'rui' }));
  await fsmem.writeFile('TMS_Dati/rui/scheda.json', J({ settimanale: [{ giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', note: '', serie: 3, rip: 5, peso: 100, rest: '3:00' }], mensile: [] }));
  await fsmem.writeFile('TMS_Dati/rui/storico.json', J([]));
  await fsmem.writeFile('TMS_Dati/rui/corpo.json', J({ dati_utente: { nome: 'Rui', sesso: 'M', nascita: '1990-01-01', peso: 75, altezza: 178 } }));
  await fsmem.writeFile('TMS_Dati/rui/alimentazione.json', J({ bulk: [], mant: [], cut: [] }));
  const { dom, errors } = await load({ idb: makeIDB(), tmsFS: fsmem, fsa: true });
  await settleConnect(dom, fsmem); await settle(200);
  const w = dom.window, d = w.document, E = s => w.eval(s); w.alert = () => {}; w.confirm = () => true;
  /* il modello: l'esempio della nota (uomo, 5 km in 20:00) e le soglie mostrate */
  const L20 = JSON.parse(E('(function(){ var L=corsaLega(CORSA_RIGHE[0], {sec:1200}, "M"); return JSON.stringify({V:L.V, q:L.q, i:L.i, p:L.punti, oro:corsaSoglia(L, L.prossima)}); })()'));
  ok(Math.abs(L20.V - 49.8) < 0.05 && Math.abs(L20.q - 0.857) < 0.001 && L20.i === 2 && L20.p === 360 && L20.oro === '19:03',
     'corsa: l\'esempio della nota (uomo, 5 km in 20:00) = VDOT 49,8, 85,7 %, Argento 360, Oro da 19:03 (' + J(L20) + ')');
  { let cresce = true, prima = -1; for (let s = 2400; s >= 780; s -= 30) { const p = E('corsaLega(CORSA_RIGHE[0], {sec:' + s + '}, "M").punti'); if (p < prima) cresce = false; prima = p; }
    ok(cresce && E('corsaQuota("F", 45)') > E('corsaQuota("M", 45)') && E('corsaLega(CORSA_RIGHE[0], {sec:755}, "M").i') === 8 && E('corsaLega(CORSA_RIGHE[0], {sec:1800}, "M").i') === 0 &&
       E('corsaLega(CORSA_RIGHE[4], {m:2800}, "M").i') === E('corsaLega(CORSA_RIGHE[0], {sec:corsaTempoPer(5000, corsaVdot(2800, 720))}, "M").i'),
       'corsa: il punteggio cresce col tempo più veloce; a parità di VO2max una donna è più rara; 12:35 sui 5 km è Olimpico, 30:00 Legno; il Cooper usa la stessa scala'); }
  ok(E('corsaVdot(42195, 6*3600)') > 0 && E('corsaVdot(5000, 100)') === null && E('corsaVdot(5000, 700)') <= 95,
     'corsa: VDOT anche per le maratone oltre le 5 ore, niente sotto i 3 minuti e mezzo, al massimo 95');
  /* il tratto più veloce dal GPS: 3 km a 3 m/s, 6 km a 4 m/s, 3 km a 3 m/s (un punto ogni 10 m) */
  const PTS = []; for (let x = 0; x <= 12000; x += 10) { const t = x <= 3000 ? x / 3 : x <= 9000 ? 1000 + (x - 3000) / 4 : 2500 + (x - 9000) / 3; PTS.push([Math.round(t * 1000), 45 + x / 111195, 11]); }
  w.__P = PTS; const MG = JSON.parse(E('JSON.stringify(sgMigliori(window.__P))'));
  ok(MG.length === 2 && MG[0][0] === 5000 && Math.abs(MG[0][1] - 1250) <= 2 && MG[1][0] === 10000 && Math.abs(MG[1][1] - 2833) <= 3,
     'GPS: il tratto più veloce di 5 km dentro una corsa di 12 km (1250 s nel pezzo a 4 m/s) e di 10 km (2833 s); niente mezza (' + J(MG) + ')');
  /* le corse del Cardio e Test e gare */
  E('DOC.dati_utente.cardio_test=[{id:"tA",data:"2026-10-12",tipo:"gara",m:10000,sec:2700},{id:"tB",data:"2026-11-02",tipo:"cooper",m:2800},{id:"tOld",data:"2026-06-01",tipo:"gara",m:5000,sec:1500}]');
  E('(function(){ var c=cardioList(); c.push({id:"cX",data:"2026-11-20",tipo:"Corsa",variante:"Strada",distanza:5.1,durata:21}); c.push({id:"cT",data:"2026-11-21",tipo:"Corsa",variante:"Trail",distanza:5,durata:17});' +
    'c.push({id:"cN",data:"2026-11-22",tipo:"Tapis roulant",distanza:5,durata:17}); var s={id:"cY",data:"2026-11-28",tipo:"Corsa",distanza:12,durata:52,grezzo:1}; sgAttacca(s, {migliori:[[5000,1235],[10000,2580]]}); c.push(s); })()');
  const CA = JSON.parse(E('JSON.stringify(corsaCandidati())'));
  ok(CA['5000'].length === 3 && CA['5000'].some(x => x.src === 'gps' && x.id === 'cY' && x.sec === 1235) && CA['5000'].some(x => x.src === 'seduta' && x.id === 'cX' && Math.abs(x.sec - 1235.29) < 0.01) &&
     CA['5000'].some(x => x.src === 'gara' && x.id === 'tOld') && !CA['5000'].some(x => x.id === 'cT' || x.id === 'cN') && CA['10000'].length === 2 && CA.cooper.length === 1 && CA['42195'].length === 0 &&
     E('Object.keys(cardioList().find(function(s){ return s.id==="cY"; })).indexOf("migliori")') === -1,
     'corsa: contano il tratto col GPS, la corsa scritta (5,1 km in 21 min → 20:35 sui 5 km), le gare e il Cooper; il trail e il tapis roulant no; i migliori tratti non si salvano');
  E('showTab("cardio")'); await settle(150);
  const righe = () => [...d.querySelectorAll('#panel-cardio .corsa-lat [data-corsa-riga]')], rg = k => d.querySelector('#panel-cardio [data-corsa-riga="' + k + '"]');
  ok(righe().length === 3 && /20:35/.test(rg('5000').textContent) && /4:07\/km/.test(rg('5000').textContent) && rg('5000').querySelector('.coppa.l2') && /Argento\s*340/.test(rg('5000').querySelector('.lega-pc').textContent) &&
     /Oro\s*19:03\s*·\s*−1:32/.test(rg('5000').querySelector('.fond-pross').textContent) && /43:00/.test(rg('10000').textContent) && /2800/.test(rg('cooper').textContent) && /Argento\s*2840 m\s*·\s*\+40 m/.test(rg('cooper').textContent) &&
     d.querySelector('#panel-cardio .corsa-lat [data-spieg="record-corsa"]') && !d.querySelector('#panel-cardio .corsa-lat .nascosta'),
     'PC Cardio: «Corsa · record e lega» con 5 km 20:35 (Argento 340, Oro da 19:03, −1:32), 10 km 43:00 e Cooper 2800 m (Argento da 2840 m, +40 m); la prima volta niente coppe nascoste');
  rg('5000').click(); await settle(100);
  { const a = rg('5000'), tx = ((a.querySelector('.fond-vetrina') || {}).textContent || '').replace(/\s+/g, ' ');
    ok(a.classList.contains('aperta') && a.classList.contains('anima') && /più in forma di 82 adulti su 100 \(uomini\)/.test(tx) && /48,2/.test(tx) && /corsa del 28\/11\/2026 · il tratto più veloce/.test(tx) &&
       /mancano 1:32/.test(tx) && a.querySelector('.fond-coppa .fv-volo .coppa.l2'),
       'PC Cardio: il clic apre la riga: coppa grande, «più in forma di 82 adulti su 100», VDOT 48,2, da dove viene il record e quanto manca all\'Oro'); }
  rg('5000').click(); await settle(80);
  ok(!rg('5000').classList.contains('aperta'), 'PC Cardio: un altro clic la chiude');
  /* la lega nuova si scopre con la coppa nascosta, come i fondamentali */
  E('(function(){ var V=legheViste(); V[activeProfile+"|corsa|5000"]={src:"gara", id:"tOld"}; legheVisteScrivi(V); renderCardio(); })()'); await settle(80);
  ok(rg('5000').classList.contains('nascosta') && rg('5000').querySelector('.fv-q') && d.querySelector('#panel-cardio .corsa-lat h4 .fond-notif') && !rg('10000').classList.contains('nascosta'),
     'PC Cardio: il record visto l\'ultima volta (gara di giugno, Bronzo) è sotto quello di adesso → coppa nascosta e «Nuova lega»');
  rg('5000').click(); await settle(100);
  ok(rg('5000').classList.contains('aperta') && rg('5000').classList.contains('svela') && /Bronzo\s*→\s*Argento/.test(rg('5000').querySelector('.fv-kicker').textContent) &&
     J(E('legheViste()[activeProfile+"|corsa|5000"]')) === J({ src: 'gps', id: 'cY' }),
     'PC Cardio: il clic la svela (Bronzo → Argento) e ricorda il record di adesso');
  E('CORSA_APERTA=""; DOC.dati_utente.sesso=""; renderCardio()'); await settle(60);
  ok(/senza lega/.test(rg('5000').textContent) && rg('5000').querySelector('.coppa.vuota'), 'PC Cardio: senza il sesso nel profilo niente lega');
  E('DOC.dati_utente.sesso="M"; renderCardio()'); await settle(60);
  /* al telefono solo dati scritti */
  const PT = JSON.parse(E('JSON.stringify(corsaPerTelefono())')), sj = JSON.parse(E('JSON.stringify(costruisciSchedaJSON({}, true))'));
  ok(PT.test.length === 3 && J(PT.test.find(x => x.id === 'tB')) === J({ id: 'tB', data: '2026-11-02', tipo: 'cooper', m: 2800, sec: 720 }) && J(PT.sedute) === J([{ id: 'cX', data: '2026-11-20', km: 5.1, min: 21 }]) &&
     J(sj.corpo.corsa) === J(PT),
     'al telefono: corpo.corsa con le gare e i test come sono scritti e la sola corsa scritta che entra in una riga (niente GPS, niente trail né tapis roulant)');
  { const sorg = fs.readFileSync(path.join(ROOT, 'src', 'app', '08c-leghe-corsa.js'), 'utf8'), chiavi = new Set(['10 km', 'Mezza maratona', 'Maratona', 'Test di Cooper']);
    for (const m of sorg.matchAll(/\bt\('((?:[^'\\]|\\.)*)'\)/g)) chiavi.add(m[1].replace(/\\'/g, '\''));
    const senza = [...chiavi].filter(k => typeof E('EN[' + J(k) + ']') !== 'string');
    ok(senza.length === 0, 'EN: le scritte delle leghe della corsa hanno la traduzione (' + chiavi.size + ')' + (senza.length ? ' -> mancano: ' + senza.join(' | ') : '')); }
  ok(E('SPIEG_EN["record-corsa"].s.length===SPIEG["record-corsa"].s.length && /19:03/.test(SPIEG["record-corsa"].s[3][1]) && /19:03/.test(SPIEG_EN["record-corsa"].s[3][1])'),
     'note: record-corsa in italiano e in inglese con le stesse sezioni e le soglie giuste');

  /* ── il telefono: stessi calcoli, I miei record con Pesi | Corsa, la festa ── */
  const oggi = new Date(), dl = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  const scheda = { tipo: 'tms-scheda', versione: 1, app: '1.19.0', modificabile: true, rpe: false, profilo: { slug: 'rui', nome: 'Rui' }, esportata: dl(oggi),
    corpo: { altezza: 178, sesso: 'M', peso: 75, corsa: sj.corpo.corsa }, riscaldamento: [], ultima: {}, video: {}, dieta: null,
    righe: [{ giorno: 'Giorno 1', esercizio: 'Squat con bilanciere', serie: 3, rip: 5, peso: 100, rest: '3:00', rir: null, test: false, note: '', video: '' }] };
  const sub = await JSDOM.fromFile(PWA, { runScripts: 'dangerously', url: 'https://tms.test/app/index.html',
    beforeParse(win){ win.localStorage.setItem('tms-scheda-lang', 'it'); win.localStorage.setItem('tms-scheda-corrente', J(scheda)); win.scrollTo = () => {}; } });
  await settle(300);
  const sw = sub.window, sd = sw.document, T = s => sw.eval(s), telErr = [];
  sw.addEventListener('error', e => telErr.push(String(e.message)));
  T('SCHEDA.collegata=true; avvia()'); await settle(80);
  const cmp = '(function(){ var out=[]; [[0,1200,"M"],[1,2580,"F"],[2,5400,"M"],[3,14400,"F"],[3,23000,"M"]].forEach(function(a){ var L=corsaLega(CORSA_RIGHE[a[0]], {sec:a[1]}, a[2]); out.push([L.V,L.q,L.i,L.punti,L.base,L.prossima]); }); var C=corsaLega(CORSA_RIGHE[4], {m:3100}, "F"); out.push([C.V,C.q,C.i,C.punti,C.base,C.prossima]); return JSON.stringify(out); })()';
  sw.__P = PTS;
  ok(T(cmp) === E(cmp) && T('JSON.stringify(gpsMigliori(window.__P))') === J(MG),
     'telefono: le stesse leghe del PC (VDOT, percentuale, lega, punti, soglie; anche la maratona oltre le 6 ore) e lo stesso tratto più veloce dal GPS');
  T('SEDUTE_FC=[{id:"p1",data:"2026-11-28",tipo:"Corsa",variante:"All’aperto",durata:52,grezzo:1},{id:"p2",data:"2026-11-29",tipo:"Corsa",variante:"Trail",durata:17,distanza:5}]; fcAttacca(SEDUTE_FC[0], {migliori:[[5000,1235],[10000,2580]]})');
  T('recApri()'); await settle(60);
  const vb = v => sd.querySelector('#rec-body [data-rec-vista="' + v + '"]');
  ok(T('recVista()') === 'pesi' && vb('pesi') && vb('corsa') && vb('pesi').classList.contains('on') && sd.querySelector('#rec-body .rec-modo [data-rec-modo="rm"]'),
     'telefono: in cima a I miei record la scelta «Pesi | Corsa», di serie i pesi');
  T('renderRecCard()');
  ok(/lega migliore Argento/.test(sd.getElementById('meta-rec').textContent), 'telefono: la card dei record guarda anche la lega della corsa (Argento sui 5 km)');
  vb('corsa').click(); await settle(40);
  const tr = () => [...sd.querySelectorAll('#rec-lista [data-corsa-apri]')], tk = k => sd.querySelector('#rec-lista [data-corsa-apri="' + k + '"]');
  ok(T('recVista()') === 'corsa' && sw.localStorage.getItem('tms-rec-vista') === 'corsa' && vb('corsa').classList.contains('on') && !sd.querySelector('#rec-body [data-rec-modo]') && !sd.getElementById('rec-scegli') &&
     tr().length === 3 && tk('5000').querySelector('.coppa.l2') && /20:35 · 4:07\/km · 28\/11\/2026/.test(tk('5000').textContent) && /43:00/.test(tk('10000').textContent) && /2800 m/.test(tk('cooper').textContent) &&
     sd.querySelector('#rec-body [data-info="record-corsa"]') && /FRIEND/.test(sd.querySelector('#rec-body .rec-fonte').textContent),
     'telefono: con «Corsa» una riga per 5 km (20:35, Argento), 10 km e Cooper, dalle corse del telefono e dai dati del PC (il trail no); niente scelta del modo né degli esercizi');
  tk('5000').click(); await settle(40);
  { const b = sd.getElementById('rec-body'), vt = sd.querySelector('.rec-testa.rec-vetrina'), tx = b.textContent.replace(/\s+/g, ' ');
    ok(T('REC_CORSA') === '5000' && vt && vt.classList.contains('anima') && vt.querySelector('.rv-volo .coppa.l2') && /340/.test(vt.querySelector('.rv-punti').textContent) && /20:35/.test(vt.textContent) && /VDOT 48,2/.test(vt.textContent) &&
       /più in forma di 82 adulti su 100 \(uomini\)/.test(tx) && /Oro da 19:03 \(mancano 1:32\)/.test(tx) && sd.querySelector('.rv-barra .rv-traccia.l2 i') &&
       sd.querySelectorAll('#rec-body .sal-kc-leg b').length === 3 && /Le migliori prove/.test(tx),
       'telefono: il dettaglio dei 5 km con la vetrina (coppa che vola, Argento 340), VDOT, «più in forma di 82 adulti su 100», «Oro da 19:03 (mancano 1:32)», la barra e le migliori prove'); }
  T('risali()'); await settle(30);
  ok(T('REC_CORSA') === '' && tr().length === 3, 'telefono: indietro torna all\'elenco della corsa');
  /* una corsa salvata che porta i 5 km all'Oro: la festa */
  T('FC.chiudi={data:"' + dl(oggi) + '", ora:"07:30", durataSec:1080, fcMedia:null, fcPicco:null, fc:[], passo:5, dispositivo:"", tipo:"Corsa", disc:"Corsa", variante:"Pista", distanza:5.0}; fcSalvaSeduta()'); await settle(80);
  { const fe = sd.getElementById('festa');
    ok(fe && fe.style.display === 'block' && fe.querySelector('.fe-lega.l3') && /5 km/.test(fe.querySelector('.fe-titolo').textContent) && /18:00 · 3:36\/km/.test(fe.querySelector('.fe-meta').textContent) &&
       /più in forma di/.test(fe.textContent) && /Prossima lega: Platino/.test(fe.textContent) && /17:40/.test(fe.textContent) && fe.querySelector('.fe-vecchia img.coppa.l2') && fe.querySelector('.fe-nuova img.coppa.l3'),
       'telefono: una corsa salvata coi 5 km in 18:00 → la festa a tutto schermo da Argento a Oro, col tempo, il passo e la soglia del Platino (17:40)');
    if (fe && fe.querySelector('.fe-continua')) { fe.querySelector('.fe-continua').click(); await settle(20); } }
  T('recApri()'); await settle(40);
  ok(T('recVista()') === 'corsa' && tk('5000').classList.contains('sale') && tk('5000').querySelector('.lc-n .coppa.l3') && /nuova lega/.test(tk('5000').textContent),
     'telefono: aprendo I miei record la coppa dei 5 km gira da Argento a Oro');
  T('SCHEDA.corpo.sesso=""; renderRec()'); await settle(20);
  ok(tk('5000').querySelector('.coppa.vuota'), 'telefono: senza il sesso niente lega');
  T('SCHEDA.corpo.sesso="M"');
  { const pg = fs.readFileSync(PWA, 'utf8'), a = pg.indexOf('LEGHE DELLA CORSA (05/12/2026'), z = pg.indexOf('/* scelta degli esercizi: con la storia');
    const chiavi = new Set(['Mezza maratona', 'Test di Cooper', 'Pesi', 'Corsa', 'Maratona']); for (const m of pg.slice(a, z).matchAll(/\btt\('((?:[^'\\]|\\.)*)'\)/g)) chiavi.add(m[1]);
    const senza = [...chiavi].filter(k => T('typeof TT.en[' + J(k) + ']') !== 'string');
    ok(a > 0 && z > a && senza.length === 0 && T('!!SAL_INFO.it["record-corsa"] && !!SAL_INFO.en["record-corsa"]'), 'telefono: le scritte della corsa in inglese (' + chiavi.size + ') e la nota «i» record-corsa' + (senza.length ? ' -> mancano: ' + senza.join(' | ') : '')); }
  /* ── il vogatore (05/12/2026, «corsa poi vogatore»): 2000 m, VO2max dalla formula di Concept2 col peso del giorno ── */
  { const Lv = JSON.parse(E('(function(){ var L=corsaLega(VOGA_RIGA, {sec:450, kg:80}, "M"); return JSON.stringify({V:L.V, q:L.q, i:L.i, p:L.punti, oro:corsaSoglia(L, L.prossima), manca:corsaManca(L), passo:corsaPassoTesto(L)}); })()'));
    ok(Math.abs(Lv.V - 49.375) < 1e-9 && Math.abs(Lv.q - 0.849) < 0.001 && Lv.i === 2 && Lv.p === 355 && Lv.oro === '7:12' && Lv.manca === '−0:18' && Lv.passo === '1:53/500 m' &&
       Math.abs(E('vogaVO2(510, 62, "F")') - 37.98) < 0.01 && E('corsaLega(VOGA_RIGA, {sec:1100, kg:80}, "M").no') === 'fuori' && E('corsaLega(VOGA_RIGA, {sec:450, kg:0}, "M").no') === 'peso' &&
       E('corsaLega(VOGA_RIGA, {sec:450, kg:80}, "").no') === 'sesso',
       'vogatore: l’esempio della nota (uomo di 80 kg, 2000 m in 7:30 → VO2max 49,4, Argento 355, Oro da 7:12, −0:18, 1:53/500 m) e la donna di 62 kg in 8:30 (38,0); fuori dai dati, senza peso e senza sesso niente lega (' + J(Lv) + ')'); }
  E('DOC.dati_utente.peso=80; DOC.pesate=[{data:"2026-11-10", ora:"07:00", peso:72}]; DOC.dati_utente.voga_test=[{id:"vt1", data:"2026-11-15", sec:452}, {id:"vbad", data:"2026-11-16", sec:200}];' +
    '(function(){ var c=cardioList(); c.push({id:"vA",data:"2026-11-05",tipo:"Vogatore",variante:"Al chiuso",distanza:2,durata:7.75}); c.push({id:"vB",data:"2026-11-06",tipo:"Vogatore",variante:"Canottaggio",distanza:2,durata:7});' +
    'c.push({id:"vC",data:"2026-11-07",tipo:"Vogatore",distanza:5,durata:22}); })()');
  { const CV = JSON.parse(E('JSON.stringify(corsaCandidati().voga2000)'));
    ok(CV.length === 2 && CV.some(x => x.id === 'vA' && x.src === 'vseduta' && Math.abs(x.sec - 465) < 1e-9 && x.kg === 80) && CV.some(x => x.id === 'vt1' && x.src === 'vtest' && x.sec === 452 && x.kg === 72) &&
       E('cfTestList().length') === 3 && E('cfTestUsato().id') === 'tB' && E('vogaPesoAl("2026-11-15")') === 72 && E('vogaPesoAl("2026-11-01")') === 80,
       'vogatore: contano la seduta di 2 km (7:45) e la prova di 2000 m, ognuna col peso del suo giorno (80 kg dal profilo, 72 dalla pesata del 10/11); la barca, i 5 km e il tempo impossibile no; gare e andature della corsa non cambiano'); }
  const LV = JSON.parse(E('(function(){ var b=corsaMigliore(VOGA_RIGA, corsaCandidati().voga2000), L=corsaLega(VOGA_RIGA, b, "M"); return JSON.stringify({id:b.id, kg:b.kg, V:L.V, i:L.i, p:L.punti, pross:corsaSoglia(L, L.prossima), manca:corsaManca(L)}); })()'));
  E('CORSA_APERTA=""; renderCardio()'); await settle(60);
  const rv = () => d.querySelector('#panel-cardio .voga-lat [data-corsa-riga="voga2000"]');
  ok(LV.id === 'vt1' && Math.abs(LV.V - 54.444) < 0.01 && LV.i === 3 && LV.pross === '7:17' && LV.manca === '−0:15' && rv() && /7:32/.test(rv().textContent) && /1:53\/500 m/.test(rv().textContent) &&
     rv().querySelector('.coppa.l3') && new RegExp('Oro\\s*' + LV.p).test(rv().querySelector('.lega-pc').textContent) && /Platino\s*7:17\s*·\s*−0:15/.test(rv().querySelector('.fond-pross').textContent) &&
     d.querySelector('#panel-cardio .voga-lat [data-spieg="record-voga"]') && d.querySelectorAll('#panel-cardio .voga-lat [data-corsa-riga]').length === 1 && d.querySelectorAll('#panel-cardio .corsa-lat:not(.voga-lat) [data-corsa-riga]').length === 3,
     'PC Cardio: «Vogatore · record e lega» sotto la corsa, col record della prova (7:32 a 72 kg → VO2max 54,4, Oro), il passo ai 500 m e «Platino 7:17 · −0:15» (' + J(LV) + ')');
  rv().click(); await settle(100);
  { const tx = ((rv().querySelector('.fond-vetrina') || {}).textContent || '').replace(/\s+/g, ' ');
    ok(rv().classList.contains('aperta') && /VO2max stimato \(Concept2\)/.test(tx) && /54,4/.test(tx) && /col peso di 72,0 kg/.test(tx) && /test di 2000 m del 15\/11\/2026/.test(tx) && /più in forma di/.test(tx),
       'PC Cardio: aperta, la riga del vogatore dice VO2max (Concept2), il peso usato e da dove viene il record (' + tx.slice(0, 160) + ')'); }
  rv().click(); await settle(60);
  E('cfTestModal()'); await settle(40);
  { const tp = d.getElementById('cft-tipo'), mt = (d.querySelector('.modal') || d.body).textContent.replace(/\s+/g, ' ');
    const conVoga = !!tp && [...tp.options].some(o => o.value === 'voga') && /vogatore 2000 m in 7:32/.test(mt) && /54,4/.test(mt) && /valgono solo per le leghe del vogatore/.test(mt);
    if (tp) { tp.value = 'voga'; tp.dispatchEvent(new w.Event('change')); }
    const campi = d.getElementById('cft-km-w').style.display === 'none' && d.getElementById('cft-tempo-w').style.display === '' && d.getElementById('cft-m-w').style.display === 'none';
    d.getElementById('cft-tempo').value = '7:20'; d.getElementById('cft-ok').click(); await settle(40);
    ok(conVoga && campi && E('vogaTestList().length') === 2 && E('vogaTestList()[0].sec') === 440 && E('DOC.dati_utente.cardio_test.length') === 3 && E('cfTestList().length') === 3,
       '«Test e gare»: la prova «Vogatore 2000 m» (solo il tempo) si aggiunge alla sua lista; le gare della corsa restano 3'); }
  E('closeModal(); vogaSalvaTest(vogaTestList().filter(function(x){ return x.id==="vt1"; }))');
  const sj2 = JSON.parse(E('JSON.stringify(costruisciSchedaJSON({}, true))'));
  ok(J(sj2.corpo.voga) === J({ test: [{ id: 'vt1', data: '2026-11-15', sec: 452, kg: 72 }], sedute: [{ id: 'vA', data: '2026-11-05', km: 2, min: 7.75, kg: 80 }] }),
     'al telefono: corpo.voga con la prova e la seduta di 2 km come sono scritte, col peso del loro giorno (' + J(sj2.corpo.voga) + ')');
  ok(E('[CORSA_BOX.voga.tit, CORSA_BOX.voga.vuoto, CORSA_BOX.voga.nota, "VO2max stimato (Concept2)", "Per la lega del vogatore serve il peso del corpo (una pesata o il peso nel profilo).", "Tempo fuori dai dati della formula di Concept2: niente lega.", "vogatore 2000 m in", "Vogatore 2000 m", "I <b>2000 m al vogatore</b> valgono solo per le leghe del vogatore.", "Scrivi il tempo sui 2000 m al vogatore come mm:ss, fra 5:00 e 20:00 (per esempio 7:45)."].every(function(k){ return typeof EN[k]==="string"; })') &&
     E('SPIEG_EN["record-voga"].s.length===SPIEG["record-voga"].s.length && /7:12/.test(SPIEG["record-voga"].s[3][1]) && /7:12/.test(SPIEG_EN["record-voga"].s[3][1]) && /10,7/.test(SPIEG["record-voga"].s[1][1])'),
     'EN e note: le scritte del vogatore tradotte e la nota record-voga in italiano e in inglese con l’esempio e la formula');
  /* secondi del cronometro e distanza letta sul display (05/12/2026, Marco: «Sì, fallo») */
  { const p = JSON.parse(E('JSON.stringify([pulisciCardioTel({id:"s1|fc", data:"2026-11-20", tipo:"Vogatore", variante:"Al chiuso", durata:7, durataSec:419, distanzaScritta:2}),' +
      'pulisciCardioTel({id:"s2|fc", data:"2026-11-20", tipo:"Vogatore", durata:7, durataSec:600}),' +
      'pulisciCardioTel({id:"s3|fc", data:"2026-11-20", tipo:"Vogatore", variante:"Al chiuso", durata:7, durataSec:419, distanzaScritta:2, grezzo:1, inizio:1795000000000})])'));
    ok(p[0].durataSec === 419 && p[0].distanza === 2 && !('distanzaScritta' in p[0]) && !('durataSec' in p[1]) && p[2].durataSec === 419 && p[2].distanzaScritta === 2 && !('distanza' in p[2]) && p[2].grezzo === 1 &&
       Math.abs(E('cardioMinuti({durata:7, durataSec:419})') - 419 / 60) < 1e-9 && E('cardioMinuti({durata:8, durataSec:419})') === 8 && E('cardioKm({distanzaScritta:2})') === 2 &&
       E('sgDaGrezzo({distanzaScritta:2}, {inizio:1795000000000, hr:""}).distanza') === 2,
       'PC: dal telefono i secondi del cronometro (se tornano coi minuti) e la distanza del display (senza grezzo diventa la distanza, col grezzo resta a parte e il calcolo la riattacca)'); }
  { const r = JSON.parse(E('(function(){ var c=cardioList(); c.push(pulisciCardioTel({id:"s1|fc", data:"2026-11-20", tipo:"Vogatore", variante:"Al chiuso", durata:7, durataSec:419, distanzaScritta:2}));' +
      'c.push(pulisciCardioTel({id:"s3|fc", data:"2026-11-21", tipo:"Vogatore", variante:"Al chiuso", durata:7, durataSec:425, distanzaScritta:2, grezzo:1, inizio:1795000000000}));' +
      'var v=corsaCandidati().voga2000, a=v.find(function(x){ return x.id==="s1|fc"; }), b=v.find(function(x){ return x.id==="s3|fc"; }), pt=vogaPerTelefono().sedute.find(function(x){ return x.id==="s1|fc"; });' +
      'return JSON.stringify({a:a&&a.sec, b:b&&b.sec, pt:pt, nGr:vogaPerTelefono().sedute.filter(function(x){ return x.id==="s3|fc"; }).length}); })()'));
    ok(Math.abs(r.a - 419) < 1e-9 && Math.abs(r.b - 425) < 1e-9 && r.pt && Math.abs(r.pt.min - 419 / 60) < 1e-9 && r.pt.km === 2 && r.nGr === 0,
       'leghe del vogatore: le sedute del telefono contano al secondo (6:59 e 7:05), anche col battito e senza GPS; al telefono torna solo quella senza grezzo, coi minuti precisi (' + J(r) + ')'); }
  E('cardioModal(cardioList().length-1)'); await settle(30);
  { const ci = d.getElementById('c-dist'), mt = d.getElementById('modal').textContent;
    ok(ci && !ci.disabled && ci.value === '2' && d.getElementById('c-fc').disabled && /la distanza è quella letta sul display della macchina/.test(mt),
       'PC, modifica di una seduta col battito ma senza GPS: la distanza (del display) si scrive, dislivello e FC media no');
    ci.value = '2.05'; d.getElementById('c-ok').click(); await settle(30); }
  { const s = JSON.parse(E('(function(s){ return JSON.stringify({ds:s.distanzaScritta, d:s.distanza, sec:s.durataSec, gr:s.grezzo, chiavi:Object.keys(s)}); })(cardioList()[cardioList().length-1])'));
    ok(s.ds === 2.05 && s.d === 2.05 && s.sec === 425 && s.gr === 1 && s.chiavi.indexOf('distanza') < 0, 'PC: salvata la nuova distanza del display (2,05 km), i secondi restano con la durata invariata, la distanza calcolata non va nel file (' + J(s) + ')'); }
  E('cardioModal(cardioList().length-1)'); await settle(30);
  d.getElementById('c-min').value = '8'; d.getElementById('c-ok').click(); await settle(30);
  ok(E('cardioList()[cardioList().length-1].durataSec') === undefined && E('cardioList()[cardioList().length-1].durata') === 8, 'PC: cambiata a mano la durata, i secondi del cronometro non valgono più e si tolgono');
  E('cardioList().splice(-2, 2); renderCardio()'); await settle(30);
  /* il telefono: stesse formule, la scelta Vogatore, la festa */
  T('SCHEDA.corpo.voga=' + J(sj2.corpo.voga) + '; SCHEDA.corpo.pesi=[]; REC_CORSA=""; recVistaScrivi("pesi"); renderRec()'); await settle(30);
  const cmpV = '(function(){ return JSON.stringify([[450,80,"M"],[510,62,"F"],[700,95,"M"],[380,60,"F"],[1100,80,"M"]].map(function(a){ var L=corsaLega(VOGA_RIGA, {sec:a[0], kg:a[1]}, a[2]); return [L.V, L.q, L.i, L.punti, L.base, L.prossima, L.no||""]; })); })()';
  ok(T(cmpV) === E(cmpV), 'telefono: le stesse leghe del vogatore del PC (VO2max, percentuale, lega, punti, soglie, fuori dai dati)');
  ok(vb('voga') && /Vogatore/.test(vb('voga').textContent), 'telefono: in cima a I miei record la scelta «Pesi | Corsa | Vogatore»');
  vb('voga').click(); await settle(40);
  { const tv = sd.querySelector('#rec-lista [data-corsa-apri="voga2000"]');
    ok(T('recVista()') === 'voga' && vb('voga').classList.contains('on') && tv && tv.querySelector('.coppa.l3') && /7:32 · 1:53\/500 m · 15\/11\/2026/.test(tv.textContent) &&
       sd.querySelectorAll('#rec-lista [data-corsa-apri]').length === 1 && sd.querySelector('#rec-body [data-info="record-voga"]') && /Concept2/.test(sd.querySelector('#rec-body .rec-fonte').textContent),
       'telefono: con «Vogatore» la riga dei 2000 m (7:32, Oro) dai dati del PC, con la nota «i» e la fonte');
    if (tv) tv.click(); await settle(40); }
  { const tx = sd.getElementById('rec-body').textContent.replace(/\s+/g, ' ');
    ok(T('REC_CORSA') === 'voga2000' && /VO2max 54,4 · 72,0 kg/.test(tx) && /test di 2000 m del 15\/11\/2026/.test(tx) && /Platino da 7:17 \(mancano 0:15\)/.test(tx) && sd.querySelectorAll('#rec-body .sal-kc-leg b').length === 2,
       'telefono: il dettaglio dei 2000 m col VO2max, il peso, «Platino da 7:17 (mancano 0:15)» e le due prove (' + tx.slice(0, 200) + ')'); }
  T('risali()'); await settle(30);
  T('FC.chiudi={data:"' + dl(oggi) + '", ora:"08:00", durataSec:419, fcMedia:null, fcPicco:null, fc:[], passo:5, dispositivo:"", tipo:"Vogatore", disc:"Vogatore", variante:"Al chiuso"}; FC.km=""; fcApri()'); await settle(60);
  { const kmIn = sd.getElementById('fc-km'), zt = ((sd.getElementById('sed-zona') || {}).textContent || '').replace(/\s+/g, ' ');
    ok(kmIn && /Distanza dal display/.test(zt) && /km o metri/.test(zt) && /Durata 6:59/.test(zt),
       'telefono: a fine seduta al vogatore (senza GPS) la durata al secondo (6:59) e il campo «Distanza dal display» (km o metri)');
    if (kmIn) { kmIn.value = '2000'; kmIn.dispatchEvent(new sw.Event('input')); }
    sd.querySelector('#sed-zona [data-fcrpe="9"]').click(); await settle(10);
    ok(sd.getElementById('fc-km') && sd.getElementById('fc-km').value === '2000', 'telefono: la distanza scritta resta toccando la fatica');
    sd.getElementById('fc-salva').click(); await settle(80); }
  { const s = JSON.parse(T('(function(s){ return JSON.stringify({durata:s.durata, durataSec:s.durataSec, distanzaScritta:s.distanzaScritta, km:fcKm(s), d:s.distanza, min:fcMinuti(s), chiavi:Object.keys(s)}); })(SEDUTE_FC[SEDUTE_FC.length-1])'));
    ok(s.durata === 7 && s.durataSec === 419 && s.distanzaScritta === 2 && s.km === 2 && s.d === 2 && Math.abs(s.min - 419 / 60) < 1e-9 && s.chiavi.indexOf('distanza') < 0 &&
       T('fcKmLetti("1,5", "Bici")') === 1.5 && T('fcKmLetti("150", "Bici")') === 150 && T('fcKmLetti("750", "Nuoto")') === 0.75 && T('fcKmLetti("", "Vogatore")') === 0,
       'telefono: salvati minuti, secondi (419) e la distanza del display (2000 m → 2 km, campo suo; vogatore, piscina e skierg in metri da 100 in su) (' + J(s) + ')'); }
  { const fe = sd.getElementById('festa');
    ok(fe && fe.style.display === 'block' && fe.querySelector('.fe-lega.l4') && /2000 m/.test(fe.querySelector('.fe-titolo').textContent) && /6:59 · 1:45\/500 m/.test(fe.querySelector('.fe-meta').textContent) &&
       /Prossima lega: Diamante/.test(fe.textContent) && fe.querySelector('.fe-vecchia img.coppa.l3') && fe.querySelector('.fe-nuova img.coppa.l4'),
       'telefono: 2000 m al vogatore in 6:59 (75 kg, peso del profilo) → la festa da Oro a Platino, col tempo al secondo e il passo ai 500 m');
    if (fe && fe.querySelector('.fe-continua')) { fe.querySelector('.fe-continua').click(); await settle(20); } }
  T('recApri()'); await settle(40);
  { const tv = sd.querySelector('#rec-lista [data-corsa-apri="voga2000"]');
    ok(T('recVista()') === 'voga' && tv && tv.classList.contains('sale') && /nuova lega/.test(tv.textContent), 'telefono: aprendo I miei record si va sul vogatore e la coppa gira da Oro a Platino'); }
  ok(T('[VOGA_VUOTO, "Distanza dal display", "km o metri", "Vogatore", "2000 m", "vogatore del", "test di 2000 m del", "La lega del vogatore si calcola col peso del corpo, che qui manca.", "Tempo fuori dai dati della formula di Concept2: niente lega.", "Il miglior tempo sui 2000 m al vogatore, con la lega: quanto è raro avere quel fiato fra gli adulti del tuo sesso, col tuo peso.", "Leghe e punteggi come Liftoff; VO2max degli adulti dal registro FRIEND (Kaminsky 2015), tempo trasformato col VO2max della formula di Concept2 (dati di Hagerman)."].every(function(k){ return typeof TT.en[k]==="string"; })') &&
     T('!!SAL_INFO.it["record-voga"] && !!SAL_INFO.en["record-voga"]'), 'telefono: le scritte del vogatore in inglese e la nota «i» record-voga');
  ok(telErr.length === 0, 'telefono, leghe della corsa: nessun errore' + (telErr.length ? ' -> ' + telErr.join(' | ') : ''));
  ok(errors.length === 0, 'PC, leghe della corsa: nessun errore runtime' + (errors.length ? ' -> ' + errors.join(' | ') : ''));
  sub.window.close(); dom.window.close();
}

console.log('');
console.log('RISULTATO: ' + pass + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERRORE TEST:', e); process.exit(2); });
