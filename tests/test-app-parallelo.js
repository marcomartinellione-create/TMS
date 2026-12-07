'use strict';
/*
 * test-app-parallelo.js — la suite jsdom (tests/test-app.js) in più processi insieme (07/12/2026). È quella di `npm test`.
 *
 * Stesse prove, stesso conto: ogni scenario (T1, T1b, … T29) gira in un processo suo con
 * `node tests/test-app.js <scenario>`; gli scenari legati (LEGAMI in test-app.js: oggi T12b prima di T14) girano
 * insieme nello stesso processo, nel loro ordine. Alla fine stampa l'uscita di tutti nell'ordine del file e il
 * RISULTATO sommato. Esce con 1 se c'è un FAIL o se un processo si ferma prima del suo RISULTATO (un errore che in
 * sequenza avrebbe fermato anche gli scenari dopo: qui gli altri girano e si vede quale si è fermato).
 *
 *   node tests/test-app-parallelo.js               tutti gli scenari
 *   node tests/test-app-parallelo.js T14 telefono  solo quelli scelti (come test-app.js), sempre in parallelo
 *   TMS_PROCESSI=4                                 quanti processi insieme (di serie i processori meno uno, al più 8)
 *
 * I tempi dell'ultimo giro (node_modules/.cache/tms-prove/tempi.json, fuori da git) fanno partire per primi gli
 * scenari lunghi. In sequenza, come prima: node tests/test-app.js
 */
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SUITE = path.join(__dirname, 'test-app.js');
const CACHE = path.join(ROOT, 'node_modules', '.cache', 'tms-prove', 'tempi.json');
const ARGOMENTI = process.argv.slice(2);
const CPU = typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length;
const PROCESSI = Math.max(1, Math.floor(+process.env.TMS_PROCESSI) || Math.min(8, CPU - 1));

/* gli scenari scelti, nell'ordine del file, coi loro legami (li dice test-app.js stesso) */
let elenco;
try { elenco = execFileSync(process.execPath, ['--no-warnings', SUITE, '--elenco', ...ARGOMENTI], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }); }
catch (e) { process.exit(e.status || 2); }
const SCENARI = elenco.split(/\r?\n/).filter(Boolean).map(r => { const [id, dip] = r.split('\t'); return { id, dip: dip ? dip.split(',') : [] }; });
const POS = new Map(SCENARI.map((s, i) => [s.id, i]));

/* i gruppi: uno per scenario, uniti dove c'è un legame (lo scenario e quelli da cui dipende stanno nello stesso processo) */
let gruppi = SCENARI.map(s => new Set([s.id]));
SCENARI.forEach(s => s.dip.forEach(d => {
  const a = gruppi.find(g => g.has(s.id)), b = gruppi.find(g => g.has(d));
  if (a && b && a !== b) { b.forEach(x => a.add(x)); gruppi = gruppi.filter(g => g !== b); }
}));
gruppi = gruppi.map(g => [...g].sort((x, y) => POS.get(x) - POS.get(y)));

let tempi = {};
try { tempi = JSON.parse(fs.readFileSync(CACHE, 'utf8')) || {}; } catch (e) { tempi = {}; }
const chiave = g => g.join('+');
const coda = gruppi.slice().sort((a, b) => (tempi[chiave(b)] || 0) - (tempi[chiave(a)] || 0) || POS.get(a[0]) - POS.get(b[0]));

console.log('Prove dell\'app: ' + SCENARI.length + ' scenari in ' + Math.min(PROCESSI, gruppi.length) + ' processi insieme…');
const t0 = Date.now(), esiti = new Map();

function gira(g){
  return new Promise(fatto => {
    const ti = Date.now(), p = spawn(process.execPath, ['--no-warnings', SUITE, ...g], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
    p.stdout.on('data', x => { out += x; }); p.stderr.on('data', x => { err += x; });
    p.on('error', e => { err += String(e && e.stack || e); });
    p.on('close', codice => { esiti.set(chiave(g), { g, out, err, codice, ms: Date.now() - ti }); fatto(); });
  });
}
async function lavoratore(){ while (coda.length) await gira(coda.shift()); }

/* l'uscita di un processo divisa per scenario; vale solo se arriva al suo RISULTATO con l'uscita giusta
   (0 = tutto OK, 1 = qualche FAIL): altrimenti si è fermato prima della fine */
let versione = '';
function analizza(e){
  const pezzi = new Map(), righe = e.out.split(/\r?\n/);
  let cur = null, ris = null;
  for (const r of righe) {
    const h = r.match(/^--- (T\w+):/);
    if (h && POS.has(h[1])) { cur = h[1]; pezzi.set(cur, [r]); continue; }
    const m = r.match(/^RISULTATO: (\d+) OK, (\d+) FAIL$/);
    if (m) { ris = { ok: +m[1], ko: +m[2] }; cur = null; continue; }
    if (!cur) { if (!versione && /^Versione attesa/.test(r)) versione = r; continue; }
    pezzi.get(cur).push(r);
  }
  const fermo = !(ris && ((e.codice === 0 && ris.ko === 0) || (e.codice === 1 && ris.ko > 0)));
  if (e.err.trim() || fermo) {
    const ultimo = e.g[e.g.length - 1];
    if (!pezzi.has(ultimo)) pezzi.set(ultimo, ['--- ' + ultimo + ': (nessuna uscita)']);
    const dove = pezzi.get(ultimo);
    while (dove.length && dove[dove.length - 1] === '') dove.pop();
    if (fermo) dove.push('  ERRORE il processo di ' + e.g.join(' + ') + ' si è fermato prima della fine (uscita ' + e.codice + ')');
    if (e.err.trim()) dove.push(e.err.replace(/\s+$/, ''));
  }
  const falliti = righe.filter(r => /^ {2}FAIL /.test(r)).map(r => r.slice(7));
  return { e, pezzi, ok: ris ? ris.ok : 0, ko: ris ? ris.ko : 0, fermo, falliti }; }

(async () => {
  await Promise.all(Array.from({ length: Math.min(PROCESSI, gruppi.length) }, lavoratore));
  const risultati = new Map([...esiti].map(([k, e]) => [k, analizza(e)]));
  [...esiti.values()].forEach(e => { tempi[chiave(e.g)] = e.ms; });

  /* un gruppo con un FAIL o fermato prima della fine si rifà DA SOLO, senza altri processi accanto: molte prove
     aspettano l'app per un tempo fisso e col PC pieno possono non fare in tempo. Conta il giro da solo, che è quello
     che darebbe `node tests/test-app.js` in sequenza; quello che era successo in parallelo si scrive in fondo */
  const ripetuti = [];
  for (const [k, r] of risultati) {
    if (!r.fermo && !r.ko) continue;
    esiti.delete(k); await gira(r.e.g);
    const r2 = analizza(esiti.get(k)); risultati.set(k, r2); ripetuti.push({ prima: r, dopo: r2 });
  }

  if (versione) console.log(versione);
  const pezzi = new Map(); risultati.forEach(r => r.pezzi.forEach((v, id) => pezzi.set(id, v)));
  SCENARI.forEach(s => { const p = pezzi.get(s.id); if (p) { while (p.length && p[p.length - 1] === '') p.pop(); console.log(p.join('\n')); } });
  let pass = 0, fail = 0; const fermi = [];
  risultati.forEach(r => { pass += r.ok; fail += r.ko; if (r.fermo) fermi.push(r.e); });
  if (ripetuti.length) {
    console.log('');
    console.log('Rifatti da soli perché in parallelo non erano passati (conta il giro da solo):');
    ripetuti.forEach(({ prima, dopo }) => console.log('  ' + prima.e.g.join(' + ') + ': in parallelo ' +
      (prima.fermo ? 'fermato prima della fine' : prima.ko + ' FAIL') + (prima.falliti.length ? ' (' + prima.falliti.slice(0, 3).join(' · ') + (prima.falliti.length > 3 ? ' …' : '') + ')' : '') +
      ' → da solo ' + (dopo.fermo ? 'fermato prima della fine' : dopo.ko ? dopo.ko + ' FAIL' : 'tutto OK')));
  }

  try { fs.mkdirSync(path.dirname(CACHE), { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify(tempi, null, 1)); } catch (e) { /* solo l'ordine del prossimo giro */ }
  const lungo = [...esiti.values()].sort((a, b) => b.ms - a.ms)[0];
  console.log('');
  console.log('In parallelo: ' + Math.round((Date.now() - t0) / 1000) + ' s con ' + Math.min(PROCESSI, gruppi.length) + ' processi (il più lungo: ' +
    (lungo ? lungo.g.join(' + ') + ', ' + Math.round(lungo.ms / 1000) + ' s' : '—') + ')');
  if (fermi.length) console.log('PROCESSI FERMATI PRIMA DELLA FINE: ' + fermi.map(e => e.g.join(' + ')).join(', '));
  console.log('RISULTATO: ' + pass + ' OK, ' + fail + ' FAIL');
  process.exit(fail || fermi.length ? 1 : 0);
})().catch(e => { console.error('ERRORE TEST:', e); process.exit(2); });
