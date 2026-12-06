/* ════════════════ S1 · PISOLINI (06/12/2026) ════════════════
   Studio, fonti e decisioni di Marco in Doc/coordinamento/PISOLINI.md («a volte capita di addormentarsi durante il giorno»).
   Da dove arrivano:
   - i sonnellini dei dispositivi, dentro le notti (DOC.recupero.notti[].sonnellini: bracciale e Health Connect);
   - le «notti» che in realtà sono pisolini (notteEPisolino): cominciano e finiscono lo stesso giorno fra le 9 e le 20 e
     durano meno di 3 ore. Succede quando quel giorno la notte non c'è (bracciale tolto, Health Connect con la sola sessione
     del pomeriggio). La regola vale per ogni fonte ed è nei calcoli: la notte salvata resta com'è arrivata;
   - quelli SCRITTI dal cliente sul telefono (Salute › Pisolini): evento 'tms-pisolini' = {id, data:'AAAA-MM-GG',
     pisolini:[{inizio, fine}], ora (del cambio)}, la lista intera del giorno (vuota se li ha tolti tutti). Si salvano in
     DOC.recupero.pisolini = {data: {l:[{inizio, fine}], t:ora}}; vince il cambio più recente (uno più vecchio arrivato dopo
     non torna indietro), come i giorni della dieta.
   Come contano (scelte di Marco): la notte resta la notte (punteggio, fasi, ipnogramma, «Ultima notte»); i pisolini contano
   per intero nel debito di sonno, insieme alla notte che finisce lo stesso giorno (09i-sonno-bisogno.js); nelle calorie sono
   sonno (09g-calorie.js); in Recupero hanno il loro pezzo nelle barre e la loro colonna nella tabella delle settimane.
   Un pisolino scritto e uno del dispositivo che si toccano: in elenco quello scritto, nei minuti l'unione (mai due volte).
   REGOLA DEI DATI GREZZI: si salvano solo inizio e fine; durata, sonno delle 24 ore e debito si calcolano ogni volta.
   Gli stessi calcoli sono copiati nella pagina del telefono (sonEPisolino, sonPisoliniGiorni): le prove li confrontano. */
const PISOLINO_DA='09:00', PISOLINO_A='20:00', PISOLINO_MAX=180, PISOLINO_COL='var(--c-arancio)';
function pisolinoMinuti(p){ return recMinuti(p.inizio, p.fine); }
/* una «notte» che è un pisolino */
function notteEPisolino(n){
  if(!n || !n.inizio || !n.fine) return false;
  const a=String(n.inizio), b=String(n.fine), m=pisolinoMinuti(n);
  return a.slice(0,10)===b.slice(0,10) && a.slice(11,16)>=PISOLINO_DA && b.slice(11,16)<=PISOLINO_A && m>0 && m<PISOLINO_MAX;
}
function nottiVere(notti){ return (notti||[]).filter(n=>n && !notteEPisolino(n)); }
/* un pisolino scritto arrivato dal telefono: orari validi, da 1 minuto a 4 ore (come i sonnellini delle notti) */
function pulisciPisolino(p){
  if(!p || typeof p!=='object') return null;
  const inizio=recOraOk(p.inizio), fine=recOraOk(p.fine); if(!inizio || !fine) return null;
  const m=recMinuti(inizio, fine); return (m>0 && m<=240)? {inizio:inizio, fine:fine} : null;
}
function pisoliniNorm(P){ return (P && typeof P==='object' && !Array.isArray(P))? P : {}; }
/* gli scritti di un Recupero (già normalizzato), in fila */
function pisoliniScritti(R){
  const P=pisoliniNorm(R && R.pisolini), l=[];
  Object.keys(P).sort().forEach(d=>{ const x=P[d]; ((x && Array.isArray(x.l))? x.l : []).map(pulisciPisolino).filter(Boolean).forEach(z=>l.push(z)); });
  return l;
}
/* i pisolini per giorno (quello dell'inizio): {giorno: {lista:[{inizio, fine, min, scritto}], min}} */
function pisoliniGiorni(notti, scritti){
  const ms=s=>new Date(s).getTime(), tocca=(x, y)=>ms(x.inizio)<ms(y.fine) && ms(y.inizio)<ms(x.fine), disp=[], sc=[];
  (notti||[]).forEach(n=>{ if(!n) return; const l=(n.sonnellini||[]).slice(); if(notteEPisolino(n)) l.push({inizio:n.inizio, fine:n.fine});
    l.forEach(z=>{ if(z && z.inizio && z.fine && pisolinoMinuti(z)>0) disp.push({inizio:String(z.inizio).slice(0,16), fine:String(z.fine).slice(0,16), scritto:false}); }); });
  (scritti||[]).forEach(z=>{ if(z && z.inizio && z.fine && pisolinoMinuti(z)>0) sc.push(Object.assign({}, z, {scritto:true})); });
  /* due sonnellini dei dispositivi che si toccano (la stessa ora in due notti) valgono uno: il più lungo */
  const dsp=[]; disp.sort((a,b)=>pisolinoMinuti(b)-pisolinoMinuti(a)).forEach(z=>{ if(!dsp.some(y=>tocca(y, z))) dsp.push(z); });
  const G={}, voce=d=>G[d]||(G[d]={lista:[], tutti:[], min:0});
  dsp.forEach(z=>{ const g=voce(z.inizio.slice(0,10)); g.tutti.push(z); if(!sc.some(y=>tocca(y, z))) g.lista.push(z); });
  sc.forEach(z=>{ const g=voce(String(z.inizio).slice(0,10)); g.tutti.push(z); g.lista.push(z); });
  Object.keys(G).forEach(d=>{ const g=G[d]; g.lista.sort((a,b)=>a.inizio<b.inizio? -1 : 1).forEach(z=>{ z.min=pisolinoMinuti(z); });
    let tot=0, a=null, b=null;
    g.tutti.map(z=>[ms(z.inizio), ms(z.fine)]).sort((x,y)=>x[0]-y[0]).forEach(x=>{ if(a==null || x[0]>b){ if(a!=null) tot+=b-a; a=x[0]; b=x[1]; } else b=Math.max(b, x[1]); });
    if(a!=null) tot+=b-a; g.min=Math.round(tot/60000); delete g.tutti; });
  return G;
}
/* gli eventi 'tms-pisolini' arrivati dal telefono in T.recupero.pisolini (T = DOC o il corpo.json di un profilo non aperto;
   non salva: chi chiama fa persist('corpo') o riscrive il file). Torna quanti giorni sono cambiati */
/* exported pisoliniUnisci */
function pisoliniUnisci(T, lista){
  T.recupero=recuperoNorm(T.recupero); const P=T.recupero.pisolini=pisoliniNorm(T.recupero.pisolini); let n=0;
  (lista||[]).slice().sort((a,b)=>String(a.ora||'').localeCompare(String(b.ora||''))).forEach(e=>{
    const d=recDataOk(e && e.data), ora=String((e && e.ora)||''); if(!d || !Array.isArray(e.pisolini)) return;
    const c=P[d]; if(c && c.t && ora && ora<c.t) return;
    P[d]={l:e.pisolini.map(pulisciPisolino).filter(z=>z && z.inizio.slice(0,10)===d), t:ora}; n++; });
  return n;
}
