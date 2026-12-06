/* genera-hub-incorporato.js — mette il sorgente dell'hub dentro il TMS per PC (06/12/2026, soluzione B: ogni personal ha il
   suo hub, e il TMS lo crea e lo aggiorna sull'account Cloudflare del personal; Doc/coordinamento/HUB_PER_PERSONAL.md).
   Legge hub/worker.js e hub/schema.sql e scrive src/dati/07-hub.js:
     HUB_VERSIONE   la versione dell'hub (const HUB_VERSIONE di worker.js)
     HUB_SORGENTE   worker.js com'è (modulo ES: lo carica il TMS con l'API di Cloudflare)
     HUB_SCHEMA     schema.sql senza i commenti (si può rieseguire: IF NOT EXISTS)
   Gira dentro `npm run build`; `--verifica` (dentro `npm run verifica`) controlla soltanto che il file sia allineato. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DEST = path.join(ROOT, 'src', 'dati', '07-hub.js');
const VERIFICA = process.argv.includes('--verifica');

function ferma(msg) { console.error('genera-hub-incorporato: ' + msg); process.exit(1); }

/* a capo sempre come LF: git su Windows può riscrivere i file con CRLF, e il risultato non deve cambiare */
const CR = String.fromCharCode(13);
const LF = s => s.split(CR).join('');
const worker = LF(fs.readFileSync(path.join(ROOT, 'hub', 'worker.js'), 'utf8'));
const schema = LF(fs.readFileSync(path.join(ROOT, 'hub', 'schema.sql'), 'utf8'))
  .split('\n').map(r => r.replace(/--.*$/, '').trimEnd()).filter(r => r.trim()).join('\n') + '\n';
const m = /^const HUB_VERSIONE = (\d+);/m.exec(worker);
if (!m) ferma('non trovo «const HUB_VERSIONE = <numero>;» in hub/worker.js');
if (!/^export default \{/m.test(worker)) ferma('hub/worker.js non è più un modulo con «export default {»');
/* dentro un <script> dell'HTML: «</» non deve chiudere lo script */
const L1 = String.fromCharCode(0x2028), L2 = String.fromCharCode(0x2029);
const BS = String.fromCharCode(92);   /* la barra rovesciata */
const str = s => JSON.stringify(s).split('</').join('<' + BS + '/').split(L1).join(BS + 'u2028').split(L2).join(BS + 'u2029');
const testo = '/* GENERATO da tools/genera-hub-incorporato.js (da hub/worker.js e hub/schema.sql): non modificarlo a mano.\n' +
  '   Il sorgente dell\'hub che il TMS crea e aggiorna sull\'account Cloudflare di ogni personal (src/app/15f-hub.js). */\n' +
  'const HUB_VERSIONE=' + m[1] + ';\n' +
  'const HUB_SORGENTE=' + str(worker) + ';\n' +
  'const HUB_SCHEMA=' + str(schema) + ';\n';

if (VERIFICA) {
  const ora = fs.existsSync(DEST) ? LF(fs.readFileSync(DEST, 'utf8')) : '';
  if (ora !== testo) ferma('src/dati/07-hub.js non è allineato a hub/worker.js e hub/schema.sql: lancia npm run build');
  console.log('Hub incorporato: OK (versione ' + m[1] + ', allineato a hub/worker.js)');
} else {
  fs.writeFileSync(DEST, testo);
  console.log('Hub incorporato: scritto src/dati/07-hub.js (versione ' + m[1] + ', ' + worker.length + ' caratteri)');
}
