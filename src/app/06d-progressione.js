/* ════════════════ PROGRESSIONE SUGGERITA (A1, 30/11/2026) ════════════════
   Dall'elenco di Marco (idee da progetti simili, «A1»); dove e come appare è deciso in
   Doc/coordinamento/PIANO_MIGLIORIE_UI.md. Il pulsante «Progressioni» dei Pesi (prima «Dalla scorsa»)
   apre prima la scelta della progressione, poi le proposte: per ogni esercizio quello che il cliente ha FATTO l'ultima volta (lo
   Storico), una regola, la proposta (kg e ripetizioni, modificabili) e il perché. Diventa scheda
   solo quello che il personal applica: decide il personal, il cliente vede il risultato.

   Regole (per esercizio, una volta scelte si ricordano):
     doppia  doppia progressione: fascia di ripetizioni [min, max] e passo in kg. Se in TUTTE le
             righe dell'esercizio si è arrivati a max: + passo e si riparte da min; altrimenti stesso
             carico e una ripetizione in più in ogni riga che non è ancora a max (una serie da 4 non
             salta a min: le serie che calano per la fatica crescono una alla volta). Con min = max è la progressione
             lineare. Senza passo (corpo libero, elastici) a fascia piena resta tutto com'è.
     rir     dal RIR: stesse ripetizioni e il carico che, col massimale stimato della scorsa volta
             (formula 1RM del profilo su ripetizioni + RIR), lascerebbe il RIR obiettivo. Variazione
             arrotondata al passo e limitata a ±10 %. Senza passo cambiano le ripetizioni (±2).
     uguale  come l'ultima volta (quello che faceva il vecchio pulsante «Dalla scorsa»).
     tieni   la riga resta com'è.
     scarico settimana di scarico (A3, 30/11/2026): dalla scheda di adesso, meno serie e kg un po' più bassi.
             Serie: sul blocco intero T = Σ serie → T′ = max(1, round(T × (1 − scSerie))), assegnate dall'inizio
             del blocco; le righe che restano a zero si tolgono per quella settimana. kg: carico (corpo compreso)
             × (1 − scKg), arrotondato all'aumento, mai sopra il carico di prima; ripetizioni uguali e RIR obiettivo
             tolto (Marco, 01/12/2026: con meno kg e le stesse ripetizioni il RIR di prima non ha senso).
             Non si ricorda come regola dell'esercizio (è una settimana sola): la scheda di prima si mette da
             parte (06e-scarico.js) e torna dopo «Salva nello Storico».
   Le righe si accoppiano per posizione dentro lo stesso esercizio e la stessa seduta (1ª con 1ª…),
   come il pallino del carico e il Δ TL set; i test ★ restano fuori e non si toccano.

   Dati grezzi: la proposta non si salva. Si salvano le scelte del personal (regola e parametri per
   esercizio in DOC.scheda.progressione, che viaggia col Training Set) e i valori applicati, che
   diventano la scheda scritta dal personal. */
const PROG_REGOLE=['doppia','rir','uguale','pct','scarico','tieni'];
const PROG_NOMI={doppia:'Doppia progressione', rir:'Dal RIR', uguale:'Come l’ultima volta', pct:'Dal massimale (%)', scarico:'Scarico', tieni:'Lascia com’è'};
/* righe in % del massimale (A4, 06f): i kg seguono la % e il massimale; le regole in kg non valgono */
const PROG_REGOLE_PCT=['pct','scarico','tieni'];
const PROG_SC_SERIE=50;    /* scarico: % di serie tolte (valore di partenza, da confermare con Marco) */
const PROG_SC_KG=10;       /* scarico: % di carico tolto (idem) */
const PROG_MAX_PCT=0.10;   /* limite della regola RIR: ACSM 2009 parla di aumenti del 2–10 % */
const PROG_VECCHI=4;       /* settimane: con dati più vecchi la proposta non si applica di serie */

function progArr(x){ return Math.round((+x||0)*100)/100; }
/* kg da leggere: senza decimali inutili (80, 82,5, 81,25) */
function progKg(x){ x=Math.abs(+x||0); const c=Math.round(x*100); return nf(x, c%100===0? 0 : c%10===0? 1 : 2); }
/* passo di serie in kg, dall'attrezzatura del catalogo (il personal lo cambia nella finestra). Con la palestra del
   cliente (B6, 06g): bilanciere = 2 × il disco più piccolo che c'è, manubri = il passo scritto dal cliente */
function progPassoDi(nome){
  const e=esLookup(nome)||{}, a=String(e.attrezzatura||'').toLowerCase();
  /* bilanciere, EZ e manubri: il salto minimo dell'attrezzatura (06g); i kg proposti vanno poi al primo caricabile */
  { const sm=saltoMinimo(nome); if(sm) return sm; }
  if(a==='manubri') return 2;
  if(a==='kettlebell') return 4;
  if(a==='bande elastiche' || a==='fitball' || a==='foam roller' || a==='palla medica') return 0;
  if(a==='peso corporeo') return quotaCorpo(nome)>0? 2.5 : 0;
  return 2.5;
}
function progParNorm(s, d){
  s=(s && typeof s==='object')? s : {};
  const num=(v,lo,hi,def)=>{ const x=+v; return (v!==''&&v!=null&&isFinite(x)&&x>=lo&&x<=hi)? x : def; };
  const min=Math.round(num(s.min,1,100,d.min)), max=Math.max(min, Math.round(num(s.max,1,100,d.max)));
  return {regola:PROG_REGOLE.includes(s.regola)? s.regola : d.regola, min, max,
    passo:progArr(num(s.passo,0,50,d.passo)), rirObi:Math.round(num(s.rirObi,0,6,d.rirObi)),
    scSerie:Math.round(num(s.scSerie,0,90,d.scSerie!=null? d.scSerie : PROG_SC_SERIE)), scKg:Math.round(num(s.scKg,0,50,d.scKg!=null? d.scKg : PROG_SC_KG))};
}
/* parametri di un esercizio: quelli salvati dal personal, altrimenti di serie (fascia che parte
   dalle ripetizioni fatte l'ultima volta e sale di due) */
function progPar(nome, ultime){
  const r0=Math.max(1, Math.round((ultime && ultime[0] && +ultime[0].rip) || 8));
  const d={regola:'doppia', min:r0, max:r0+2, passo:progPassoDi(nome), rirObi:2, scSerie:PROG_SC_SERIE, scKg:PROG_SC_KG};
  const sal=(DOC && DOC.scheda && DOC.scheda.progressione && typeof DOC.scheda.progressione==='object')? DOC.scheda.progressione[nome] : null;
  return progParNorm(sal, d);
}
/* rapporto massimale / carico con n ripetizioni a cedimento, con la formula del profilo */
function progFatt(n){ return rm1(1, Math.max(1, n))||1; }

/* proposta per UN esercizio (funzione pura, coperta dai test).
   ultime: righe fatte l'ultima volta [{peso, rip, rir}] in ordine; n: righe attuali del blocco;
   corpo: kg di corpo nel carico (trazioni, dip, leg raise), 0 per il resto;
   righe: le righe della scheda di adesso [{serie, rip, peso}] (servono allo scarico).
   Torna {righe:[{peso, rip, rir}|null], caso, dv}: null = riga senza corrispondente, resta com'è. */
function progProponi(par, ultime, n, corpo, righeScheda){
  if(par.regola==='scarico') return progScarico(par, righeScheda, n, corpo);
  if(par.regola==='pct'){   /* A4: kg dalla % scritta e dal massimale di adesso (righeScheda[i].kgPct, calcolato in progBlocchi) */
    const rg=[]; let c=0; for(let i=0;i<n;i++){ const r=(righeScheda||[])[i]||{};
      if(r.pct!=null && r.kgPct!=null){ rg.push({peso:r.kgPct, rip:+r.rip||0, rir:null, pct:r.pct}); c++; } else rg.push(null); }
    return {righe:rg, caso:c? 'pct' : 'pct-no', dv:0}; }
  ultime=ultime||[]; corpo=+corpo||0;
  const m=Math.min(n, ultime.length), righe=[];
  if(!m || par.regola==='tieni'){ for(let i=0;i<n;i++) righe.push(null); return {righe, caso:m? 'tieni' : 'nessuno', dv:0}; }
  const rirDi=u=>(u.rir===''||u.rir==null||!isFinite(+u.rir))? null : +u.rir;
  if(par.regola==='uguale'){
    for(let i=0;i<n;i++){ const u=ultime[i]; righe.push(i<m? {peso:+u.peso||0, rip:+u.rip||0, rir:rirDi(u)} : null); }
    return {righe, caso:'uguale', dv:0};
  }
  if(par.regola==='doppia'){
    const pieno=ultime.slice(0,m).every(u=>(+u.rip||0)>=par.max), sotto=ultime.slice(0,m).some(u=>(+u.rip||0)<par.min);
    for(let i=0;i<n;i++){ const u=ultime[i]; if(i>=m){ righe.push(null); continue; }
      const p=+u.peso||0, r=+u.rip||0;
      if(pieno) righe.push(par.passo>0? {peso:progArr(p+par.passo), rip:par.min, rir:rirDi(u)} : {peso:p, rip:Math.max(r, par.max), rir:rirDi(u)});
      else righe.push({peso:p, rip:(r>=par.max? r : r+1), rir:rirDi(u)}); }
    return {righe, caso:pieno? (par.passo>0? 'su' : 'piena') : (sotto? 'sotto' : 'rip'), dv:pieno? par.passo : 0};
  }
  /* rir */
  let senza=0, dv0=null;
  for(let i=0;i<n;i++){ const u=ultime[i]; if(i>=m){ righe.push(null); continue; }
    const p=+u.peso||0, r=Math.max(1, +u.rip||0), q=rirDi(u);
    if(q==null){ senza++; righe.push({peso:p, rip:r, rir:par.rirObi}); continue; }
    if(!(par.passo>0)){ const d=Math.max(-2, Math.min(2, q-par.rirObi)); righe.push({peso:p, rip:Math.max(1, r+d), rir:par.rirObi}); if(dv0==null) dv0=0; continue; }
    const C=p+corpo; let dv=0;
    if(C>0){ const lim=C*PROG_MAX_PCT;
      dv=Math.max(-lim, Math.min(lim, C*progFatt(r+q)/progFatt(r+par.rirObi)-C));
      let k=Math.round(dv/par.passo); if(Math.abs(k*par.passo)>lim+1e-9) k+= (k>0? -1 : 1);
      dv=k*par.passo; }
    let np=progArr(p+dv); if(np<0) np=0;
    righe.push({peso:np, rip:r, rir:par.rirObi}); if(dv0==null) dv0=progArr(np-p); }
  return {righe, caso:(senza===m)? 'senza-rir' : (!(par.passo>0)? 'rir-rip' : 'rir'), dv:dv0||0};
}

/* scarico (pura): dalla scheda di adesso, meno serie e kg un po' più bassi. {togli:true} = riga tolta per la
   settimana; serie: [prima, dopo] sul blocco intero. */
function progScarico(par, righe, n, corpo){
  righe=righe||[]; corpo=+corpo||0;
  const out=[], ser=i=>Math.max(0, Math.round(+((righe[i]||{}).serie)||0));
  let T=0; for(let i=0;i<n;i++) T+=ser(i);
  if(!n || !T){ for(let i=0;i<n;i++) out.push(null); return {righe:out, caso:'nessuno', dv:0, serie:[T,T]}; }
  const T2=Math.max(1, Math.round(T*(1-par.scSerie/100))); let resto=T2, dv0=null;
  for(let i=0;i<n;i++){
    const r=righe[i]||{}, s0=ser(i);
    if(!s0){ out.push(null); continue; }            /* riga senza serie: non la si tocca */
    const k=Math.min(s0, resto); resto-=k;
    if(!k){ out.push({togli:true}); continue; }
    const p=+r.peso||0; let np=p;
    if(par.scKg>0 && par.passo>0){
      let x=Math.round(((p+corpo)*(1-par.scKg/100)-corpo)/par.passo)*par.passo;
      if(x>=p) x=p-par.passo;                        /* l'arrotondamento non deve riportare al carico di prima */
      if(x<=0) x=(corpo>0)? 0 : p;                   /* a corpo libero si toglie la zavorra; sui pesi non si va a zero */
      np=progArr(Math.min(p, Math.max(0, x))); }
    const o={serie:k, peso:np, rip:+r.rip||0, rir:''};   /* '' = il RIR obiettivo si toglie per la settimana */
    /* riga in % del massimale: scende la % della stessa quota (75 → 67,5) e i kg restano quelli della % nuova */
    if(r.pct!=null) o.pct=(par.scKg>0 && par.passo>0)? progArr(Math.round(r.pct*(1-par.scKg/100)*10)/10) : r.pct;
    out.push(o);
    if(dv0==null) dv0=progArr(np-p); }
  return {righe:out, caso:'scarico', dv:dv0||0, serie:[T,T2]};
}

/* perché, in mezza riga */
function progPerche(par, es, ultime, vecchie){
  const kg=x=>progKg(x)+' kg', u=(ultime||[])[0]||{};
  let s;
  switch(es.caso){
    case 'nessuno': s=t('Nessun dato dalla scorsa volta: resta com’è.'); break;
    case 'tieni': s=t('La riga resta com’è.'); break;
    case 'uguale': s=t('Gli stessi valori dell’ultima volta.'); break;
    case 'su': s=t('Tutte le serie a')+' '+par.max+' '+t('ripetizioni')+': +'+kg(es.dv>0? es.dv : par.passo)+' '+t('e si riparte da')+' '+par.min+'.'; break;
    case 'piena': s=t('Fascia completata e nessun passo in kg: alza la fascia o aggiungi carico a mano.'); break;
    case 'sotto': s=t('Sotto la fascia')+' ('+par.min+'–'+par.max+'): '+t('stesso carico, una ripetizione in più per serie.'); break;
    case 'rip': s=t('Non ancora')+' '+par.max+' '+t('ripetizioni in tutte le serie: stesso carico, una ripetizione in più.'); break;
    case 'senza-rir': s=t('Il RIR non è stato registrato: stesso carico.'); break;
    case 'rir-rip': s=t('Senza passo in kg il RIR cambia le ripetizioni')+' ('+t('obiettivo')+' '+par.rirObi+').'; break;
    case 'pct': { const mx=es.mx;
      return t('In % del massimale')+(mx? ' ('+progKg(mx.kg)+' kg, '+(mx.fonte==='test'? t('test ★ del') : t('stima della settimana del'))+' '+schedaLabel(mx.scheda)+')' : '')+': '+t('i kg seguono la % scritta.'); }
    case 'pct-no': return t('Manca un massimale nello Storico: la riga resta com’è.');
    case 'scarico': {
      const sr=es.serie||[0,0];
      s=t('Settimana di scarico')+': '+t('da')+' '+sr[0]+' '+t('a')+' '+sr[1]+' '+t('serie')+', '+
        ((par.scKg>0 && par.passo>0)? t('carico')+' −'+par.scKg+' %' : t('kg uguali (nessun aumento in kg)'))+', '+t('senza RIR obiettivo.');
      return s; }
    default: {
      const q=(u.rir===''||u.rir==null)? '—' : u.rir;
      s='RIR '+q+' '+t('contro')+' '+par.rirObi+': '+(es.dv>0? '+'+kg(es.dv) : es.dv<0? '−'+kg(es.dv) : t('stesso carico'))+'.'; }
  }
  if(vecchie>=PROG_VECCHI) s+=' '+t('Dati di')+' '+vecchie+' '+t('settimane fa: controlla prima di applicare.');
  return s;
}

/* esercizi della scheda aperta, coi set dell'ultima volta dallo Storico */
function progBlocchi(){
  const rows=schedaRows(), smap=sedutaMap(rows), out=[], per={};
  const w=isoWeek(new Date()), cur=schedaCode(w.anno, w.sett);
  rows.forEach((r,i)=>{ if(!r.esercizio || !String(r.esercizio).trim() || r.test) return;
    const sd=rowSeduta(smap,r), k=r.esercizio+'|'+sd;
    let b=per[k]; if(!b){ b=per[k]={chiave:k, esercizio:r.esercizio, seduta:sd, giorno:r.giorno||'', idx:[]}; out.push(b); }
    b.idx.push(i); });
  out.forEach(b=>{
    b.righe=b.idx.map(i=>({serie:+rows[i].serie||0, rip:+rows[i].rip||0, peso:+rows[i].peso||0, pct:pctDi(rows[i])}));
    /* righe in % (A4): massimale di adesso; lo scarico parte dai kg esatti della % (così 75 % → 67,5 % torna coi kg giusti) */
    b.haPct=b.righe.some(x=>x.pct!=null);
    if(b.haPct){ b.mx=massimaleRif(b.esercizio);
      b.righe.forEach(x=>{ if(x.pct==null) return; const k=pctKg(b.esercizio, x.pct, b.mx); x.kgPct=k? k.kg : null; if(k) x.peso=k.esatto; }); }
    /* dopo una settimana di scarico si riparte da quella prima (A3) */
    b.scheda=ultimaSchedaCon(b.esercizio, b.seduta, true);
    b.dopoScarico=!!b.scheda && ultimaSchedaCon(b.esercizio, b.seduta)!==b.scheda;
    b.ultime=b.scheda? DOC.storico.filter(r=>r.esercizio===b.esercizio && (+r.scheda)===b.scheda && (+(r.seduta||1))===b.seduta && !r.test)
      .filter(r=>!b.dopoScarico || !r.scarico)
      .map(r=>({peso:+r.peso||0, rip:+r.rip||0, serie:+r.serie||0, rir:(r.rir===''||r.rir==null)? null : +r.rir})) : [];
    b.vecchie=b.scheda? Math.max(0, settimaneFra(b.scheda, cur)) : 0;
    b.corpo=b.scheda? corpoNelCarico({esercizio:b.esercizio, scheda:b.scheda}) : 0;
    b.par=progPar(b.esercizio, b.ultime);
    { const sm=saltoMinimo(b.esercizio); if(sm && b.par.passo<sm) b.par.passo=sm; }   /* B6: mai sotto il salto minimo dei dischi del cliente */
    b.man={};
    b.applica=!!b.ultime.length && b.par.regola!=='tieni' && b.vecchie<PROG_VECCHI;
    if(b.haPct){ if(PROG_REGOLE_PCT.indexOf(b.par.regola)<0) b.par.regola='pct'; b.applica=b.par.regola!=='tieni' && !!b.mx; } });
  return out;
}

/* ── la finestra «Progressioni», in due passi (Marco, 30/11: «al click apre solo il menù di scelta
   della progressione», i dati si leggono DOPO e si salva solo alla fine):
     1 · scelta della progressione, e basta: nessun dato letto, nulla scritto;
     2 · «Avanti»: le proposte esercizio per esercizio (qui si legge lo Storico), da correggere;
         solo «Applica» scrive nella scheda. «Indietro» torna alla scelta, «Annulla» non tocca nulla. */
let _prog=null;
const PROG_SCELTE=['propria','doppia','rir','uguale','scarico'];
const PROG_SCELTA_NOME={propria:'Ognuno con la sua regola', doppia:PROG_NOMI.doppia, rir:PROG_NOMI.rir, uguale:PROG_NOMI.uguale, scarico:'Settimana di scarico'};
const PROG_SCELTA_DESC={
  propria:'Per ogni esercizio la regola scelta l’ultima volta; quelli senza regola con la doppia progressione.',
  doppia:'Stesso carico e una ripetizione in più finché tutte le serie arrivano in cima alla fascia; poi più carico e si riparte dal basso.',
  rir:'Stesse ripetizioni; il carico si adatta al RIR registrato rispetto all’obiettivo.',
  uguale:'Gli stessi kg, ripetizioni e RIR dell’ultima volta.',
  scarico:'Una settimana più leggera: dalla scheda di adesso, meno serie, kg un po’ più bassi e niente RIR obiettivo. Dopo «Salva nello Storico» la scheda torna com’era.'};
/* l'esercizio entra nella proposta: con lo Storico, o con lo scarico (che parte dalla scheda) */
function progUsa(b){ return b.par.regola==='scarico' || (b.par.regola==='pct' && !!b.mx) || b.ultime.length>0; }
function progHaRegole(){ const p=DOC && DOC.scheda && DOC.scheda.progressione; return !!(p && typeof p==='object' && !Array.isArray(p) && Object.keys(p).length); }
function progressioneModal(){ _prog={passo:1, scelta:progHaRegole()? 'propria' : 'doppia'}; progDisegnaScelta(); }
function progRiapri(){ if(!_prog) return; if(_prog.passo===2) progDisegna(); else progDisegnaScelta(); }
function progDisegnaScelta(msg){
  if(!_prog) return; _prog.passo=1;
  const scelte=PROG_SCELTE.filter(x=>(x!=='propria' || progHaRegole()) && (x!=='scarico' || !scaricoAttivo()));
  if(scelte.indexOf(_prog.scelta)<0) _prog.scelta=scelte[0];
  modal(`<h3>${t('Progressioni')}</h3>
    <div class="muted" style="font-size:12.5px;margin-bottom:10px">${t('Scegli come preparare la prossima settimana. Dopo vedi le proposte esercizio per esercizio e le correggi: si salva solo quando premi Applica.')} ${spiegaBtn('progressione-proposta','progressione',true)}</div>
    ${scelte.map(x=>`<label class="optchk prog-scelta"><input type="radio" name="prog-scelta" value="${x}"${x===_prog.scelta?' checked':''}><span><b>${esc(t(PROG_SCELTA_NOME[x]))}</b><span class="muted">${esc(t(PROG_SCELTA_DESC[x]))}</span></span></label>`).join('')}
    ${msg? `<div class="callout callout--info" style="margin-top:10px"><div>${esc(msg)}</div></div>` : ''}
    <div class="modal__actions"><button class="btn" id="prog-no">${t('Annulla')}</button><button class="btn btn--ember" id="prog-avanti">${t('Avanti')} ${ico('avanti','p')}</button></div>`);
  const m=document.getElementById('modal'); if(m) m.style.maxWidth='540px';
  document.querySelectorAll('#modal input[name="prog-scelta"]').forEach(r=>r.onchange=()=>{ if(r.checked) _prog.scelta=r.value; });
  document.getElementById('prog-no').onclick=()=>{ _prog=null; closeModal(); };
  document.getElementById('prog-avanti').onclick=progAvanti;
}
function progAvanti(){
  if(!_prog) return;
  const bl=progBlocchi();
  if(_prog.scelta==='scarico'){
    if(scaricoAttivo()){ progDisegnaScelta(t('Questa scheda è già la settimana di scarico. Per rifarla, prima «Togli lo scarico» nel riquadro Stato del carico.')); return; }
    if(!bl.length){ progDisegnaScelta(t('La scheda è vuota: non c’è niente da scaricare.')); return; }
    bl.forEach(b=>{ b.par.regola='scarico'; b.applica=true; });
  } else {
    if(!bl.some(b=>b.ultime.length)){ progDisegnaScelta(t('Nello Storico non c’è ancora nessun esercizio di questa scheda: le proposte arrivano dopo la prima settimana salvata.')); return; }
    if(_prog.scelta!=='propria') bl.forEach(b=>{ if(!b.ultime.length || b.haPct) return; b.par.regola=_prog.scelta; b.applica=b.vecchie<PROG_VECCHI; });   /* le righe in % seguono la loro % */
  }
  _prog.blocchi=bl; _prog.passo=2; progDisegna();
}
function progEsito(b){ const es=progProponi(b.par, b.ultime, b.idx.length, b.corpo, b.righe); if(b.mx) es.mx=b.mx;
  /* B6: i kg proposti sono sempre caricabili coi dischi del cliente; un aumento va al primo caricabile sopra, un calo al
     primo sotto (col manubrio da 14 e il set 12-14-16, +1 kg diventa 16, non torna a 14) */
  es.righe.forEach((p,j)=>{ if(!p || p.togli || p.peso==null) return;
    const base=b.par.regola==='scarico'? +((b.righe[j]||{}).peso||0) : +((b.ultime[j]||{}).peso||0);
    const verso=(base>0 && p.peso>base+1e-9)? 1 : (base>0 && p.peso<base-1e-9)? -1 : 0;
    const c=kgCaricabile(b.esercizio, p.peso, verso); if(c!=null) p.peso=c; });
  if(es.caso==='su'){ const p=es.righe.find(x=>x && !x.togli), u=b.ultime[0]; if(p && u) es.dv=progArr(p.peso-(+u.peso||0)); }
  return es; }
function progValori(b, j, es){   /* proposta della riga j, con le correzioni a mano del personal */
  const p=es.righe[j]; if(!p) return null; if(p.togli) return {togli:true}; const m=b.man[j]||{};
  return {peso:(m.peso!=null? kgVincolato(b.esercizio, m.peso) : p.peso), rip:(m.rip!=null? m.rip : p.rip), rir:p.rir, serie:(p.serie!=null? p.serie : null), pct:(p.pct!=null? p.pct : null)}; }
function progFmt(serie, rip, peso, rir){
  return (serie? serie+' × ' : '')+rip+' × '+progKg(peso)+' kg'+(rir!=null? ' · RIR '+rir : ''); }
function progParHtml(b){
  const k=esc(b.chiave), P=b.par, inp=(f,v,w,st)=>`<input class="cell-in" type="number" data-pr-par="${f}" data-pr-b="${k}" value="${v}" min="0" step="${st||1}" style="width:${w}px;min-width:0">`;
  if(P.regola==='doppia') return `<div class="prog-par">${t('rip.')} ${inp('min',P.min,58)}–${inp('max',P.max,58)} · ${t('aumento')} ${inp('passo',P.passo,66,0.5)} kg</div>`;
  if(P.regola==='rir') return `<div class="prog-par">${t('RIR obiettivo')} ${inp('rirObi',P.rirObi,54)} · ${t('aumento')} ${inp('passo',P.passo,66,0.5)} kg</div>`;
  if(P.regola==='scarico') return `<div class="prog-par">${t('serie')} −${inp('scSerie',P.scSerie,58,5)} % · kg −${inp('scKg',P.scKg,54)} %<br>${t('aumento')} ${inp('passo',P.passo,66,0.5)} kg</div>`;
  return '';
}
function progBloccoHtml(b){
  const es=progEsito(b), n=b.idx.length, rows=schedaRows(), k=esc(b.chiave), sig=_prog.sig;
  const ha=progUsa(b);
  /* «Scarico» fra le regole solo se la scheda non è già la settimana di scarico */
  const regole=PROG_REGOLE.filter(x=>(x!=='scarico' || b.par.regola==='scarico' || !scaricoAttivo())
    && (b.haPct? PROG_REGOLE_PCT.indexOf(x)>=0 : x!=='pct'));
  let h='';
  for(let j=0;j<n;j++){
    const r=rows[b.idx[j]]||{}, u=b.ultime[j], v=progValori(b,j,es);
    const ult=u? progFmt(u.serie, u.rip, u.peso, u.rir) : '—';
    let prop;
    if(v && v.togli) prop=`<span class="muted">${t('tolta per questa settimana')}</span>`;
    else if(v && b.par.regola!=='tieni'){
      const nS=(v.serie!=null)? v.serie : (+r.serie||0);
      const led=caricoLED(v.peso, u? u.peso : 0, u? u.rir : null, sig);
      prop=`<span class="prog-prop">${nS? nS+' ×' : ''}
        <input class="cell-in" type="number" min="0" step="1" data-pr-rip="${j}" data-pr-b="${k}" value="${v.rip}" style="width:60px;min-width:0">
        × <input class="cell-in" type="number" min="0" step="0.5" data-pr-kg="${j}" data-pr-b="${k}" value="${v.peso}" style="width:74px;min-width:0"> kg${v.pct!=null? ` <span class="muted">(${pctNf(v.pct)} %)</span>` : ''}
        ${caricoLedHTML(led).replace('class="carico-led no-print"', `class="carico-led no-print" data-pr-led="${j}" data-pr-b="${k}"`)}</span>`;
    } else prop=`<span class="muted">${t('resta')} ${esc(progFmt(+r.serie||0, +r.rip||0, +r.peso||0, (r.rir===''||r.rir==null)? null : +r.rir))}</span>`;
    h+=`<tr>${j===0? `<td rowspan="${n}" class="prog-ck"><input type="checkbox" data-pr-ap="${k}"${b.applica?' checked':''}${ha?'':' disabled'} aria-label="${esc(t('Applica'))}"></td>
        <td rowspan="${n}" class="l prog-nome"><b>${esc(exName(b.esercizio))}</b>${b.seduta>1? ` <span class="pill" style="padding:0 6px">S${b.seduta}</span>`:''}${b.scheda? `<div class="muted prog-quando">${t('ultima volta')}: ${esc(schedaLabel(b.scheda))}${b.dopoScarico? ' · '+t('prima dello scarico') : ''}</div>`:''}</td>
        <td rowspan="${n}" class="l"><select data-pr-reg="${k}">${regole.map(x=>`<option value="${x}"${x===b.par.regola?' selected':''}>${esc(t(PROG_NOMI[x]))}</option>`).join('')}</select>${ha? progParHtml(b) : ''}</td>` : ''}
      <td class="num prog-ult">${esc(ult)}</td>
      <td class="prog-pr">${prop}</td>
      ${j===0? `<td rowspan="${n}" class="l prog-perche">${esc(progPerche(b.par, es, b.ultime, b.vecchie))}</td>` : ''}</tr>`;
  }
  return h;
}
function progContaApplica(){ return _prog? _prog.blocchi.filter(b=>b.applica && progUsa(b) && b.par.regola!=='tieni').length : 0; }
function progTestoApplica(){ return t('Applica')+' ('+progContaApplica()+')'; }
function progAggiornaConto(){ const b=document.getElementById('prog-ok'); if(b) b.textContent=progTestoApplica(); }
function progDisegna(){
  if(!_prog) return;
  _prog.sig=caricoSignals();
  let corpo='', ultGiorno=null;
  _prog.blocchi.forEach(b=>{
    if(b.giorno!==ultGiorno){ ultGiorno=b.giorno; corpo+=`<tbody><tr class="day-sep"><td colspan="6">▌ ${esc(giornoNome(b.giorno))}</td></tr></tbody>`; }
    corpo+=`<tbody data-pr-blk="${esc(b.chiave)}">${progBloccoHtml(b)}</tbody>`; });
  const tit=_prog.scelta==='scarico'? t('Settimana di scarico') : schedaMode==='settimanale'? t('Prossima settimana') : t('Prossima scheda');
  modal(`<h3>${t('Progressioni')} · ${tit}</h3>
    <p class="muted" style="font-size:13px;margin:0 0 8px">${_prog.scelta==='scarico'
      ? t('Settimana di scarico dalla scheda di adesso: meno serie e kg un po’ più bassi. Correggi i numeri se serve: si salva solo quando premi Applica, e dopo «Salva nello Storico» la scheda torna com’era.')+' '+spiegaBtn('stato-carico','progressione',true)
      : t('Le proposte vengono da quello che il cliente ha fatto l’ultima volta (Storico). Correggi la regola o i numeri se serve: si salva solo quando premi Applica. Gli esercizi non spuntati restano come sono.')+' '+spiegaBtn('progressione-proposta','progressione',true)}</p>
    <div class="tbl-wrap prog-wrap"><table class="prog-tab"><thead><tr><th></th><th class="l">${t('Esercizio')}</th><th class="l">${t('Regola')}</th><th>${t('Ultima volta')}</th><th>${t('Proposta')}</th><th class="l">${t('Perché')}</th></tr></thead>${corpo}</table></div>
    <div class="modal__actions"><button class="btn" id="prog-indietro">${ico('indietro','p')} ${t('Indietro')}</button><button class="btn" id="prog-no">${t('Annulla')}</button>
      <button class="btn btn--ember" id="prog-ok">${progTestoApplica()}</button></div>`);
  const m=document.getElementById('modal'); if(m) m.style.maxWidth='1080px';
  progLega(document.getElementById('modal'));
  document.getElementById('prog-indietro').onclick=()=>progDisegnaScelta();
  document.getElementById('prog-no').onclick=()=>{ _prog=null; closeModal(); };
  document.getElementById('prog-ok').onclick=progApplica;
}
function progBlocco(k){ return _prog && _prog.blocchi.find(b=>b.chiave===k); }
function progRidisegnaBlocco(b){
  const tb=[...document.querySelectorAll('#modal tbody[data-pr-blk]')].find(x=>x.dataset.prBlk===b.chiave); if(!tb) return;
  tb.innerHTML=progBloccoHtml(b); progLega(tb); progAggiornaConto();
}
function progLega(root){
  if(!root) return;
  root.querySelectorAll('[data-pr-ap]').forEach(c=>c.onchange=()=>{ const b=progBlocco(c.dataset.prAp); if(!b) return; b.applica=c.checked; progAggiornaConto(); });
  root.querySelectorAll('[data-pr-reg]').forEach(s=>s.onchange=()=>{ const b=progBlocco(s.dataset.prReg); if(!b) return;
    b.par.regola=s.value; b.man={}; b.applica=(s.value!=='tieni' && progUsa(b)); progRidisegnaBlocco(b); });
  root.querySelectorAll('[data-pr-par]').forEach(inp=>inp.onchange=()=>{ const b=progBlocco(inp.dataset.prB); if(!b) return;
    const nv={}; nv[inp.dataset.prPar]=inp.value; b.par=progParNorm(Object.assign({}, b.par, nv), b.par);
    { const sm=saltoMinimo(b.esercizio); if(sm && b.par.passo<sm) b.par.passo=sm; }   /* B6: l'aumento non scende sotto il salto minimo */
    b.man={}; progRidisegnaBlocco(b); });
  const corr=(inp, campo)=>{ const b=progBlocco(inp.dataset.prB); if(!b) return; const j=+inp.dataset[campo==='peso'? 'prKg' : 'prRip'];
    const v=inp.value===''? null : +inp.value; (b.man[j]=b.man[j]||{})[campo]=(v!=null && isFinite(v) && v>=0)? v : null;
    if(campo==='peso'){ const u=b.ultime[j], led=caricoLED(v, u? u.peso : 0, u? u.rir : null, _prog.sig);
      const sp=[...document.querySelectorAll('#modal [data-pr-led]')].find(x=>x.dataset.prLed===String(j) && x.dataset.prB===b.chiave); caricoLedApply(sp, led); } };
  root.querySelectorAll('[data-pr-kg]').forEach(inp=>{ inp.oninput=()=>corr(inp,'peso');
    /* B6: uscendo dal campo, i kg corretti a mano vanno al caricabile più vicino */
    inp.onchange=()=>{ const b=progBlocco(inp.dataset.prB); if(!b) return; const c=kgCaricabile(b.esercizio, inp.value);
      if(c!=null && Math.abs(c-(+inp.value))>0.001){ inp.value=c; corr(inp,'peso'); } }; });
  root.querySelectorAll('[data-pr-rip]').forEach(inp=>inp.oninput=()=>corr(inp,'rip'));
}
function progApplica(){
  if(!_prog) return;
  const rows=schedaRows(); let n=0; const togli=[];
  if(!DOC.scheda.progressione || typeof DOC.scheda.progressione!=='object' || Array.isArray(DOC.scheda.progressione)) DOC.scheda.progressione={};
  /* settimana di scarico: prima di cambiare la scheda se ne mette da parte una copia, che torna dopo «Salva nello Storico» */
  if(!scaricoAttivo() && _prog.blocchi.some(b=>b.applica && b.par.regola==='scarico')) scaricoMettiDaParte();
  _prog.blocchi.forEach(b=>{
    /* «Lascia com'è» è una scelta del personal: si ricorda anche senza spunta */
    if(!progUsa(b) || (!b.applica && b.par.regola!=='tieni')) return;
    const P=b.par;
    /* lo scarico vale una settimana: non diventa la regola dell'esercizio */
    if(P.regola!=='scarico' && P.regola!=='pct') DOC.scheda.progressione[b.esercizio]={regola:P.regola, min:P.min, max:P.max, passo:P.passo, rirObi:P.rirObi};
    if(P.regola==='tieni') return;
    const es=progEsito(b);
    b.idx.forEach((i,j)=>{ const v=progValori(b,j,es), r=rows[i]; if(!v || !r) return;
      if(v.togli){ togli.push(i); n++; return; }
      r.peso=v.peso; r.rip=v.rip; if(v.rir!=null) r.rir=v.rir; if(v.serie!=null) r.serie=v.serie;
      if(v.pct!=null && pctDi(r)!=null) r.pct=v.pct;   /* scarico di una riga in %: la % scende con i kg */
      n++; });
  });
  togli.sort((a,b)=>b-a).forEach(i=>rows.splice(i,1));
  _prog=null; closeModal(); persist('scheda'); renderAllenamento();
  if(!n) avviso(t('Nessuna riga cambiata: le scelte delle regole sono salvate.'));
}
