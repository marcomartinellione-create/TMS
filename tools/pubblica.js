#!/usr/bin/env node
'use strict';
/*
 * pubblica.js — la pubblicazione che Marco lancia da solo con PUBBLICA.bat (dal 2026-11-12).
 *
 * «Pubblicare» vuol dire: preparare la versione nuova dell'app per PC (installer in release/v<x.y.z>/) e/o
 * dell'app del telefono (APK TMS Scheda in app-android/dist/) e mandarle su GitHub: push di main (sito su
 * GitHub Pages compreso) e release v<x.y.z>. L'app per PC la trova da sola all'avvio (electron-updater,
 * electron/main.js); i telefoni leggono docs/scheda/versione.json. Con --senza-github si ferma al commit locale.
 *
 * NUMERI DI VERSIONE ALLINEATI (Marco, 02/12/2026: «fare combaciare le versioni»). Ogni pubblicazione ha UN
 * numero, che è anche quello della release su GitHub:
 *   - cambiano tutte e due le app      → seconda cifra (1.16.x → 1.17.0), e tutte e due prendono quel numero;
 *   - cambia una sola delle due         → terza cifra (1.17.0 → 1.17.1), solo quella che cambia la prende;
 *     l'altra tiene il suo numero (il PC può restare a 1.17.0 mentre il telefono è a 1.17.1).
 * La terza cifra è condivisa: dopo un 1.17.1 del solo PC, un'uscita del solo telefono è 1.17.2. Così un numero
 * appartiene sempre a una pubblicazione sola. L'ultima pubblicazione è il numero più alto fra la versione del PC
 * (APP_VERSION) e quella del telefono già annunciata (docs/scheda/versione.json).
 *
 * Quale app è cambiata si vede dai file toccati dopo l'ultimo commit «Pubblicazione v…» (e da quelli non ancora
 * registrati): PC = src/, electron/, seed/, database/; telefono = app-android/web, nativo, scripts. Si può forzare
 * con --pc, --telefono, --entrambe.
 *
 * Cosa fa:
 *   1. sceglie il numero nuovo; se non è cambiata nessuna delle due app si ferma senza toccare niente.
 *   2. Nota di rilascio dai commit fatti dopo l'ultima pubblicazione, oppure da Changelog/PROSSIMA_NOTA.txt
 *      (scritto da Claude durante il lavoro, consumato qui). Voce nuova in Changelog/CHANGELOG.md.
 *   3. PC cambiato: APP_VERSION, data, nota e i due package.json; node tools/release.js (build, test, installer).
 *      Solo telefono: build e test, senza installer nuovo.
 *   4. Telefono cambiato: versione in app-android/package.json, APK con app-android/scripts/build-apk.ps1
 *      -SoloCrea, impronta SHA-256 e docs/scheda/versione.json.
 *   5. commit locale «Pubblicazione v<x.y.z>».
 *   6. GitHub (salvo --senza-github): git push origin main, poi gh release create v<x.y.z>. Allegati: installer,
 *      blockmap e latest.yml del PC (quelli nuovi, oppure quelli della versione del PC di adesso se il PC non è
 *      cambiato: electron-updater guarda sempre l'ultima release e deve trovarci il suo latest.yml) e l'APK se è
 *      nuovo. Se qualcosa non va, i file tornano com'erano o il messaggio dice cosa rifare.
 *   --prova: dice cosa farebbe e non tocca niente. --versione: stampa solo il numero che uscirebbe (serve per gli
 *   APK di prova da dare a mano).
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const P = (...a) => path.join(ROOT, ...a);
const git = (args) => { try { return execSync('git ' + args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return ''; } };
const leggi = (rel) => fs.readFileSync(P(rel), 'utf8');
const scrivi = (rel, s) => fs.writeFileSync(P(rel), s, 'utf8');
function ferma(msg, codice) { console.log('\n' + msg); process.exit(codice == null ? 1 : codice); }
const ARG = (a) => process.argv.includes(a);

const REPO = 'marcomartinellione-create/TMS';
const F_COST = 'src/app/01-costanti.js', F_CHANGE = 'Changelog/CHANGELOG.md', F_NOTA = 'Changelog/PROSSIMA_NOTA.txt';
const F_APK_PKG = 'app-android/package.json', F_APK_JSON = 'docs/scheda/versione.json';
const FILE_TOCCATI = [F_COST, 'package.json', 'electron/package.json', F_CHANGE, F_APK_PKG];

const verNum = v => String(v || '').split('.').map(n => parseInt(n, 10) || 0);
const verMaggiore = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const oggi = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const exeDi = (v) => P('release', 'v' + v, 'TMS-Setup-' + v + '.exe');

// ── le versioni di adesso ──
const VER_PC = (leggi(F_COST).match(/APP_VERSION='(\d+\.\d+\.\d+)'/) || [])[1];
if (!VER_PC) ferma('Non trovo APP_VERSION in ' + F_COST + '.');
let VER_TEL = '';
try { VER_TEL = JSON.parse(leggi(F_APK_JSON)).versione || ''; } catch (e) {}
const ULTIMA = (VER_TEL && verMaggiore(VER_TEL, VER_PC)) ? VER_TEL : VER_PC;

// ── cosa è cambiato dopo l'ultima pubblicazione ──
const storia = git('log --format=%H%x09%s').split('\n').filter(Boolean).map(r => { const i = r.indexOf('\t'); return { h: r.slice(0, i), s: r.slice(i + 1) }; });
const iUltima = storia.findIndex(c => /^Pubblicazione v\d/.test(c.s));
const nuovi = (iUltima < 0 ? storia : storia.slice(0, iUltima)).map(c => c.s).filter(s => !/^Pubblicazione v/.test(s));
const base = iUltima < 0 ? '' : storia[iUltima].h;
const toccati = new Set((base ? git('diff --name-only ' + base + ' HEAD') : '').split('\n').filter(Boolean));
git('status --porcelain').split('\n').filter(Boolean).forEach(r => { const f = r.slice(3).replace(/^"|"$/g, ''); toccati.add(f.includes(' -> ') ? f.split(' -> ')[1] : f); });
const RE_PC = /^(src|electron|seed|database)\//, RE_TEL = /^app-android\/(web|nativo|scripts)\//;
let pc = [...toccati].some(f => RE_PC.test(f)), tel = [...toccati].some(f => RE_TEL.test(f));
if (ARG('--pc')) { pc = true; tel = false; }
if (ARG('--telefono')) { pc = false; tel = true; }
if (ARG('--entrambe')) { pc = true; tel = true; }

const [a, b, c] = verNum(ULTIMA);
const NUOVA = (pc && tel) ? a + '.' + (b + 1) + '.0' : a + '.' + b + '.' + (c + 1);
const cosa = pc && tel ? 'PC e telefono' : pc ? 'solo il PC' : tel ? 'solo il telefono' : 'nessuna delle due app';

if (ARG('--versione')) { console.log(pc || tel ? NUOVA : ULTIMA); process.exit(0); }

console.log('═══ Pubblicazione TMS ═══');
console.log('PC adesso: v' + VER_PC + ' · telefono pubblicato: ' + (VER_TEL || '—') + ' · ultima pubblicazione: v' + ULTIMA);
if (!pc && !tel) {
  if (nuovi.length) console.log('Dopo l\'ultima pubblicazione ci sono commit, ma non toccano né l\'app per PC né quella del telefono\n(per pubblicare lo stesso: --pc, --telefono o --entrambe).');
  ferma('Niente di nuovo da pubblicare: non tocco nulla.', 0);
}
console.log('Cambia ' + cosa + ' → v' + NUOVA + (pc && tel ? ' per tutte e due' : pc ? ' per il PC (il telefono resta ' + (VER_TEL || '—') + ')' : ' per il telefono (il PC resta v' + VER_PC + ')'));
if (!pc && !fs.existsSync(exeDi(VER_PC))) ferma('Manca l\'installer della v' + VER_PC + ' in release/: serve nella release del solo telefono (l\'app per PC deve trovarci il suo latest.yml).\nRilancia con --entrambe per rifare anche il PC.');

// ── nota di rilascio e changelog ──
const originali = {};
for (const f of FILE_TOCCATI) originali[f] = leggi(f);
const rimetti = () => { for (const f of FILE_TOCCATI) scrivi(f, originali[f]); };
const nota = fs.existsSync(P(F_NOTA)) ? leggi(F_NOTA).trim() : '';
// dentro l'app: niente apice semplice, backtick né dollaro+graffa; la barra rovesciata si raddoppia (17/11/2026)
const pulisci = s => String(s).replace(/\\/g, '\\\\').replace(/[`]/g, '').replace(/\$\{/g, '$ {').replace(/'/g, '’').replace(/\s+/g, ' ').trim();
const elenco = nuovi.length ? nuovi : ['modifiche varie'];
const testoNota = pulisci(nota || ('Novità: ' + elenco.join('; ') + '.'));
if (pc) {
  scrivi(F_COST, originali[F_COST]
    .replace(/APP_VERSION='[^']+'/, "APP_VERSION='" + NUOVA + "'")
    .replace(/APP_DATE='[^']+'/, "APP_DATE='" + oggi + "'")
    .replace(/const RELEASE_NOTE='[^\n]*?';/, () => "const RELEASE_NOTE='" + testoNota + "';"));
  for (const pj of ['package.json', 'electron/package.json'])
    scrivi(pj, originali[pj].replace(/"version":\s*"[^"]+"/, '"version": "' + NUOVA + '"'));
}
if (tel) scrivi(F_APK_PKG, originali[F_APK_PKG].replace(/"version":\s*"[^"]+"/, '"version": "' + NUOVA + '"'));
{ const ch = originali[F_CHANGE];
  if (!new RegExp('^### .*v' + NUOVA.replace(/\./g, '\\.') + '\\b', 'm').test(ch)) {
    const nl = ch.includes('\r\n') ? '\r\n' : '\n';
    const quali = pc && tel ? 'TMS v' + NUOVA + ' e TMS Scheda ' + NUOVA : pc ? 'TMS v' + NUOVA + ' (telefono invariato, ' + (VER_TEL || '—') + ')' : 'TMS Scheda ' + NUOVA + ' (PC invariato, v' + VER_PC + ')';
    const voce = ['### ' + oggi + ' — ' + quali + ': pubblicata con PUBBLICA.bat', '',
      '**Tipo**: pubblicazione delle modifiche accumulate dopo la v' + ULTIMA + ' (' + cosa + ')',
      '**Descrizione**:', ...(nota ? ['- ' + nota.replace(/\r?\n+/g, ' ')] : []), ...elenco.map(s => '- ' + s), '',
      '**Test**: suite completa passata prima della pubblicazione.',
      '**Approvato da**: Marco (PUBBLICA.bat — ' + oggi + ')', '', '---', '', ''].join(nl);
    const i = ch.indexOf('### ');
    scrivi(F_CHANGE, i < 0 ? ch + nl + voce : ch.slice(0, i) + voce + ch.slice(i));
  }
}

if (ARG('--prova')) {
  console.log('\n[prova] numero nuovo: v' + NUOVA + ' (' + cosa + ')');
  if (pc) console.log('[prova] RELEASE_NOTE:', (leggi(F_COST).match(/RELEASE_NOTE='([^\n]*?)';/) || [])[1]);
  console.log('[prova] file cambiati da questa pubblicazione: ' + [...toccati].filter(f => RE_PC.test(f) || RE_TEL.test(f)).length);
  console.log('[prova] changelog:\n' + leggi(F_CHANGE).slice(leggi(F_CHANGE).indexOf('### ')).split('---')[0]);
  rimetti();
  ferma('[prova] nessun file cambiato, nessun build.', 0);
}

// ── build, test e installer (PC) oppure build e test (solo telefono) ──
try {
  if (pc) execSync('node tools/release.js', { cwd: ROOT, stdio: 'inherit' });
  else { execSync('npm run build', { cwd: ROOT, stdio: 'inherit' }); execSync('npm test', { cwd: ROOT, stdio: 'inherit' }); }
} catch (e) {
  rimetti(); console.log('\n(ho rimesso le versioni com\'erano)');
  ferma('PUBBLICAZIONE NON RIUSCITA: guarda il messaggio qui sopra. Nella cartella release/ non è cambiato nulla di usabile.\nSe non sai cosa fare, copia questa finestra a Claude.');
}
const VER_PC_REL = pc ? NUOVA : VER_PC;   /* la versione del PC che va nella release (nuova o quella di adesso) */
for (const f of ['TMS-Setup-' + VER_PC_REL + '.exe', 'latest.yml'])
  if (!fs.existsSync(P('release', 'v' + VER_PC_REL, f))) { rimetti(); ferma('Manca release/v' + VER_PC_REL + '/' + f + '.'); }

// ── APK del telefono ──
let apkNuovo = null;
if (tel) {
  try {
    execSync('powershell -NoProfile -ExecutionPolicy Bypass -File "' + P('app-android', 'scripts', 'build-apk.ps1') + '" -SoloCrea', { cwd: P('app-android'), stdio: 'inherit' });
    execSync('npm run prova', { cwd: P('app-android'), stdio: 'inherit' });
  } catch (e) {
    rimetti(); ferma('PUBBLICAZIONE NON RIUSCITA: l\'APK del telefono non si è costruito o le sue prove non passano (messaggio qui sopra).\nLe versioni sono tornate com\'erano.');
  }
  const nome = 'TMS-Scheda-' + NUOVA + '.apk', file = P('app-android', 'dist', nome);
  if (!fs.existsSync(file)) { rimetti(); ferma('Manca app-android/dist/' + nome + ' dopo la build dell\'APK.'); }
  const sha256 = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  apkNuovo = { versione: NUOVA, file: nome, percorso: file, sha256 };
  fs.mkdirSync(path.dirname(P(F_APK_JSON)), { recursive: true });
  scrivi(F_APK_JSON, JSON.stringify({ versione: NUOVA, file: nome, sha256,
    url: 'https://github.com/' + REPO + '/releases/download/v' + NUOVA + '/' + nome, pubblicata: oggi }, null, 1) + '\n');
  console.log('APK di TMS Scheda ' + NUOVA + ' (' + (fs.statSync(file).size / 1048576).toFixed(1) + ' MB): lo pubblico con questa versione.');
}

/* la web app per iPhone (06/12/2026) sta sul sito, docs/APP/web/ (hub/prepara-app.cjs): si rifà con la pagina del telefono
   cambiata (o se manca) e va su GitHub col push qui sotto, insieme al sito */
if (tel || !fs.existsSync(P('docs', 'APP', 'web', 'index.html'))) {
  try { execSync('node prepara-app.cjs', { cwd: P('hub'), stdio: 'inherit' }); }
  catch (e) { rimetti(); ferma('PUBBLICAZIONE NON RIUSCITA: la web app per iPhone non si è preparata (messaggio qui sopra).\nLe versioni sono tornate com\'erano.'); }
}

// note della release: quelle di release.js (PC) oppure scritte qui (solo telefono)
const DIR_NOTE = 'release/v' + NUOVA + '/';
if (!pc) {
  fs.mkdirSync(P(DIR_NOTE), { recursive: true });
  scrivi(DIR_NOTE + 'RELEASE_NOTES.md', '# TMS Scheda ' + NUOVA + ' (' + oggi + ')\n\n> ' + (nota || elenco.join('; ')) +
    '\n\nAggiorna solo l\'app del telefono: i telefoni la trovano da soli. L\'app per PC resta alla v' + VER_PC +
    ' (installer allegato qui perché l\'aggiornamento automatico del PC guarda l\'ultima release).\n');
}
if (fs.existsSync(P(F_NOTA))) fs.rmSync(P(F_NOTA));

git('add -A');
git('commit -q -m "Pubblicazione v' + NUOVA + '" -m "' + (pc && tel ? 'PC e telefono' : pc ? 'Solo PC (telefono ' + (VER_TEL || '—') + ')' : 'Solo telefono (PC v' + VER_PC + ')') + ' (PUBBLICA.bat)."');

const mb = (fs.statSync(exeDi(VER_PC_REL)).size / 1048576).toFixed(1);
console.log('\nInstaller del PC nella release: release\\v' + VER_PC_REL + '\\TMS-Setup-' + VER_PC_REL + '.exe (' + mb + ' MB)' + (pc ? '' : ' — quello di adesso, il PC non cambia'));

if (ARG('--senza-github')) {
  console.log('\n═══ Fatto: v' + NUOVA + ' pronta in locale (--senza-github: niente GitHub) ═══');
  process.exit(0);
}
// GitHub: prima il push (sito e versione.json dell'APK), poi la release con gli allegati
const esegui = (cmd) => execSync(cmd, { cwd: ROOT, stdio: 'inherit' });
try {
  esegui('git push origin main');
} catch (e) {
  ferma('Pubblicata in locale, ma il push su GitHub non è riuscito (rete? accesso?).\nPer riprovare: git push origin main, poi crea la release v' + NUOVA + ' con gh (vedi il messaggio qui sopra).');
}
const DIR_PC = 'release/v' + VER_PC_REL + '/';
const allegati = [DIR_PC + 'TMS-Setup-' + VER_PC_REL + '.exe', DIR_PC + 'TMS-Setup-' + VER_PC_REL + '.exe.blockmap', DIR_PC + 'latest.yml']
  .concat(apkNuovo ? [path.relative(ROOT, apkNuovo.percorso).replace(/\\/g, '/')] : []);
const titolo = pc && tel ? 'TMS v' + NUOVA + ' · TMS Scheda ' + NUOVA : pc ? 'TMS v' + NUOVA : 'TMS Scheda ' + NUOVA;
const cmdRelease = 'gh release create v' + NUOVA + ' ' + allegati.map(x => '"' + x + '"').join(' ') +
  ' --title "' + titolo + '" --notes-file "' + DIR_NOTE + 'RELEASE_NOTES.md" -R ' + REPO;
try {
  esegui(cmdRelease);
} catch (e) {
  ferma('Il push è fatto, ma la release v' + NUOVA + ' su GitHub non è riuscita.\nPer riprovare: ' + cmdRelease);
}
console.log('\n═══ Fatto: v' + NUOVA + ' pubblicata su GitHub (' + cosa + ') ═══');
console.log('Release: https://github.com/' + REPO + '/releases/tag/v' + NUOVA);
if (apkNuovo) console.log('TMS Scheda ' + NUOVA + ': i telefoni la trovano da soli (docs/scheda/versione.json).');
if (apkNuovo) console.log('Web app per iPhone ' + NUOVA + ': sul sito (https://marcomartinellione-create.github.io/TMS/APP/web/), fra un minuto.');
if (pc) console.log('L\'app per PC, al prossimo avvio, propone di scaricare e installare la v' + NUOVA + '.');
else console.log('L\'app per PC resta alla v' + VER_PC + ' (nessun aggiornamento proposto).');
