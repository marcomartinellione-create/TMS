/* ════════════════ HRV DELLA SETTIMANA (C13, 02/12/2026) ════════════════
   Dall'elenco di Marco (idee da progetti simili, «C13»: «spiegamelo quando ci arriviamo»; spiegata il 02/12, Marco:
   «c13 va bene»). Dove appare è deciso in Doc/coordinamento/PIANO_MIGLIORIE_UI.md (scheda C13).
   L'HRV (RMSSD della notte, dal bracciale) salta molto da una notte all'altra: una notte sola dice poco. Gli studi sugli
   atleti la leggono così (Plews 2013, Buchheit 2014, in Documentazione › Carico e recupero):
   - in LOGARITMO (ln RMSSD): solo per i conti; a video restano i ms (la media dei logaritmi, riportata in ms, è la media
     geometrica);
   - come MEDIA DI 7 GIORNI (l'ultimo giorno coi dati e i 6 prima), che pesa più di una notte sola; servono almeno
     HRV7_MIN notti nei 7 giorni;
   - con la sua FASCIA: la media ± HRV7_SWC deviazioni standard dei logaritmi dei 30 giorni PRIMA della settimana (la
     settimana esclusa, come il solito delle tessere); è il «cambiamento più piccolo che conta» (SWC: Buchheit 2014 riporta
     0,5 o 1 volta la variabilità individuale; scelta 0,5, da confermare con Marco); servono almeno HRV7_BASE_MIN giorni;
   - con la VARIABILITÀ della settimana (CV: deviazione standard dei logaritmi dei 7 giorni / la loro media × 100): quanto
     salta l'HRV dentro la settimana. Si mostra senza giudizio: Buchheit 2014 riporta che oscillazioni grandi in risposta al
     carico indicano probabilmente un buon adattamento e che un loro calo ha preceduto il superallenamento (Plews 2012: due
     triatleti d'élite seguiti, il calo nell'unico finito in superallenamento non funzionale),
     ma dice che è ancora un'ipotesi.
   QUALE HRV (S1, 06/12/2026, decisione di Marco): quella della NOTTE che finisce quel giorno, cioè la media dei campioni dentro
   la notte (PC: recHrvNotte in 09e-recupero.js; telefono: hrvNotteTel), come negli studi; la media del giorno di calendario
   mescolava pezzi di due notti, il giorno e i pisolini. La media del giorno resta solo come ripiego, se la notte non c'è o
   non ha campioni. Le «notti» che sono pisolini (notteEPisolino, 09m-pisolini.js) non contano.
   Dati grezzi: niente di nuovo, si calcola ogni volta dai campioni. ── */
const HRV7_GIORNI=7, HRV7_MIN=3, HRV7_BASE=30, HRV7_BASE_MIN=14, HRV7_SWC=0.5;
/* media e deviazione standard (campionaria) di un elenco di numeri */
function hrv7Stat(v){ const n=v.length; if(!n) return null; const m=v.reduce((a,b)=>a+b,0)/n;
  return {n:n, m:m, ds:n>1? Math.sqrt(v.reduce((a,b)=>a+(b-m)*(b-m),0)/(n-1)) : 0}; }
/* la settimana che finisce il giorno `data`. val(d) = l'RMSSD del giorno d ('AAAA-MM-GG') in ms, o null; piu(d, k) = il
   giorno d spostato di k giorni. Torna null con meno di HRV7_MIN notti, altrimenti
   {n, ms (media geometrica, ms), ln, cv (%), sol: {lo, hi (ms), n} o null, stato: 'nel'|'sotto'|'sopra'|null} */
function hrvSettimana(val, piu, data){
  const ln=[]; for(let i=0;i<HRV7_GIORNI;i++){ const v=val(piu(data,-i)); if(v!=null && isFinite(v) && v>0) ln.push(Math.log(v)); }
  if(ln.length<HRV7_MIN) return null;
  const s=hrv7Stat(ln), r={n:s.n, ln:s.m, ms:Math.exp(s.m), cv:s.m>0? 100*s.ds/s.m : null, sol:null, stato:null};
  const base=[]; for(let i=HRV7_GIORNI;i<HRV7_GIORNI+HRV7_BASE;i++){ const v=val(piu(data,-i)); if(v!=null && isFinite(v) && v>0) base.push(Math.log(v)); }
  if(base.length>=HRV7_BASE_MIN){ const b=hrv7Stat(base), lo=b.m-HRV7_SWC*b.ds, hi=b.m+HRV7_SWC*b.ds;
    r.sol={lo:Math.exp(lo), hi:Math.exp(hi), n:b.n}; r.stato=s.m<lo? 'sotto' : s.m>hi? 'sopra' : 'nel'; }
  return r; }
/* la riga della tessera HRV: «media 7 giorni 52 ms, nel suo solito (48–56) · variabilità 6 %» */
function hrv7Riga(h){
  if(!h) return `<span class="muted">${t('la media di 7 giorni con almeno 3 notti')}</span>`;
  const fascia=h.sol? ` <span class="muted">(${nf(h.sol.lo,0)}–${nf(h.sol.hi,0)})</span>` : '';
  const stato=!h.sol? ` <span class="muted">${t('il suo solito dopo 14 giorni')}</span>` :
    h.stato==='nel'? `, ${t('nel suo solito')}${fascia}` : `, <span class="recu-fuori">${t(h.stato==='sotto'? 'sotto il suo solito' : 'sopra il suo solito')}</span>${fascia}`;
  return `${t('media 7 giorni')} ${nf(h.ms,0)} ms${stato}${h.cv!=null? ` · ${t('variabilità')} ${nf(h.cv,1)} %` : ''}`; }
/* la linea della media di 7 giorni nel grafico dell'HRV: un punto per giorno del grafico (null dove non si dice) */
function hrv7Serie(date, val, piu){ return date.map(d=>{ const h=hrvSettimana(val, piu, d); return {x:recEtich(d), y:h? h.ms : null}; }); }
