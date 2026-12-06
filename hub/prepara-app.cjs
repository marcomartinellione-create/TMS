/* prepara-app.cjs — la WEB APP per iPhone (dal 06/12/2026): copia la pagina dell'app (app-android/web/) in docs/APP/web/,
   sul sito (GitHub Pages): https://marcomartinellione-create.github.io/TMS/APP/web/ . Prima stava sull'hub di Marco
   (<hub>/app/, che adesso rimanda qui): con un hub per ogni personal la web app è una sola per tutti, e si collega
   all'hub scritto nel codice del cliente (Doc/coordinamento/HUB_PER_PERSONAL.md).

   Marco, 06/12/2026: niente app iOS a pagamento, «rimaniamo sulla web app»; i dati di salute arrivano da Salute di Apple
   coi Comandi rapidi (Doc/coordinamento/IPHONE.md). È la STESSA pagina dell'APK, con una sola modifica (conteggio
   asserito, come prepara-www.js dell'APK):
     1. prima dello script della pagina si scrive window.TMS_WEB_VERSIONE = la versione dell'app del telefono
        (app-android/package.json): così la pagina sa di essere la web app e permette il collegamento all'hub.
   Il service worker resta (la web app funziona anche senza rete e si aggiorna da sola).
   La cartella docs/APP/web/ è GENERATA: la scrive tools/pubblica.js quando cambia la pagina del telefono, e va su
   GitHub col resto del sito (non modificarla a mano).

   Uso (dalla cartella hub/):
     node prepara-app.cjs             scrive docs/APP/web/
     node prepara-app.cjs --verifica  controlla soltanto, non scrive niente */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const QUI = __dirname;
const PWA = path.join(QUI, '..', 'app-android', 'web');
const DEST = path.join(QUI, '..', 'docs', 'APP', 'web');
const VERIFICA = process.argv.includes('--verifica');
const FILE = ['index.html', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'qr-ig.png', 'qr-yt.png', 'qr-gh.png', 'musica-pesata.mp3'];

function ferma(msg) {
  console.error('\nprepara-app: ' + msg);
  console.error('La pagina dell\'app (app-android/web/index.html) è cambiata in un punto che la web app modifica:');
  console.error('aggiorna hub/prepara-app.cjs, poi riprova.\n');
  process.exit(1);
}
function sostituisci(testo, cerca, metti, attesi, nome) {
  const n = testo.split(cerca).length - 1;
  if (n !== attesi) ferma(nome + ': trovati ' + n + ' punti, attesi ' + attesi + '.');
  return testo.split(cerca).join(metti);
}

function prepara() {
  const versione = JSON.parse(fs.readFileSync(path.join(QUI, '..', 'app-android', 'package.json'), 'utf8')).version;
  if (!/^\d+\.\d+\.\d+$/.test(versione)) ferma('versione dell\'app del telefono non valida: ' + versione);
  let html = fs.readFileSync(path.join(PWA, 'index.html'), 'utf8');
  html = sostituisci(html, '</head>', '<script>window.TMS_WEB_VERSIONE=' + JSON.stringify(versione) + ';</script>\n</head>', 1, 'fine di <head>');
  /* lo script della pagina deve restare JavaScript valido */
  const fine = html.lastIndexOf('</body>'), a = html.lastIndexOf('<script>', fine), b = html.lastIndexOf('</script>', fine);
  if (fine < 0 || a < 0 || b < a) ferma('non trovo lo script della pagina prima di </body>');
  try { new vm.Script(html.slice(a + 8, b)); } catch (e) { ferma('lo script della pagina non è JavaScript valido: ' + e.message); }
  FILE.forEach(f => { if (!fs.existsSync(path.join(PWA, f))) ferma('manca ' + f); });
  return { html, versione };
}

const { html, versione } = prepara();
if (VERIFICA) { console.log('prepara-app: OK (verifica) — la web app per iPhone ' + versione + ' si prepara senza sorprese'); process.exit(0); }
fs.rmSync(DEST, { recursive: true, force: true });
fs.mkdirSync(DEST, { recursive: true });
FILE.forEach(f => {
  if (f === 'index.html') fs.writeFileSync(path.join(DEST, f), html);
  else fs.copyFileSync(path.join(PWA, f), path.join(DEST, f));
});
console.log('prepara-app: web app ' + versione + ' pronta in docs/APP/web/ (' + FILE.length + ' file)');
