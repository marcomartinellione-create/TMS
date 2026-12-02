/* ════════════════ SOSTITUZIONE DELL'ESERCIZIO (B8, 02/12/2026) ════════════════
   Dall'elenco di Marco (idee da progetti simili, «B8»: «lo decide il coach se dare un esercizio sostitutivo o meno»);
   dove e come appare è deciso in Doc/coordinamento/PIANO_MIGLIORIE_UI.md (scheda B8).
   - PC, Pesi: sotto il nome dell'esercizio il pulsantino «⇄» apre la scelta delle ALTERNATIVE, in una sola finestra:
     in cima le suggerite (stesso muscolo principale; prima quelle dello stesso tipo e con l'attrezzo più simile),
     filtrate dalla palestra del set come la scelta dell'esercizio (06g, con la spunta per vederle tutte). Il coach ne
     spunta una o più; valgono per tutte le righe dello stesso esercizio nello stesso giorno (i set del «＋set»).
   - Telefono (Marco, 02/12: una pill nel sommario della riga, non un sesto pulsante): «⇄ Cambia» solo se ci sono
     alternative; il cliente sceglie quella che fa (o torna all'originale) e la scelta torna al PC con la scheda
     collegata, nel campo `sost` della riga.
   - «Salva nello Storico»: la riga va nello Storico come l'esercizio FATTO (esercizio = l'alternativa) con
     `alPosto` = quello della scheda; poi la riga torna com'era quando è arrivata la sostituzione (`piano`) e `sost`
     si toglie, anche sul telefono.
   - Calcoli: niente di nuovo (da confermare con Marco). L'esercizio fatto conta per sé (1RM, record, TL,
     Progressioni, massimale della %); quello della scheda riparte dall'ultima volta in cui è stato fatto davvero,
     perché quella settimana nello Storico non ha righe sue.
   Dati grezzi: si salvano solo le alternative (scritte dal coach, `alt` nella riga della scheda), l'esercizio scelto
   dal cliente (`sost`), i valori della riga prima della sostituzione (`piano`, scritti dal coach o dal cliente) e,
   nello Storico, `alPosto`. I suggerimenti si calcolano ogni volta e non si salvano.
   KG E RIPETIZIONI DELL'ALTERNATIVA (Marco, 02/12/2026, dopo la prova della v1.1.51: «vorrei che nel PC io possa impostare
   pesi e rep, dato che esercizi diversi hanno carichi diversi»): nella finestra «⇄» il coach può scrivere, per ogni
   alternativa, kg e ripetizioni (facoltativi). Ogni voce di `alt` è il nome (stringa, come prima: le schede di prima si
   leggono così come sono) oppure {n, kg, rip} quando il coach ha scritto dei valori. I valori stanno nella RIGA, quindi
   sono uno per set: con il «＋set» (set diversi fra loro, per esempio una piramide) ogni set ha i suoi, e l'alternativa
   tiene la stessa forma della scheda. Al telefono i nomi viaggiano come prima (extra.alt: stringhe, che il telefono
   1.15.0 sa leggere) e i valori a parte (extra.altv = {uid: {nome: {kg, rip}}}), che un telefono più vecchio ignora.
   L'ALTERNATIVA COMPLETA (Marco, 02/12/2026 sera: «io intendevo proprio un esercizio alternativo, quindi il suo tempo, serie,
   recupero, RIR … deve essere completamente customizzabile come il principale»): per ogni alternativa e per ogni set il coach
   scrive gli stessi campi della riga dei Pesi, tutti facoltativi: serie, ripetizioni, kg, RIR, recupero (rest, «m:ss») e
   note. La voce di `alt` diventa {n, serie, rip, kg, rir, rest, note} coi soli campi scritti (il nome da solo se non ce n'è
   nessuno); al telefono vanno in extra.altv[uid][nome] (scheda da file: altv nella riga). Sul telefono, scelta
   l'alternativa: serie, ripetizioni e recupero vuoti restano quelli della riga, kg vuoti partono dall'ultima volta che l'ha
   fatta, RIR vuoto si svuota, note vuote lasciano quelle che ci sono. ── */
const SOST_MAX=12, SOST_SUGG=8;
/* famiglie di attrezzi «simili» (attrezzatura del catalogo): un'alternativa con l'attrezzo della stessa famiglia viene prima */
const SOST_FAMIGLIA={'bilanciere':'liberi', 'bilanciere ez':'liberi', 'manubri':'liberi', 'kettlebell':'liberi', 'macchina':'macchine', 'cavi':'macchine',
  'peso corporeo':'corpo', 'bande elastiche':'corpo', 'fitball':'corpo', 'palla medica':'corpo'};
/* il nome di una voce di `alt` (stringa o {n, kg, rip}) */
function altNome(x){ return String((x && typeof x==='object')? (x.n==null? '' : x.n) : (x==null? '' : x)).trim(); }
/* i campi dell'alternativa scritti dal coach, puliti: serie da 1 a 50, ripetizioni da 1 a 200, kg da 0 a 1000 (0 = senza
   zavorra, per il corpo libero), RIR da 0 a 10 (a mezzi), recupero come nella colonna Rest («1:30», «90», «1m30s»), note
   fino a 200 caratteri; vuoto o non valido = null */
function altNum(v, lo, hi, passo){ if(v==null || v==='' || typeof v==='boolean') return null; const x=Math.round(+v/passo)*passo; return (isFinite(x) && x>=lo && x<=hi)? Math.round(x*100)/100 : null; }
function altSerie(v){ return altNum(v, 1, 50, 1); }
function altKg(v){ if(v==null || v==='' || typeof v==='boolean') return null; const x=+v; return (isFinite(x) && x>=0 && x<=1000)? Math.round(x*100)/100 : null; }
function altRip(v){ return altNum(v, 1, 200, 1); }
function altRir(v){ return altNum(v, 0, 10, 0.5); }
function altRest(v){ const s=String(v==null? '' : v).trim(); return (s.length<=8 && /^(\d{1,4}|\d{1,2}:[0-5]\d|(\d{1,2}\s*m)?\s*(\d{1,2}\s*s)?)$/i.test(s) && /\d/.test(s))? s : null; }
function altNota(v){ const s=String(v==null? '' : v).replace(/\s+/g,' ').trim().slice(0, 200); return s || null; }
const ALT_CAMPI={serie:altSerie, rip:altRip, kg:altKg, rir:altRir, rest:altRest, note:altNota};
/* i soli campi scritti, puliti, da un oggetto qualsiasi ({kg:'24', rip:'', …}); null se non ce n'è nessuno */
function altPulisci(x){ if(!x || typeof x!=='object') return null; const o={};
  Object.keys(ALT_CAMPI).forEach(k=>{ const v=ALT_CAMPI[k](x[k]); if(v!=null) o[k]=v; });
  return Object.keys(o).length? o : null; }
/* la voce da salvare: il nome da solo se non ci sono valori (come prima), altrimenti {n, …} coi soli campi scritti.
   altVoce(n, {serie, rip, kg, rir, rest, note}); altVoce(n, kg, rip) resta come prima */
function altVoce(n, v, rip){ const p=altPulisci((v && typeof v==='object')? v : {kg:v, rip:rip}); return p? Object.assign({n:n}, p) : n; }
/* le alternative scritte dal coach per la riga, pulite: nomi unici, non vuoti, diversi dall'esercizio */
function altDi(r){ if(!r || !Array.isArray(r.alt)) return [];
  const io=String(r.esercizio||'').trim(), o=[];
  r.alt.forEach(x=>{ const n=altNome(x); if(n && n!==io && o.indexOf(n)<0 && o.length<SOST_MAX) o.push(n); });
  return o; }
/* i campi scritti dal coach per l'alternativa `nome` in questa riga: {serie, rip, kg, rir, rest, note} coi soli campi
   scritti, o null */
function altVal(r, nome){ if(!r || !Array.isArray(r.alt)) return null;
  const x=r.alt.find(a=>a && typeof a==='object' && altNome(a)===nome); return x? altPulisci(x) : null; }
/* i valori di tutte le alternative della riga, per il telefono: {nome: {…}} coi soli campi scritti, o null */
function altValori(r){ const o={};
  altDi(r).forEach(n=>{ const v=altVal(r, n); if(v) o[n]=v; });
  return Object.keys(o).length? o : null; }
/* le voci pulite della riga (copia), per il «＋set»: stessi nomi e stessi valori */
function altCopia(r){ return altDi(r).map(n=>altVoce(n, altVal(r, n)||{})); }
/* in una riga: «3 × 10 × 24 kg · RIR 2 · rest 1:30 · presa stretta»; senza le serie come prima: «24 kg × 10», «× 10» */
function altValTesto(v){ if(!v) return ''; const c=k=>v[k]!=null && v[k]!=='';
  const s=c('serie') && c('rip')? v.serie+' × '+v.rip+(c('kg')? ' × '+palKg(v.kg)+' kg' : '') :
    [c('serie')? v.serie+' '+t('serie') : '', (c('kg')? palKg(v.kg)+' kg' : '')+(c('rip')? (c('kg')? ' × ' : '× ')+v.rip : '')].filter(Boolean).join(' · ');
  return [s, c('rir')? 'RIR '+nf(v.rir, v.rir%1? 1 : 0) : '', c('rest')? 'rest '+v.rest : '', c('note')? v.note : ''].filter(Boolean).join(' · '); }
/* l'esercizio che il cliente fa al posto di quello della scheda ('' = nessuna sostituzione) */
function sostDi(r){ const s=String((r && r.sost)||'').trim(); return (s && s!==String((r && r.esercizio)||'').trim())? s : ''; }
/* la riga come è stata fatta: con la sostituzione, l'esercizio è quello scelto dal cliente (calcoli e Storico) */
function rigaFatta(r){ const s=sostDi(r); return s? Object.assign({}, r, {esercizio:s}) : r; }
/* le sedute della settimana (S1, S2… di sedutaMap) con le sostituzioni: l'esercizio della scheda tiene la numerazione dei
   suoi giorni anche dove è stato cambiato (la panca del Giorno 2 resta la seconda seduta, e la settimana dopo si confronta
   con la seconda), l'alternativa conta i giorni in cui è stata fatta insieme a quelli in cui è in scheda.
   Si legge con rowSeduta(mappa, rigaFatta(r)). */
function sedutaMapFatta(rows){ rows=rows||[]; return sedutaMap(rows.concat(rows.filter(r=>r && sostDi(r)).map(rigaFatta))); }
/* le righe dello stesso esercizio nello stesso giorno (le alternative valgono per tutto il blocco) */
function altBlocco(rows, i){ const r=rows[i]; if(!r || !r.esercizio) return [];
  const o=[]; rows.forEach((x,j)=>{ if(x && x.giorno===r.giorno && x.esercizio===r.esercizio) o.push(j); }); return o; }
/* i nomi di tutte le alternative della scheda (per i video, «l'ultima volta» e gli attrezzi che vanno al telefono) */
function altNomiScheda(rows){ const o=[]; (rows||[]).forEach(r=>altDi(r).forEach(n=>{ if(o.indexOf(n)<0) o.push(n); })); return o; }
/* i video delle alternative, come collectSchedaVideos (13-report.js) */
function collectAltVideos(){ const seen={}, out=[];
  altNomiScheda((DOC.scheda && DOC.scheda.settimanale)||[]).forEach(n=>{ const file=videoOf(n); if(file && !seen[file]){ seen[file]=1; out.push({file:file, nome:n}); } });
  return out; }

/* ── la sostituzione arrivata dal telefono (telApplica, 15c-telefono.js). n = la riga nuova (già con i campi uniti),
      prev = la riga del PC prima di unire. La prima volta che arriva si tiene il piano della riga di prima, così
      dopo «Salva nello Storico» la scheda torna come il coach l'aveva scritta; tornando all'originale si toglie. ── */
function sostApplica(n, prev, sost){
  sost=String(sost==null?'':sost).trim();
  /* esercizio cambiato dal telefono (matita): le alternative erano di quello di prima */
  if(prev && prev.esercizio && prev.esercizio!==n.esercizio){ delete n.alt; delete n.piano; }
  if(!sost || sost===String(n.esercizio||'').trim()){ delete n.sost; delete n.piano; return; }
  if(!n.piano && prev && prev.uid && !sostDi(prev)) n.piano={serie:prev.serie, rip:prev.rip, peso:prev.peso, rir:prev.rir, rest:prev.rest, note:prev.note};
  n.sost=sost; }
/* dopo «Salva nello Storico»: le righe sostituite tornano com'erano (il piano) e la sostituzione si toglie. Quante erano. */
function sostChiudi(rows){ let k=0;
  (rows||[]).forEach(r=>{ if(!r || typeof r!=='object') return;
    if(sostDi(r)){ k++; const p=r.piano; if(p && typeof p==='object') ['serie','rip','peso','rir','rest','note'].forEach(c=>{ if(c in p) r[c]=p[c]; }); }
    delete r.sost; delete r.piano; });
  return k; }

/* ── le alternative suggerite: stesso muscolo principale (nel catalogo ognuno ne ha uno), niente cardio né stretching;
      prima quelle dello stesso tipo (multiarticolare, isolamento), con lo stesso attrezzo o della stessa famiglia, coi
      secondari in comune, poi i preferiti. Ogni voce dice perché (muscolo e attrezzo): niente punteggi nascosti. ── */
function sostTipo(e){ return String((e && e.tipo)||'').split(/[\s/]/)[0].toLowerCase(); }
function sostAttr(e){ return String((e && e.attrezzatura)||'').toLowerCase().trim(); }
function sostOk(e){ return !!e && !!e.nome && !isCardio(e) && !isStretching(e); }
function altSuggerite(nome, pal){
  const e0=esLookup(nome); if(!e0) return [];
  const prim=new Set((e0.muscoli_primari||[]).map(normMuscolo).filter(Boolean)), sec0=new Set((e0.muscoli_secondari||[]).map(normMuscolo).filter(Boolean));
  const gr0=String(e0.macro||e0.gruppo||''), t0=sostTipo(e0), a0=sostAttr(e0);
  const lista=(DOC.esercizi||[]).filter(e=>sostOk(e) && e.nome!==e0.nome && (!pal || palestraHa(pal, e)) &&
    (prim.size? (e.muscoli_primari||[]).some(m=>prim.has(normMuscolo(m))) : String(e.macro||e.gruppo||'')===gr0));
  const punti=e=>{ const a=sostAttr(e), sec=(e.muscoli_secondari||[]).map(normMuscolo).filter(Boolean);
    const un=new Set(sec.concat([...sec0])).size, com=sec.filter(m=>sec0.has(m)).length;
    return (t0 && sostTipo(e)===t0? 4 : 0) + (a && a===a0? 2 : (SOST_FAMIGLIA[a] && SOST_FAMIGLIA[a]===SOST_FAMIGLIA[a0]? 1 : 0)) + (un? com/un : 0) + (e.fav? 0.5 : 0); };
  return lista.map(e=>({e, p:punti(e)})).sort((x,y)=>(y.p-x.p) || String(x.e.nome).localeCompare(String(y.e.nome))).slice(0, SOST_SUGG).map(x=>x.e); }
/* perché è suggerita, in una riga: muscolo principale e attrezzo */
function altPerche(e){ return [(e.muscoli_primari||[]).map(m=>t(capitalizza(normMuscolo(m)))).join(', '), e.attrezzatura? t(capitalizza(String(e.attrezzatura))) : ''].filter(Boolean).join(' · '); }

/* ── la finestra «⇄» dei Pesi: una sola (R3), stile della scelta dell'esercizio (12-esercizi.js) ── */
function altModal(i){
  const rows=schedaRows(), r=rows[i]; if(!r || !r.esercizio) return;
  const nome=r.esercizio, blocco=altBlocco(rows, i), scelte=altDi(r), multi=blocco.length>1;
  /* i campi per alternativa, uno per set del blocco (come scritti: testo) */
  const val={}, valDi=n=>val[n]||(val[n]=blocco.map(j=>{ const v=altVal(rows[j], n)||{}, o={}; Object.keys(ALT_CAMPI).forEach(k=>{ o[k]=v[k]!=null? String(v[k]) : ''; }); return o; }));
  scelte.forEach(valDi);
  /* la palestra del set aperto, come in pickExercise: una palestra con tutti gli attrezzi non filtra niente */
  const p0=palestraDi(), pal=(p0 && Array.isArray(p0.attrezzi) && !palestraCompleta(p0))? p0 : null; let soloPal=!!pal;
  const ok=e=>sostOk(e) && e.nome!==nome && (!soloPal || palestraHa(pal, e));
  const itemHtml=(e, perche)=>{ const sel=scelte.indexOf(e.nome)>=0;
    return '<div class="exp-it'+(sel?' sel':'')+'" data-alt-nome="'+esc(e.nome)+'" role="checkbox" aria-checked="'+(sel?'true':'false')+'">'+
      '<span style="flex:1">'+(sel?ico('check','p ok')+' ':'')+esc(exName(e.nome))+(perche?' <span class="muted">· '+esc(perche)+'</span>' : (e.target?' <span class="muted">· '+esc(e.target)+'</span>':''))+'</span></div>'; };
  /* le scelte, in cima e sempre in vista: ognuna coi campi della riga dei Pesi (tutti facoltativi), una fila per set del
     blocco; il segnaposto dei campi che restano come la riga è il valore della riga */
  const sceltaHtml=n=>{ const e=esLookup(n)||{nome:n}, passo=saltoMinimo(n)||0.5;
    const campo=(k, v, tipo, attr, ph, tit, lar)=>'<input class="cell-in" type="'+tipo+'" '+attr+' data-alt-c="'+k+'" value="'+esc(v[k])+'" placeholder="'+esc(ph)+'" title="'+esc(tit)+'" style="width:'+lar+'px;min-width:0">';
    return '<div class="exp-it sel" data-alt-nome="'+esc(n)+'" data-alt-scelta="1" role="checkbox" aria-checked="true" style="flex-wrap:wrap;row-gap:4px">'+
      '<span style="flex:1;min-width:170px">'+ico('check','p ok')+' '+esc(exName(n))+(e.target?' <span class="muted">· '+esc(e.target)+'</span>':'')+'</span>'+
      '<span class="alt-val" style="display:flex;flex-direction:column;gap:4px;width:100%;cursor:default">'+valDi(n).map((v,k)=>{ const rg=rows[blocco[k]]||{};
        return '<span data-alt-set="'+k+'" style="display:flex;flex-wrap:wrap;gap:4px;align-items:center">'+(multi? '<span class="muted" style="min-width:40px">'+t('set')+' '+(k+1)+'</span>' : '')+
          campo('serie', v, 'number', 'min="1" step="1"', rg.serie? String(rg.serie) : t('Serie'), t('serie con questa alternativa: vuoto = quelle della riga'), 46)+
          '<span class="muted">×</span>'+
          campo('rip', v, 'number', 'min="1" step="1"', rg.rip? String(rg.rip) : t('rip.'), t('ripetizioni con questa alternativa: vuoto = quelle della riga'), 50)+
          '<span class="muted">×</span>'+
          campo('kg', v, 'number', 'min="0" step="'+passo+'"', 'kg', t('kg per il cliente con questa alternativa: vuoto = parte dall’ultima volta che l’ha fatta'), 62)+
          campo('rir', v, 'number', 'min="0" max="10" step="0.5"', 'RIR', t('RIR con questa alternativa: vuoto = lo scrive il cliente'), 58)+
          campo('rest', v, 'text', 'maxlength="8"', rg.rest? String(rg.rest) : 'm:ss', t('recupero con questa alternativa (m:ss): vuoto = quello della riga'), 56)+
          campo('note', v, 'text', 'maxlength="200"', t('Note'), t('note per il cliente con questa alternativa: vuote = quelle della riga'), 150)+'</span>'; }).join('')+
      '</span></div>'; };
  const righe=q=>{ q=String(q||'').trim();
    const tutti=(DOC.esercizi||[]).filter(ok);
    const testa=scelte.length? '<div class="exp-grp">'+t('Scelte')+'</div>'+scelte.map(sceltaHtml).join('') : '';
    if(q){ const l=tutti.filter(e=>exMatch(e,q));
      if(!l.length){ const fuori=soloPal && (DOC.esercizi||[]).some(e=>sostOk(e) && e.nome!==nome && exMatch(e,q));
        return testa+'<div class="muted" style="padding:16px;text-align:center">'+t('Nessun esercizio per «')+esc(q)+'».'+(fuori? ' '+t('Ce ne sono con attrezzi che questa palestra non ha: togli la spunta qui sopra per vederli.') : '')+'</div>'; }
      return testa+expCatalogo(l, e=>itemHtml(e)); }
    const sugg=altSuggerite(nome, soloPal? pal : null).filter(e=>scelte.indexOf(e.nome)<0);
    return testa+'<div class="exp-grp">'+t('Suggerite')+'</div>'+(sugg.length? sugg.map(e=>itemHtml(e, altPerche(e))).join('') : '<div class="muted" style="padding:8px 12px">'+t('Nessun altro esercizio del catalogo con lo stesso muscolo principale: cerca qui sopra.')+'</div>')+
      expCatalogo(tutti, e=>itemHtml(e)); };
  const conta=()=>scelte.length? scelte.length+' '+(scelte.length===1? t('scelta') : t('scelte')) : t('nessuna alternativa');
  modal('<h3>'+t('Alternative a')+' «'+esc(exName(nome))+'»</h3>'+
    '<div class="muted" style="font-size:12.5px;margin-bottom:8px">'+t('Gli esercizi che il cliente può fare <b>al posto di questo</b>, per esempio se l’attrezzo è occupato: sul telefono la riga ha «⇄ Cambia» solo se ce ne sono, e quello che sceglie va nello Storico come esercizio fatto. Valgono per tutte le righe di questo esercizio nel giorno.')+' '+
      t('In cima le <b>suggerite</b>: stesso muscolo principale, prima quelle dello stesso tipo e con l’attrezzo più simile.')+' '+
      t('Ogni alternativa scelta si scrive <b>come una riga dei Pesi</b>: serie, ripetizioni, kg, RIR, recupero e note, tutti facoltativi. Il cliente parte da quelli; vuoti, serie, ripetizioni, recupero e note restano quelli della riga, il peso parte dall’ultima volta che l’ha fatta e il RIR lo scrive lui.')+
      (multi? ' '+t('Questo esercizio ha più set nel giorno: un valore per set.') : '')+'</div>'+
    '<div class="field" style="margin:6px 0"><input id="alt-q" placeholder="'+t('cerca per nome, muscolo, gruppo…')+'" autocomplete="off" style="width:100%"></div>'+
    (pal? '<label class="optchk exp-pal"><input type="checkbox" id="alt-pal" checked> <span>'+t('Solo gli esercizi che si fanno con gli attrezzi di')+' <b>'+esc(pal.nome||t('questa palestra'))+'</b></span></label>' : '')+
    '<div id="alt-list" style="max-height:52vh;overflow:auto;border:1px solid var(--border);border-radius:var(--r-sm);background:var(--paper-2)">'+righe('')+'</div>'+
    '<div class="modal__actions"><span class="muted" id="alt-n" style="margin-right:auto;align-self:center">'+conta()+'</span>'+
      '<button class="btn" onclick="closeModal()">'+t('Annulla')+'</button><button class="btn btn--ember" id="alt-ok">'+t('Salva')+'</button></div>');
  const m=document.getElementById('modal'); if(m) m.style.maxWidth='760px';
  const q=document.getElementById('alt-q'), listEl=document.getElementById('alt-list');
  const ridisegna=()=>{ const y=listEl.scrollTop; listEl.innerHTML=righe(q.value); listEl.scrollTop=y; bind(); const n=document.getElementById('alt-n'); if(n) n.textContent=conta(); };
  function bind(){
    /* un clic sul nome spunta o toglie; i campi dei valori no */
    listEl.querySelectorAll('[data-alt-nome]').forEach(b=>b.onclick=ev=>{ if(ev && ev.target && ev.target.closest && ev.target.closest('.alt-val')) return;
      const n=b.dataset.altNome, k=scelte.indexOf(n);
      if(k>=0) scelte.splice(k,1); else if(scelte.length<SOST_MAX){ scelte.push(n); valDi(n); } else { avviso(t('Al massimo')+' '+SOST_MAX+' '+t('alternative per esercizio.')); return; }
      ridisegna(); });
    /* i valori si tengono mentre si scrive (senza ridisegnare: il campo non perde il punto di scrittura); i kg, uscendo
       dal campo, vanno al caricabile più vicino con l'attrezzatura della palestra, come nei Pesi (B6) */
    listEl.querySelectorAll('[data-alt-c]').forEach(inp=>{ const n=inp.closest('[data-alt-nome]').dataset.altNome, c=inp.dataset.altC, k=+inp.closest('[data-alt-set]').dataset.altSet;
      inp.oninput=()=>{ valDi(n)[k][c]=inp.value; };
      if(c==='kg') inp.onchange=()=>{ const x=kgCaricabile(n, inp.value); if(x!=null && Math.abs(x-(+inp.value))>0.001){ inp.value=String(x); valDi(n)[k].kg=inp.value; } }; }); }
  bind();
  q.oninput=ridisegna;   /* solo la lista: la casella non si ricrea */
  { const pc=document.getElementById('alt-pal'); if(pc) pc.onchange=()=>{ soloPal=pc.checked; ridisegna(); }; }
  /* ogni set del blocco ha le sue voci: stessi nomi, i suoi kg e ripetizioni (il nome da solo se non ne ha) */
  document.getElementById('alt-ok').onclick=()=>{ const rr=schedaRows();
    blocco.forEach((j,k)=>{ const x=rr[j]; if(!x || x.esercizio!==nome) return;
      if(scelte.length) x.alt=scelte.map(n=>altVoce(n, valDi(n)[k]||{})); else delete x.alt; });
    persist('scheda'); closeModal(); renderAllenamento(); };
  setTimeout(()=>{ try{ q.focus(); }catch(e){} },0);
}
/* nella cella dell'esercizio dei Pesi: il pulsantino «⇄» (prima riga del blocco) e, se il cliente l'ha cambiato, la pill */
function altCellaHTML(r, i, primo){
  const n=altDi(r).length, s=sostDi(r);
  const btn=primo? `<button class="btn btn--sm no-print" data-alt="${i}" title="${esc(n? t('Alternative per il cliente:')+' '+altDi(r).map(a=>exName(a)+(altVal(r,a)? ' ('+altValTesto(altVal(r,a))+')' : '')).join(', ') :t('Dai al cliente delle alternative a questo esercizio: sul telefono potrà cambiarlo solo con una di queste'))}"${n?' style="color:var(--ember-2);border-color:var(--ember-2)"':''}>⇄${n?' '+n:''}</button>` : '';
  const pill=s? `<span class="pill" style="font-size:9.5px;padding:1px 7px;white-space:nowrap" title="${esc(t('Questa settimana il cliente fa')+' '+exName(s)+' '+t('al posto di')+' '+exName(r.esercizio)+'. '+t('Nello Storico si salva quello fatto; dopo il salvataggio la riga torna com’era.'))}">⇄ ${t('sostituito con')} ${esc(exName(s))}</span>` : '';
  return btn+pill; }
/* nello Storico: la pill della riga fatta al posto di un altro esercizio */
function alPostoPill(r){ const a=String((r && r.alPosto)||'').trim(); if(!a) return '';
  return ` <span class="pill" style="padding:0 6px;font-size:10px;white-space:nowrap" title="${esc(t('Il cliente ha fatto questo esercizio al posto di quello della scheda.'))}">⇄ ${t('al posto di')} ${esc(exName(a))}</span>`; }
