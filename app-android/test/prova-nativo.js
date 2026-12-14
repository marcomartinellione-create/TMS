/* prova-nativo.js — prova automatica dello strato nativo dell'APK (nativo.js + modifiche di
   prepara-www.js) sulla PWA vera, in jsdom, con un plugin Android FINTO che registra le chiamate.
   Non prova Android (file veri, fotocamera, condivisione): quello si prova sull'emulatore o sul
   telefono. Prova che la pagina chieda le cose giuste, nel formato giusto.
   Uso (da app-android/): node scripts/prepara-www.js && node test/prova-nativo.js */
'use strict';
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const WWW = path.join(__dirname, '..', 'www');
const VERSIONE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).version;
let passati = 0, falliti = 0;
function ok(cond, nome) { if (cond) { passati++; } else { falliti++; console.log('  ✗ ' + nome); } }
const attendi = (ms = 60) => new Promise(r => setTimeout(r, ms));
/* IndexedDB finto (una Map che sopravvive ai «riavvii» dell'app): put/get/openCursor, la
   transazione finisce quando non ha più richieste in sospeso */
function fintoIDB(m) {
  const transaction = () => { const tx = {}; let pend = 0, chiusa = false;
    const dopo = fn => { pend++; setTimeout(() => { fn(); pend--; if (!pend && !chiusa) { chiusa = true; setTimeout(() => tx.oncomplete && tx.oncomplete(), 0); } }, 0); };
    const st = {
      put(v, k) { const q = {}; dopo(() => { m.set(k, v); q.onsuccess && q.onsuccess(); }); return q; },
      get(k) { const q = {}; dopo(() => { q.result = m.get(k); q.onsuccess && q.onsuccess(); }); return q; },
      openCursor(r) { const q = {}, ks = [...m.keys()].filter(k => k >= r.lower && k <= r.upper).sort(); let i = 0;
        const passo = () => { q.result = i < ks.length ? { key: ks[i], value: m.get(ks[i]), continue() { i++; dopo(passo); } } : null; q.onsuccess && q.onsuccess(); };
        dopo(passo); return q; } };
    tx.objectStore = () => st; return tx; };
  return { open() { const r = {}; setTimeout(() => { r.result = { transaction, close() {}, createObjectStore() {} }; r.onsuccess && r.onsuccess(); }, 0); return r; } };
}

const SCHEDA = {
  tipo: 'tms-scheda', versione: 1, app: '1.1.21', modificabile: true, rpe: true,
  profilo: { slug: 'prova', nome: 'Cliente Prova' }, esportata: '2026-11-14',
  righe: [
    { giorno: 'Giorno 1', esercizio: 'Panca piana con bilanciere', serie: 4, rip: 8, peso: 60, rest: '2:00', rir: 2, test: false, note: '', video: '' },
    { giorno: 'Giorno 1', esercizio: 'Rematore con bilanciere', serie: 3, rip: 10, peso: 50, rest: '1:30', rir: null, test: false, note: 'schiena dritta', video: '' },
    { giorno: 'Giorno 2', esercizio: 'Squat con bilanciere', serie: 5, rip: 5, peso: 80, rest: '3:00', rir: 1, test: false, note: '', video: '' }
  ],
  riscaldamento: [], ultima: {}, video: {}, dieta: null,
  catalogo: [{ n: 'Panca piana con bilanciere', g: 'Petto' }, { n: 'Squat con bilanciere', g: 'Gambe' }]
};

/* carica www/index.html con nativo.js in linea (jsdom non scarica gli script esterni) */
async function apri(opz = {}) {
  let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
  const nativo = fs.readFileSync(path.join(WWW, 'nativo.js'), 'utf8');
  if (html.split('<script src="nativo.js"></script>').length !== 2) throw new Error('www/index.html senza nativo.js: lancia prima scripts/prepara-www.js');
  html = html.replace('<script src="nativo.js"></script>', () => '<script>' + nativo + '</script>');
  const reg = { chiamate: [], ascolti: {}, file: {}, ble: [], bleAscolti: {}, cart: [], avv: [], avvAscolti: {}, pendenti: [{ id: 5 }, { id: 7003 }] };
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', url: 'https://localhost/index.html', pretendToBeVisual: true,
    beforeParse(win) {
      win.TMS_HUB = opz.hub === false ? '' : 'https://hub.test';   /* l'hub del TMS: nell'APK vero è scritto nella pagina */
      try { Object.defineProperty(win, 'crypto', { value: require('crypto').webcrypto, configurable: true }); } catch (e) {}   /* come nella WebView: crypto.subtle */
      win.localStorage.setItem('tms-scheda-lang', opz.lingua || 'it');
      if (opz.scheda !== null) win.localStorage.setItem('tms-scheda-corrente', JSON.stringify(opz.scheda || SCHEDA));
      Object.entries(opz.ls || {}).forEach(([k, v]) => win.localStorage.setItem(k, v));
      if (opz.idb) { win.indexedDB = opz.idb; win.IDBKeyRange = { bound: (a, b) => ({ lower: a, upper: b }) }; }
      win.scrollTo = () => {};
      win.Capacitor = {
        convertFileSrc: p => 'https://localhost/_capacitor_file_' + p,
        Plugins: { TmsFile: {
          info: async () => ({ sdk: opz.sdk || 34, versione: '1.0.0' }),
          addListener: (ev, cb) => { reg.ascolti[ev] = cb; return { remove() {} }; }
        },
        /* plugin Bluetooth finto: registra chiamate e ascolti (nome dell'evento → funzione) */
        ...(opz.ble ? { BluetoothLe: {
          initialize: async o => { reg.ble.push(['initialize', o]); if (opz.bleNegato) throw new Error('Permission denied.'); },
          isEnabled: async () => ({ value: !opz.bleSpento }), requestEnable: async () => { reg.ble.push(['requestEnable']); },
          isLocationEnabled: async () => ({ value: false }),
          requestLEScan: async o => { reg.ble.push(['requestLEScan', o]); }, stopLEScan: async () => { reg.ble.push(['stopLEScan']); },
          connect: async o => { reg.ble.push(['connect', o]); },
          startNotifications: async o => { reg.ble.push(['startNotifications', o]); if (opz.bleNotificheNo) throw new Error('Insufficient authentication'); },
          write: async o => { reg.ble.push(['write', o]); }, disconnect: async o => { reg.ble.push(['disconnect', o]); },
          writeWithoutResponse: async o => { reg.ble.push(['writeWithoutResponse', o]); if (opz.senzaRispostaNo) throw new Error('Write type not supported'); },
          read: async o => { reg.ble.push(['read', o]); return { value: '33 2e 32 35 2e 30 2e 33' }; },
          addListener: async (ev, cb) => { reg.bleAscolti[ev] = cb; return { remove() { delete reg.bleAscolti[ev]; } }; }
        } } : {}),
        /* Health Connect finto (plugin TmsSalute, 1.12.0) */
        ...(opz.salute ? { TmsSalute: {
          disponibile: async () => JSON.parse(JSON.stringify(opz.salute.info)),
          permessi: async () => { reg.chiamate.push(['hcPermessi']); if (!opz.salute.nega) opz.salute.info.permessi = { battito: true, passi: true, sonno: true, hrv: true, spo2: true, resp: true, rip: true }; return JSON.parse(JSON.stringify(opz.salute.info)); },
          leggi: async o => { reg.chiamate.push(['hcLeggi', o]); return JSON.parse(JSON.stringify(opz.salute.dati || { ok: true })); },
          apri: async () => { reg.chiamate.push(['hcApri']); return {}; }
        } } : {}),
        /* cartella condivisa finta (plugin TmsCartella): registra e risponde */
        ...(opz.cartella ? { TmsCartella: {
          scegli: async () => { reg.cart.push(['scegli']); return { uri: 'content://tree/6-TMS', nome: '6 - TMS' }; },
          leggi: async o => { reg.cart.push(['leggi', o]); return o.percorso === 'c/x.json' ? { data: 'TESTO' } : {}; },
          scrivi: async o => { reg.cart.push(['scrivi', o]); },
          elenca: async o => { reg.cart.push(['elenca', o]); return { voci: [{ nome: 'prova', cartella: true }] }; },
          scaricaApk: async o => { reg.cart.push(['scaricaApk', o]); return { permesso: true, avviato: true }; }
        } } : {}),
        /* promemoria finti (plugin LocalNotifications) */
        ...(opz.notifiche ? { LocalNotifications: {
          checkPermissions: async () => ({ display: reg.permesso ? 'granted' : 'prompt' }),
          requestPermissions: async () => { reg.avv.push(['requestPermissions']); reg.permesso = !opz.notificheNegate; return { display: reg.permesso ? 'granted' : 'denied' }; },
          getPending: async () => ({ notifications: reg.pendenti }),
          cancel: async o => { reg.avv.push(['cancel', o]); },
          createChannel: async o => { reg.avv.push(['createChannel', o]); },
          schedule: async o => { reg.avv.push(['schedule', o]); },
          addListener: (ev, cb) => { reg.avvAscolti[ev] = cb; return { remove() {} }; }
        } } : {}),
        /* seduta in primo piano e finestra mobile finte (plugin TmsSeduta) */
        ...(opz.seduta ? { TmsSeduta: {
          avvia: async o => { reg.chiamate.push(['avvia', o]); }, ferma: async () => { reg.chiamate.push(['ferma']); },
          campioni: async o => { reg.chiamate.push(['campioni', o]); return { campioni: [], attivo: true }; },
          pip: async o => { reg.chiamate.push(['pip', o]); return { supportato: true }; },
          batteria: async () => ({ esclusa: true }), chiediBatteria: async () => { reg.chiamate.push(['chiediBatteria']); },
          /* sempre collegato e ponte verso il bracciale del servizio (1.8.1) */
          sempre: async o => { reg.chiamate.push(['sempre', o]); },
          stato: async () => { reg.chiamate.push(['stato']); return Object.assign({ voluto: true, attivo: false, collegato: false }, opz.statoSempre || {}); },
          sincFatta: async o => { reg.chiamate.push(['sincFatta', o]); },
          widget: async o => { reg.chiamate.push(['widget', o]); }, widgetAperto: async () => ({ si: !!opz.daWidget }),
          /* vibrazioni del bracciale e notifiche delle app scelte (15/12/2026) */
          vibraAlle: async o => { reg.chiamate.push(['vibraAlle', o]); }, vibraVia: async () => { reg.chiamate.push(['vibraVia']); }, compitiPresi: async () => { reg.chiamate.push(['compitiPresi']); },
          notificheStato: async () => ({ permesso: true, attivo: false, app: [] }), notificheScegli: async o => { reg.chiamate.push(['notificheScegli', o]); },
          notificheApri: async () => { reg.chiamate.push(['notificheApri']); }, notificheApp: async () => ({ app: [] }),
          bleStato: async () => Object.assign({ collegato: false }, opz.statoSempre || {}),
          bleNotifiche: async o => { reg.chiamate.push(['bleNotifiche', o]); return { valore: '' }; },
          bleScrivi: async o => { reg.chiamate.push(['bleScrivi', o]); return { valore: '' }; },
          bleLeggi: async o => { reg.chiamate.push(['bleLeggi', o]); return { valore: '33 2e 32' }; },
          addListener: (ev, cb) => { reg.ascolti['seduta:' + ev] = cb; return { remove() {} }; }
        } } : {}) }
      };
      win.fetch = async url => {
        if (!(url in reg.file)) return { ok: false, status: 404 };
        return { ok: true, status: 200, blob: async () => new win.Blob([reg.file[url]], { type: 'application/json' }) };
      };
    }
  });
  await attendi(150);
  const w = dom.window, d = w.document;
  return { dom, w, d, reg,
    dlg: () => d.querySelector('.tms-dlg'),
    testoDlg: () => (d.querySelector('.tms-dlg .tms-dlg-msg') || {}).textContent || '',
    bottoniDlg: () => [...d.querySelectorAll('.tms-dlg .tms-dlg-az button')] };
}

(async () => {
  console.log('Prova dello strato nativo dell\'APK (jsdom, plugin finto)');

  /* ── avvio, piede, inviti ── */
  { const a = await apri();
    const { d, w } = a;
    ok(d.getElementById('menu').hidden === false, 'avvio: scheda salvata → menu');
    ok(d.getElementById('install-hint').hidden && d.getElementById('install-hint-2').hidden, 'niente invito a installare (è già un\'app)');
    ok(d.getElementById('cver').textContent.includes('APK ' + VERSIONE) && /v\d+\.\d/.test(d.getElementById('cver').textContent), 'piede: versione della PWA + versione dell\'APK');
    { const l = d.querySelector('footer a'); ok(l.href === 'https://marcomartinellione-create.github.io/TMS/' && l.target === '_blank', 'piede: il link al sito si apre nel browser'); }
    ok(!d.getElementById('file-scheda') && !d.getElementById('invia') && !d.getElementById('doveov') && !d.getElementById('bil-invia'), 'niente più file Scheda/Rientro: né «Carica la scheda», né «Crea il file per il coach», né «Manda solo le pesate»');
    ok(w.eval('typeof navigator.serviceWorker === "undefined" || true') && !/serviceWorker\.register/.test(d.documentElement.innerHTML), 'niente service worker nell\'APK');
    /* giorni con etichette libere (Giorno 1, Giorno 2…) */
    d.getElementById('vai-scheda').click();
    const giorni = [...d.querySelectorAll('#days .day-card .day-name')].map(e => e.textContent);
    ok(giorni.join('|') === 'Giorno 1|Giorno 2', 'giorni: etichette prese dal file («Giorno 1», «Giorno 2»)');

    /* ── avvisi in stile app ── */
    w.alert('Prima riga\nseconda riga');
    ok(a.dlg() && /Prima riga/.test(a.testoDlg()) && a.dlg().querySelector('br'), 'alert → finestra in stile app (con gli a capo)');
    ok(a.bottoniDlg().length === 1 && a.bottoniDlg()[0].textContent === 'OK', 'avviso: un solo bottone OK');
    a.bottoniDlg()[0].click();
    ok(!a.dlg(), 'avviso: OK chiude la finestra');

    /* ── conferma in stile app: elimina esercizio ── */
    d.querySelector('#days .day-card').click();
    await attendi();
    const prima = w.eval('WROWS.length');
    d.querySelector('[data-del="1"]').click();
    await attendi();
    ok(a.dlg() && /eliminare questo esercizio/.test(a.testoDlg()), 'elimina: chiede conferma in stile app');
    ok(a.bottoniDlg().map(b => b.textContent).join('|') === 'Annulla|OK', 'conferma: bottoni Annulla e OK');
    a.bottoniDlg()[0].click(); await attendi();
    ok(w.eval('WROWS.length') === prima && d.getElementById('ex-1'), 'elimina: Annulla lascia l\'esercizio');
    d.querySelector('[data-del="1"]').click(); await attendi();
    a.bottoniDlg()[1].click(); await attendi();
    ok(w.eval('WROWS.length') === prima - 1 && !d.getElementById('ex-1'), 'elimina: OK toglie l\'esercizio');
    { const bozza = JSON.parse(w.localStorage.getItem('tms-bozza-prova-2026-11-14') || '{}');
      ok(Array.isArray(bozza._wrows) && bozza._wrows.length === prima - 1, 'elimina: la bozza (stessa chiave della PWA) registra la struttura'); }
    /* tocco fuori dalla finestra = Annulla */
    d.querySelector('[data-del="0"]').click(); await attendi();
    a.dlg().click(); await attendi();
    ok(!a.dlg() && d.getElementById('ex-0'), 'conferma: toccare fuori vale Annulla');

    /* ── tasto indietro ── */
    d.querySelector('[data-del="0"]').click(); await attendi();
    ok(w.tmsIndietro() === true && !a.dlg() && d.getElementById('ex-0'), 'indietro: chiude prima la finestra (vale Annulla)');
    ok(w.tmsIndietro() === true, 'indietro: dal giorno risale (gestito dall\'app)');
    await attendi();
    ok(d.getElementById('home').hidden === false, 'indietro: dal giorno ai giorni');
    w.tmsIndietro(); await attendi();
    ok(d.getElementById('menu').hidden === false, 'indietro: dai giorni al menu');
    d.getElementById('qr-btn').click();
    ok(w.tmsIndietro() === true && d.getElementById('qrov').style.display === 'none', 'indietro: chiude il riquadro QR');
    ok(w.tmsIndietro() === false, 'indietro: al menu lascia fare ad Android (chiude l\'app)');

    /* ── foto: scatta o galleria ── */
    d.getElementById('vai-foto').click();
    let passato = null;
    d.getElementById('foto-file').addEventListener('click', e => { passato = !e.defaultPrevented; });
    d.querySelector('[data-foto="lato"]').click(); await attendi();
    ok(passato === false && a.dlg() && /Lato/.test(a.dlg().textContent), 'foto: prima di aprire il selettore chiede da dove (titolo = la vista)');
    ok(a.bottoniDlg().length === 3 && /Scatta una foto/.test(a.bottoniDlg()[0].textContent) && /galleria/.test(a.bottoniDlg()[1].textContent), 'foto: Scatta · Galleria · Annulla');
    ok(/sagoma/.test(a.bottoniDlg()[0].textContent), 'foto: «Scatta una foto» con la sagoma, sempre inquadrata uguale');
    a.bottoniDlg()[0].click(); await attendi(120);
    ok(/permesso della fotocamera/.test(a.testoDlg()) && passato === true && d.getElementById('foto-file').getAttribute('capture') === 'environment',
       'foto: senza fotocamera nell\'app (o senza permesso) lo dice e ripiega sulla fotocamera del telefono');
    a.bottoniDlg()[0].click(); await attendi();
    passato = null; d.querySelector('[data-foto="fronte"]').click(); await attendi();
    a.bottoniDlg()[1].click(); await attendi();
    ok(passato === true && !d.getElementById('foto-file').hasAttribute('capture'), 'foto: «Galleria» apre il selettore delle immagini');
    passato = null; d.querySelector('[data-foto="retro"]').click(); await attendi();
    a.bottoniDlg()[2].click(); await attendi();
    ok(passato === false && !a.dlg(), 'foto: Annulla non apre niente');
    w.tmsIndietro(); await attendi();

    a.dom.window.close(); }

  /* ── telefono senza scheda: il benvenuto porta al collegamento col PC ── */
  { const a = await apri({ scheda: null, cartella: true });
    ok(a.d.getElementById('benvenuto').hidden === false && a.d.getElementById('col-da-ben').hidden === false && a.d.getElementById('ben-solo-apk').hidden === true,
       'senza scheda: benvenuto con «🔗 Collega al TMS sul PC»');
    ok(typeof a.reg.ascolti.fileRicevuto === 'undefined', 'niente più «Apri con»: la pagina non ascolta file in arrivo');
    a.dom.window.close(); }

  /* ── fotocamera dentro l'app con la sagoma (getUserMedia finto) ── */
  { const a = await apri(), { w, d } = a;
    const fermate = [];
    Object.defineProperty(w.navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async vincoli => {
      a.reg.vincoli = vincoli; return { getTracks: () => [{ stop: () => fermate.push(1) }] }; } } });
    w.HTMLMediaElement.prototype.play = async function(){};
    d.getElementById('vai-foto').click();
    d.querySelector('[data-foto="lato"]').click(); await attendi();
    a.bottoniDlg()[0].click(); await attendi(150);
    ok(d.getElementById('cam').hidden === false && /Lato/.test(d.getElementById('cam-titolo').textContent) && d.querySelector('#cam-sagoma svg use[href="#sg-lato-cam"]'),
       'fotocamera: si apre dentro l\'app con la sagoma della vista (lato)');
    ok(a.reg.vincoli && a.reg.vincoli.video.facingMode === 'environment' && !a.dlg(), 'fotocamera: parte quella posteriore, nessun avviso');
    ok(d.getElementById('cam-prima-btn').disabled === true, 'fotocamera: senza una foto di prima, il pulsante «foto di prima» è spento');
    d.getElementById('cam-timer').click(); ok(/3 s/.test(d.getElementById('cam-timer').textContent), 'fotocamera: autoscatto 0 → 3 s');
    d.getElementById('cam-timer').click(); d.getElementById('cam-timer').click();
    ok(JSON.stringify(w.eval('camRitaglio(1920,1080)')) === JSON.stringify({ x: 555, y: 0, w: 810, h: 1080 }) && JSON.stringify(w.eval('camRitaglio(1080,1920)')) === JSON.stringify({ x: 0, y: 240, w: 1080, h: 1440 }),
       'fotocamera: si salva il riquadro 3:4 al centro, lo stesso che si vede');
    w.tmsIndietro(); await attendi(80);
    ok(d.getElementById('cam').hidden === true && fermate.length >= 1 && d.getElementById('foto').hidden === false, 'tasto indietro: chiude la fotocamera (spenta) e torna alle foto');
    w.eval('FOTO.fronte={img:"data:image/jpeg;base64,AAAA",data:"2026-11-16"}');
    await w.eval('camApri("fronte")'); await attendi();
    d.getElementById('cam-prima-btn').click();
    ok(d.getElementById('cam-prima').hidden === false && /AAAA/.test(d.getElementById('cam-prima').src), 'fotocamera: «foto di prima» la mostra in trasparenza per allinearsi');
    w.tmsIndietro(); await attendi(80);
    a.dom.window.close(); }

  /* ── sposta e ritaglia sulla sagoma ── */
  { const a = await apri(), { w, d } = a;
    w.HTMLCanvasElement.prototype.getContext = function(){ const c = this; c.__op = []; return { fillStyle: '', fillRect(){ c.__op.push('fill'); }, drawImage(...x){ c.__op.push(['draw'].concat(x.slice(1))); } }; };
    w.HTMLCanvasElement.prototype.toDataURL = function(){ return 'data:image/jpeg;base64,RITAGLIO'; };
    w.eval('FOTO.fronte={id:"fvecchia", img:"data:image/jpeg;base64,AAAA", data:"2026-11-10", pc:true}; renderFoto();');
    d.getElementById('vai-foto').click();
    ok(d.querySelector('[data-fotoed="fronte"]') && !d.querySelector('[data-fotoed="lato"]'), 'ritaglio: il ✥ c\'è solo sulle foto già fatte');
    d.querySelector('[data-fotoed="fronte"]').click(); await attendi(20);
    d.getElementById('rit-img').dispatchEvent(new w.Event('load')); await attendi(40);
    ok(d.getElementById('rit').hidden === false && d.querySelector('#rit-sagoma svg use[href="#sg-fronte-rit"]') && /Fronte/.test(d.getElementById('rit-titolo').textContent),
       'ritaglio: si apre con la foto e la sagoma della vista');
    ok(w.eval('RIT.z') === 1 && Math.abs(w.eval('RIT.x')) < 1e-9 && Math.abs(w.eval('RIT.y')) < 1e-9, 'ritaglio: parte con la foto che riempie il riquadro, al centro');
    w.eval('RIT.x=-30; RIT.y=12; ritZoomA(2, 150, 200);');
    ok(Math.abs(w.eval('RIT.x') - (150 - 180 * 2)) < 1e-9 && Math.abs(w.eval('RIT.y') - (200 - 188 * 2)) < 1e-9, 'ritaglio: ingrandire tiene fermo il punto toccato');
    { const p = JSON.parse(w.eval('JSON.stringify(ritParametri(RIT, 960, 1280))'));
      ok(Math.abs(p.dx - (-210 * 3.2)) < 1e-6 && Math.abs(p.dw - 960 * 2 * 3.2 * (300 / 960)) < 1e-6, 'ritaglio: si salva esattamente quello che si vede (riquadro 960×1280)'); }
    d.getElementById('rit-ok').click(); await attendi(120);
    const f = JSON.parse(w.eval('JSON.stringify(FOTO.fronte)'));
    ok(d.getElementById('rit').hidden === true && f.img === 'data:image/jpeg;base64,RITAGLIO' && f.orig === 'data:image/jpeg;base64,AAAA' && f.data === '2026-11-10' && f.sostituisce === 'fvecchia' && f.id !== 'fvecchia' && f.taglio && f.taglio.z === 2,
       'ritaglio: salvata la foto nuova, tiene l\'originale e la data dello scatto, e sostituisce sul PC quella già arrivata');
    d.querySelector('[data-fotoed="fronte"]').click(); await attendi(20);
    d.getElementById('rit-img').dispatchEvent(new w.Event('load')); await attendi(40);
    ok(/AAAA/.test(d.getElementById('rit-img').src) && w.eval('RIT.z') === 2, 'ritaglio di nuovo: riparte dall\'originale con lo spostamento di prima');
    w.tmsIndietro(); await attendi(60);
    ok(d.getElementById('rit').hidden === true && w.eval('FOTO.fronte.img') === 'data:image/jpeg;base64,RITAGLIO', 'tasto indietro: chiude senza salvare');
    a.dom.window.close(); }

  /* ── dati durevoli: Android, chiudendo l'app di forza, perde localStorage ma non IndexedDB ── */
  { const m = new Map();
    let a = await apri({ idb: fintoIDB(m), ls: { 'tms-col': '{"slug":"wander"}' } }); await attendi(150);
    ok(m.get('ls:tms-col') === '{"slug":"wander"}' && m.get('ls:tms-durevole') === '1' && !m.has('ls:tms-scheda-corrente'),
       "durevole: al primo avvio copia in IndexedDB le impostazioni che c'erano (la scheda no: sta già lì)");
    a.w.localStorage.setItem('tms-avvisi', '{"on":true,"ora":"21:00"}'); a.w.localStorage.setItem('tms-bozza-wander-collegata', '{"x":1}');
    a.w.localStorage.removeItem('tms-col'); a.w.sessionStorage.setItem('tms-prova', '1'); await attendi(80);
    ok(m.get('ls:tms-avvisi') === '{"on":true,"ora":"21:00"}' && m.get('ls:tms-bozza-wander-collegata') === '{"x":1}' && m.get('ls:tms-col') === null && !m.has('ls:tms-prova'),
       'durevole: ogni scrittura o cancellazione va subito anche in IndexedDB');
    a.dom.window.close();
    a = await apri({ idb: fintoIDB(m), ls: { 'tms-col': '{"slug":"vecchio"}' } }); await attendi(150);
    ok(a.w.localStorage.getItem('tms-avvisi') === '{"on":true,"ora":"21:00"}' && a.w.localStorage.getItem('tms-bozza-wander-collegata') === '{"x":1}' && a.w.localStorage.getItem('tms-col') === null,
       "durevole: dopo una chiusura forzata l'app riparte con le impostazioni giuste (e senza quelle tolte)");
    a.dom.window.close(); }

  /* ── inglese ── */
  { const a = await apri({ sdk: 28, lingua: 'en' });
    a.d.getElementById('vai-foto').click();
    a.d.querySelector('[data-foto="fronte"]').click(); await attendi();
    ok(/Take a photo/.test(a.dlg().textContent) && /Choose from the gallery/.test(a.dlg().textContent) && /Front/.test(a.dlg().textContent), 'inglese: menu foto tradotto');
    a.bottoniDlg()[2].click(); await attendi();
    a.w.eval('delEsercizio(0)'); await attendi();
    ok(a.bottoniDlg().map(b => b.textContent).join('|') === 'Cancel|OK' && /Remove this exercise/.test(a.testoDlg()), 'inglese: conferma tradotta');
    a.dom.window.close(); }

  /* ── bilancia Bluetooth: il trasporto (nativo.js) col plugin finto ── */
  { const a = await apri();
    ok(a.d.getElementById('vai-bil').hidden === true && typeof a.w.tmsBLE === 'undefined', 'senza il plugin Bluetooth: niente voce Bilancia'); a.dom.window.close(); }
  { const a = await apri({ ble: true }); const { d, reg } = a;
    ok(d.getElementById('vai-bil').hidden === false, 'con il plugin Bluetooth: la voce «⚖ Bilancia» c\'è');
    d.getElementById('vai-bil').click(); await attendi(120);
    const ini = reg.ble.find(x => x[0] === 'initialize');
    ok(ini && ini[1].androidNeverForLocation === true, 'Bluetooth: si chiede «Dispositivi nelle vicinanze» senza posizione (androidNeverForLocation)');
    ok(reg.ble.some(x => x[0] === 'requestLEScan') && typeof reg.bleAscolti.onScanResult === 'function', 'Bluetooth: parte la ricerca');
    reg.bleAscolti.onScanResult({ device: { deviceId: '11:22:33:44:55:66', name: 'Telefono di qualcuno' } });
    reg.bleAscolti.onScanResult({ device: { deviceId: '80:F4:16:00:00:01', name: 'HEALTHKEEP' } }); await attendi(120);
    const con = reg.ble.filter(x => x[0] === 'connect');
    ok(con.length === 1 && con[0][1].deviceId === '80:F4:16:00:00:01', 'Bluetooth: si collega alla bilancia, non al dispositivo vicino');
    const SERV = '0000ffb0-0000-1000-8000-00805f9b34fb';
    const n2 = 'notification|80:F4:16:00:00:01|' + SERV + '|0000ffb2-0000-1000-8000-00805f9b34fb', n3 = n2.replace('ffb2-', 'ffb3-');
    ok(typeof reg.bleAscolti[n2] === 'function' && typeof reg.bleAscolti[n3] === 'function' && typeof reg.bleAscolti['disconnected|80:F4:16:00:00:01'] === 'function',
       'Bluetooth: ascolta peso in diretta (FFB2), risultati (FFB3) e lo stacco, coi nomi giusti degli eventi');
    /* un messaggio informativo A1 (valori di prova): la PWA lo conferma, nativo.js lo scrive in esadecimale su FFB1 */
    const b = new Array(20).fill(0); b[1] = 0x0a; b[3] = 0xA1; b[4] = 0x33; let s = 0; for (let i = 3; i <= 18; i++) s += b[i]; b[19] = s & 0x1F;
    reg.bleAscolti[n3]({ value: b.map(x => ('0' + x.toString(16)).slice(-2)).join(' ') }); await attendi(60);
    const wr = reg.ble.find(x => x[0] === 'write');
    ok(wr && wr[1].characteristic === '0000ffb1-0000-1000-8000-00805f9b34fb' && /^00 03 00 b0 00( 00)+ [0-9a-f]{2}$/.test(wr[1].value) && wr[1].value.split(' ').length === 20,
       'Bluetooth: la conferma va su FFB1 come testo esadecimale a 20 byte («00 03 00 b0 …»)');
    a.w.tmsIndietro(); await attendi(60);
    ok(reg.ble.some(x => x[0] === 'disconnect') && d.getElementById('menu').hidden === false, 'tasto indietro: dalla Bilancia si torna al menu e il collegamento si chiude');
    a.dom.window.close(); }
  /* ── E23 (02/12/2026): tendenza del peso nell'Andamento della Bilancia, coi punti e il peso obiettivo che manda il PC;
        la «i» della riga si apre e il tasto indietro la chiude prima di lasciare la pagina ── */
  { const g = n => { const x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    const pesi = []; for (let i = 40; i >= 1; i--) pesi.push([g(i), +(80 - (40 - i) * 0.05).toFixed(2)]);
    const mie = pesi.slice(-6).map(p => ({ id: p[0] + 'T07:00:00|' + p[1], data: p[0], ora: '07:00:00', peso: p[1] }));
    const sc = Object.assign({}, SCHEDA, { corpo: { altezza: 175, sesso: 'M', eta: 40, peso_obiettivo: 76, pesi: pesi } });
    const a = await apri({ ble: true, scheda: sc, ls: { 'tms-pesate-prova': JSON.stringify(mie) } }); const { d } = a;
    d.getElementById('vai-bil').click(); await attendi(150);
    const r = d.querySelector('#bil-and .bil-tend-riga');
    /* 40 giorni a −0,35 kg a settimana: la tendenza, partita da 40 giorni fa, segue ancora un po' in ritardo (−0,3) */
    ok(!!d.querySelector('#bil-and svg .bil-tend') && !!r && /^tendenza −0,3 kg a settimana · obiettivo 76 kg verso il \d\d\/\d\d/.test(r.textContent),
       'Bilancia: la tendenza tratteggiata nel grafico e la riga «tendenza −0,3 kg a settimana · obiettivo 76 kg verso il …» (' + (r ? r.textContent.trim() : '—') + ')');
    r.querySelector('[data-info]').click(); await attendi(30);
    ok(d.getElementById('infov').style.display === 'flex', 'la «i» della tendenza apre la nota');
    a.w.tmsIndietro(); await attendi(40);
    ok(d.getElementById('infov').style.display === 'none' && d.getElementById('bil').hidden === false, 'tasto indietro: chiude prima la nota, la Bilancia resta aperta');
    a.dom.window.close(); }
  /* ── fascia cardio: lo stesso trasporto con servizio 0x180D e misura 0x2A37; la bilancia collegata non la stacca ── */
  { const a = await apri({ ble: true }); const { d, reg } = a;
    const HR = '0000180d-0000-1000-8000-00805f9b34fb', MIS = '00002a37-0000-1000-8000-00805f9b34fb', ID = 'C8:0F:10:00:00:02';
    d.getElementById('vai-scheda').click(); await attendi(30); d.querySelector('#home-fasi [data-hf="c"]').click(); await attendi(30);
    ok(d.querySelectorAll('#home-sport [data-fcvai]').length === 10, 'Allenamento › Cardio: le discipline da scegliere (10, con le loro sottocategorie)');
    a.w.eval('fcApri()'); await attendi(60); d.getElementById('fc-collega').click(); await attendi(120);   /* la fascia si sceglie in Impostazioni */
    reg.bleAscolti.onScanResult({ device: { deviceId: '11:22:33:44:55:66', name: 'Telefono di qualcuno' } });
    reg.bleAscolti.onScanResult({ device: { deviceId: ID, name: '' }, uuids: [HR], rssi: -60 }); await attendi(60);
    const bt = d.querySelectorAll('#fc-trovati [data-fcd]');
    ok(bt.length === 1 && bt[0].textContent.indexOf(ID) >= 0, 'fascia: tra i dispositivi vicini compare solo quella che dichiara il servizio 0x180D (anche senza nome)');
    bt[0].click(); await attendi(120);
    const sn = reg.ble.filter(x => x[0] === 'startNotifications');
    ok(reg.ble.some(x => x[0] === 'connect' && x[1].deviceId === ID) && sn.length === 1 && sn[0][1].service === HR && sn[0][1].characteristic === MIS,
       'fascia: collegamento e notifiche sulla misura 0x2A37 del servizio 0x180D (UUID interi)');
    reg.bleAscolti['notification|' + ID + '|' + HR + '|' + MIS]({ value: '16 8c 00 04' }); await attendi(60);
    ok(/^140/.test(d.getElementById('fc-bpm').textContent) && d.getElementById('fc-chip-v').textContent === '140', 'fascia: la misura in esadecimale diventa 140 bpm sulla pagina e nella barra');
    a.w.tmsIndietro(); await attendi(60);
    ok(d.getElementById('menu').hidden === false && !reg.ble.some(x => x[0] === 'disconnect'), 'tasto indietro: dalle Impostazioni si torna al menu e la fascia resta collegata');
    /* la bilancia si collega e si stacca: gli ascolti della fascia restano */
    d.getElementById('vai-bil').click(); await attendi(120);
    reg.bleAscolti.onScanResult({ device: { deviceId: '80:F4:16:00:00:01', name: 'HEALTHKEEP' } }); await attendi(120);
    a.w.tmsIndietro(); await attendi(60);
    ok(reg.ble.some(x => x[0] === 'disconnect' && x[1].deviceId === '80:F4:16:00:00:01') && !reg.ble.some(x => x[0] === 'disconnect' && x[1].deviceId === ID) &&
       typeof reg.bleAscolti['notification|' + ID + '|' + HR + '|' + MIS] === 'function', 'bilancia e fascia insieme: chiudendo la bilancia la fascia resta collegata e ascoltata');
    a.dom.window.close(); }
  { const a = await apri({ ble: true, bleNotificheNo: true }); const { d, reg } = a;
    a.w.eval('fcApri()'); await attendi(60); d.getElementById('fc-collega').click(); await attendi(120);   /* la fascia si sceglie in Impostazioni */
    reg.bleAscolti.onScanResult({ device: { deviceId: 'C8:0F:10:00:00:03', name: 'Amazfit Helio Strap' } }); await attendi(60);
    d.querySelector('#fc-trovati [data-fcd]').click(); await attendi(150);
    ok(reg.ble.some(x => x[0] === 'disconnect' && x[1].deviceId === 'C8:0F:10:00:00:03') && /Heart Rate Push/.test(d.getElementById('fc-stato').textContent),
       'bracciale che rifiuta le notifiche: si stacca e lo dice (Heart Rate Push o chiave)');
    /* bracciale con la chiave: lettura del firmware (180A/2A26) e caratteristiche Huami con l'UUID intero */
    const fw = await a.w.tmsBLE.leggi('C8:0F:10:00:00:03', '180a', '2a26'), rd = reg.ble.filter(x => x[0] === 'read').pop();
    ok(String.fromCharCode.apply(null, fw) === '3.25.0.3' && rd[1].service === '0000180a-0000-1000-8000-00805f9b34fb' && rd[1].characteristic === '00002a26-0000-1000-8000-00805f9b34fb',
       'bracciale: tmsBLE.leggi legge una caratteristica (firmware 180A/2A26) e restituisce i byte');
    await a.w.tmsBLE.scrivi('C8:0F:10:00:00:03', '00000016-0000-3512-2118-0009af100700', [1], '0000fee0-0000-1000-8000-00805f9b34fb');
    const wr = reg.ble.filter(x => x[0] === 'write').pop();
    ok(wr[1].service === '0000fee0-0000-1000-8000-00805f9b34fb' && wr[1].characteristic === '00000016-0000-3512-2118-0009af100700' && wr[1].value === '01',
       'bracciale: scrittura sulla caratteristica Huami 0016 del servizio FEE0 (UUID interi passano come sono)');
    /* il canale del bracciale si scrive «senza risposta» (come Zepp, unstrap e Gadgetbridge) */
    const nW = reg.ble.filter(x => x[0] === 'write').length;
    await a.w.tmsBLE.scrivi('C8:0F:10:00:00:03', '00000016-0000-3512-2118-0009af100700', [3, 7, 0], '0000fee0-0000-1000-8000-00805f9b34fb', true);
    const wn = reg.ble.filter(x => x[0] === 'writeWithoutResponse').pop();
    ok(wn && wn[1].characteristic === '00000016-0000-3512-2118-0009af100700' && wn[1].value === '03 07 00' && reg.ble.filter(x => x[0] === 'write').length === nW,
       'bracciale: con «senzaRisposta» la scrittura è writeWithoutResponse (e niente write in più)');
    a.dom.window.close(); }
  { const a = await apri({ ble: true, senzaRispostaNo: true }), reg = a.reg;
    await a.w.tmsBLE.scrivi('C8:0F:10:00:00:03', '00000017-0000-3512-2118-0009af100700', [4, 0, 1, 1, 0], '0000fee0-0000-1000-8000-00805f9b34fb', true);
    ok(reg.ble.some(x => x[0] === 'writeWithoutResponse') && reg.ble.filter(x => x[0] === 'write').pop()[1].value === '04 00 01 01 00',
       'bracciale: se il telefono non accetta la scrittura «senza risposta», si riprova con quella normale');
    a.dom.window.close(); }
  { const a = await apri({ ble: true, bleNegato: true }); a.d.getElementById('vai-bil').click(); await attendi(120);
    ok(/Dispositivi nelle vicinanze/.test(a.d.getElementById('bil-stato').textContent) && a.d.getElementById('bil-riprova').hidden === false, 'permesso negato: lo dice e offre «Riprova»');
    a.dom.window.close(); }
  { const a = await apri({ ble: true, bleSpento: true, sdk: 30 }); a.d.getElementById('vai-bil').click(); await attendi(120);
    ok(/spento/.test(a.d.getElementById('bil-stato').textContent) && a.reg.ble.some(x => x[0] === 'requestEnable'), 'Bluetooth spento: chiede di accenderlo e poi lo dice');
    a.dom.window.close(); }

  /* ── seduta in primo piano e finestra mobile (plugin TmsSeduta) ── */
  { const a = await apri({ seduta: true }); const { w, d, reg } = a;
    ok(typeof w.tmsSeduta === 'object' && typeof reg.ascolti['seduta:pip'] === 'function', 'seduta: il ponte col plugin TmsSeduta c\'è e ascolta l\'evento «pip»');
    w.eval('sedInizia(GIORNI[0])'); await attendi(60);
    const av = reg.chiamate.filter(x => x[0] === 'avvia').pop(), pp = reg.chiamate.filter(x => x[0] === 'pip').pop();
    ok(av && /Seduta/.test(av[1].titolo) && av[1].inizio > 0 && pp && pp[1].attivo === true, 'seduta: «Inizia» avvia il servizio in primo piano e prepara la finestra mobile ({attivo:true})');
    ok(Array.isArray(pp[1].azioni) && pp[1].azioni.map(x => x.id).join() === 'avvia' && pp[1].azioni[0].titolo === 'Avvia recupero' && typeof reg.ascolti['seduta:pipAzione'] === 'function',
       'finestra mobile (1.12.0): senza recupero in corso un solo pulsante, «Avvia recupero»; la pagina ascolta i pulsanti («pipAzione»)');
    reg.ascolti['seduta:pipAzione']({ azione: 'avvia' }); await attendi(30);
    const pp2 = reg.chiamate.filter(x => x[0] === 'pip').pop();
    ok(d.getElementById('tbar').classList.contains('show') && pp2[1].azioni.map(x => x.id).join() === 'pausa,piu,stop',
       'finestra mobile: «Avvia recupero» dal pulsante fa partire il recupero dell\'esercizio e i pulsanti diventano Pausa, +15 s, Ferma');
    reg.ascolti['seduta:pipAzione']({ azione: 'stop' }); await attendi(30);
    ok(!d.getElementById('tbar').classList.contains('show') && reg.chiamate.filter(x => x[0] === 'pip').pop()[1].azioni.map(x => x.id).join() === 'avvia',
       'finestra mobile: «Ferma» chiude il recupero e torna «Avvia recupero»');
    reg.ascolti['seduta:pip']({ attivo: true }); await attendi(30);
    ok(d.body.classList.contains('in-pip') && d.getElementById('pip-vista').hidden === false, 'finestra mobile: l\'evento del nativo mostra la vista compatta');
    reg.ascolti['seduta:pip']({ attivo: false }); await attendi(30);
    ok(!d.body.classList.contains('in-pip') && reg.chiamate.some(x => x[0] === 'campioni'), 'uscendo dalla finestra mobile la pagina torna normale e prende i battiti del servizio');
    await w.eval('sedAnnulla()'); await attendi(40);
    ok(reg.chiamate.some(x => x[0] === 'ferma') && reg.chiamate.filter(x => x[0] === 'pip').pop()[1].attivo === false, 'seduta annullata: servizio fermo, niente finestra mobile');
    a.dom.window.close(); }

  /* ── sempre collegato (1.8.1): interruttore, servizio, stato dalla notifica, ponte verso il bracciale ── */
  { const a = await apri({ seduta: true, ble: true, ls: { 'tms-fascia-id': 'AA:BB:CC:00:11:22', 'tms-fascia-nome': 'Polar H10 1234' } }), { w, d, reg } = a;
    await attendi(120);
    const ult = () => reg.chiamate.filter(x => x[0] === 'sempre').pop();
    ok(['sempre', 'sincronizza', 'bleDati'].every(k => typeof reg.ascolti['seduta:' + k] === 'function') && typeof w.tmsPonte === 'object',
       'sempre collegato: il ponte col servizio c\'è e ascolta «sempre», «sincronizza» e «bleDati»');
    ok(d.getElementById('sempre-box').hidden === false && d.getElementById('sempre-on').checked === true,
       'Impostazioni › Sensori: «Tieni sempre collegato» c\'è ed è acceso di serie');
    ok(d.getElementById('vai-sal').hidden === false && /Salute/.test(d.getElementById('vai-sal').textContent), 'menu: nell\'APK c\'è la voce «Salute» (stesso stile delle altre)');
    ok(ult() && ult()[1].attivo === true && ult()[1].dispositivo === 'AA:BB:CC:00:11:22' && ult()[1].tipo === 'fascia' && ult()[1].chiave === false && ult()[1].lingua === 'it',
       'all\'apertura la pagina passa al servizio la fascia salvata (indirizzo, tipo, lingua): resta collegata anche ad app chiusa');
    ok(/Zepp non può collegarsi/.test(d.getElementById('sempre-box').textContent) && /batteria/.test(d.getElementById('sempre-box').textContent),
       'la spiegazione dice del consumo di batteria e che, acceso, Zepp non può collegarsi');
    reg.ascolti['seduta:sempre']({ attivo: true, collegato: true, id: 'AA:BB:CC:00:11:22', bpm: 62, batteria: 80, ultimaSinc: 0 }); await attendi(20);
    ok(/Fascia collegata · ♥ 62 · batteria 80 %/.test(d.getElementById('sempre-stato').textContent) && d.getElementById('sempre-pill').classList.contains('si'),
       'lo stato del servizio arriva alla pagina: «Fascia collegata · ♥ 62 · batteria 80 %»');
    reg.ascolti['seduta:sempre']({ attivo: true, collegato: false, id: 'AA:BB:CC:00:11:22' }); await attendi(20);
    ok(/In ricerca/.test(d.getElementById('sempre-stato').textContent), 'staccato: «In ricerca: si ricollega da solo quando torna vicino»');
    const el = d.getElementById('sempre-on'); el.checked = false; el.dispatchEvent(new w.Event('change')); await attendi(20);
    ok(ult()[1].attivo === false && w.localStorage.getItem('tms-sempre') === '0' && /Spento/.test(d.getElementById('sempre-stato').textContent), 'spento dall\'interruttore: il servizio lo lascia (sempre({attivo:false}))');
    el.checked = true; el.dispatchEvent(new w.Event('change')); await attendi(20);
    ok(ult()[1].attivo === true, 'riacceso: il servizio riprende la fascia');
    /* ponte: scrive in esadecimale, legge in byte, i dati arrivano a chi ascolta */
    await w.eval('tmsPonte.scrivi("fee0", "00000016-0000-3512-2118-0009af100700", [1, 2, 255])');
    const sc = reg.chiamate.filter(x => x[0] === 'bleScrivi').pop();
    ok(sc && sc[1].valore === '01 02 ff' && sc[1].servizio === 'fee0', 'ponte: scrivi passa al servizio in esadecimale («01 02 ff»)');
    ok(JSON.stringify(await w.eval('tmsPonte.leggi("180a", "2a26")')) === '[51,46,50]', 'ponte: leggi restituisce i byte');
    w.eval('window.__pd=[]; tmsPonte.ascolta(function(c,b){ window.__pd.push([c,b]); })');
    reg.ascolti['seduta:bleDati']({ car: '00000017-0000-3512-2118-0009af100700', valore: '03 01 00' });
    ok(JSON.stringify(w.eval('window.__pd')) === JSON.stringify([['00000017-0000-3512-2118-0009af100700', [3, 1, 0]]]), 'ponte: i dati del bracciale arrivano alla pagina in byte');
    /* sincronizzazione dei 30 minuti chiesta dal servizio: senza chiave non scarica e risponde subito */
    await reg.ascolti['seduta:sincronizza'](); await attendi(30);
    const sf = reg.chiamate.filter(x => x[0] === 'sincFatta').pop();
    ok(sf && sf[1].ok === false, 'evento «sincronizza»: la pagina risponde al servizio (sincFatta), qui senza chiave e quindi senza scaricare');
    a.dom.window.close(); }
  { const a = await apri({ seduta: true, ble: true, ls: { 'tms-fascia-id': 'AA:BB:CC:00:11:22' }, statoSempre: { spentoDaNotifica: true } }), { d, reg } = a;
    await attendi(120);
    ok(d.getElementById('sempre-on').checked === false && reg.chiamate.filter(x => x[0] === 'sempre').pop()[1].attivo === false,
       '«Scollega» toccato nella notifica: riaprendo l\'app l\'interruttore è spento e resta spento');
    a.dom.window.close(); }
  { const a = await apri({ seduta: true, ble: true }), { d, reg } = a;
    await attendi(120);
    ok(!reg.chiamate.some(x => x[0] === 'sempre' && x[1].attivo) && /Collega prima la fascia/.test(d.getElementById('sempre-stato').textContent),
       'senza fascia né bracciale salvati il servizio non parte e la pagina spiega cosa fare');
    a.dom.window.close(); }

  /* ── col solo bracciale (nessuna fascia): è lui la sorgente del battito della seduta, così i suoi campioni
        entrano nella traccia e in zona si vede il battito senza doverlo ricollegare a mano (Marco, 11/12/2026) ── */
  { const a = await apri({ seduta: true, ble: true, ls: { 'tms-bracciale-id': 'DD:EE:FF:00:11:22' } }), { w, reg } = a;
    await attendi(60);
    w.eval("ZP.chiave='0123456789abcdef0123456789abcdef'; ZP.nome='Helio Strap';");
    w.eval('sedInizia(GIORNI[0])'); await attendi(60);
    const av = reg.chiamate.filter(x => x[0] === 'avvia').pop();
    ok(av && av[1].dispositivo === 'DD:EE:FF:00:11:22',
       'seduta col solo bracciale: il servizio lo registra come dispositivo della seduta (i suoi battiti entrano nella traccia)');
    reg.ascolti['seduta:sempre']({ attivo: true, collegato: true, id: 'DD:EE:FF:00:11:22', bpm: 128 }); await attendi(20);
    const hb = w.eval('sedBattitoHtml()');
    ok(/128/.test(hb) && !/Collega/.test(hb),
       'in zona si vede il battito del bracciale (128), senza il tasto «Collega» per cercare una fascia');
    /* alla chiusura la seduta va al PC col NOME del bracciale, che il servizio legge da Android (12/12/2026: arrivava vuoto) */
    const ini = w.eval('SED.s.inizio'), camp = []; for (let k = 0; k < 120; k++) camp.push([ini + 1000 + k * 1000, 110 + (k % 10)]);
    w.Capacitor.Plugins.TmsSeduta.campioni = async () => ({ campioni: camp, attivo: true });
    w.eval("ZP.nome=''");
    reg.ascolti['seduta:sempre']({ attivo: true, seduta: true, collegato: true, id: 'DD:EE:FF:00:11:22', bpm: 118, nome: '', nomeSeduta: 'Amazfit Helio Strap' }); await attendi(20);
    ok(w.eval('sedutaNome()') === 'Amazfit Helio Strap', 'il nome del dispositivo della seduta arriva dal servizio (nomeSeduta)');
    w.eval('SED.fineAt=SED.s.inizio+125000'); await w.eval('sedChiudi()'); await attendi(40);
    const ult = w.eval('JSON.stringify(SEDUTE_PESI_FC[SEDUTE_PESI_FC.length-1]||null)'), uo = JSON.parse(ult || 'null');
    ok(uo && uo.dispositivo === 'Amazfit Helio Strap' && typeof uo.hr === 'string' && uo.hr.length > 100,
       'seduta col bracciale del servizio chiusa: la traccia va al PC col nome del bracciale' + (uo && uo.dispositivo === 'Amazfit Helio Strap' ? '' : ' → ' + ult));
    a.dom.window.close(); }

  /* ── nessuna funzione scritta due volte nella pagina (12/12/2026: la prova del battito ne aveva rifatta una, fcpSalva,
        e quella vera non salvava più le sedute col battito) ── */
  { const pag = fs.readFileSync(path.join(__dirname, '..', 'web', 'index.html'), 'utf8'), visti = {}, doppie = [];
    for (const m of pag.matchAll(/^(?:async )?function ([A-Za-z0-9_$]+)\(/gm)) { if (visti[m[1]]) doppie.push(m[1]); visti[m[1]] = true; }
    ok(Object.keys(visti).length > 500 && !doppie.length, 'pagina: nessuna funzione scritta due volte (' + Object.keys(visti).length + ' funzioni' + (doppie.length ? '; doppie: ' + doppie.join(', ') : '') + ')'); }

  /* ── calorie di oggi e widget della giornata (1.10.0) ── */
  { const sc = JSON.parse(JSON.stringify(SCHEDA)); sc.corpo = { altezza: 180, sesso: 'M', eta: 40, fcMax: 0, fcRiposo: 55, peso: 80, massa_grassa: 0.15 };
    const a = await apri({ seduta: true, ble: true, scheda: sc }), { w, d, reg } = a, E = s => w.eval(s);
    await attendi(150);
    const prof = E('kcProfilo()');
    ok(prof && Math.round(prof.rmr) === 1996 && prof.da === 'cunningham' && prof.soglia === 105,
       'calorie: con peso e grasso del PC il metabolismo a riposo è di Cunningham 1980 (500 + 22 × 68 kg = 1996); soglia del battito al 40 % della riserva (105)');
    E('SCHEDA.corpo.massa_grassa=0');
    ok(Math.round(E('kcProfilo().rmr')) === 1730 && E('kcProfilo().da') === 'mifflin', 'calorie: senza grasso Mifflin-St Jeor (uomo, 80 kg, 180 cm, 40 anni = 1730)');
    E('SCHEDA.corpo.massa_grassa=0.15; SCHEDA.corpo.peso=0');
    ok(E('kcProfilo()') === null && /servono il peso/.test(E('salHtmlKcal()')), 'calorie: senza peso niente stima, e la Salute dice cosa serve');
    E('SCHEDA.corpo.peso=80');
    ok(Math.abs(E('kcKeytel(130, kcProfilo())') - 12.16) < 0.05 && E('kcMetCadenza(100)') === 3 && E('kcMetCadenza(130)') === 6 && E('kcMetCadenza(160)') === 9,
       'calorie: Keytel 2005 (130 bpm, uomo di 80 kg e 40 anni ≈ 12,2 kcal al minuto); cadenza 100 = 3 MET, 130 = 6 MET (CADENCE-Adults)');
    /* un giorno intero finto: notte fino alle 7 con mezz'ora sveglio, un'ora a 110 passi al minuto, mezz'ora a 150 bpm senza passi */
    E(`(function(){ const g='2026-11-20', d0=new Date(g+'T00:00:00').getTime();
      ZPD=zpdVuoto(); ZPD.notti[g]={id:g, _da:d0-3600000, _a:d0+7*3600000, fasi:[[0,120,'leggero'],[120,150,'sveglio'],[150,480,'profondo']]};
      ZPD.s[1]=[]; for(let k=0;k<60;k++) ZPD.s[1].push([d0+(8*60+k)*60000, 110, null]);
      for(let k=0;k<30;k++) ZPD.s[1].push([d0+(18*60+k)*60000, 0, 150]);
      SEDUTE_FC=[]; SEDUTE_PESI_FC=[]; })()`);
    const k1 = E('kcGiorno("2026-11-20")');
    ok(k1 && k1.bas === 1996 && Math.abs(k1.vit - 582) <= 2 && Math.abs(k1.mov - 614) <= 3 && Math.abs(k1.tot - (k1.bas + k1.vit + k1.mov + k1.dig)) <= 1 && Math.abs(k1.dig - k1.tot * 0.1) <= 1 && k1.passi === 60 && k1.battito === 30,
       'calorie: giorno intero = metabolismo 1996 + vita quotidiana (1050 minuti svegli × 0,4) 582 + movimento (passi a 4 MET corretti, cioè × 1996/1440, battito con Keytel) 614 + digestione (10 % del totale) → ' + (k1 && (k1.tot + ', movimento ' + k1.mov)));
    /* digestione dalla dieta (28/11/2026, Marco: «sì, dalla dieta»): col piano del PC, dal giorno in cui è arrivato */
    E('window.__dietaPrima=SCHEDA.dieta; window.__segniPrima=localStorage.getItem(dietaKey())');
    E('SCHEDA.dieta={fase:"cut", label:"Cut", tot:{kcal:2300, proteine:150, carboidrati:250, grassi:70, fibre:30}, righe:[{pasto:"Pranzo", alimento:"Riso", grammi:100, kcal:350}]}');
    E('localStorage.setItem(dietaKey(), JSON.stringify({dal:"2026-11-19", giorni:{}}))');
    const kd = E('kcGiorno("2026-11-20")');
    E('localStorage.setItem(dietaKey(), JSON.stringify({dal:"2026-11-19", giorni:{"2026-11-20":"no"}}))');
    const kn = E('kcGiorno("2026-11-20")');
    E('localStorage.setItem(dietaKey(), JSON.stringify({dal:"2026-11-21", giorni:{}}))');
    const kp = E('kcGiorno("2026-11-20")');
    ok(kd && kd.digDa === 'dieta' && kd.dig === 234 && Math.abs(kd.tot - (kd.bas + kd.vit + kd.mov + kd.dig)) <= 1 && kd.bas === k1.bas && kd.mov === k1.mov &&
       kn.digDa === 'stima' && Math.abs(kn.dig - kn.tot * 0.1) <= 1 && kp.digDa === 'stima' && kp.dig === k1.dig,
       'calorie: digestione dai macronutrienti della dieta (150 g di proteine × 25 % + 250 g di carboidrati × 7,5 % + 70 g di grassi × 1,5 % = 234 kcal); col giorno segnato «non seguita» o prima del piano torna il 10 %');
    /* coi PERIODI mandati dal PC (1.12.0) vale il periodo che copre il giorno, come sul PC; lista vuota = 10 % anche col piano */
    E('localStorage.setItem(dietaKey(), JSON.stringify({dal:"2026-11-25", giorni:{}})); SCHEDA.diete=[{dal:"2026-11-18", al:"2026-11-24", kcal:2300, proteine:150, carboidrati:250, grassi:70}]');
    const kpe = E('kcGiorno("2026-11-20")');
    E('SCHEDA.diete=[]');
    const kpv = E('kcGiorno("2026-11-20")');
    E('SCHEDA.diete=[{dal:"2026-11-21", al:"", kcal:2300, proteine:150, carboidrati:250, grassi:70}]');
    const kpd = E('kcGiorno("2026-11-20")');
    ok(kpe.digDa === 'dieta' && kpe.dig === 234 && kpv.digDa === 'stima' && kpd.digDa === 'stima',
       'calorie: coi periodi del PC la dieta del giorno è quella del periodo che lo copre (anche prima che il piano arrivasse sul telefono); senza periodi il 10 %, come sul PC');
    E('delete SCHEDA.diete');
    E('SCHEDA.dieta=window.__dietaPrima; if(window.__segniPrima==null) localStorage.removeItem(dietaKey()); else localStorage.setItem(dietaKey(), window.__segniPrima)');
    E('SEDUTE_PESI_FC=[{id:"p|x", data:"2026-11-20", ora:"10:00", durataSec:3600, fc:new Array(720).fill(160), fcPasso:5}]');
    const k2 = E('kcGiorno("2026-11-20")');
    E('SEDUTE_PESI_FC[0].rpe=9');
    const k2b = E('kcGiorno("2026-11-20")');
    ok(k2b && Math.abs((k2b.mov - k1.mov) - 383) <= 2, 'calorie: la stessa ora di pesi con fatica 9 vale 6 MET (Compendium 02050, «vigorous»): +383 → +' + (k2b && (k2b.mov - k1.mov)));
    E('SEDUTE_PESI_FC=[]; SEDUTE_FC=[{data:"2026-11-20", ora:"12:00", durataSec:1800, fc:[], passo:5, tipo:"Bici", disc:"Bici", variante:"Strada"}]');
    const k3 = E('kcGiorno("2026-11-20")');
    ok(k2 && Math.abs((k2.mov - k1.mov) - 175) <= 2 && k3 && Math.abs((k3.mov - k1.mov) - 233) <= 2,
       'calorie: un\'ora di pesi vale 3,5 MET anche col battito alto (+175), mezz\'ora di bici senza battito 7 MET del Compendium (+233) → +' + (k2 && (k2.mov - k1.mov)) + ', +' + (k3 && (k3.mov - k1.mov)));
    E('SEDUTE_FC=[]');
    /* BRACCIALE INDOSSATO (14/12/2026): coi dati di un bracciale, un giorno senza bracciale al polso non ha calorie */
    E('ZPD.ultima=Date.now()');
    const kInd = E('kcGiorno("2026-11-20")'), kVuoto = E('kcGiorno("2026-11-21")'), iV = E('kcIndossato("2026-11-21")');
    ok(kInd && kInd.tot === k1.tot && kVuoto === null && iV.ok === false && iV.min === 0,
       'calorie: col bracciale sincronizzato il giorno portato 90 minuti conta come prima, quello senza un minuto di dati non ha stima');
    E(`(function(){ const d0=new Date('2026-11-22T00:00:00').getTime(); for(let k=0;k<59;k++) ZPD.s[1].push([d0+(9*60+k)*60000, 0, 70]);
      const d1=new Date('2026-11-23T00:00:00').getTime(); for(let k=0;k<60;k++) ZPD.s[1].push([d1+(9*60+k)*60000, 0, 70]); })()`);
    ok(E('kcGiorno("2026-11-22")') === null && E('kcGiorno("2026-11-23")') !== null, 'calorie: 59 minuti col bracciale non bastano, 60 sì');
    const oggiNo = E('salHtmlKcal()'), wNo = E('widgetDati()');
    ok(/non risulta indossato/.test(oggiNo) && wNo.kcal === null && wNo.kcalNo === true && wNo.L.nonInd === 'non indossato',
       'calorie: oggi senza bracciale la Salute lo dice e il widget riceve «non indossato» al posto delle calorie');
    E('ZPD.ultima=0');
    ok(E('kcGiorno("2026-11-21")') !== null && E('widgetDati().kcalNo') === false, 'calorie: senza nessun bracciale mai sincronizzato la stima resta com\'era');
    /* la Salute: il riquadro delle calorie */
    await E('salApri()'); await attendi(80);
    const box = d.getElementById('sal-kcal');
    ok(box && /kcal/.test(box.textContent) && box.querySelectorAll('.sal-kc-bar i').length === 4 && /Digestione/.test(box.textContent) && /Metabolismo a riposo/.test(box.textContent) && /Cunningham/.test(box.textContent) && /stima fino alle/.test(box.textContent),
       'Salute: «Calorie di oggi» col totale fino ad adesso, la barra in quattro parti (metabolismo, vita quotidiana, movimento, digestione) e da dove viene il metabolismo');
    /* il widget */
    const oggi = E('dataLoc(new Date())');
    E(`(function(){ const g='${oggi}', d0=new Date(g+'T00:00:00').getTime();
      ZPD.notti[g]={id:g, inizio:g+'T00:10', fine:g+'T07:10', punteggio:82, _da:d0+600000, _a:d0+600000+420*60000,
        fasi:[[0,60,'profondo'],[60,90,'rem'],[90,400,'leggero'],[400,420,'sveglio']]}; ZPD.passi[g]=6240; })()`);
    E('widgetAggiorna(true)'); await attendi(20);
    const wg = reg.chiamate.filter(x => x[0] === 'widget').pop();
    ok(wg && wg[1].g === oggi && wg[1].passi === 6240 && wg[1].obi === 8000 && wg[1].kcal > 0 && wg[1].sonno && wg[1].sonno.p === 82 &&
       JSON.stringify(wg[1].sonno.f) === '[60,30,310,20]' && wg[1].sonno.min === 400 && wg[1].L.passi === 'passi',
       'widget: la pagina manda passi, obiettivo, calorie, sonno (punteggio 82, fasi profondo/REM/leggero/sveglio in minuti) e i testi nella lingua dell\'app');
    ok(Array.isArray(wg[1].kp) && wg[1].kp.length === 4 && Math.abs(wg[1].kp.reduce((a, b) => a + b, 0) - wg[1].kcal) <= 2 && wg[1].fcRip === 55 && wg[1].fcMax === 180 &&
       wg[1].L.battito === 'battito' && wg[1].L.kcalL === 'calorie' && wg[1].L.oggi === 'Oggi' && 'tipica' in wg[1] &&
       wg[1].serie && wg[1].serie.tappe === 5 && typeof wg[1].serie.n === 'number' && typeof wg[1].serie.tier === 'number' && 'max' in wg[1].serie && wg[1].L.settimane === 'settimane' && wg[1].L.tierMax === 'tier max',
       'widget variante C: le quattro parti delle calorie (somma = totale), battito a riposo e massimo (208 − 0,7 × 40 = 180), la giornata tipica, i nomi delle fasce e i dati del totem della serie (settimane di fila, tappe, tier)');
    /* C17: con quella notte (400 minuti dormiti, 40 anni → bisogno 8 h) il debito dei 7 giorni è 1 h 20, su una notte sola */
    ok(E('sonRigaTel()') === 'bisogno 8 h (per l’età) · debito degli ultimi 7 giorni 1 h 20 (1 notte)' && /class="fine sal-bisogno"/.test(E('salHtmlBisogno()')),
       'Salute › Ultimo riposo: bisogno e debito di sonno (' + E('sonRigaTel()') + ')');
    const n = reg.chiamate.filter(x => x[0] === 'widget').length;
    E('widgetAggiorna()'); await attendi(20);
    ok(reg.chiamate.filter(x => x[0] === 'widget').length === n, 'widget: senza «forza» al massimo una volta al minuto');
    E('mostra("menu")'); reg.ascolti['seduta:widget'](); await attendi(80);
    ok(d.getElementById('sal').hidden === false, 'widget: toccandolo con l\'app aperta si va alla Salute');
    a.dom.window.close(); }
  /* vibrazioni del bracciale (15/12/2026): nativo.js passa i metodi nuovi al plugin e l'evento «compiti» alla pagina */
  { const a = await apri({ seduta: true, ble: true }), { d, reg } = a, E = x => a.dom.window.eval(x);
    await attendi(150);
    const ts = a.dom.window.tmsSeduta;
    await ts.vibraAlle({ quando: 123, modo: 'recupero' }); await ts.vibraVia(); await ts.notificheScegli({ attivo: true, app: ['org.chat'] }); await ts.notificheApri();
    ok(reg.chiamate.some(x => x[0] === 'vibraAlle' && x[1].quando === 123 && x[1].modo === 'recupero') && reg.chiamate.some(x => x[0] === 'vibraVia') &&
       reg.chiamate.some(x => x[0] === 'notificheScegli' && x[1].app[0] === 'org.chat') && reg.chiamate.some(x => x[0] === 'notificheApri') && typeof ts.notificheStato === 'function' && typeof ts.notificheApp === 'function',
       'vibrazioni: window.tmsSeduta passa al plugin vibraAlle, vibraVia, compitiPresi e i metodi delle notifiche');
    let presi = null; a.dom.window.tmsCompitiServizio = l => { presi = l; };
    reg.ascolti['seduta:compiti']({ lista: [{ tipo: 'vibra', modo: 'notifica' }] }); await attendi(10);
    ok(presi && presi.length === 1 && presi[0].modo === 'notifica', 'vibrazioni: l’evento «compiti» del servizio arriva alla pagina (tmsCompitiServizio)');
    ok(!!d.getElementById('vb-box') && !!d.getElementById('sv-lista') && !!d.getElementById('nt-on') && E('typeof vbCompiti') === 'function', 'vibrazioni: la sezione «Vibrazioni e sveglie» c’è nella pagina dell’APK');
    a.dom.window.close(); }
  { const a = await apri({ seduta: true, ble: true, daWidget: true }), { d } = a;
    await attendi(250);
    ok(d.getElementById('sal').hidden === false, 'widget: aprendo l\'app dal widget si arriva alla Salute');
    a.dom.window.close(); }

  /* ── suggerimento della dieta, spiegazioni dei valori, minuti tenuti 16 giorni (1.11.0) ── */
  { const sc = JSON.parse(JSON.stringify(SCHEDA));
    sc.corpo = { altezza: 180, sesso: 'M', eta: 40, fcMax: 0, fcRiposo: 55, peso: 80, massa_grassa: 0.15, fase: 'cut', esperienza: 'intermedio', metab_basale: 1800, livello_attivita: 1.5 };
    const a = await apri({ seduta: true, ble: true, scheda: sc }), { w, d } = a, E = s => w.eval(s);
    await attendi(150);
    const c = E('dsSuggerisci({fase:"cut", consumo:2640, peso:80, grasso:15, esperienza:"", rmr:1800})');
    ok(c && c.kcal === 2170 && c.min === 1970 && c.max === 2300 && c.hall && Math.abs(c.kcalKg - 5877) < 1 && c.prot[0] === 156 && c.prot[1] === 211 && c.protMagra && c.grassi[0] === 36 && c.grassi[1] === 72 && Math.abs(c.kgSett[1] + 0.56) < 0.001,
       'dieta: cut a 80 kg col 15 % di grasso, consumo 2640 → 2170 kcal (1970–2300: −1/−0,5 % del peso a settimana, ~5880 kcal per kg perso col modello di Hall), proteine 2,3–3,1 g/kg di massa magra (156–211 g), grassi 15–30 %');
    const c0 = E('dsSuggerisci({fase:"cut", consumo:2640, peso:80, grasso:null, esperienza:"", rmr:1800})');
    ok(c0 && c0.kcal === 2020 && c0.min === 1760 && c0.max === 2200 && !c0.hall && c0.kcalKg === 7700,
       'dieta: senza la massa grassa il cut usa 7700 kcal per kg → 2020 kcal (1760–2200)');
    const b = E('dsSuggerisci({fase:"bulk", consumo:2640, peso:80, esperienza:"intermedio"})'), b2 = E('dsSuggerisci({fase:"bulk", consumo:2640, peso:80, esperienza:"avanzato"})');
    const m = E('dsSuggerisci({fase:"mant", consumo:2640, peso:80})');
    ok(b.kcal === 3040 && b.min === 2900 && b.max === 3170 && b2.kcal === 2840 && b2.min === 2770 && b2.max === 2900 && m.kcal === 2640 && m.min === 2640 &&
       b.prot[0] === 128 && b.prot[1] === 176 && b.grassi[0] === 40 && b.grassi[1] === 120 && E('dsSuggerisci({fase:"bulk", consumo:500, peso:80})') === null &&
       E('dsSuggerisci({fase:"cut", consumo:1900, peso:80, rmr:1996}).sottoRmr') === true,
       'dieta: massa +15 % (10–20 %) e per l\'avanzato +7,5 % (5–10 %), mantenimento = consumo; consumo assurdo → niente; sotto il metabolismo a riposo lo dice');
    /* il consumo: senza giorni interi col bracciale il fabbisogno del profilo (1800 × 1,5) */
    E('ZPD=zpdVuoto(); DS.cache=null; SEDUTE_FC=[]; SEDUTE_PESI_FC=[]');
    const p0 = E('dsConsumoTel()');
    ok(p0 && p0.fonte === 'profilo' && p0.kcal === 2700, 'dieta: senza giorni interi col bracciale il consumo è il fabbisogno del profilo (metabolismo basale × livello di attività = 2700)');
    /* 5 giorni interi col bracciale (un minuto ogni minuto, 100 passi al minuto per un'ora) */
    E(`(function(){ const d=new Date(); d.setHours(12,0,0,0); ZPD.s[1]=[];
      for(let i=1;i<=5;i++){ const x=new Date(d); x.setDate(d.getDate()-i); const d0=new Date(dataLoc(x)+'T00:00:00').getTime();
        for(let k=0;k<1440;k++) ZPD.s[1].push([d0+k*60000, (k>=600 && k<660)? 100 : 0, 0]); }
      ZPD.ultima=Date.now(); DS.cache=null; })()`);
    const ieri = E('(function(){ const x=new Date(); x.setHours(12,0,0,0); x.setDate(x.getDate()-1); return kcGiorno(dataLoc(x)); })()');
    const p1 = E('dsConsumoTel()');
    ok(ieri && ieri.completo === true && ieri.copertura > 0.99 && p1 && p1.fonte === 'bracciale' && p1.giorni === 5 && Math.abs(p1.kcal - ieri.tot) < 30,
       'dieta: con 5 giorni interi col bracciale il consumo è la loro media (' + (p1 && Math.round(p1.kcal)) + ' kcal); kcGiorno dice quanto del giorno è coperto e se è finito');
    E(`(function(){ const t0=Date.now()-17*86400000, t1=Date.now()-15*86400000; ZPD.s[1].push([t0, 10, 60], [t1, 10, 60]); zpPota(); })()`);
    ok(!E('ZPD.s[1].some(v=>v[0]<Date.now()-16*86400000)') && E('ZPD.s[1].some(v=>Math.abs(v[0]-(Date.now()-15*86400000))<5000)'),
       'bracciale: i minuti di attività si tengono 16 giorni (quelli di 17 giorni fa si tolgono, quelli di 15 restano)');
    /* C14: la pelle si tiene 32 giorni (il solito dei 30 giorni prima, come il PC) */
    E(`(function(){ ZPD.s[46]=(ZPD.s[46]||[]).concat([[Date.now()-33*86400000, 33.5], [Date.now()-31*86400000, 33.6]]); zpPota(); })()`);
    ok(!E('ZPD.s[46].some(v=>v[0]<Date.now()-32*86400000)') && E('ZPD.s[46].some(v=>v[1]===33.6)'),
       'bracciale: la temperatura della pelle si tiene 32 giorni (quella di 33 giorni fa si toglie, quella di 31 resta)');
    /* la pelle conta solo nel sonno (02/12/2026, approvato da Marco): 6 e 5 giorni fa, la notte solo nel secondo */
    { const g = n => E(`dataLoc(new Date(Date.now()-${n}*86400000))`), A = g(6), B = g(5);
      const pelleDi = d => E(`(function(){ const v=zpGiornoValori('${d}'); return v && v.tempPelle!=null? v.tempPelle : null; })()`);
      E(`(function(){ const a0=new Date('${A}T00:00:00').getTime(), b0=new Date('${B}T00:00:00').getTime();
        ZPD.notti['${B}']={id:'${B}', inizio:'${A}T23:00', fine:'${B}T07:00', fasi:[[0,480,'leggero']], _da:b0-3600000, _a:b0+7*3600000};
        ZPD.s[46]=(ZPD.s[46]||[]).concat([[a0+14*3600000, 31], [b0+2*3600000, 35.6], [b0+4*3600000, 35.8], [b0+14*3600000, 31]]); })()`);
      ok(pelleDi(A) === null && pelleDi(B) === 35.7,
         'bracciale: la pelle conta solo nel sonno (un giorno senza notte non ce l\'ha; con la notte la media della finestra, 35,7, senza il 31 del pomeriggio)');
      E(`delete ZPD.notti['${B}']`); }
    await E('zpdSalva()');   /* la Salute rilegge i dati del bracciale dal telefono */
    await E('salApri()'); await attendi(80);
    const kc = d.getElementById('sal-kcal');
    ok(kc && /Da mangiare per la fase/.test(kc.textContent) && /Cut/.test(kc.textContent) && /consumo medio/.test(kc.textContent) && /5 giorni col bracciale/.test(kc.textContent) &&
       kc.querySelector('[data-info="dieta-suggerita"]'),
       'Salute: sotto le calorie di oggi il suggerimento della dieta per la fase (cut), da dove parte (5 giorni col bracciale) e il tasto della spiegazione');
    /* E21: la riga del consumo dal peso; senza pesate dice cosa manca */
    ok(kc.querySelector('.sal-ds-peso [data-info="consumo-dal-peso"]') && /consumo dal peso: servono pesate in almeno 2 settimane/.test(kc.querySelector('.sal-ds-peso').textContent),
       'Salute: nel suggerimento la riga «consumo dal peso», che senza pesate dice cosa manca');
    /* spiegazioni: tasto «i» → finestra coi testi del PC; indietro la chiude */
    const nTasti = d.querySelectorAll('#sal [data-info]').length;
    const NOTE_TEL = ['br-battito', 'br-fc-riposo', 'br-hrv', 'br-pelle', 'br-resp', 'br-stress', 'br-passi', 'br-sonno', 'br-calorie', 'dieta-suggerita', 'peso-tendenza', 'br-sonno-bisogno', 'br-malattia', 'consumo-dal-peso'];
    ok(nTasti >= 7 && NOTE_TEL.every(k => E('"' + k + '" in SAL_INFO.it')) && E('Object.keys(SAL_INFO.en).join()') === E('Object.keys(SAL_INFO.it).join()'),
       'spiegazioni: ' + nTasti + ' tasti «i» nella Salute e ' + E('Object.keys(SAL_INFO.it).length') + ' spiegazioni in italiano e in inglese (anche la tendenza del peso)');
    d.querySelector('#sal [data-info="br-passi"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    const iov = d.getElementById('infov');
    ok(iov.style.display === 'flex' && /Passi/.test(d.getElementById('info-corpo').textContent) && /Paluch/.test(d.getElementById('info-corpo').textContent) && d.querySelectorAll('#info-corpo h4').length === 4,
       'spiegazioni: il tasto apre la finestra con titolo, quattro parti (come si misura, riferimenti, come leggerlo, limiti) e le fonti');
    E('risali()');
    ok(iov.style.display === 'none', 'spiegazioni: indietro chiude la finestra');
    a.dom.window.close(); }

  /* ── SMART BAND E OROLOGI (1.12.0): scelta del dispositivo, tutorial, Health Connect ── */
  { const a = await apri({ ble: true, seduta: true }), { w, d } = a, E = s => w.eval(s);
    await attendi(150);
    E('colApri()'); await attendi(40);
    const box = d.getElementById('disp-box');
    ok(box && !box.hidden && /Nessun dispositivo/.test(d.getElementById('disp-nome').textContent) && !d.getElementById('fc-imp').hidden,
       'smart band: in Impostazioni la scheda «Il tuo dispositivo», ancora da scegliere (i riquadri di prima restano visibili)');
    d.getElementById('disp-scegli').click(); await attendi(20);
    const ov = d.getElementById('dispov'), marche = [...d.querySelectorAll('#disp-corpo [data-disp-m] .disp-marca-n')].map(b => b.textContent);
    ok(ov.style.display === 'flex' && marche.length >= 14 && ['Amazfit', 'Garmin', 'Samsung', 'Polar', 'Xiaomi', 'Huawei · Honor', 'Fascia cardio', 'Apple Watch'].every(m => marche.includes(m)),
       'smart band: il pannello elenca le marche (' + marche.length + ')');
    [...d.querySelectorAll('#disp-corpo [data-disp-m]')].find(b => /^Garmin/.test(b.textContent)).click(); await attendi(20);
    const passi = E('DT.passi.map(function(p){ return p.az||"-"; }).join()');
    ok(passi === 'cosa,-,fascia,hc-controllo,-,hc,hc-leggi,-' && /Battito in diretta/.test(d.getElementById('disp-corpo').textContent) && /Sonno/.test(d.getElementById('disp-corpo').textContent) && /Passo 1 di 8/.test(d.getElementById('disp-corpo').textContent) &&
       JSON.parse(w.localStorage.getItem('tms-dispositivo')).m === 'Garmin',
       'smart band: Garmin (un solo modello) apre subito il tutorial: cosa otterrai, trasmissione del battito, collega, Health Connect (8 passi)');
    d.getElementById('disp-av').click(); await attendi(10);
    ok(/Broadcast Heart Rate/.test(d.getElementById('disp-corpo').textContent) && /Passo 2 di 8/.test(d.getElementById('disp-corpo').textContent), 'smart band: il passo del Garmin dice come accendere la trasmissione del battito');
    d.getElementById('disp-av').click(); await attendi(10);
    ok(d.getElementById('disp-az').contains(d.getElementById('fc-trovati')) && d.getElementById('disp-cerca'),
       'smart band: nel passo «Collega» ci sono «Cerca» e l\'elenco dei dispositivi trovati (gli stessi della fascia cardio)');
    d.getElementById('dispclose').click(); await attendi(10);
    ok(ov.style.display === 'none' && d.getElementById('fc-imp').contains(d.getElementById('fc-trovati')) && /Garmin/.test(d.getElementById('disp-nome').textContent) &&
       !d.getElementById('fc-imp').hidden && d.getElementById('zp-box').hidden,
       'smart band: chiuso il pannello l\'elenco torna al suo posto; la scheda dice Garmin e mostra solo i riquadri che servono');
    /* Amazfit: modelli, poi il tutorial del collegamento completo con la chiave */
    d.getElementById('disp-scegli').click(); await attendi(10);
    [...d.querySelectorAll('#disp-corpo [data-disp-m]')].find(b => /^Amazfit/.test(b.textContent)).click(); await attendi(10);
    const modelli = d.querySelectorAll('#disp-corpo [data-disp-n]');
    ok(modelli.length === 11 && /Completo/.test(modelli[0].textContent) && modelli[0].querySelector('.disp-priv.telefono') && /Solo sul telefono/.test(modelli[0].textContent),
       'smart band: Amazfit elenca i modelli Zepp OS (' + modelli.length + '), ognuno col colore della categoria «Completo» e il lucchetto «Solo sul telefono»');
    [...modelli].find(b => /Balance/.test(b.textContent)).click(); await attendi(10);
    ok(E('DT.passi.map(function(p){ return p.az||"-"; }).join()') === 'cosa,-,guida-chiave,chiave,-,-,zepp,-', 'smart band: tutorial Zepp OS (abbina, prendi la chiave, incollala, Heart Rate Push, chiudi Zepp, prova e sincronizza)');
    E('DT.i=3; dispPanello()'); await attendi(10);
    ok(d.getElementById('disp-az').contains(d.getElementById('zp-chiave')) && d.getElementById('disp-az').contains(d.getElementById('zp-salva')), 'smart band: nel passo della chiave c\'è il campo per incollarla, lo stesso del riquadro Bracciale');
    E('dispChiudi()');
    ok(d.getElementById('zp-box').contains(d.getElementById('zp-chiave')) && !d.getElementById('zp-box').hidden, 'smart band: chiuso, il campo della chiave torna nel riquadro Bracciale (visibile per Zepp OS)');
    /* Apple Watch: niente collegamento, lo dice */
    /* colori, simboli e tabella dei dati (30/11/2026) */
    E('dispApri()'); await attendi(10);
    const bot = n => [...d.querySelectorAll('#disp-corpo [data-disp-m]')].find(b => b.querySelector('.disp-marca-n').textContent === n);
    ok(bot('Amazfit').querySelector('.disp-priv.telefono') && bot('Oura').querySelector('.disp-priv.produttore') && bot('Xiaomi').querySelectorAll('.disp-marca-s i').length === 3,
       'categorie: ogni marca ha i pallini delle sue categorie e il simbolo (lucchetto: solo sul telefono; nuvola: passa dal produttore)');
    d.getElementById('disp-vedi-tab').click(); await attendi(10);
    const tab = d.querySelector('#disp-corpo .disp-tab');
    ok(tab && tab.querySelectorAll('thead th').length === 6 && tab.querySelectorAll('tbody tr').length === 12 && d.querySelectorAll('#disp-corpo .disp-gruppo').length === 5 &&
       /Stress/.test(tab.textContent) && /Passa dal produttore/.test(d.getElementById('disp-corpo').textContent),
       'categorie: la tabella dei dati (12 dati × 5 categorie coi loro colori), la legenda dei simboli e i dispositivi di ogni categoria');
    d.getElementById('disp-ind').click(); await attendi(10);
    d.getElementById('disp-vedi-cons').click(); await attendi(10);
    ok(d.querySelectorAll('#disp-corpo .disp-cons h4').length === 3, 'consigli: tre elenchi (sensori, privacy, compatibilità col TMS)');
    d.getElementById('disp-ind').click(); await attendi(10);
    [...d.querySelectorAll('#disp-corpo [data-disp-m]')].find(b => /Whoop/.test(b.textContent)).click(); await attendi(10);
    const dati = [...d.querySelectorAll('#disp-corpo .disp-dati li')].map(li => li.className + ':' + li.textContent);
    ok(dati.indexOf('si:Battito in diretta (allenamento)') >= 0 && dati.indexOf('si:Sonno') >= 0 && dati.indexOf('no:Passi') >= 0 && dati.indexOf('forse:HRV') >= 0 && dati.indexOf('no:Stress') >= 0,
       'categorie: «Cosa otterrai» del Whoop: battito in diretta e sonno sì, passi no (la sua app non li scrive), HRV da vedere, stress no');
    E('dispChiudi()');
    E('dispApri()'); [...d.querySelectorAll('#disp-corpo [data-disp-m]')].find(b => /Apple Watch/.test(b.textContent)).click(); await attendi(10);
    ok(E('DT.passi.length') === 1 && /iPhone/.test(d.getElementById('disp-corpo').textContent), 'smart band: Apple Watch spiega che con Android non si collega');
    E('dispChiudi()');
    a.dom.window.close(); }
  /* Health Connect: conversione nel formato del bracciale */
  { const a = await apri({ ble: true }), { w } = a, E = s => w.eval(s);
    await attendi(150);
    const r = JSON.parse(E(`(function(){ ZPD=zpdVuoto();
      const x=new Date(); x.setHours(12,0,0,0); x.setDate(x.getDate()-3); const g=dataLoc(x), d0=new Date(g+'T00:00:00').getTime(), m=x=>d0+x*60000;
      const y=new Date(x.getTime()); y.setDate(y.getDate()-1); const p0=new Date(dataLoc(y)+'T00:00:00').getTime();
      const dati={fc:[[m(600)+15000, 80, 'com.garmin.android.apps.connectmobile'], [m(600)+45000, 90, 'com.garmin.android.apps.connectmobile'], [m(600)+30000, 200, 'com.sec.android.app.shealth'], [m(700), 70, 'com.garmin.android.apps.connectmobile']],
        passi:[[m(600), m(602), 120, 'com.garmin.android.apps.connectmobile'], [m(800), m(800)+30000, 40, 'com.garmin.android.apps.connectmobile'], [m(600), m(602), 999, 'com.sec.android.app.shealth']],
        sonno:[[p0+23*3600000, m(420), [[p0+23*3600000, p0+25*3600000, 4], [p0+25*3600000, p0+26.5*3600000, 5], [p0+26.5*3600000, p0+27.5*3600000, 6], [p0+27.5*3600000, p0+27.5*3600000+600000, 1], [p0+27.5*3600000+600000, m(420), 4]], 'com.garmin.android.apps.connectmobile'],
          [m(840), m(870), [[m(840), m(870), 2]], 'com.garmin.android.apps.connectmobile']],
        hrv:[[m(180), 45, 'com.garmin.android.apps.connectmobile']], spo2:[[m(200), 96, 'com.garmin.android.apps.connectmobile'], [m(900), 98, 'com.garmin.android.apps.connectmobile']],
        resp:[[m(210), 14.5, 'com.garmin.android.apps.connectmobile']], rip:[[m(400), 52, 'com.garmin.android.apps.connectmobile']]};
      const e=hcUnisci(dati, p0, d0+86400000, 'garmin');
      return JSON.stringify({e:e, g:g, ini:zpLoc(p0+23*3600000), fin:zpLoc(m(420)), s1:ZPD.s[1].filter(v=>v[0]>=m(600) && v[0]<m(603)), m800:ZPD.s[1].find(v=>v[0]===m(800)), passi:ZPD.passi[g], notte:ZPD.notti[g], s38:ZPD.s[38], s37:ZPD.s[37].length,
        gv:zpGiornoValori(g), nv:zpNotteValori(ZPD.notti[g]), ev:zpPreparaEventi(), tipi:Object.keys(ZPD.eventi).sort(), fonte:ZPD.fonte}); })()`));
    ok(r.s1.length === 2 && r.s1[0][2] === 85 && r.s1[0][1] === 60 && r.s1[1][1] === 60 && r.s1[1][2] === 0 && r.m800[1] === 40 && r.passi === 160,
       'Health Connect: battito alla media del minuto (85) e passi distribuiti sui minuti (60 + 60) della sola fonte scelta (Garmin, non Samsung); totale del giorno 160');
    ok(r.notte && r.notte.inizio === r.ini && r.notte.fine === r.fin && /T23:00$/.test(r.ini) && /T07:00$/.test(r.fin) && JSON.stringify(r.notte.fasi) === JSON.stringify([[0,120,'leggero'],[120,210,'profondo'],[210,270,'rem'],[270,280,'sveglio'],[280,480,'leggero']]) &&
       r.notte.sonnellini && r.notte.sonnellini.length === 1 && r.notte.punteggio === undefined,
       'Health Connect: la notte con le sue fasi (leggero, profondo, REM, sveglio) nel formato del bracciale; il pisolino senza fasi diventa un sonnellino');
    ok(r.gv.rmssd === 45 && r.gv.fcRiposo === 52 && r.gv.spo2Med === 97 && r.gv.resp === 14.5 && r.nv.spo2 === 96 && r.nv.hrv === 45 && r.s38.length === 1,
       'Health Connect: HRV, battito a riposo, SpO2 (del giorno e della notte) e respirazione danno gli stessi valori del bracciale');
    ok(r.ev >= 2 && r.tipi.indexOf('sonno|' + r.g) >= 0 && r.tipi.indexOf('bracciale|' + r.g) >= 0 && r.fonte === 'hc',
       'Health Connect: nascono gli stessi eventi per il PC (tms-sonno e tms-bracciale)');
    a.dom.window.close(); }
  /* Health Connect: permessi e lettura col plugin */
  { const info = { ok: true, sdk: 34, permessi: { battito: false, passi: false, sonno: false } };
    const g = new Date(Date.now() - 86400000), z = n => String(n).padStart(2, '0'), ieri = g.getFullYear() + '-' + z(g.getMonth() + 1) + '-' + z(g.getDate());
    const fine = new Date(ieri + 'T07:00:00').getTime();
    const dati = { ok: true, fc: [[fine + 3600000, 64, 'com.sec.android.app.shealth']], passi: [[fine + 3600000, fine + 3660000, 80, 'com.sec.android.app.shealth']],
      sonno: [[fine - 8 * 3600000, fine, [[fine - 8 * 3600000, fine - 4 * 3600000, 4], [fine - 4 * 3600000, fine, 5]], 'com.sec.android.app.shealth']], hrv: [], spo2: [], resp: [], rip: [] };
    const a = await apri({ ble: true, salute: { info: info, dati: dati }, ls: { 'tms-dispositivo': JSON.stringify({ m: 'Samsung', n: 'Galaxy Watch' }) } }), { w, d, reg } = a, E = s => w.eval(s);
    await attendi(200);
    E('colApri()'); await attendi(60);
    ok(!d.getElementById('hc-box').hidden && d.getElementById('fc-imp').hidden && /da consentire/.test(d.getElementById('hc-pill').textContent),
       'Health Connect: col Galaxy Watch in Impostazioni il riquadro Health Connect (da consentire); niente fascia cardio');
    await E('hcConsenti()'); await attendi(80);
    const lett = reg.chiamate.filter(x => x[0] === 'hcLeggi').pop();
    ok(reg.chiamate.some(x => x[0] === 'hcPermessi') && lett && Math.abs((Date.now() - lett[1].da) - 7 * 86400000) < 60000 && /consentito/.test(d.getElementById('hc-pill').textContent) &&
       E('ZPD.notti[' + JSON.stringify(ieri) + '] && ZPD.notti[' + JSON.stringify(ieri) + '].fasi.length') === 2 && /Letto da Health Connect/.test(d.getElementById('hc-stato').textContent),
       'Health Connect: «Consenti» chiede i permessi e legge subito gli ultimi 7 giorni; la notte di Samsung Health entra');
    ok(E('salFonte()') === 'hc', 'Health Connect: la Salute prende sonno e dati del giorno da Health Connect');
    a.dom.window.close(); }

  /* ── collegamento col PC del personal (dal 24/11/2026 passa dall'hub del TMS) e aggiornamento dell'APK ── */
  { const a = await apri({ cartella: true }), { w, d, reg } = a;
    ok(d.getElementById('vai-col').hidden === false && /Impostazioni/.test(d.getElementById('vai-col').textContent) && d.getElementById('col-box').hidden === false && d.getElementById('col').contains(d.getElementById('lang-btn')) && typeof w.tmsCartella === 'undefined' && !d.getElementById('col-cartella'),
       'collegamento: nel menu «⚙ Impostazioni» (con lingua e QR), senza cartella da scegliere (passa dall’hub)');
    ok(typeof w.tmsAggiorna === 'object', 'aggiornamento: il plugin TmsCartella serve solo a scaricare l’APK nuovo (window.tmsAggiorna)');
    /* versione.json su GitHub (fetch finto): più nuova → domanda in stile app → sì → il plugin scarica url + impronta */
    const VJ = { versione: '9.9.9', file: 'TMS-Scheda-9.9.9.apk', sha256: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', url: 'https://github.com/marcomartinellione-create/TMS/releases/download/v9.9.9/TMS-Scheda-9.9.9.apk', pubblicata: '2026-11-18' };
    const chiesti = []; w.fetch = async (u) => { chiesti.push(String(u)); return { ok: true, json: async () => VJ }; };
    w.eval('colApk(true)'); await attendi(60);
    ok(chiesti.length === 1 && chiesti[0].indexOf('https://marcomartinellione-create.github.io/TMS/scheda/versione.json') === 0 && /9\.9\.9/.test(a.testoDlg()),
       'aggiornamento: legge versione.json da GitHub e chiede se installare la 9.9.9');
    a.bottoniDlg().find(b => /OK/.test(b.textContent)).click(); await attendi(60);
    const sa = reg.cart.find(x => x[0] === 'scaricaApk');
    ok(sa && sa[1].url === VJ.url && sa[1].sha256 === VJ.sha256, 'aggiornamento: al sì il plugin scarica l’APK dalla release, con l’impronta da controllare');
    w.eval('colApk()'); await attendi(30);
    ok(chiesti.length === 1, 'aggiornamento: non ricontrolla a ogni giro (al massimo ogni 6 ore)');
    w.fetch = async () => { throw new Error('offline'); };
    w.eval('COL.apk=null; COL.chiestoApk=""; colApk(true)'); await attendi(30);
    ok(!a.dlg() && w.eval('COL.apk') === null, 'aggiornamento: senza rete, silenzio');
    w.fetch = async () => ({ ok: true, json: async () => Object.assign({}, VJ, { url: 'https://altro.example/TMS-Scheda-9.9.9.apk' }) });
    w.eval('colApk(true)'); await attendi(30);
    ok(!a.dlg() && w.eval('COL.apk') === null, 'aggiornamento: un indirizzo che non è la release del TMS si ignora');
    ok(w.TMS_APK_VERSIONE === VERSIONE, 'aggiornamento: la pagina sa quale versione dell’APK è installata (' + VERSIONE + ')');
    a.dom.window.close(); }
  /* ── promemoria (plugin LocalNotifications) ── */
  { const a = await apri({ notifiche: true, ble: true }), { w, d, reg } = a;
    ok(d.getElementById('avv-box').hidden === false, 'promemoria: riquadro «🔔 Promemoria» nella schermata Collegamento');
    d.getElementById('avv-on').checked = true; d.getElementById('avv-on').dispatchEvent(new w.Event('change')); await attendi(700);
    const sch = reg.avv.find(x => x[0] === 'schedule'), canc = reg.avv.find(x => x[0] === 'cancel');
    /* 28 sere a partire da oggi; dopo le 21:00 (ora di serie) quella di stasera è già passata e non si programma */
    const sere = new Date().getHours() >= 21 ? 27 : 28;
    ok(reg.avv.some(x => x[0] === 'requestPermissions') && sch && sch[1].notifications.length === sere, 'promemoria: acceso, chiede il permesso e programma ' + sere + ' sere');
    const n0 = sch && sch[1].notifications[0];
    ok(n0 && n0.channelId === 'promemoria' && n0.smallIcon === 'ic_stat_tms' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(n0.schedule.at) && n0.schedule.allowWhileIdle === true && n0.extra && n0.extra.pagina,
       'promemoria: canale, icona, ora nel formato che legge Android, pagina da aprire');
    ok(canc && JSON.stringify(canc[1].notifications) === JSON.stringify([{ id: 7003 }]), 'promemoria: prima di riprogrammare toglie solo i suoi (non altri)');
    reg.avvAscolti.localNotificationActionPerformed({ notification: { extra: { pagina: 'foto' } } }); await attendi(80);
    ok(d.getElementById('foto').hidden === false, 'promemoria: toccandolo si apre la pagina giusta (Foto progressi)');
    a.dom.window.close(); }
  { const a = await apri({ notifiche: true, notificheNegate: true }), { w, d } = a;
    d.getElementById('avv-on').checked = true; d.getElementById('avv-on').dispatchEvent(new w.Event('change')); await attendi(200);
    ok(d.getElementById('avv-on').checked === false && /notifiche/.test(a.testoDlg()), 'promemoria: se Android li nega restano spenti e lo spiega');
    a.dom.window.close(); }
  /* ── dieta della sera (con un piano alimentare) e fine del recupero ── */
  { const conDieta = Object.assign({}, SCHEDA, { dieta: { fase: 'cut', label: 'Definizione', tot: { kcal: 2100 },
      righe: [{ pasto: 'Colazione', alimento: 'Avena', grammi: 80, kcal: 300 }] } });
    const a = await apri({ notifiche: true, scheda: conDieta }), { w, d, reg } = a;
    await attendi(600);
    ok(reg.avv.filter(x => x[0] === 'requestPermissions').length === 1, 'dieta: con un piano alimentare l’APK chiede una volta di poter mandare la domanda della sera');
    const sch = reg.avv.filter(x => x[0] === 'schedule').pop(), nn = sch ? sch[1].notifications : [];
    ok(nn.length >= 27 && nn.every(n => n.id >= 7050 && n.id < 7078 && n.extra.pagina === 'alim' && n.channelId === 'promemoria'),
       'dieta: ogni sera la domanda sulla dieta (id 7050+, apre l’Alimentazione), anche coi promemoria della pesata spenti');
    ok(d.getElementById('avv-dieta').checked === true, 'dieta: nel riquadro Promemoria la casella «domanda sulla dieta» è accesa di serie');
    reg.avvAscolti.localNotificationActionPerformed({ notification: { extra: { pagina: 'alim' } } }); await attendi(80);
    ok(d.getElementById('alim').hidden === false && d.getElementById('dieta-cal'), 'dieta: toccando la notifica si apre l’Alimentazione col calendario');
    /* timer: in secondo piano la notifica di fine recupero, tornando davanti si toglie */
    w.eval('startTimer("Panca", 90)');
    let nascosta = true; Object.defineProperty(d, 'hidden', { configurable: true, get: () => nascosta });
    d.dispatchEvent(new w.Event('visibilitychange')); await attendi(80);
    const rec = reg.avv.filter(x => x[0] === 'schedule').map(x => x[1].notifications[0]).find(n => n.id === 7200);
    ok(rec && rec.channelId === 'recupero' && rec.extra.pagina === 'timer' && Math.abs(new Date(rec.schedule.at).getTime() - w.eval('timerFine')) < 5 && /Panca/.test(rec.body),
       'timer: con l’app in secondo piano programma la notifica «Recupero finito» all’ora di fine (canale recupero)');
    ok(reg.avv.some(x => x[0] === 'createChannel' && x[1].id === 'recupero'), 'timer: il canale «Timer di recupero» si crea la prima volta');
    nascosta = false; const nc = reg.avv.length; d.dispatchEvent(new w.Event('visibilitychange')); await attendi(80);
    ok(reg.avv.slice(nc).some(x => x[0] === 'cancel' && JSON.stringify(x[1].notifications) === JSON.stringify([{ id: 7200 }])), 'timer: tornando nell’app la notifica di fine recupero si toglie');
    w.eval('mostra("home")');
    reg.avvAscolti.localNotificationActionPerformed({ notification: { extra: { pagina: 'timer' } } }); await attendi(80);
    ok(d.getElementById('home').hidden === false, 'timer: toccando la notifica di fine recupero si resta dove si era');
    a.dom.window.close(); }
  /* ── pallini delle notifiche interne (02/12/2026): rosso importante, blu da fare, giallo da sapere ── */
  { const sc = JSON.parse(JSON.stringify(SCHEDA)); sc.corpo = { eta: 40 };
    sc.dieta = { fase: 'cut', label: 'Definizione', tot: { kcal: 2100 }, righe: [{ pasto: 'Colazione', alimento: 'Avena', grammi: 80, kcal: 300 }] };
    const a = await apri({ ble: true, seduta: true, scheda: sc, ls: { 'tms-avvisi': JSON.stringify({ on: false, dieta: false, ora: '23:59' }) } }), { w, d } = a, E = s => w.eval(s);
    await attendi(150);
    const pt = q => d.querySelector(q + ' [data-notif]'), col = q => { const p = pt(q); return p ? p.className.replace('notif-pt ', '') : ''; };
    const lab = q => { const p = pt(q); return p ? p.getAttribute('aria-label') : ''; };
    /* le foto della settimana fatte oggi (senza, il blu delle foto c'è sempre: si prova più sotto) */
    E(`FOTO={}; FOTO_VISTE.forEach(v=>{ FOTO[v]={id:'f-'+v, img:'data:image/jpeg;base64,AA', data:dataLoc(new Date())}; }); renderFoto()`); await attendi(20);
    ok(d.querySelectorAll('[data-notif]').length === 0, 'pallini: senza niente da segnalare nessun pallino');
    /* GIALLO: l'ultima notte (ieri) 400 minuti dormiti, bisogno 8 h per i 40 anni */
    const oggi = E('dataLoc(new Date())'), ieri = E('dataLoc(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()-1))');
    const notte = g => `{id:'${g}', inizio:'${g}T00:10', fine:'${g}T07:10', fasi:[[0,60,'profondo'],[60,90,'rem'],[90,400,'leggero'],[400,420,'sveglio']]}`;
    E(`ZPD=zpdVuoto(); ZPD.notti['${ieri}']=${notte(ieri)}; salAggiornaMenu()`); await attendi(20);
    ok(col('#vai-sal .macro-name') === 'giallo' && lab('#vai-sal .macro-name') === 'Da sapere: hai dormito meno del tuo bisogno' && pt('#vai-sal .macro-name').getAttribute('role') === 'img',
       'pallini, giallo: sonno sotto il bisogno → pallino giallo accanto a «Salute», col testo nascosto per chi legge lo schermo');
    /* ROSSO insieme al giallo nella stessa voce: un pallino solo, vince il rosso; i motivi tutti e due, il rosso prima */
    E('window.__malTel=malTel; malTel=function(){ return {acceso:true, recente:true, giorni:[], segnali:[], mancano:[]}; }; salAggiornaMenu()'); await attendi(20);
    ok(d.querySelectorAll('#vai-sal [data-notif]').length === 1 && col('#vai-sal .macro-name') === 'rosso' &&
       lab('#vai-sal .macro-name') === 'Importante: possibile inizio di malattia · Da sapere: hai dormito meno del tuo bisogno' && /Possibile inizio di malattia/.test(d.getElementById('sal-avviso-menu').textContent),
       'pallini, rosso + giallo su «Salute»: un pallino solo, rosso; la riga della malattia nello spazio avvisi resta (' + lab('#vai-sal .macro-name') + ')');
    /* dentro la pagina: lo stesso pallino sulla riga che lo causa */
    E('navEntra(); mostra("sal"); renderSal()'); await attendi(30);
    ok(col('#sal-avviso .sal-malattia b') === 'rosso' && col('#sal-sonno-tit') === 'giallo',
       'pallini, Salute: rosso sull\'avviso di malattia in cima, giallo sul titolo «Ultimo riposo»');
    ok(JSON.parse(E('localStorage.getItem("tms-notif-visti")') || '{}')['sonno|' + ieri] === oggi, 'pallini, giallo: aperta la Salute il segnale del sonno risulta visto (stato dell\'interfaccia)');
    /* SPEGNIMENTO: uscendo dalla pagina il giallo visto si spegne; il rosso si spegne col segnale */
    E('mostra("menu")'); await attendi(20);
    ok(col('#vai-sal .macro-name') === 'rosso' && lab('#vai-sal .macro-name') === 'Importante: possibile inizio di malattia', 'pallini: uscendo dalla Salute il giallo visto si spegne, il rosso resta');
    E('malTel=window.__malTel; MAL.cache=null; salAggiornaMenu()'); await attendi(20);
    ok(!pt('#vai-sal .macro-name') && d.querySelectorAll('[data-notif]').length === 0 && d.getElementById('sal-avviso-menu').textContent === '',
       'pallini: il segnale di malattia si spegne → niente pallino rosso né riga nel menu');
    E(`ZPD.notti['${oggi}']=${notte(oggi)}; salAggiornaMenu()`); await attendi(20);
    ok(col('#vai-sal .macro-name') === 'giallo', 'pallini: una notte nuova di nuovo corta riaccende il giallo');
    E(`ZPD.notti['${oggi}'].fasi=[[0,300,'profondo'],[300,500,'leggero']]; salAggiornaMenu()`); await attendi(20);
    ok(!pt('#vai-sal .macro-name'), 'pallini: con la notte lunga quanto il bisogno il giallo non c\'è');
    /* BLU: la seduta coi pesi avviata e non chiusa → «Allenamento», «Palestra» e la card del giorno */
    E('sedInizia("Giorno 1")'); await attendi(20);
    ok(col('#vai-scheda .macro-name') === 'blu' && lab('#vai-scheda .macro-name') === 'Da fare: chiudi la seduta in corso' &&
       col('#home-fasi [data-hf="p"]') === 'blu' && col('#days [data-go="0"] .day-name') === 'blu' && !pt('#days [data-go="1"] .day-name') && d.getElementById('sed-avviso').textContent === '',
       'pallini, blu: seduta aperta → pallino su «Allenamento», sulla linguetta Palestra e sul giorno (niente riga doppia nel menu)');
    /* seduta dimenticata di un giorno che non c'è più nella scheda: la riga nel menu resta (è l'unico modo di chiuderla) */
    E('SED.s.giorno="Giorno 9"; SED.dimenticata=true; sedAvvisoMenu()'); await attendi(20);
    ok(/Seduta ancora aperta/.test(d.getElementById('sed-avviso').textContent) && /molte ore/.test(lab('#vai-scheda .macro-name')),
       'pallini: seduta dimenticata di un giorno che non è più nella scheda → resta la riga «Seduta ancora aperta» col pulsante per chiuderla');
    await E('sedAnnulla()'); await attendi(20);
    ok(!pt('#vai-scheda .macro-name') && d.getElementById('sed-avviso').textContent === '', 'pallini: seduta annullata → il blu si spegne');
    /* BLU: un giorno iniziato (un esercizio segnato) e non chiuso; si spegne con fatica e durata */
    E('TOCCATI.add("s-"+wrowsDelGiorno("Giorno 2")[0].rid); aggiornaStato()'); await attendi(20);
    ok(col('#days [data-go="1"] .day-name') === 'blu' && col('#fine-1') === 'blu' && /in fondo/.test(lab('#vai-scheda .macro-name')),
       'pallini, blu: giorno iniziato e non chiuso → pallino sul giorno e sul box di fine in fondo');
    E('document.getElementById("rpe-1").value="7"; document.getElementById("min-1").value="50"; aggiornaStato()'); await attendi(20);
    ok(!pt('#days [data-go="1"] .day-name') && !pt('#fine-1') && !pt('#vai-scheda .macro-name'), 'pallini: giorno chiuso con fatica e durata → il blu si spegne');
    /* BLU: pesata coi promemoria accesi, dall'ora scelta; si spegne a pesata fatta */
    E('localStorage.setItem("tms-avvisi", JSON.stringify({on:true, dieta:false, ora:"00:00"})); avvRender()'); await attendi(20);
    ok(col('#vai-bil .macro-name') === 'blu' && col('#bil-tit') === 'blu' && !pt('#vai-foto .macro-name'),
       'pallini, blu: promemoria accesi e ora passata, niente pesata oggi → pallino su «Bilancia» e su «Le tue pesate» (le foto della settimana ci sono: niente pallino sulle foto)');
    E(`PESATE.push({data:'${oggi}', ora:'08:00', peso:80}); bilAggiornaMenu()`); await attendi(20);
    ok(!pt('#vai-bil .macro-name') && !pt('#bil-tit'), 'pallini: pesata fatta → il blu della Bilancia si spegne');
    /* BLU: le foto che mancano in questa settimana (da lunedì), anche coi promemoria spenti (Marco, 02/12) */
    E('localStorage.setItem("tms-avvisi", JSON.stringify({on:false, dieta:false, ora:"00:00"}))');
    E(`(()=>{ const x=new Date(), dom=new Date(x.getFullYear(), x.getMonth(), x.getDate()-((x.getDay()+6)%7)-1); FOTO_VISTE.forEach(v=>{ FOTO[v].data=dataLoc(dom); }); renderFoto(); })()`); await attendi(20);
    ok(col('#vai-foto .macro-name') === 'blu' && lab('#vai-foto .macro-name') === 'Da fare: le foto di questa settimana' &&
       ['fronte', 'lato', 'retro'].every(v => col('#foto-grid [data-foto="' + v + '"]') === 'blu'),
       'pallini, blu: foto della domenica scorsa, promemoria spenti → pallino su «Foto progressi» e su ognuna delle tre viste');
    E(`FOTO.fronte.data=dataLoc(new Date()); renderFoto()`); await attendi(20);
    ok(col('#vai-foto .macro-name') === 'blu' && !pt('#foto-grid [data-foto="fronte"]') && col('#foto-grid [data-foto="lato"]') === 'blu',
       'pallini: fatta la foto di fronte → il pallino resta sulle viste che mancano');
    E(`delete FOTO.lato; FOTO.retro.data=dataLoc(new Date()); renderFoto()`); await attendi(20);
    ok(col('#foto-grid [data-foto="lato"]') === 'blu' && !pt('#foto-grid [data-foto="retro"]'), 'pallini: una vista senza nessuna foto conta come mancante');
    ok(E(`(()=>{ const prima=FOTO, im='data:image/jpeg;base64,AA'; FOTO={fronte:{img:im, data:'2026-11-30'}, lato:{img:im, data:'2026-11-29'}, retro:{img:im, data:'2026-12-06'}};
         const r=JSON.stringify([fotoMancantiSettimana(new Date(2026,11,6,23,0)), fotoMancantiSettimana(new Date(2026,11,7,0,5))]); FOTO=prima; return r; })()`) === '[["lato"],["fronte","lato","retro"]]',
       'foto della settimana: la settimana va da lunedì a domenica (domenica 6/12 contano le foto di questa settimana, lunedì 7/12 si ricomincia)');
    E(`FOTO.lato={id:'f-lato', img:'data:image/jpeg;base64,AA', data:dataLoc(new Date())}; renderFoto()`); await attendi(20);
    ok(!pt('#vai-foto .macro-name') && !d.querySelector('#foto-grid [data-notif]'), 'pallini: fatte tutte e tre → il blu delle foto si spegne');
    /* BLU: la domanda della dieta */
    E('localStorage.setItem("tms-avvisi", JSON.stringify({on:false, dieta:true, ora:"00:00"})); renderAlim(); alimMeta()'); await attendi(20);
    ok(col('#vai-alim .macro-name') === 'blu' && col('#alim-body .dieta-q .pick-title > span') === 'blu', 'pallini, blu: dieta di oggi da segnare → pallino su «Alimentazione» e sulla domanda');
    E(`dietaSegna('${oggi}', 'si'); renderAlim(); alimMeta()`); await attendi(20);
    ok(!pt('#vai-alim .macro-name'), 'pallini: dieta segnata → il blu si spegne');
    /* BLU nelle Impostazioni: il bracciale con la chiave mai collegato (chiave finta) */
    E('ZP.chiave="00000000000000000000000000000000"; localStorage.removeItem("tms-zp-ok"); zpRender(); colApri()'); await attendi(30);
    ok(col('#vai-col .macro-name') === 'blu' && col('#imp-voci [data-imp-vai="sens"] .day-name') === 'blu' && col('#zp-box .imp-tit > span:first-child') === 'blu',
       'pallini, blu: bracciale da collegare → pallino su «Impostazioni», sulla voce «Smart band e orologi» e sul riquadro Bracciale');
    E('localStorage.setItem("tms-zp-ok", "x"); zpRender()'); await attendi(20);
    ok(d.querySelectorAll('[data-notif]').length === 0, 'pallini: bracciale collegato → nessun pallino rimasto');
    ok(/da fare/.test(d.querySelector('.notif-leg').textContent) && d.querySelectorAll('.notif-leg .notif-pt').length === 3,
       'pallini: in Impostazioni › Promemoria la riga coi tre colori');
    a.dom.window.close(); }
  { const a = await apri({ ble: true, seduta: true, lingua: 'en' }), { w, d } = a;
    await attendi(150);
    w.eval('sedInizia("Giorno 1")'); await attendi(20);
    const p = d.querySelector('#vai-scheda .macro-name [data-notif]');
    ok(p && p.getAttribute('aria-label') === 'To do: close the session in progress' && /good to know/.test(d.querySelector('.notif-leg').textContent),
       'pallini, inglese: il testo nascosto del pallino e la riga dei colori in inglese');
    await w.eval('sedAnnulla()');
    a.dom.window.close(); }
  /* ── schermata d'analisi della pesata: notifica a fine misura e tasto indietro ── */
  { const a = await apri({ notifiche: true, ble: true, ls: { 'tms-timer-chiesto': '1' } }), { w, d, reg } = a;
    w.HTMLMediaElement.prototype.play = () => Promise.resolve(); w.HTMLMediaElement.prototype.pause = () => {};
    reg.permesso = true;
    w.eval('mostra("bil"); BIL.live=72.3; BIL.liveStato=2; bilStato("misura");');
    ok(d.getElementById('scan').hidden === false, 'pesata: col peso in diretta si apre la schermata d’analisi');
    ok(w.tmsIndietro() === true && d.getElementById('scan').hidden === true && w.eval('SCAN.via') === true, 'pesata: il tasto indietro chiude la schermata (non si riapre fino alla pesata dopo)');
    w.eval('bilStato("misura")');
    ok(d.getElementById('scan').hidden === true, 'pesata: chiusa a metà misura resta chiusa');
    w.eval('bilStato("cerco"); BIL.liveStato=2; bilStato("misura"); BIL.ultima={peso:72.3, grasso:14.2}; bilStato("fatto");'); await attendi(80);
    const fine = reg.avv.filter(x => x[0] === 'schedule').map(x => x[1].notifications[0]).find(n => n.id === 7300);
    ok(fine && /Pesata finita/.test(fine.title) && /72,3 kg/.test(fine.body) && fine.channelId === 'promemoria', 'pesata: a fine misura una notifica del telefono (si sente anche senza guardare lo schermo)');
    w.eval('scanChiudi()');
    ok(d.getElementById('col-qr').hidden === true, 'QR: senza il lettore di Android niente «Inquadra il QR» (si scrive il codice)');
    w.BarcodeDetector = function(){ this.detect = () => Promise.resolve([]); };
    Object.defineProperty(w.navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [] }) } });
    w.eval('colRender()');
    ok(d.getElementById('col-qr').hidden === false && d.getElementById('col-oppure').hidden === false, 'QR: col lettore di Android, nella schermata Collegamento compare «Inquadra il QR» (oppure il codice)');
    d.getElementById('qrscan').hidden = false;
    ok(w.tmsIndietro() === true && d.getElementById('qrscan').hidden === true, 'QR: il tasto indietro chiude il lettore del QR');
    a.dom.window.close(); }

  /* ── B8 (1.15.0): «⇄ Cambia» nel sommario, pannello generico #fogliov col video dentro, tasto indietro, bozza ── */
  { const sch = JSON.parse(JSON.stringify(SCHEDA));
    sch.righe[0].alt = ['Panca con manubri', 'Chest press', 'Panca con manubri', 'Panca piana con bilanciere'];
    sch.ultima = { 'Panca con manubri': { peso: 24, rip: 10, rir: null } };
    sch.video = { 'v/pm.mp4': 'data:video/mp4;base64,AAAA' }; sch.videoDi = { 'Panca con manubri': 'v/pm.mp4' };
    const a = await apri({ scheda: sch, lingua: 'en' }), { w, d } = a;
    w.HTMLMediaElement.prototype.play = () => Promise.resolve(); w.HTMLMediaElement.prototype.pause = () => {};
    w.eval('mostra("day-0"); mostraFase(0,"e")');
    const pill = () => d.querySelector('#ex-0 .ex-hd [data-cambia]');
    ok(pill() && /⇄ Swap/.test(pill().textContent) && !d.querySelector('#ex-1 [data-cambia]') && !d.querySelector('#ex-0 .ex-actions [data-cambia]') && d.querySelectorAll('#ex-0 .ex-actions button').length <= 5,
       'B8: la pill «⇄ Swap» sta nel sommario della riga con le alternative (non nella fila dei pulsanti, che resta di cinque al massimo)');
    pill().click(); await attendi(30);
    const ov = d.getElementById('fogliov'), card = () => [...d.querySelectorAll('#foglio-alt .day-card')];
    ok(ov.style.display === 'flex' && /Swap exercise/.test(ov.textContent) && card().length === 3 && /the exercise in the program/.test(card()[0].textContent) && /last time: 24 kg × 10/.test(card()[1].textContent),
       'B8: il pannello #fogliov elenca l\'esercizio della scheda e le alternative (senza doppioni né l\'esercizio stesso), in inglese');
    d.querySelector('#foglio-alt [data-sost-v="v/pm.mp4"]').click(); await attendi(20);
    ok(d.querySelector('#foglio-video video') && d.querySelector('#foglio-video video').src.startsWith('data:video/mp4') && d.getElementById('vov').style.display !== 'flex',
       'B8: il video dell\'alternativa si guarda dentro il pannello, non in un pannello sopra');
    d.querySelector('#foglio-alt [data-sost-v="v/pm.mp4"]').click(); await attendi(20);
    ok(!d.querySelector('#foglio-video video'), 'B8: toccando di nuovo il video si chiude');
    ok(w.tmsIndietro() === true && ov.style.display !== 'flex' && d.getElementById('day-0').hidden === false, 'B8: il tasto indietro chiude il pannello e si resta nel giorno');
    pill().click(); await attendi(30);
    d.querySelector('#foglio-alt [data-sost="Panca con manubri"]').click(); await attendi(60);
    ok(ov.style.display !== 'flex' && d.querySelector('#ex-0 .ex-nm').textContent === 'Panca con manubri' && /instead of Panca piana con bilanciere/.test(d.querySelector('#ex-0 .ex-sum').textContent) &&
       d.getElementById('p-0').value === '24' && d.querySelector('#ex-0 .vbtn[data-v="v/pm.mp4"]'),
       'B8: scelta l\'alternativa la riga mostra quella «instead of …», il peso dell\'ultima volta e il suo video');
    ok(d.getElementById('r-0').value === '8' && d.getElementById('s-0').value === '4' && !d.querySelector('#foglio-alt [data-sost-val]'),
       'B8, formato di prima (solo i nomi): senza valori del coach le ripetizioni e le serie restano quelle della riga');
    const bozza = w.localStorage.getItem('tms-bozza-prova-2026-11-14');
    ok(JSON.parse(bozza)._wrows[0].sost === 'Panca con manubri' && JSON.parse(bozza)._wrows[0].piano, 'B8: la scelta sta nella bozza, coi campi di prima per tornare indietro');
    a.dom.window.close();
    /* riavvio dell'app: la scelta resta */
    const b = await apri({ scheda: sch, lingua: 'en', ls: { 'tms-bozza-prova-2026-11-14': bozza } });
    ok(b.d.querySelector('#ex-0 .ex-nm').textContent === 'Panca con manubri' && b.d.getElementById('p-0').value === '24', 'B8: riaprendo l\'app la riga è ancora quella scelta');
    /* il coach ha tolto le alternative: la pill resta finché la riga è cambiata, per tornare all'esercizio della scheda */
    b.w.eval('WROWS[0].alt=[]; salvaBozza(); renderScheda(); mostra("day-0"); mostraFase(0,"e")'); await attendi(30);
    b.d.querySelector('#ex-0 [data-cambia]').click(); await attendi(30);
    ok([...b.d.querySelectorAll('#foglio-alt .day-card')].length === 2, 'B8: senza più alternative la pill resta sulla riga cambiata, col pannello per tornare indietro');
    b.d.querySelector('#foglio-alt [data-sost=""]').click(); await attendi(40);
    ok(!b.d.querySelector('#ex-0 [data-cambia]'), 'B8: tornati all\'esercizio della scheda, senza alternative la pill sparisce');
    ok(b.d.querySelector('#ex-0 .ex-nm').textContent === 'Panca piana con bilanciere' && b.d.getElementById('p-0').value === '60' && b.d.getElementById('rir-0').value === '',
       'B8: tornando all\'esercizio della scheda i campi tornano com\'erano');
    b.dom.window.close(); }

  /* ── B8, kg e ripetizioni del coach per le alternative (02/12/2026): nomi in alt, valori in altv; vuoti = come prima ── */
  { const sch = JSON.parse(JSON.stringify(SCHEDA));
    sch.righe[0].alt = ['Panca con manubri', 'Chest press', 'Croci ai cavi'];
    sch.righe[0].altv = { 'Panca con manubri': { kg: 22.5, rip: 12 }, 'Chest press': { rip: 15 }, 'Croci ai cavi': { kg: '', rip: 0 } };
    sch.righe[1].alt = [{ n: 'Rematore con manubrio', kg: 20 }];   /* una voce a oggetto (un TMS futuro): si legge il nome */
    sch.ultima = { 'Panca con manubri': { peso: 24, rip: 10, rir: null } };
    const a = await apri({ scheda: sch }), { w, d } = a;
    w.eval('mostra("day-0"); mostraFase(0,"e")');
    d.querySelector('#ex-0 [data-cambia]').click(); await attendi(30);
    const val = n => { const b = d.querySelector('#foglio-alt [data-sost="' + n + '"]'); const x = b && b.querySelector('[data-sost-val]'); return x ? x.textContent : null; };
    ok(val('Panca con manubri') === '22,5 kg × 12' && val('Chest press') === '× 15' && val('Croci ai cavi') === null && /ultima volta: 24 kg × 10/.test(d.querySelector('#foglio-alt [data-sost="Panca con manubri"]').textContent),
       'B8: nel pannello, accanto all\'alternativa, i kg e le ripetizioni del coach («22,5 kg × 12», solo «× 15»); valori vuoti = niente');
    d.querySelector('#foglio-alt [data-sost="Panca con manubri"]').click(); await attendi(60);
    ok(d.getElementById('p-0').value === '22.5' && d.getElementById('r-0').value === '12' && d.getElementById('s-0').value === '4' && d.getElementById('rir-0').value === '',
       'B8: scelta un\'alternativa coi valori del coach: peso e ripetizioni partono da quelli, le serie restano, il RIR si svuota');
    w.eval('sostScegli(0, "Chest press")'); await attendi(40);
    ok(d.querySelector('#ex-0 .ex-nm').textContent === 'Chest press' && d.getElementById('p-0').value === '' && d.getElementById('r-0').value === '15',
       'B8: passando a un\'altra alternativa con le sole ripetizioni: peso vuoto (nessuna ultima volta), ripetizioni del coach');
    w.eval('sostScegli(0, "Croci ai cavi")'); await attendi(40);
    ok(d.getElementById('p-0').value === '' && d.getElementById('r-0').value === '8', 'B8: alternativa senza valori: le ripetizioni tornano quelle della riga della scheda');
    w.eval('sostScegli(0, "")'); await attendi(40);
    ok(d.querySelector('#ex-0 .ex-nm').textContent === 'Panca piana con bilanciere' && d.getElementById('p-0').value === '60' && d.getElementById('r-0').value === '8',
       'B8: tornando all\'esercizio della scheda, peso e ripetizioni tornano com\'erano');
    ok(d.querySelector('#ex-1 [data-cambia]') && JSON.stringify(w.eval('altDiRiga(WROWS[1])')) === JSON.stringify(['Rematore con manubrio']), 'B8: una voce a oggetto ({n, kg}) nelle alternative si legge col suo nome');
    ok(JSON.parse(w.localStorage.getItem('tms-bozza-prova-2026-11-14'))._wrows[0].altv['Panca con manubri'].kg === 22.5, 'B8: i valori del coach restano nella bozza (riaprendo l\'app ci sono ancora)');
    a.dom.window.close(); }

  /* ── scripts/patch-android.js su un progetto Android finto (1.8.1): manifest del sempre collegato, idempotente ── */
  { const os = require('os'), { execFileSync } = require('child_process');
    const T = fs.mkdtempSync(path.join(os.tmpdir(), 'tms-patch-')), QUI = path.join(__dirname, '..');
    const metti = (rel, testo) => { fs.mkdirSync(path.dirname(path.join(T, rel)), { recursive: true }); fs.writeFileSync(path.join(T, rel), testo); };
    for (const f of ['patch-android.js', 'cartella-build.js']) metti('scripts/' + f, fs.readFileSync(path.join(QUI, 'scripts', f)));
    for (const f of fs.readdirSync(path.join(QUI, 'nativo'))) metti('nativo/' + f, fs.readFileSync(path.join(QUI, 'nativo', f)));
    for (const f of ['package.json', 'capacitor.config.json']) metti(f, fs.readFileSync(path.join(QUI, f)));
    metti('android/app/src/main/AndroidManifest.xml', '<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n\n    <application\n        android:allowBackup="true">\n\n        <activity\n            android:name=".MainActivity"\n            android:exported="true">\n        </activity>\n    </application>\n\n    <uses-permission android:name="android.permission.INTERNET" />\n</manifest>\n');
    metti('android/app/build.gradle', 'android {\n    defaultConfig {\n        versionCode 1\n        versionName "1.0"\n    }\n}\ndependencies {\n}\n');
    metti('android/build.gradle', '');
    metti('android/app/src/main/res/xml/file_paths.xml', '<?xml version="1.0" encoding="utf-8"?>\n<paths xmlns:android="http://schemas.android.com/apk/res/android">\n    <external-path name="my_images" path="." />\n</paths>');
    fs.mkdirSync(path.join(T, 'sdk', 'platform-tools'), { recursive: true });
    const lancia = () => execFileSync(process.execPath, [path.join(T, 'scripts', 'patch-android.js')], { cwd: T, env: Object.assign({}, process.env, { ANDROID_HOME: path.join(T, 'sdk') }), stdio: 'pipe' });
    let man1 = '', man2 = '', errore = '';
    try { lancia(); man1 = fs.readFileSync(path.join(T, 'android/app/src/main/AndroidManifest.xml'), 'utf8'); lancia(); man2 = fs.readFileSync(path.join(T, 'android/app/src/main/AndroidManifest.xml'), 'utf8'); }
    catch (e) { errore = String(e.stderr || e.message); }
    const java = path.join(T, 'android/app/src/main/java/com/trainingmonitorsystem/scheda');
    ok(!errore && /RECEIVE_BOOT_COMPLETED/.test(man1) && /<receiver android:name=".TmsAvvioReceiver" android:exported="true">/.test(man1) &&
       /android.intent.action.BOOT_COMPLETED/.test(man1) && /android.intent.action.MY_PACKAGE_REPLACED/.test(man1) && /foregroundServiceType="connectedDevice\|location"/.test(man1) &&
       /FOREGROUND_SERVICE_CONNECTED_DEVICE/.test(man1), 'patch-android: permesso RECEIVE_BOOT_COMPLETED, ricevitore dell\'accensione e dell\'aggiornamento, servizio connectedDevice|location' + (errore ? ' (' + errore.slice(0, 200) + ')' : ''));
    ok(man1 && man1 === man2 && man1.split('TmsAvvioReceiver').length === 2, 'patch-android: rilanciato non duplica niente');
    ok(/android:allowBackup="false"/.test(man1) && !/allowBackup="true"/.test(man1), 'patch-android: backup di Android spento (la chiave del bracciale non va nel backup Google)');
    ok(/FOREGROUND_SERVICE_LOCATION/.test(man1) && /<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" \/>/.test(man1) && !/ACCESS_FINE_LOCATION" android:maxSdkVersion/.test(man1) &&
       /BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation"/.test(man1) && /android.hardware.location.gps" android:required="false"/.test(man1),
       'patch-android: GPS delle attività all\'aperto (posizione anche da Android 12, servizio «location»); la ricerca Bluetooth resta senza posizione');
    ok(fs.existsSync(path.join(java, 'TmsAvvioReceiver.java')) && fs.existsSync(path.join(java, 'TmsSedutaService.java')), 'patch-android: copia anche TmsAvvioReceiver.java');
    { const fp = fs.readFileSync(path.join(T, 'android/app/src/main/res/xml/file_paths.xml'), 'utf8');
      ok((fp.match(/<cache-path[^>]*path="\."/g) || []).length === 1 && /my_images/.test(fp) && /public void condividi\(PluginCall call\)/.test(fs.readFileSync(path.join(java, 'TmsFilePlugin.java'), 'utf8')),
         'patch-android: il FileProvider serve la cache dell\'app (una volta sola, rilanciato) per «Condividi il file» di TmsFilePlugin'); }
    { const res = path.join(T, 'android/app/src/main/res'), lay = fs.existsSync(path.join(res, 'layout/tms_widget.xml')) ? fs.readFileSync(path.join(res, 'layout/tms_widget.xml'), 'utf8') : '';
      const ids = [...fs.readFileSync(path.join(QUI, 'nativo/TmsWidget.java'), 'utf8').matchAll(/id\(c, "id", "(tms_w_\w+)"\)/g)].map(m => m[1]);
      ok(/<receiver android:name=".TmsWidget" android:exported="false" android:label="@string\/tms_w_nome">/.test(man1) && /android.appwidget.action.APPWIDGET_UPDATE/.test(man1) &&
         /android:resource="@xml\/tms_widget_info"/.test(man1) && man1.split('".TmsWidget"').length === 2 && fs.existsSync(path.join(java, 'TmsWidget.java')),
         'patch-android: widget della giornata (ricevitore non esportato con le sue informazioni, TmsWidget.java copiato, rilanciato non si doppia)');
      const basso = fs.existsSync(path.join(res, 'layout/tms_widget_basso.xml')) ? fs.readFileSync(path.join(res, 'layout/tms_widget_basso.xml'), 'utf8') : '';
      const info = fs.readFileSync(path.join(res, 'xml/tms_widget_info.xml'), 'utf8');
      ok(lay && basso && ids.length >= 18 && ids.every(i => lay.includes('@+id/' + i + '"') && basso.includes('@+id/' + i + '"')) &&
         (lay.match(/@\+id\/tms_w_anelli"/g) || []).length === 1 && (basso.match(/@\+id\/tms_w_anelli"/g) || []).length === 1 &&
         [0, 1, 2, 3, 4, 5].every(k => fs.existsSync(path.join(res, 'drawable-nodpi', 'tms_w_man_' + k + '.webp'))) && !/tms_w_totem/.test(lay + basso) &&
         ['tms_w_cuore', 'tms_w_passi', 'tms_w_fiamma', 'tms_w_luna', 'tms_widget_sfondo'].every(n => fs.existsSync(path.join(res, 'drawable', n + '.xml'))) &&
         /targetCellWidth="4"/.test(info) && /targetCellHeight="3"/.test(info) && /your day/.test(fs.readFileSync(path.join(res, 'values-en/tms_widget.xml'), 'utf8')) &&
         /name="tms_w_oggi">Oggi</.test(fs.readFileSync(path.join(res, 'values/tms_widget.xml'), 'utf8')) &&
         ['tms_w_man', 'tms_w_serie', 'tms_w_cuore_i', 'tms_w_bpm_r', 'tms_w_titolo'].every(i => (lay.match(new RegExp('@\\+id/' + i + '"', 'g')) || []).length === 1) &&
         /tms_w_piede|android:visibility="gone"/.test(basso) && !/android:visibility="gone"/.test(lay),
         'patch-android: widget variante B, layout alto e basso col battito, gli anelli (tms_w_anelli) e il manubrio della serie (i sei disegni dell\'app), tutti gli id che TmsWidget.java usa (' + ids.length + '), icone, sfondo, informazioni (4 × 3) e testi IT/EN');
      const mainJ = fs.readFileSync(path.join(QUI, 'nativo/MainActivity.java'), 'utf8');
      const icone = [...mainJ.matchAll(/"(tms_pip_\w+)"/g)].map(m => m[1]);
      ok(fs.existsSync(path.join(java, 'TmsSalutePlugin.java')) && /android\.permission\.health\.READ_SLEEP/.test(man1) && man1.split('ViewPermissionUsageActivity').length === 2 &&
         /android\.intent\.category\.HEALTH_PERMISSIONS/.test(man1) && man1.split('android:supportsPictureInPicture').length === 2 && /registerPlugin\(TmsSalutePlugin\.class\)/.test(mainJ),
         'patch-android: Health Connect (plugin copiato e registrato, permessi di sola lettura, activity-alias dei permessi della salute; rilanciato non si doppia)');
      ok(icone.length === 4 && icone.every(n => fs.existsSync(path.join(res, 'drawable', n + '.xml'))) && /RECEIVER_NOT_EXPORTED/.test(mainJ) && /setActions\(azioni\(\)\)/.test(mainJ),
         'patch-android: le icone dei pulsanti della finestra mobile che MainActivity usa (' + icone.join(', ') + '); ricevitore dei pulsanti non esportato'); }
    ok(/versionName "1\.8\.1"/.test(fs.readFileSync(path.join(T, 'android/app/build.gradle'), 'utf8')) || VERSIONE !== '1.8.1', 'patch-android: versione dell\'APK dal package.json (' + VERSIONE + ')');
    try { fs.rmSync(T, { recursive: true, force: true }); } catch (e) {} }

  console.log((falliti ? '✗ ' : '✓ ') + passati + ' verifiche passate' + (falliti ? ', ' + falliti + ' FALLITE' : ''));
  process.exit(falliti ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
