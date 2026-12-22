#!/usr/bin/env node
/* pagina.js — la pagina dell'app del telefono, divisa in parti (22/12/2026).
   Si lavora in app-android/web/parti/; app-android/web/index.html è GENERATO: le parti una dopo l'altra, byte per
   byte, come fa tools/build.js per il PC. Tutto il resto (APK, web app, prove, PUBBLICA) legge index.html come sempre.
   Uso: node app-android/scripts/pagina.js             → scrive index.html (lo fa anche `npm run build`)
        node app-android/scripts/pagina.js --verifica  → esce con 1 se index.html non corrisponde alle parti
        node app-android/scripts/pagina.js --dividi    → al contrario: riporta nelle parti un index.html cambiato a mano
   parti/manifest.json: per ogni parte il file e «inizio», la sua prima riga (serve a --dividi per ritrovare il taglio). */
'use strict';
const fs = require('fs'), path = require('path');
const WEB = path.join(__dirname, '..', 'web'), PARTI = path.join(WEB, 'parti'), PAGINA = path.join(WEB, 'index.html');
const voci = JSON.parse(fs.readFileSync(path.join(PARTI, 'manifest.json'), 'utf8'));
const file = v => path.join(PARTI, v.file);
const ferma = m => { console.error('Pagina del telefono: ' + m); process.exit(1); };

if (process.argv.includes('--dividi')) {
  const html = fs.readFileSync(PAGINA, 'utf8'), righe = html.split('\n'), senza = r => r.replace(/\r$/, '');
  let da = 0;
  const tagli = voci.map(v => { const i = righe.findIndex((r, k) => k >= da && senza(r) === v.inizio);
    if (i < 0) ferma('non trovo dove comincia ' + v.file + ' («' + v.inizio.slice(0, 80) + '»): se quella riga è cambiata, aggiorna parti/manifest.json');
    da = i + 1; return i; });
  if (tagli[0] !== 0) ferma('ci sono righe prima della prima parte');
  voci.forEach((v, k) => fs.writeFileSync(file(v), righe.slice(tagli[k], tagli[k + 1]).join('\n') + (k + 1 < voci.length ? '\n' : '')));
  console.log('Pagina del telefono: index.html riportato in ' + voci.length + ' parti.');
}
const elenco = new Set(voci.map(v => v.file).concat('manifest.json'));
const fuori = fs.readdirSync(PARTI).filter(f => !elenco.has(f));
if (fuori.length) ferma('in parti/ ci sono file che il manifesto non elenca: ' + fuori.join(', '));
voci.forEach(v => { const prima = fs.readFileSync(file(v), 'utf8').split(/\r?\n/, 1)[0]; if (prima !== v.inizio) ferma('la prima riga di ' + v.file + ' non è quella scritta in parti/manifest.json («inizio»)'); });
const nuova = Buffer.concat(voci.map(v => fs.readFileSync(file(v))));
const ora = fs.existsSync(PAGINA) ? fs.readFileSync(PAGINA) : null;
if (ora && ora.equals(nuova)) console.log('Pagina del telefono: allineata alle sue ' + voci.length + ' parti.');
else if (process.argv.includes('--verifica')) ferma('index.html non corrisponde alle parti: lancia npm run build');
else {
  /* index.html toccato DOPO tutte le parti: qualcuno l'ha cambiato a mano, riscriverlo butterebbe via il suo lavoro */
  if (ora && fs.statSync(PAGINA).mtimeMs > Math.max(...voci.map(v => fs.statSync(file(v)).mtimeMs)) + 2000)
    ferma('index.html è stato cambiato a mano dopo le parti. Per tenere quelle modifiche: node app-android/scripts/pagina.js --dividi');
  fs.writeFileSync(PAGINA, nuova); console.log('Pagina del telefono: scritta da ' + voci.length + ' parti (' + nuova.length + ' byte).');
}
