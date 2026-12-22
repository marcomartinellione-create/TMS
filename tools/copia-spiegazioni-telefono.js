#!/usr/bin/env node
/* Copia le spiegazioni dei valori del bracciale e del suggerimento della dieta dal PC all'app del telefono.
   Fonte: src/app/05d-spiegazioni-bracciale.js (italiano) e 05e-spiegazioni-bracciale-en.js (inglese).
   Destinazione: SAL_INFO nella parte della pagina che lo contiene (app-android/web/parti/), fra i segni «/* SAL_INFO:inizio *\/» e «/* SAL_INFO:fine *\/».
   (28/11/2026, Marco: «inseriamo dettagli che spiegano, sia nel pc che nel apk, i valori ricevuti dalla fascia».)
   Uso: node tools/copia-spiegazioni-telefono.js            → scrive
        node tools/copia-spiegazioni-telefono.js --verifica → esce con 1 se il telefono non è allineato (non scrive)
   Dopo una copia: `npm run build` (rifà web/index.html dalle parti), bump di CVER e di CACHE in web/sw.js, e un APK nuovo. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const INIZIO = '/* SAL_INFO:inizio */', FINE = '/* SAL_INFO:fine */';
const PARTI = path.join(ROOT, 'app-android', 'web', 'parti');
const F_TEL = path.join(PARTI, fs.readdirSync(PARTI).find(f => fs.readFileSync(path.join(PARTI, f), 'utf8').includes(INIZIO)) || 'assente');

function leggiSpiegazioni() {
  const ctx = { SPIEG: {}, SPIEG_EN: {} };
  vm.createContext(ctx);
  for (const f of ['05d-spiegazioni-bracciale.js', '05e-spiegazioni-bracciale-en.js'])
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'app', f), 'utf8'), ctx, { filename: f });
  /* le note del bracciale (br-…) e quelle che il telefono mostra anche lui: il piano alimentare (cosa è, chi può farlo), suggerimento della dieta, tendenza del peso (E23),
     consumo dal peso e dalla dieta (E21), andature di corsa (C20), leghe dei record, della corsa e del vogatore e serie di costanza (G34) */
  const ANCHE = ['dieta-piano', 'dieta-suggerita', 'peso-tendenza', 'consumo-dal-peso', 'cardio-forma', 'record-leghe', 'record-corsa', 'record-voga', 'costanza'];
  const scegli = o => { const out = {}; Object.keys(o).forEach(k => { if (/^br-/.test(k) || ANCHE.includes(k)) out[k] = o[k]; }); return out; };
  return { it: scegli(ctx.SPIEG), en: scegli(ctx.SPIEG_EN) };
}
function blocco(eol) {
  const S = leggiSpiegazioni();
  if (!Object.keys(S.it).length || Object.keys(S.it).join() !== Object.keys(S.en).join())
    throw new Error('spiegazioni italiane e inglesi con chiavi diverse: ' + Object.keys(S.it).join() + ' / ' + Object.keys(S.en).join());
  return INIZIO + eol + 'const SAL_INFO=' + JSON.stringify(S) + ';' + eol + FINE;
}
const tel = fs.readFileSync(F_TEL, 'utf8');
const EOL = tel.includes('\r\n') ? '\r\n' : '\n';   /* le righe come il resto della pagina (git può averla in CRLF) */
const a = tel.indexOf(INIZIO), b = tel.indexOf(FINE);
if (a < 0 || b < a) { console.error('Non trovo i segni SAL_INFO in ' + F_TEL); process.exit(2); }
const nuovo = tel.slice(0, a) + blocco(EOL) + tel.slice(b + FINE.length);
if (process.argv.includes('--verifica')) {
  if (nuovo !== tel) { console.error('Spiegazioni del telefono NON allineate al PC: lancia node tools/copia-spiegazioni-telefono.js'); process.exit(1); }
  console.log('Spiegazioni del telefono: allineate al PC.');
} else if (nuovo === tel) console.log('Spiegazioni del telefono: già allineate, niente da scrivere.');
else { fs.writeFileSync(F_TEL, nuovo); console.log('Spiegazioni copiate nel telefono (' + Object.keys(leggiSpiegazioni().it).length + ' voci, IT e EN).'); }
