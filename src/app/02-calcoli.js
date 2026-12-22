/* ════════════════ CALCOLI ════════════════ */
function e1rmFormula(){ return (DOC&&DOC.dati_utente&&DOC.dati_utente.e1rm)||'epley'; }
function rm1(peso,rip){ peso=+peso||0; rip=+rip||0; if(peso<=0||rip<=0) return 0;
  const ep=peso*(1+rip/30);
  /* Brzycki è costruita sulle basse ripetizioni e ha un asintoto a 37: a 20 rip. stima già
     2,1 volte il peso, a 30 più di 5, a 36 trentasei. Si usa fino a 10 ripetizioni, dove
     coincide ESATTAMENTE con Epley (36/27 = 1+10/30 = 1,333): oltre si prosegue con Epley,
     senza gradini. Vale anche per la «Media delle 3», che se la portava dentro. */
  const br=(rip<=10)? peso*36/(37-rip) : ep;
  const lo=peso*Math.pow(rip,0.10);
  const f=e1rmFormula();
  if(f==='brzycki') return br; if(f==='lombardi') return lo; if(f==='media') return (ep+br+lo)/3; return ep; }
function pct1rm(peso,rip){ const m=rm1(peso,rip); return m>0? (peso/m)*100:0; }
/* nota: il Training Load (TL) si calcola con sTL(r) (RIR-aware via effRip); la vecchia
   tl(serie,rip,peso,nome) non-effort-aware è stata rimossa perché inutilizzata. */
function fascia(p){
  if(p>=90)return['Forza','f-forza']; if(p>=80)return['Forza+Iper','f-ipf'];
  if(p>=70)return['Ipertrofia','f-iper']; if(p>=60)return['Resistenza','f-res'];
  if(p>=50)return['Metabolico','f-met']; return['—','f-none'];
}
/* valori calcolati al volo. Se il profilo ha useRir attivo, le reps efficaci = rip + RIR (effort-aware) */
function useRirActive(){ return !!(DOC && DOC.dati_utente && DOC.dati_utente.useRir); }
function useRpeActive(){ return !!(DOC && DOC.dati_utente && DOC.dati_utente.useRpe); }
function effRip(r){ return (+r.rip||0) + (useRirActive()? (+r.rir||0) : 0); }
/* ── peso del corpo per gli esercizi a corpo libero (trazioni, dip) ───────────
   Per una riga dello STORICO si usa il peso dell'epoca, non quello di oggi: un
   massimale di due anni fa va valutato col corpo di allora. Si cerca la misura
   della stessa scheda, altrimenti la più vicina (preferendo quelle precedenti),
   e in mancanza di misure si ripiega sul peso in anagrafica. Se non c'è nulla
   torna 0: l'app si comporta come prima, senza inventare numeri. */
function pesoCorpoScheda(code){
  const io=(DOC&&Array.isArray(DOC.storico_io))?DOC.storico_io.filter(r=>r&&+r.peso>0):[];
  const c=+code||0;
  if(io.length){
    if(c){
      const esatta=io.find(r=>(+r.scheda||0)===c); if(esatta) return +esatta.peso;
      const prima=io.filter(r=>(+r.scheda||0)<=c).sort((a,b)=>(+b.scheda||0)-(+a.scheda||0))[0];
      if(prima) return +prima.peso;                       /* misura più recente PRIMA di quella scheda */
      const dopo=io.slice().sort((a,b)=>(+a.scheda||0)-(+b.scheda||0))[0];
      if(dopo) return +dopo.peso;                          /* scheda anteriore a ogni misura: la prima nota */
    }
    const ultima=io.slice().sort((a,b)=>(+a.scheda||0)-(+b.scheda||0))[io.length-1];
    if(ultima) return +ultima.peso;                        /* scheda in corso (senza codice): peso più recente */
  }
  return +((DOC&&DOC.dati_utente&&DOC.dati_utente.peso)||0);
}
/* carico realmente mosso: zavorra + corpo dove ha senso */
/* corpo che entra nel carico: intero per trazioni e dip, una frazione per i leg raise
   (quotaCorpo), niente per il resto. La zavorra scritta nella colonna Peso si somma. */
function corpoNelCarico(r){ const q=quotaCorpo(r&&r.esercizio); return q>0? pesoCorpoScheda(r&&r.scheda)*q : 0; }
function caricoEff(r){ return (+r.peso||0) + corpoNelCarico(r); }
/* massimale stimato: sempre sul carico REALE (corpo + zavorra). Resta il numero onesto
   su cui ragionano gli altri calcoli e i confronti. */
function sRM(r){ return rm1(caricoEff(r), effRip(r)); }
/* ...ma all'utente, per gli esercizi a corpo libero, si MOSTRA la zavorra: «quanto posso
   appendermi per una singola», che è il modo in cui se ne parla in palestra e il numero su
   cui si programma. È una trasformazione di sola PRESENTAZIONE (scelta di Marco): il
   calcolo sotto non cambia, cambia ciò che si legge nella cella. Non può venire negativa:
   con almeno una ripetizione il massimale stimato è sempre ≥ del carico mosso. */
/* kg da MOSTRARE per una riga: quelli scritti nella colonna Peso. Per trazioni, dip e leg
   raise è la zavorra (il corpo entra nei calcoli, non nel numero che leggi); per tutto il
   resto coincide col carico. Regola di Marco: per il corpo libero mai il totale. */
function pesoMostrato(r){ return +(r&&r.peso)||0; }
function rmMostrato(r){ const m=sRM(r);
  return isCorpoLibero(r&&r.esercizio)? Math.max(0, m-corpoNelCarico(r)) : m; }
/* %1RM invece resta sul carico TOTALE: è l'intensità della serie, e serve a dire in che
   fascia stai allenando (forza/ipertrofia/…). Calcolarla sulla sola zavorra falserebbe la
   fascia — 6 ripetizioni risulterebbero «metabolico» invece che «forza+ipertrofia». */
function sPct(r){ return pct1rm(caricoEff(r), effRip(r)); }
function sTL(r){ const w=caricoEff(r); const p=pct1rm(w, effRip(r)); return (+r.serie||0)*(+r.rip||0)*w*(p/100)*fattore(r.esercizio); }
function isoWeek(d){
  d=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));
  const day=d.getUTCDay()||7; d.setUTCDate(d.getUTCDate()+4-day);
  const ys=new Date(Date.UTC(d.getUTCFullYear(),0,1));
  return {anno:d.getUTCFullYear(), sett:Math.ceil((((d-ys)/86400000)+1)/7)};
}
function schedaCode(anno,sett){ return anno*100+sett; }
function isoWeekMonday(anno,sett){ const jan4=new Date(Date.UTC(anno,0,4)); const dow=(jan4.getUTCDay()+6)%7; const mon=new Date(jan4); mon.setUTCDate(jan4.getUTCDate()-dow+(sett-1)*7); return mon; }
function schedaLabel(code){ code=+code||0; const anno=Math.floor(code/100), sett=code%100; if(!anno||sett<1||sett>53) return String(code).slice(2); const d=isoWeekMonday(anno,sett), p=n=>String(n).padStart(2,'0'); return p(d.getUTCDate())+'/'+p(d.getUTCMonth()+1)+'/'+String(d.getUTCFullYear()).slice(2); }
/* data come la mostra l'app: '2026-11-08' → '08/11/26' (stesso formato di schedaLabel); quello che non è una data resta com'è */
function dataBreve(iso){ const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso==null?'':iso)); return m? m[3]+'/'+m[2]+'/'+m[1].slice(2) : String(iso==null?'':iso); }
function nf(v,dec){ if(v===''||v==null||isNaN(v))return'—'; return (+v).toLocaleString('it-IT',{minimumFractionDigits:dec||0,maximumFractionDigits:dec||0}); }
function nfk(v){ if(v===''||v==null||isNaN(v))return'—'; v=+v; if(Math.abs(v)>=1000) return (v/1000).toLocaleString('it-IT',{minimumFractionDigits:1,maximumFractionDigits:1})+'k'; return nf(v,0); }
/* ════ NUMERI ONESTI (06/12/2026, soluzione B scelta da Marco) ════
   Le stime si mostrano con la precisione che hanno, e sul PC con la loro forbice; tabelle e grafici restano puliti
   (Marco: «fagli rimanere puliti e asciutti»). Si arrotonda SOLO quando si mostra: i calcoli restano a piena precisione
   e non si salva niente (regola dei dati grezzi). Margini e fonti in Doc/coordinamento/NUMERI_ONESTI.md:
   · metabolismo a riposo ±10 % (Frankenfield 2005: Mifflin-St Jeor entro il 10 % del misurato nell'82 % degli adulti);
   · calorie bruciate e fabbisogno ±15 % (il metabolismo più l'attività, dove anche i dispositivi sbagliano di più:
     O'Driscoll 2020); è una scelta prudente del TMS, non la cifra di un solo studio;
   · grasso dalle impedenze ±4 punti (Sun 2003: 2,9–3,9 kg di errore sulla massa magra; Kyle 2001: 1,7 kg con apparecchi
     da laboratorio; una bilancia di casa non fa meglio).
   Calorie a 50, livello di attività a un decimale, grasso e masse dalla bilancia in numeri interi.
   STESSE REGOLE sul telefono (stimaKcal in app-android/web/index.html, le prove lo controllano). */
const STIMA_KCAL_PASSO=50, STIMA_ERR_KCAL=0.15, STIMA_ERR_GRASSO=4;   /* il ±10 % del metabolismo: forbiceKcal(v, 0.10) */
function stimaKcal(v){ return (v===''||v==null||isNaN(v))? null : Math.round(Math.abs(+v)/STIMA_KCAL_PASSO)*STIMA_KCAL_PASSO*(+v<0? -1 : 1) || 0; }
function nfKcal(v){ const r=stimaKcal(v); return r==null? '—' : nf(r,0); }
/* forbice di una stima in kcal (err 0,15 di serie): «1.850–2.450» */
function forbiceKcal(v,err){ if(!(+v>0)) return ''; const e=err==null? STIMA_ERR_KCAL : err; return nf(stimaKcal(v*(1-e)),0)+'–'+nf(stimaKcal(v*(1+e)),0); }
/* grasso in punti interi (pct già in percento), ripulito dai decimali del calcolo: 0,145 × 100 = 14,4999… → 15 */
function grassoIntero(pct){ return Math.round(Math.round(+pct*100)/100); }
/* forbice del grasso attorno al numero intero che si mostra: «12–20 %» */
function forbiceGrasso(pct){ if(!(+pct>0)) return ''; const c=grassoIntero(pct); return nf(Math.max(0,c-STIMA_ERR_GRASSO),0)+'–'+nf(c+STIMA_ERR_GRASSO,0)+' %'; }
/* differenza fra due energie con una stima dentro (bilancio, surplus): segno e kcal a 50, «±0» sotto i 25 */
function nfKcalDiff(d){ const r=stimaKcal(Math.abs(+d||0)); return (r===0? '±' : (+d>0? '+' : '−'))+nf(r,0); }
/* livello di attività scritto nel profilo: come l'ha scritto il personal (1,55 resta 1,55) */
function nfPalProf(v){ if(v===''||v==null||isNaN(v)||!+v) return '—'; return (+v).toLocaleString('it-IT',{minimumFractionDigits:1,maximumFractionDigits:2}); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

