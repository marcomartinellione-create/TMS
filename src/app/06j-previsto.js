/* ════════════════ PIANO E FATTO (07/12/2026) ════════════════
   Marco, decisione 6 di Doc/coordinamento/OPINIONI_APP_2026-12-06.md: «Fai la B». Con la scheda collegata (15c-telefono.js)
   il cliente scrive sul telefono serie, ripetizioni, kg e RIR sopra quelli del personal; prima il previsto si perdeva e un
   esercizio non fatto finiva nello Storico come fatto (con carico, massimali, record e Progressioni sbagliati).
   - PREVISTO: quando dal telefono arriva un valore diverso da quello della riga, il PC tiene quello di prima, il previsto
     del personal, in `prev` della riga ({serie, rip, peso, rir}: solo i campi cambiati dal cliente). Se il cliente torna al
     previsto il campo si toglie; se il personal riscrive il campo sul PC il previsto diventa il valore nuovo e si toglie.
     Si vede nei Pesi sotto il campo (piccolo e grigio), sul telefono nel sommario della riga («previsto 4 × 8 × 80 kg»,
     extra.previsto) e nello Storico (`previsto` della riga salvata, coi soli campi diversi dal fatto).
   - FATTO: il telefono manda il segno ✔ di ogni riga (`fatto`: un campo scritto o il tasto «Fatto»); nei Pesi la riga
     segnata ha «✓ fatto». In «Salva nello Storico», se il telefono lo manda (righeFatte, pagina dalla 1.23.0), gli esercizi
     non segnati sono elencati e restano fuori dallo Storico, quindi da ogni calcolo, salvo la casella «salvali lo stesso,
     come previsti» (spenta di serie). Il loro previsto va in DOC.storico_saltati = [{scheda, giorno, esercizio, seduta,
     serie, rip, peso, rir, test, set}] (corpo.json), che nessun calcolo legge: serve allo Storico per dire «fatti 18 di 20».
     Telefono non aggiornato o cliente senza telefono: nessuna domanda, tutto come prima.
   Dati grezzi: `prev`, `previsto` e storico_saltati sono valori scritti dal personal, `fatto` è un gesto del cliente; i
   conteggi si fanno ogni volta. Righe sostituite (B8, 06h-sostituzione.js): il previsto non si mostra né si salva (la riga
   è dell'esercizio fatto e `alPosto` lo dice); dopo «Salva» `prev` e `fatto` si tolgono da tutte le righe. */
const PREV_CAMPI=['serie','rip','peso','rir'];
/* valore confrontabile di un campo (RIR vuoto = null) */
function prevNorm(c, v){ if(c==='rir') return (v===''||v==null||isNaN(+v))? null : +v; return +v||0; }
/* telApplica: n = la riga nuova (campi già uniti), prima = la riga del PC prima di unire. Ogni differenza viene dal telefono */
function prevApplica(n, prima){
  if(!n || !prima) return;
  const pv=Object.assign({}, (prima.prev && typeof prima.prev==='object')? prima.prev : {});
  PREV_CAMPI.forEach(c=>{ const a=prevNorm(c, prima[c]), b=prevNorm(c, n[c]); if(a===b) return;
    if(!(c in pv)) pv[c]=a; else if(prevNorm(c, pv[c])===b) delete pv[c]; });
  if(Object.keys(pv).length) n.prev=pv; else delete n.prev; }
/* il personal riscrive un campo sul PC: per quel campo il previsto è il valore nuovo. true se c'era */
function prevTogli(r, c){ if(!r || !r.prev || typeof r.prev!=='object' || !(c in r.prev)) return false;
  delete r.prev[c]; if(!Object.keys(r.prev).length) delete r.prev; return true; }
/* il previsto della riga, tutti e quattro i campi */
function previstoDi(r){ const o={}; PREV_CAMPI.forEach(c=>{ o[c]=prevNorm(c, (r && r.prev && (c in r.prev))? r.prev[c] : (r && r[c])); }); return o; }
/* i soli campi del previsto diversi dal fatto (per lo Storico); null se non ce ne sono o se la riga è sostituita */
function previstoDiverso(r){ if(!r || !r.prev || typeof r.prev!=='object' || sostDi(r)) return null; const o={};
  PREV_CAMPI.forEach(c=>{ if((c in r.prev) && prevNorm(c, r.prev[c])!==prevNorm(c, r[c])) o[c]=prevNorm(c, r.prev[c]); });
  return Object.keys(o).length? o : null; }
/* kg come li scrive il personal: 100, 62,5, 61,25 */
function prevKg(v){ return (+v||0).toLocaleString('it-IT', {maximumFractionDigits:2}); }
function previstoTesto(o){ return nf(+o.serie||0,0)+' × '+nf(+o.rip||0,0)+' × '+prevKg(o.peso)+' kg'+(o.rir!=null? ' · RIR '+o.rir : ''); }
/* per il telefono: {uid: [serie, rip, kg, RIR]} di ogni riga non sostituita */
function previstoPerTelefono(rows){ const o={};
  (rows||[]).forEach(r=>{ if(!r || !r.uid || sostDi(r) || !String(r.esercizio||'').trim()) return; const p=previstoDi(r); o[r.uid]=[p.serie, p.rip, p.peso, p.rir]; });
  return o; }
/* Pesi: il previsto sotto il campo cambiato dal cliente */
function prevCellaHtml(r, c){ if(!r || !r.prev || typeof r.prev!=='object' || !(c in r.prev) || sostDi(r)) return '';
  const v=prevNorm(c, r.prev[c]); if(v===prevNorm(c, r[c])) return '';
  return `<div class="muted prev-val" style="font-size:10px;line-height:1.2;margin-top:1px" title="${esc(t('Previsto da te; il cliente ha scritto il valore sopra'))}">${v==null? '–' : c==='peso'? prevKg(v) : nf(v,0)}</div>`; }
/* Pesi: la riga segnata fatta dal cliente */
function fattoPillHtml(r){ return (r && r.fatto)? ` <span class="pill" style="padding:0 6px;font-size:10px;white-space:nowrap;border-color:var(--ok);color:var(--ok)" title="${esc(t('Segnato fatto dal cliente sul telefono'))}">✓ ${t('fatto')}</span>` : ''; }
/* il telefono collegato manda il segno «fatto»: solo allora «Salva nello Storico» chiede degli esercizi non segnati */
function fattoAttivo(){ if(schedaMode!=='settimanale') return false; let p=null; try{ p=(typeof telProf==='function')? telProf() : null; }catch(e){ p=null; }
  return !!(p && telCollegato(p) && p.fattoRighe); }
function righeConEsercizio(rows){ return (rows||[]).filter(r=>r && String(r.esercizio||'').trim()); }
function righeNonSegnate(rows){ return righeConEsercizio(rows).filter(r=>!r.fatto); }
/* quanti esercizi diversi (per giorno): i ＋set sono righe dello stesso esercizio */
function contaEsercizi(rows){ return new Set((rows||[]).map(r=>r.giorno+'|'+r.esercizio)).size; }
/* «esercizio (giorno)», una volta per esercizio e giorno (i ＋set sono righe dello stesso esercizio) */
function nomiRighe(rows, quanti){ const per=new Map();
  (rows||[]).forEach(r=>{ const k=r.giorno+'|'+r.esercizio, x=per.get(k); if(x) x.n++; else per.set(k, {r:r, n:1}); });
  const nomi=[...per.values()].map(x=>exName(x.r.esercizio)+' ('+giornoNome(x.r.giorno)+(x.n>1? ', '+x.n+' '+t('set') : '')+')');
  return nomi.slice(0, quanti).map(esc).join(', ')+(nomi.length>quanti? ' '+t('e altri')+' '+(nomi.length-quanti) : ''); }
/* «Salva nello Storico»: il riquadro degli esercizi non segnati, con la casella */
function nonSegnatiSalvaHtml(rows){
  if(!fattoAttivo()) return '';
  const tutte=righeConEsercizio(rows), ns=righeNonSegnate(tutte); if(!ns.length) return '';
  const n=contaEsercizi(ns), tit=ns.length===tutte.length? t('Il cliente non ha segnato nessun esercizio sul telefono.')
    : n+' '+t(n===1? 'esercizio non segnato dal cliente sul telefono:' : 'esercizi non segnati dal cliente sul telefono:')+' '+nomiRighe(ns, 8)+'.';
  return `<div class="callout callout--info" id="m-nonsegnati-box" style="margin:8px 0 0;padding:8px 11px;font-size:12.5px"><div>${tit} ${t('Restano fuori dallo Storico, e quindi da carico, massimali e record.')}
    <label class="optchk" style="display:flex;align-items:center;gap:8px;cursor:pointer;margin-top:6px"><input type="checkbox" id="m-nonsegnati" style="width:auto;flex:0 0 auto"> <span>${t('Salvali lo stesso, come previsti')}</span></label></div></div>`;
}
/* la riga lasciata fuori, col previsto del personal (per lo Storico: «fatti 18 di 20») */
function saltatoDi(r, code, seduta, set){ const p=previstoDi(r);
  const o={scheda:+code||0, giorno:String(r.giorno||''), esercizio:String(r.esercizio||''), seduta:+seduta||1, serie:p.serie, rip:p.rip, peso:p.peso, rir:p.rir, set:set||''};
  if(r.test) o.test=true;
  return o; }
/* dopo «Salva nello Storico»: la settimana nuova parte senza previsti né segni */
function fattoChiudi(rows){ (rows||[]).forEach(r=>{ if(r && typeof r==='object'){ delete r.prev; delete r.fatto; } }); }
/* Storico: il previsto sotto l'esercizio (solo se diverso dal fatto) */
function previstoStoricoHtml(r){ const d=r && r.previsto; if(!d || typeof d!=='object' || !Object.keys(d).length) return '';
  const o=Object.assign({serie:r.serie, rip:r.rip, peso:r.peso, rir:prevNorm('rir', r.rir)}, d);
  return `<div class="muted prev-val" style="font-size:11.5px;line-height:1.35;margin-top:3px;white-space:normal" title="${esc(t('Scritto da te nella scheda; il cliente ha fatto i valori della riga'))}">${t('previsto')} ${previstoTesto(o)}</div>`; }
/* Storico: fatti e non segnati della settimana */
function saltatiStoricoHtml(code){
  const sa=(DOC.storico_saltati||[]).filter(x=>x && (+x.scheda)===(+code)); if(!sa.length) return '';
  const fatti=(DOC.storico||[]).filter(r=>(+r.scheda)===(+code)).length;
  return `<tr><td colspan="12" class="l muted" style="font-size:12px;white-space:normal" title="${esc(t('Righe della scheda: ogni ＋set conta a parte'))}">${t('Fatti')} ${fatti} ${t('di')} ${fatti+sa.length} · ${t('non segnati dal cliente:')} ${nomiRighe(sa, 12)}</td></tr>`; }
