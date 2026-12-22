/* ════════════════ CRUSCOTTO CLIENTI (triage multi-profilo, SOLA LETTURA) ════════════════
   In cima al tab Profilo: tutti i profili a colpo d'occhio con un semaforo di rischio
   (🟢 ok · 🟡 attenzione · 🔴 a rischio · ⚪ senza dati), ACWR, settimane dall'ultimo
   aggiornamento, monotonia (se il profilo ha gli RPE attivi) e PR recenti.
   NON scrive nulla: legge i file dei profili non attivi e riusa i calcoli esistenti
   (schedeAggr/ACWR, fosterWeek/monotonia, aggStatus) scambiando temporaneamente DOC,
   in modo sincrono e con ripristino garantito (nessuna await tra scambio e ripristino).
   Soglie del semaforo (documentate, decise con Marco il 2026-06-17):
     🔴 ACWR > 1.5  ·  scheda ferma da ≥ 3 settimane  ·  monotonia > 2 con carico acuto alto (ACWR > 1.3)
     🟡 ACWR 1.3–1.5 oppure < 0.8  ·  scheda ferma da 2 settimane  ·  monotonia > 2
     🟢 ACWR in zona 0.8–1.3, aggiornato (≤ 1 settimana), nessun segnale
   I PR recenti sono un badge positivo: non cambiano il colore.
   C14 (02/12/2026): «possibile malattia» (09j-malattia.js) entra nel testo e nel passaggio del mouse, come lo scarico
   consigliato, senza cambiare il colore; per i profili non aperti si leggono anche il recupero e i campioni del bracciale
   dell'ultimo mese (sola lettura), scambiati in memoria insieme a DOC. */

/* legge scheda+storico+corpo+alimentazione di un profilo qualsiasi (anche non attivo), senza toccare DOC */
async function readProfileFull(slug){
  if(slug===activeProfile) return docProfileData();
  if(dataDir){
    try{
      const pd=await dataDir.getDirectoryHandle(slug,{create:false});
      const sc=await readJson(pd,FILES.scheda), st=await readJson(pd,FILES.storico),
            co=await readJson(pd,FILES.corpo), al=await readJson(pd,FILES.alimentazione);
      /* i valori calcolati dello Storico misure (medie della bilancia, BMI…) attaccati in memoria, come nel profilo aperto */
      if(co && Array.isArray(co.storico_io)) ioAttacca(co);
      /* C14: il recupero e i campioni del bracciale degli ultimi mesi (sola lettura), per l'avviso di possibile malattia */
      const br={}; try{ const dir=await brCartella(pd, false);
        if(dir) for(const m of brMesiRecenti(MAL_GIORNI_LETTI)){ const r=await leggiJson(dir, m+'.json'); if(r.stato==='ok' && r.dati && r.dati.giorni) br[m]=brPuliti(r.dati.giorni); } }catch(e){}
      return {scheda:sc||{settimanale:[],mensile:[]}, storico:st||[],
        storico_io:(co&&co.storico_io)||[], storico_rpe:(co&&co.storico_rpe)||[],
        cardio:(co&&co.cardio)||[], dati_utente:(co&&co.dati_utente)||{},
        pesate:(co&&co.pesate)||[], recupero:(co&&co.recupero)||{notti:[],giorni:[]}, _br:br,
        report_cliente:(co&&co.report_cliente)||[],   /* report del cliente (15g): l'ultimo nella seconda riga */
        alimentazione:al||{bulk:[],mant:[],cut:[]}};
    }catch(e){ return blankDOC(); }
  }
  let all={}; try{ all=JSON.parse(localStorage.getItem(CACHE_KEY)||'{}'); }catch(e){}
  const d=(all.data||{})[slug]; return d? Object.assign(blankDOC(), d) : blankDOC();
}

/* quante settimane fa cade un codice-settimana YYYYWW rispetto a oggi (null se assente) */
function settimaneFa(code){ code=+code||0; if(!code) return null;
  const anno=Math.floor(code/100), sett=code%100; if(sett<1||sett>53) return null;
  const w=isoWeek(new Date());
  return Math.round((isoWeekMonday(w.anno,w.sett)-isoWeekMonday(anno,sett))/(7*86400000)); }

/* esercizi che nell'ultima settimana registrata battono il massimo peso delle settimane precedenti
   (richiede una settimana precedente: un primo carico in assoluto non è un «PR recente») */
function prUltimaSettimana(){
  const codes=DOC.storico.map(r=>+r.scheda||0).filter(x=>x>0); if(!codes.length) return [];
  const ultima=Math.max(...codes); const prima={}, ora={};
  DOC.storico.forEach(r=>{ if(r.test||!r.esercizio) return; const pe=+r.peso||0; if(pe<=0) return; const s=+r.scheda||0;
    if(s<ultima) prima[r.esercizio]=Math.max(prima[r.esercizio]||0, pe);
    else if(s===ultima) ora[r.esercizio]=Math.max(ora[r.esercizio]||0, pe); });
  const out=[]; Object.keys(ora).forEach(n=>{ if((prima[n]||0)>0 && ora[n]>prima[n]) out.push({nome:n, peso:ora[n]}); });
  return out.sort((a,b)=>b.peso-a.peso);
}

/* decisione del semaforo (pura, testabile): {hasData, acwr, stale, monoHigh} → livello */
function cruscottoLivello(t){
  t=t||{};
  if(!t.hasData) return 'none';
  const a=t.acwr, st=t.stale;
  if((a!=null && a>1.5) || (st!=null && st>=3) || (t.monoHigh && a!=null && a>1.3)) return 'danger';
  if((a!=null && (a>1.3 || a<0.8)) || (st!=null && st>=2) || t.monoHigh) return 'warn';
  return 'ok';
}

/* triage del profilo i cui dati sono ATTUALMENTE in DOC (sincrono, nessuna await) */
function triageCorrente(slug){
  const p=profili.find(x=>x.slug===slug)||{};
  const ag=schedeAggr();
  /* l'ACWR a 2 decimali, come si mostra: un «1,30» non diventa giallo per un 1,304 (6/12/2026) */
  const acwr0=acwrUltimo(ag), acwr=acwr0==null? null : Math.round(acwr0*100)/100;
  let mono=null, internal=0;
  if(ag.length){ const rpw=rpeByWeek(); const lc=ag[ag.length-1].scheda; const f=fosterWeek(rpw[lc]&&rpw[lc].day); mono=f.monotony; internal=f.load; }
  const hasRpe=useRpeActive() && internal>0;
  const monoHigh=hasRpe && mono!=null && mono>2;
  const st=aggStatus(DOC.storico), bo=aggStatus(DOC.storico_io);
  const stale=settimaneFa(st.last), staleBody=settimaneFa(bo.last);
  const prs=prUltimaSettimana();
  const hasData=ag.length>0 || st.last>0;
  /* A3: «scarico consigliato» entra nel testo del semaforo (non cambia le soglie del 17/06): solo su dati
     recenti e se la settimana di scarico non è già pronta nella scheda */
  const sc=statoCarico(), scarico=(sc && scaricoRecente(sc) && sc.livello==='consigliato' && !scaricoAttivoPer('settimanale'))? sc : null;
  /* C14: «possibile malattia» entra nel testo del semaforo (come lo scarico, non cambia il colore) */
  let malattia=null; try{ malattia=malattiaDOC(); }catch(e){ logErrore('cruscotto/malattia', e); }
  /* F27: sedute, pesata, dieta e telefono per la seconda riga del cliente */
  let f27={}; try{ f27=f27Dati(slug); }catch(e){ logErrore('cruscotto/f27', e); }
  /* clienti che tacciono: col cliente in silenzio da CLIENTE_SILENZIO giorni il pallino è almeno giallo */
  const zitto=!!(f27.cliente && f27.cliente.zitto);
  let level=cruscottoLivello({hasData,acwr,stale,monoHigh});
  if(zitto && (level==='ok' || level==='none')) level='warn';
  return {slug, nome:p.nome||slug, level,
    acwr, mono, hasRpe, monoHigh, stale, staleBody, prs, hasData, scarico, malattia, f27, zitto};
}

/* raccoglie i triage di TUTTI i profili (read-only); ordina dal più critico al più tranquillo */
async function cruscottoDati(){
  const slugs=profili.map(p=>p.slug);
  /* C14: i campioni del bracciale del profilo aperto (letti una volta, restano in memoria come per il Recupero) */
  try{ if(typeof brCarica==='function') await brCarica(brMesiRecenti(MAL_GIORNI_LETTI)); }catch(e){}
  const datas=await Promise.all(slugs.map(s=>readProfileFull(s).catch(()=>blankDOC())));
  const save=docProfileData();                 /* riferimenti ai dati del profilo attivo: da ripristinare */
  const C=brCache(), mesiAperto=C.mesi;          /* i mesi del bracciale del profilo aperto: si scambiano come DOC */
  const out=[];
  try{ slugs.forEach((slug,i)=>{ applyProfileData(datas[i]); C.mesi=slug===activeProfile? mesiAperto : (datas[i]._br||{}); const tg=triageCorrente(slug);
    /* il consenso privacy del kit (15e-kit.js): un promemoria per i profili collegati senza il giorno della firma */
    tg.consensoManca=typeof kitConsensoManca==='function' && kitConsensoManca(slug, datas[i].dati_utente||{}); out.push(tg); }); }
  finally{ applyProfileData(save); C.mesi=mesiAperto; }   /* DOC e mesi tornano esattamente al profilo attivo */
  const peso={danger:0, warn:1, ok:2, none:3};
  return out.sort((a,b)=> (peso[a.level]-peso[b.level]) || ((b.stale||0)-(a.stale||0)) || String(a.nome).localeCompare(String(b.nome)));
}

const CR_COL={danger:'var(--danger)', warn:'var(--warn)', ok:'var(--ok)', none:'var(--ink-3)'};
const CR_LED={danger:'●', warn:'●', ok:'●', none:'●'};   /* pallino colorato (CR_COL) */
/* riga di sintesi (grigia) sotto il nome del profilo: ACWR · aggiornamento · monotonia · PR */
function semaforoSummaryHTML(tg){
  /* C14, e con la F27 si clicca: attiva il cliente e apre Corpo › Recupero */
  const malTxt=tg.malattia? ` · <a href="#" class="cr-malattia cr-voce" data-f27="recupero" data-pslug="${esc(tg.slug)}" style="color:var(--warn);text-decoration:none" title="${esc(malattiaRagioni(tg.malattia))}">${t('possibile malattia')}</a>` : '';
  const consTxt=tg.consensoManca? ` · <span class="cr-consenso" style="color:var(--warn)" title="${esc(t('Carica il foglio firmato in Profilo › Modifica parametri › Privacy'))}">${t('consenso privacy mancante')}</span>` : '';
  if(!tg.hasData) return `<span style="color:var(--ink-3)">${t('nessun dato registrato')}</span>${malTxt}${consTxt}`;
  const acwrCol=tg.acwr==null?'var(--ink-3)':(tg.acwr>1.5?'var(--danger)':((tg.acwr<0.8||tg.acwr>1.3)?'var(--warn)':'var(--ok)'));
  const acwrTxt=tg.acwr==null?'—':nf(tg.acwr,2);
  const stTxt=tg.stale==null?`<span style="color:var(--danger)">${t('mai aggiornata')}</span>`:(tg.stale<=0?`<span style="color:var(--ok)">${t('questa sett.')}</span>`:(tg.stale>=3?`<span style="color:var(--danger)">${tg.stale} ${t('sett. fa')}</span>`:(tg.stale===2?`<span style="color:var(--warn)">2 ${t('sett. fa')}</span>`:`1 ${t('sett. fa')}`)));
  const monoTxt=tg.hasRpe?` · mono <b style="color:${tg.monoHigh?'var(--danger)':'inherit'}">${tg.mono==null?'—':nf(tg.mono,2)}</b>`:'';
  const prTxt=tg.prs&&tg.prs.length?` · <span style="color:var(--ok)" title="${esc(tg.prs.slice(0,5).map(p=>exName(p.nome)+' '+nf(p.peso,0)+' kg').join(' · '))}">${tg.prs.length} PR</span>`:'';
  const scTxt=tg.scarico? ` · <span style="color:var(--danger)" title="${esc(scaricoRagioniBrevi(tg.scarico))}">${t('scarico consigliato')}</span>` : '';
  return `ACWR <b style="color:${acwrCol}">${acwrTxt}</b> · ${t('scheda')} ${stTxt}${monoTxt}${scTxt}${malTxt}${consTxt}${prTxt}`;
}
/* testo del tooltip sul pallino: perché è di quel colore */
function semaforoTitolo(tg){
  const base=semaforoTitolo0(tg);
  return tg.malattia? base+' · '+t('possibile malattia')+' ('+malattiaRagioni(tg.malattia)+')' : base; }
function semaforoTitolo0(tg){
  const zt=tg.zitto? clienteSilenzioTesto(tg.f27.cliente) : '';
  if(!tg.hasData) return zt? t('Attenzione:')+' '+zt+' · '+t('nessun dato registrato') : t('Nessun dato registrato per questo profilo');
  const m=[];
  if(tg.level==='danger'){
    if(tg.acwr!=null&&tg.acwr>1.5) m.push(t('carico alto (ACWR')+' '+nf(tg.acwr,2)+')');
    if(tg.stale!=null&&tg.stale>=3) m.push(t('scheda ferma da')+' '+tg.stale+' '+t('settimane'));
    if(tg.monoHigh&&tg.acwr!=null&&tg.acwr>1.3) m.push(t('monotonia alta col carico elevato'));
    if(tg.scarico) m.push(t('scarico consigliato')+' ('+scaricoRagioniBrevi(tg.scarico)+')');
    if(zt) m.push(zt);
    return t('A rischio:')+' '+(m.join(' · ')||t('segnali critici'));
  }
  if(tg.level==='warn'){
    if(tg.acwr!=null&&(tg.acwr>1.3||tg.acwr<0.8)) m.push(t('ACWR fuori zona (')+nf(tg.acwr,2)+')');
    if(tg.stale!=null&&tg.stale>=2) m.push(t('scheda ferma da')+' '+tg.stale+' '+t('settimane'));
    if(tg.monoHigh) m.push(t('monotonia alta'));
    if(tg.scarico) m.push(t('scarico consigliato')+' ('+scaricoRagioniBrevi(tg.scarico)+')');
    if(zt) m.push(zt);
    return t('Attenzione:')+' '+(m.join(' · ')||t('da tenere d\'occhio'));
  }
  return t('Tutto in zona e aggiornato');
}
/* riempie i segnaposto (pallino + sintesi) già presenti in ogni riga profilo */
function applicaSemafori(dati){
  (dati||[]).forEach(tg=>{
    const led=document.getElementById('cr-led-'+tg.slug);
    if(led){ led.textContent=CR_LED[tg.level]; led.style.color=CR_COL[tg.level]; led.title=semaforoTitolo(tg); }
    const sum=document.getElementById('cr-sum-'+tg.slug);
    if(sum) sum.innerHTML=semaforoSummaryHTML(tg);
    const f=document.getElementById('cr-f27-'+tg.slug);   /* F27: la seconda riga */
    if(f){ const h=f27Html(tg); f.innerHTML=h; f.hidden=!h; }
  });
  f27Riordina(dati);
}
let cruscottoCache=null, cruscottoTime=0, cruscottoGen=0;
function cruscottoInvalida(){ cruscottoCache=null; }   /* forza il ricalcolo al prossimo render (dati cambiati) */
/* calcola i triage e li dipinge sulle righe profilo (sola lettura). Cache breve per non
   rileggere il disco a ogni apertura/chiusura di una tendina; «force» salta la cache. */
async function aggiornaSemafori(force){
  if(cruscottoCache) applicaSemafori(cruscottoCache);             /* paint istantaneo dall'ultimo calcolo */
  if(!force && cruscottoCache && (Date.now()-cruscottoTime)<1500) return;
  const gen=++cruscottoGen;
  let dati; try{ dati=await cruscottoDati(); }catch(e){ logErrore('cruscotto', e); return; }
  if(gen!==cruscottoGen) return;                                 /* un render più recente ha già preso il posto */
  cruscottoCache=dati; cruscottoTime=Date.now();
  applicaSemafori(dati);
}

/* ── F27 · TUTTI I CLIENTI IN UNA VISTA (02/12/2026, fatta in autonomia: valori da confermare) ──
   Piano delle migliorie (scheda F27): niente tab nuovo, la riga di ogni cliente col semaforo si allarga con una seconda riga:
   sedute fatte su previste (questa settimana), ultima pesata (giorni fa), dieta seguita (sì su segnati, ultimi 7 giorni),
   ultimo arrivo dal telefono; l'avviso di recupero (C14) sta già nella prima riga e si clicca anche lui. Ogni voce attiva il
   cliente e apre il tab dove si agisce (Pesi, Corpo › Misure, Alimentazione, Corpo › Recupero). Sopra l'elenco «Ordina per
   nome / per chi seguire prima». Sola lettura: niente si salva (l'ordine scelto è una preferenza dell'app su questo PC).
   · sedute: i giorni della scheda settimanale; fatte = quelli segnati «fatto» sul telefono collegato (la settimana della
     scheda in corso), senza telefono i giorni della settimana di calendario già salvati nello Storico;
   · pesata: l'ultimo punto della tendenza del peso (E23: pesata del giorno o misura a mano, al giovedì);
   · dieta: gli ultimi 7 giorni (oggi compreso) segnati dal cliente; in arancio sotto l'80 % (la soglia dell'Analisi);
   · telefono: l'ultimo arrivo (come nella panoramica di Impostazioni › Telefono collegato). */
const F27_PESATA_VECCHIA=14;   /* giorni: oltre, la voce della pesata è in arancio (da confermare) */
/* ── CLIENTI CHE TACCIONO (06/12/2026, soluzione B scelta da Marco: il semaforo guarda il cliente, non il telefono).
   «Ultima cosa fatta dal cliente» = la più recente fra: l'ultima azione nell'app, che il telefono manda con la scheda
   (TEL.profili[slug].azione, dalla pagina 5.31: giorno segnato o campi della scheda, seduta, cardio, pesata, dieta, foto,
   pisolini, «Incolla i dati di Salute»); l'ultima pesata (non le misure scritte a mano dal personal); l'ultimo giorno della
   dieta segnato. I dati del bracciale scaricati da soli non contano: col «Sempre collegato» il telefono si fa sentire
   anche se il cliente non apre l'app. Con un telefono che non manda ancora l'azione (app più vecchia) conta anche
   l'ultimo contatto col telefono, come nell'indicatore del collegamento, per non dare falsi allarmi. Senza niente si
   conta dal giorno del collegamento (p.dal). Da CLIENTE_SILENZIO giorni: pallino almeno giallo e, nella seconda riga,
   «in silenzio da N giorni» col dettaglio al passaggio del mouse. Solo per i profili collegati; niente si salva. ── */
const CLIENTE_SILENZIO=7;   /* giorni (da confermare) */
function clienteSilenzio(p, pp, ad, ultimoArrivo, adesso){
  adesso=adesso||Date.now();
  const mezzodi=d=>{ const x=new Date(String(d)+'T12:00:00').getTime(); return isNaN(x)? 0 : x; };
  const az=+(p && p.azione)||0;
  const pz=(pp||[]).filter(x=>x && !x.mano), pes=pz.length? mezzodi(pz[pz.length-1].data) : 0;
  const gd=Object.keys(ad||{}).filter(k=>ad[k] && (ad[k].v==='si' || ad[k].v==='no')).sort(), die=gd.length? mezzodi(gd[gd.length-1]) : 0;
  let tel=0; if(!az && typeof telCollegamento==='function'){ try{ tel=+telCollegamento(p, ultimoArrivo).ora||0; }catch(e){ tel=0; } }
  const ultimo=Math.max(az, pes, die, tel), dal=Date.parse((p && p.dal)||'')||0, da=Math.max(ultimo, dal);
  const giorni=da? Math.max(0, Math.floor((adesso-da)/86400000)) : null;
  return {ultimo:ultimo||null, giorni:giorni, zitto:giorni!=null && giorni>=CLIENTE_SILENZIO,
    azione:az||null, pesata:pes||null, dieta:die||null, telefono:tel||null, vecchiaApp:!az};
}
function clienteSilenzioTesto(c){ return (c && c.giorni!=null)? t('in silenzio da')+' '+c.giorni+' '+t(c.giorni===1? 'giorno' : 'giorni') : ''; }
/* il dettaglio al passaggio del mouse: l'ultima volta di ogni cosa */
function clienteDettaglio(c, ultimoArrivo){
  const gg=ms=>{ try{ return new Date(ms).toLocaleDateString(LANG==='en'?'en-GB':'it-IT',{weekday:'short',day:'2-digit',month:'2-digit'}); }catch(e){ return ''; } };
  const r=[];
  r.push(c.azione? t('ultima cosa fatta nell\'app:')+' '+telOra(new Date(c.azione).toISOString())
    : t('l\'app del cliente non dice ancora l\'ultima cosa fatta (versione vecchia): conta anche l\'ultimo contatto del telefono'));
  r.push(t('ultima pesata:')+' '+(c.pesata? gg(c.pesata) : '—'));
  r.push(t('ultimo giorno della dieta segnato:')+' '+(c.dieta? gg(c.dieta) : '—'));
  r.push(t('ultimo arrivo dal telefono:')+' '+(ultimoArrivo? telOra(ultimoArrivo) : '—'));
  return r.join('\n'); }
function f27Dati(slug){
  const out={}, oggi=recYmd(new Date());
  const p=(typeof telProf==='function')? telProf(slug) : null, coll=!!(p && typeof telCollegato==='function' && telCollegato(p));
  const righe=((DOC.scheda&&DOC.scheda.settimanale)||[]).filter(r=>r && String(r.esercizio||'').trim());
  const giorni=[...new Set(righe.map(r=>String(r.giorno||'')))].filter(Boolean);
  if(giorni.length){
    if(coll && p.ombra && p.ombra.sedute) out.sedute={fatte:giorni.filter(g=>p.ombra.sedute[g] && p.ombra.sedute[g].fatto).length, previste:giorni.length, fonte:'telefono'};
    else { const w=isoWeek(new Date()), c=schedaCode(w.anno,w.sett);
      out.sedute={fatte:new Set((DOC.storico||[]).filter(r=>r && +r.scheda===c && r.seduta).map(r=>r.seduta)).size, previste:giorni.length, fonte:'storico'}; } }
  const pp=pesoPunti(DOC); if(pp.length){ const u=pp[pp.length-1]; out.pesata={giorni:Math.max(0, pesoGiorni(u.data, oggi)), mano:!!u.mano}; }
  const ad=((DOC.alimentazione||{}).aderenza)||{}; let si=0, segn=0;
  for(let i=0;i<7;i++){ const v=(ad[recPiuGiorni(oggi,-i)]||{}).v; if(v==='si' || v==='no'){ segn++; if(v==='si') si++; } }
  if(segn) out.dieta={si:si, segnati:segn};
  if(coll){ const pan=(typeof TEL_PANORAMICA!=='undefined' && TEL_PANORAMICA[slug])||{}; out.telefono={ultimo:(slug===activeProfile? p.ultimoTelefono : (pan.ultimo||p.ultimoTelefono))||''};
    out.cliente=clienteSilenzio(p, pp, ad, out.telefono.ultimo); }   /* clienti che tacciono */
  { const rc=repcliStato(DOC.dati_utente, repcliLista(DOC)); if(rc && repcliVoce(rc)) out.report=rc; }   /* il report del cliente (15g) */
  return out; }
function f27Quando(g){ return g<=0? t('oggi') : g===1? t('ieri') : g+' '+t('giorni fa'); }
/* la seconda riga del cliente (voci cliccabili) */
function f27Html(tg){
  const f=tg.f27||{}, v=[];
  const A=(dove, html, tit, col)=>`<a href="#" class="cr-voce" data-f27="${dove}" data-pslug="${esc(tg.slug)}" title="${esc(tit||'')}" style="color:${col||'inherit'};text-decoration:none">${html}</a>`;
  if(f.sedute) v.push(A('allenamento', `${t('sedute')} <b>${f.sedute.fatte}/${f.sedute.previste}</b>`,
    f.sedute.fonte==='telefono'? t('giorni segnati come fatti sul telefono, su quelli della scheda') : t('giorni salvati nello Storico questa settimana, su quelli della scheda')));
  if(f.pesata) v.push(A('misure', `${f.pesata.mano? t('misura') : t('pesata')} <b>${esc(f27Quando(f.pesata.giorni))}</b>`,
    t('ultima misura del peso (Corpo › Misure)'), f.pesata.giorni>F27_PESATA_VECCHIA? 'var(--warn)' : ''));
  if(f.dieta) v.push(A('alimentazione', `${t('dieta')} <b>${f.dieta.si}/${f.dieta.segnati}</b>`,
    t('giorni segnati «seguita» negli ultimi 7, su quelli segnati'), f.dieta.si<CP_SOGLIA*f.dieta.segnati? 'var(--warn)' : ''));
  if(f.telefono){ const c=f.cliente, det=c? clienteDettaglio(c, f.telefono.ultimo) : t('ultimo arrivo dal telefono');
    if(c && c.zitto) v.push(A('allenamento', `${t('in silenzio da')} <b>${c.giorni} ${t(c.giorni===1? 'giorno' : 'giorni')}</b>`, det, 'var(--warn)'));
    else v.push(A('allenamento', `${t('telefono')} <b>${f.telefono.ultimo? esc(telOra(f.telefono.ultimo)) : t('niente ancora')}</b>`, det)); }
  if(f.report){ const r=repcliVoce(f.report); if(r) v.push(A('report', r.html, repcliDettaglio(f.report), r.col)); }
  return v.join(' · '); }
/* «per chi seguire prima»: possibile malattia, poi rosso, giallo, verde, senza dati; a pari merito chi aggiorna da più tempo */
function f27Priorita(a,b){ const P={danger:1, warn:2, ok:3, none:4}, pa=a.malattia? 0 : P[a.level], pb=b.malattia? 0 : P[b.level];
  return (pa-pb) || ((b.stale||0)-(a.stale||0)) || String(a.nome).localeCompare(String(b.nome)); }
const F27_ORDINE_KEY='tms-prof-ordine';
function f27Ordine(){ try{ return localStorage.getItem(F27_ORDINE_KEY)==='priorita'? 'priorita' : 'nome'; }catch(e){ return 'nome'; } }
/* rimette in ordine le righe già disegnate (senza ridisegnare: le tendine aperte restano) */
function f27Riordina(dati){
  const box=document.getElementById('prof-elenco'); if(!box) return;
  const righe=[...box.querySelectorAll(':scope > .prof-item[data-slug]')]; if(righe.length<2) return;
  const nome=s=>(profili.find(p=>p.slug===s)||{}).nome||s;
  let ordine;
  if(f27Ordine()==='priorita' && dati && dati.length){ const per={}; dati.forEach(x=>{ per[x.slug]=x; });
    ordine=righe.map(r=>r.dataset.slug).sort((a,b)=>(per[a] && per[b])? f27Priorita(per[a], per[b]) : String(nome(a)).localeCompare(String(nome(b)))); }
  else ordine=righe.map(r=>r.dataset.slug).sort((a,b)=>String(nome(a)).localeCompare(String(nome(b))));
  ordine.forEach(s=>{ const r=righe.find(x=>x.dataset.slug===s); if(r) box.appendChild(r); }); }
async function f27Vai(slug, dove){
  if(dove==='report') return repcliElenco(slug);   /* l'elenco dei report si apre senza cambiare cliente */
  if(slug!==activeProfile){ await switchProfile(slug); if(slug!==activeProfile) return; }   /* il cambio non è riuscito: non si apre la pagina di un altro cliente */
  if(dove==='misure' || dove==='recupero'){ corpoVistaImposta(dove==='recupero'? 'recupero' : 'misure'); showTab('corpo'); }
  else showTab(dove==='alimentazione'? 'alimentazione' : 'allenamento'); }
/* un ascoltatore solo, in cattura: la voce cliccata non apre né chiude la tendina della riga */
if(typeof document!=='undefined') document.addEventListener('click', ev=>{
  const a=ev.target && ev.target.closest && ev.target.closest('#panel-profilo .cr-voce'); if(!a) return;
  ev.preventDefault(); ev.stopPropagation();
  f27Vai(a.dataset.pslug, a.dataset.f27).catch(e=>logErrore('profilo/voce', e)); }, true);
/* l'elenco dei profili nell'ordine scelto (per il disegno del tab; dopo il calcolo f27Riordina lo rimette a posto) */
function f27ProfiliOrdinati(){
  const l=profili.slice(), nome=p=>String(p.nome||p.slug);
  if(f27Ordine()==='priorita' && cruscottoCache){ const per={}; cruscottoCache.forEach(x=>{ per[x.slug]=x; });
    return l.sort((a,b)=>(per[a.slug] && per[b.slug])? f27Priorita(per[a.slug], per[b.slug]) : nome(a).localeCompare(nome(b))); }
  return l.sort((a,b)=>nome(a).localeCompare(nome(b))); }
