/* ════════════════ CARICHI IN % DEL MASSIMALE (A4, 30/11/2026) ════════════════
   Dall'elenco di Marco (idee da progetti simili, «A4»); dove e come appare è deciso in
   Doc/coordinamento/PIANO_MIGLIORIE_UI.md. Nei Pesi la cella %1RM di una riga (di solito calcolata da kg e
   ripetizioni) diventa scrivibile con un clic: il personal scrive «75» e i kg li calcola il TMS dal MASSIMALE
   DI RIFERIMENTO dell'esercizio, arrotondati all'aumento dell'attrezzatura (06d, finché non c'è B6). Una riga
   in % ha la % in grassetto e i kg in corsivo; passando sulla % si legge da quale massimale vengono. Il
   telefono mostra «4 × 5 × 80 kg (75 %)»; il cliente vede e registra i kg.

   Massimale di riferimento (valori di partenza, da confermare con Marco):
     1. l'ultimo test ★ dello Storico, se fatto nelle ultime PCT_TEST settimane: il massimale stimato della sua
        serie migliore (con una ripetizione è il peso sollevato);
     2. altrimenti il massimale stimato più alto delle ultime PCT_FINESTRA settimane in cui l'esercizio è stato
        fatto (formula del profilo su ripetizioni, più il RIR se è attivo).
     Si ricalcola a ogni vista: non è fissato per il blocco.
   kg = arrotondato(M × % − corpo × quota), mai sotto zero (per trazioni, dip e leg raise la % vale sul carico
   totale e i kg sono la zavorra).

   Dati grezzi: si salva la % scritta dal personal (campo `pct` della riga della scheda). La colonna Peso resta
   il campo dove passano i kg della scheda e quelli che il cliente registra dal telefono: il TMS ci scrive i kg
   calcolati quando il personal scrive la %, dopo «Salva nello Storico» (la settimana dopo parte dal massimale
   aggiornato) e con la regola «Dal massimale (%)» di Progressioni. Scrivendo i kg a mano la riga torna in kg. */
const PCT_TEST=8, PCT_FINESTRA=4, PCT_MAX=110;

function pctDi(r){ const v=r? r.pct : null; return (v===''||v==null||!(+v>0))? null : +v; }
function pctNf(v){ return nf(v, (Math.round(v*10)%10)? 1 : 0); }

/* massimale di riferimento di un esercizio dallo Storico: {kg, fonte:'test'|'stima', scheda, peso, rip} o null */
function massimaleRif(nome){
  if(!nome) return null;
  const righe=(DOC.storico||[]).filter(r=>r && r.esercizio===nome && (+r.rip||0)>0);
  if(!righe.length) return null;
  const w=isoWeek(new Date()), cur=schedaCode(w.anno, w.sett);
  /* una singola a cedimento È il massimale: Epley ci aggiungerebbe un 3 % (130 → 134,3) */
  const stima=r=>effRip(r)===1? caricoEff(r) : sRM(r);
  const migliore=lista=>{ let b=null; lista.forEach(r=>{ const v=stima(r); if(v>0 && (!b || v>b.kg)) b={kg:v, scheda:+r.scheda, peso:+r.peso||0, rip:+r.rip||0, rir:(useRirActive() && r.rir!=='' && r.rir!=null)? +r.rir : null}; }); return b; };
  const test=righe.filter(r=>r.test && settimaneFra(+r.scheda, cur)<PCT_TEST);
  if(test.length){ const ult=Math.max(...test.map(r=>+r.scheda||0)), b=migliore(test.filter(r=>(+r.scheda)===ult)); if(b) return Object.assign(b, {fonte:'test'}); }
  const norm=righe.filter(r=>!r.test); if(!norm.length) return null;
  const ult=Math.max(...norm.map(r=>+r.scheda||0));
  const b=migliore(norm.filter(r=>settimaneFra(+r.scheda, ult)<PCT_FINESTRA));
  return b? Object.assign(b, {fonte:'stima'}) : null;
}
/* kg di una % per un esercizio: {kg (arrotondati), esatto, mx, corpo} o null se manca il massimale */
function pctKg(nome, pct, mx){
  mx=mx||massimaleRif(nome); if(!mx || !(+pct>0)) return null;
  const q=quotaCorpo(nome), corpo=q>0? pesoCorpoScheda(0)*q : 0, passo=progPassoDi(nome)||0.5;
  const esatto=Math.max(0, mx.kg*(+pct)/100-corpo);
  const c=kgCaricabile(nome, esatto);   /* B6: coi dischi del cliente; senza vincolo, all'aumento dell'attrezzatura */
  return {kg:c!=null? c : progArr(Math.max(0, Math.round(esatto/passo)*passo)), esatto, mx, corpo};
}
/* da quale massimale vengono i kg (testo del passaggio del mouse) */
function pctTitolo(r, x){
  const p=pctDi(r); if(p==null) return '';
  if(!x) return pctNf(p)+' % · '+t('manca un massimale nello Storico per questo esercizio: scrivi i kg a mano o fai prima una settimana.');
  const mx=x.mx, da=mx.fonte==='test'? t('test ★ del')+' '+schedaLabel(mx.scheda) : t('stima da')+' '+progKg(mx.peso)+' kg × '+mx.rip+(mx.rir!=null? ' RIR '+mx.rir : '')+', '+t('settimana del')+' '+schedaLabel(mx.scheda);
  let s=pctNf(p)+' % '+t('di')+' '+nf(mx.kg,1)+' kg ('+da+')';
  if(x.corpo>0) s+=' − '+t('corpo')+' '+nf(x.corpo,1)+' kg';
  s+=' = '+progKg(x.kg)+' kg';
  if(Math.abs((+r.peso||0)-x.kg)>0.001) s+=' · '+t('in scheda')+' '+progKg(+r.peso||0)+' kg ('+t('dal telefono o da prima dell’ultimo massimale')+')';
  return s;
}
/* la cella %1RM della scheda: la % scritta (grassetto) o quella calcolata, sempre cliccabile */
function pctCella(r, i, p){
  const pc=pctDi(r);
  if(pc!=null) return `<button type="button" class="pct-btn pct-scritta" data-pct="${i}" title="${esc(pctTitolo(r, pctKg(r.esercizio, pc)))}"><b>${pctNf(pc)}</b></button>`;
  return `<button type="button" class="pct-btn" data-pct="${i}" title="${esc(t('Clic per scrivere il carico in % del massimale: i kg li calcola il TMS'))}">${p? nf(p,1) : '—'}</button>`;
}
/* clic sulla cella: diventa un campo; Invio o uscita = scrivi, Esc = lascia */
function pctModifica(i, td){
  const r=schedaRows()[i]; if(!r || !td || !r.esercizio || r.test) return;
  td.innerHTML=`<input class="cell-in pct-in" type="number" min="1" max="${PCT_MAX}" step="0.5" value="${pctDi(r)!=null? pctDi(r) : ''}" placeholder="%" style="width:58px">`;
  const inp=td.querySelector('input'); let fatto=false;
  const chiudi=scrivi=>{ if(fatto) return; fatto=true; if(scrivi) pctScrivi(i, inp.value); else renderAllenamento(); };
  inp.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); chiudi(true); } else if(e.key==='Escape'){ e.preventDefault(); chiudi(false); } };
  inp.onblur=()=>chiudi(true);
  try{ inp.focus(); inp.select(); }catch(e){}
}
function pctScrivi(i, testo){
  const r=schedaRows()[i]; if(!r) return;
  const s=String(testo==null? '' : testo).trim().replace(',', '.');
  if(s===''){ if(r.pct!=null){ delete r.pct; persist('scheda'); } renderAllenamento(); return; }   /* vuota: la riga torna in kg */
  const v=+s;
  if(!(v>0 && v<=PCT_MAX)){ renderAllenamento(); avviso(t('La percentuale va da 1 a')+' '+PCT_MAX+'.'); return; }
  if(pctDi(r)===progArr(v)){ renderAllenamento(); return; }   /* stessa %: i kg in scheda (magari scritti dal telefono) non si toccano */
  r.pct=progArr(v);
  const x=pctKg(r.esercizio, r.pct);
  if(x) r.peso=x.kg;
  persist('scheda'); renderAllenamento();
  if(!x) avviso(t('Manca un massimale nello Storico per questo esercizio: la % è scritta, i kg restano quelli della scheda finché non c’è una settimana salvata.'));
}
/* ricalcola i kg delle righe in % dal massimale di adesso (dopo «Salva nello Storico»): quante righe cambiate */
function pctRicalcola(rows){
  let n=0; const cache={};
  (rows||schedaRows()).forEach(r=>{ const p=pctDi(r); if(p==null || !r.esercizio || r.test) return;
    if(!(r.esercizio in cache)) cache[r.esercizio]=massimaleRif(r.esercizio);
    const x=pctKg(r.esercizio, p, cache[r.esercizio]); if(x && Math.abs((+r.peso||0)-x.kg)>0.001){ r.peso=x.kg; n++; } });
  return n;
}
