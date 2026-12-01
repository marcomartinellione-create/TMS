/* ════════════════ STATO DEL CARICO E SETTIMANA DI SCARICO (A3, 30/11/2026) ════════════════
   Dall'elenco di Marco (idee da progetti simili, «A3»); dove e come appare è deciso in
   Doc/coordinamento/PIANO_MIGLIORIE_UI.md.
   - Riquadro «Stato del carico» in cima al pannello laterale dei Pesi: è la CASA dell'informazione.
     ACWR, monotonia (se il profilo usa il Session-RPE), settimane di allenamento di fila senza scarico,
     ultimo scarico segnato, verdetto con le ragioni: nessuno scarico necessario / valuta uno scarico /
     scarico consigliato. L'HRV entrerà dopo C13.
   - «Prepara la settimana di scarico» apre la finestra di Progressioni (06d) con la regola «Scarico» per
     tutti: nessuna finestra nuova.
   - Prima di cambiare la scheda se ne mette da parte una copia (DOC.scheda.scarico: è la scheda scritta dal
     personal, viaggia col Training Set). «Salva nello Storico» con la casella «settimana di scarico» segna
     la settimana (campo `scarico` delle righe dello Storico) e rimette la scheda di prima; «Togli lo scarico»
     la rimette subito.
   - Altrove solo rimandi: avviso nella striscia dei Pesi solo con «scarico consigliato», motivo nel semaforo
     del Profilo, fascia chiara sulle settimane segnate nei grafici TL e ACWR dei Progressi, pill «settimana
     di scarico» sul telefono.
   Soglie (valori di partenza, da confermare con Marco):
     segnale forte   ACWR > 1,5 (Gabbett 2016; la stessa soglia del semaforo e del pallino del carico)
     segnali medi    ACWR fra 1,3 e 1,5 · monotonia > 2 (Foster 1998) · 6 o più settimane di fila senza scarico
                     né pausa (Rogerson 2024: scarico ogni 5,6 ± 2,3 settimane)
     verdetto        consigliato = un segnale forte o due medi · valuta = un segnale medio · altrimenti nessuno
   Dati grezzi: il verdetto si ricalcola a ogni vista e non si salva. Si salvano solo le scelte del personal:
   il segno sulla settimana e la copia della sua scheda. */
const SCAR_ACWR_ALTO=1.5, SCAR_ACWR_MEDIO=1.3, SCAR_ACWR_BASSO=0.8, SCAR_MONO=2, SCAR_FILA=6;

/* settimane segnate «di scarico» nello Storico */
function scaricoSettimane(){ const s=new Set(); (DOC.storico||[]).forEach(r=>{ if(r && r.scarico) s.add(+r.scheda||0); }); return s; }

/* settimane di allenamento di fila che finiscono con l'ultima salvata, senza uno scarico segnato né una
   settimana senza allenamento in mezzo (funzione pura). ag: settimane in ordine [{scheda}]; segnate: Set.
   Con un ritmo di registrazione non settimanale (ogni due settimane, al mese) i buchi non sono pause: si
   contano le settimane di calendario dall'ultimo scarico segnato, se c'è.
   Torna {fila, ultimo, da, motivo}: motivo = 'scarico' | 'pausa' | 'inizio' | 'calendario'. */
function scaricoFila(ag, segnate){
  segnate=segnate||new Set();
  if(!ag || !ag.length) return {fila:null, ultimo:null, da:null, motivo:''};
  const L=ag[ag.length-1].scheda;
  const ultimo=[...segnate].filter(c=>c && c<=L).sort((a,b)=>b-a)[0]||null;
  if(segnate.has(L)) return {fila:0, ultimo:L, da:null, motivo:'scarico'};
  if(!ritmoSettimanale(ag)) return {fila:ultimo? settimaneFra(ultimo, L) : null, ultimo, da:null, motivo:'calendario'};
  let i=ag.length-1;
  while(i>0 && !segnate.has(ag[i-1].scheda) && settimaneFra(ag[i-1].scheda, ag[i].scheda)===1) i--;
  return {fila:ag.length-i, ultimo, da:ag[i].scheda, motivo:i===0? 'inizio' : segnate.has(ag[i-1].scheda)? 'scarico' : 'pausa'};
}

/* verdetto (funzione pura): {acwr, mono, fila} → {livello, ragioni:[{chi, forza:'forte'|'medio'|'info'}]} */
function scaricoVerdetto(x){
  x=x||{}; const rg=[];
  if(x.acwr!=null && x.acwr>SCAR_ACWR_ALTO) rg.push({chi:'acwr', forza:'forte'});
  else if(x.acwr!=null && x.acwr>SCAR_ACWR_MEDIO) rg.push({chi:'acwr', forza:'medio'});
  else if(x.acwr!=null && x.acwr<SCAR_ACWR_BASSO) rg.push({chi:'acwr-basso', forza:'info'});
  if(x.mono!=null && x.mono>SCAR_MONO) rg.push({chi:'mono', forza:'medio'});
  if(x.fila!=null && x.fila>=SCAR_FILA) rg.push({chi:'fila', forza:'medio'});
  const forti=rg.filter(r=>r.forza==='forte').length, medi=rg.filter(r=>r.forza==='medio').length;
  return {livello:(forti || medi>=2)? 'consigliato' : medi? 'valuta' : 'no', ragioni:rg};
}

/* stato del carico del profilo in DOC (anche nel semaforo del Profilo, con DOC scambiato): null senza settimane */
function statoCarico(){
  const ag=schedeAggr(); if(!ag.length) return null;
  const L=ag[ag.length-1].scheda, cron=caricoCronico(ag), acwr=cron[cron.length-1].acwr;
  let mono=null;
  if(useRpeActive()){ const rpw=rpeByWeek(), f=fosterWeek(rpw[L] && rpw[L].day); if(f.load>0) mono=f.monotony; }
  const fl=scaricoFila(ag, scaricoSettimane()), v=scaricoVerdetto({acwr, mono, fila:fl.fila});
  return Object.assign({settimana:L, acwr, mono, rpe:useRpeActive(), fa:settimaneFa(L)}, fl, v);
}
/* il verdetto vale «adesso» solo se l'ultima settimana salvata è recente (questa o la scorsa) */
function scaricoRecente(s){ return !!s && s.fa!=null && s.fa<=1; }

/* ── la copia della scheda di prima ── */
function scaricoAttivoPer(modo){ const c=DOC.scheda && DOC.scheda.scarico; return !!(c && typeof c==='object' && c.modo===modo && Array.isArray(c.righe)); }
function scaricoAttivo(){ return scaricoAttivoPer(schedaMode); }
function scaricoMettiDaParte(){
  DOC.scheda.scarico={modo:schedaMode, righe:tsCopy(schedaRows()), quando:new Date().toISOString().slice(0,10)}; }
/* rimette la scheda di prima dello scarico; torna true se l'ha fatto */
function scaricoRipristina(){
  if(!scaricoAttivo()) return false;
  DOC.scheda[schedaMode]=tsCopy(DOC.scheda.scarico.righe); delete DOC.scheda.scarico; return true; }

/* ── testi ── */
const SCAR_NOME={no:'Nessuno scarico necessario', valuta:'Valuta uno scarico', consigliato:'Scarico consigliato'};
const SCAR_COL={no:'var(--ok)', valuta:'var(--warn)', consigliato:'var(--danger)'};
function scaricoRagione(r, s){
  switch(r.chi){
    case 'acwr': return 'ACWR '+nf(s.acwr,2)+' '+(r.forza==='forte'? t('sopra 1,5: il carico della settimana è molto più alto del solito.') : t('fra 1,3 e 1,5: il carico sale più in fretta del solito.'));
    case 'acwr-basso': return 'ACWR '+nf(s.acwr,2)+' '+t('sotto 0,8: il carico sta già calando (scarico o ripresa).');
    case 'mono': return t('Monotonia')+' '+nf(s.mono,2)+' '+t('sopra 2: giorni di allenamento tutti uguali, poco recupero alternato.');
    case 'fila': return s.fila+' '+t('settimane di fila senza scarico: di solito se ne fa uno ogni 4–8.');
  }
  return '';
}
/* le ragioni in una riga (avviso dei Pesi, semaforo del Profilo) */
function scaricoRagioniBrevi(s){
  return s.ragioni.filter(r=>r.forza!=='info').map(r=> r.chi==='acwr'? 'ACWR '+nf(s.acwr,2) : r.chi==='mono'? t('monotonia')+' '+nf(s.mono,2) : s.fila+' '+t('settimane di fila')).join(' · ');
}
function scaricoFilaTesto(s){
  if(s.fila==null) return t('nessuno scarico segnato');
  if(s.motivo==='calendario') return s.fila+' '+t('dall’ultimo scarico segnato');
  return String(s.fila);
}

/* ── il riquadro (pannello laterale dei Pesi). `s` = statoCarico() già calcolato ── */
function statoCaricoHTML(s){
  const att=scaricoAttivo();
  const tit=`<h4>${t('Stato del carico')}${s? ` <span class="muted">${t('settimana del')} ${esc(schedaLabel(s.settimana))}</span>` : ''}${spiegaBtn('stato-carico')}</h4>`;
  const attivo=att? `<div class="callout callout--info scar-attivo"><div>${t('Questa scheda è la <b>settimana di scarico</b>: dopo «Salva nello Storico» torna com’era prima.')}
      <div style="margin-top:6px"><button class="btn btn--sm" id="scar-togli">${t('Togli lo scarico')}</button></div></div></div>` : '';
  if(!s) return `<div class="lat" id="pesi-carico">${tit}${attivo}<div class="empty">${t('Si calcola dalle settimane salvate nello Storico: arriva dopo la prima.')}</div></div>`;
  const acwrCol=s.acwr==null? 'var(--ink-3)' : s.acwr>SCAR_ACWR_ALTO? 'var(--danger)' : (s.acwr>SCAR_ACWR_MEDIO || s.acwr<SCAR_ACWR_BASSO)? 'var(--warn)' : 'var(--ok)';
  const ragioni=s.ragioni.map(r=>scaricoRagione(r,s)).filter(Boolean);
  return `<div class="lat" id="pesi-carico">${tit}${attivo}
    <div class="scar-verdetto"><span class="scar-led" style="background:${SCAR_COL[s.livello]}"></span><b>${t(SCAR_NOME[s.livello])}</b></div>
    <div class="lat-num"><span>ACWR</span><b style="color:${acwrCol}">${s.acwr==null? '—' : nf(s.acwr,2)}</b></div>
    ${s.rpe? `<div class="lat-num"><span>${t('Monotonia')}</span><b style="color:${s.mono!=null && s.mono>SCAR_MONO? 'var(--warn)' : 'inherit'}">${s.mono==null? '—' : nf(s.mono,2)}</b></div>` : ''}
    <div class="lat-num"><span>${t('Settimane di fila senza scarico')}</span><b>${esc(scaricoFilaTesto(s))}</b></div>
    <div class="lat-num"><span>${t('Ultimo scarico segnato')}</span><span>${s.ultimo? esc(schedaLabel(s.ultimo)) : t('nessuno')}</span></div>
    ${ragioni.length? `<ul class="lat-istr">${ragioni.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>` : `<div class="lat-nota">${t('ACWR in zona e nessun altro segnale.')}</div>`}
    ${s.fa!=null && s.fa>=2? `<div class="lat-nota">${t('L’ultima settimana salvata è di')} ${s.fa} ${t('settimane fa: i numeri valgono per allora.')}</div>` : ''}
    ${att? '' : `<div style="margin-top:9px"><button class="btn btn--sm${s.livello==='consigliato'? ' btn--ember' : ''}" id="scar-prepara">${t('Prepara la settimana di scarico')}</button></div>`}
  </div>`;
}
/* avviso nella striscia dei Pesi: solo con «scarico consigliato», su dati recenti e se lo scarico non è già pronto */
function scaricoAvviso(s){
  if(scaricoAttivo() || !s || s.livello!=='consigliato' || !scaricoRecente(s)) return '';
  return `<div class="callout callout--ember no-print" id="scar-avviso">${ico('attenzione','avv')}<div><b>${t('Scarico consigliato')}</b> · ${esc(scaricoRagioniBrevi(s))}.
    <button class="btn btn--sm" id="scar-vai" style="margin-left:6px">${t('Stato del carico')} ${ico('avanti','p')}</button></div></div>`;
}
/* striscia degli avvisi (R4 del piano): al massimo due in vista, gli altri in «altri N» */
function strisciaAvvisi(av){
  av=(av||[]).filter(Boolean); if(av.length<=2) return av.join('');
  return av.slice(0,2).join('')+`<details class="avv-altri no-print"><summary>${t('altri')} ${av.length-2}</summary>${av.slice(2).join('')}</details>`;
}
/* «Prepara la settimana di scarico»: la finestra di Progressioni con la regola «Scarico» per tutti */
function scaricoPrepara(){ _prog={passo:1, scelta:'scarico'}; progAvanti(); }
async function scaricoTogli(){
  if(!scaricoAttivo()) return;
  if(!await conferma(t('Rimetto la scheda com’era prima dello scarico? Le modifiche fatte dopo si perdono.'))) return;
  if(scaricoRipristina()){ persist('scheda'); renderAllenamento(); }
}
function scaricoAggancia(){
  const p=document.getElementById('scar-prepara'); if(p) p.onclick=scaricoPrepara;
  const g=document.getElementById('scar-togli'); if(g) g.onclick=scaricoTogli;
  const v=document.getElementById('scar-vai'); if(v) v.onclick=()=>{ const b=document.getElementById('pesi-carico'); if(b){ try{ b.scrollIntoView({block:'nearest', behavior:'smooth'}); }catch(e){} b.classList.add('lat--evid'); setTimeout(()=>b.classList.remove('lat--evid'), 1600); } };
}

/* ── «Salva nello Storico»: la casella e quello che succede dopo ── */
function scaricoCasellaSalva(){
  const att=scaricoAttivo();
  return `<label class="optchk prog-scelta" style="margin-top:12px"><input type="checkbox" id="m-scarico"${att? ' checked' : ''}><span><b>${t('Settimana di scarico')}</b>
    <span class="muted">${att? t('La scheda è la settimana di scarico: dopo il salvataggio torna com’era prima.') : t('Si segna nello Storico: nei grafici dei Progressi ha una fascia chiara e la progressione riparte dalla settimana prima.')}</span></span></label>`;
}
