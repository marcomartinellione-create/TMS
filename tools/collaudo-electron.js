/* collaudo-electron.js — prova sull'app Electron VERA ciò che la suite jsdom non può vedere:
 * il ponte dati di main.js (scritture, cestino dei profili) e il salvataggio alla chiusura
 * della finestra.
 *
 * Avvia l'app in sviluppo con una userData TEMPORANEA: i dati reali in
 * %APPDATA%\Training Monitor System non vengono toccati (TMS_Dati/ del progetto è letta
 * come seed di sola lettura, le scritture vanno nella cartella temporanea).
 *
 * Uso (dalla root del progetto, dopo `npm run build`):
 *   electron\node_modules\.bin\electron.cmd tools\collaudo-electron.js
 * Esce con codice 0 se tutto passa. La finestra compare per qualche secondo: è normale.
 */
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const tmpData = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-collaudo-'));
app.setPath('userData', tmpData);            // PRIMA di caricare il main: scritture solo qui
const DATI = path.join(tmpData, 'TMS', 'TMS_Dati');
const RAPPORTO = process.env.TMS_COLLAUDO_OUT || '';

/* stato della finestra salvato «da una sessione precedente»: massimizzata */
fs.writeFileSync(path.join(tmpData, 'finestra.json'), JSON.stringify({ bounds: { x: 60, y: 40, width: 1100, height: 720 }, massimizzata: true, schermoIntero: false }));
/* cartella condivisa col telefono «già scelta» (il selettore di sistema non si può cliccare da qui):
   una cartella temporanea accanto alla userData, che il collaudo poi toglie */
const tmpScambio = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-collaudo-scambio-'));
fs.writeFileSync(path.join(tmpData, 'scambio.json'), JSON.stringify({ cartella: tmpScambio }));

require(path.join(__dirname, '..', 'electron', 'main.js'));

const esiti = [];
const ok = (c, l) => { esiti.push([!!c, l]); console.log((c ? '  OK   ' : '  FAIL ') + l); };
const attendi = ms => new Promise(r => setTimeout(r, ms));
const leggi = rel => { try { return fs.readFileSync(path.join(DATI, rel), 'utf8'); } catch (e) { return null; } };
let chiusuraAttesa = false, chiusuraTrattenuta = 0;

function chiudi() {
  const falliti = esiti.filter(e => !e[0]).length;
  const testo = esiti.map(e => (e[0] ? 'OK   ' : 'FAIL ') + e[1]).join('\n') + '\nRISULTATO: ' + (esiti.length - falliti) + ' OK, ' + falliti + ' FAIL\n';
  if (RAPPORTO) { try { fs.writeFileSync(RAPPORTO, testo); } catch (e) {} }
  console.log('RISULTATO collaudo Electron: ' + (esiti.length - falliti) + ' OK, ' + falliti + ' FAIL');
  try { fs.rmSync(tmpData, { recursive: true, force: true }); } catch (e) {}
  try { fs.rmSync(tmpScambio, { recursive: true, force: true }); } catch (e) {}
  process.exitCode = falliti || !esiti.length ? 1 : 0;
}

/* l'ultima verifica avviene DOPO che l'app ha deciso di uscire: è il momento in cui, senza
   l'attesa delle scritture in main.js, il file restava indietro */
app.on('quit', () => {
  if (chiusuraAttesa) {
    const s = leggi('prova-collaudo/scheda.json') || '';
    ok(s.includes('CHIUSURA-TEST'), 'chiusura immediata della finestra: la modifica fatta un istante prima è su disco');
    let valido = false; try { JSON.parse(s); valido = true; } catch (e) {}
    ok(valido, 'chiusura immediata: il file scritto è JSON integro (scrittura atomica completata)');
    ok(!fs.readdirSync(path.join(DATI, 'prova-collaudo')).some(n => n.includes('.tmp-')), 'chiusura immediata: nessun file temporaneo lasciato a metà');
    { let s = null; try { s = JSON.parse(fs.readFileSync(path.join(tmpData, 'finestra.json'), 'utf8')); } catch (e) {}
      ok(s && s.massimizzata === true && s.bounds && s.bounds.width > 0, 'finestra: alla chiusura lo stato (massimizzata) è su disco'); }
    ok(chiusuraTrattenuta === 1, 'telefono collegato con una modifica in sospeso: la chiusura si trattiene per l\'ultimo giro con l\'hub, poi la finestra si chiude da sola (trattenuta ' + chiusuraTrattenuta + ' volta)');
  }
  chiudi();
});

const guardia = setTimeout(() => { ok(false, 'collaudo non concluso entro 90 secondi'); app.exit(1); }, 90000);

app.whenReady().then(async () => {
  try {
    const win = BrowserWindow.getAllWindows()[0];
    if (!win) throw new Error('finestra non creata');
    const js = code => win.webContents.executeJavaScript(code, true);
    if (win.webContents.isLoading()) await new Promise(r => win.webContents.once('did-finish-load', r));
    let pronto = false;
    for (let k = 0; k < 150 && !pronto; k++) {
      await attendi(200);
      pronto = await js('typeof dataDir!=="undefined" && !!dataDir && !!profileDir && typeof scrittureBloccate!=="undefined" && !scrittureBloccate').catch(() => false);
    }
    ok(pronto, 'app avviata e collegata ai dati locali');
    /* ── finestra che si ricorda ── */
    ok(win.isMaximized(), 'finestra: si riapre massimizzata, come era stata chiusa');
    { const nb = win.getNormalBounds(); ok(Math.abs(nb.width - 1100) <= 2 && Math.abs(nb.height - 720) <= 2, 'finestra: ricorda anche la dimensione «normale» (1100×720)'); }
    win.unmaximize(); await attendi(900);
    { let s = null; try { s = JSON.parse(fs.readFileSync(path.join(tmpData, 'finestra.json'), 'utf8')); } catch (e) {}
      ok(s && s.massimizzata === false, 'finestra: tolta la massimizzazione, lo stato viene salvato'); }
    win.maximize(); await attendi(300);
    if (!pronto) throw new Error('avvio non riuscito');
    await js('conferma=function(){return Promise.resolve(true);}; avviso=function(){return Promise.resolve();}; var _d=document.getElementById("disc-ok"); if(_d) _d.click(); true');
    ok(await js('typeof window.tmsFS.cestina==="function"'), 'ponte dati: canale «cestina» esposto al renderer');
    /* ── file .tms: esportare un cliente coi file veri (foto comprese) e rileggerlo; il doppio clic ha il suo canale ── */
    ok(await js('typeof window.tmsFile.onApri==="function" && typeof window.tmsFile.chiedi==="function"'), 'file .tms: canale del doppio clic esposto alla pagina');
    { const r = await js('pacchettoCostruisci(activeProfile).then(function(x){ return pacchettoLeggi(x.bytes, function(){ return Promise.resolve(null); }).then(function(p){ return {n:x.bytes.length, foto:x.nFoto, letteFoto:p.foto.length, slug:p.man.profilo.slug}; }); })');
      ok(r && r.n > 1000 && r.slug && r.letteFoto === r.foto, 'file .tms: un cliente esportato dai file veri si rilegge intero (' + (r ? r.foto : 0) + ' foto, ' + (r ? Math.round(r.n / 1024) : 0) + ' kB)'); }
    /* ── barra della finestra nei colori dell'app (Windows): la barra in alto fa da barra del titolo ── */
    if (process.platform === 'win32') {
      ok(await js('window.tmsFinestra.barra===true && document.documentElement.classList.contains("barra-finestra") && getComputedStyle(document.querySelector(".topbar")).webkitAppRegion==="drag"'),
         'barra della finestra: quella di Windows è nascosta, la barra dell\'app si trascina');
      ok(await js('getComputedStyle(document.getElementById("btn-impost")).webkitAppRegion==="no-drag"'), 'barra della finestra: i pulsanti della barra restano cliccabili');
      await js('temaSalva("notte","grafite"); true'); await attendi(400);
      { let b = null; try { b = JSON.parse(fs.readFileSync(path.join(tmpData, 'barra.json'), 'utf8')); } catch (e) {}
        ok(b && b.color === '#0d0e0f' && b.symbolColor === '#e0d5c1', 'barra della finestra: col tema Grafite i pulsanti di Windows prendono il suo colore (e il colore si ricorda)'); }
      await js('temaSalva("giorno"); true'); await attendi(400);
      { let b = null; try { b = JSON.parse(fs.readFileSync(path.join(tmpData, 'barra.json'), 'utf8')); } catch (e) {}
        ok(b && b.color === '#1d1004', 'barra della finestra: tornati al giorno, torna il bruno della barra'); }
    }

    /* ── cartella condivisa col telefono (window.tmsScambio) ── */
    ok(await js('window.tmsScambio.cartella()') === tmpScambio, 'cartella condivisa: il percorso scelto lo sa solo il processo principale');
    await js('window.tmsScambio.scrivi("prova/dal-pc/stato.json", "{\\"a\\":1}")');
    ok(fs.readFileSync(path.join(tmpScambio, 'prova', 'dal-pc', 'stato.json'), 'utf8') === '{"a":1}' &&
       !fs.readdirSync(path.join(tmpScambio, 'prova', 'dal-pc')).some(n => n.includes('.tmp-')), 'cartella condivisa: scrittura (atomica, crea le sottocartelle)');
    ok(JSON.stringify(await js('window.tmsScambio.leggi("prova/dal-pc/stato.json")')) === JSON.stringify({ stato: 'ok', testo: '{"a":1}' }) &&
       (await js('window.tmsScambio.leggi("prova/manca.json")')).stato === 'assente', 'cartella condivisa: lettura, e «assente» distinto da «illeggibile»');
    fs.mkdirSync(path.join(tmpScambio, 'prova', 'dal-telefono', 'eventi'), { recursive: true });
    fs.writeFileSync(path.join(tmpScambio, 'prova', 'dal-telefono', 'eventi', 'pesata-1.json'), '{}');
    fs.writeFileSync(path.join(tmpScambio, 'prova', 'dal-telefono', 'eventi', 'nota.txt'), 'x');
    ok(JSON.stringify(await js('window.tmsScambio.elenca("prova/dal-telefono/eventi")')) === '["pesata-1.json"]', 'cartella condivisa: elenco dei soli .json e .tmsb');
    await js('window.tmsScambio.togli("prova/dal-telefono/eventi/pesata-1.json")');
    ok(!fs.existsSync(path.join(tmpScambio, 'prova', 'dal-telefono', 'eventi', 'pesata-1.json')), 'cartella condivisa: un file arrivato si toglie');
    const rifiutato = async code => { try { await js(code); return false; } catch (e) { return true; } };
    ok(await rifiutato('window.tmsScambio.scrivi("../fuori.json", "x")') && !fs.existsSync(path.join(path.dirname(tmpScambio), 'fuori.json')) &&
       await rifiutato('window.tmsScambio.leggi("../../x.json")'), 'cartella condivisa: niente uscite dalla cartella');
    ok(await rifiutato('window.tmsScambio.scrivi("prova/x.exe", "x")') && await rifiutato('window.tmsScambio.togli("prova/dal-telefono/eventi/nota.txt")') &&
       fs.existsSync(path.join(tmpScambio, 'prova', 'dal-telefono', 'eventi', 'nota.txt')), 'cartella condivisa: si scrivono e si tolgono solo file .json e .tmsb');
    /* la stessa cartella ora serve alla COPIA DEI BACKUP fuori dal PC (OneDrive, Drive, MEGA, chiavetta) */
    ok(await js('(async function(){ localStorage.setItem("tms-bk-esterno", JSON.stringify({scelta:true})); return await bkEstCopia(true); })()') === true &&
       fs.readdirSync(tmpScambio).some(n => { if (!/^TMS-backup-\d{4}-\d\d-\d\d\.tmsb$/.test(n)) return false;
         const b = fs.readFileSync(path.join(tmpScambio, n));   /* archivio intero: «PK» in testa, indice centrale in coda, manifesto del backup */
         return b.length > 1000 && b[0] === 0x50 && b[1] === 0x4b && b.readUInt32LE(b.length - 22) === 0x06054b50 && b.includes('tms-backup'); }),
       'copia dei backup: il backup completo (.tmsb, binario integro) arriva davvero nella cartella scelta');
    await js('localStorage.removeItem("tms-bk-esterno")');
    ok(await js('(async function(){ var c=await telCifra({prova:"Squat"}, "K7QM3XRPA9TB4WZCHN5D"); var r=await telDecifra(c, "K7QM3XRPA9TB4WZCHN5D");' +
      ' return r.prova==="Squat" && c.indexOf("Squat")<0; })()'), 'cifratura dello scambio (HKDF + AES-GCM) disponibile nella pagina dell\'app');
    /* l'hub del TMS su Cloudflare: la pagina (origine app://tms) lo raggiunge con fetch (CORS) */
    { const r = await js('(async function(){ try{ var x=await fetch(telHubUrl()+"/v1/salute",{cache:"no-store"}); var j=await x.json();' +
        ' var y=await fetch(telHubUrl()+"/v1/io",{headers:{Authorization:"Bearer "+"x".repeat(43)}}); return [telDisponibile(), j.hub, y.status].join("|"); }catch(e){ return "errore: "+e.message; } })()');
      ok(r === 'true|tms|401', 'hub del TMS: la pagina dell\'app lo raggiunge dal processo vero di Electron (salute, e 401 con un gettone sconosciuto) → ' + r); }

    /* ── profilo di prova: creato, scritto, eliminato, ricreato ── */
    await js('createProfile("Prova Collaudo")');
    await js('DOC.storico.push({scheda:202601,esercizio:"Squat con bilanciere",seduta:1,test:false,macro:"Gambe",serie:3,rip:5,peso:100}); DOC.foto=[]; persistAll()');
    ok((leggi('prova-collaudo/storico.json') || '').includes('"peso": 100'), 'scrittura dal renderer: storico del profilo di prova su disco');
    fs.mkdirSync(path.join(DATI, 'prova-collaudo', 'foto'), { recursive: true });
    fs.writeFileSync(path.join(DATI, 'prova-collaudo', 'foto', 'f1.jpg'), 'x');   /* cartella NON vuota, con una sottocartella */
    await js('deleteProfile("prova-collaudo")');
    await attendi(300);
    ok(!fs.existsSync(path.join(DATI, 'prova-collaudo', 'storico.json')), 'elimina profilo: la cartella non resta al suo posto');
    const cestino = fs.existsSync(path.join(DATI, '_eliminati')) ? fs.readdirSync(path.join(DATI, '_eliminati')) : [];
    const voce = cestino.find(n => n.startsWith('prova-collaudo-'));
    ok(!!voce && fs.existsSync(path.join(DATI, '_eliminati', voce, 'storico.json')) && fs.existsSync(path.join(DATI, '_eliminati', voce, 'foto', 'f1.jpg')), 'elimina profilo: dati e foto conservati in TMS_Dati/_eliminati/');
    ok(!((leggi('profili.json') || '').includes('prova-collaudo')), 'elimina profilo: tolto dall\'elenco dei profili');
    /* cestino dei profili: si svuota davvero, ma solo lui */
    ok(await rifiutato('window.tmsFS.svuotaCestino("..")') && await rifiutato('window.tmsFS.svuotaCestino("a/b")') && await rifiutato('window.tmsFS.svuotaCestino("")') && fs.existsSync(path.join(DATI, 'profili.json')),
       'cestino: niente nomi che escono dalla cartella _eliminati');
    fs.mkdirSync(path.join(DATI, '_eliminati', 'altro-2026-01-01T00-00-00-000Z'), { recursive: true });
    ok(await js('window.tmsFS.svuotaCestino(' + JSON.stringify(voce) + ')') === true && !fs.existsSync(path.join(DATI, '_eliminati', voce)) && fs.existsSync(path.join(DATI, '_eliminati', 'altro-2026-01-01T00-00-00-000Z')),
       'cestino: elimina per sempre un solo profilo, con foto e sottocartelle');
    ok(await js('window.tmsFS.svuotaCestino()') === true && !fs.existsSync(path.join(DATI, '_eliminati')) && fs.existsSync(path.join(DATI, 'profili.json')), 'cestino: «svuota» toglie tutto il cestino e nient\'altro');
    /* regole della pagina: il codice arrivato da fuori non parte, quello dell'app sì */
    { const r = await js(`new Promise(function(fine){ window.__intruso=0; var viol=[]; document.addEventListener('securitypolicyviolation', function(e){ viol.push(e.effectiveDirective); });
        var d=document.createElement('div'); d.innerHTML='<img src="x" onerror="window.__intruso=1"><button id="csp-si" onclick="closeModal()">a</button>'; document.body.appendChild(d);
        var s=document.createElement('script'); s.textContent='window.__intruso=2'; document.body.appendChild(s);
        var chiusa=0, vera=window.closeModal; window.closeModal=function(){ chiusa++; }; document.getElementById('csp-si').click(); window.closeModal=vera;
        setTimeout(function(){ d.remove(); s.remove(); fine({intruso:window.__intruso, chiusa:chiusa, viol:viol.length}); }, 400); })`);
      ok(r && r.intruso === 0 && r.viol >= 2 && r.chiusa === 1, 'regole della pagina: codice aggiunto da fuori bloccato, pulsanti dell\'app funzionanti ' + JSON.stringify(r)); }
    { const r = await js(`(async function(){ var viol=[]; document.addEventListener('securitypolicyviolation', function(e){ viol.push(e.effectiveDirective+' '+e.blockedURI+' '+(e.sample||'')); });
        var prima=curTab, viste=[...document.querySelectorAll('.tab[data-tab]')].map(function(b){ return b.dataset.tab; });
        for(const x of viste){ showTab(x); await new Promise(function(k){ setTimeout(k,120); }); }
        showTab(prima); return {n:viste.length, viol:viol}; })()`);
      ok(r && r.n >= 9 && r.viol.length === 0, 'regole della pagina: tutte le schede si aprono senza blocchi ' + JSON.stringify(r)); }
    ok(await js(`html2canvas(document.querySelector('.topbar')||document.body,{scale:.3,logging:false}).then(function(c){ return c.width>0 && c.toDataURL('image/jpeg').length>100; }).catch(function(e){ return String(e); })`) === true, 'regole della pagina: la cattura per i PDF funziona');
    await js('createProfile("Prova Collaudo")');
    ok(await js('activeProfile==="prova-collaudo" && DOC.storico.length===0'), 'profilo ricreato con lo stesso nome: parte vuoto');
    ok((leggi('prova-collaudo/storico.json') || '').trim() === '[]', 'profilo ricreato: storico vuoto anche su disco');

    /* ── backup completo (.tmsb) coi file veri: elenco delle cartelle, foto e video binari, «Ripristina tutto» ── */
    fs.mkdirSync(path.join(DATI, 'prova-collaudo', 'foto'), { recursive: true });
    const FOTO = Buffer.from([255, 216, 255, 224, 0, 1, 2, 3, 250, 251, 252]), VIDEO = Buffer.from(Array.from({ length: 5000 }, (x, i) => (i * 13) & 255));
    fs.writeFileSync(path.join(DATI, 'prova-collaudo', 'foto', 'f2.jpg'), FOTO);
    fs.mkdirSync(path.join(DATI, 'video'), { recursive: true });
    fs.writeFileSync(path.join(DATI, 'video', 'collaudo.mp4'), VIDEO);
    { const el = await js('window.tmsFS.elenca("TMS_Dati")');
      ok(Array.isArray(el) && el.some(x => x.nome === 'profili.json' && !x.cartella) && el.some(x => x.nome === 'prova-collaudo' && x.cartella && !x.seme),
         'ponte dati: elenco di una cartella (file e sottocartelle)');
      ok(el.some(x => x.seme) && !el.some(x => x.nome === 'profili.json' && x.seme), 'ponte dati: nell\'elenco ci sono anche le voci dei soli dati iniziali, segnate (lì non si scrive)');
      ok(JSON.stringify(await js('window.tmsFS.elenca("TMS_Dati/non-esiste")')) === '[]' && await rifiutato('window.tmsFS.elenca("../..")'), 'ponte dati: cartella assente = elenco vuoto; niente uscite dalla cartella dei dati'); }
    /* documenti dei clienti col programma del PC: qui solo i rifiuti (aprire davvero un file aprirebbe un programma) */
    ok(await js('typeof window.tmsFS.apri==="function"') && await rifiutato('window.tmsFS.apri("TMS_Dati/prova-collaudo/storico.json")') &&
       await rifiutato('window.tmsFS.apri("TMS_Dati/../../documenti/x.pdf")') && await rifiutato('window.tmsFS.apri("TMS_Dati/prova-collaudo/documenti/x.exe")') &&
       await rifiutato('window.tmsFS.apri("TMS_Dati/prova-collaudo/documenti/assente.pdf")'),
       'ponte dati: «apri» solo un PDF o una foto che c\'è, nella cartella documenti/ di un profilo');
    /* Cloudflare: qui solo i rifiuti, senza rete (la creazione vera dell'hub si prova a mano con un account vero) */
    { const K = '"' + 'k'.repeat(40) + '"';
      ok(await js('typeof window.tmsCloud.chiama==="function"') &&
         await rifiutato('window.tmsCloud.chiama({percorso:"/zones", token:' + K + '})') &&
         await rifiutato('window.tmsCloud.chiama({percorso:"/accounts/../user/tokens", token:' + K + '})') &&
         await rifiutato('window.tmsCloud.chiama({percorso:"/accounts", token:"corta"})') &&
         await rifiutato('window.tmsCloud.chiama({metodo:"TRACE", percorso:"/accounts", token:' + K + '})') &&
         await rifiutato('window.tmsCloud.chiama({metodo:"PUT", percorso:"/accounts/x/workers/scripts/tms-hub", token:' + K + ', moduli:[{nome:"../x.js", testo:""}]})'),
         'ponte Cloudflare: solo l\'API di Cloudflare (/accounts/…, verifica della chiave), metodi e moduli controllati'); }
    { const r = await js('backupCostruisci(null).then(function(x){ window.__bkC=x.bytes; return {n:x.bytes.length, c:x.man.conta, p:profili.length}; })');
      ok(r && r.c.profili === r.p && r.c.foto >= 1 && r.c.video === 1, 'backup completo: tutti i profili (' + (r ? r.c.profili : 0) + '), le foto (' + (r ? r.c.foto : 0) + ') e il video personale, ' + (r ? Math.round(r.n / 1024) : 0) + ' kB'); }
    await js('DOC.storico.push({scheda:202602,esercizio:"Squat con bilanciere",seduta:1,test:false,macro:"Gambe",serie:1,rip:1,peso:777}); persistAll()');
    await attendi(200);
    fs.writeFileSync(path.join(DATI, 'video', 'collaudo.mp4'), 'rovinato');
    ok(await js('backupLeggi(window.__bkC, function(){ return Promise.resolve(null); }).then(function(b){ return backupRipristinaTutto(b); })') === true, 'Ripristina tutto: fatto coi file veri');
    await attendi(300);
    ok(!(leggi('prova-collaudo/storico.json') || '').includes('777') && await js('activeProfile==="prova-collaudo" && !DOC.storico.some(function(r){ return +r.peso===777; })'),
       'Ripristina tutto: i dati tornano quelli del backup (anche su disco)');
    ok(fs.readFileSync(path.join(DATI, 'prova-collaudo', 'foto', 'f2.jpg')).equals(FOTO) && fs.readFileSync(path.join(DATI, 'video', 'collaudo.mp4')).equals(VIDEO),
       'Ripristina tutto: foto e video riscritti identici, byte per byte (scrittura binaria attraverso il ponte)');
    ok(fs.readdirSync(path.join(DATI, '_eliminati')).filter(n => n.startsWith('prova-collaudo-')).length >= 1, 'Ripristina tutto: i profili di prima sono nel cestino dei profili');
    ok(fs.readdirSync(path.join(DATI, 'backup_automatici')).some(n => /^TMS-prima-del-ripristino-.+\.tmsb$/.test(n)), 'Ripristina tutto: prima c\'è la copia di sicurezza completa (.tmsb)');

    /* ── modifica e chiusura immediata (dentro i 350 ms di attesa del salvataggio) ── */
    await js('DOC.scheda.settimanale.push({giorno:"Lunedì",esercizio:"Squat con bilanciere",note:"CHIUSURA-TEST",serie:1,rip:1,peso:1,rest:""}); persist("scheda"); pendingSaves.size');
    ok(!((leggi('prova-collaudo/scheda.json') || '').includes('CHIUSURA-TEST')), 'prima della chiusura la modifica è ancora in attesa (non su disco)');
    /* telefono collegato con una modifica non ancora mandata: la chiusura si trattiene per l'ultimo giro con
       l'hub (qui con codici finti l'hub risponde 401 e il giro finisce subito), poi la finestra si chiude da sola */
    await js('(function(){ var st=telStato(); st.personal={codice:"AAAAAAAAAAAAAAAAAAAAAAAA", pid:"0000000000000000", attivo:true};' +
      ' st.profili[activeProfile]={codice:"BBBBBBBBBBBBBBBBBBBB", lid:"0123456789abcdef", settimana:1, ricevute:[]}; _telSporco=true; return true; })()');
    win.webContents.on('will-prevent-unload', () => { chiusuraTrattenuta++; });
    chiusuraAttesa = true;
    clearTimeout(guardia);
    setTimeout(() => { ok(false, 'la finestra trattenuta per l\'hub non si è chiusa da sola entro 30 secondi'); app.exit(1); }, 30000).unref();
    win.close();   /* → beforeunload → scaricaSubito + ultimo giro con l'hub → la pagina richiude → main aspetta le scritture → quit */
  } catch (e) {
    ok(false, 'errore durante il collaudo: ' + (e && e.message));
    clearTimeout(guardia);
    app.quit();
  }
});
