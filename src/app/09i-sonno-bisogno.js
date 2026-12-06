/* ════════════════ C17 · BISOGNO E DEBITO DI SONNO (02/12/2026, fatta in autonomia: valori da confermare) ════════════════
   Piano delle migliorie (scheda C17): in Corpo › Recupero, nel riquadro «Ultima notte», la riga «bisogno 8 h (per l'età) ·
   debito degli ultimi 7 giorni 3 h 20» e nel grafico «Sonno per fase» la linea tratteggiata del bisogno; sul telefono la
   stessa riga in Salute › Ultimo riposo, CON GLI STESSI CALCOLI (copiati nella pagina del telefono: sonBisogno, sonDebito,
   sonRiga, sonDormito; le prove controllano che diano lo stesso testo).
   ── IL BISOGNO ── di serie dalle raccomandazioni per età della National Sleep Foundation (Hirshkowitz et al., Sleep Health
   2015), al CENTRO della fascia consigliata: fino a 13 anni 10 h (9–11), 14–17 anni 9 h (8–10), 18–64 anni 8 h (7–9), dai 65
   anni 7 h 30 (7–8); senza data di nascita quello degli adulti. Fasce controllate il 02/12/2026 sul rapporto
   finale della NSF (Hirshkowitz et al., Sleep Health 1(4), 2015), portato da Marco. Il coach può scrivere un bisogno personale in Profilo › Modifica parametri
   (dati_utente.sonno_bisogno, ore, 4–12): è un dato scritto, si salva e va al telefono con la scheda (corpo.sonno_bisogno).
   ── IL DEBITO ── le notti dei 7 giorni fino all'ultima arrivata (giorno del risveglio): somma di (bisogno − dormito), dove
   dormito è quello del riquadro «Dormito» (fasi profondo, leggero e REM; notteDormito). Una notte lunga ripaga quelle corte;
   sotto zero = «nessun debito». Le notti senza dati non contano (si dice quante sono).
   PISOLINI (S1, 06/12/2026, scelta A di Marco: Romyn 2018, National Sleep Foundation «al giorno», Walsh 2021 «integrano la
   notte»): contano per intero, sommati alla notte che finisce lo stesso giorno (pisoliniGiorni in 09m-pisolini.js); la riga
   dice quanti minuti di pisolini sono dentro il conto. Un giorno coi soli pisolini e senza la notte non conta (manca il dato
   della notte, non è un debito). Le «notti» che sono pisolini (notteEPisolino) non sono notti.
   REGOLA DEI DATI GREZZI: bisogno di serie, dormito e debito si calcolano ogni volta; si salva solo il bisogno scritto. */
const SONNO_ETA=[[14,10],[18,9],[65,8],[Infinity,7.5]];   /* sotto quell'età → ore (centro della fascia NSF) — da confermare */
const SONNO_GIORNI=7, SONNO_MIN=4, SONNO_MAX=12, SONNO_ADULTI=8;
/* {ore, fonte:'coach'|'eta'|'adulti'} */
function sonnoBisogno(eta, scritto){
  const s=+scritto; if(s>=SONNO_MIN && s<=SONNO_MAX) return {ore:s, fonte:'coach'};
  const e=+eta; if(!(e>0)) return {ore:SONNO_ADULTI, fonte:'adulti'};
  return {ore:SONNO_ETA.find(x=>e<x[0])[1], fonte:'eta'}; }
/* notti = [{id:'AAAA-MM-GG' (risveglio), min: minuti dormiti (pisolini compresi), pis: di cui pisolini}] →
   {min (debito, ≥ 0), saldo, notti (contate), fine, pis (minuti di pisolini contati)} o null */
function sonnoDebito(notti, ore){
  const l=(notti||[]).filter(n=>n && /^\d{4}-\d{2}-\d{2}$/.test(String(n.id||'')) && n.min>=0).sort((a,b)=>a.id<b.id? -1 : 1);
  if(!l.length) return null;
  const fine=l[l.length-1].id, d=new Date(fine+'T12:00:00'); d.setDate(d.getDate()-(SONNO_GIORNI-1));
  const da=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const sett=l.filter(n=>n.id>=da);
  const saldo=Math.round(sett.reduce((a,n)=>a+ore*60-n.min, 0)), pis=Math.round(sett.reduce((a,n)=>a+(+n.pis>0? +n.pis : 0), 0));
  return {min:Math.max(0, saldo), saldo:saldo, notti:sett.length, fine:fine, pis:pis}; }
/* «8 h» · «7 h 30» · «3 h 05» · «45 min» (come recDurata) */
function sonnoDurata(min){ min=Math.round(min||0); const h=Math.floor(min/60), m=min%60; return h? h+' h'+(m? ' '+String(m).padStart(2,'0') : '') : m+' min'; }
/* la riga (testo semplice: chi la mette la passa da esc) */
function sonnoRiga(b, d){
  const fonte=b.fonte==='coach'? t('scritto dal coach') : b.fonte==='eta'? t('per l’età') : t('adulti, senza data di nascita');
  const bis=t('bisogno')+' '+sonnoDurata(b.ore*60)+' ('+fonte+')';
  if(!d) return bis;
  return bis+' · '+(d.min>0? t('debito degli ultimi 7 giorni')+' '+sonnoDurata(d.min) : t('nessun debito negli ultimi 7 giorni'))+
    (d.notti<SONNO_GIORNI? ' ('+d.notti+' '+t(d.notti===1? 'notte' : 'notti')+')' : '')+(d.pis>0? ', '+t('pisolini compresi')+' ('+sonnoDurata(d.pis)+')' : ''); }
/* il profilo aperto: bisogno, debito e riga dalle notti del Recupero; pis = pisoliniGiorni (senza: quelli del profilo aperto) */
function sonnoProfilo(notti, pis){
  const u=DOC.dati_utente||{}, b=sonnoBisogno(etaOf(u), u.sonno_bisogno);
  pis=pis||pisoliniGiorni(notti, pisoliniScritti(recuperoNorm(DOC.recupero)));
  const d=sonnoDebito(nottiVere(notti).filter(n=>recDataOk(n.id)).map(n=>{ const p=pis[n.id]? pis[n.id].min : 0; return {id:n.id, min:notteDormito(n)+p, pis:p}; }), b.ore);
  return {bisogno:b, debito:d, riga:sonnoRiga(b, d)}; }
