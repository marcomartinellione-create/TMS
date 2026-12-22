/* ════════════════ CARDIO (carico interno: sRPE + TRIMP) ════════════════
   Le attività cardio non hanno serie/rip/peso: si misurano col CARICO INTERNO.
   - sRPE (Foster 2001): RPE(0–10) × durata(min) = unità arbitrarie (AU). Sempre disponibile.
   - TRIMP (Banister 1991): durata × HRr × coeff, HRr=(FCmedia−FCriposo)/(FCmax−FCriposo);
     calcolato SOLO se è inserita la FC media (i dati della fascia cardiaca arriveranno).
   Le sedute vivono in DOC.cardio (salvate in corpo.json, accanto a storico_rpe dei pesi). */
/* Catalogo sport cardio con METADATI: dicono quali dati hanno senso per quello sport.
   dist=ha distanza · ritmo='passo'(min/km) | 'velocita'(km/h) | '' · quota=dislivello (outdoor GPS).
   L'utente può aggiungerne altri (basta digitarne il nome): i custom rientrano nell'elenco e
   valgono come generici (distanza opzionale, niente ritmo/dislivello dedicati). */
const CARDIO_SPORT=[
  {nome:'Corsa',             dist:true,  ritmo:'passo',    quota:true },
  {nome:'Tapis roulant',     dist:true,  ritmo:'passo',    quota:false},
  {nome:'Camminata veloce',  dist:true,  ritmo:'passo',    quota:true },
  {nome:'Bici',              dist:true,  ritmo:'velocita', quota:true },
  {nome:'Cyclette',          dist:true,  ritmo:'velocita', quota:false},
  {nome:'Nuoto',             dist:true,  ritmo:'',         quota:false},
  {nome:'Vogatore',          dist:true,  ritmo:'',         quota:false},
  {nome:'Ellittica',         dist:false, ritmo:'',         quota:false},
  {nome:'Sci di fondo',      dist:true,  ritmo:'velocita', quota:true },
  {nome:'Salto della corda', dist:false, ritmo:'',         quota:false},
  {nome:'HIIT',              dist:false, ritmo:'',         quota:false},
];
function sportInfo(nome){ const n=String(nome||'').trim().toLowerCase();
  return CARDIO_SPORT.find(s=>s.nome.toLowerCase()===n) || {nome:String(nome||''),dist:true,ritmo:'',quota:false}; }
function cardioSportDisponibili(){ const out=CARDIO_SPORT.map(s=>s.nome);
  cardioList().forEach(s=>{ const t=String(s.tipo||'').trim(); if(t && !out.some(x=>x.toLowerCase()===t.toLowerCase())) out.push(t); }); return out; }
/* i minuti di una seduta: i secondi del cronometro del telefono (durataSec, dal 05/12/2026) quando tornano coi minuti salvati,
   se no i minuti (una durata cambiata a mano vince sui secondi) */
function cardioMinuti(s){ const d=+(s&&s.durata)||0, ds=Math.round(+(s&&s.durataSec)); return (ds>0 && Math.max(1, Math.round(ds/60))===Math.round(d))? ds/60 : d; }
/* i km di una seduta: dal GPS o scritti qui, se no quelli letti sul display della macchina (distanzaScritta: sedute del
   telefono col battito ma senza GPS, come vogatore, tapis roulant, cyclette) */
function cardioKm(s){ return +(s&&s.distanza) || +(s&&s.distanzaScritta) || 0; }
function passoMinKm(s){ const d=cardioKm(s),m=cardioMinuti(s); return (d>0&&m>0)? m/d : null; }
function velocitaKmh(s){ const d=cardioKm(s),m=cardioMinuti(s); return (d>0&&m>0)? d/(m/60) : null; }
function fmtPasso(mk){ if(mk==null||!isFinite(mk)) return '—'; const t=Math.round(mk*60); return Math.floor(t/60)+':'+((t%60)<10?'0':'')+(t%60); }
function cardioRitmo(s){ const inf=sportInfo(s.tipo);
  if(inf.ritmo==='passo'){ const p=passoMinKm(s); return p==null?'—':fmtPasso(p)+'/km'; }
  if(inf.ritmo==='velocita'){ const v=velocitaKmh(s); return v==null?'—':nf(v,1)+' km/h'; }
  return '—'; }
function cardioList(){ if(!Array.isArray(DOC.cardio)) DOC.cardio=[]; return DOC.cardio; }
function srpeCardio(s){ return Math.round((+s.rpe||0)*(+s.durata||0)); }
/* FC max da usare nel TRIMP: quella impostata nel Profilo se c'è, altrimenti stimata dall'età (Tanaka 2001) */
function fcMaxStimata(){ const u=DOC.dati_utente||{}; if(+u.fcMax>0) return +u.fcMax; const e=etaOf(u); return e? Math.round(208-0.7*e) : null; }
function fcMaxImpostata(){ return +((DOC.dati_utente||{}).fcMax)>0; }
function fcRiposoUtente(){ return +((DOC.dati_utente||{}).fcRiposo)||60; }
/* FC max per il TRIMP. Il campo della seduta (s.fcMax) è la FC MASSIMA DELL'ATLETA, per chi
   la conosce meglio della stima; il PICCO toccato in quella seduta (s.fcPicco, dal file
   dell'orologio) è un'altra cosa — quasi sempre più basso. Usare il picco come massimo
   schiaccia la riserva cardiaca e gonfia il TRIMP (una corsa lenta con picco 150 sembrava
   corsa al limite). Il picco conta solo come pavimento: se supera la FC max nota o stimata,
   vuol dire che la massima vera è almeno quella. */
function fcMaxPerSeduta(s){ return Math.max(+s.fcMax||fcMaxStimata()||0, +s.fcPicco||0)||null; }
/* una tantum: nelle attività importate prima di questa distinzione il picco era finito
   nel campo FC max. Si riconoscono dalla nota automatica dell'importazione. */
function migrateCardio(){
  let ch=false;
  (Array.isArray(DOC.cardio)?DOC.cardio:[]).forEach(s=>{ if(!s||s.fcPicco!=null) return;
    if(+s.fcMax>0 && /^(importata da file|imported from)/i.test(String(s.note||''))){ s.fcPicco=+s.fcMax; s.fcMax=''; ch=true; } });
  return ch;
}
function trimpCardio(s){
  const fcm=+s.fcMedia||0; if(!fcm) return null;
  const fcMax=fcMaxPerSeduta(s); const fcRest=fcRiposoUtente();
  if(!fcMax||fcMax<=fcRest) return null;
  let hrr=(fcm-fcRest)/(fcMax-fcRest); if(hrr<0)hrr=0; if(hrr>1)hrr=1;
  const donna=String((DOC.dati_utente||{}).sesso||'').toUpperCase()==='F';
  const y=donna?0.86*Math.exp(1.67*hrr):0.64*Math.exp(1.92*hrr);
  return Math.round((+s.durata||0)*hrr*y);
}
function cardioWeekAU(){  /* sRPE totale della settimana corrente (ISO) */
  const w=isoWeek(new Date()), code=schedaCode(w.anno,w.sett); let au=0;
  cardioList().forEach(s=>{ if(!s.data)return; const ww=isoWeek(new Date(s.data+'T12:00:00')); if(schedaCode(ww.anno,ww.sett)===code) au+=srpeCardio(s); });
  return au;
}
/* minuti cardio per settimana ISO (codice AAAASS), per i grafici di equilibrio del volume */
function cardioMinByWeek(){ const m={}; cardioList().forEach(s=>{ if(!s.data)return; const w=isoWeek(new Date(s.data+'T12:00:00')); const code=schedaCode(w.anno,w.sett); m[code]=(m[code]||0)+(+s.durata||0); }); return m; }
/* Cardio sul radar "Equilibrio volume": i minuti diventano "serie-equivalenti" così che
   ~2 h/settimana (120 min) ≈ 12, in piena zona di volume equilibrato (10–20). Min÷10. */
const CARDIO_RADAR_PER_MIN=1/10;
function cardioEquivSets(code){ return Math.round(((cardioMinByWeek()[code]||0)*CARDIO_RADAR_PER_MIN)*10)/10; }
/* ── pannello laterale del Cardio: la settimana contro le linee guida OMS (150–300 min),
      il carico delle ultime settimane e come si dividono i minuti fra gli sport */
function pannelloCardio(){
  const list=cardioList().filter(s=>s&&s.data);
  if(!list.length) return `<div class="lat"><h4>${t('In sintesi')}</h4><div class="empty">${t('Registra la prima attività: qui vedrai la settimana contro le linee guida, il carico nel tempo e gli sport.')}</div></div>`+corsaPannello()+cfPannelloForma();
  const sett={}, sport={};
  list.forEach(s=>{ const w=isoWeek(new Date(s.data+'T12:00:00')), c=schedaCode(w.anno,w.sett);
    (sett[c]=sett[c]||{au:0,min:0}); sett[c].au+=srpeCardio(s); sett[c].min+=(+s.durata||0);
    const tp=String(s.tipo||'—'); sport[tp]=(sport[tp]||0)+(+s.durata||0); });
  const ow=isoWeek(new Date()), oggi=schedaCode(ow.anno,ow.sett), mOggi=(sett[oggi]||{min:0}).min;
  const ult=Object.keys(sett).map(Number).sort((a,b)=>b-a).slice(0,8), maxA=Math.max(1,...ult.map(c=>sett[c].au||sett[c].min));
  const nomi=Object.keys(sport).sort((a,b)=>sport[b]-sport[a]), totM=nomi.reduce((a,n)=>a+sport[n],0)||1;
  const stato= mOggi>=150? (mOggi<=300? t('nella zona consigliata') : t('oltre la zona consigliata')) : t('sotto la zona consigliata');
  return `<div class="lat"><h4>${t('Questa settimana')} <span class="muted">${t('OMS: 150–300 min')}</span>${spiegaBtn('cardio-settimana')}</h4>
      <div class="lat-num"><span>${t('Minuti')}</span><b>${nf(mOggi,0)}</b></div>
      <div class="lat-barra" style="position:relative"><span style="width:${Math.min(100,mOggi/300*100).toFixed(1)}%;background:${mOggi>=150?'var(--ok)':'var(--orange)'}"></span><span style="position:absolute;left:50%;top:0;width:2px;height:100%;background:var(--ink-3)"></span></div>
      <div class="lat-nota">${esc(stato)} · ${t('la tacca è a 150 minuti')}</div></div>
    ${corsaPannello()}
    ${cfPannelloForma()}
    <div class="lat"><h4>${t('Carico per settimana')} <span class="muted">sRPE (AU)</span>${spiegaBtn('cardio-carico')}</h4>
      <div class="lat-giorni">${ult.map(c=>`<span class="mono">${esc(schedaLabel(c))}</span><span class="lat-barra" style="margin:0"><span style="width:${((sett[c].au||sett[c].min)/maxA*100).toFixed(1)}%;background:var(--gold-2)"></span></span><span class="mono">${nfk(sett[c].au)} · ${nf(sett[c].min,0)}′</span>`).join('')}</div></div>
    ${cfPannelloZone()}
    <div class="lat"><h4>${t('Sport')} <span class="muted">${t('quota dei minuti')}</span>${spiegaBtn('cardio-sport')}</h4>
      <div class="lat-giorni">${nomi.slice(0,8).map(n=>`<span>${esc(t(n))}</span><span class="lat-barra" style="margin:0"><span style="width:${(sport[n]/totM*100).toFixed(1)}%;background:var(--violet)"></span></span><span class="mono">${nf(sport[n]/60,1)} h · ${Math.round(sport[n]/totM*100)}%</span>`).join('')}</div></div>`;
}
function renderCardio(){
  const list=cardioList().slice().sort((a,b)=>String(b.data||'').localeCompare(String(a.data||'')));
  const rows=list.map(s=>{ const idx=cardioList().indexOf(s); const au=srpeCardio(s), tr=trimpCardio(s);
    return `<tr>
      <td class="l mono" style="font-size:12px">${esc(dataBreve(s.data)||'—')}</td>
      <td class="l">${esc(t(s.tipo)||'—')}${s.variante?` <span class="muted" style="font-size:11px">· ${esc(t(s.variante))}</span>`:''}${cardioHaPercorso(s)?` <button class="btn btn--sm" data-cfc="${idx}" title="${t('Percorso')}">${ico('posizione','p')}</button>`:''}</td>
      <td class="num">${nf(s.durata,0)}</td>
      <td class="num">${s.rpe===''||s.rpe==null?'—':nf(s.rpe,1)}</td>
      <td class="num cell-out">${au||'—'}</td>
      <td class="num">${s.distanza?nf(s.distanza,1):'—'}</td>
      <td class="num">${cardioRitmo(s)}</td>
      <td class="num">${s.fcMedia?nf(s.fcMedia,0):'—'}${cardioHaTraccia(s)?` <button class="btn btn--sm" data-cfc="${idx}" title="${t('Battito della seduta')}">${ico('cardio','p')}</button>`:''}</td>
      <td class="num">${tr==null?'<span class="muted">—</span>':tr}</td>
      <td class="num">${s.quota?nf(s.quota,0):'—'}</td>
      <td class="l muted" style="font-size:11px">${esc(s.note||'')}</td>
      <td class="no-print" style="white-space:nowrap"><button class="btn btn--sm" data-ced="${idx}" title="${t('modifica')}">${ico('matita','p')}</button> <button class="btn btn--sm btn--danger" data-cdel="${idx}" title="${t('elimina')}">${ico('x','p')}</button></td>
    </tr>`; }).join('');
  document.getElementById('panel-cardio').innerHTML=`
   <div class="bar no-print"><div class="field" style="flex:1"><label>${t('Cardio')}</label>
     <div style="font-family:var(--font-disp);font-size:20px;color:var(--ember-2)">${list.length} ${t('attività · settimana')} ${nfk(cardioWeekAU())} AU</div></div>
     <label class="btn no-print" style="cursor:pointer" title="${t('Importa un file dall\'orologio/fascia — consigliato .FIT (nativo, più completo); ok anche .TCX e .GPX (Garmin Connect, Polar Flow, Strava…)')}">${ico('carica')}${t('Importa attività')}<input type="file" id="cardio-imp" accept=".fit,.tcx,.gpx,.xml,application/xml,application/gpx+xml,application/fit" style="display:none"></label>
     <button class="btn btn--ember" id="cardio-add">${t('＋ Aggiungi attività')}</button></div>
   <div class="pag"><div class="pag__main">
   <div class="callout callout--info"><div>${t('Le attività cardio si misurano col <b>carico interno</b>, non con serie/peso. <b>sRPE</b> (Foster) = RPE × minuti. <b>TRIMP</b> (Banister) usa la <b>frequenza cardiaca</b> media e compare quando la inserisci')} ${fcMaxStimata()?`${t('(FC max')} ${fcMaxImpostata()?`<b>${fcMaxStimata()}</b> bpm`:`${t('stimata ≈')} <b>${fcMaxStimata()}</b> ${t('bpm dall\'età')}`}, ${t('FC riposo')} ${fcRiposoUtente()} ${t('bpm — impostabili nel Profilo)')}`:t('(imposta età o FC max nel Profilo per il calcolo)')}${t('. Con <b>Importa attività</b> carichi un file dall\'orologio o dalla fascia (durata, FC, distanza e dislivello si compilano da soli): <b>meglio il .FIT</b> — è il formato nativo, più completo e preciso; vanno bene anche <b>.TCX</b> e <b>.GPX</b>.')}</div></div>
   <div class="tbl-wrap"><table><thead><tr><th class="l">${t('Data')}</th><th class="l">${t('Attività')}</th><th>${t('Min')}</th><th>RPE</th><th>sRPE (AU)</th><th>km</th><th>${t('Ritmo')}</th><th>${t('FC media')}</th><th>TRIMP</th><th title="${t('Dislivello positivo')}">D+ (m)</th><th class="l">${t('Note')}</th><th class="no-print"></th></tr></thead>
     <tbody>${rows||`<tr><td colspan="12" class="empty">${t('Nessuna attività cardio registrata. Aggiungine una col bottone ＋.')}</td></tr>`}</tbody></table></div>
   </div><aside class="pag__side no-print">${pannelloCardio()}</aside></div>`;
  document.getElementById('cardio-add').onclick=()=>cardioModal(-1);
  cfBind();   /* «Test e gare» nel riquadro Forma e andature (C20) */
  corsaBind();   /* righe di «Corsa · record e lega» (08c-leghe-corsa.js) */
  { const imp=document.getElementById('cardio-imp'); if(imp) imp.onchange=async e=>{ const f=e.target.files&&e.target.files[0]; if(!f) return; e.target.value='';
      let p=null;
      try{
        if(/\.fit$/i.test(f.name)){ const ab=await f.arrayBuffer(); p=parseFIT(new Uint8Array(ab)); }
        else { p=parseAttivitaCardio(await f.text()); }
      }catch(err){ logErrore('importCardio', err); }
      if(!p){ avviso(t('Non riconosco questo file. Esporta l\'attività come .FIT, .TCX o .GPX dal tuo dispositivo o app (Garmin Connect, Polar Flow, Strava…) e riprova.')); return; }
      cardioModal(-1, p); }; }
  document.querySelectorAll('#panel-cardio [data-ced]').forEach(b=>b.onclick=()=>cardioModal(+b.dataset.ced));
  document.querySelectorAll('#panel-cardio [data-cfc]').forEach(b=>b.onclick=()=>cardioModal(+b.dataset.cfc));
  document.querySelectorAll('#panel-cardio [data-cdel]').forEach(b=>b.onclick=async()=>{ const i=+b.dataset.cdel, s=cardioList()[i];
    if(!await conferma(t('Eliminare l\'attività «')+t((s&&s.tipo)||'')+t('» del')+' '+dataBreve((s&&s.data)||'')+'?')) return;
    cardioList().splice(i,1); persist('corpo'); renderCardio(); });
}
function cardioModal(idx, preset){
  const s= idx>=0? cardioList()[idx] : Object.assign({data:new Date().toISOString().slice(0,10),tipo:'',durata:'',rpe:'',distanza:'',quota:'',fcMedia:'',fcMax:'',fcPicco:'',note:''}, preset||{});
  /* seduta del telefono col grezzo (06c-sedute-grezze.js): distanza, dislivello e FC media sono calcolati dalla registrazione,
     quindi si vedono ma non si scrivono (regola dei dati grezzi) */
  const grezzo=!!(idx>=0 && s.grezzo && +s.inizio>0), daReg=grezzo? ' disabled title="'+esc(t('calcolato dalla registrazione del telefono'))+'"' : '';
  const kmDisplay=grezzo && (+s.distanzaScritta>0 || !(+s.distanza>0));   /* col battito ma senza distanza dal GPS: quella letta sul display della macchina */
  const opts=cardioSportDisponibili().map(sp=>`<option value="${esc(sp)}"${String(s.tipo||'').toLowerCase()===sp.toLowerCase()?' selected':''}>${esc(t(sp))}</option>`).join('');
  modal(`<h3>${idx>=0?t('Modifica attività'):t('Nuova attività cardio')}</h3>
    ${preset?`<div class="callout callout--info" style="margin:0 0 10px"><div>${t('Dati letti dal file. Controlla, aggiungi la <b>fatica RPE</b> e salva.')}</div></div>`:''}
    <div class="row"><div class="field"><label>${t('Data')}</label><input id="c-data" type="date" value="${esc(s.data||'')}"></div>
      <div class="field"><label>${t('Sport')}</label><select id="c-tipo">${opts}<option value="__altro__">${t('Altro…')}</option></select>
        <input id="c-tipo-altro" placeholder="${t('nome dello sport')}" value="${esc(cardioSportDisponibili().some(x=>x.toLowerCase()===String(s.tipo||'').toLowerCase())?'':(s.tipo||''))}" style="margin-top:5px;display:none"></div></div>
    <div class="row"><div class="field"><label>${t('Durata (min)')}</label><input id="c-min" type="number" min="0" value="${s.durata??''}"></div>
      <div class="field"><label>${t('Fatica RPE (0–10)')}</label><input id="c-rpe" type="number" min="0" max="10" step="0.5" value="${s.rpe??''}" placeholder="–"></div></div>
    <div class="row"><div class="field" id="c-dist-wrap"><label>${t('Distanza (km)')} <span class="muted" style="text-transform:none">${t('facolt.')}</span></label><input id="c-dist" type="number" min="0" step="0.1" value="${kmDisplay? (s.distanzaScritta??'') : (s.distanza??'')}"${kmDisplay? '' : daReg}></div>
      <div class="field" id="c-quota-wrap"><label>${t('Dislivello D+ (m)')} <span class="muted" style="text-transform:none">${t('facolt.')}</span></label><input id="c-quota" type="number" min="0" value="${s.quota??''}"${daReg}></div></div>
    <div class="row"><div class="field"><label>${t('FC media (bpm)')} <span class="muted" style="text-transform:none">${t('per il TRIMP')}</span></label><input id="c-fc" type="number" min="0" value="${s.fcMedia??''}" placeholder="–"${daReg}></div>
      <div class="field"><label>${t('FC max')} <span class="muted" style="text-transform:none">${t('facolt.')}</span></label><input id="c-fcmax" type="number" min="0" value="${s.fcMax??''}" placeholder="${t('da età')}" title="${t('La tua frequenza cardiaca massima, se la conosci. Vuota = quella del Profilo o stimata dall\'età.')}">${+s.fcPicco>0?`<div class="muted" style="font-size:11px;margin-top:3px">${t('picco in questa seduta:')} ${nf(s.fcPicco,0)} bpm</div>`:''}</div></div>
    ${grezzo?`<div class="lat-nota" style="margin:-4px 0 8px">${kmDisplay? t('Dislivello e FC media sono calcolati dalla registrazione del telefono; la distanza è quella letta sul display della macchina.') : t('Distanza, dislivello e FC media sono calcolati dalla registrazione del telefono: non si scrivono a mano.')}</div>`:''}
    <div class="field"><label>${t('Note')}</label><input id="c-note" value="${esc(s.note||'')}"></div>
    ${cardioHaTraccia(s)?`<div class="field"><label>${t('Battito della seduta')} <span class="muted" style="text-transform:none">${esc(s.dispositivo||'')}</span></label>${graficoFcSeduta(s)}</div>`:''}
    ${cardioHaPercorso(s)?`<div class="field"><label>${t('Percorso')} <span class="muted" style="text-transform:none">${t('GPS del telefono')}${s.tempoMov?' · '+t('in movimento')+' '+Math.floor(s.tempoMov/60)+' min':''}</span></label>${graficoPercorso(s)}</div>`:''}
    <div class="modal__actions"><button class="btn" onclick="closeModal()">${t('Annulla')}</button><button class="btn btn--ember" id="c-ok">${t('Salva')}</button></div>`);
  const sel=document.getElementById('c-tipo'), altro=document.getElementById('c-tipo-altro');
  /* se il tipo non è tra le opzioni (preset/import con sport nuovo), apri "Altro…" precompilato */
  if(s.tipo && !cardioSportDisponibili().some(t=>t.toLowerCase()===String(s.tipo).toLowerCase())){ sel.value='__altro__'; altro.value=s.tipo; }
  const tipoCorrente=()=> sel.value==='__altro__'? altro.value.trim() : sel.value;
  const applyCampi=()=>{ const inf=sportInfo(tipoCorrente());
    altro.style.display = sel.value==='__altro__'?'':'none';
    document.getElementById('c-dist-wrap').style.display = inf.dist?'':'none';
    document.getElementById('c-quota-wrap').style.display = inf.quota?'':'none'; };
  sel.onchange=applyCampi; altro.oninput=applyCampi; applyCampi();
  document.getElementById('c-ok').onclick=()=>{
    const tipo=tipoCorrente(); const inf=sportInfo(tipo);
    const obj={data:document.getElementById('c-data').value||new Date().toISOString().slice(0,10),
      tipo:tipo,
      durata:+document.getElementById('c-min').value||0,
      rpe:document.getElementById('c-rpe').value===''?'':+document.getElementById('c-rpe').value,
      distanza:(inf.dist&&document.getElementById('c-dist').value!=='')?+document.getElementById('c-dist').value:'',
      quota:(inf.quota&&document.getElementById('c-quota').value!=='')?+document.getElementById('c-quota').value:'',
      fcMedia:document.getElementById('c-fc').value===''?'':+document.getElementById('c-fc').value,
      fcMax:document.getElementById('c-fcmax').value===''?'':+document.getElementById('c-fcmax').value,
      fcPicco:(+s.fcPicco>0)?+s.fcPicco:'',
      note:document.getElementById('c-note').value.trim()};
    if(!obj.tipo){ avviso(t('Scegli o indica lo sport.')); return; }
    if(!obj.durata){ avviso(t('Indica la durata in minuti.')); return; }
    /* i secondi del cronometro restano finché tornano coi minuti */
    { const ds=Math.round(+s.durataSec); if(ds>0 && Math.max(1, Math.round(ds/60))===obj.durata) obj.durataSec=ds; }
    /* i campi che il modulo non mostra (id, ora e traccia del battito delle sedute dal telefono) restano */
    if(idx>=0){
      /* anche variante, disciplina, parziali, percorso e tempo in movimento delle sedute del telefono (prima si perdevano); col
         grezzo restano grezzo e inizio e i valori calcolati si riattaccano in memoria, non come campi del file */
      ['id','ora','dispositivo','variante','disc','grezzo','inizio'].concat(grezzo? [] : ['fc','fcPasso','tempoMov','parziali','percorso'])
        .forEach(k=>{ if(s[k]!=null && s[k]!=='') obj[k]=s[k]; });
      if(grezzo){ ['distanza','quota','fcMedia','fcPicco'].forEach(k=>{ delete obj[k]; });
        const v={}; SG_CALCOLATI.forEach(k=>{ if(s[k]!==undefined) v[k]=s[k]; });
        if(kmDisplay){ const km=+document.getElementById('c-dist').value; delete v.distanza;
          if(inf.dist && km>0 && km<=1000){ obj.distanzaScritta=Math.round(km*1000)/1000; v.distanza=obj.distanzaScritta; } }
        sgAttacca(obj, v); }
      cardioList()[idx]=obj; }
    else cardioList().push(obj);
    persist('corpo'); closeModal(); renderCardio();
  };
}
/* ── Import «avanzato»: file attività .TCX / .GPX da orologio o fascia cardiaca ──
   Estrae durata, FC media/max, distanza e tipo, poi apre il modale precompilato (l'RPE
   lo aggiunge l'utente). Parsing XML nativo (DOMParser), nessuna dipendenza. Funziona offline. */
function _tipoFromSport(sp){ sp=String(sp||'').toLowerCase();
  if(/run|corsa/.test(sp)) return 'Corsa'; if(/bik|cycl|bici/.test(sp)) return 'Bici'; if(/swim|nuoto/.test(sp)) return 'Nuoto';
  if(/walk|hik|cammin/.test(sp)) return 'Camminata veloce'; if(/row|voga/.test(sp)) return 'Vogatore';
  return sp? sp.charAt(0).toUpperCase()+sp.slice(1) : ''; }
function parseAttivitaCardio(text){
  let doc; try{ doc=new DOMParser().parseFromString(String(text||''),'application/xml'); }catch(e){ return null; }
  if(!doc || doc.getElementsByTagName('parsererror').length) return null;
  const tx=el=>el?(el.textContent||'').trim():''; const nm=s=>{ const v=parseFloat(s); return isNaN(v)?null:v; };
  const all=name=>{ const o=[],els=doc.getElementsByTagName('*'); name=name.toLowerCase(); for(let i=0;i<els.length;i++){ if((els[i].localName||'').toLowerCase()===name) o.push(els[i]); } return o; };
  const hrs=[];
  all('heartratebpm').forEach(e=>{ const v=nm(tx(e.getElementsByTagName('*')[0]||e))||nm(tx(e)); if(v) hrs.push(v); });
  all('hr').forEach(e=>{ const v=nm(tx(e)); if(v) hrs.push(v); });
  const times=all('time').map(e=>Date.parse(tx(e))).filter(t=>!isNaN(t)).sort((a,b)=>a-b);
  let tipo=''; const act=all('activity')[0]; if(act&&act.getAttribute) tipo=_tipoFromSport(act.getAttribute('Sport'));
  if(!tipo){ const ty=all('type')[0]; if(ty) tipo=_tipoFromSport(tx(ty)); }
  let secs=0; all('totaltimeseconds').forEach(e=>{ const v=nm(tx(e)); if(v) secs+=v; });
  if(!secs && times.length>=2) secs=(times[times.length-1]-times[0])/1000;
  const durata=secs? Math.round(secs/60):'';
  let distM=0; all('distancemeters').forEach(e=>{ const v=nm(tx(e)); if(v&&v>distM) distM=v; });
  let distanza= distM? Math.round(distM/100)/10 : '';
  if(!distanza){ const pts=all('trkpt').map(e=>[e.getAttribute&&nm(e.getAttribute('lat')),e.getAttribute&&nm(e.getAttribute('lon'))]).filter(p=>p[0]!=null&&p[1]!=null);
    if(pts.length>1){ let m=0; const R=6371000, rad=x=>x*Math.PI/180; for(let i=1;i<pts.length;i++){ const a=pts[i-1],b=pts[i],dLa=rad(b[0]-a[0]),dLo=rad(b[1]-a[1]); const h=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dLo/2)*Math.sin(dLo/2); m+=2*R*Math.asin(Math.min(1,Math.sqrt(h))); } distanza=Math.round(m/100)/10; } }
  /* dislivello positivo (D+): GPX <ele>, TCX <AltitudeMeters>; soglia 0,5 m contro il rumore GPS */
  let quota=''; { const eles=[]; all('ele').forEach(e=>{ const v=nm(tx(e)); if(v!=null) eles.push(v); }); all('altitudemeters').forEach(e=>{ const v=nm(tx(e)); if(v!=null) eles.push(v); });
    if(eles.length>1){ let up=0; for(let i=1;i<eles.length;i++){ const d=eles[i]-eles[i-1]; if(d>0.5) up+=d; } if(up>0) quota=Math.round(up); } }
  let data=''; const id=all('id')[0]; const dRaw= id? tx(id) : (times.length?new Date(times[0]).toISOString():'');
  if(dRaw){ const t=Date.parse(dRaw); if(!isNaN(t)) data=new Date(t).toISOString().slice(0,10); }
  if(!data) data=new Date().toISOString().slice(0,10);
  if(!hrs.length && !durata) return null;  /* niente di utile: non è un'attività valida */
  const fcMedia= hrs.length? Math.round(hrs.reduce((a,b)=>a+b,0)/hrs.length):'';
  const fcMax= hrs.length? hrs.reduce((a,b)=>Math.max(a,b),0):'';
  return {data:data, tipo:tipo||'', durata:durata||'', durataSec:secs? Math.round(secs) : '', rpe:'', distanza:distanza||'', quota:quota||'', fcMedia:fcMedia, fcMax:'', fcPicco:fcMax, note:t('importata da file')};
}
/* ── Parser minimale del formato binario .FIT (Garmin), senza dipendenze. Estrae il messaggio
   «session» (durata, distanza, FC media/max, dislivello, sport, data); fallback sui «record».
   buf = Uint8Array. Riferimento: FIT SDK (header 12/14 byte, definition/data messages). ── */
const _FIT_SPORT={1:'Corsa',2:'Bici',5:'Nuoto',11:'Camminata veloce',12:'Sci di fondo',15:'Vogatore',17:'Camminata veloce'};
function parseFIT(buf){
  try{
    if(!buf || buf.length<14) return null;
    if(!(buf[8]===0x2E && buf[9]===0x46 && buf[10]===0x49 && buf[11]===0x54)) return null;  /* firma ".FIT" */
    const hs=buf[0], dataSize=buf[4]+buf[5]*256+buf[6]*65536+buf[7]*16777216;
    const end=(dataSize>0 && hs+dataSize<=buf.length)? hs+dataSize : buf.length-2;
    const rd=(p,sz,le)=>{ let v=0; if(le){ for(let i=0;i<sz;i++) v+=buf[p+i]*Math.pow(256,i); } else { for(let i=0;i<sz;i++) v=v*256+buf[p+i]; }
      const inv= sz===1?0xFF: sz===2?0xFFFF: sz===4?0xFFFFFFFF: -1; return v===inv? null : v; };
    const defs={}, S={}, R={hrSum:0,hrN:0,hrMax:0,distMax:null,eles:[]};
    let pos=hs;
    while(pos<end){
      const rh=buf[pos++]; if(rh==null) break;
      let lt, isData=true;
      if(rh & 0x80){ lt=(rh>>5)&0x3; }                 /* header con timestamp compresso = dato */
      else if(rh & 0x40){                              /* definition message */
        const le=buf[pos+1]===0, g= le? buf[pos+2]+buf[pos+3]*256 : buf[pos+2]*256+buf[pos+3], nf=buf[pos+4];
        let p=pos+5; const fields=[];
        for(let i=0;i<nf;i++){ fields.push({num:buf[p],size:buf[p+1]}); p+=3; }
        let devSize=0; if(rh & 0x20){ const nd=buf[p++]; for(let i=0;i<nd;i++){ devSize+=buf[p+1]; p+=3; } }
        defs[rh & 0x0F]={le,g,fields,devSize}; pos=p; isData=false;
      } else { lt=rh & 0x0F; }
      if(isData){
        const def=defs[lt]; if(!def) break;
        for(const f of def.fields){ const val=f.size<=4? rd(pos,f.size,def.le):null; pos+=f.size;
          if(def.g===18){       /* session */
            if(f.num===8&&val!=null)S.timer=val; else if(f.num===7&&val!=null)S.elapsed=val;
            else if(f.num===9&&val!=null)S.dist=val; else if(f.num===16&&val!=null)S.avgHr=val;
            else if(f.num===17&&val!=null)S.maxHr=val; else if(f.num===22&&val!=null)S.ascent=val;
            else if(f.num===5&&val!=null)S.sport=val; else if(f.num===2&&val!=null)S.start=val;
          } else if(def.g===20){ /* record (fallback) */
            if(f.num===3&&val!=null&&val<255){ R.hrSum+=val; R.hrN++; if(val>R.hrMax)R.hrMax=val; }
            else if(f.num===5&&val!=null){ if(R.distMax==null||val>R.distMax) R.distMax=val; }
            else if((f.num===2||f.num===78)&&val!=null) R.eles.push(val);
          }
        }
        pos+=def.devSize;
      }
    }
    const secs= S.timer!=null? S.timer/1000 : (S.elapsed!=null? S.elapsed/1000 : null);
    const durata= secs? Math.round(secs/60) : '';
    const metersRaw= S.dist!=null? S.dist : R.distMax;
    const meters= metersRaw!=null? metersRaw/100 : null;
    const distanza= meters? Math.round(meters/100)/10 : '';
    const fcMedia= S.avgHr!=null? S.avgHr : (R.hrN? Math.round(R.hrSum/R.hrN):'');
    const fcMax= S.maxHr!=null? S.maxHr : (R.hrMax||'');
    let quota= S.ascent!=null? S.ascent : '';
    if(quota===''&&R.eles.length>1){ let up=0; for(let i=1;i<R.eles.length;i++){ const d=(R.eles[i]-R.eles[i-1])/5; if(d>0.5) up+=d; } if(up>0) quota=Math.round(up); }
    if(!fcMedia && !durata) return null;
    let data=new Date().toISOString().slice(0,10);
    if(S.start!=null){ const t=(S.start+631065600)*1000; if(isFinite(t)) data=new Date(t).toISOString().slice(0,10); }
    return {data:data, tipo:_FIT_SPORT[S.sport]||'', durata:durata||'', durataSec:secs? Math.round(secs) : '', rpe:'', distanza:distanza||'', quota:quota||'', fcMedia:fcMedia, fcMax:'', fcPicco:fcMax, note:t('importata da file FIT')};
  }catch(e){ logErrore('parseFIT', e); return null; }
}

/* ── Progressi cardio per sport (in renderProgressi): scegli lo sport e vedi l'andamento
      dei dati che hanno senso per quello sport — passo/velocità, distanza, FC media, sRPE. ── */
let progCardioSport=null;
/* f = filtro di periodo/alimentazione dei Progressi (progFiltro): solo le sedute delle settimane
   scelte; fra un blocco e l'altro i grafici mostrano lo stacco, come gli altri dei Progressi */
function cardioSettimana(data){ const w=isoWeek(new Date(String(data)+'T12:00:00')); return schedaCode(w.anno,w.sett); }
function cardioProgressBlock(f){
  const list=cardioList().filter(s=>s&&s.data&&String(s.tipo||'').trim()&&(!f||f.passa(cardioSettimana(s.data))));
  if(!list.length) return '';
  const cnt={}; list.forEach(s=>{ const t=String(s.tipo).trim(); cnt[t]=(cnt[t]||0)+1; });
  const sports=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]);
  if(!progCardioSport || !sports.some(x=>x.toLowerCase()===progCardioSport.toLowerCase())) progCardioSport=sports[0];
  const sel=progCardioSport, inf=sportInfo(sel);
  const ses=list.filter(s=>String(s.tipo).toLowerCase()===sel.toLowerCase()).slice().sort((a,b)=>String(a.data).localeCompare(String(b.data)));
  const lab=ses.map(s=>dataBreve(s.data));
  const stacchi=(typeof progStacchi==='function')? progStacchi(f, ses.map(s=>cardioSettimana(s.data))) : [];
  const grafC=o=>Object.assign({},GRAF_C,{stacchi},o||{});   /* come quello dei Progressi, con gli stacchi */
  const charts=[];
  charts.push(`<div class="chart-box"><h4>${t('Carico sRPE (AU)')}${spiegaBtn('cardio-carico')}</h4>${lineChart([{name:'sRPE',color:'var(--gold-2)',data:ses.map(s=>({x:s.data,y:srpeCardio(s)||null}))}],grafC({labels:lab,fmt:nfk}))}</div>`);
  if(ses.some(s=>+s.fcMedia>0)) charts.push(`<div class="chart-box"><h4>${t('FC media (bpm)')}${spiegaBtn('cardio-fc')}</h4>${lineChart([{name:t('FC media'),color:'var(--danger-b)',data:ses.map(s=>({x:s.data,y:+s.fcMedia||null}))}],grafC({labels:lab}))}</div>`);
  if(inf.dist && ses.some(s=>+s.distanza>0)) charts.push(`<div class="chart-box"><h4>${t('Distanza (km)')}${spiegaBtn('cardio-distanza')}</h4>${lineChart([{name:'km',color:'var(--orange-b)',data:ses.map(s=>({x:s.data,y:+s.distanza||null}))}],grafC({labels:lab}))}</div>`);
  if(inf.ritmo==='passo' && ses.some(s=>passoMinKm(s)!=null)) charts.push(`<div class="chart-box"><h4>${t('Passo (min/km)')} <span class="muted" style="font-size:11px">${t('più basso = meglio')}</span>${spiegaBtn('cardio-passo')}</h4>${lineChart([{name:t('passo'),color:'var(--violet)',data:ses.map(s=>({x:s.data,y:passoMinKm(s)}))}],grafC({labels:lab,fmt:fmtPasso,passi:[1/12,1/6,1/4,1/2,1,2,5,10]}))}</div>`);
  else if(inf.ritmo==='velocita' && ses.some(s=>velocitaKmh(s)!=null)) charts.push(`<div class="chart-box"><h4>${t('Velocità media (km/h)')}${spiegaBtn('cardio-velocita')}</h4>${lineChart([{name:'km/h',color:'var(--violet)',data:ses.map(s=>({x:s.data,y:velocitaKmh(s)}))}],grafC({labels:lab}))}</div>`);
  if(inf.quota && ses.some(s=>+s.quota>0)) charts.push(`<div class="chart-box"><h4>${t('Dislivello D+ (m)')}${spiegaBtn('cardio-dislivello')}</h4>${lineChart([{name:'D+',color:'var(--ink-3)',data:ses.map(s=>({x:s.data,y:+s.quota||null}))}],grafC({labels:lab}))}</div>`);
  const grid= charts.length? `<div class="chart-grid chart-grid--compatta">${charts.join('')}</div>` : '';
  const selHtml=`<select id="prog-cardio-sport" style="margin-left:auto;font-size:13px">${sports.map(sp=>`<option value="${esc(sp)}"${sp.toLowerCase()===sel.toLowerCase()?' selected':''}>${esc(t(sp))}</option>`).join('')}</select>`;
  return `<div class="sec">${t('Cardio · progressione per sport')} ${selHtml}</div>
    ${ses.length<2?`<div class="callout callout--info"><div>${t('Servono almeno 2 sedute di')} <b>${esc(t(sel))}</b> ${t('per vedere un andamento.')}</div></div>`:''}
    ${grid}`;
}
function bindCardioProgress(){ const s=document.getElementById('prog-cardio-sport'); if(s) s.onchange=()=>{ progCardioSport=s.value; renderProgressi(); }; }

/* ── Sezione Cardio per il Report (PDF + report digitale): riassunto + andamento sRPE +
      ultime attività. Statico (niente controlli interattivi), si impagina come le altre. ── */
function cardioReportBlock(){
  const list=cardioList().filter(s=>s&&s.data);
  if(!list.length) return '';
  const sorted=list.slice().sort((a,b)=>String(a.data).localeCompare(String(b.data)));
  const nSed=list.length, auTot=list.reduce((t,s)=>t+srpeCardio(s),0), minTot=list.reduce((t,s)=>t+(+s.durata||0),0);
  const cnt={}; list.forEach(s=>{ const t=String(s.tipo||'').trim(); if(t) cnt[t]=(cnt[t]||0)+1; });
  const sportPrinc=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0]||'—';
  const lab=sorted.map(s=>dataBreve(s.data));
  const auChart=lineChart([{name:'sRPE',color:'var(--gold-2)',data:sorted.map(s=>({x:s.data,y:srpeCardio(s)||null}))}],{labels:lab,h:160,fmt:nfk});
  const recent=list.slice().sort((a,b)=>String(b.data).localeCompare(String(a.data))).slice(0,10);
  const rows=recent.map(s=>{ const tr=trimpCardio(s); return `<tr><td class="l">${esc(dataBreve(s.data))}</td><td class="l">${esc(t(s.tipo)||'')}</td><td class="num">${nf(s.durata,0)}</td><td class="num">${s.distanza?nf(s.distanza,1):'—'}</td><td class="num">${cardioRitmo(s)}</td><td class="num">${s.fcMedia?nf(s.fcMedia,0):'—'}</td><td class="num cell-out">${srpeCardio(s)||'—'}</td><td class="num">${tr==null?'—':tr}</td></tr>`; }).join('');
  return `<div class="rep-sec"><div class="sec">${t('Cardio · attività e carico interno')}</div>
     <div class="cards">
       <div class="card k--ember"><div class="card__k">${t('Sedute')}</div><div class="card__v">${nSed}</div></div>
       <div class="card"><div class="card__k">${t('Carico interno sRPE')}</div><div class="card__v">${nfk(auTot)}<small> AU</small></div></div>
       <div class="card"><div class="card__k">${t('Tempo totale')}</div><div class="card__v">${nf(minTot/60,1)}<small> h</small></div></div>
       <div class="card k--violet"><div class="card__k">${t('Sport principale')}</div><div class="card__v" style="font-size:16px">${esc(t(sportPrinc))}</div></div>
     </div>
     <div class="chart-box" style="margin-top:8px"><h4>${t('Carico cardio (sRPE) nel tempo')}</h4>${auChart}</div>
     <div class="tbl-wrap" style="margin-top:8px"><table><thead><tr><th class="l">${t('Data')}</th><th class="l">${t('Sport')}</th><th>${t('Min')}</th><th>km</th><th>${t('Ritmo')}</th><th>${t('FC media')}</th><th>sRPE</th><th>TRIMP</th></tr></thead><tbody>${rows}</tbody></table></div>
     <p class="muted" style="font-size:12px">${t('Carico interno delle attività cardio: <b>sRPE</b> = RPE×min (Foster), <b>TRIMP</b> dalla frequenza cardiaca (Banister). Passo/velocità e distanza dove rilevati.')}</p></div>`;
}

/* ── SEDUTE DALLA FASCIA CARDIO del telefono collegato (26/11/2026, fase 1a dello studio del bracciale,
      Doc/bracciale/PROPOSTA.md). L'app «TMS Scheda» legge il battito da una fascia cardio Bluetooth
      standard (profilo Heart Rate 0x180D) e, con «Registra», salva una seduta che arriva da sola
      attraverso l'hub (evento tms-cardio, 15c-telefono.js, come le pesate). Qui diventa una voce di
      DOC.cardio come quelle scritte a mano o importate da file: FC media → TRIMP automatico, il picco
      va in fcPicco (vedi fcMaxPerSeduta), più la traccia del battito (fc: un valore ogni fcPasso
      secondi, null dove mancava) per il grafico. I doppioni si riconoscono dall'id (già nel cardio o
      già fra le ricevute del telefono: così una seduta tolta qui a mano non torna).
      Seduta: {id, data 'AAAA-MM-GG', ora 'HH:MM:SS', tipo, durata min, rpe 0–10 | '', fcMedia, fcPicco,
      fc:[bpm|null], fcPasso s, dispositivo}. Obbligatori id, data e durata. Dal 05/12/2026 anche durataSec (i secondi del
      cronometro, tenuti se tornano coi minuti) e distanzaScritta (km letti sul display della macchina, sedute senza GPS: col
      grezzo resta in distanzaScritta e la distanza la riattacca sgDaGrezzo; senza grezzo diventa la distanza, come scritta qui). ── */
function cardioHaTraccia(s){ return !!(s && Array.isArray(s.fc) && s.fc.filter(v=>v!=null).length>1); }
function pulisciCardioTel(x){
  if(!x || typeof x!=='object') return null;
  const id=String(x.id||'').trim().slice(0,80); if(!id) return null;
  const data=String(x.data||'').slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(data) || isNaN(new Date(data+'T12:00:00').getTime())) return null;
  const durata=Math.round(+x.durata); if(!(durata>=1 && durata<=1440)) return null;
  const bpm=v=>{ const n=Math.round(+v); return (v!=null && v!=='' && n>=25 && n<=250)? n : ''; };
  const rpe=(x.rpe==='' || x.rpe==null || !(+x.rpe>=0 && +x.rpe<=10))? '' : +x.rpe;
  const disp=String(x.dispositivo||'').trim().slice(0,60);
  /* GPS delle attività all'aperto (APK 1.9.0): distanza km, dislivello D+ m, tempo in movimento, parziali al km e il
     percorso semplificato ([lat, lon, quota]); la sottocategoria scelta sul telefono (Strada, Cyclette…) in «variante» */
  const km=+x.distanza, dp=+x.quota;
  const out={id:id, data:data, ora:/^\d{2}:\d{2}(:\d{2})?$/.test(String(x.ora||''))? String(x.ora) : '',
    tipo:String(x.tipo||'').trim().slice(0,40)||'Cardio', durata:durata, rpe:rpe,
    distanza:(km>0 && km<=1000)? Math.round(km*100)/100 : '', quota:(x.quota!=null && x.quota!=='' && dp>=0 && dp<=20000)? Math.round(dp) : '',
    fcMedia:bpm(x.fcMedia), fcMax:'', fcPicco:bpm(x.fcPicco), note:t('registrata col telefono')+(disp? ' ('+disp+')' : '')};
  if(disp) out.dispositivo=disp;
  const vr=String(x.variante||'').trim().slice(0,40); if(vr && vr!==out.tipo) out.variante=vr;
  const tm=Math.round(+x.tempoMov); if(tm>0 && tm<=durata*60+60) out.tempoMov=tm;
  const ds=Math.round(+x.durataSec); if(ds>0 && Math.max(1, Math.round(ds/60))===durata) out.durataSec=ds;
  const kd=+x.distanzaScritta, kdOk=(kd>0 && kd<=1000)? Math.round(kd*1000)/1000 : 0;
  const dsc=String(x.disc||'').trim().slice(0,40); if(dsc) out.disc=dsc;
  if(Array.isArray(x.parziali)){ const pz=x.parziali.slice(0,300).map(v=>Math.round(+v)).filter(v=>v>0 && v<=86400); if(pz.length) out.parziali=pz; }
  if(Array.isArray(x.percorso)){
    const pr=x.percorso.slice(0,1000).filter(p=>Array.isArray(p) && isFinite(+p[0]) && isFinite(+p[1]) && Math.abs(+p[0])<=90 && Math.abs(+p[1])<=180)
      .map(p=>[Math.round(+p[0]*1e5)/1e5, Math.round(+p[1]*1e5)/1e5, (p[2]==null || !isFinite(+p[2]))? null : Math.round(+p[2])]);
    if(pr.length>1) out.percorso=pr; }
  const fc=Array.isArray(x.fc)? x.fc.slice(0,20000).map(v=>(bpm(v)===''? null : bpm(v))) : [];
  if(fc.filter(v=>v!=null).length>1){ out.fc=fc; const ps=Math.round(+x.fcPasso); out.fcPasso=(ps>=1 && ps<=60)? ps : 5; }
  /* dall'APK 1.10.0 la seduta arriva col GREZZO (06c-sedute-grezze.js): il grezzo è già nel suo file, qui restano grezzo:1 e
     l'inizio; FC media, picco, distanza, dislivello… si calcolano quando si carica, quindi nessun valore calcolato si salva */
  if(x.grezzo && +x.inizio>0){ out.grezzo=1; out.inizio=Math.round(+x.inizio);
    ['fcMedia','fcPicco','distanza','quota','tempoMov','parziali','percorso','fc','fcPasso'].forEach(k=>{ delete out[k]; });
    if(kdOk) out.distanzaScritta=kdOk; }
  else if(kdOk && !(out.distanza>0)) out.distanza=kdOk;
  return out;
}
/* il percorso registrato col GPS del telefono SULLA MAPPA (27/11/2026, Marco: «sì, aggiungi la mappa»): tessere di
   OpenStreetMap (tile.openstreetmap.org, © collaboratori di OpenStreetMap, dati ODbL; attribuzione sempre visibile)
   disegnate dentro lo stesso SVG nella proiezione delle tessere (Web Mercator), allo zoom più grande che fa stare tutto
   il percorso; tessere dello zoom dopo a mezza misura per la nitidezza. Da internet solo le tessere della zona: a
   OpenStreetMap non va il percorso; senza internet resta il percorso su fondo chiaro. Partenza verde, arrivo arancio,
   la scala; sotto il profilo della quota e i parziali al chilometro. Stessi conti della pagina del telefono. */
function cardioHaPercorso(s){ return !!(s && Array.isArray(s.percorso) && s.percorso.length>1); }
const cardioMapX=(lon, z)=>(lon+180)/360*256*Math.pow(2, z);
const cardioMapY=(lat, z)=>{ const r=Math.max(-85, Math.min(85, lat))*Math.PI/180; return (1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*256*Math.pow(2, z); };
function graficoPercorso(s){
  const pts=s.percorso, W=520, H=280, P=18, la=pts.map(p=>p[0]), lo=pts.map(p=>p[1]);
  const a0=Math.min(...la), a1=Math.max(...la), o0=Math.min(...lo), o1=Math.max(...lo);
  let z=17; for(; z>2; z--) if(cardioMapX(o1, z)-cardioMapX(o0, z)<=W-2*P && cardioMapY(a0, z)-cardioMapY(a1, z)<=H-2*P) break;
  const ox=(cardioMapX(o0, z)+cardioMapX(o1, z))/2-W/2, oy=(cardioMapY(a0, z)+cardioMapY(a1, z))/2-H/2;
  const X=i=>(cardioMapX(pts[i][1], z)-ox).toFixed(1), Y=i=>(cardioMapY(pts[i][0], z)-oy).toFixed(1);
  const d=pts.map((p,i)=>(i? 'L' : 'M')+X(i)+' '+Y(i)).join('');
  const zz=Math.min(19, z+1), n=Math.pow(2, zz); let tess='';
  for(let ty=Math.max(0, Math.floor(oy*2/256)); ty<=Math.min(n-1, Math.floor((oy*2+H*2)/256)); ty++)
    for(let tx=Math.floor(ox*2/256); tx<=Math.floor((ox*2+W*2)/256); tx++)
      tess+=`<image href="https://tile.openstreetmap.org/${zz}/${((tx%n)+n)%n}/${ty}.png" x="${((tx*256-ox*2)/2).toFixed(1)}" y="${((ty*256-oy*2)/2).toFixed(1)}" width="128" height="128" preserveAspectRatio="none"/>`;
  const mPx=156543.03392*Math.cos(pts[0][0]*Math.PI/180)/Math.pow(2, z), bar=[20,50,100,200,500,1000,2000,5000,10000,20000,50000].filter(v=>v/mPx<=W/3).pop()||20, bpx=bar/mPx;
  let h=`<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:auto;background:var(--paper-2);border:1px solid var(--border);border-radius:var(--r-sm)" role="img" aria-label="${esc(t('Percorso'))}">`+
    `<g style="filter:sepia(.28) saturate(.75) brightness(1.03)">${tess}</g>`+
    `<path d="${d}" fill="none" stroke="var(--paper)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`+
    `<path d="${d}" fill="none" stroke="var(--ember)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`+
    `<circle cx="${X(0)}" cy="${Y(0)}" r="6" fill="var(--ok)" stroke="var(--paper)" stroke-width="2"/><circle cx="${X(pts.length-1)}" cy="${Y(pts.length-1)}" r="6" fill="var(--ember)" stroke="var(--paper)" stroke-width="2"/>`+
    `<rect x="${(W-P-bpx-5).toFixed(1)}" y="${H-31}" width="${(bpx+10).toFixed(1)}" height="24" rx="4" fill="var(--paper)" opacity=".85"/>`+
    `<path d="M${(W-P-bpx).toFixed(1)} ${H-12}h${bpx.toFixed(1)}" stroke="var(--ink-3)" stroke-width="2"/><text x="${W-P}" y="${H-17}" text-anchor="end" font-size="11" fill="var(--ink-3)">${bar>=1000? (bar/1000)+' km' : bar+' m'}</text>`+
    `<text x="6" y="${H-6}" font-size="10" fill="var(--ink-3)" stroke="var(--paper)" stroke-width="3" paint-order="stroke" stroke-linejoin="round">${esc(t('© collaboratori di OpenStreetMap'))}</text></svg>`;
  const hs=pts.map(p=>p[2]).filter(v=>v!=null);
  if(hs.length>2 && Math.max(...hs)-Math.min(...hs)>=2){
    const dist=[0]; for(let i=1;i<pts.length;i++){ const a=pts[i-1], b=pts[i], r=Math.PI/180, dA=(b[0]-a[0])*r, dO=(b[1]-a[1])*r;
      const q=Math.sin(dA/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dO/2)**2; dist.push(dist[i-1]+2*6371008.8*Math.asin(Math.min(1, Math.sqrt(q)))); }
    const PW=520, PH=70, h0=Math.min(...hs), h1=Math.max(...hs), tot=dist[dist.length-1]||1;
    const lin=pts.map((p,i)=>p[2]==null? '' : `L${(dist[i]/tot*PW).toFixed(1)} ${(PH-4-(p[2]-h0)/(h1-h0)*(PH-14)).toFixed(1)}`).join('').replace(/^L/, 'M');
    h+=`<div class="muted" style="font-size:11px;margin:8px 0 2px;display:flex;justify-content:space-between"><span>${t('Quota')}</span><span>${Math.round(h0)}–${Math.round(h1)} m</span></div>`+
      `<svg viewBox="0 0 ${PW} ${PH}" preserveAspectRatio="none" style="display:block;width:100%;height:70px"><path d="${lin}L${PW} ${PH}L0 ${PH}Z" fill="var(--gold-t)" opacity=".6"/><path d="${lin}" fill="none" stroke="var(--gold-2)" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`; }
  if(Array.isArray(s.parziali) && s.parziali.length){
    const inf=sportInfo(s.tipo), rit=sec=>inf.ritmo==='velocita'? nf(3600/sec,1)+' km/h' : Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')+'/km';
    h+=`<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${s.parziali.map((sec,i)=>`<span class="pill" style="font-size:11px">${i+1} km · ${rit(sec)}</span>`).join('')}</div>`; }
  return h; }
/* unisce in T.cardio (DOC o il corpo.json di un cliente non aperto); ritorna quante sedute nuove */
function cardioUnisci(T, arrivate, giaVisti){
  if(!Array.isArray(T.cardio)) T.cardio=[];
  const note=new Set(T.cardio.map(s=>s && s.id).filter(Boolean)); let n=0;
  (arrivate||[]).forEach(x=>{ const s=pulisciCardioTel(x);
    if(!s || note.has(s.id) || (giaVisti && giaVisti.has(s.id))) return;
    T.cardio.push(s); note.add(s.id); n++; });
  return n;
}
function importaCardioTel(arrivate, giaVisti){
  const n=cardioUnisci(DOC, arrivate, giaVisti);
  if(n){ persist('corpo'); if(typeof curTab!=='undefined' && curTab==='cardio') renderCardio(); }
  return n;
}
/* il battito della seduta: minuti in basso, bpm a sinistra, la FC media tratteggiata */
function graficoFcSeduta(s){
  const passo=+s.fcPasso||5, fc=s.fc||[];
  const dati=fc.map((v,i)=>({x:i, y:(v==null? null : +v)}));
  const lab=fc.map((v,i)=>{ const sec=i*passo; return Math.floor(sec/60)+'′'; });
  return lineChart([{name:t('Battito'), color:'var(--danger-b)', punti:false, data:dati}],
    {labels:lab, h:170, fs:11, rif:(+s.fcMedia>0? +s.fcMedia : null), fmt:v=>nf(v,0), fmtTip:v=>nf(v,0)+' bpm'});
}

/* ── BATTITO DELLE SEDUTE COI PESI (26/11/2026, richiesta di Marco). Nell'app del telefono aprire un giorno della
      scheda avvia la seduta e, con la fascia cardio collegata, il battito si registra da solo; alla «Fine seduta»
      arriva qui come evento tms-seduta-fc attraverso l'hub. Il battito sta CON LA SEDUTA (quel giorno della
      scheda), non nel tab Cardio e MAI nel carico dei pesi (TL, ACWR, monotonia, sRPE non lo leggono):
      · settimana in corso → DOC.scheda.fcSedute[giorno] (scheda.json), si vede nel tab Pesi accanto a RPE e minuti;
      · «Salva nello Storico» la sposta in DOC.storico_fc (corpo.json) con il codice della settimana: si vede
        nello Storico, sulla riga della settimana; eliminando la settimana se ne va anche lei;
      · se arriva DOPO il salvataggio della sua settimana (settimana del telefono più vecchia di quella del PC),
        va direttamente in DOC.storico_fc, sulla settimana salvata per ultima (o su quella della sua data).
      Seduta: {id, giorno, settimana, data, ora, durataSec, fcMedia, fcPicco, fc:[bpm|null ogni fcPasso s], fcPasso,
      dispositivo}. ── */
function pulisciSedutaFc(x){
  if(!x || typeof x!=='object') return null;
  const id=String(x.id||'').trim().slice(0,80), giorno=String(x.giorno||'').trim().slice(0,60);
  const data=String(x.data||'').slice(0,10);
  if(!id || !giorno || !/^\d{4}-\d{2}-\d{2}$/.test(data) || isNaN(new Date(data+'T12:00:00').getTime())) return null;
  const bpm=v=>{ const n=Math.round(+v); return (v!=null && v!=='' && n>=25 && n<=250)? n : null; };
  /* col grezzo: segnato (grezzo:1, dopo sgSalvaArrivate) o come lo manda il telefono, col battito al secondo in hr. Fino al
     12/12/2026 contava solo il segno, e telEventi controlla l'evento PRIMA che il grezzo sia salvato: dal telefono 1.10.0
     (27/11/2026) il battito delle sedute coi pesi restava sull'hub senza entrare (trovato dalla prova del battito di Marco) */
  const media=bpm(x.fcMedia), grezzo=!!((x.grezzo || (typeof x.hr==='string' && x.hr.length>0)) && +x.inizio>0); if(media==null && !grezzo) return null;
  const durataSec=Math.round(+x.durataSec); if(!(durataSec>=30 && durataSec<=86400)) return null;
  const out={id:id, giorno:giorno, settimana:Math.max(0, Math.round(+x.settimana)||0), data:data,
    ora:/^\d{2}:\d{2}(:\d{2})?$/.test(String(x.ora||''))? String(x.ora) : '', durataSec:durataSec, fcMedia:media, fcPicco:bpm(x.fcPicco)||media,
    dispositivo:String(x.dispositivo||'').trim().slice(0,60)};
  /* fatica RPE della seduta (dal telefono 1.10.0): serve alle calorie dei pesi (MET del Compendium secondo la fatica) */
  if(x.rpe!=='' && x.rpe!=null && +x.rpe>=0 && +x.rpe<=10) out.rpe=+x.rpe;
  const fc=Array.isArray(x.fc)? x.fc.slice(0,20000).map(bpm) : [];
  if(fc.filter(v=>v!=null).length>1){ out.fc=fc; const ps=Math.round(+x.fcPasso); out.fcPasso=(ps>=1 && ps<=60)? ps : 5; }
  /* col grezzo (APK 1.10.0): FC media e picco si calcolano quando si carica, non si salvano */
  if(grezzo){ out.grezzo=1; out.inizio=Math.round(+x.inizio); delete out.fcMedia; delete out.fcPicco; delete out.fc; delete out.fcPasso; }
  return out;
}
/* unisce in T (DOC) il battito arrivato; p = collegamento del profilo (settimana, ultima salvata).
   giaVisti = id già ricevuti (una seduta tolta non torna). Ritorna quante ne ha messe. */
function sedutaFcUnisci(T, arrivate, p, giaVisti){
  const sett=+(p&&p.settimana)||1; let n=0;
  if(!T.scheda || typeof T.scheda!=='object') T.scheda={settimanale:[],mensile:[]};
  (arrivate||[]).forEach(x=>{ const s=pulisciSedutaFc(x);
    if(!s || (giaVisti && giaVisti.has(s.id))) return;
    if(!s.settimana || s.settimana>=sett){
      const fs=(T.scheda.fcSedute && typeof T.scheda.fcSedute==='object')? T.scheda.fcSedute : (T.scheda.fcSedute={});
      if(fs[s.giorno] && fs[s.giorno].id===s.id) return;
      fs[s.giorno]=s; n++; return; }
    const ul=p && p.ultimaSalvata && +p.ultimaSalvata.codice;
    const w=isoWeek(new Date(s.data+'T12:00:00')), code=(s.settimana===sett-1 && ul)? ul : schedaCode(w.anno, w.sett);
    if(!Array.isArray(T.storico_fc)) T.storico_fc=[];
    if(T.storico_fc.some(r=>r.id===s.id)) return;
    T.storico_fc=T.storico_fc.filter(r=>!((+r.scheda)===code && r.giorno===s.giorno));
    T.storico_fc.push(Object.assign({scheda:code}, s)); n++; });
  return n;
}
/* «Salva nello Storico»: il battito delle sedute della settimana va con la settimana salvata */
function sedutaFcCristallizza(code, setNome){
  const fs=DOC.scheda && DOC.scheda.fcSedute;
  if(!fs || typeof fs!=='object' || !Object.keys(fs).length) return 0;
  if(!Array.isArray(DOC.storico_fc)) DOC.storico_fc=[];
  let n=0;
  Object.keys(fs).forEach(g=>{ const s=fs[g]; if(!s) return;
    DOC.storico_fc=DOC.storico_fc.filter(x=>!((+x.scheda)===code && x.giorno===g));
    DOC.storico_fc.push(Object.assign({}, s, {scheda:code, giorno:g, set:setNome||''})); n++; });
  DOC.scheda.fcSedute={};
  return n;
}
/* il battito di una seduta in breve (FC media · picco) e, se c'è la traccia, il pulsante del grafico */
function sedutaFcPill(s, attr){
  if(!s || !(+s.fcMedia>0)) return '';
  return `<span class="pill" title="${esc(t('Battito della seduta')+(s.dispositivo? ' · '+s.dispositivo : ''))}">${ico('cardio','p')} ${nf(s.fcMedia,0)} · ${t('picco')} ${nf(+s.fcPicco||+s.fcMedia,0)} bpm</span>`+
    (cardioHaTraccia(s)? ` <button type="button" class="btn btn--sm no-print" ${attr} title="${esc(t('Grafico del battito della seduta'))}">${ico('andamento','p')}</button>` : '');
}
function sedutaFcModal(s, titolo){
  if(!s) return;
  const min=Math.round((+s.durataSec||0)/60);
  modal(`${croceModal()}<h3>${t('Battito della seduta')} · ${esc(titolo||'')}</h3>
    <p class="muted" style="margin:0 0 8px">${esc(dataBreve(s.data))}${s.ora? ' '+esc(String(s.ora).slice(0,5)) : ''} · ${min} min · ${t('FC media')} ${nf(s.fcMedia,0)} · ${t('picco')} ${nf(+s.fcPicco||0,0)} bpm${s.dispositivo? ' · '+esc(s.dispositivo) : ''}</p>
    ${cardioHaTraccia(s)? graficoFcSeduta(s) : ''}
    <div class="lat-nota">${t('Il battito della seduta coi pesi si vede qui e nello Storico: non entra nel carico (TL, ACWR) né nel tab Cardio.')}</div>
    <div class="modal__actions"><button class="btn" onclick="closeModal()">${t('Chiudi')}</button></div>`);
  modalChiudibile();
}
