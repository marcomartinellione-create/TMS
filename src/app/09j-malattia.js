/* ════════════════ C14 · AVVISO DI POSSIBILE MALATTIA (02/12/2026, fatta in autonomia: valori da confermare) ════════════════
   Piano delle migliorie (scheda C14): un SEGNALE COMBINATO, mai una diagnosi. Battito a riposo, temperatura della pelle e
   respirazione SOPRA il suo solito e HRV SOTTO, nello stesso giorno o in due giorni di fila. Va nella striscia degli avvisi in
   cima a Corpo › Recupero (priorità 1, regola R4), la ragione entra nel semaforo del Profilo (non cambia il colore, come lo
   scarico A3), e sul telefono c'è lo stesso avviso in cima a Salute più una riga nello spazio avvisi del menu, con gli stessi
   calcoli (copiati nella pagina del telefono: malSegnale; le prove controllano che diano lo stesso risultato). Niente
   notifica sul telefono: da decidere con Marco.
   ── I DATI ── tutti e quattro ci sono nel codice di oggi e il bracciale li misura (note del 27/11 in Doc/bracciale/
   NOTE_TECNICHE.md: battito a riposo tipo 58, RMSSD 73, pelle al minuto 46 verificata da unstrap, respirazione 56 solo nel
   sonno; le unità di RMSSD e respirazione sono ancora «da verificare» sul bracciale vero). Se uno manca (niente valore o
   meno di 7 giorni di storia per il suo solito) il segnale usa quelli che ci sono e lo dice; con meno di 2 non dice niente.
   ── IL SOLITO ── quello del Recupero: media ± 1,5 deviazioni standard dei 30 giorni prima di quel giorno, almeno 7 valori
   (recSolito, REC_FASCIA). «Sopra» = oltre il bordo alto della fascia, «sotto» = oltre quello basso.
   ── QUANDO ── sull'ultimo giorno con dati e su quello prima: ogni valore disponibile deve uscire nella direzione giusta in
   almeno uno dei due. L'avviso si mostra solo se l'ultimo dato è di oggi, di ieri o dell'altro ieri.
   REGOLA DEI DATI GREZZI: niente si salva, si ricalcola a ogni vista. */
const MAL_SEGNALI=[
  {k:'fcRiposo', verso:1, nome:'battito a riposo', unita:'bpm', dec:0},
  {k:'tempPelle', verso:1, nome:'temperatura della pelle', unita:'°C', dec:1},
  {k:'resp', verso:1, nome:'respirazione', unita:'/min', dec:1},
  {k:'rmssd', verso:-1, nome:'HRV', unita:'ms', dec:0}];
const MAL_MIN_SEGNALI=2, MAL_RECENTE=2;
const MAL_GIORNI_LETTI=34;   /* i giorni di campioni che servono: i due dell'avviso più i 30 del solito, con margine */
/* M = recMappa(…), ultimo = ultima data con dati, oggi → null (niente da dire) o
   {acceso, giorni:[ieri, ultimo], segnali:[{k, v, media, scarto, giorno}], mancano:[k…], recente} */
function malattiaSegnale(M, ultimo, oggi){
  if(!M || !ultimo) return null;
  const giorni=[recPiuGiorni(ultimo,-1), ultimo], segnali=[], mancano=[];
  MAL_SEGNALI.forEach(s=>{
    let disp=false, fuori=null;
    giorni.forEach(d=>{ const v=recValore(M[d], s.k), sol=v==null? null : recSolito(M, s.k, d); if(v==null || !sol) return;
      disp=true;
      if(s.verso>0? v>sol.hi : v<sol.lo) fuori={k:s.k, v:v, media:sol.media, scarto:v-sol.media, giorno:d}; });
    if(!disp) mancano.push(s.k); else segnali.push(fuori||{k:s.k, dentro:true}); });
  if(segnali.length<MAL_MIN_SEGNALI) return {acceso:false, pochi:true, giorni:giorni, segnali:segnali, mancano:mancano};
  const fa=Math.round((new Date(oggi+'T12:00:00')-new Date(ultimo+'T12:00:00'))/86400000);
  return {acceso:segnali.every(x=>!x.dentro), recente:fa<=MAL_RECENTE, giorni:giorni, segnali:segnali, mancano:mancano}; }
/* le ragioni in breve («battito a riposo +6 bpm sul suo solito, …») e la riga di quello che manca */
function malattiaRagioni(r){
  return r.segnali.filter(x=>!x.dentro).map(x=>{ const s=MAL_SEGNALI.find(y=>y.k===x.k);
    return t(s.nome)+' '+(x.scarto>=0? '+' : '−')+nf(Math.abs(x.scarto), s.dec)+' '+t(s.unita)+' '+t('sul suo solito')+' ('+recEtich(x.giorno)+')'; }).join(', '); }
function malattiaMancano(r){
  return r.mancano.length? t('Senza')+' '+r.mancano.map(k=>t(MAL_SEGNALI.find(y=>y.k===k).nome)).join(', ')+': '+t('il bracciale non l’ha mandato o manca la storia di 7 giorni.') : ''; }
/* dal Recupero già pulito (coi campioni del bracciale già letti) */
function malattiaProfilo(R){
  const M=recMappa(R), date=Object.keys(M).sort(), ultimo=date[date.length-1];
  return malattiaSegnale(M, ultimo, recYmd(new Date())); }
/* il profilo in DOC (aperto, o scambiato dal cruscotto coi suoi mesi del bracciale): il segnale solo se acceso e recente */
function malattiaDOC(){
  const R0=recuperoNorm(DOC.recupero), R={notti:R0.notti.map(pulisciNotte).filter(Boolean), giorni:R0.giorni.map(pulisciGiorno).filter(Boolean)};
  if(!R.notti.length && !R.giorni.length && !brDateCaricate().length) return null;
  const r=malattiaProfilo(R); return (r && r.acceso && r.recente)? r : null; }
/* l'avviso nella striscia in cima al Recupero (priorità 1 della regola R4) */
function malattiaAvviso(r){
  if(!r || !r.acceso || !r.recente) return '';
  return `<div class="callout callout--warn no-print" id="malattia-avviso">${ico('attenzione','avv')}<div><b>${t('Possibile inizio di malattia')}</b> · ${esc(malattiaRagioni(r))}${spiegaBtn('br-malattia','',true)}
    <div class="lat-nota" style="margin-top:4px">${t('Non è una diagnosi e il TMS non è un dispositivo medico: sono segnali del bracciale fuori dal suo solito tutti insieme. Meglio sentire il cliente prima di un allenamento duro; se sta male, che senta il medico.')}${malattiaMancano(r)? ' '+esc(malattiaMancano(r)) : ''}</div></div></div>`; }
